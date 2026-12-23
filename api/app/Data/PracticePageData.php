<?php

namespace App\Data;

use App\Models\PracticeGround;
use App\Models\Setting;
use App\Models\WeeklyPlan;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The Practice page: the Weekly Plan covering today, or what planning one needs. */
#[TypeScript]
class PracticePageData extends Data
{
    /**
     * @param  list<PracticeGroundData>  $practice_grounds  on the golfer's list, by name
     * @param  list<FacilityData>  $facilities
     */
    public function __construct(
        public ?WeeklyPlanData $weekly_plan,
        /** Today where the golfer is: a new plan's first day. */
        public string $today,
        public array $practice_grounds,
        public array $facilities,
    ) {}

    public static function current(): self
    {
        $plan = WeeklyPlan::current();

        return new self(
            $plan ? WeeklyPlanData::fromPlan($plan) : null,
            Setting::today(),
            PracticeGround::with(PracticeGround::WITH)->whereNull('archived_at')->orderBy('name')->get()->map(PracticeGroundData::fromGround(...))->all(),
            FacilityData::list(),
        );
    }
}
