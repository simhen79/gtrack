<?php

namespace App\Data;

use App\Enums\PlanDayState;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** One of a Weekly Plan's seven days, with its planned Practice Session unless it's a Rest day. */
#[TypeScript]
class WeeklyPlanDayData extends Data
{
    public function __construct(
        public string $date,
        public PlanDayState $state,
        public ?PracticeSessionData $session,
    ) {}
}
