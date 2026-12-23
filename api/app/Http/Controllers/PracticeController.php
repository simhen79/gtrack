<?php

namespace App\Http\Controllers;

use App\Data\PracticePageData;
use App\Data\WeekSplitData;
use App\Http\Requests\WeeklyPlanRequest;
use App\Models\WeeklyPlan;
use App\Practice\Planner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The Practice page on the web: the Weekly Plan as a strip of seven days, planning one, and rebuilding it. */
class PracticeController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('practice/index', ['page' => PracticePageData::current()]);
    }

    /** The live split while planning, as JSON. */
    public function preview(WeeklyPlanRequest $request): JsonResponse
    {
        // laravel-data answers a POST with 201 Created, but a preview creates nothing.
        return response()->json(WeekSplitData::fromSplit(Planner::split($request->visits())));
    }

    public function store(WeeklyPlanRequest $request, Planner $planner): RedirectResponse
    {
        $plan = $planner->create($request->visits());
        $this->toast('Weekly Plan created', self::range($plan));

        return to_route('practice');
    }

    public function rebuild(Planner $planner): RedirectResponse
    {
        $plan = WeeklyPlan::current() ?? throw ValidationException::withMessages(['weekly_plan' => 'You have no Weekly Plan to rebuild.']);
        $dates = $planner->rebuild($plan);
        $this->toast('Weekly Plan rebuilt', $dates === [] ? 'No unplayed sessions were left to rebuild.' : collect($dates)->map(fn (string $date) => Carbon::parse($date)->format('l'))->join(', ', ' and '));

        return to_route('practice');
    }

    private static function range(WeeklyPlan $plan): string
    {
        return $plan->starts_on->format('j M').' to '.$plan->ends_on->format('j M');
    }
}
