<?php

use App\Jobs\DraftGame;
use App\Llm\GameDrafter;
use App\Models\GameVersion;
use App\Models\Generation;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Ai\Exceptions\ProviderOverloadedException;
use Laravel\Ai\Responses\Data\Meta;
use Laravel\Ai\Responses\Data\TextUsage;
use Laravel\Ai\Responses\StructuredTextResponse;

/** What the admin asks for: an Approach Game at the range bay for 100-150 m, with an idea. */
function draftRequest(array $overrides = []): array
{
    return [
        'request_id' => (string) Str::uuid7(),
        'sg_category' => 'approach',
        'facility_ids' => [facilityId('range_bay')],
        'distance_group_id' => distanceGroupId('approach', '100-150'),
        'idea' => 'Alternate between two flags each ball.',
        ...$overrides,
    ];
}

/** A Game in the content format the LLM answers in, one that passes the publish check unless changed. */
function draftedGame(array $overrides = []): array
{
    return ['game' => [
        'name' => 'Two Flag Switch',
        'facilities' => ['range_bay'],
        'features' => ['target_flags'],
        'distanceGroups' => ['100-150'],
        'balls' => 10,
        'estimatedMinutes' => null,
        'rules' => 'Pick two flags between 100 and 150 m. Alternate flags each ball. Land within {zone} m of the flag.',
        'scoring' => '1 point per ball that first lands inside the zone.',
        'score' => ['better' => 'higher', 'entry' => 'counter', 'padValues' => []],
        'open' => ['target order'],
        'levels' => collect([30, 24, 18, 14, 10])->map(fn (int $zone, int $index) => [
            'level' => $index + 1,
            'settings' => [['key' => 'zone', 'value' => (string) $zone]],
            'up' => 6,
            'down' => 2,
        ])->all(),
        'source' => ['concept' => 'Alternating targets'],
        ...$overrides,
    ]];
}

it('opens an LLM Draft that passes the publish check on the review screen, as a draft version with origin LLM and all its Levels', function () {
    llmOn();
    GameDrafter::fake([draftedGame()])->preventStrayPrompts();

    $poll = $this->actingAs(admin())->post('/admin/drafts', draftRequest())
        ->assertSessionHasNoErrors()
        ->assertRedirect()
        ->headers->get('Location');

    $review = $this->get($poll)->assertRedirect()->headers->get('Location');
    $draft = GameVersion::where('name', 'Two Flag Switch')->firstOrFail();
    expect($review)->toEndWith("/admin/catalogue?item={$draft->id}");
    $this->get($review)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/catalogue')
            ->has('drafts', 1)
            ->has('games', 0)
            ->where('drafts.0.id', $draft->id)
            ->where('drafts.0.name', 'Two Flag Switch')
            ->where('drafts.0.status', 'draft')
            ->where('drafts.0.origin', 'llm')
            ->where('drafts.0.sg_category', 'approach')
            ->where('drafts.0.facility_ids', [facilityId('range_bay')])
            ->where('drafts.0.feature_ids', [featureId('range_bay', 'target_flags')])
            ->where('drafts.0.distance_group_ids', [distanceGroupId('approach', '100-150')])
            ->where('drafts.0.open', ['target order'])
            ->where('drafts.0.levels', fn ($levels) => collect($levels)->map(fn ($level) => [$level['level'], $level['settings']['zone'], $level['up'], $level['down']])->all() == [
                [1, '30', 6, 2], [2, '24', 6, 2], [3, '18', 6, 2], [4, '14', 6, 2], [5, '10', 6, 2],
            ]));
});

it('retries a Draft that fails the checks once, telling the LLM why, then opens the retry', function () {
    llmOn();
    $fourLevels = draftedGame();
    array_pop($fourLevels['game']['levels']);
    GameDrafter::fake([$fourLevels, draftedGame()])->preventStrayPrompts();

    $poll = $this->actingAs(admin())->post('/admin/drafts', draftRequest())->headers->get('Location');

    $this->get($poll)->assertRedirect();
    GameDrafter::assertPromptedTimes(2);
    GameDrafter::assertPrompted(fn ($prompt) => str_contains($prompt->prompt, 'A Game has five Levels or none.'));
});

