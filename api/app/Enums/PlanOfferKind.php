<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** What saving a Round offers: a Weekly Plan, or a rebuild of the one the golfer has. */
#[TypeScript]
enum PlanOfferKind: string
{
    case Plan = 'plan';
    case Rebuild = 'rebuild';
}
