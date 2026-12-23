<?php

use App\Auth\CurrentGolfer;
use App\Models\Baseline;
use App\Models\Drill;
use App\Models\GameVersion;
use App\Models\Generation;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use App\Models\Round;
use App\Models\SgBand;
use App\Models\User;
use App\Practice\Generator;
use App\Practice\Setup;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/** A small Catalogue: two Games and a Drill in each SG Category, 10 balls each. */
function smallCatalogue(): void
{
    foreach (['off_the_tee' => 'Fairway', 'approach' => 'Flag', 'short_game' => 'Chip', 'putting' => 'Putt'] as $category => $word) {
        catalogueGame("{$word} Game One", $category);
        catalogueGame("{$word} Game Two", $category);
        catalogueDrill("{$word} Drill", $category);
    }
}

it('gives the weakest SG Category two-thirds of the time after the warm-up and the next-weakest one-third, in 5-minute steps', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    generateSession($this->actingAs($golfer), setupFor($ground))
        ->assertOk()
        ->assertJsonPath('status', 'planned')
        ->assertJsonPath('minutes', 60)
        // 60 minutes less the 5-minute warm-up leaves 55: two-thirds is 36.7, so 35 for Putting, 20 for Approach.
        ->assertJsonPath('categories', [
            ['sg_category' => 'putting', 'minutes' => 35],
            ['sg_category' => 'approach', 'minutes' => 20],
        ])
        ->assertJsonPath('skips', []);
});

it('treats the SG Categories equally with no Rounds, sharing the time evenly', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);

    generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 45]))
        ->assertOk()
        ->assertJsonPath('categories', [
            ['sg_category' => 'off_the_tee', 'minutes' => 20],
            ['sg_category' => 'approach', 'minutes' => 20],
        ]);
});

it('shares an uneven time in 5-minute steps with no Rounds, the first SG Category taking the extra 5', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);

    // 55 minutes after the warm-up don't halve into 5-minute steps.
    generateSession($this->actingAs($golfer), setupFor($ground))
        ->assertOk()
        ->assertJsonPath('categories', [
            ['sg_category' => 'off_the_tee', 'minutes' => 30],
            ['sg_category' => 'approach', 'minutes' => 25],
        ]);
});

it('refuses minutes that aren\'t a multiple of 5', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);

    generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 62]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('minutes');
});

it('moves the share of an SG Category with no Facility today to the next-weakest that can be practised, and records the skip', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    generateSession($this->actingAs($golfer), setupFor($ground, ['facility_ids' => [facilityId('range_bay')]]))
        ->assertOk()
        ->assertJsonPath('categories', [
            ['sg_category' => 'approach', 'minutes' => 35],
            ['sg_category' => 'off_the_tee', 'minutes' => 20],
        ])
        // Short Game can be played at a range bay, but none of its Games are.
        ->assertJsonPath('skips', [
            ['sg_category' => 'putting', 'reason' => 'no putting green today'],
            ['sg_category' => 'short_game', 'reason' => 'no chipping area or practice bunker today'],
        ]);
});

/**
 * Putting then Approach, with durations easy to add up: at the putting green 30 seconds a ball,
 * at the range bay 40.
 */
function timedCatalogue(User $golfer): PracticeGround
{
    catalogueDrill('Gate', 'putting', balls: 20);                            // 10 min
    catalogueGame('Ladder', 'putting', ['balls' => null, 'estimated_minutes' => 10]);
    catalogueGame('Putt A', 'putting');                                    // 10 balls: 5 min
    catalogueGame('Putt B', 'putting');
    catalogueGame('Putt C', 'putting');
    catalogueDrill('Wedge', 'approach', balls: 6);                           // 4 min
    catalogueGame('Flag A', 'approach');                                   // 10 balls: 7 min
    catalogueGame('Flag B', 'approach');
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);

    return groundWith($golfer, ['range_bay', 'putting_green']);
}

/** @return list<array{string, string, int}> each Session Item's kind, name and minutes */
function itemsOf(TestResponse $response): array
{
    return collect($response->json('items'))->map(fn (array $item) => [$item['kind'], $item['name'], $item['minutes']])->all();
}

it('fills each SG Category\'s block with about one-third Drill then two-thirds Games, timed by balls × pace or estimated minutes', function () {
    $golfer = golfer();
    $ground = timedCatalogue($golfer);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 50]))->assertOk();

    // 45 minutes after the warm-up: 30 for Putting, 15 for Approach.
    expect($response->json('categories'))->toBe([
        ['sg_category' => 'putting', 'minutes' => 30],
        ['sg_category' => 'approach', 'minutes' => 15],
    ]);
    expect(itemsOf($response))->toBe([
        ['warm_up', 'Warm-up', 5],
        ['drill', 'Gate', 10],
        ['game', 'Ladder', 10],
        ['game', 'Putt A', 5],
        ['game', 'Putt B', 5],
        ['drill', 'Wedge', 4],
        ['game', 'Flag A', 7],
    ]);
});

it('skips the Drill in a very short block', function () {
    $golfer = golfer();
    $ground = timedCatalogue($golfer);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 35]))->assertOk();

    // 30 minutes after the warm-up: Approach's 10 is too short for a Drill.
    expect($response->json('categories.1'))->toBe(['sg_category' => 'approach', 'minutes' => 10]);
    expect(collect(itemsOf($response))->filter(fn (array $item) => str_starts_with($item[1], 'Flag') || $item[1] === 'Wedge')->values()->all())
        ->toBe([['game', 'Flag A', 7]]);
});

