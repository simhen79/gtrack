<?php

namespace App\Practice;

use App\Enums\SgCategory;
use App\Models\Round;
use App\Models\Setting;
use Illuminate\Database\Eloquent\Collection;

/** The golfer's SG Categories, weakest first, from up to their last 5 Rounds on the current Baseline. */
class Ranking
{
    /**
     * Null with no Rounds: then the SG Categories are treated equally, in their fixed order.
     *
     * @return list<SgCategory>|null
     */
    public static function current(): ?array
    {
        $rounds = self::rounds();
        if ($rounds->isEmpty()) {
            return null;
        }

        // A stable sort, so a tie keeps the fixed order.
        return collect(SgCategory::cases())
            ->sortBy(fn (SgCategory $category) => $rounds->avg(fn (Round $round) => $round->sgPer18($category)))
            ->values()
            ->all();
    }

    /**
     * Up to the golfer's last 5 Rounds on the current Baseline, latest first.
     *
     * @return Collection<int, Round>
     */
    public static function rounds(): Collection
    {
        $baselineId = Setting::value('default_baseline_id') ?? Round::latest('played_on')->latest()->value('baseline_id');

        return Round::where('baseline_id', $baselineId)->latest('played_on')->latest()->limit(5)->get();
    }
}