it('retries a Draft with no Levels, since an LLM Draft includes all five', function () {
    llmOn();
    GameDrafter::fake([
        draftedGame(['rules' => 'Pick two flags between 100 and 150 m. Alternate flags each ball. Land within 20 m of the flag.', 'levels' => []]),
        draftedGame(),
    ])->preventStrayPrompts();

    $poll = $this->actingAs(admin())->post('/admin/drafts', draftRequest())->headers->get('Location');

    $this->get($poll)->assertRedirect();
    GameDrafter::assertPromptedTimes(2);
    GameDrafter::assertPrompted(fn ($prompt) => str_contains($prompt->prompt, 'Give exactly five Levels.'));
    expect(GameVersion::where('name', 'Two Flag Switch')->firstOrFail()->levels()->count())->toBe(5);
});

it('shows on screen why there\'s no Draft when the retry fails the checks too', function () {
    llmOn();
    $wrongWay = draftedGame();
    $wrongWay['game']['levels'][2]['up'] = 1;
    GameDrafter::fake([
        draftedGame(['facilities' => ['range_bay', 'putting_green']]),
        $wrongWay,
    ])->preventStrayPrompts();

    $poll = $this->actingAs(admin())->post('/admin/drafts', draftRequest())->headers->get('Location');

    $this->get($poll)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/draft')
            ->where('generation.status', 'failed')
            ->where('generation.error', 'The LLM’s Draft failed the checks twice. The last problem: Level 3: with higher is better, the up target must be above the down target.'));
    GameDrafter::assertPromptedTimes(2);
    $this->get('/admin/catalogue')->assertInertia(fn (Assert $page) => $page->has('drafts', 0)->has('games', 0));
});

it('shows the LLM the existing Games in the SG Category asked for', function () {
    llmOn();
    catalogueGame('Flag Zone', 'approach', ['rules' => 'Land within {zone} m of the flag.']);
    GameVersion::factory()->create(['name' => 'Ladder Draft', 'sg_category' => 'approach']);
    catalogueGame('Fairway Finder', 'off_the_tee');
    GameDrafter::fake([draftedGame()])->preventStrayPrompts();

    $this->actingAs(admin())->post('/admin/drafts', draftRequest());

    GameDrafter::assertPrompted(fn ($prompt) => str_contains($prompt->prompt, 'Flag Zone')
        && str_contains($prompt->prompt, 'Land within {zone} m of the flag.')
        && str_contains($prompt->prompt, 'Ladder Draft')
        && str_contains($prompt->prompt, 'Alternate between two flags each ball.')
        && str_contains($prompt->prompt, '100-150')
        && ! str_contains($prompt->prompt, 'Fairway Finder'));
});

it('switches LLM drafting off for an admin at their monthly cap, and leaves writing a Game by hand', function () {
    llmOn();
    $admin = admin();
    spent($admin, now('Africa/Johannesburg')->format('Y-m'), '5.00');
    GameDrafter::fake()->preventStrayPrompts();

    $this->actingAs($admin)->get('/admin/drafts/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/draft')->where('llm_drafting', false)->where('ai_limit_reached', true)->where('generation', null));
    $this->post('/admin/drafts', draftRequest())->assertSessionHasErrors(['llm' => 'This month’s AI drafting is used up. Write the Game by hand instead.']);
    GameDrafter::assertNeverPrompted();

    $this->get('/admin/games/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/game')->where('game', null));
});

