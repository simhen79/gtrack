<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Enums\ScoreBetter;
use App\Enums\ScoreEntry;
use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\PracticeSessionFocus;
use App\Models\SessionItem;
use App\Practice\Levels;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * A Session Item as the phone shows it. Before the session starts, a Game's Level, targets, goal
 * and wording are what starting it now would fix; once it has started, they're the fixed ones.
 */
#[TypeScript]
class SessionItemData extends Data
{
    /** @param  list<int>  $pad_values */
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
        /** The number that completes a Game, such as 20 in a row; null when only the balls do. */
        public ?int $goal,
        public ?ScoreBetter $score_better,
        /** A Game's rules at its Level, or a Drill's setup. */
        public ?string $wording,
        public ?string $scoring,
        /**
         * The one line saying Focus changed the pick, such as "Picked for your 150 m+ Approach",
         * or that its Variation was written for the golfer's miss, such as "Worded for your left miss".
         */
        public ?string $focus,
        /** How the golfer scores a Game on the phone; null for the warm-up and Drills. */
        public ?ScoreEntry $score_entry,
        /** A pad Game's keys, in order. */
        public array $pad_values,
        /** Set when the golfer first opened it, so an unfinished Game counts as played. */
        public ?string $started_at,
        /** A finished Game's final score: seconds for a timed Game. */
        public ?int $score,
        /** A timed Game's times back one hole. */
        public ?int $setbacks,
        public ?string $played_at,
    ) {}

    public static function fromItem(SessionItem $item, PracticeSessionStatus $status, Levels $levels, ?PracticeSessionFocus $focus): self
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
            $version !== null && $planned ? $levels->goal($version) : $item->goal,
            $version?->score_better,
            match (true) {
                $version === null => $item->drill?->setup,
                $planned => $levels->wording($version, $item->variation),
                default => $item->wording,
            },
            $version?->scoring,
            match (true) {
                $group !== null && $item->picked_for_focus => 'Picked for your '.SessionFocusData::distance($group).' '.$item->sg_category->label(),
                $focus?->miss_direction !== null && $item->variation?->game_version_id === $version?->id && $item->variation?->miss_direction === $focus->miss_direction->value => "Worded for your {$focus->miss_direction->value} miss",
                default => null,
            },
            $version?->score_entry,
            $version?->padValues->pluck('value')->all() ?? [],
            $item->started_at?->toIso8601String(),
            $item->score?->score,
            $item->score?->setbacks,
            $item->score?->played_at->toIso8601String(),
        );
    }
}
