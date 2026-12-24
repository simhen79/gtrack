<?php

use App\Auth\CurrentGolfer;
use App\Models\Round;
use App\Models\SgBand;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

// Mid-morning, so today is the same date for the server and the golfer.
beforeEach(fn () => $this->travelTo(now()->setTime(10, 0)));

/** A Weekly Plan from today with a visit on each of these days from today. */
function planWeek(User $golfer, array $days): void
{
    weekCatalogue();
    weekRounds($golfer);
    $ground = groundWith($golfer);
    test()->actingAs($golfer)->postJson('/api/weekly-plans', ['visits' => array_map(fn (int $day) => plannedVisit($ground, $day), $days)])->assertCreated();
}

it('shows each SG Category\'s per-18 values and average over the last 5 Rounds on the Baseline, as Trends does', function () {
    $golfer = golfer();
    $tour = baselineOf($golfer, 'Tour');
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    roundsOn($golfer, $scratch, ['-0.10', '-0.20', '-0.30', '-0.40', '-0.50', '-0.60']);
    roundsOn($golfer, $tour, ['-3.00']);

    $this->actingAs($golfer)->get('/')->assertInertia(fn (Assert $page) => $page
        ->component('home')
        ->where('baseline', 'Scratch')
        ->has('trend_rounds', 5)
        ->where('categories', fn ($categories) => collect($categories)->pluck('category')->all() === ['off_the_tee', 'approach', 'short_game', 'putting'])
        ->where('categories.0.values', ['0.00', '0.00', '0.00', '0.00', '0.00'])
        ->where('categories.3.values', ['-0.20', '-0.30', '-0.40', '-0.50', '-0.60'])
        ->where('categories.3.recent', '-0.40')
        ->where('total.values', ['-0.20', '-0.30', '-0.40', '-0.50', '-0.60'])
        ->where('total.recent', '-0.40'));
});

it('uses the Rounds there are when the Baseline has fewer than 5', function () {
    $golfer = golfer();
    roundsOn($golfer, baselineOf($golfer, 'Scratch', default: true), ['-1.00', '0.50']);

    $this->actingAs($golfer)->get('/')->assertInertia(fn (Assert $page) => $page
        ->has('trend_rounds', 2)
        ->where('categories.3.values', ['-1.00', '0.50'])
        ->where('categories.3.recent', '-0.25')
        ->where('total.recent', '-0.25'));
});

it('sends empty SG cards to a golfer with no Rounds', function () {
    $this->actingAs(golfer())->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('baseline', null)
        ->where('trend_rounds', [])
        ->where('categories.0.values', [])
        ->where('categories.0.recent', null)
        ->where('total', ['values' => [], 'recent' => null]));
});

it('shows the current Weekly Plan\'s seven days, each with its state, as the Practice page does', function () {
    $golfer = golfer();
    planWeek($golfer, [0, 2]);
    $this->travelTo(now()->addDay());

    $this->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('today', now()->toDateString())
        ->where('weekly_plan.starts_on', now()->subDay()->toDateString())
        ->where('weekly_plan.days', fn ($days) => collect($days)->pluck('state')->all() === ['lapsed', 'rest', 'planned', 'rest', 'rest', 'rest', 'rest'])
        ->where('weekly_plan.days.2.session.minutes', 60));
});

it('sends no Weekly Plan when there is no current one', function () {
    $this->actingAs(golfer())->get('/')->assertInertia(fn (Assert $page) => $page->where('weekly_plan', null));
});

it('shows the Practice Session In Progress as the next one', function () {
    $id = startedSession(golfer());

    $this->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('next_session.id', $id)
        ->where('next_session.status', 'in_progress')
        ->where('next_session.practice_ground_name', 'Home club'));
});

it('shows the earliest Planned session from today on as the next one, skipping lapsed days', function () {
    $golfer = golfer();
    planWeek($golfer, [0, 2, 4]);
    $this->travelTo(now()->addDay());

    $this->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('next_session.status', 'planned')
        ->where('next_session.date', now()->addDay()->toDateString())
        ->where('next_session.practice_ground_name', 'Home club')
        ->where('next_session.minutes', 60)
        ->has('next_session.categories'));
});

it('shows a Planned session dated today as the next one', function () {
    planWeek(golfer(), [0, 2]);

    $this->get('/')->assertInertia(fn (Assert $page) => $page->where('next_session.date', now()->toDateString()));
});

it('opens the next Planned session on its own page, with what it holds', function () {
    planWeek(golfer(), [0]);
    $id = $this->get('/')->viewData('page')['props']['next_session']['id'];

    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/show')
        ->where('practice_session.status', 'planned')
        ->has('practice_session.items'));
});

it('sends no next Practice Session when the Weekly Plan has nothing left from today on', function () {
    planWeek(golfer(), [0]);
    $this->travelTo(now()->addDay());

    $this->get('/')->assertInertia(fn (Assert $page) => $page
        ->whereNot('weekly_plan', null)
        ->where('next_session', null));
});

it('sends no next Practice Session with no Weekly Plan and nothing In Progress', function () {
    $this->actingAs(golfer())->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('weekly_plan', null)
        ->where('next_session', null));
});

