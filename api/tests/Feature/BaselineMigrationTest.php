<?php

use App\Auth\CurrentGolfer;
use App\Models\Round;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The migration that made Baselines one shared list. */
function shareBaselinesMigration(): object
{
    return require database_path('migrations/2026_12_23_120000_share_baselines.php');
}

/** Before the shared list: a Baseline the golfer added themselves, written as the old table held it. */
function preListBaseline(User $golfer, string $name): string
{
    $id = (string) Str::uuid7();
    DB::table('baselines')->insert(['id' => $id, 'user_id' => $golfer->id, 'name' => $name, 'created_at' => now(), 'updated_at' => now()]);

    return $id;
}

function preListRound(User $golfer, string $baselineId, string $playedOn): void
{
    app(CurrentGolfer::class)->set($golfer);
    Round::factory()->create(['baseline_id' => $baselineId, 'played_on' => $playedOn]);
    app(CurrentGolfer::class)->clear();
}

function preListDefault(User $golfer, string $baselineId): void
{
    DB::table('settings')->where('user_id', $golfer->id)->update(['default_baseline_id' => $baselineId]);
}

/** Each of the golfer's Rounds' Baseline, latest first, as the Rounds page shows them. */
function roundBaselineNames(User $golfer): array
{
    return collect(test()->actingAs($golfer)->get('/rounds')->inertiaProps('rounds'))->pluck('baseline')->all();
}

function settingsDefaultBaseline(User $golfer): ?string
{
    return test()->actingAs($golfer)->get('/settings')->inertiaProps('default_baseline.name');
}

it('folds golfers\' old Baselines into the list by trimmed, case-insensitive name, with "scratch" going to 0', function () {
    [$ann, $ben, $cat] = [golfer(), golfer(), golfer()];
    shareBaselinesMigration()->down();

    $scratch = preListBaseline($ann, 'Scratch');
    $ten = preListBaseline($ann, '10');
    $annTour = preListBaseline($ann, 'PGA Tour');
    preListRound($ann, $scratch, '2026-11-01');
    preListRound($ann, $ten, '2026-11-02');
    preListRound($ann, $annTour, '2026-11-03');
    preListDefault($ann, $scratch);

    $spaced = preListBaseline($ben, ' scratch ');
    $benTour = preListBaseline($ben, 'PGA Tour');
    preListRound($ben, $spaced, '2026-11-01');
    preListRound($ben, $benTour, '2026-11-02');
    preListDefault($ben, $benTour);

    preListDefault($cat, preListBaseline($cat, '10'));

    shareBaselinesMigration()->up();

    expect(roundBaselineNames($ann))->toBe(['PGA Tour', '10', '0'])
        ->and(settingsDefaultBaseline($ann))->toBe('0')
        ->and(roundBaselineNames($ben))->toBe(['PGA Tour', '0'])
        ->and(settingsDefaultBaseline($ben))->toBe('PGA Tour')
        ->and(settingsDefaultBaseline($cat))->toBe('10');

    // Both golfers' "PGA Tour" is one Baseline, at the end, and no golfer's own Baseline is left over.
    $this->actingAs(admin());
    expect(adminBaselines())->toBe([
        'Tour' => [false, false],
        '0' => [false, true],
        '5' => [false, false],
        '10' => [false, false],
        '15' => [false, false],
        '20' => [false, false],
        '25' => [false, false],
        'PGA Tour' => [false, false],
    ]);
    expect(collect($this->get('/admin/baselines')->inertiaProps('baselines'))->firstWhere('name', 'PGA Tour')['rounds'])->toBe(2);
});