it('limits only the range bay\'s time by a range ball cap', function () {
    $golfer = golfer();
    smallCatalogue();
    catalogueGame('Flag Game Three', 'approach');
    roundsWith($golfer, ['approach' => '-2.00', 'putting' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    // 30 balls at 40 seconds each are 20 minutes of range bay; Putting keeps its 20.
    $this->getJson('/api/unplanned-sessions/split?'.http_build_query(setupFor($ground, ['ball_cap' => 30])))
        ->assertOk()
        ->assertJsonPath('categories', [
            ['sg_category' => 'approach', 'minutes' => 20],
            ['sg_category' => 'putting', 'minutes' => 20],
        ])
        ->assertJsonPath('range_bay_minutes', 20);

    $response = generateSession($this, setupFor($ground, ['ball_cap' => 30]))
        ->assertOk()
        ->assertJsonPath('ball_cap', 30)
        ->assertJsonPath('categories', [
            ['sg_category' => 'approach', 'minutes' => 20],
            ['sg_category' => 'putting', 'minutes' => 20],
        ]);
    $range = collect($response->json('items'))->where('facility_id', facilityId('range_bay'))->where('kind', '!=', 'warm_up');
    expect($range->pluck('name')->all())->toBe(['Flag Game One', 'Flag Game Three', 'Flag Game Two'])
        ->and($range->sum('balls'))->toBe(30);
});

it('previews the split without a ball cap\'s note when the cap leaves the range bay its time', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['approach' => '-2.00', 'putting' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    $this->actingAs($golfer)
        ->getJson('/api/unplanned-sessions/split?'.http_build_query(setupFor($ground, ['ball_cap' => 100])))
        ->assertOk()
        ->assertJsonPath('categories.0', ['sg_category' => 'approach', 'minutes' => 35])
        ->assertJsonPath('range_bay_minutes', null);
});

it('orders a warm-up first, then Session Items grouped by Facility from the weakest SG Category\'s, weakest to strongest within each', function () {
    $golfer = golfer();
    catalogueGame('Chip A', 'short_game');                                 // chipping area, 10 balls: 13 min
    catalogueGame('Lob Range', 'short_game', facility: 'range_bay');       // 7 min, picked between the two at the chipping area
    catalogueGame('Zig Chip', 'short_game');
    catalogueGame('Flag A', 'approach');                                   // range bay, 7 min
    catalogueGame('Flag B', 'approach');
    roundsWith($golfer, ['short_game' => '-2.00', 'approach' => '-1.00', 'putting' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    $response = generateSession($this->actingAs($golfer), setupFor($ground))->assertOk();

    expect(collect($response->json('items'))->map(fn (array $item) => [$item['name'], $item['facility_name'], $item['sg_category']])->all())->toBe([
        ['Warm-up', 'Chipping area', null],
        ['Chip A', 'Chipping area', 'short_game'],
        ['Zig Chip', 'Chipping area', 'short_game'],
        ['Lob Range', 'Range bay', 'short_game'],
        ['Flag A', 'Range bay', 'approach'],
        ['Flag B', 'Range bay', 'approach'],
    ]);
});

/**
 * A Practice Session the golfer played some days ago, each of its Games started unless listed as not reached.
 *
 * @param  list<GameVersion>  $games
 * @param  list<GameVersion>  $notReached
 */
function playedSession(User $golfer, PracticeGround $ground, int $daysAgo, array $games, array $notReached = []): void
{
    app(CurrentGolfer::class)->set($golfer);
    $at = now()->subDays($daysAgo);
    $session = PracticeSession::create([
        'practice_ground_id' => $ground->id, 'date' => $at->toDateString(), 'minutes' => 60, 'status' => 'completed', 'started_at' => $at,
    ]);
    foreach ([...$games, ...$notReached] as $position => $version) {
        $session->items()->create([
            'position' => $position, 'kind' => 'game', 'sg_category' => $version->sg_category, 'facility_id' => facilityId('range_bay'),
            'minutes' => 7, 'balls' => 10, 'game_id' => $version->game_id, 'game_version_id' => $version->id,
            'started_at' => in_array($version, $notReached, true) ? null : $at,
        ]);
    }
}

it('picks the least recently played eligible Game, avoiding the previous Practice Session\'s Games where another fits', function () {
    $golfer = golfer();
    [$a, $b, $c, $d] = array_map(fn (string $name) => catalogueGame($name, 'approach'), ['Flag A', 'Flag B', 'Flag C', 'Flag D']);
    catalogueGame('Fairway A', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    $ground = groundWith($golfer, ['range_bay']);
    playedSession($golfer, $ground, 30, [$d]);
    playedSession($golfer, $ground, 10, [$c, $a]);
    // Flag B was never reached, so it's never been played, but it was in the previous Practice Session.
    playedSession($golfer, $ground, 1, [$a], notReached: [$b]);

    // 15 minutes after the warm-up: Approach's 10 fits one 7-minute Game.
    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect(collect($response->json('items'))->where('sg_category', 'approach')->pluck('name')->all())->toBe(['Flag D']);
});

it('picks from the previous Practice Session\'s Games when nothing else fits, but never the same Game twice', function () {
    $golfer = golfer();
    $flag = catalogueGame('Flag A', 'approach');
    catalogueGame('Fairway A', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    $ground = groundWith($golfer, ['range_bay']);
    playedSession($golfer, $ground, 1, [$flag]);

    // Approach has 37 minutes, room for five of its one 7-minute Game.
    $response = generateSession($this->actingAs($golfer), setupFor($ground))->assertOk();

    expect(collect($response->json('items'))->where('sg_category', 'approach')->pluck('name')->all())->toBe(['Flag A']);
});

it('swaps a Session Item for another in the same SG Category, least recently played first, and regenerates the Unplanned Session', function () {
    $golfer = golfer();
    smallCatalogue();
    catalogueGame('Flag Game Three', 'approach');
    catalogueGame('Flag Game Four', 'approach');
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    // 55 minutes leave Approach 15: two 7-minute Games, the 10-minute Drill being more than a third.
    $session = generateSession($this, setupFor($ground, ['minutes' => 55]))->assertOk()->json();
    $item = collect($session['items'])->firstWhere('name', 'Flag Game Four');

    $alternatives = $this->getJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}/alternatives")->assertOk();
    expect(collect($alternatives->json())->pluck('name')->all())->toBe(['Flag Game Three', 'Flag Game Two']);

    $this->putJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}", ['id' => $alternatives->json('0.id')])
        ->assertOk()
        ->assertJsonPath("items.{$item['position']}.name", 'Flag Game Three')
        ->assertJsonPath("items.{$item['position']}.sg_category", 'approach')
        ->assertJsonPath("items.{$item['position']}.kind", 'game');

    // Only another of the same SG Category and kind will do.
    $putting = collect($session['items'])->firstWhere('sg_category', 'putting');
    $this->putJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}", ['id' => $putting['game_id'] ?? $putting['drill_id']])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['id' => 'Pick another Game in the same SG Category that fits today.']);

    // New Session Items, avoiding the Games they replace where others fit. Practice Sessions
    // aren't deletable, so it's the same Unplanned Session.
    $regenerated = generateSession($this, setupFor($ground, ['minutes' => 55]))->assertOk();
    expect($regenerated->json('id'))->toBe($session['id'])
        ->and(collect($regenerated->json('items'))->where('kind', 'game')->where('sg_category', 'approach')->pluck('name')->all())
        ->toBe(['Flag Game Four', 'Flag Game Two'])
        ->and($regenerated->json('categories'))->toHaveCount(2);
    $this->getJson("/api/practice-sessions/{$session['id']}")->assertOk()->assertJsonPath('status', 'planned');
    expect(PracticeSession::withoutGlobalScopes()->count())->toBe(1);
});

it('swaps a Session Item only for one that fits its time', function () {
    $golfer = golfer();
    smallCatalogue();
    catalogueGame('Flag Game Three', 'approach');
    catalogueGame('Flag Marathon', 'approach', ['balls' => null, 'estimated_minutes' => 30]);
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    $session = generateSession($this, setupFor($ground))->assertOk()->json();
    $item = collect($session['items'])->where('sg_category', 'approach')->firstWhere('kind', 'game');

    $alternatives = $this->getJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}/alternatives")->assertOk();
    expect(collect($alternatives->json())->pluck('name')->all())->not->toContain('Flag Marathon');
    $this->putJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}", ['id' => GameVersion::firstWhere('name', 'Flag Marathon')->game_id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['id' => 'Pick another Game in the same SG Category that fits today.']);
});

/** Publishes the next version of a Game, retiring the one it replaces, as the Game editor does. */
function nextVersion(GameVersion $version, array $attributes = []): GameVersion
{
    $version->update(['status' => 'retired', 'retired_at' => now(), 'replaced_at' => now()]);

    return catalogueGame($version->name, $version->sg_category->value, ['game_id' => $version->game_id, 'version' => $version->version + 1, ...$attributes]);
}

it('starts a never-played Game at the Level for the Handicap Index on the latest Round, with that Level\'s targets and wording', function () {
    $golfer = golfer();
    catalogueGame('Flag A', 'approach');
    catalogueGame('Fairway A', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50'], handicapIndex: '12.0');
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);
    $id = generateSession($this, setupFor($ground))->json('id');

    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk()->assertJsonPath('status', 'in_progress');

    // 10.0–19.9 starts at Level 2: a 25 m zone, up 6, down 2.
    $flag = collect($this->getJson("/api/practice-sessions/{$id}")->json('items'))->firstWhere('name', 'Flag A');
    expect($flag)->toMatchArray([
        'level' => 2,
        'starting_level' => true,
        'up' => 6,
        'down' => 2,
        'wording' => 'Play Flag A. Land within 25 m of the target.',
    ]);
});

it('resolves every Session Item when the Practice Session starts: the latest version, and a replacement for a retired Game', function () {
    $golfer = golfer();
    $flag = catalogueGame('Flag A', 'approach');
    $fairway = catalogueGame('Fairway A', 'off_the_tee');
    catalogueGame('Fairway B', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50'], handicapIndex: '4.0');
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);
    // 15 minutes after the warm-up: one Game for Approach and one for Off the Tee.
    $id = generateSession($this, setupFor($ground, ['minutes' => 20]))->json('id');

    $v2 = nextVersion($flag, ['rules' => 'Play Flag A v2. Land within {zone} m.']);
    $fairway->update(['status' => 'retired', 'retired_at' => now()]);

    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk();

    $items = collect($this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('status', 'in_progress')->json('items'));
    // 3.0–9.9 starts at Level 3: a 20 m zone.
    expect($items->firstWhere('sg_category', 'approach'))->toMatchArray([
        'game_version_id' => $v2->id,
        'level' => 3,
        'wording' => 'Play Flag A v2. Land within 20 m.',
    ]);
    expect($items->firstWhere('sg_category', 'off_the_tee'))->toMatchArray([
        'name' => 'Fairway B',
        'level' => 3,
        'up' => 7,
        'down' => 3,
    ]);
});

it('changes nothing when starting fails part-way', function () {
    $golfer = golfer();
    $flag = catalogueGame('Flag A', 'approach');
    $fairway = catalogueGame('Fairway A', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);
    $id = generateSession($this, setupFor($ground, ['minutes' => 20]))->json('id');
    nextVersion($flag);
    // Retired with nothing else for Off the Tee to take its place.
    $fairway->update(['status' => 'retired', 'retired_at' => now()]);
    $before = $this->getJson("/api/practice-sessions/{$id}")->json();

    $this->postJson("/api/practice-sessions/{$id}/start")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['practice_session' => 'Fairway A has left the Catalogue and no other Game fits today. Regenerate the Practice Session.']);

    expect($this->getJson("/api/practice-sessions/{$id}")->json())->toBe($before)
        ->and($before['status'])->toBe('planned')
        ->and(collect($before['items'])->firstWhere('sg_category', 'approach')['game_version_id'])->toBe($flag->id);
});

