<?php

namespace App\Data;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** One time for a timed Game, in seconds, with the Practice Session it was played in. */
#[TypeScript]
class TimedTimeData extends Data
{
    public function __construct(
        public string $practice_session_id,
        public string $date,
        public int $score,
        public ?int $setbacks,
    ) {}
}
