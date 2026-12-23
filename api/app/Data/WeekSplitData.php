<?php

namespace App\Data;

use App\Practice\Split;
use App\Practice\WeekSplit;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Weekly Plan's split before it's made: each visit's SG Categories and minutes, and the week's shares. */
#[TypeScript]
class WeekSplitData extends Data
{
    /**
     * @param  list<list<SessionCategoryData>>  $visits  each visit's split, weakest first, in the order given
     * @param  list<WeekShareData>  $shares  weakest first
     * @param  list<SessionSkipData>  $skips
     * @param  list<list<SessionSkipData>>  $unavailable  each visit's SG Categories its Facilities can't serve, and why: they can't be picked
     */
    public function __construct(
        public array $visits,
        public array $shares,
        public array $skips,
        public array $unavailable,
    ) {}

    public static function fromSplit(WeekSplit $split): self
    {
        return new self(
            array_map(fn (Split $visit) => array_map(fn (array $part) => new SessionCategoryData($part['category'], $part['minutes']), $visit->categories), $split->visits),
            array_map(fn (array $share) => new WeekShareData($share['category'], $share['target'], $share['minutes'], $share['picked']), $split->shares),
            array_map(fn (array $skip) => new SessionSkipData($skip['category'], $skip['reason']), $split->skips),
            array_map(fn (array $visit) => array_map(fn (array $skip) => new SessionSkipData($skip['category'], $skip['reason']), $visit), $split->unavailable),
        );
    }
}
