<?php

use App\Auth\CurrentGolfer;
use App\Models\Baseline;
use App\Models\GameVersion;
use App\Models\PracticeGround;
use App\Models\User;
use App\Models\WeeklyPlan;
use App\Practice\Planner;
use App\Practice\Setup;
use App\Practice\Visit;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;

// Mid-morning, so today is the same date for the server and the golfer.
beforeEach(fn () => $this->travelTo(now()->setTime(10, 0)));

/** Five Games and a Drill in each SG Category, 10 balls each, each at its SG Category's first Facility. */
function weekCatalogue(): void
{
    foreach (['off_the_tee' => 'Fairway', 'approach' => 'Flag', 'short_game' => 'Chip', 'putting' => 'Putt'] as $category => $word) {
        foreach (['One', 'Two', 'Three', 'Four', 'Five'] as $number) {
            catalogueGame("{$word} {$number}", $category);
        }
        catalogueDrill("{$word} Drill", $category);
    }
}

/** Putting weakest, then Approach, Short Game and Off the Tee. */
function weekRounds(User $golfer): void
{
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
}

/**
 * A planned visit as the golfer enters it: a day from today, its minutes, the Practice Ground and the Facilities on hand.
 *
 * @param  list<string>  $facilities  Facility keys
 * @param  list<string>  $picked  SG Categories
 * @return array<string, mixed>
 */
function plannedVisit(PracticeGround $ground, int $day, array $facilities = ['range_bay', 'chipping_area', 'putting_green', 'practice_bunker'], int $minutes = 60, array $picked = []): array
{
    return [
        'date' => now()->addDays($day)->toDateString(),
        'practice_ground_id' => $ground->id,
        'minutes' => $minutes,
        'facility_ids' => array_map(facilityId(...), $facilities),
        'sg_categories' => $picked,
    ];
}

/** @return array<string, list<array{sg_category: string, minutes: int}>> each planned day's split, by date */
function splitsOf(TestResponse $response): array
{
    return collect($response->json('days'))->filter(fn (array $day) => $day['session'] !== null)
        ->mapWithKeys(fn (array $day) => [$day['date'] => $day['session']['categories']])
        ->all();
}

it('shares four planned visits\' time across the week 50/25/15/10 by SG Category rank, at most two SG Categories a session, each within its Facilities', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);

    $response = $this->actingAs($golfer)->postJson('/api/weekly-plans', ['visits' => [
        plannedVisit($ground, 0, ['putting_green']),
        plannedVisit($ground, 1),
        plannedVisit($ground, 2),
        plannedVisit($ground, 4, ['range_bay']),
    ]])->assertCreated();

    // 4 × 55 minutes after the warm-ups is 220: half is 110, a quarter 55, 15% is 33 (35 in 5-minute steps) and Off the Tee takes the 20 left.
    expect($response->json('shares'))->toBe([
        ['sg_category' => 'putting', 'target' => 110, 'minutes' => 110, 'picked' => 0],
        ['sg_category' => 'approach', 'target' => 55, 'minutes' => 55, 'picked' => 0],
        ['sg_category' => 'short_game', 'target' => 35, 'minutes' => 35, 'picked' => 0],
        ['sg_category' => 'off_the_tee', 'target' => 20, 'minutes' => 20, 'picked' => 0],
    ]);
    expect(splitsOf($response))->toBe([
        now()->toDateString() => [['sg_category' => 'putting', 'minutes' => 55]],
        now()->addDays(1)->toDateString() => [['sg_category' => 'putting', 'minutes' => 55]],
        now()->addDays(2)->toDateString() => [['sg_category' => 'short_game', 'minutes' => 35], ['sg_category' => 'off_the_tee', 'minutes' => 20]],
        now()->addDays(4)->toDateString() => [['sg_category' => 'approach', 'minutes' => 55]],
    ]);

    // Each session's Session Items are only at the Facilities on hand that day.
    $days = collect($response->json('days'))->keyBy('date');
    expect(collect($days[now()->toDateString()]['session']['items'])->pluck('facility_id')->unique()->all())->toBe([facilityId('putting_green')])
        ->and(collect($days[now()->addDays(4)->toDateString()]['session']['items'])->pluck('facility_id')->unique()->all())->toBe([facilityId('range_bay')])
        ->and($days->pluck('date')->all())->toBe(collect(range(0, 6))->map(fn (int $day) => now()->addDays($day)->toDateString())->all())
        ->and($days[now()->addDays(3)->toDateString()]['state'])->toBe('rest')
        ->and($days[now()->toDateString()]['state'])->toBe('planned');
});

