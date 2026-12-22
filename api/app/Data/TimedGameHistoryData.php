<?php

namespace App\Data;

use App\Enums\ScoreEntry;
use App\Models\SessionItem;
use Illuminate\Support\Collection;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * A timed Game's times at one Practice Ground, oldest first, with the best. Return Putt 18 is
 * timed, and its times only compare at the same Practice Ground.
 */
#[TypeScript]
class TimedGameHistoryData extends Data
{
    /** @param  list<TimedTimeData>  $times */
    public function __construct(
        public string $game_id,
        public string $name,
        public string $practice_ground_id,
        public string $practice_ground_name,
        /** The lowest time, in seconds. */
        public int $best,
        public array $times,
    ) {}

    /** @return Collection<int, self> each timed Game's, by Practice Ground name */
    public static function forGolfer(): Collection
    {
        return SessionItem::with('practiceSession.practiceGround', 'score', 'gameVersion')
            ->has('score')
            ->whereRelation('gameVersion', 'score_entry', ScoreEntry::Timer)
            ->get()
            ->sortBy(fn (SessionItem $item) => [$item->practiceSession->date->toDateString(), $item->score->played_at->toIso8601String()])
            ->groupBy(fn (SessionItem $item) => "{$item->game_id} {$item->practiceSession->practice_ground_id}")
            ->map(function (Collection $items) {
                $item = $items->last();

                return new self(
                    $item->game_id,
                    $item->gameVersion->name,
                    $item->practiceSession->practice_ground_id,
                    $item->practiceSession->practiceGround->name,
                    $items->min(fn (SessionItem $item) => $item->score->score),
                    $items->map(fn (SessionItem $item) => new TimedTimeData(
                        $item->practice_session_id,
                        $item->practiceSession->date->toDateString(),
                        $item->score->score,
                        $item->score->setbacks,
                    ))->values()->all(),
                );
            })
            ->sortBy(fn (self $history) => [$history->name, $history->practice_ground_name])
            ->values();
    }
}
