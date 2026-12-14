<?php

namespace App\Data;

use App\Enums\SgCategory;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** One part of the split: an SG Category and its minutes. */
#[TypeScript]
class SessionCategoryData extends Data
{
    public function __construct(
        public SgCategory $sg_category,
        public int $minutes,
    ) {}
}
