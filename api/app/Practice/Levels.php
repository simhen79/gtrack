<?php

namespace App\Practice;

use App\Models\GameLevel;
use App\Models\GameVersion;
use App\Models\Round;
use App\Models\Setting;
use App\Models\StartingLevel;
use App\Models\Variation;

/**
 * The Level a golfer plays a Game at: their current Proficiency, or the starting Level from
 * their Handicap Index if they've never played it. Scores aren't recorded yet, so every Game
 * is unplayed and starts from the Handicap Index; Level replay joins when they are.
 */
class Levels
{
    private ?int $startingLevel = null;

    /** The Level, or null for a Game with no Levels. */
    public function for(GameVersion $version): ?int
    {
        return $version->levels->isEmpty() ? null : $this->startingLevel();
    }

    public function isStartingLevel(GameVersion $version): bool
    {
        return $version->levels->isNotEmpty();
    }

    /** The Level's row, with its targets and settings. */
    public function row(GameVersion $version): ?GameLevel
    {
        return $version->levels->firstWhere('level', $this->for($version));
    }

    /** The goal that completes it: the Level's own, or the Game's. Null when it has none. */
    public function goal(GameVersion $version): ?int
    {
        return $this->row($version)?->goal ?? $version->goal;
    }

    /** The rules, or a Variation's wording of them, with the Level's settings filled in. */
    public function wording(GameVersion $version, ?Variation $variation = null): string
    {
        $settings = $this->row($version)?->settingValues() ?? [];
        $text = $variation !== null && $variation->game_version_id === $version->id ? $variation->wording : $version->rules;

        return preg_replace_callback('/\{([A-Za-z]\w*)\}/', fn (array $match) => $settings[$match[1]] ?? $match[0], $text);
    }

    /** From the Handicap Index on the latest Round, falling back to the one in settings. */
    private function startingLevel(): int
    {
        return $this->startingLevel ??= (function () {
            $handicapIndex = Round::latest('played_on')->latest()->value('handicap_index')
                ?? Setting::value('fallback_handicap_index');

            // The band the Handicap Index falls in: the last whose start it has reached.
            return StartingLevel::orderBy('position')->get()
                ->last(fn (StartingLevel $band) => $band->from_handicap_index === null || (float) $handicapIndex >= (float) $band->from_handicap_index)
                ->level;
        })();
    }
}
