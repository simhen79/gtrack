<?php

namespace App\Data;

use App\Models\Baseline;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Baseline on the shared list, as a golfer picks it. */
#[TypeScript]
class BaselineData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
        /** Can't be picked for a new Round, nor as a default. */
        public bool $retired,
    ) {}

    public static function fromBaseline(Baseline $baseline): self
    {
        return new self($baseline->id, $baseline->name, ! $baseline->isPickable());
    }
}
