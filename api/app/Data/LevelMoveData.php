<?php

namespace App\Data;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Game whose Level has moved since the golfer first played it. */
#[TypeScript]
class LevelMoveData extends Data
{
    public function __construct(
        public string $name,
        public int $from,
        public int $to,
    ) {}
}
