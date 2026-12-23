<?php

namespace App\Data;

use App\Enums\SgCategory;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * One SG Category's part of the week: its target from the 50/25/15/10 shares, the minutes the automatic visits
 * give it, and apart from those, the minutes visits with picked SG Categories give it.
 */
#[TypeScript]
class WeekShareData extends Data
{
    public function __construct(
        public SgCategory $sg_category,
        public int $target,
        public int $minutes,
        public int $picked,
    ) {}
}