it('starts a planned session with its Games in their planned order, resolving each Game\'s Level, version and Variation at start and replacing a retired Game by the rules-based pick', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $plan = $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0, ['range_bay'], minutes: 30)]])->assertCreated();
    $planned = collect($plan->json('days.0.session.items'))->where('kind', 'game')->values();
    $id = $plan->json('days.0.session.id');

    // After planning, the first Game gets a new version and the second is retired.
    $first = GameVersion::firstWhere('name', $planned[0]['name']);
    $first->update(['status' => 'retired', 'retired_at' => now(), 'replaced_at' => now()]);
    $v2 = catalogueGame($first->name, $first->sg_category->value, ['game_id' => $first->game_id, 'version' => 2, 'rules' => "Play {$first->name} v2. Land within {zone} m."]);
    GameVersion::firstWhere('name', $planned[1]['name'])->update(['status' => 'retired', 'retired_at' => now()]);

    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk()->assertJsonPath('status', 'in_progress');

    $started = collect($this->getJson("/api/practice-sessions/{$id}")->json('items'))->where('kind', 'game')->values();
    // A Handicap Index of 12.0 starts a never-played Game at Level 2: a 25 m zone.
    expect($started[0])->toMatchArray(['name' => $first->name, 'game_version_id' => $v2->id, 'level' => 2, 'wording' => "Play {$first->name} v2. Land within 25 m."])
        ->and($started[1]['name'])->not->toBe($planned[1]['name'])
        ->and($started[1]['sg_category'])->toBe($planned[1]['sg_category'])
        ->and($started[1]['level'])->toBe(2)
        ->and($planned->pluck('name')->all())->not->toContain($started[1]['name'])
        ->and($started->slice(2)->pluck('name')->all())->toBe($planned->slice(2)->pluck('name')->all())
        ->and($started->pluck('position')->all())->toBe($planned->pluck('position')->all());
});

/** The Game and Drill names in each planned day's session, by date. */
function itemNamesByDay(TestResponse $plan): array
{
    return collect($plan->json('weekly_plan.days'))->filter(fn (array $day) => $day['session'] !== null)
        ->mapWithKeys(fn (array $day) => [$day['date'] => collect($day['session']['items'])->pluck('name')->all()])
        ->all();
}

/** Starts the session from the phone and ends it early, which counts it as played. */
function playEarlyEnd(string $sessionId): void
{
    test()->postJson("/api/practice-sessions/{$sessionId}/start")->assertOk();
    test()->putJson("/api/practice-sessions/{$sessionId}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => []])->assertOk();
}

it('offers to rebuild an active plan when a Round is saved, and rebuilding replaces only the unplayed sessions\' Session Items', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $baseline = Baseline::first();
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $created = $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 2), plannedVisit($ground, 4)]])->assertCreated();
    playEarlyEnd($created->json('days.0.session.id'));
    $before = $this->getJson('/api/weekly-plan');

    // A Round that makes Off the Tee the weakest SG Category.
    $this->followingRedirects()
        ->post('/rounds', roundFields(['baseline_id' => $baseline->id, 'played_on' => now()->toDateString(), 'sg_off_the_tee' => '-20.00']))
        ->assertInertia(fn (Assert $page) => $page->component('rounds/index')->hasFlash('plan_offer', [
            'kind' => 'rebuild',
            'dates' => [now()->addDays(2)->toDateString(), now()->addDays(4)->toDateString()],
        ]));

    $this->followingRedirects()->post('/practice/weekly-plan/rebuild')
        ->assertInertia(fn (Assert $page) => $page->component('practice/index')->hasFlash('toast'));

    $after = $this->getJson('/api/weekly-plan');
    $today = now()->toDateString();
    expect(itemNamesByDay($after)[$today])->toBe(itemNamesByDay($before)[$today])
        ->and($after->json('weekly_plan.days.0.session.categories'))->toBe($before->json('weekly_plan.days.0.session.categories'))
        ->and($after->json('weekly_plan.days.0.state'))->toBe('abandoned')
        // The unplayed sessions are the same sessions, now built from the latest Rounds.
        ->and($after->json('weekly_plan.days.2.session.id'))->toBe($before->json('weekly_plan.days.2.session.id'))
        ->and($before->json('weekly_plan.days.2.session.categories.0.sg_category'))->toBe('putting')
        ->and($after->json('weekly_plan.days.2.session.categories'))->toBe([['sg_category' => 'off_the_tee', 'minutes' => 55]])
        ->and(itemNamesByDay($after)[now()->addDays(2)->toDateString()])->not->toBe(itemNamesByDay($before)[now()->addDays(2)->toDateString()]);
});

