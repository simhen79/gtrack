<?php

use App\Auth\CurrentGolfer;
use App\Models\Baseline;
use App\Models\Round;
use App\Models\SgBand;
use Inertia\Testing\AssertableInertia as Assert;

it('counts a 9-hole Round per 18', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    roundsOn($golfer, $scratch, ['-0.80'], holes: 9);

    $this->actingAs($golfer)->get('/trends')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('trends/index')
            ->where('categories.3.category', 'putting')
            ->where('categories.3.values', ['-1.60'])
            ->where('categories.3.recent', '-1.60')
            ->where('categories.3.last_20', '-1.60'));
});

it('sends the last 5 Rounds by default, each SG Category with their values, their average and the last 20 Rounds\' average', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    // Putting −0.01 in the first Round, −0.02 in the second … −0.25 in the 25th.
    $rounds = roundsOn($golfer, $scratch, array_map(fn (int $i) => sprintf('-0.%02d', $i), range(1, 25)));

    $this->actingAs($golfer)->get('/trends')->assertInertia(fn (Assert $page) => $page
        ->where('window', '5')
        ->has('rounds', 5)
        ->where('rounds.0.played_on', '2026-10-21')
        ->where('rounds.4.played_on', '2026-10-25')
        ->where('rounds.4.course_name', $rounds[24]->course_name)
        ->where('rounds.4.score', $rounds[24]->score)
        ->where('categories', fn ($categories) => collect($categories)->pluck('category')->all() === ['off_the_tee', 'approach', 'short_game', 'putting']
            && collect($categories)->every(fn ($trend) => count($trend['values']) === 5))
        ->where('categories.0.recent', '0.00')
        ->where('categories.3.values', ['-0.21', '-0.22', '-0.23', '-0.24', '-0.25'])
        ->where('categories.3.recent', '-0.23')
        ->where('categories.3.last_20', '-0.16'));
});

it('combines only the picked Baseline\'s Rounds, starting with the default Baseline, and lists the golfer\'s Baselines in list order', function () {
    $golfer = golfer();
    $tour = baselineOf($golfer, 'Tour');
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    roundsOn($golfer, $scratch, ['-1.00', '-2.00']);
    roundsOn($golfer, $tour, ['-3.00']);

    $this->actingAs($golfer)->get('/trends')->assertInertia(fn (Assert $page) => $page
        ->where('baselines', [
            ['id' => $tour->id, 'name' => 'Tour', 'retired' => false],
            ['id' => $scratch->id, 'name' => 'Scratch', 'retired' => false],
        ])
        ->where('baseline_id', $scratch->id)
        ->has('rounds', 2)
        ->where('categories.3.values', ['-1.00', '-2.00'])
        ->where('categories.3.recent', '-1.50'));

    $this->get("/trends?baseline={$tour->id}")->assertInertia(fn (Assert $page) => $page
        ->where('baseline_id', $tour->id)
        ->has('rounds', 1)
        ->where('categories.3.values', ['-3.00']));
});

it('averages the Rounds available when there are fewer than a window', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    roundsOn($golfer, $scratch, ['-1.00', '0.50', '-2.00']);

    $this->actingAs($golfer)->get('/trends')->assertInertia(fn (Assert $page) => $page
        ->where('categories.3.values', ['-1.00', '0.50', '-2.00'])
        ->where('categories.3.recent', '-0.83')
        ->where('categories.3.last_20', '-0.83'));
});

it('sends empty trends to a golfer with no Rounds', function () {
    $this->actingAs(golfer())->get('/trends')->assertInertia(fn (Assert $page) => $page
        ->component('trends/index')
        ->where('baselines', [])
        ->where('baseline_id', null)
        ->where('rounds', [])
        ->where('categories.0.values', [])
        ->where('categories.0.recent', null)
        ->where('categories.3.last_20', null));
});

it('keeps a golfer\'s Baseline out of another golfer\'s trends', function () {
    assertGolferIsolation(
        fn () => Round::factory()->create()->baseline,
        fn (Baseline $baseline) => [test()->get("/trends?baseline={$baseline->id}")],
    );
});

it('refuses a Baseline that isn\'t one', function () {
    $this->actingAs(golfer())->get('/trends?baseline=not-a-baseline')->assertNotFound();
});

it('averages each Approach and Putting distance band per 18 over the last 20 Rounds that have it', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    $rounds = roundsOn($golfer, $scratch, array_fill(0, 21, '0.00'));
    $nearest = SgBand::inOrder()->first();

    app(CurrentGolfer::class)->set($golfer);
    $rounds[0]->sgBands()->create(['sg_band_id' => $nearest->id, 'value' => '-5.00']);
    $rounds[5]->sgBands()->create(['sg_band_id' => $nearest->id, 'value' => '-0.30']);
    $rounds[9]->update(['holes' => 9]);
    $rounds[9]->sgBands()->create(['sg_band_id' => $nearest->id, 'value' => '-0.10']);
    app(CurrentGolfer::class)->clear();

    $this->actingAs($golfer)->get('/trends')->assertInertia(fn (Assert $page) => $page
        ->has('categories.0.bands', 0)
        ->has('categories.1.bands', 7)
        ->where('categories.1.bands.0', ['id' => $nearest->id, 'label' => '50–75 m', 'value' => '-0.25'])
        ->where('categories.1.bands.1.value', null)
        ->has('categories.2.bands', 0)
        ->has('categories.3.bands', 11)
        ->where('categories.3.bands.10.label', '10+ m'));
});

it('sends the last 10 Rounds when the golfer picks 10', function () {
    $golfer = golfer();
    $scratch = baselineOf($golfer, 'Scratch', default: true);
    roundsOn($golfer, $scratch, array_map(fn (int $i) => sprintf('-0.%02d', $i), range(1, 25)));

    $this->actingAs($golfer)->get('/trends?window=10')->assertInertia(fn (Assert $page) => $page
        ->where('window', '10')
        ->has('rounds', 10)
        ->where('rounds.0.played_on', '2026-10-16')
        ->has('categories.3.values', 10)
        ->where('categories.3.values.0', '-0.16')
        ->where('categories.3.recent', '-0.21')
        ->where('categories.3.last_20', '-0.16'));
});

it('refuses a window that isn\'t one', function () {
    $this->actingAs(golfer())->get('/trends?window=7')->assertNotFound();
    $this->get('/trends?window=all')->assertNotFound();
});
