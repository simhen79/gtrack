<?php

namespace App\Data;

use App\Enums\SgCategory;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** An SG Category skipped because nothing on hand allows it, such as "no putting green today". */
#[TypeScript]
class SessionSkipData extends Data
{
    public function __construct(
        public SgCategory $sg_category,
        public string $reason,
    ) {}
}
