<?php

namespace App\Data;

use App\Enums\MissDirection;
use App\Enums\SgCategory;
use App\Models\DistanceGroup;
use App\Models\PracticeSessionFocus;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The Focus a Practice Session was built with in one SG Category: a distance group, a miss direction or both. */
#[TypeScript]
class SessionFocusData extends Data
{
    public function __construct(
        public SgCategory $sg_category,
        public ?string $distance_group_id,
        /** Such as "150 m+". */
        public ?string $distance_group,
        public ?MissDirection $miss,
    ) {}

    public static function fromFocus(PracticeSessionFocus $focus): self
    {
        return new self(
            $focus->sg_category,
            $focus->distance_group_id,
            $focus->distanceGroup ? self::distance($focus->distanceGroup) : null,
            $focus->miss_direction,
        );
    }

    /** "100–150 m", or "150 m+" when open-ended, as the Game card's line words it. */
    public static function distance(DistanceGroup $group): string
    {
        return $group->max_metres === null ? "{$group->min_metres} m+" : $group->label();
    }
}
