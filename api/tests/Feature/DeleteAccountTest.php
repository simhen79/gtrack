<?php

use App\Auth\CurrentGolfer;
use App\Models\Baseline;
use App\Models\Facility;
use App\Models\GameVersion;
use App\Models\Generation;
use App\Models\LlmCall;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use App\Models\Round;
use App\Models\Setting;
use App\Models\SgBand;
use App\Models\User;
use App\Models\WeeklyPlan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;

beforeEach(fn () => Notification::fake());

// No assertGolferIsolation here: the endpoint takes no record id, only the signed-in
// golfer's own account. The second golfer's rows surviving is checked below instead.

/**
 * Every row in the database that points at this user, whichever column names
 * them: a golfer-owned `user_id`, or a morph id such as a token's or a role's.
 *
 * @return array<string, int> row counts by table, only where there are rows
 */
function rowsOwnedBy(User $user): array
{
    $columns = DB::table('information_schema.columns')
        ->where('table_schema', DB::getDatabaseName())
        ->whereIn('column_name', ['user_id', 'tokenable_id', 'authenticatable_id', 'model_id'])
        ->get(['table_name as table', 'column_name as column']);

    return $columns
        ->mapWithKeys(fn ($column) => [$column->table => DB::table($column->table)->where($column->column, $user->id)->count()])
        ->filter()
        ->all();
}

/**
 * A Baseline added to the list, a Round on it with advanced stats, settings defaulting to it, a Variation
 * written for them, and a Practice Session with a Focus playing it, as a golfer builds them up.
 */
function withGolferData(User $user): User
{
    app(CurrentGolfer::class)->set($user);
    $baseline = Baseline::factory()->create();
    Round::factory()->for($baseline)->create()->saveAdvancedStats(['penalties' => 1], [SgBand::value('id') => '-0.25']);
    Setting::sole()->forceFill(['default_baseline_id' => $baseline->id])->save();
    $version = GameVersion::factory()->published()->create();
    $variation = $version->variations()->make(['wording' => 'Aim at the left flag', 'is_plain' => false])->forceFill(['user_id' => $user->id]);
    $variation->save();
    $range = Facility::where('key', 'range_bay')->sole();
    $ground = PracticeGround::factory()->create();
    $ground->saveFacilities([$range->id], [$range->features->first()->id]);
    $generation = Generation::create(['request_id' => (string) Str::uuid7(), 'status' => 'completed', 'input' => []]);
    LlmCall::create([
        'generation_id' => $generation->id, 'purpose' => 'pick_games', 'model' => 'claude-opus-5-5', 'uncached_input_tokens' => 1000,
        'output_tokens' => 200, 'cache_read_tokens' => 0, 'cache_write_tokens' => 0, 'cost' => '0.008', 'month' => '2026-12',
    ]);
    $plan = WeeklyPlan::create(['starts_on' => '2026-12-14', 'ends_on' => '2026-12-20', 'targets' => ['off_the_tee' => 55]]);
    $session = PracticeSession::create(['practice_ground_id' => $ground->id, 'weekly_plan_id' => $plan->id, 'generation_id' => $generation->id, 'date' => '2026-12-14', 'minutes' => 60, 'status' => 'in_progress', 'started_at' => now()]);
    $session->facilities()->attach($range->id);
    $session->categories()->create(['position' => 0, 'sg_category' => 'off_the_tee', 'minutes' => 55]);
    $session->skips()->create(['sg_category' => 'putting', 'reason' => 'no putting green today']);
    $session->focuses()->create(['sg_category' => 'off_the_tee', 'miss_direction' => 'left']);
    $session->items()->create([
        'position' => 1, 'kind' => 'game', 'sg_category' => 'off_the_tee', 'facility_id' => $range->id, 'minutes' => 7,
        'game_id' => $version->game_id, 'game_version_id' => $version->id, 'variation_id' => $variation->id, 'started_at' => now(),
    ])->score()->create(['score' => 7, 'played_at' => now()]);
    app(CurrentGolfer::class)->clear();

    return $user;
}

it('shows the Settings page', function () {
    $this->actingAs(golfer())->get('/settings')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('settings/index'));
});

it('deletes every row the golfer owns and leaves shared rows and other golfers alone', function () {
    $golfer = withGolferData(golfer());
    $other = withGolferData(golfer());
    $session = signInWithCode($golfer);
    phoneToken($golfer);
    $this->postJson('/api/login/code', ['email' => $golfer->email]); // a code they never used
    expect(tablesWithUserId()->diff(array_keys(rowsOwnedBy($golfer)))->values()->all())
        ->toBe([], 'Give the golfer a row in each of these tables in withGolferData().')
        ->and(rowsOwnedBy($golfer))->toHaveKeys(['personal_access_tokens', 'one_time_passwords', 'model_has_roles']);
    $otherRows = rowsOwnedBy($other);

    fromBrowser($session)->delete('/settings/account', ['confirm' => true])->assertRedirect('/login');

    expect(User::find($golfer->id))->toBeNull()
        ->and(rowsOwnedBy($golfer))->toBe([])
        ->and(rowsOwnedBy($other))->toBe($otherRows)
        ->and(Role::pluck('name')->sort()->values()->all())->toBe(['admin', 'golfer']);
});

it('keeps every Baseline when a golfer deletes their account, even one only their Rounds used', function () {
    $golfer = withGolferData(golfer());
    $this->actingAs(admin());
    $before = adminBaselines();

    $this->actingAs($golfer)->delete('/settings/account', ['confirm' => true])->assertRedirect('/login');

    $this->actingAs(admin());
    expect(adminBaselines())->toBe($before)->toHaveCount(8);
});

it('rejects the deleted account\'s web session and phone token', function () {
    $golfer = golfer();
    $session = signInWithCode($golfer);
    $token = phoneToken($golfer);

    fromBrowser($session)->delete('/settings/account', ['confirm' => true])->assertRedirect('/login');

    fromBrowser($session)->get('/')->assertRedirect('/login');
    fromPhone($token)->getJson('/api/me')->assertUnauthorized();
});

it('asks for the deletion to be confirmed first', function () {
    $golfer = golfer();
    $this->actingAs($golfer);

    $this->delete('/settings/account')->assertSessionHasErrors('confirm');
    $this->delete('/settings/account', ['confirm' => false])->assertSessionHasErrors('confirm');

    expect($golfer->fresh())->not->toBeNull();
});

it('refuses to delete the last admin', function () {
    $admin = admin();
    User::factory()->disabled()->create()->assignRole('admin');

    $this->actingAs($admin)->delete('/settings/account', ['confirm' => true])->assertSessionHasErrors('account');

    expect($admin->fresh())->not->toBeNull();
});

it('lets one of two admins delete their account', function () {
    $admin = admin();
    admin();

    fromBrowser(signInWithCode($admin))->delete('/settings/account', ['confirm' => true])->assertRedirect('/login');

    expect($admin->fresh())->toBeNull();
});
