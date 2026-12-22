<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** Where a Generation is: queued, picking and writing, done with its Practice Session, or failed. */
#[TypeScript]
enum GenerationStatus: string
{
    case Pending = 'pending';
    case Running = 'running';
    case Completed = 'completed';
    case Failed = 'failed';
}
