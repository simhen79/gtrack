<?php

use App\Auth\CurrentGolfer;
use App\Jobs\RunGeneration;
use App\Llm\GamePicker;
use App\Llm\VariationWriter;
use App\Models\GameVersion;
use App\Models\Generation;
use App\Models\LlmCall;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use App\Models\Round;
use App\Models\User;
use App\Models\Variation;
use App\Practice\Generator;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Ai\Exceptions\ProviderOverloadedException;
use Laravel\Ai\Responses\Data\Meta;
use Laravel\Ai\Responses\Data\TextUsage;
use Laravel\Ai\Responses\StructuredTextResponse;

/** Three Approach Games and three Off the Tee Games at the range bay, each with an Open field so it takes Variations. */
function llmCatalogue(): void
{
    foreach (['approach' => 'Flag', 'off_the_tee' => 'Fairway'] as $category => $word) {
        foreach (['One', 'Two', 'Three'] as $name) {
            catalogueGame("{$word} {$name}", $category)->openFields()->create(['position' => 0, 'name' => 'scenario wording']);
        }
    }
}

/**
 * A golfer with Rounds that rank Approach then Off the Tee weakest, missing left off the tee,
 * and a range bay to practise at.
 */
function llmGolfer(): array
{
    $golfer = golfer();
    llmCatalogue();
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    Round::all()->each->saveAdvancedStats(['fairways_missed_left_percent' => 40, 'fairways_missed_right_percent' => 10], []);

    return [$golfer, groundWith($golfer, ['range_bay'])];
}

it('returns a Generation at once and leaves the picking to a queued job, and a repeat request returns the same Generation', function () {
    Queue::fake();
    [$golfer, $ground] = llmGolfer();
    $setup = setupFor($ground, ['minutes' => 30, 'request_id' => (string) Str::uuid7()]);

    $first = $this->actingAs($golfer)->postJson('/api/unplanned-sessions', $setup)
        ->assertAccepted()
        ->assertJsonPath('status', 'pending')
        ->assertJsonPath('practice_session_id', null);
    $this->getJson('/api/generations/'.$first->json('id'))->assertOk()->assertJsonPath('status', 'pending');

    $this->postJson('/api/unplanned-sessions', $setup)->assertOk()->assertJsonPath('id', $first->json('id'));
    Queue::assertPushed(RunGeneration::class, 1);
});

/** The Game id of the published Game with this name. */
function gameId(string $name): string
{
    return GameVersion::where('name', $name)->value('game_id');
}

/** The names of a Practice Session's Games in an SG Category, in order. */
function gamesIn(TestResponse $session, string $category): array
{
    return collect($session->json('items'))->where('kind', 'game')->where('sg_category', $category)->pluck('name')->values()->all();
}

/** The LLM switched on, as an Anthropic API key in the server's settings does. */
function llmOn(): void
{
    config(['ai.providers.anthropic.key' => 'test-key']);
}

it('builds the Practice Session from the Games the LLM picks from the eligible set', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    GamePicker::fake([['game_ids' => [gameId('Flag Two'), gameId('Fairway Three')]]])->preventStrayPrompts();

    // 30 minutes: after the warm-up, 15 for Approach (two 7-minute Games) and 10 for Off the Tee (one).
    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    expect(gamesIn($session, 'approach'))->toBe(['Flag Two', 'Flag One'])
        ->and(gamesIn($session, 'off_the_tee'))->toBe(['Fairway Three']);
    GamePicker::assertPrompted(fn ($prompt) => str_contains($prompt->prompt, gameId('Flag Three')) && ! str_contains($prompt->prompt, '-2.00'));
});

it('retries once when the LLM picks a Game outside the eligible set, then uses the rules-based pick, silently', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    GamePicker::fake([['game_ids' => ['01NOTAGAME']], ['game_ids' => [gameId('Flag Two'), '01NOTAGAMEEITHER']]])->preventStrayPrompts();

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    GamePicker::assertPromptedTimes(2);
    // Least recently played, then by name: none has been played.
    expect(gamesIn($session, 'approach'))->toBe(['Flag One', 'Flag Three'])
        ->and(gamesIn($session, 'off_the_tee'))->toBe(['Fairway One'])
        ->and($session->json('ai_limit_reached'))->toBeFalse();
});

