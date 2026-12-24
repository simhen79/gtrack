<?php

namespace App\Data;

use App\Enums\SgCategory;
use App\Models\Round;
use Illuminate\Support\Collection;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** Total Strokes Gained over the golfer's most recent Rounds on a Baseline: each shown Round's per-18 total, oldest first, and their average. */
#[TypeScript]
class SgTotalTrendData extends Data
{
    public function __construct(
        /** @var array<int, string> one per shown Round, oldest first */
        public array $values,
        /** The shown Rounds' average; null with no Rounds. */
        public ?string $recent,
    ) {}

    /** @param  Collection<int, Round>  $rounds  oldest first */
    public static function fromRounds(Collection $rounds, int $window): self
    {
        $shown = $rounds->slice(-$window)
            ->map(fn (Round $round) => array_sum(array_map($round->sgPer18(...), SgCategory::cases())))
            ->values()->all();

        return new self(array_map(SgTrendData::format(...), $shown), SgTrendData::mean($shown));
    }
}