it('says the LLM is switched off, not that the AI limit is reached, while there’s no API key', function () {
    GameDrafter::fake()->preventStrayPrompts();

    $this->actingAs(admin())->get('/admin/drafts/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('llm_drafting', false)->where('ai_limit_reached', false));
    $this->post('/admin/drafts', draftRequest())
        ->assertSessionHasErrors(['llm' => 'The LLM is switched off, so it can’t write a Draft. Write the Game by hand instead.']);
    GameDrafter::assertNeverPrompted();
});

it('counts a Draft call against the admin’s own cap', function () {
    llmOn();
    $admin = admin();
    $other = admin();
    $this->travelTo(Carbon::parse('2026-12-22 09:00', 'Africa/Johannesburg'));
    $this->actingAs($admin)->put("/admin/llm-usage/{$admin->id}", ['llm_monthly_cap' => 0.05]);
    GameDrafter::fake([new StructuredTextResponse(
        draftedGame(), '{}',
        new TextUsage(inputTokens: 6_000, outputTokens: 2_000),
        new Meta('anthropic', 'claude-opus-5-5'),
    )]);
    $this->get('/admin/drafts/create')->assertInertia(fn (Assert $page) => $page->where('llm_drafting', true));

    $this->post('/admin/drafts', draftRequest());

    // 6,000 in at $4 and 2,000 out at $20 a million: $0.064, over the $0.05 cap.
    $this->get('/admin/llm-usage')->assertInertia(fn (Assert $page) => $page
        ->where('calls.0.golfer', $admin->email)
        ->where('calls.0.purpose', 'draft_game')
        ->where('calls.0.cost', '0.064000')
        ->where('golfers', fn ($golfers) => collect($golfers)->keyBy('email')->only([$admin->email, $other->email])->map(fn ($row) => $row['month_cost'])->all() == [
            $admin->email => '0.064000',
            $other->email => '0.000000',
        ]));
    $this->get('/admin/drafts/create')->assertInertia(fn (Assert $page) => $page->where('llm_drafting', false));
    $this->actingAs($other)->get('/admin/drafts/create')->assertInertia(fn (Assert $page) => $page->where('llm_drafting', true));
});

it('shows on screen, with no retry, when drafting times out, errors or is refused', function (Closure $failure, string $error) {
    llmOn();
    GameDrafter::fake([$failure, draftedGame()]);

    $poll = $this->actingAs(admin())->post('/admin/drafts', draftRequest())->headers->get('Location');

    $this->get($poll)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('generation.status', 'failed')
        ->where('generation.error', $error));
    GameDrafter::assertPromptedTimes(1);
})->with([
    'a timeout' => [fn () => fn () => throw new ConnectionException('cURL error 28: Operation timed out after 60000 milliseconds'), 'The LLM couldn’t be reached, or took too long. Try again.'],
    'an API error' => [fn () => fn () => throw new ProviderOverloadedException('Anthropic is overloaded.'), 'The LLM couldn’t be reached, or took too long. Try again.'],
    'a refusal' => [fn () => fn () => 'I can’t help with that.', 'The LLM declined to write this Draft. Try another idea.'],
]);

it('shows a running Draft Generation while the LLM writes, and a repeat request finds it', function () {
    Queue::fake();
    llmOn();
    $request = draftRequest();

    $poll = $this->actingAs(admin())->post('/admin/drafts', $request)->headers->get('Location');
    expect($this->post('/admin/drafts', $request)->headers->get('Location'))->toBe($poll);

    $this->get($poll)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('generation.status', 'pending')
        ->where('llm_drafting', true));
    Queue::assertPushed(DraftGame::class, 1);
});

it('refuses drafting to a golfer and Facilities the SG Category isn’t played at', function () {
    llmOn();
    $this->actingAs(golfer())->get('/admin/drafts/create')->assertForbidden();
    $this->post('/admin/drafts', draftRequest())->assertForbidden();

    $this->actingAs(admin())->post('/admin/drafts', draftRequest(['facility_ids' => [facilityId('putting_green')]]))
        ->assertSessionHasErrors(['facility_ids' => 'Approach Games are played at the range bay only.']);
    $this->post('/admin/drafts', draftRequest(['distance_group_id' => distanceGroupId('putting', '1-3')]))->assertSessionHasErrors('distance_group_id');
});

it('never shows another admin’s Draft Generation', function () {
    $requestId = (string) Str::uuid7();
    assertGolferIsolation(
        fn () => Generation::create(['request_id' => $requestId, 'status' => 'pending', 'input' => []]),
        fn (Generation $generation) => [test()->actingAs(admin())->get("/admin/drafts/create?generation={$generation->id}")],
    );
});
