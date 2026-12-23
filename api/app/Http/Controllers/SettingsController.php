<?php

namespace App\Http\Controllers;

use App\Data\BagData;
use App\Data\BaselineData;
use App\Models\Baseline;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $default = Setting::sole()->defaultBaseline;

        return Inertia::render('settings/index', [
            'googleLinked' => $request->user()->google_id !== null,
            'baselines' => Baseline::pickable()->inOrder()->get()->map(BaselineData::fromBaseline(...)),
            // The golfer's own default, which may since have been retired.
            'default_baseline' => $default ? BaselineData::fromBaseline($default) : null,
            'bag' => BagData::current(),
        ]);
    }

    /** The golfer's default Baseline, picked from the pickable ones. */
    public function updateBaseline(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'baseline_id' => ['required', Rule::exists('baselines', 'id')->whereNull('retired_at')],
        ], ['baseline_id.*' => 'Pick a Baseline from the list.']);

        Setting::sole()->update(['default_baseline_id' => $validated['baseline_id']]);
        $this->toast('Default Baseline saved', Baseline::find($validated['baseline_id'])->name);

        return back();
    }
}