it('rebuilds the unplayed sessions to share the whole week, counting played and lapsed days as planned and keeping them', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    // 3 × 55 minutes is 165, shared 85, 40, 25 and 15: Putting 55, then Putting 30 and Short Game 25, then Approach 40 and Off the Tee 15.
    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 1), plannedVisit($ground, 3)]])->assertCreated();
    $this->travelTo(now()->addDay());
    $before = $this->getJson('/api/weekly-plan')->json('weekly_plan');

    $this->postJson('/api/weekly-plan/rebuild')->assertOk();

    // With the same Rounds, the lapsed day's Putting still counts towards the week, so the rebuilt days are split as before.
    $after = $this->getJson('/api/weekly-plan')->json('weekly_plan');
    expect($after['days'][0])->toBe($before['days'][0])
        ->and($after['days'][0]['state'])->toBe('lapsed')
        ->and($after['days'][1]['session']['categories'])->toBe([['sg_category' => 'putting', 'minutes' => 30], ['sg_category' => 'short_game', 'minutes' => 25]])
        ->and($after['days'][3]['session']['categories'])->toBe([['sg_category' => 'approach', 'minutes' => 40], ['sg_category' => 'off_the_tee', 'minutes' => 15]])
        ->and($after['shares'])->toBe([
            ['sg_category' => 'putting', 'target' => 85, 'minutes' => 85, 'picked' => 0],
            ['sg_category' => 'approach', 'target' => 40, 'minutes' => 40, 'picked' => 0],
            ['sg_category' => 'short_game', 'target' => 25, 'minutes' => 25, 'picked' => 0],
            ['sg_category' => 'off_the_tee', 'target' => 15, 'minutes' => 15, 'picked' => 0],
        ]);
});

it('records the skip when the week\'s visits have no room left for an SG Category, at two a session', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);

    // 110 minutes shared 55, 30, 15 and 10 over two sessions of at most two SG Categories each: Off the Tee can't fit.
    $this->actingAs($golfer)->postJson('/api/weekly-plans/preview', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 3)]])
        ->assertOk()
        ->assertJsonPath('shares.3', ['sg_category' => 'off_the_tee', 'target' => 10, 'minutes' => 0, 'picked' => 0])
        ->assertJsonPath('skips', [['sg_category' => 'off_the_tee', 'reason' => 'no planned visit has room for a third SG Category']]);
});

it('offers a Weekly Plan when a Round is saved without one', function () {
    $this->actingAs(golfer())->followingRedirects()
        ->post('/rounds', roundFields(['new_baseline' => 'Scratch']))
        ->assertInertia(fn (Assert $page) => $page->hasFlash('plan_offer', ['kind' => 'plan', 'dates' => []]));
});

it('refuses a second Weekly Plan that overlaps the active one, and offers to rebuild it instead', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 3)]])->assertCreated();
    $this->travelTo(now()->addDays(2));
    $before = $this->getJson('/api/weekly-plan')->json();

    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 1)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['weekly_plan' => 'You already have a Weekly Plan until '.now()->addDays(4)->format('l j F').'. Rebuild its unplayed sessions instead.']);
    $this->from('/practice')->post('/practice/weekly-plans', ['visits' => [plannedVisit($ground, 1)]])
        ->assertRedirect('/practice')
        ->assertSessionHasErrors('weekly_plan');

    expect($this->getJson('/api/weekly-plan')->json())->toBe($before)
        ->and($before['weekly_plan']['days'][3]['state'])->toBe('planned');
    $this->get('/practice')->assertInertia(fn (Assert $page) => $page->where('page.weekly_plan.id', $before['weekly_plan']['id']));
});

