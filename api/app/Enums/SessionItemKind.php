<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** What a Session Item is: the unscored warm-up, a Drill or a Game. */
#[TypeScript]
enum SessionItemKind: string
{
    case WarmUp = 'warm_up';
    case Drill = 'drill';
    case Game = 'game';
}
