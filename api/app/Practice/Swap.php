<?php

namespace App\Practice;

use App\Models\SessionItem;
use Illuminate\Support\Collection;

/** What a Session Item can be swapped for: another Drill or Game in its SG Category that fits the day and the item's time, and isn't in the session yet. */
class Swap
{
    /**
     * Least recently played first, after those in the Practice Session's Focus unless `$withFocus` is false.
     *
     * @return Collection<int, Candidate>
     */
    public static function alternatives(SessionItem $item, bool $withFocus = true): Collection
    {
        $session = $item->practiceSession;
        $setup = Setup::ofSession($session);
        $others = $session->items()->whereKeyNot($item->id)->get();
        $inSession = $others->map(fn (SessionItem $other) => $other->game_id ?? $other->drill_id)->filter()->push($item->game_id ?? $item->drill_id);
        $rangeBalls = $setup->ballCap === null ? null
            : $setup->ballCap - $others->where('facility_id', $setup->facility('range_bay')?->id)->sum('balls');

        return Rotation::current(focus: $withFocus ? Focus::ofSession($session) : null)->order(Eligible::for($setup)->filter(fn (Candidate $candidate) => $candidate->category === $item->sg_category
            && $candidate->kind === $item->kind
            && ! $inSession->contains($candidate->id())
            && $candidate->minutes <= $item->minutes + Generator::OVERRUN_MINUTES
            && ! ($rangeBalls !== null && $candidate->usesRangeBalls() && $candidate->balls > $rangeBalls)));
    }
}
