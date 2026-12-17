<?php

namespace App\Practice;

use App\Enums\GameStatus;
use App\Models\Drill;
use App\Models\GameVersion;
use Illuminate\Support\Collection;

/** The published Games and Drills a setup allows: on a Facility on hand today, needing only features the ground has there. */
class Eligible
{
    /**
     * @return Collection<int, Candidate>
     */
    public static function for(Setup $setup): Collection
    {
        $games = GameVersion::with('facilities', 'features', 'distanceGroups', 'levels.settings')->status(GameStatus::Published)->get();
        $drills = Drill::with('facilities', 'features', 'distanceGroups')->whereNull('retired_at')->get();
        $featureIds = $setup->featureIds();

        return $games->concat($drills)
            ->filter(fn (GameVersion|Drill $item) => $item->features->pluck('id')->diff($featureIds)->isEmpty())
            ->map(function (GameVersion|Drill $item) use ($setup) {
                // Where it's played today: the first Facility its SG Category prefers that it has and the golfer has on hand.
                $key = collect($item->sg_category->facilityKeys())
                    ->first(fn (string $key) => $setup->has($key) && $item->facilities->contains('key', $key));

                return $key === null ? null : Candidate::of($item, $setup->facility($key));
            })
            ->filter()
            ->values();
    }
}