it('refuses to start a Practice Session while another is in progress', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $first = generateSession($this, setupFor($ground))->json('id');
    $this->postJson("/api/practice-sessions/{$first}/start")->assertOk();
    $second = generateSession($this, setupFor($ground))->assertOk()->json('id');

    $this->postJson("/api/practice-sessions/{$second}/start")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['practice_session' => 'Finish the Practice Session in progress before starting another.']);

    $this->getJson("/api/practice-sessions/{$second}")->assertJsonPath('status', 'planned');
    $this->getJson("/api/practice-sessions/{$first}")->assertJsonPath('status', 'in_progress');
});

it('never shows, starts or swaps another golfer\'s Practice Session', function () {
    smallCatalogue();

    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());

            return app(Generator::class)->generate(Setup::of(groundWith($golfer)->load(PracticeGround::WITH), 60, [facilityId('range_bay')], null));
        },
        function (PracticeSession $session) {
            $item = $session->newQueryWithoutScopes()->find($session->id)->items()->withoutGlobalScopes()->where('kind', 'game')->first();

            return [
                test()->getJson("/api/practice-sessions/{$session->id}"),
                test()->postJson("/api/practice-sessions/{$session->id}/start"),
                test()->getJson("/api/practice-sessions/{$session->id}/items/{$item->id}/alternatives"),
                test()->putJson("/api/practice-sessions/{$session->id}/items/{$item->id}", ['id' => $item->game_id]),
            ];
        },
    );
});

