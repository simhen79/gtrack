<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Enums\ScoreBetter;
use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\PracticeSessionFocus;
use App\Models\SessionItem;
use App\Practice\Levels;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * A Session Item as the phone shows it. Before the session starts, a Game's Level, targets and
 * wording are what starting it now would fix; once it has started, they're the fixed ones.
 */
#[TypeScript]
class SessionItemData extends Data
{
    public function __construct(
        public string $id,
        public int $position,
        public SessionItemKind $kind,
        public ?SgCategory $sg_category,
        public string $facility_id,
        public string $facility_name,
        public string $name,
        public int $minutes,
        public ?int $balls,
        public ?string $game_id,
        public ?string $game_version_id,
        public ?string $drill_id,
        /** Null for a Game with no Levels, and for the warm-up and Drills. */
        public ?int $level,
        /** Whether the Level comes from the Handicap Index, the Game never having been played. */
        public bool $starting_level,
        public ?int $up,
        public ?int $down,
        public ?ScoreBetter $score_better,
        /** A Game's rules at its Level, or a Drill's setup. */
        public ?string $wording,
        public ?string $scoring,
        /** The one line saying Focus played a part, such as "Picked for your 150 m+ Approach". */
        public ?string $focus,
    ) {}

    public static function fromItem(SessionItem $item, PracticeSessionStatus $status, Levels $levels, ?PracticeSessionFocus $focus = null): self
    {
        $version = $item->gameVersion;
        $group = $focus?->distanceGroup;
        $planned = $status === PracticeSessionStatus::Planned;
        $row = $version && $planned ? $levels->row($version) : null;

        return new self(
            $item->id,
            $item->position,
            $item->kind,
            $item->sg_category,
            $item->facility_id,
            $item->facility->name,
            $version->name ?? $item->drill->name ?? 'Warm-up',
            $item->minutes,
            $item->balls,
            $item->game_id,
            $item->game_version_id,
            $item->drill_id,
            $planned ? $row?->level : $item->level,
            $version !== null && $levels->isStartingLevel($version),
            $planned ? $row?->up : $item->up,
            $planned ? $row?->down : $item->down,
            $version?->score_better,
            match (true) {
                $version === null => $item->drill?->setup,
                $planned => $levels->wording($version),
                default => $item->wording,
            },
            $version?->scoring,
            $group !== null && ($version ?? $item->drill)?->distanceGroups->contains($group)
                ? 'Picked for your '.SessionFocusData::distance($group).' '.$item->sg_category->label()
                : null,
        );
    }
}