it('retries once when the LLM’s output isn’t in the shape asked for, then uses its pick', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    GamePicker::fake([['games' => [gameId('Flag Three')]], ['game_ids' => [gameId('Flag Two'), gameId('Fairway Three')]]])->preventStrayPrompts();

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    GamePicker::assertPromptedTimes(2);
    expect(gamesIn($session, 'approach'))->toBe(['Flag Two', 'Flag One'])
        ->and(gamesIn($session, 'off_the_tee'))->toBe(['Fairway Three']);
});

it('uses the rules-based pick with no retry when picking times out, errors or is refused', function (Closure $failure) {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    GamePicker::fake([$failure, ['game_ids' => [gameId('Flag Two')]]]);

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    GamePicker::assertPromptedTimes(1);
    expect(gamesIn($session, 'approach'))->toBe(['Flag One', 'Flag Three']);
})->with([
    'a timeout' => fn () => fn () => throw new ConnectionException('cURL error 28: Operation timed out after 60000 milliseconds'),
    'an API error' => fn () => fn () => throw new ProviderOverloadedException('Anthropic is overloaded.'),
    'a refusal' => fn () => fn () => 'I can’t help with that.',
]);

/**
 * A finished Practice Session at the range bay, started this long ago, that played these Games
 * with these Variations (the plain one where none is given).
 *
 * @param  array<string, Variation|null>  $games  by Game name
 */
function playedBefore(User $golfer, PracticeGround $ground, array $games, Carbon $startedAt): void
{
    app(CurrentGolfer::class)->set($golfer);
    $session = PracticeSession::create([
        'practice_ground_id' => $ground->id, 'date' => $startedAt->toDateString(), 'minutes' => 60, 'status' => 'completed', 'started_at' => $startedAt,
    ]);
    $position = 1;
    foreach ($games as $name => $variation) {
        $version = GameVersion::where('name', $name)->sole();
        $session->items()->create([
            'position' => $position++, 'kind' => 'game', 'sg_category' => $version->sg_category, 'facility_id' => facilityId('range_bay'), 'minutes' => 7,
            'game_id' => $version->game_id, 'game_version_id' => $version->id,
            'variation_id' => ($variation ?? $version->variations()->where('is_plain', true)->sole())->id, 'started_at' => $startedAt,
        ]);
    }
}

/** A Session Item of the Practice Session by its name. */
function itemNamed(TestResponse $session, string $name): array
{
    return collect($session->json('items'))->firstWhere('name', $name);
}

it('writes three Variations aimed at the current miss for each picked Game with none unplayed, one job per Game, with no difficulty numbers', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    playedBefore($golfer, $ground, array_fill_keys(['Flag One', 'Flag Two', 'Flag Three', 'Fairway One', 'Fairway Two', 'Fairway Three'], null), now()->subDay());
    GamePicker::fake([['game_ids' => [gameId('Flag Two'), gameId('Flag One'), gameId('Fairway Three')]]]);
    VariationWriter::fake(fn () => ['variations' => [
        'Water 20 m left of the target: land within {zone} m of it.',
        'Trees line the left: land within {zone} m of the target.',
        'Out of bounds left: land within {zone} m of the target.',
        'A bunker guards the left: land within {zone} m of the target.',
    ]])->preventStrayPrompts();

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    VariationWriter::assertPromptedTimes(3);
    VariationWriter::assertPrompted(fn ($prompt) => str_contains($prompt->prompt, 'Play Fairway Three.') && str_contains($prompt->prompt, '"miss": "left"'));
    // Level 2 from the Handicap Index of 12.0: a 25 m zone. The one with a distance of its own is dropped.
    $written = ['Trees line the left: land within 25 m of the target.', 'Out of bounds left: land within 25 m of the target.', 'A bunker guards the left: land within 25 m of the target.'];
    expect(itemNamed($session, 'Fairway Three')['wording'])->toBeIn($written)
        ->and(itemNamed($session, 'Fairway Three')['focus'])->toBe('Worded for your left miss')
        ->and(itemNamed($session, 'Flag Two')['wording'])->toBeIn($written)
        ->and(itemNamed($session, 'Flag Two')['focus'])->toBeNull();
});

