<?php

namespace App\Data;

use App\Enums\SgCategory;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** An Approach or Putting distance band where the golfer loses strokes, averaged as Trends does. */
#[TypeScript]
class LosingBandData extends Data
{
    public function __construct(
        public SgCategory $sg_category,
        public SgBandTrendData $band,
    ) {}

    /**
     * The worst bands with negative Strokes Gained, worst first.
     *
     * @param  array<int, SgTrendData>  $trends
     * @return list<self>
     */
    public static function worst(array $trends, int $limit): array
    {
        return collect($trends)
            ->flatMap(fn (SgTrendData $trend) => array_map(fn (SgBandTrendData $band) => new self($trend->category, $band), $trend->bands))
            ->filter(fn (self $losing) => $losing->band->value !== null && (float) $losing->band->value < 0)
            ->sortBy(fn (self $losing) => (float) $losing->band->value)
            ->take($limit)
            ->values()->all();
    }
}
