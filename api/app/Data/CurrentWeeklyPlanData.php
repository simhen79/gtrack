<?php

namespace App\Data;

use App\Models\Setting;
use App\Models\WeeklyPlan;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The phone's Practice tab: the Weekly Plan covering today, or null, and today where the golfer is. */
#[TypeScript]
class CurrentWeeklyPlanData extends Data
{
    public function __construct(
        public ?WeeklyPlanData $weekly_plan,
        /** A new plan's first day. */
        public string $today,
    ) {}

    public static function current(): self
    {
        $plan = WeeklyPlan::current();

        return new self($plan ? WeeklyPlanData::fromPlan($plan) : null, Setting::today());
    }
}
