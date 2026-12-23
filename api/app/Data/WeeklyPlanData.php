<?php

namespace App\Data;

use App\Enums\PlanDayState;
use App\Enums\SgCategory;
use App\Models\PracticeSession;
use App\Models\WeeklyPlan;
use Illuminate\Support\Carbon;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Weekly Plan as seven days, how the week's time is shared across the SG Categories, and any SG Category no visit could serve. */
#[TypeScript]
class WeeklyPlanData extends Data
{
    /**
     * @param  list<WeeklyPlanDayData>  $days  all seven, in order
     * @param  list<WeekShareData>  $shares  weakest first
     * @param  list<SessionSkipData>  $skips
     */
    public function __construct(
        public string $id,
        public string $starts_on,
        public string $ends_on,
        public array $days,
        public array $shares,
        public array $skips,
    ) {}

    public static function fromPlan(WeeklyPlan $plan): self
    {
        $sessions = $plan->sessions()->with(PracticeSession::WITH)->get()->keyBy(fn (PracticeSession $session) => $session->date->toDateString());
        $planned = $sessions->whereNull('picked_sg_categories')->flatMap->categories;
        $picked = $sessions->whereNotNull('picked_sg_categories')->flatMap->categories;
        $order = array_column(SgCategory::cases(), 'value');

        return new self(
            $plan->id,
            $plan->starts_on->toDateString(),
            $plan->ends_on->toDateString(),
            collect(range(0, WeeklyPlan::DAYS - 1))->map(function (int $day) use ($plan, $sessions) {
                $date = Carbon::parse($plan->starts_on)->addDays($day)->toDateString();
                $session = $sessions->get($date);

                return new WeeklyPlanDayData($date, match (true) {
                    $session === null => PlanDayState::Rest,
                    $session->lapsed() => PlanDayState::Lapsed,
                    default => PlanDayState::from($session->status->value),
                }, $session ? PracticeSessionData::fromSession($session) : null);
            })->all(),
            // The biggest share is the weakest SG Category's; equal shares keep the fixed order, and one with no share comes last.
            collect($order)
                ->map(fn (string $category) => new WeekShareData(
                    SgCategory::from($category),
                    $plan->targets[$category] ?? 0,
                    $planned->filter(fn ($part) => $part->sg_category->value === $category)->sum('minutes'),
                    $picked->filter(fn ($part) => $part->sg_category->value === $category)->sum('minutes'),
                ))
                ->filter(fn (WeekShareData $share) => $share->target + $share->minutes + $share->picked > 0)
                ->sortBy(fn (WeekShareData $share) => [$share->target === 0, -$share->target, array_search($share->sg_category->value, $order)])
                ->values()->all(),
            $sessions->flatMap->skips->unique(fn ($skip) => $skip->sg_category->value)
                ->map(fn ($skip) => new SessionSkipData($skip->sg_category, $skip->reason))->values()->all(),
        );
    }
}
