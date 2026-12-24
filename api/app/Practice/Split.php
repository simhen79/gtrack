<?php

namespace App\Practice;

use App\Enums\SgCategory;
use App\Models\Facility;
use Illuminate\Support\Collection;

/**
 * How an Unplanned Session shares its time: the two weakest SG Categories that today's
 * Facilities allow, 2:1 towards the weakest (1:1 with no Rounds), after the warm-up, in
 * 5-minute steps. A
 * category that can't be practised is skipped with its reason, and its share moves on.
 * Picked SG Categories take the place of the two weakest, shared the same way, or one takes
 * all the time. A range ball cap limits only the range bay's time.
 */
final readonly class Split
{
    public const WARM_UP_MINUTES = 5;

    /** The SG Categories' times are whole steps of this, as the session's minutes are. */
    public const STEP_MINUTES = 5;

    /**
     * @param  list<array{category: SgCategory, minutes: int}>  $categories  weakest first
     * @param  list<array{category: SgCategory, reason: string}>  $skips
     * @param  int|null  $rangeBayMinutes  the range bay's time when the ball cap cut it, else null
     * @param  list<array{category: SgCategory, reason: string}>  $unavailable  the SG Categories no Game fits today, in their fixed order: they can't be picked
     */
    public function __construct(
        public array $categories,
        public array $skips,
        public ?int $rangeBayMinutes,
        public array $unavailable = [],
    ) {}

    /**
     * @param  list<SgCategory>|null  $ranking  weakest first, or null with no Rounds
     * @param  Collection<int, Candidate>  $eligible
     * @param  list<SgCategory>|null  $chosen  the golfer's pick of one or two, or null for the automatic choice; any no Game fits today is dropped
     */
    public static function for(Setup $setup, ?array $ranking, Collection $eligible, ?array $chosen = null): self
    {
        $chosen = $chosen ?: null;
        $allowed = fn (SgCategory $category) => $eligible->contains(fn (Candidate $candidate) => $candidate->category === $category && $candidate->isGame());
        $unavailable = collect(SgCategory::cases())->reject($allowed)
            ->map(fn (SgCategory $category) => ['category' => $category, 'reason' => self::reason($category, $setup)])->values()->all();

        $picked = [];
        $skips = [];
        foreach ($ranking ?? SgCategory::cases() as $category) {
            if ($chosen !== null) {
                if (in_array($category, $chosen, true) && $allowed($category)) {
                    $picked[] = $category;
                }

                continue;
            }
            if (count($picked) === 2) {
                break;
            }
            if ($allowed($category)) {
                $picked[] = $category;
            } else {
                $skips[] = ['category' => $category, 'reason' => self::reason($category, $setup)];
            }
        }

        $minutes = self::shares(self::budget($setup->minutes), count($picked), $ranking !== null);

        // The ball cap: the range bay's categories share what the balls allow, in proportion.
        $rangeBayMinutes = null;
        if ($setup->ballCap !== null && $setup->has('range_bay')) {
            $onRange = array_keys(array_filter($picked, fn (SgCategory $category) => self::playedAtRange($category, $eligible)));
            $rangeTotal = array_sum(array_map(fn (int $index) => $minutes[$index], $onRange));
            $capMinutes = intdiv($setup->ballCap * $setup->facility('range_bay')->seconds_per_ball, 60);
            if ($rangeTotal > $capMinutes) {
                $rangeBayMinutes = $capMinutes;
                // The weakest keeps what rounding leaves.
                $left = $capMinutes;
                foreach (array_slice($onRange, 1) as $index) {
                    $minutes[$index] = intdiv($minutes[$index] * $capMinutes, $rangeTotal);
                    $left -= $minutes[$index];
                }
                $minutes[$onRange[0]] = $left;
            }
        }

        return new self(
            array_map(fn (SgCategory $category, int $minutes) => ['category' => $category, 'minutes' => $minutes], $picked, $minutes),
            $skips,
            $rangeBayMinutes,
            $unavailable,
        );
    }

    /** A visit's minutes after the warm-up. */
    public static function budget(int $minutes): int
    {
        return max(0, $minutes - self::WARM_UP_MINUTES);
    }

    /**
     * One SG Category gets the whole budget; two share it 2:1 towards the weaker, or 1:1 without a ranking, in 5-minute steps.
     *
     * @return list<int>
     */
    public static function shares(int $budget, int $count, bool $ranked): array
    {
        $first = match (true) {
            $count < 2 => $budget,
            ! $ranked => (int) ceil($budget / 2 / self::STEP_MINUTES) * self::STEP_MINUTES,
            default => (int) round($budget * 2 / 3 / self::STEP_MINUTES) * self::STEP_MINUTES,
        };

        return array_slice([$first, $budget - $first], 0, $count);
    }

    /** Whether the category's Games today are all at the range bay. */
    private static function playedAtRange(SgCategory $category, Collection $eligible): bool
    {
        return $eligible->filter(fn (Candidate $candidate) => $candidate->category === $category && $candidate->isGame())
            ->every(fn (Candidate $candidate) => $candidate->usesRangeBalls());
    }

    /** "no putting green today": the Facilities it's played at that aren't on hand, or else the features. */
    public static function reason(SgCategory $category, Setup $setup): string
    {
        $keys = $category->facilityKeys();
        $missing = Facility::whereIn('key', $keys)->get()
            ->reject(fn (Facility $facility) => $setup->has($facility->key))
            ->sortBy(fn (Facility $facility) => array_search($facility->key, $keys))
            ->map(fn (Facility $facility) => mb_strtolower($facility->name))
            ->values();

        return match ($missing->count()) {
            0 => 'no Game fits the features here',
            1 => "no {$missing->first()} today",
            default => 'no '.$missing->slice(0, -1)->join(', ').' or '.$missing->last().' today',
        };
    }
}