it('refuses another golfer\'s Practice Ground as it does one that doesn\'t exist', function () {
    $other = groundWith(golfer());
    smallCatalogue();
    $golfer = golfer();

    foreach ([$other->id, (string) Str::uuid7()] as $groundId) {
        generateSession($this->actingAs($golfer), [...setupFor($other), 'practice_ground_id' => $groundId])->assertNotFound();
        $this->getJson('/api/unplanned-sessions/split?'.http_build_query([...setupFor($other), 'practice_ground_id' => $groundId]))
            ->assertNotFound();
    }

    // One of the golfer's own that's off their list is refused as a mistake.
    $archived = groundWith($golfer);
    $archived->update(['archived_at' => now()]);
    generateSession($this, setupFor($archived))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['practice_ground_id' => 'Pick one of your Practice Grounds.']);
});

it('starts from the setup used last time, or the first time from the first Practice Ground with all its Facilities, 60 minutes and no ball cap', function () {
    $golfer = golfer();
    smallCatalogue();
    $this->actingAs($golfer)->getJson('/api/unplanned-sessions/setup')->assertOk()->assertExactJson([
        'practice_ground_id' => null, 'minutes' => 60, 'facility_ids' => [], 'ball_cap' => null, 'sg_categories' => [], 'in_progress_id' => null,
    ]);

    $ground = groundWith($golfer, ['range_bay', 'putting_green']);
    $this->getJson('/api/unplanned-sessions/setup')->assertExactJson([
        'practice_ground_id' => $ground->id, 'minutes' => 60, 'facility_ids' => [facilityId('range_bay'), facilityId('putting_green')], 'ball_cap' => null, 'sg_categories' => [], 'in_progress_id' => null,
    ]);

    generateSession($this, setupFor($ground, ['minutes' => 45, 'facility_ids' => [facilityId('putting_green')], 'ball_cap' => 50]))->assertOk();
    $this->getJson('/api/unplanned-sessions/setup')->assertExactJson([
        'practice_ground_id' => $ground->id, 'minutes' => 45, 'facility_ids' => [facilityId('putting_green')], 'ball_cap' => 50, 'sg_categories' => [], 'in_progress_id' => null,
    ]);
});

it('refuses a setup with no Facilities, or one the Practice Ground lacks', function () {
    $golfer = golfer();
    $ground = groundWith($golfer, ['putting_green']);

    generateSession($this->actingAs($golfer), setupFor($ground, ['facility_ids' => []]))
        ->assertJsonValidationErrors(['facility_ids' => 'Pick at least one Facility on hand today.']);
    generateSession($this, setupFor($ground, ['facility_ids' => [facilityId('range_bay')]]))
        ->assertJsonValidationErrors(['facility_ids' => 'Pick only Facilities this Practice Ground has.']);
});

