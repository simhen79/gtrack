<?php

namespace App\Practice;

use App\Enums\MissDirection;
use App\Models\GameVersion;
use App\Models\SessionItem;
use App\Models\Variation;
use Illuminate\Support\Collection;

/**
 * Which Variation of a Game version a Session Item uses: an unplayed one matching the golfer's
 * current miss, then any unplayed one, then three new ones written aimed at the miss. At 12, or
 * when none can be written, the least recently played is replayed, preferring a miss match. The
 * plain Variation counts towards the 12, retired ones don't, and a Variation counts as played
 * once a Session Item using it has started. A Game with no Open fields keeps its plain one.
 */
class Variations
{
    /** No more are written for a golfer once a Game version has this many. */
    public const MAX = 12;

    /** How many one call writes. */
    public const WRITTEN = 3;

    public static function take(GameVersion $version): bool
    {
        return $version->openFields()->exists();
    }

    /** An unplayed Variation, preferring one matching the miss, or null when every one has been played. */
    public static function unplayed(GameVersion $version, ?MissDirection $miss): ?Variation
    {
        $variations = self::live($version)->filter(fn (Variation $variation) => $variation->last_played === null);

        return $variations->first(fn (Variation $variation) => $miss !== null && $variation->miss_direction === $miss->value)
            ?? $variations->first();
    }

    /** Whether new ones should be written: none is unplayed, and there's room under the 12. */
    public static function needsWriting(GameVersion $version, ?MissDirection $miss): bool
    {
        return self::unplayed($version, $miss) === null && self::live($version)->count() < self::MAX;
    }

    /** How many new ones there's room for. */
    public static function room(GameVersion $version): int
    {
        return max(0, min(self::WRITTEN, self::MAX - self::live($version)->count()));
    }

    /** The one to use: unplayed first, else the least recently played, preferring a miss match. */
    public static function pick(GameVersion $version, ?MissDirection $miss): ?Variation
    {
        return self::unplayed($version, $miss) ?? self::live($version)
            ->sortBy(fn (Variation $variation) => [! ($miss !== null && $variation->miss_direction === $miss->value), $variation->last_played])
            ->first();
    }

    /**
     * The golfer's live Variations of the version, the plain one included, each with when it was last played.
     *
     * @return Collection<int, Variation>
     */
    public static function live(GameVersion $version): Collection
    {
        $variations = Variation::where('game_version_id', $version->id)->whereNull('retired_at')->orderBy('created_at')->orderBy('id')->get();
        $played = SessionItem::whereNotNull('started_at')->whereIn('variation_id', $variations->modelKeys())
            ->selectRaw('variation_id, max(started_at) as last_played')->groupBy('variation_id')->pluck('last_played', 'variation_id');

        return $variations->each(fn (Variation $variation) => $variation->setAttribute('last_played', $played[$variation->id] ?? null));
    }
}