it('shows a planned session whose day has passed unplayed as lapsed, carrying nothing over to the rest of the week', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 1), plannedVisit($ground, 3)]])->assertCreated();
    $before = $this->getJson('/api/weekly-plan')->json('weekly_plan');

    $this->travelTo(now()->addDay());
    $after = $this->getJson('/api/weekly-plan')->json('weekly_plan');

    expect(collect($after['days'])->pluck('state')->all())->toBe(['lapsed', 'planned', 'rest', 'planned', 'rest', 'rest', 'rest'])
        ->and(collect($after['days'])->slice(1)->pluck('session')->all())->toBe(collect($before['days'])->slice(1)->pluck('session')->all())
        ->and($after['shares'])->toBe($before['shares']);
    $this->postJson("/api/practice-sessions/{$after['days'][0]['session']['id']}/start")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['practice_session' => 'This Practice Session lapsed, and nothing carries over.']);
});

it('refuses to start a planned session before its day', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $id = $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 2)]])->assertCreated()->json('days.2.session.id');

    $this->postJson("/api/practice-sessions/{$id}/start")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['practice_session' => 'This Practice Session is planned for '.now()->addDays(2)->format('l').'.']);
});

it('leaves the plan unchanged when an Unplanned Session is played during it', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0), plannedVisit($ground, 2)]])->assertCreated();
    $before = $this->getJson('/api/weekly-plan')->json();

    $unplanned = $this->postJson('/api/unplanned-sessions', setupFor($ground))->assertCreated()->assertJsonPath('weekly_plan_id', null)->json('id');
    $this->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 45]))->assertCreated()->assertJsonPath('id', $unplanned);
    playEarlyEnd($unplanned);

    expect($this->getJson('/api/weekly-plan')->json())->toBe($before);
});

it('keeps offering the last Unplanned Session\'s setup after a Weekly Plan is made', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $this->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 45, 'facility_ids' => [facilityId('range_bay')]]))->assertCreated();
    $this->travelTo(now()->addMinute());

    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0, minutes: 90)]])->assertCreated();

    $this->getJson('/api/unplanned-sessions/setup')
        ->assertJsonPath('minutes', 45)
        ->assertJsonPath('facility_ids', [facilityId('range_bay')]);
});

it('gives a visit with picked SG Categories only those, one taking all the time and two split 2:1 towards the weaker, while the other visits keep the shares they\'d have had', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    $others = [plannedVisit($ground, 0), plannedVisit($ground, 3)];
    // Without the picked visits: 110 minutes shared 55, 30, 15 and 10.
    $without = $this->postJson('/api/weekly-plans/preview', ['visits' => $others])->assertOk();

    $plan = $this->postJson('/api/weekly-plans', ['visits' => [
        $others[0],
        plannedVisit($ground, 1, picked: ['short_game']),
        plannedVisit($ground, 2, minutes: 50, picked: ['off_the_tee', 'approach']),
        $others[1],
    ]])->assertCreated();

    expect(splitsOf($plan))->toBe([
        now()->toDateString() => $without->json('visits.0'),
        now()->addDays(1)->toDateString() => [['sg_category' => 'short_game', 'minutes' => 55]],
        // 45 minutes after the warm-up, two-thirds to Approach, the weaker by ranking.
        now()->addDays(2)->toDateString() => [['sg_category' => 'approach', 'minutes' => 30], ['sg_category' => 'off_the_tee', 'minutes' => 15]],
        now()->addDays(3)->toDateString() => $without->json('visits.1'),
    ])
        // The other visits' shares are as they'd have been, and the picked minutes are counted apart.
        ->and($plan->json('shares'))->toBe(collect($without->json('shares'))
        ->map(fn (array $share) => [...$share, 'picked' => ['short_game' => 55, 'approach' => 30, 'off_the_tee' => 15][$share['sg_category']] ?? 0])
        ->all())
        ->and($plan->json('days.1.session.picked_sg_categories'))->toBe(['short_game']);
    expect(collect($plan->json('days.1.session.items'))->where('kind', '!=', 'warm_up')->pluck('sg_category')->unique()->all())->toBe(['short_game']);
});

