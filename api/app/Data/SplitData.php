<?php

namespace App\Data;

use App\Practice\Split;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The split a setup would give, previewed live as the golfer changes it. */
#[TypeScript]
class SplitData extends Data
{
    /**
     * @param  list<SessionCategoryData>  $categories  weakest first
     * @param  list<SessionSkipData>  $skips
     * @param  list<SessionSkipData>  $unavailable  the SG Categories today's Facilities can't serve, and why: they can't be picked
     */
    public function __construct(
        public array $categories,
        public array $skips,
        /** The range bay's minutes when the ball cap cut them, else null. */
        public ?int $range_bay_minutes,
        public array $unavailable,
    ) {}

    public static function fromSplit(Split $split): self
    {
        return new self(
            array_map(fn (array $category) => new SessionCategoryData($category['category'], $category['minutes']), $split->categories),
            array_map(fn (array $skip) => new SessionSkipData($skip['category'], $skip['reason']), $split->skips),
            $split->rangeBayMinutes,
            array_map(fn (array $skip) => new SessionSkipData($skip['category'], $skip['reason']), $split->unavailable),
        );
    }
}
