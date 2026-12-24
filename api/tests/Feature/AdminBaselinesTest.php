<?php

use App\Models\Baseline;

it('starts the list as Tour, 0, 5, 10, 15, 20 and 25, with 0 as the list default', function () {
    $this->actingAs(admin())->get('/admin/baselines')->assertInertia(fn ($page) => $page->component('admin/baselines')->where('adding', false));
    // Add a Baseline opens the flyout on a new one.
    $this->get('/admin/baselines/create')->assertInertia(fn ($page) => $page->component('admin/baselines')->where('adding', true));

    expect(adminBaselines())->toBe([
        'Tour' => [false, false],
        '0' => [false, true],
        '5' => [false, false],
        '10' => [false, false],
        '15' => [false, false],
        '20' => [false, false],
        '25' => [false, false],
    ]);
});

it('refuses Admin › Baselines and its endpoints to a golfer without baselines.manage, and leaves it out of their nav', function () {
    $id = baseline('10')->id;
    $this->actingAs(golfer());

    $this->get('/admin/baselines')->assertForbidden();
    $this->get('/admin/baselines/create')->assertForbidden();
    $this->post('/admin/baselines', ['name' => 'Plus 2'])->assertForbidden();
    $this->put("/admin/baselines/{$id}", ['name' => 'Ten'])->assertForbidden();
    $this->post("/admin/baselines/{$id}/move", ['direction' => 'up'])->assertForbidden();
    $this->post("/admin/baselines/{$id}/retire")->assertForbidden();
    $this->post("/admin/baselines/{$id}/default")->assertForbidden();
    $this->delete("/admin/baselines/{$id}")->assertForbidden();

    $this->get('/rounds')->assertInertia(fn ($page) => $page
        ->where('auth.permissions', fn ($names) => ! collect($names)->contains('baselines.manage')));
    $this->actingAs(admin())->get('/rounds')->assertInertia(fn ($page) => $page
        ->where('auth.permissions', fn ($names) => collect($names)->contains('baselines.manage')));
});

it('adds a Baseline at the end of the list, refusing a name another has ignoring case and surrounding spaces, retired ones included', function () {
    retireBaseline('25');
    $this->actingAs(admin());

    $this->post('/admin/baselines', ['name' => ' Plus 2 '])->assertSessionHasNoErrors();
    expect(adminBaselineNames())->toBe(['Tour', '0', '5', '10', '15', '20', '25', 'Plus 2']);

    $this->post('/admin/baselines', ['name' => ' tour'])->assertSessionHasErrors(['name' => 'There’s already a Baseline called “tour”.']);
    $this->post('/admin/baselines', ['name' => '25 '])->assertSessionHasErrors(['name' => 'There’s already a Baseline called “25”.']);
    $this->post('/admin/baselines', ['name' => ' '])->assertSessionHasErrors(['name' => 'Give the Baseline a name.']);
    expect(adminBaselines())->toHaveCount(8);

    $this->actingAs(golfer());
    expect(roundEntryBaselines())->toBe(['Tour', '0', '5', '10', '15', '20', 'Plus 2']);
});

it('renames a Baseline in place, so its Rounds and Trends follow the new name without splitting or merging', function () {
    $golfer = golfer();
    roundsOn($golfer, baseline('10'), ['-1.00', '-2.00']);
    roundsOn($golfer, baseline('Tour'), ['-3.00']);
    $this->actingAs(admin());

    $this->put('/admin/baselines/'.baseline('10')->id, ['name' => 'Tour'])
        ->assertSessionHasErrors(['name' => 'There’s already a Baseline called “Tour”.']);
    $this->put('/admin/baselines/'.baseline('10')->id, ['name' => '10 handicap'])->assertSessionHasNoErrors();
    $this->put('/admin/baselines/'.baseline('10 handicap')->id, ['name' => '10 HANDICAP'])->assertSessionHasNoErrors();

    expect(collect($this->actingAs($golfer)->get('/rounds')->inertiaProps('rounds'))->countBy('baseline')->all())
        ->toBe(['10 HANDICAP' => 2, 'Tour' => 1]);
    $this->get('/trends?baseline='.baseline('10 HANDICAP')->id)->assertInertia(fn ($page) => $page
        ->where('baselines', [
            ['id' => baseline('Tour')->id, 'name' => 'Tour', 'retired' => false],
            ['id' => baseline('10 HANDICAP')->id, 'name' => '10 HANDICAP', 'retired' => false],
        ])
        ->where('categories.3.values', ['-1.00', '-2.00']));
});

