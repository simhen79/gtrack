<?php

namespace App\Http\Controllers\Api;

use App\Data\WeeklyPlanData;
use App\Data\WeekSplitData;
use App\Http\Controllers\Controller;
use App\Http\Requests\WeeklyPlanRequest;
use App\Models\WeeklyPlan;
use App\Practice\Planner;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

/** The golfer's Weekly Plan: the current one, the live split while planning, making one, and rebuilding it after a Round. */
class WeeklyPlansController extends Controller
{
    /** The plan covering today, or null. */
    public function show(): JsonResponse
    {
        $plan = WeeklyPlan::current();

        return response()->json(['weekly_plan' => $plan ? WeeklyPlanData::fromPlan($plan) : null]);
    }

    /** Cheap enough to call as the visits change. */
    public function preview(WeeklyPlanRequest $request): JsonResponse
    {
        // laravel-data answers a POST with 201 Created, but a preview creates nothing.
        return response()->json(WeekSplitData::fromSplit(Planner::split($request->visits())));
    }

    public function store(WeeklyPlanRequest $request, Planner $planner): WeeklyPlanData
    {
        return WeeklyPlanData::fromPlan($planner->create($request->visits()));
    }

    public function rebuild(Planner $planner): JsonResponse
    {
        $plan = WeeklyPlan::current() ?? throw ValidationException::withMessages(['weekly_plan' => 'You have no Weekly Plan to rebuild.']);
        $planner->rebuild($plan);

        return response()->json(WeeklyPlanData::fromPlan($plan->fresh()));
    }
}
