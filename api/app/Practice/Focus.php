<?php

namespace App\Practice;

use App\Enums\MissDirection;
use App\Enums\SgCategory;
use App\Models\DistanceGroup;
use App\Models\PracticeSession;
use App\Models\PracticeSessionFocus;
use App\Models\Round;
use App\Models\RoundSgBand;
use App\Models\SgBand;
use Illuminate\Support\Collection;

/**
 * The part of each SG Category the golfer should work on, from the advanced stats on up to their
 * last 5 Rounds on the current Baseline. A stat needs at least 2 of those Rounds, and a tie means
 * no Focus. The distance Focus nudges which Drills and Games are picked; the miss Focus is for wording.
 */
final readonly class Focus
{
    /** A stat steers nothing until this many of the Rounds have it. */
    public const MIN_ROUNDS = 2;

    /** Each SG Category's miss percentages by direction. Fairways hit, penalties, Greens in Regulation, up and downs and sand saves steer nothing. */
    private const MISSES = [
        'off_the_tee' => [
            'left' => 'fairways_missed_left_percent',
            'right' => 'fairways_missed_right_percent',
        ],
        'approach' => [
            'long' => 'approach_miss_long_percent',
            'short' => 'approach_miss_short_percent',
            'left' => 'approach_miss_left_percent',
            'right' => 'approach_miss_right_percent',
        ],
    ];

    /**
     * @param  array<string, DistanceGroup>  $distances  by SG Category value
     * @param  array<string, MissDirection>  $misses  by SG Category value
     */
    private function __construct(private array $distances, private array $misses) {}

    public static function current(): self
    {
        $rounds = Ranking::rounds()->load('stats', 'sgBands');
        $bands = SgBand::all()->keyBy('id');
        $groups = DistanceGroup::all();

        $distances = [];
        foreach ([SgCategory::Approach, SgCategory::Putting] as $category) {
            // A Round has the stat once any of the SG Category's bands is entered; blank bands count as 0.
            $bandIds = $bands->where('sg_category', $category)->keys();
            $entered = $rounds->filter(fn (Round $round) => $round->sgBands->whereIn('sg_band_id', $bandIds)->isNotEmpty());
            if ($entered->count() < self::MIN_ROUNDS) {
                continue;
            }
            // Summed over the same Rounds, so the lowest sum is the lowest average.
            $group = self::only($groups->where('sg_category', $category)->mapWithKeys(fn (DistanceGroup $group) => [
                $group->id => $entered->sum(fn (Round $round) => $round->sgBands
                    ->filter(fn (RoundSgBand $value) => $bands[$value->sg_band_id]->distance_group_id === $group->id)
                    ->sum(fn (RoundSgBand $value) => $round->per18($value->value))),
            ]), lowest: true);
            if ($group !== null) {
                $distances[$category->value] = $groups->find($group);
            }
        }

        $misses = [];
        foreach (self::MISSES as $category => $fields) {
            // A Round has the stat when every miss percentage of the SG Category is entered.
            $entered = $rounds->filter(fn (Round $round) => $round->stats !== null
                && collect($fields)->every(fn (string $field) => $round->stats->{$field} !== null));
            if ($entered->count() < self::MIN_ROUNDS) {
                continue;
            }
            $miss = self::only(collect($fields)->map(fn (string $field) => $entered->sum(fn (Round $round) => $round->stats->{$field})), lowest: false);
            if ($miss !== null) {
                $misses[$category] = MissDirection::from($miss);
            }
        }

        return new self($distances, $misses);
    }

    /** The Focus a Practice Session was built with, so later picks for it keep to it. */
    public static function ofSession(PracticeSession $session): self
    {
        $focuses = $session->focuses()->with('distanceGroup')->get()->keyBy(fn (PracticeSessionFocus $focus) => $focus->sg_category->value);

        return new self(
            $focuses->map(fn (PracticeSessionFocus $focus) => $focus->distanceGroup)->filter()->all(),
            $focuses->map(fn (PracticeSessionFocus $focus) => $focus->miss_direction)->filter()->all(),
        );
    }

    public function distanceGroup(SgCategory $category): ?DistanceGroup
    {
        return $this->distances[$category->value] ?? null;
    }

    public function miss(SgCategory $category): ?MissDirection
    {
        return $this->misses[$category->value] ?? null;
    }

    /** Whether a Drill or Game works in its SG Category's distance Focus. */
    public function prefers(Candidate $candidate): bool
    {
        $group = $this->distanceGroup($candidate->category);

        return $group !== null && $candidate->distanceGroupIds()->contains($group->id);
    }

    /**
     * The key of the one lowest or highest total, or null when two share it.
     *
     * @param  Collection<string, int>  $totals
     */
    private static function only(Collection $totals, bool $lowest): ?string
    {
        $best = $lowest ? $totals->min() : $totals->max();
        $keys = $totals->filter(fn (int $total) => $total === $best)->keys();

        return $keys->count() === 1 ? $keys->first() : null;
    }
}
