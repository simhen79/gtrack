<?php

use App\Enums\Club;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

// The typical 13 a Bag starts with (spec: Data model › Bag).
$typical = ['driver', '3_wood', '5_wood', '4_hybrid', '5_iron', '6_iron', '7_iron', '8_iron', '9_iron', 'pitching_wedge', 'gap_wedge', 'sand_wedge', 'lob_wedge'];

it('asks a golfer at first sign-in for their Bag once they\'ve given their Handicap Index, with the typical 13 ticked', function () use ($typical) {
    $this->actingAs(newGolfer())
        ->post('/settings/handicap', ['fallback_handicap_index' => '12.4'])
        ->assertRedirect('/');

    $this->get('/')->assertRedirect('/settings/bag');
    $this->get('/settings/bag')->assertInertia(fn (Assert $page) => $page
        ->component('settings/bag')
        ->where('bag.clubs', $typical)
        ->where('bag.saved', false)
        ->has('bag.options', 24)
        ->where('bag.options.0', ['club' => 'driver', 'label' => 'Driver', 'group' => 'woods'])
        ->where('bag.options.23', ['club' => 'lob_wedge', 'label' => 'Lob wedge', 'group' => 'wedges']));

    $this->put('/settings/bag', ['clubs' => $typical])->assertRedirect('/');
    $this->get('/')->assertOk();
});

it('asks a golfer with a Handicap Index and no Bag for it when they next sign in on the web', function () {
    $golfer = withSettings(newGolfer());

    fromBrowser(signInWithCode($golfer))->get('/')->assertRedirect('/settings/bag');
});

it('tells the phone a golfer signing in has no Bag yet, offering the typical 13', function () use ($typical) {
    Notification::fake();
    $token = phoneToken(withSettings(newGolfer()));

    fromPhone($token)->getJson('/api/bag')
        ->assertOk()
        ->assertJsonPath('saved', false)
        ->assertJsonPath('clubs', $typical)
        ->assertJsonCount(24, 'options')
        ->assertJsonPath('options.8', ['club' => '4_hybrid', 'label' => '4 hybrid', 'group' => 'hybrids']);
});

it('shows a Bag changed on the web or the phone on both, ordered by loft', function () {
    Notification::fake();
    $golfer = golfer();
    $token = phoneToken($golfer);
    $browser = signInWithCode($golfer);

    fromBrowser($browser)
        ->put('/settings/bag', ['clubs' => ['lob_wedge', '7_iron', 'driver', '3_hybrid']])
        ->assertRedirect();
    $this->get('/settings')->assertInertia(fn (Assert $page) => $page
        ->component('settings/index')
        ->where('bag.clubs', ['driver', '3_hybrid', '7_iron', 'lob_wedge'])
        ->where('bag.saved', true));
    fromPhone($token)->getJson('/api/bag')->assertJsonPath('clubs', ['driver', '3_hybrid', '7_iron', 'lob_wedge']);

    fromPhone($token)->putJson('/api/bag', ['clubs' => ['sand_wedge', '2_iron', '9_wood']])
        ->assertOk()
        ->assertJsonPath('clubs', ['9_wood', '2_iron', 'sand_wedge']);
    fromBrowser($browser)->get('/settings')->assertInertia(fn (Assert $page) => $page
        ->where('bag.clubs', ['9_wood', '2_iron', 'sand_wedge']));
});

it('refuses a Bag with a club off the standard list, the same club twice or no clubs', function (array $clubs, string $error) {
    Notification::fake();
    $golfer = golfer();
    $token = phoneToken($golfer);

    $this->actingAs($golfer)->put('/settings/bag', ['clubs' => $clubs])->assertSessionHasErrors($error);
    fromPhone($token)->putJson('/api/bag', ['clubs' => $clubs])->assertUnprocessable()->assertJsonValidationErrors($error);

    fromPhone($token)->getJson('/api/bag')->assertJsonCount(13, 'clubs');
})->with([
    'a putter' => [['driver', 'putter'], 'clubs.1'],
    'a club twice' => [['driver', '7_iron', '7_iron'], 'clubs.1'],
    'no clubs' => [[], 'clubs'],
    'a blank club' => [[null], 'clubs.0'],
]);

it('saves a Bag of every club on the standard list, with no limit on how many', function () {
    Notification::fake();
    $golfer = golfer();
    $token = phoneToken($golfer);
    $every = array_map(fn (Club $club) => $club->value, Club::cases());

    $this->actingAs($golfer)->put('/settings/bag', ['clubs' => $every])->assertSessionHasNoErrors();
    fromPhone($token)->putJson('/api/bag', ['clubs' => $every])->assertOk()->assertJsonCount(24, 'clubs');
});

// No assertGolferIsolation here: the Bag endpoints take no record id, only the signed-in
// golfer's own Bag, so there's no id for a second golfer to try. Instead the second golfer
// reads and saves their own, and the first golfer's is checked to be untouched.
it('never shows or changes one golfer\'s Bag to another', function () {
    Notification::fake();
    $first = withBag(withSettings(newGolfer()), [Club::Driver, Club::Iron7]);
    $second = golfer();
    $secondToken = phoneToken($second);

    $this->actingAs($second)->get('/settings')->assertInertia(fn (Assert $page) => $page->where('bag.clubs', fn ($clubs) => count($clubs) === 13));
    fromPhone($secondToken)->getJson('/api/bag')->assertJsonCount(13, 'clubs');
    $this->actingAs($second)->put('/settings/bag', ['clubs' => ['lob_wedge']])->assertRedirect();
    fromPhone($secondToken)->putJson('/api/bag', ['clubs' => ['sand_wedge']])->assertOk();

    $this->actingAs($first)->get('/settings')->assertInertia(fn (Assert $page) => $page->where('bag.clubs', ['driver', '7_iron']));
});

it('deletes a golfer\'s Bag with their account', function () {
    $golfer = golfer();

    $this->actingAs($golfer)->delete('/settings/account', ['confirm' => true])->assertRedirect();

    expect(DB::table('bag_clubs')->where('user_id', $golfer->id)->count())->toBe(0);
});
