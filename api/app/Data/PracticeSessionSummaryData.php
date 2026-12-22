<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Enums\SessionItemKind;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A row on the golfer's list of past Practice Sessions. Needs its Practice Ground and Session Items' scores loaded. */
#[TypeScript]
class PracticeSessionSummaryData extends Data
{
    public function __construct(
        public string $id,
        public string $date,
        public string $practice_ground_name,
        public PracticeSessionStatus $status,
        /** How many Games it has, and how many of them have a score. */
        public int $games,
        public int $scored,
    ) {}

    public static function fromSession(PracticeSession $session): self
    {
        $games = $session->items->filter(fn (SessionItem $item) => $item->kind === SessionItemKind::Game);

        return new self(
            $session->id,
            $session->date->toDateString(),
            $session->practiceGround->name,
            $session->status,
            $games->count(),
            $games->filter(fn (SessionItem $item) => $item->score !== null)->count(),
        );
    }
}