it('moves a Baseline up or down, and Round entry, Settings and the admin list show the new order', function () {
    $this->actingAs(admin());

    $this->post('/admin/baselines/'.baseline('10')->id.'/move', ['direction' => 'up'])->assertSessionHasNoErrors();
    $this->post('/admin/baselines/'.baseline('Tour')->id.'/move', ['direction' => 'down'])->assertSessionHasNoErrors();
    // Past either end, nothing moves.
    $this->post('/admin/baselines/'.baseline('0')->id.'/move', ['direction' => 'up'])->assertSessionHasNoErrors();
    $this->post('/admin/baselines/'.baseline('25')->id.'/move', ['direction' => 'down'])->assertSessionHasNoErrors();
    $this->post('/admin/baselines/'.baseline('25')->id.'/move', ['direction' => 'sideways'])->assertSessionHasErrors('direction');

    $order = ['0', 'Tour', '10', '5', '15', '20', '25'];
    expect(adminBaselineNames())->toBe($order);
    $this->actingAs(golfer());
    expect(roundEntryBaselines())->toBe($order)
        ->and(collect($this->get('/settings')->inertiaProps('baselines'))->pluck('name')->all())->toBe($order);
});

it('moves a Baseline past one that was added at the same moment and got the same position', function () {
    $this->actingAs(admin());
    $position = baseline('25')->position + 1;
    Baseline::factory()->create(['name' => 'PGA Tour'])->forceFill(['position' => $position])->save();
    Baseline::factory()->create(['name' => 'DP World Tour'])->forceFill(['position' => $position])->save();

    $this->post('/admin/baselines/'.baseline('DP World Tour')->id.'/move', ['direction' => 'up'])->assertSessionHasNoErrors();

    expect(array_slice(adminBaselineNames(), -3))->toBe(['25', 'DP World Tour', 'PGA Tour']);
});

it('refuses deleting a Baseline a Round uses, and deletes one no Round uses, clearing any golfer\'s default on it', function () {
    $golfer = golfer();
    roundsOn($golfer, baseline('10'), ['-1.00']);
    $this->actingAs($golfer)->put('/settings/baseline', ['baseline_id' => baseline('5')->id]);
    $this->actingAs(admin());

    $this->delete('/admin/baselines/'.baseline('10')->id)
        ->assertSessionHasErrors(['baseline' => '1 Round uses 10, so it can’t be deleted. Retire it instead.']);
    $this->delete('/admin/baselines/'.baseline('5')->id)->assertSessionHasNoErrors();

    expect(adminBaselineNames())->toBe(['Tour', '0', '10', '15', '20', '25']);
    $this->actingAs($golfer)->get('/settings')->assertInertia(fn ($page) => $page->where('default_baseline', null));
});

it('refuses deleting a retired Baseline a Round uses without saying to retire it', function () {
    roundsOn(golfer(), baseline('10'), ['-1.00']);
    $this->actingAs(admin())->post('/admin/baselines/'.baseline('10')->id.'/retire')->assertSessionHasNoErrors();

    $this->delete('/admin/baselines/'.baseline('10')->id)
        ->assertSessionHasErrors(['baseline' => '1 Round uses 10, so it can’t be deleted.']);
});

it('marks one Baseline the list default, so the previous one no longer is', function () {
    $this->actingAs(admin())->post('/admin/baselines/'.baseline('Tour')->id.'/default')->assertSessionHasNoErrors();

    expect(collect(adminBaselines())->filter(fn ($flags) => $flags[1])->keys()->all())->toBe(['Tour']);
    $this->actingAs(golfer())->get('/rounds/create')->assertInertia(fn ($page) => $page->where('round.baseline_id', baseline('Tour')->id));
});

it('allows retiring or deleting the list default, which leaves no list default', function () {
    $this->actingAs(admin())->post('/admin/baselines/'.baseline('0')->id.'/retire')->assertSessionHasNoErrors();

    expect(adminBaselines()['0'])->toBe([true, false])
        ->and(collect(adminBaselines())->filter(fn ($flags) => $flags[1]))->toBeEmpty();
    $this->actingAs(golfer())->get('/rounds/create')->assertInertia(fn ($page) => $page->where('round.baseline_id', null));

    $this->actingAs(admin())->post('/admin/baselines/'.baseline('5')->id.'/default')->assertSessionHasNoErrors();
    $this->delete('/admin/baselines/'.baseline('5')->id)->assertSessionHasNoErrors();
    expect(collect(adminBaselines())->filter(fn ($flags) => $flags[1]))->toBeEmpty();
});
