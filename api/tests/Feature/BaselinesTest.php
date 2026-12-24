<?php

use App\Auth\CurrentGolfer;
use App\Models\Baseline;
use App\Models\Round;

it('lists the pickable Baselines at Round entry in list order, and no retired one', function () {
    retireBaseline('15');

    $this->actingAs(golfer());

    expect(roundEntryBaselines())->toBe(['Tour', '0', '5', '10', '20', '25']);
});

it('pre-selects the list default for a golfer with no default', function () {
    $this->actingAs(golfer())->get('/rounds/create')->assertInertia(fn ($page) => $page
        ->where('round.baseline_id', baseline('0')->id));
});

it('pre-selects nothing when there\'s no list default, and refuses saving without a Baseline under the field', function () {
    Baseline::query()->update(['is_default' => false]);

    $this->actingAs(golfer())->get('/rounds/create')->assertInertia(fn ($page) => $page
        ->where('round.baseline_id', null));
    $this->post('/rounds', roundFields(['baseline_id' => null]))
        ->assertSessionHasErrors(['baseline_id' => 'Pick a Baseline.']);
});

it('pre-selects the list default for a golfer whose default is retired', function () {
    $golfer = golfer();
    $this->actingAs($golfer)->put('/settings/baseline', ['baseline_id' => baseline('10')->id])->assertSessionHasNoErrors();
    retireBaseline('10');

    $this->get('/rounds/create')->assertInertia(fn ($page) => $page
        ->where('round.baseline_id', baseline('0')->id));
});

it('refuses a Round on a new Baseline name or a retired Baseline, and stores nothing', function () {
    $retired = retireBaseline('15');
    $this->actingAs(golfer());

    $this->post('/rounds', roundFields(['baseline_id' => null, 'new_baseline' => 'My Coach']))
        ->assertSessionHasErrors(['baseline_id' => 'Pick a Baseline.']);
    $this->post('/rounds', roundFields(['baseline_id' => 'My Coach']))
        ->assertSessionHasErrors(['baseline_id' => 'Pick a Baseline from the list.']);
    $this->post('/rounds', roundFields(['baseline_id' => $retired->id]))
        ->assertSessionHasErrors(['baseline_id' => '15 is retired. Pick another Baseline.']);

    $this->get('/rounds')->assertInertia(fn ($page) => $page->has('rounds', 0));
    $this->actingAs(admin());
    expect(adminBaselineNames())->not->toContain('My Coach');
});

it('keeps a Round\'s Baseline when the Round is edited after the Baseline is retired', function () {
    $this->actingAs(golfer());
    $id = enterRound(['baseline_id' => baseline('10')->id]);
    retireBaseline('10');

    $this->get("/rounds/{$id}/edit")->assertInertia(fn ($page) => $page
        ->where('round.baseline_id', baseline('10')->id)
        ->where('baselines', fn ($baselines) => collect($baselines)->firstWhere('name', '10')['retired'] === true));
    $this->put("/rounds/{$id}", roundFields(['baseline_id' => baseline('10')->id, 'score' => 90]))->assertSessionHasNoErrors();

    $this->get("/rounds/{$id}")->assertInertia(fn ($page) => $page
        ->where('round.baseline', '10')
        ->where('round.score', 90));
});

it('refuses switching an edited Round to a different, retired Baseline', function () {
    $this->actingAs(golfer());
    $id = enterRound(['baseline_id' => baseline('10')->id]);
    $retired = retireBaseline('15');

    $this->put("/rounds/{$id}", roundFields(['baseline_id' => $retired->id]))
        ->assertSessionHasErrors(['baseline_id' => '15 is retired. Pick another Baseline.']);

    $this->get("/rounds/{$id}")->assertInertia(fn ($page) => $page->where('round.baseline', '10'));
});

it('no longer sets a golfer\'s default as a side effect of their first Round', function () {
    $golfer = golfer();
    $this->actingAs($golfer);
    enterRound(['baseline_id' => baseline('Tour')->id]);

    $this->get('/settings')->assertInertia(fn ($page) => $page->where('default_baseline', null));
    $this->get('/rounds/create')->assertInertia(fn ($page) => $page->where('round.baseline_id', baseline('0')->id));
});

it('stores the default Baseline a golfer picks in Settings, and Round entry, the ranking and Trends follow it', function () {
    $golfer = golfer();
    weekCatalogue();
    $ground = groundWith($golfer);
    // Putting is weakest on the latest Rounds, on Tour; Approach on the earlier ones, on 0.
    app(CurrentGolfer::class)->set($golfer);
    foreach (['2026-11-01' => '0', '2026-11-02' => '0', '2026-11-08' => 'Tour', '2026-11-09' => 'Tour'] as $playedOn => $name) {
        Round::factory()->create([
            'baseline_id' => baseline($name)->id,
            'played_on' => $playedOn,
            'sg_off_the_tee' => '0.00', 'sg_short_game' => '0.00',
            'sg_approach' => $name === '0' ? '-3.00' : '0.00',
            'sg_putting' => $name === 'Tour' ? '-3.00' : '0.00',
        ]);
    }
    app(CurrentGolfer::class)->clear();
    $this->actingAs($golfer);
    $weakest = fn () => $this->getJson('/api/unplanned-sessions/split?'.http_build_query(setupFor($ground)))->json('categories.0.sg_category');
    expect($weakest())->toBe('putting');

    $this->put('/settings/baseline', ['baseline_id' => baseline('Tour')->id])->assertSessionHasNoErrors();
    $this->put('/settings/baseline', ['baseline_id' => baseline('0')->id])->assertSessionHasNoErrors();

    $this->get('/settings')->assertInertia(fn ($page) => $page
        ->where('default_baseline', ['id' => baseline('0')->id, 'name' => '0', 'retired' => false])
        ->where('baselines.0.name', 'Tour'));
    expect($weakest())->toBe('approach');
    $this->get('/trends')->assertInertia(fn ($page) => $page->where('baseline_id', baseline('0')->id));

    $this->put('/settings/baseline', ['baseline_id' => baseline('5')->id])->assertSessionHasNoErrors();
    $this->get('/rounds/create')->assertInertia(fn ($page) => $page->where('round.baseline_id', baseline('5')->id));
});

it('refuses a retired or unknown Baseline as a golfer\'s default', function () {
    $retired = retireBaseline('15');
    $this->actingAs(golfer());

    $this->put('/settings/baseline', ['baseline_id' => $retired->id])
        ->assertSessionHasErrors(['baseline_id' => 'Pick a Baseline from the list.']);
    $this->put('/settings/baseline', ['baseline_id' => 'not-a-baseline'])
        ->assertSessionHasErrors(['baseline_id' => 'Pick a Baseline from the list.']);

    $this->get('/settings')->assertInertia(fn ($page) => $page->where('default_baseline', null));
});

it('shows a golfer\'s retired default in Settings, marked retired, until they pick another', function () {
    $this->actingAs(golfer())->put('/settings/baseline', ['baseline_id' => baseline('10')->id]);
    retireBaseline('10');

    $this->get('/settings')->assertInertia(fn ($page) => $page
        ->where('default_baseline', ['id' => baseline('10')->id, 'name' => '10', 'retired' => true])
        ->where('baselines', fn ($baselines) => ! collect($baselines)->contains('name', '10')));
});