it('writes nothing for a Game at 12 Variations, and replays the least recently played, preferring a miss match', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    $fairway = GameVersion::where('name', 'Fairway One')->sole();
    $variation = fn (string $wording, ?string $miss) => tap($fairway->variations()->make(['wording' => $wording, 'miss_direction' => $miss, 'is_plain' => false])->forceFill(['user_id' => $golfer->id]))->save();
    // The plain one and 11 written, each played: the least recently played misses right.
    playedBefore($golfer, $ground, ['Fairway One' => $variation('Right of the target is out: land within {zone} m.', 'right')], now()->subDays(30));
    playedBefore($golfer, $ground, ['Fairway One' => $variation('Trees left: land within {zone} m.', 'left')], now()->subDays(20));
    playedBefore($golfer, $ground, ['Fairway One' => $variation('Water left: land within {zone} m.', 'left')], now()->subDays(10));
    foreach (range(1, 9) as $daysAgo) {
        playedBefore($golfer, $ground, ['Fairway One' => $variation("Scenario {$daysAgo}: land within {zone} m.", null)], now()->subDays($daysAgo)->subHour());
    }
    playedBefore($golfer, $ground, ['Fairway One' => null], now()->subHours(2));
    // The previous session's Games are avoided where others fit, so the last one plays another Game.
    playedBefore($golfer, $ground, ['Flag One' => null], now()->subHour());
    GamePicker::fake([['game_ids' => [gameId('Fairway One')]]]);
    VariationWriter::fake()->preventStrayPrompts();

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    VariationWriter::assertNeverPrompted();
    expect(itemNamed($session, 'Fairway One')['wording'])->toBe('Trees left: land within 25 m.');
});

/** An LLM call the golfer has already made, costing this much, in their local month. */
function spent(User $golfer, string $month, string $cost): void
{
    app(CurrentGolfer::class)->set($golfer);
    LlmCall::create([
        'purpose' => 'pick_games', 'model' => 'claude-opus-5-5', 'uncached_input_tokens' => 0, 'output_tokens' => 0,
        'cache_read_tokens' => 0, 'cache_write_tokens' => 0, 'cost' => $cost, 'month' => $month,
    ]);
}

it('makes no LLM call once the golfer\'s usage this local month reaches their cap, uses the rules-based pick, and says "AI limit reached"', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    playedBefore($golfer, $ground, ['Flag One' => null, 'Flag Two' => null, 'Flag Three' => null], now()->subMonths(2));
    spent($golfer, '2026-11', '4.00');
    spent($golfer, '2026-12', '3.00');
    spent($golfer, '2026-12', '2.00');
    GamePicker::fake([['game_ids' => [gameId('Flag Two')]]]);
    VariationWriter::fake()->preventStrayPrompts();
    // 23:30 on 31 December in Johannesburg, the golfer's timezone.
    $this->travelTo(Carbon::parse('2026-12-31 21:30', 'UTC'));

    $capped = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    GamePicker::assertNeverPrompted();
    VariationWriter::assertNeverPrompted();
    expect($capped->json('ai_limit_reached'))->toBeTrue()
        ->and(gamesIn($capped, 'approach'))->toBe(['Flag One', 'Flag Three']);

    // Half past midnight on 1 January there: a new month under the cap.
    $this->travelTo(Carbon::parse('2026-12-31 22:30', 'UTC'));
    $fresh = generateSession($this, setupFor($ground, ['minutes' => 30]));

    GamePicker::assertPromptedTimes(1);
    expect($fresh->json('ai_limit_reached'))->toBeFalse()
        ->and(gamesIn($fresh, 'approach'))->toBe(['Flag Two', 'Flag One']);
});

it('records every LLM call, failed ones included, with its purpose, model, tokens, cost and local month', function () {
    llmOn();
    [$golfer, $ground] = llmGolfer();
    playedBefore($golfer, $ground, ['Fairway One' => null, 'Fairway Two' => null, 'Fairway Three' => null], now()->subDay());
    GamePicker::fake([new StructuredTextResponse(
        ['game_ids' => [gameId('Flag Two'), gameId('Fairway Three')]], '{}',
        new TextUsage(inputTokens: 12_000, outputTokens: 800, cacheReadInputTokens: 3_000, cacheWriteInputTokens: 1_000),
        new Meta('anthropic', 'claude-opus-5-5'),
    )]);
    VariationWriter::fake([fn () => throw new ConnectionException('cURL error 28: Operation timed out')]);
    $this->travelTo(Carbon::parse('2026-12-22 09:00', 'Africa/Johannesburg'));

    generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 30]));

    $this->actingAs(admin())->get('/admin/llm-usage')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/llm-usage')
            ->where('month', '2026-12')
            ->where('calls', [
                [
                    'golfer' => $golfer->email, 'purpose' => 'write_variations', 'model' => 'claude-opus-5-5', 'uncached_input_tokens' => 0, 'output_tokens' => 0,
                    'cache_read_tokens' => 0, 'cache_write_tokens' => 0, 'cost' => '0.000000', 'month' => '2026-12', 'failed' => true,
                ],
                [
                    // 8,000 uncached at $4, 800 out at $20, 3,000 cache reads at $0.20 and 1,000 cache writes at $5 a million.
                    'golfer' => $golfer->email, 'purpose' => 'pick_games', 'model' => 'claude-opus-5-5', 'uncached_input_tokens' => 8_000, 'output_tokens' => 800,
                    'cache_read_tokens' => 3_000, 'cache_write_tokens' => 1_000, 'cost' => '0.053600', 'month' => '2026-12', 'failed' => false,
                ],
            ]));
});