it('lists the 5 most recent Rounds on any Baseline, newest first, each with its date, Course, Score, holes and own SG Total', function () {
    $golfer = golfer();
    $rounds = roundsOn($golfer, baselineOf($golfer, 'Scratch', default: true), ['-0.10', '-0.20', '-0.30', '-0.40', '-0.50']);
    $baseline = baselineOf($golfer, 'Tour');
    app(CurrentGolfer::class)->set($golfer);
    $tour = Round::factory()->for($baseline)->create([
        'played_on' => '2026-10-06', 'holes' => 9, 'score' => 44,
        'sg_off_the_tee' => '0.25', 'sg_approach' => '-1.00', 'sg_short_game' => '0.00', 'sg_putting' => '-0.50',
    ]);
    app(CurrentGolfer::class)->clear();

    $this->actingAs($golfer)->get('/')->assertInertia(fn (Assert $page) => $page
        ->has('recent_rounds', 5)
        ->where('recent_rounds.0', [
            'id' => $tour->id,
            'played_on' => '2026-10-06',
            'course_name' => $tour->course_name,
            'score' => 44,
            'holes' => 9,
            'sg_total' => '-1.25',
        ])
        ->where('recent_rounds.1.id', $rounds[4]->id)
        ->where('recent_rounds.1.sg_total', '-0.50')
        ->where('recent_rounds.4.id', $rounds[1]->id));
});

it('shows at most 5 Approach and Putting distance bands with negative SG over the last 20 Rounds on the Baseline, worst first, as Trends averages them', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    $rounds = roundsOn($golfer, $scratch, array_fill(0, 21, '0.00'));
    $approach = SgBand::inOrder()->where('sg_category', 'approach')->get();
    $putting = SgBand::inOrder()->where('sg_category', 'putting')->get();

    app(CurrentGolfer::class)->set($golfer);
    // The oldest Round is outside the last 20, so its band doesn't count.
    $rounds[0]->sgBands()->create(['sg_band_id' => $approach[6]->id, 'value' => '-9.00']);
    $rounds[1]->sgBands()->create(['sg_band_id' => $approach[0]->id, 'value' => '-0.40']);
    $rounds[2]->sgBands()->create(['sg_band_id' => $approach[0]->id, 'value' => '-0.20']);
    $rounds[3]->sgBands()->create(['sg_band_id' => $approach[1]->id, 'value' => '-0.10']);
    $rounds[4]->sgBands()->create(['sg_band_id' => $approach[2]->id, 'value' => '0.50']);
    $rounds[5]->sgBands()->create(['sg_band_id' => $putting[0]->id, 'value' => '-0.50']);
    $rounds[6]->sgBands()->create(['sg_band_id' => $putting[1]->id, 'value' => '-0.05']);
    $rounds[7]->sgBands()->create(['sg_band_id' => $putting[2]->id, 'value' => '-0.20']);
    $rounds[8]->sgBands()->create(['sg_band_id' => $putting[3]->id, 'value' => '0.00']);
    // On another Baseline, so not counted.
    $tour = roundsOn($golfer, baselineOf($golfer, 'Tour'), ['0.00']);
    app(CurrentGolfer::class)->set($golfer);
    $tour[0]->sgBands()->create(['sg_band_id' => $putting[4]->id, 'value' => '-5.00']);
    app(CurrentGolfer::class)->clear();

    $this->actingAs($golfer)->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('losing_bands', [
            ['sg_category' => 'putting', 'band' => ['id' => $putting[0]->id, 'label' => $putting[0]->label(), 'value' => '-0.50']],
            ['sg_category' => 'approach', 'band' => ['id' => $approach[0]->id, 'label' => '50–75 m', 'value' => '-0.30']],
            ['sg_category' => 'putting', 'band' => ['id' => $putting[2]->id, 'label' => $putting[2]->label(), 'value' => '-0.20']],
            ['sg_category' => 'approach', 'band' => ['id' => $approach[1]->id, 'label' => $approach[1]->label(), 'value' => '-0.10']],
            ['sg_category' => 'putting', 'band' => ['id' => $putting[1]->id, 'label' => $putting[1]->label(), 'value' => '-0.05']],
        ]));
});

it('sends no losing bands when none is negative', function () {
    $golfer = golfer();
    roundsOn($golfer, baselineOf($golfer, 'Scratch', default: true), ['-1.00']);

    $this->actingAs($golfer)->get('/')->assertInertia(fn (Assert $page) => $page->where('losing_bands', []));
});

it('keeps another golfer\'s Rounds, Weekly Plan and Practice Sessions off Home', function () {
    $other = golfer();
    planWeek($other, [0, 2]);
    $today = $this->getJson('/api/weekly-plan')->json('weekly_plan.days.0.session.id');
    $this->postJson("/api/practice-sessions/{$today}/start")->assertOk();
    forgetBrowserState();

    $this->actingAs(golfer())->get('/')->assertInertia(fn (Assert $page) => $page
        ->where('baseline', null)
        ->where('trend_rounds', [])
        ->where('total.values', [])
        ->where('recent_rounds', [])
        ->where('losing_bands', [])
        ->where('weekly_plan', null)
        ->where('next_session', null));
});
