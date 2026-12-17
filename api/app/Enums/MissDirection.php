<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** Which way a shot misses: left or right off the tee, and also long or short on Approach. */
#[TypeScript]
enum MissDirection: string
{
    case Left = 'left';
    case Right = 'right';
    case Long = 'long';
    case Short = 'short';
}