it('refuses to generate an Unplanned Session when no Game in the Catalogue fits today\'s Facilities', function () {
    $golfer = golfer();
    catalogueGame('Putt A', 'putting');
    $ground = groundWith($golfer, ['range_bay', 'putting_green']);

    generateSession($this->actingAs($golfer), setupFor($ground, ['facility_ids' => [facilityId('range_bay')]]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['facility_ids' => 'No Game in the Catalogue fits today’s Facilities.']);
    $this->getJson('/api/unplanned-sessions/setup')->assertJsonPath('facility_ids', [facilityId('range_bay'), facilityId('putting_green')]);
});

/**
 * The golfer's Rounds on one Baseline, latest first, with Approach the weakest SG Category and
 * Off the Tee the next. Each has its band values by band label, its advanced stats and its holes (18 unless given).
 *
 * @param  list<array{bands?: array<string, string>, stats?: array<string, int>, holes?: int}>  $rounds
 */
function roundsWithStats(User $golfer, array $rounds): void
{
    app(CurrentGolfer::class)->set($golfer);
    $baseline = Baseline::first() ?? Baseline::factory()->create();
    $bands = SgBand::all();
    foreach ($rounds as $daysAgo => $entered) {
        Round::factory()->create([
            'baseline_id' => $baseline->id,
            'played_on' => now()->subDays($daysAgo + 1)->toDateString(),
            'holes' => $entered['holes'] ?? 18,
            'sg_approach' => '-2.00', 'sg_off_the_tee' => '-1.00', 'sg_short_game' => '-0.50', 'sg_putting' => '0.50',
        ])->saveAdvancedStats(
            $entered['stats'] ?? [],
            collect($entered['bands'] ?? [])->mapWithKeys(fn (string $value, string $label) => [$bands->first(fn (SgBand $band) => $band->label() === $label)->id => $value])->all(),
        );
    }
}

/** Approach Games in each distance group, and one in none that comes first by name. */
function distanceCatalogue(): void
{
    catalogueGame('Flag A', 'approach');
    catalogueGame('Flag Mid', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '100-150')]);
    catalogueGame('Flag Long', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    catalogueGame('Fairway A', 'off_the_tee');
}

/** @return list<array{string, string|null}> each Approach Game's name and Focus line */
function approachGames(TestResponse $response): array
{
    return collect($response->json('items'))->where('sg_category', 'approach')->map(fn (array $item) => [$item['name'], $item['focus']])->values()->all();
}

