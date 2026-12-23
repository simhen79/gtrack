<?php

namespace App\Data;

use App\Models\Baseline;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Baseline on Admin › Baselines, with how many Rounds use it across golfers. */
#[TypeScript]
class AdminBaselineData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
        public bool $retired,
        /** Pre-selected for a golfer with no default of their own. */
        public bool $is_default,
        public int $rounds,
    ) {}

    /** Needs rounds_across_golfers_count loaded. */
    public static function fromBaseline(Baseline $baseline): self
    {
        return new self($baseline->id, $baseline->name, ! $baseline->isPickable(), $baseline->is_default, $baseline->rounds_across_golfers_count);
    }
}
