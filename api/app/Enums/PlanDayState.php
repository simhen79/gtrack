<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A day of a Weekly Plan: a Rest day, a planned session still to play, one that lapsed unplayed, or one played. */
#[TypeScript]
enum PlanDayState: string
{
    case Rest = 'rest';
    case Planned = 'planned';
    case Lapsed = 'lapsed';
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Abandoned = 'abandoned';
}