it('works out the Approach distance Focus as the group lowest per 18 and prefers an eligible Game in it', function () {
    $golfer = golfer();
    distanceCatalogue();
    // By group: 50–100 m -0.50, -0.40, -0.20; 100–150 m -0.50, -1.20, -0.30; 150 m+ -1.50, -0.30, -0.70.
    roundsWithStats($golfer, [
        ['bands' => ['50–75 m' => '-0.50', '100–125 m' => '-0.50', '150–175 m' => '-1.00', '200+ m' => '-0.50']],
        ['bands' => ['75–100 m' => '-0.40', '125–150 m' => '-1.20', '175–200 m' => '-0.30']],
        ['bands' => ['50–75 m' => '-0.20', '100–125 m' => '-0.30', '150–175 m' => '-0.70']],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    // 15 minutes after the warm-up: one 7-minute Game for Approach.
    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([
        ['sg_category' => 'approach', 'distance_group_id' => distanceGroupId('approach', '150+'), 'distance_group' => '150 m+', 'miss' => null],
    ]);
    expect(approachGames($response))->toBe([['Flag Long', 'Picked for your 150 m+ Approach']]);
    $this->getJson("/api/practice-sessions/{$response->json('id')}")->assertJsonPath('focuses.0.distance_group', '150 m+');
});

it('has no Focus from a stat only one recent Round has, and picks as before', function () {
    $golfer = golfer();
    distanceCatalogue();
    roundsWithStats($golfer, [
        ['bands' => ['150–175 m' => '-2.00'], 'stats' => ['fairways_missed_left_percent' => 30, 'fairways_missed_right_percent' => 10]],
        [],
        [],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([])
        ->and(approachGames($response))->toBe([['Flag A', null]]);
});

it('has no Focus when two distance groups tie for lowest or two misses tie for most common', function () {
    $golfer = golfer();
    distanceCatalogue();
    $tied = [
        'bands' => ['100–125 m' => '-0.50', '125–150 m' => '-0.50', '150–175 m' => '-1.00', '50–75 m' => '-0.20'],
        'stats' => ['approach_miss_long_percent' => 10, 'approach_miss_short_percent' => 25, 'approach_miss_left_percent' => 25, 'approach_miss_right_percent' => 5],
    ];
    roundsWithStats($golfer, [$tied, $tied]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([])
        ->and(approachGames($response))->toBe([['Flag A', null]]);
});

it('works out the Off the Tee miss Focus from missed left % against missed right %', function () {
    $golfer = golfer();
    distanceCatalogue();
    roundsWithStats($golfer, [
        ['stats' => ['fairways_missed_left_percent' => 30, 'fairways_missed_right_percent' => 10]],
        ['stats' => ['fairways_missed_left_percent' => 30, 'fairways_missed_right_percent' => 10]],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([
        ['sg_category' => 'off_the_tee', 'distance_group_id' => null, 'distance_group' => null, 'miss' => 'left'],
    ]);
});

it('steers nothing by fairways hit %, penalties, Greens in Regulation %, up and downs % or sand saves %', function () {
    $golfer = golfer();
    distanceCatalogue();
    $stats = ['stats' => [
        'fairways_hit_percent' => 40, 'penalties' => 3, 'greens_in_regulation_percent' => 20, 'up_and_downs_percent' => 30, 'sand_saves_percent' => 10,
    ]];
    roundsWithStats($golfer, [$stats, $stats, $stats]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([])
        ->and(approachGames($response))->toBe([['Flag A', null]]);
});

it('uses any eligible Game when none matches the Focus, and removes recent repeats before the Focus nudges', function () {
    $golfer = golfer();
    distanceCatalogue();
    $long = GameVersion::firstWhere('name', 'Flag Long');
    $mid = GameVersion::firstWhere('name', 'Flag Mid');
    // 150 m+ is lowest; no Game works in 50–100 m.
    $bands = ['bands' => ['50–75 m' => '-0.10', '100–125 m' => '-0.30', '150–175 m' => '-0.90']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);

    // The previous Practice Session played the only Game in 150 m+.
    playedSession($golfer, $ground, 1, [$long]);
    $response = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk();
    expect($response->json('focuses.0.distance_group'))->toBe('150 m+')
        ->and(approachGames($response))->toBe([['Flag A', null]]);

    // Retired, nothing is left in the Focus.
    $long->update(['status' => 'retired', 'retired_at' => now()]);
    $mid->update(['status' => 'retired', 'retired_at' => now()]);
    $response = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk();
    expect(approachGames($response))->toBe([['Flag A', null]]);
});

it('prefers the Practice Session\'s Focus when swapping a Session Item or replacing a retired Game', function () {
    $golfer = golfer();
    distanceCatalogue();
    catalogueGame('Flag Long Two', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    $bands = ['bands' => ['50–75 m' => '-0.10', '100–125 m' => '-0.30', '150–175 m' => '-0.90']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);

    $session = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk()->json();
    $item = collect($session['items'])->firstWhere('name', 'Flag Long');

    $alternatives = $this->getJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}/alternatives")->assertOk();
    expect(collect($alternatives->json())->pluck('name')->all())->toBe(['Flag Long Two', 'Flag A', 'Flag Mid']);

    // Retired before the start, the Game is replaced by the other one in the Focus.
    GameVersion::firstWhere('name', 'Flag Long')->update(['status' => 'retired', 'retired_at' => now()]);
    $this->postJson("/api/practice-sessions/{$session['id']}/start")->assertOk();
    expect(approachGames($this->getJson("/api/practice-sessions/{$session['id']}")))->toBe([['Flag Long Two', 'Picked for your 150 m+ Approach']]);
});

it('leaves blank bands out, averaging each distance group over only the Rounds where it was entered', function () {
    $golfer = golfer();
    distanceCatalogue();
    // By group, blanks left out: 50–100 m +0.45, 100–150 m -0.50, 150 m+ -0.35. Counted as 0, 150 m+ would be lowest.
    roundsWithStats($golfer, [
        ['bands' => ['150–175 m' => '-0.30']],
        ['bands' => ['150–175 m' => '-0.30']],
        ['bands' => ['50–75 m' => '0.50', '100–125 m' => '-0.50', '150–175 m' => '-0.40']],
        ['bands' => ['50–75 m' => '0.40', '100–125 m' => '-0.50', '150–175 m' => '-0.40']],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses.0.distance_group'))->toBe('100–150 m')
        ->and(approachGames($response))->toBe([['Flag Mid', 'Picked for your 100–150 m Approach']]);
});

it('never makes a distance group the Focus when fewer than 2 recent Rounds entered it', function () {
    $golfer = golfer();
    distanceCatalogue();
    // 150 m+ is entered in one Round only, so 100–150 m (-0.30 against +0.20) is the Focus.
    roundsWithStats($golfer, [
        ['bands' => ['150–175 m' => '-2.00']],
        ['bands' => ['50–75 m' => '0.20', '100–125 m' => '-0.30']],
        ['bands' => ['50–75 m' => '0.20', '100–125 m' => '-0.30']],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses.0.distance_group'))->toBe('100–150 m');
});

it('scales a 9-hole Round\'s band SG to 18 holes', function () {
    $golfer = golfer();
    distanceCatalogue();
    // Per 18: 50–100 m averages -0.33; 150 m+ averages -0.60 with the 9 doubled, but only -0.30 without.
    roundsWithStats($golfer, [
        ['holes' => 9, 'bands' => ['50–75 m' => '0.00', '100–125 m' => '0.00', '150–175 m' => '-0.90']],
        ['bands' => ['50–75 m' => '-0.50', '100–125 m' => '0.00', '150–175 m' => '0.00']],
        ['bands' => ['50–75 m' => '-0.50', '100–125 m' => '0.00', '150–175 m' => '0.00']],
    ]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses.0.distance_group'))->toBe('150 m+');
});

it('has no Focus when the lowest distance group is within 0.10 SG per 18 of the next, or the most common miss within 5 percentage points', function () {
    $golfer = golfer();
    distanceCatalogue();
    $close = [
        'bands' => ['50–75 m' => '0.20', '100–125 m' => '-0.50', '150–175 m' => '-0.60'],
        'stats' => ['fairways_missed_left_percent' => 30, 'fairways_missed_right_percent' => 25],
    ];
    roundsWithStats($golfer, [$close, $close]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses'))->toBe([])
        ->and(approachGames($response))->toBe([['Flag A', null]]);
});

it('makes the lowest distance group the Focus once it is more than 0.10 SG per 18 clear of the next, however close the groups below it are', function () {
    $golfer = golfer();
    distanceCatalogue();
    // 150 m+ clears 100–150 m by 0.11; 50–100 m and 100–150 m are 0.05 apart.
    $bands = ['bands' => ['50–75 m' => '-0.30', '100–125 m' => '-0.35', '150–175 m' => '-0.46']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);

    $response = generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 20]))->assertOk();

    expect($response->json('focuses.0.distance_group'))->toBe('150 m+');
});

it('shows no Focus line on a Game that picking without Focus would also have chosen', function () {
    $golfer = golfer();
    catalogueGame('Approach Any', 'approach')->distanceGroups()->sync([
        distanceGroupId('approach', '50-100'), distanceGroupId('approach', '100-150'), distanceGroupId('approach', '150+'),
    ]);
    catalogueGame('Flag Long', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    catalogueGame('Fairway A', 'off_the_tee');
    $bands = ['bands' => ['50–75 m' => '-0.10', '100–125 m' => '-0.30', '150–175 m' => '-0.90']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);

    // Approach Any works in every group and comes first by name, so it is picked with or without Focus.
    $response = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk();
    expect($response->json('focuses.0.distance_group'))->toBe('150 m+')
        ->and(approachGames($response))->toBe([['Approach Any', null]])
        ->and(approachGames($this->getJson("/api/practice-sessions/{$response->json('id')}")))->toBe([['Approach Any', null]]);

    // Retired, it leaves only Flag Long: in the Focus, but the only pick either way.
    GameVersion::firstWhere('name', 'Approach Any')->update(['status' => 'retired', 'retired_at' => now()]);
    $response = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk();
    expect(approachGames($response))->toBe([['Flag Long', null]]);
});

it('shows the Focus line on a replacement for a retired Game only when the replacement without Focus would have been a different Game', function () {
    $golfer = golfer();
    catalogueGame('Flag Long', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    catalogueGame('Flag Long Two', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    catalogueGame('Flag Mid', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '100-150')]);
    catalogueGame('Fairway A', 'off_the_tee');
    $bands = ['bands' => ['50–75 m' => '-0.10', '100–125 m' => '-0.30', '150–175 m' => '-0.90']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);

    // Flag Long comes first by name, so Focus changes nothing; neither does it for its replacement, Flag Long Two.
    $session = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk()->json();
    GameVersion::firstWhere('name', 'Flag Long')->update(['status' => 'retired', 'retired_at' => now()]);
    $this->postJson("/api/practice-sessions/{$session['id']}/start")->assertOk();

    expect(approachGames($this->getJson("/api/practice-sessions/{$session['id']}")))->toBe([['Flag Long Two', null]]);
});

it('shows no Focus line on a Game the golfer swapped in by hand, even one in the Focus', function () {
    $golfer = golfer();
    distanceCatalogue();
    catalogueGame('Flag Long Two', 'approach')->distanceGroups()->sync([distanceGroupId('approach', '150+')]);
    $bands = ['bands' => ['50–75 m' => '-0.10', '100–125 m' => '-0.30', '150–175 m' => '-0.90']];
    roundsWithStats($golfer, [$bands, $bands]);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);

    $session = generateSession($this, setupFor($ground, ['minutes' => 20]))->assertOk()->json();
    $item = collect($session['items'])->firstWhere('name', 'Flag Long');
    expect($item['focus'])->toBe('Picked for your 150 m+ Approach');

    $swapped = $this->putJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}", ['id' => GameVersion::firstWhere('name', 'Flag Long Two')->game_id])->assertOk();

    expect(approachGames($swapped))->toBe([['Flag Long Two', null]])
        ->and(approachGames($this->getJson("/api/practice-sessions/{$session['id']}")))->toBe([['Flag Long Two', null]]);
});

it('gives one picked SG Category all the time after the warm-up, and no other', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['sg_categories' => ['short_game']]))
        ->assertOk()
        ->assertJsonPath('categories', [['sg_category' => 'short_game', 'minutes' => 55]])
        ->assertJsonPath('picked_sg_categories', ['short_game']);
    expect(collect($session->json('items'))->where('kind', '!=', 'warm_up')->pluck('sg_category')->unique()->values()->all())->toBe(['short_game']);
});

it('covers the two weakest SG Categories the Facilities allow, split 2:1, with no pick (Automatic)', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    foreach ([[], null] as $none) {
        generateSession($this, setupFor($ground, ['sg_categories' => $none]))
            ->assertOk()
            ->assertJsonPath('categories', [['sg_category' => 'putting', 'minutes' => 35], ['sg_category' => 'approach', 'minutes' => 20]])
            ->assertJsonPath('picked_sg_categories', null);
    }
});

it('gives the weaker of two picked SG Categories two-thirds of the time and its Facility first', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);

    // Off the Tee is picked first, but Short Game is the weaker.
    $session = generateSession($this->actingAs($golfer), setupFor($ground, ['facility_ids' => [facilityId('range_bay'), facilityId('putting_green'), facilityId('chipping_area')], 'sg_categories' => ['off_the_tee', 'short_game']]))
        ->assertOk()
        ->assertJsonPath('categories', [['sg_category' => 'short_game', 'minutes' => 35], ['sg_category' => 'off_the_tee', 'minutes' => 20]])
        ->assertJsonPath('picked_sg_categories', ['off_the_tee', 'short_game']);
    $items = collect($session->json('items'))->where('kind', '!=', 'warm_up');
    expect($items->first()['sg_category'])->toBe('short_game')
        ->and($items->last()['sg_category'])->toBe('off_the_tee');
});

it('shares the time 1:1 between two picked SG Categories with no Rounds', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);

    generateSession($this->actingAs($golfer), setupFor($ground, ['minutes' => 45, 'sg_categories' => ['putting', 'short_game']]))
        ->assertOk()
        ->assertJsonPath('categories', [['sg_category' => 'short_game', 'minutes' => 20], ['sg_category' => 'putting', 'minutes' => 20]]);
});

it('refuses a pick no Facility allows today, three SG Categories, or the same one twice, and generates nothing', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    generateSession($this, setupFor($ground, ['facility_ids' => [facilityId('range_bay')], 'sg_categories' => ['approach', 'putting']]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sg_categories' => 'No putting green today: pick another SG Category.']);
    generateSession($this, setupFor($ground, ['sg_categories' => ['approach', 'putting', 'short_game']]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sg_categories' => 'Pick one or two SG Categories.']);
    generateSession($this, setupFor($ground, ['sg_categories' => ['putting', 'putting']]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sg_categories.0' => 'Pick one or two different SG Categories.']);
    generateSession($this, setupFor($ground, ['sg_categories' => ['bunker']]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sg_categories.0');

    expect(Generation::withoutGlobalScopes()->count())->toBe(0)
        ->and(PracticeSession::withoutGlobalScopes()->count())->toBe(0);
});

it('shows an SG Category no Facility allows today as unavailable with its reason, and drops it from the pick in the split preview', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $split = fn (array $overrides) => $this->getJson('/api/unplanned-sessions/split?'.http_build_query(setupFor($ground, $overrides)))->assertOk();

    $split(['sg_categories' => ['approach', 'putting']])
        ->assertJsonPath('categories', [['sg_category' => 'putting', 'minutes' => 35], ['sg_category' => 'approach', 'minutes' => 20]])
        ->assertJsonPath('unavailable', []);

    // Unticking the putting green, the last Facility that allows Putting.
    $split(['facility_ids' => [facilityId('range_bay'), facilityId('chipping_area')], 'sg_categories' => ['approach', 'putting']])
        ->assertJsonPath('categories', [['sg_category' => 'approach', 'minutes' => 55]])
        ->assertJsonPath('skips', [])
        ->assertJsonPath('unavailable', [['sg_category' => 'putting', 'reason' => 'no putting green today']]);
});

it('preselects last time\'s pick with the rest of last time\'s setup, and Automatic until there is one', function () {
    $golfer = golfer();
    smallCatalogue();
    $ground = groundWith($golfer, ['range_bay', 'putting_green']);
    $this->actingAs($golfer)->getJson('/api/unplanned-sessions/setup')->assertOk()->assertJsonPath('sg_categories', []);

    generateSession($this, setupFor($ground, ['minutes' => 45, 'ball_cap' => 50, 'sg_categories' => ['putting', 'approach']]))->assertOk();
    $this->getJson('/api/unplanned-sessions/setup')->assertExactJson([
        'practice_ground_id' => $ground->id, 'minutes' => 45, 'facility_ids' => [facilityId('range_bay'), facilityId('putting_green')], 'ball_cap' => 50,
        'sg_categories' => ['putting', 'approach'], 'in_progress_id' => null,
    ]);
});

it('clears the pick and uses the two weakest when the golfer chooses Automatic', function () {
    $golfer = golfer();
    smallCatalogue();
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);

    generateSession($this, setupFor($ground, ['sg_categories' => ['off_the_tee']]))->assertOk();
    generateSession($this, setupFor($ground, ['sg_categories' => []]))
        ->assertOk()
        ->assertJsonPath('categories', [['sg_category' => 'putting', 'minutes' => 35], ['sg_category' => 'approach', 'minutes' => 20]])
        ->assertJsonPath('picked_sg_categories', null);
    $this->getJson('/api/unplanned-sessions/setup')->assertJsonPath('sg_categories', []);
});

it('keeps the picked SG Categories when the golfer swaps a Session Item or regenerates', function () {
    $golfer = golfer();
    smallCatalogue();
    catalogueGame('Chip Game Three', 'short_game');
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $picked = [['sg_category' => 'short_game', 'minutes' => 35], ['sg_category' => 'off_the_tee', 'minutes' => 20]];

    $session = generateSession($this, setupFor($ground, ['sg_categories' => ['off_the_tee', 'short_game']]))->assertOk()->json();
    $item = collect($session['items'])->firstWhere('kind', 'game');
    $alternative = $this->getJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}/alternatives")->assertOk()->json('0');
    $this->putJson("/api/practice-sessions/{$session['id']}/items/{$item['id']}", ['id' => $alternative['id']])
        ->assertOk()
        ->assertJsonPath('categories', $picked)
        ->assertJsonPath('picked_sg_categories', ['off_the_tee', 'short_game']);

    // Regenerating sends the setup again, pick and all.
    $setup = $this->getJson('/api/unplanned-sessions/setup')->json();
    generateSession($this, [...setupFor($ground), ...collect($setup)->except('in_progress_id')->all()])
        ->assertOk()
        ->assertJsonPath('id', $session['id'])
        ->assertJsonPath('categories', $picked)
        ->assertJsonPath('picked_sg_categories', ['off_the_tee', 'short_game']);
});

it('never generates or previews a picked session on another golfer\'s Practice Ground', function () {
    smallCatalogue();

    assertGolferIsolation(
        fn () => groundWith(User::find(app(CurrentGolfer::class)->id())),
        fn (PracticeGround $ground) => [
            test()->postJson('/api/unplanned-sessions', [...setupFor($ground), 'sg_categories' => ['putting']]),
            test()->getJson('/api/unplanned-sessions/split?'.http_build_query([...setupFor($ground), 'sg_categories' => ['putting']])),
        ],
    );
    expect(Generation::withoutGlobalScopes()->count())->toBe(0);
});
