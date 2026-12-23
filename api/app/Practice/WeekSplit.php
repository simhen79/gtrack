<?php

namespace App\Practice;

use App\Enums\SgCategory;
use Illuminate\Validation\ValidationException;

/**
 * How a Weekly Plan shares its visits' time: across the whole week, 50/25/15/10 by SG Category
 * rank (equal shares with no Rounds), in 5-minute steps after each visit's warm-up. Each visit
 * covers at most two SG Categories, only those its Facilities allow. The weakest is placed first,
 * at the visits that can serve the fewest SG Categories, so the flexible visits stay free for the
 * rest. A category no visit allows is skipped with its reason, and its share moves to the next.
 *
 * A visit with picked SG Categories covers only those, split as an Unplanned Session's would be,
 * and sits outside the shares: the other visits share the week as if it weren't there.
 *
 * A rebuild shares the whole week too: the days it keeps count as planned, and the rebuilt visits
 * make up what the shares still need. An SG Category left out because every visit that could serve
 * it already covers two is skipped with its reason, and its time stays with what those visits cover.
 */
final readonly class WeekSplit
{
    /** @var list<int> by rank, weakest first */
    public const SHARES = [50, 25, 15, 10];

    /**
     * @param  list<Split>  $visits  in the order given
     * @param  list<array{category: SgCategory, target: int, minutes: int, picked: int}>  $shares  weakest first, then any SG Category with no share that a picked visit practises; picked is the picked visits' minutes, counted apart
     * @param  list<array{category: SgCategory, reason: string}>  $skips
     * @param  list<list<array{category: SgCategory, reason: string}>>  $unavailable  each visit's SG Categories no Game fits, in their fixed order
     */
    public function __construct(
        public array $visits,
        public array $shares,
        public array $skips,
        public array $unavailable,
    ) {}

    /**
     * @param  list<array{setup: Setup, picked: list<SgCategory>|null}>  $visits
     * @param  list<SgCategory>|null  $ranking  weakest first, or null with no Rounds
     * @param  array<string, int>  $kept  the minutes each SG Category already has from the days a rebuild keeps, by value
     *
     * @throws ValidationException keyed by the visit when no Game fits it, or it picks an SG Category it can't serve
     */
    public static function for(array $visits, ?array $ranking, array $kept = []): self
    {
        $order = $ranking ?? SgCategory::cases();
        $allowed = array_map(fn (array $visit) => self::allowed($visit['setup'], $order), $visits);
        foreach ($visits as $index => $visit) {
            if ($allowed[$index] === []) {
                throw ValidationException::withMessages(["visits.{$index}.facility_ids" => 'No Game in the Catalogue fits this visit’s Facilities.']);
            }
            foreach ($visit['picked'] ?? [] as $category) {
                if (! in_array($category, $allowed[$index], true)) {
                    throw ValidationException::withMessages(["visits.{$index}.sg_categories" => Split::reason($category, $visit['setup']).': pick another SG Category.']);
                }
            }
        }

        $automatic = array_keys(array_filter($visits, fn (array $visit) => empty($visit['picked'])));
        $budgets = array_map(fn (array $visit) => Split::budget($visit['setup']->minutes), $visits);

        // The week's targets, over the automatic visits, moving a share no visit can serve on to the next category.
        $skips = [];
        $served = [];
        $carry = 0;
        foreach ($order as $rank => $category) {
            $share = $ranking === null ? 100 / count($order) : self::SHARES[$rank];
            if (collect($automatic)->contains(fn (int $index) => in_array($category, $allowed[$index], true))) {
                $served[] = ['category' => $category, 'share' => $share + $carry];
                $carry = 0;
            } elseif ($automatic !== []) {
                $skips[] = ['category' => $category, 'reason' => 'no planned visit can practise it'];
                $carry += $share;
            }
        }
        if ($served !== []) {
            $served[count($served) - 1]['share'] += $carry;
        }
        $budget = array_sum(array_map(fn (int $index) => $budgets[$index], $automatic));
        $week = self::targets($budget + array_sum($kept), $served);
        // The visits make up what each share still needs after the kept days, in proportion.
        $targets = $kept === [] ? $week : self::targets($budget, collect($served)
            ->map(fn (array $part) => ['category' => $part['category'], 'share' => max(0, $week[$part['category']->value] - ($kept[$part['category']->value] ?? 0))])
            ->filter(fn (array $part) => $part['share'] > 0)->values()->all());

        // Fill the targets weakest first.
        $splits = array_fill(0, count($visits), []);
        $free = $budgets;
        foreach ($targets as $category => $left) {
            $category = SgCategory::from($category);
            while ($left > 0) {
                $index = collect($automatic)
                    ->filter(fn (int $index) => $free[$index] > 0 && in_array($category, $allowed[$index], true)
                        && (isset($splits[$index][$category->value]) || count($splits[$index]) < 2))
                    ->sortBy(fn (int $index) => [! isset($splits[$index][$category->value]), count($allowed[$index]), -$free[$index], $index])
                    ->first();
                if ($index === null) {
                    if (! collect($splits)->contains(fn (array $split) => isset($split[$category->value]))) {
                        $skips[] = ['category' => $category, 'reason' => 'no planned visit has room for a third SG Category'];
                    }
                    break;
                }
                $minutes = min($left, $free[$index]);
                $splits[$index][$category->value] = ($splits[$index][$category->value] ?? 0) + $minutes;
                $free[$index] -= $minutes;
                $left -= $minutes;
            }
        }

        // Time a visit couldn't give to the targets goes to what it already covers, or else to its weakest.
        foreach ($automatic as $index) {
            if ($free[$index] > 0) {
                $category = array_key_first($splits[$index]) ?? $allowed[$index][0]->value;
                $splits[$index][$category] = ($splits[$index][$category] ?? 0) + $free[$index];
            }
        }

        $result = [];
        foreach ($visits as $index => $visit) {
            if (! empty($visit['picked'])) {
                $picked = array_values(array_filter($order, fn (SgCategory $category) => in_array($category, $visit['picked'], true)));
                $minutes = Split::shares($budgets[$index], count($picked), $ranking !== null);
                $categories = array_map(fn (SgCategory $category, int $minutes) => ['category' => $category, 'minutes' => $minutes], $picked, $minutes);
            } else {
                $categories = collect($order)
                    ->filter(fn (SgCategory $category) => isset($splits[$index][$category->value]))
                    ->map(fn (SgCategory $category) => ['category' => $category, 'minutes' => $splits[$index][$category->value]])
                    ->values()->all();
            }
            $result[] = new Split($categories, empty($visit['picked']) ? $skips : [], null);
        }

        $planned = collect($automatic)->flatMap(fn (int $index) => $result[$index]->categories);
        $picked = collect(array_keys($visits))->diff($automatic)->flatMap(fn (int $index) => $result[$index]->categories);

        return new self(
            $result,
            collect($order)->map(fn (SgCategory $category) => [
                'category' => $category,
                'target' => $week[$category->value] ?? 0,
                'minutes' => $planned->where('category', $category)->sum('minutes') + ($kept[$category->value] ?? 0),
                'picked' => $picked->where('category', $category)->sum('minutes'),
            ])->filter(fn (array $share) => $share['target'] + $share['minutes'] + $share['picked'] > 0)
                ->sortBy(fn (array $share) => $share['target'] === 0)->values()->all(),
            $skips,
            array_map(fn (array $visit, array $allowed) => collect(SgCategory::cases())
                ->reject(fn (SgCategory $category) => in_array($category, $allowed, true))
                ->map(fn (SgCategory $category) => ['category' => $category, 'reason' => Split::reason($category, $visit['setup'])])
                ->values()->all(), $visits, $allowed),
        );
    }

    /**
     * Each served category's minutes in 5-minute steps, adding up to the budget: each is rounded down, then the
     * steps left go to the largest remainders, the weakest first on a tie.
     *
     * @param  list<array{category: SgCategory, share: float|int}>  $served
     * @return array<string, int> by SG Category value, weakest first
     */
    private static function targets(int $budget, array $served): array
    {
        if ($served === []) {
            return [];
        }
        $total = array_sum(array_column($served, 'share'));
        $step = Split::STEP_MINUTES;
        $raw = array_map(fn (array $part) => $budget * $part['share'] / $total / $step, $served);
        $steps = array_map(fn (float $value) => (int) floor($value + 1e-9), $raw);
        $order = array_keys($raw);
        usort($order, fn (int $a, int $b) => [$raw[$b] - $steps[$b], $a] <=> [$raw[$a] - $steps[$a], $b]);
        for ($left = intdiv($budget, $step) - array_sum($steps), $i = 0; $left > 0; $left--, $i++) {
            $steps[$order[$i % count($order)]]++;
        }

        return collect($served)->mapWithKeys(fn (array $part, int $index) => [$part['category']->value => $steps[$index] * $step])->all();
    }

    /**
     * The SG Categories with a Game that fits the visit, in ranking order.
     *
     * @param  list<SgCategory>  $order
     * @return list<SgCategory>
     */
    private static function allowed(Setup $setup, array $order): array
    {
        $games = Eligible::for($setup)->filter(fn (Candidate $candidate) => $candidate->isGame());

        return array_values(array_filter($order, fn (SgCategory $category) => $games->contains(fn (Candidate $candidate) => $candidate->category === $category)));
    }
}