it('lets an admin see LLM usage and cost across golfers and change a golfer\'s monthly cap, and refuses a golfer', function () {
    $golfer = golfer();
    $other = golfer();
    $this->travelTo(Carbon::parse('2026-12-22 09:00', 'Africa/Johannesburg'));
    spent($golfer, '2026-12', '1.25');
    spent($golfer, '2026-12', '0.50');
    spent($golfer, '2026-11', '4.00');
    spent($other, '2026-12', '0.10');
    $admin = admin();

    $this->actingAs($admin)->put("/admin/llm-usage/{$golfer->id}", ['llm_monthly_cap' => 12.5])
        ->assertRedirect('/admin/llm-usage')
        ->assertSessionHasNoErrors();
    $this->get('/admin/llm-usage')->assertInertia(fn (Assert $page) => $page
        ->where('golfers', fn ($golfers) => collect($golfers)->keyBy('email')->only([$golfer->email, $other->email])->map(fn ($row) => [$row['cap'], $row['month_cost'], $row['month_calls']])->all() == [
            $golfer->email => ['12.50', '1.750000', 2],
            $other->email => ['5.00', '0.100000', 1],
        ]));
    $this->put("/admin/llm-usage/{$golfer->id}", ['llm_monthly_cap' => -1])->assertSessionHasErrors('llm_monthly_cap');

    $this->actingAs($golfer)->get('/admin/llm-usage')->assertForbidden();
    $this->put("/admin/llm-usage/{$other->id}", ['llm_monthly_cap' => 100])->assertForbidden();
});

it('shows the finished Practice Session when the phone polls its Generation or reopens the app, and fails a Generation left unfinished', function () {
    Queue::fake();
    [$golfer, $ground] = llmGolfer();
    $id = $this->actingAs($golfer)->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 30]))->assertAccepted()->json('id');
    $this->getJson("/api/generations/{$id}")->assertOk()->assertJsonPath('status', 'pending')->assertJsonPath('practice_session', null);

    // The queue worker runs the job.
    Queue::pushed(RunGeneration::class)->first()->handle(app(Generator::class));
    app(CurrentGolfer::class)->clear();

    $done = $this->getJson("/api/generations/{$id}")->assertOk()->assertJsonPath('status', 'completed');
    expect($done->json('practice_session.id'))->toBe($done->json('practice_session_id'))
        ->and(gamesIn(new TestResponse(response()->json($done->json('practice_session'))), 'approach'))->toBe(['Flag One', 'Flag Three']);

    $stuck = $this->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 30]))->json('id');
    $this->travel(Generation::STALE_MINUTES + 1)->minutes();
    $this->getJson("/api/generations/{$stuck}")->assertOk()->assertJsonPath('status', 'failed')->assertJsonPath('error', 'This took too long. Try again.');
});

it('never shows another golfer\'s Generation, nor returns it for their request id', function () {
    $requestId = (string) Str::uuid7();
    assertGolferIsolation(
        fn () => Generation::create(['request_id' => $requestId, 'status' => 'pending', 'input' => []]),
        fn (Generation $generation) => [test()->getJson("/api/generations/{$generation->id}")],
    );

    Queue::fake();
    $ground = groundWith(auth()->user(), ['range_bay']);
    llmCatalogue();
    $this->postJson('/api/unplanned-sessions', setupFor($ground, ['request_id' => $requestId]))->assertAccepted();
});
