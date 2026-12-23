<?php

namespace App\Http\Controllers;

use App\Data\BaselineData;
use App\Data\PlanOfferData;
use App\Data\RoundFormData;
use App\Data\RoundSummaryData;
use App\Data\SgBandData;
use App\Http\Requests\RoundRequest;
use App\Models\Baseline;
use App\Models\Round;
use App\Models\Setting;
use App\Models\SgBand;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RoundsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('rounds/index', [
            'rounds' => Round::with('baseline', 'course', 'tee', 'stats', 'sgBands')->latest('played_on')->latest()->get()->map(RoundSummaryData::fromRound(...)),
            'sg_bands' => $this->sgBands(),
        ]);
    }

    public function show(Round $round): Response
    {
        return Inertia::render('rounds/show', [
            'round' => RoundSummaryData::fromRound($round->load('baseline', 'course', 'tee', 'stats', 'sgBands')),
            'sg_bands' => $this->sgBands(),
        ]);
    }

    public function create(): Response
    {
        $settings = Setting::sole();

        return $this->form(RoundFormData::carriedOver(
            now($settings->timezone)->toDateString(),
            Round::with('course.tees')->latest('played_on')->latest()->first(),
            self::preselectedBaseline($settings)?->id,
        ));
    }

    public function store(RoundRequest $request): RedirectResponse
    {
        $round = DB::transaction(fn () => tap(Round::create($this->roundAttributes($request)))
            ->saveAdvancedStats($request->validated('stats') ?? [], $request->validated('bands') ?? []));
        $this->toast('Round saved', $round->courseName());
        // Practice follows the latest Round: offer to plan the week from it, or to rebuild the plan.
        Inertia::flash('plan_offer', PlanOfferData::current()->toArray());

        return to_route('rounds.index');
    }

    public function edit(Round $round): Response
    {
        return $this->form(RoundFormData::fromRound($round->load('course.tees')));
    }

    public function update(RoundRequest $request, Round $round): RedirectResponse
    {
        DB::transaction(function () use ($request, $round) {
            $round->update($this->roundAttributes($request));
            $round->saveAdvancedStats($request->validated('stats') ?? [], $request->validated('bands') ?? []);
        });
        $this->toast('Round saved', $round->refresh()->courseName());

        return to_route('rounds.index');
    }

    public function destroy(Round $round): RedirectResponse
    {
        $round->delete();
        $this->toast('Round deleted', $round->courseName());

        return to_route('rounds.index');
    }

    /** The pickable Baselines in list order, and the Round's own if it's since been retired. */
    private function form(RoundFormData $round): Response
    {
        return Inertia::render('rounds/edit', [
            'round' => $round,
            'baselines' => Baseline::where(fn ($query) => $query->pickable()->orWhere('id', $round->baseline_id))
                ->inOrder()->get()->map(BaselineData::fromBaseline(...)),
            'sg_bands' => $this->sgBands(),
        ]);
    }

    /** @return Collection<int, SgBandData> */
    private function sgBands(): Collection
    {
        return SgBand::with('distanceGroup')->inOrder()->get()->map(SgBandData::fromBand(...));
    }

    /**
     * The golfer's default, or the list default when theirs is unset or retired, or none when
     * neither can be picked.
     */
    private static function preselectedBaseline(Setting $settings): ?Baseline
    {
        $default = $settings->defaultBaseline;

        return $default?->isPickable() ? $default : Baseline::pickable()->where('is_default', true)->first();
    }

    /** @return array<string, mixed> */
    private function roundAttributes(RoundRequest $request): array
    {
        return $request->safe()->except('stats', 'bands');
    }
}
