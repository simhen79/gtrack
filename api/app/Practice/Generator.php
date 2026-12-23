<?php

namespace App\Practice;

use App\Enums\PracticeSessionStatus;
use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\PracticeSession;
use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The rules-based pick for an Unplanned Session. Each SG Category's block is about one-third
 * Drill then two-thirds Games, filled least recently played first. The Session Items follow a
 * warm-up, grouped by Facility (the weakest category's first), weakest to strongest within each.
 * The session records the Focus it was built with for each SG Category it covers, and marks the
 * Session Items Focus changed: picking without it would not have chosen them.
 */
class Generator
{
    /** A block shorter than this has no Drill. */
    public const DRILL_MINUTES = 15;

    /** How far a pick may run past what's left of its block. */
    public const OVERRUN_MINUTES = 2;

    /**
     * Generating again rebuilds the golfer's Unplanned Session that hasn't started, avoiding its Games where others fit.
     * Practice Sessions aren't deletable, so it keeps the row and replaces what it holds.
     *
     * @param  (Closure(Split, Collection<int, Candidate>, Focus, Rotation): ?list<string>)|null  $pick  the LLM's pick of
     *                                                                                                   Game ids, or null for the rules-based pick
     * @param  array<string, mixed>  $attributes  more of the session's, such as its Generation
     * @param  list<SgCategory>|null  $chosen  the golfer's picked SG Categories, or null for the automatic choice
     *
     * @throws ValidationException when no Game fits the day, or a picked SG Category
     */
    public function generate(Setup $setup, ?Closure $pick = null, array $attributes = [], ?array $chosen = null): PracticeSession
    {
        $replaced = PracticeSession::whereNull('weekly_plan_id')->where('status', PracticeSessionStatus::Planned)->first();
        $avoid = $replaced?->items()->whereNotNull('game_id')->pluck('game_id')->all() ?? [];
        $eligible = Eligible::for($setup);
        $split = self::check($setup, $eligible, $chosen);
        $focus = Focus::current();
        $rotation = Rotation::current($avoid);
        $picked = $pick === null ? null : $pick($split, $eligible, $focus, $rotation);

        return DB::transaction(fn () => $this->fill(
            $replaced ?? new PracticeSession, $setup, $split, $eligible, $focus, $picked === null ? $rotation : $rotation->preferring($picked),
            ['date' => now()->toDateString(), 'picked_sg_categories' => $chosen ? collect($chosen) : null, ...$attributes],
        ));
    }

    /**
     * The split for a setup, refusing one no Game in the Catalogue fits, or a picked SG Category no Game fits today.
     *
     * @param  Collection<int, Candidate>|null  $eligible
     * @param  list<SgCategory>|null  $chosen
     *
     * @throws ValidationException keyed `facility_ids` or `sg_categories`
     */
    public static function check(Setup $setup, ?Collection $eligible = null, ?array $chosen = null): Split
    {
        $split = Split::for($setup, Ranking::current(), $eligible ?? Eligible::for($setup), $chosen);
        foreach ($split->unavailable as $skip) {
            if (in_array($skip['category'], $chosen ?? [], true)) {
                throw ValidationException::withMessages(['sg_categories' => ucfirst($skip['reason']).': pick another SG Category.']);
            }
        }
        if ($split->categories === []) {
            throw ValidationException::withMessages(['facility_ids' => 'No Game in the Catalogue fits today’s Facilities.']);
        }

        return $split;
    }

    /**
     * Fills the session from its split, replacing whatever it held, with the Rotation's picks. Call it inside a transaction.
     *
     * @param  Collection<int, Candidate>  $eligible
     * @param  array<string, mixed>  $attributes  the date, and the Weekly Plan for a planned session
     */
    public function fill(PracticeSession $session, Setup $setup, Split $split, Collection $eligible, Focus $focus, Rotation $rotation, array $attributes): PracticeSession
    {
        $picks = $this->pick($setup, $split, $eligible, $rotation->withFocus($focus));
        $plainIds = $this->pick($setup, $split, $eligible, $rotation)->map(fn (Candidate $candidate) => $candidate->id());
        $items = $picks->groupBy(fn (Candidate $candidate) => $candidate->facility->id)->flatten(1);

        $session->items()->delete();
        $session->categories()->delete();
        $session->skips()->delete();
        $session->focuses()->delete();
        $session->fill([
            'practice_ground_id' => $setup->ground->id,
            'minutes' => $setup->minutes,
            'ball_cap' => $setup->ballCap,
            'status' => PracticeSessionStatus::Planned,
            'generation_id' => null,
            'ai_limit_reached' => false,
            ...$attributes,
        ])->save();
        $session->facilities()->sync($setup->facilities->pluck('id'));
        foreach ($split->categories as $position => $category) {
            $session->categories()->create(['position' => $position, 'sg_category' => $category['category'], 'minutes' => $category['minutes']]);
            $group = $focus->distanceGroup($category['category']);
            $miss = $focus->miss($category['category']);
            if ($group !== null || $miss !== null) {
                $session->focuses()->create(['sg_category' => $category['category'], 'distance_group_id' => $group?->id, 'miss_direction' => $miss]);
            }
        }
        foreach ($split->skips as $skip) {
            $session->skips()->create(['sg_category' => $skip['category'], 'reason' => $skip['reason']]);
        }

        $session->items()->create([
            'position' => 0,
            'kind' => SessionItemKind::WarmUp,
            'facility_id' => $items->first()?->facility->id ?? $setup->facilities->first()->id,
            'minutes' => Split::WARM_UP_MINUTES,
        ]);
        foreach ($items->values() as $index => $candidate) {
            $session->items()->create([
                'position' => $index + 1,
                ...$candidate->itemAttributes(),
                'picked_for_focus' => $focus->prefers($candidate) && ! $plainIds->contains($candidate->id()),
            ]);
        }

        return $session;
    }

    /**
     * Each SG Category's block, about one-third Drill then two-thirds Games, in the Rotation's order.
     *
     * @param  Collection<int, Candidate>  $eligible
     * @return Collection<int, Candidate>
     */
    private function pick(Setup $setup, Split $split, Collection $eligible, Rotation $rotation): Collection
    {
        $taken = [];
        $rangeBalls = $setup->ballCap;
        $blocks = array_map(function (array $block) use ($eligible, $rotation, &$taken, &$rangeBalls) {
            $candidates = $rotation->order($eligible->filter(fn (Candidate $candidate) => $candidate->category === $block['category']));
            $fits = function (Candidate $candidate, int $left) use (&$taken, $rangeBalls) {
                return ! in_array($candidate->id(), $taken, true)
                    && $candidate->minutes <= $left + self::OVERRUN_MINUTES
                    && ! ($rangeBalls !== null && $candidate->usesRangeBalls() && $candidate->balls > $rangeBalls);
            };
            $take = function (Candidate $candidate) use (&$taken, &$rangeBalls) {
                $taken[] = $candidate->id();
                if ($rangeBalls !== null && $candidate->usesRangeBalls()) {
                    $rangeBalls -= $candidate->balls ?? 0;
                }

                return $candidate;
            };

            $picks = [];
            $left = $block['minutes'];
            if ($left >= self::DRILL_MINUTES) {
                $drill = $candidates->first(fn (Candidate $candidate) => ! $candidate->isGame() && $fits($candidate, (int) round($left / 3)));
                if ($drill !== null) {
                    $picks[] = $take($drill);
                    $left -= $drill->minutes;
                }
            }
            foreach ($candidates->filter(fn (Candidate $candidate) => $candidate->isGame()) as $game) {
                if ($left <= 0) {
                    break;
                }
                if ($fits($game, $left)) {
                    $picks[] = $take($game);
                    $left -= $game->minutes;
                }
            }

            return $picks;
        }, $split->categories);

        return collect($blocks)->flatten(1);
    }
}
