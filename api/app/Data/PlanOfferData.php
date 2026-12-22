<?php

namespace App\Data;

use App\Enums\PlanOfferKind;
use App\Models\PracticeSession;
use App\Models\WeeklyPlan;
use App\Practice\Planner;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The offer after saving a Round: plan the week, or rebuild the current plan's unplayed sessions on these dates. */
#[TypeScript]
class PlanOfferData extends Data
{
    /** @param  list<string>  $dates  the days a rebuild would change */
    public function __construct(
        public PlanOfferKind $kind,
        public array $dates,
    ) {}

    public static function current(): self
    {
        $plan = WeeklyPlan::current();

        return $plan === null
            ? new self(PlanOfferKind::Plan, [])
            : new self(PlanOfferKind::Rebuild, Planner::unplayed($plan)->map(fn (PracticeSession $session) => $session->date->toDateString())->all());
    }
}