it('lists an SG Category only a picked visit practises in the week\'s shares, after those with a share', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    $this->actingAs($golfer);
    // The automatic visit has only a Range bay, so Putting's and Short Game's shares move on to Approach and Off the Tee.
    $visits = [plannedVisit($ground, 0, ['range_bay']), plannedVisit($ground, 1, picked: ['putting'])];
    $shares = [
        ['sg_category' => 'approach', 'target' => 40, 'minutes' => 40, 'picked' => 0],
        ['sg_category' => 'off_the_tee', 'target' => 15, 'minutes' => 15, 'picked' => 0],
        ['sg_category' => 'putting', 'target' => 0, 'minutes' => 0, 'picked' => 55],
    ];

    $this->postJson('/api/weekly-plans/preview', ['visits' => $visits])->assertOk()->assertJsonPath('shares', $shares);
    $this->postJson('/api/weekly-plans', ['visits' => $visits])->assertCreated()->assertJsonPath('shares', $shares);
    $this->get('/practice')->assertInertia(fn (Assert $page) => $page->where('page.weekly_plan.shares', $shares));
});

it('refuses a picked SG Category the visit\'s Facilities can\'t serve', function () {
    $golfer = golfer();
    weekCatalogue();
    $ground = groundWith($golfer);

    $this->actingAs($golfer)->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0, ['range_bay'], picked: ['putting'])]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['visits.0.sg_categories' => 'no putting green today: pick another SG Category.']);
});

it('keeps a golfer\'s Weekly Plan from another golfer', function () {
    weekCatalogue();
    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());
            $ground = groundWith($golfer)->load(PracticeGround::WITH);

            return app(Planner::class)->create([new Visit(now()->toDateString(), Setup::of($ground, 60, [facilityId('range_bay')], null), null)]);
        },
        function (WeeklyPlan $plan) {
            $session = $plan->sessions()->withoutGlobalScopes()->first();

            return [
                test()->getJson("/api/practice-sessions/{$session->id}"),
                test()->postJson("/api/practice-sessions/{$session->id}/start"),
                test()->get("/practice-sessions/{$session->id}"),
            ];
        },
    );

    // The plan endpoints read only the signed-in golfer's plan: the second golfer has none to see or rebuild.
    $owner = WeeklyPlan::withoutGlobalScopes()->sole();
    $ground = PracticeGround::withoutGlobalScopes()->sole();
    $this->getJson('/api/weekly-plan')->assertOk()->assertExactJson(['weekly_plan' => null, 'today' => now()->toDateString()]);
    $this->get('/practice')->assertInertia(fn (Assert $page) => $page->where('page.weekly_plan', null)->where('page.practice_grounds', []));
    $this->postJson('/api/weekly-plan/rebuild')->assertUnprocessable()->assertJsonValidationErrors(['weekly_plan' => 'You have no Weekly Plan to rebuild.']);
    $this->postJson('/api/weekly-plans', ['visits' => [plannedVisit($ground, 0)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['visits.0.practice_ground_id' => 'Pick one of your Practice Grounds.']);
    expect(WeeklyPlan::withoutGlobalScopes()->sole()->updated_at->toIso8601String())->toBe($owner->updated_at->toIso8601String());
});

it('previews each visit\'s split live, with the SG Categories its Facilities can\'t serve and why', function () {
    $golfer = golfer();
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);

    $this->actingAs($golfer)->postJson('/api/weekly-plans/preview', ['visits' => [plannedVisit($ground, 0, ['range_bay'], minutes: 35)]])
        ->assertOk()
        // Putting's half and Short Game's share move on to the next SG Category a visit can serve.
        ->assertJsonPath('visits.0', [['sg_category' => 'approach', 'minutes' => 25], ['sg_category' => 'off_the_tee', 'minutes' => 5]])
        ->assertJsonPath('unavailable.0', [
            ['sg_category' => 'short_game', 'reason' => 'no chipping area or practice bunker today'],
            ['sg_category' => 'putting', 'reason' => 'no putting green today'],
        ]);
});
