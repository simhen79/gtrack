<?php

namespace App\Practice;

use App\Data\SessionFocusData;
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
 * no Focus: the lowest within a tolerance of the next. The distance Focus nudges which Drills and
 * Games are picked; the miss Focus is for wording.
 */
final readonly class Focus
{
    /** A stat steers nothing until this many of the Rounds have it. */
    public const MIN_ROUNDS = 2;

    /** Distance groups whose average SG per 18, in hundredths, is this close to the lowest tie with it. */
    public const DISTANCE_TIE = 10;

    /** Misses whose average percentage is this close to the most common tie with it. */
    public const MISS_TIE = 5;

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
            // Blank bands are left out: each distance group is averaged over only the Rounds where it was entered.
            $averages = $groups->where('sg_category', $category)->mapWithKeys(function (DistanceGroup $group) use ($rounds, $bands) {
                $perRound = $rounds->map(function (Round $round) use ($bands, $group) {
                    $entered = $round->sgBands->filter(fn (RoundSgBand $value) => $bands[$value->sg_band_id]->distance_group_id === $group->id);

                    return $entered->isEmpty() ? null : $entered->sum(fn (RoundSgBand $value) => $round->per18($value->value));
                })->filter(fn (?int $total) => $total !== null);

                return [$group->id => $perRound->count() < self::MIN_ROUNDS ? null : $perRound->avg()];
            })->filter(fn (int|float|null $average) => $average !== null);
            $group = self::only($averages, self::DISTANCE_TIE, lowest: true);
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
            $miss = self::only(collect($fields)->map(fn (string $field) => $entered->avg(fn (Round $round) => $round->stats->{$field})), self::MISS_TIE, lowest: false);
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

    /** The Focus labels the LLM sees, such as "150 m+" and "left miss", or null with none. */
    public function label(SgCategory $category): ?string
    {
        $group = $this->distanceGroup($category);
        $miss = $this->miss($category);
        $labels = array_filter([$group === null ? null : SessionFocusData::distance($group), $miss === null ? null : "{$miss->value} miss"]);

        return $labels === [] ? null : implode(', ', $labels);
    }

    /** Whether a Drill or Game works in its SG Category's distance Focus. */
    public function prefers(Candidate $candidate): bool
    {
        $group = $this->distanceGroup($candidate->category);

        return $group !== null && $candidate->distanceGroupIds()->contains($group->id);
    }

    /**
     * The key of the lowest or highest average, or null when there's nothing to compare it with or
     * the next is within the tolerance. Only the top two are compared.
     *
     * @param  Collection<string, int|float>  $averages
     */
    private static function only(Collection $averages, int $tie, bool $lowest): ?string
    {
        if ($averages->count() < 2) {
            return null;
        }
        $sorted = $lowest ? $averages->sort() : $averages->sortDesc();
        [$best, $next] = $sorted->take(2)->values()->all();

        // Rounded so a gap of exactly the tolerance still ties despite float division.
        return round(abs($next - $best), 6) <= $tie ? null : $sorted->keys()->first();
    }
}
