<?php

namespace App\Data;

use App\Models\Round;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A row in Home's recent Rounds. Needs its Course loaded. */
#[TypeScript]
class RecentRoundData extends Data
{
    public function __construct(
        public string $id,
        public string $played_on,
        public string $course_name,
        public int $score,
        public int $holes,
        /** As entered, not per 18. */
        public string $sg_total,
    ) {}

    public static function fromRound(Round $round): self
    {
        return new self($round->id, $round->played_on->toDateString(), $round->courseName(), $round->score, $round->holes, $round->sgTotal());
    }
}
