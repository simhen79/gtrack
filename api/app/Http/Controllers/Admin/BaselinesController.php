<?php

namespace App\Http\Controllers\Admin;

use App\Data\AdminBaselineData;
use App\Http\Controllers\Controller;
use App\Http\Requests\BaselineRequest;
use App\Models\Baseline;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The one list of Baselines every golfer picks from. */
class BaselinesController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('admin/baselines', [
            'baselines' => Baseline::withCount('roundsAcrossGolfers')->inOrder()->get()->map(AdminBaselineData::fromBaseline(...)),
            'adding' => $request->routeIs('admin.baselines.create'),
        ]);
    }

    public function store(BaselineRequest $request): RedirectResponse
    {
        $baseline = Baseline::create($request->validated());
        $this->toast('Baseline added', $baseline->name);

        return back();
    }

    /** Renames it in place, so its Rounds and trends follow the new name. */
    public function update(BaselineRequest $request, Baseline $baseline): RedirectResponse
    {
        $baseline->update($request->validated());
        $this->toast('Baseline saved', $baseline->name);

        return back();
    }

    /** Swaps it with its neighbour above or below, renumbering the list; at either end, nothing moves. */
    public function move(Request $request, Baseline $baseline): RedirectResponse
    {
        $direction = $request->validate(['direction' => ['required', Rule::in(['up', 'down'])]])['direction'];

        DB::transaction(function () use ($baseline, $direction) {
            $ids = Baseline::inOrder()->lockForUpdate()->pluck('id')->all();
            $from = array_search($baseline->id, $ids, true);
            $to = $direction === 'up' ? $from - 1 : $from + 1;
            if (! isset($ids[$to])) {
                return;
            }

            [$ids[$from], $ids[$to]] = [$ids[$to], $ids[$from]];
            foreach ($ids as $position => $id) {
                Baseline::whereKey($id)->update(['position' => $position]);
            }
        });

        return back();
    }

    /** It can't be picked for a new Round any more; Rounds on it keep it. The list default stops being one. */
    public function retire(Baseline $baseline): RedirectResponse
    {
        $baseline->forceFill(['retired_at' => now(), 'is_default' => false])->save();
        $this->toast('Baseline retired', $baseline->name);

        return back();
    }

    /** Pre-selected for golfers with no default of their own, in place of the previous one. */
    public function makeDefault(Baseline $baseline): RedirectResponse
    {
        if (! $baseline->isPickable()) {
            throw ValidationException::withMessages(['baseline' => "{$baseline->name} is retired, so it can’t be the list default."]);
        }

        DB::transaction(function () use ($baseline) {
            Baseline::where('is_default', true)->update(['is_default' => false]);
            $baseline->forceFill(['is_default' => true])->save();
        });
        $this->toast('List default saved', $baseline->name);

        return back();
    }

    /** Only while no Round uses it. Golfers whose default it was are left without one. */
    public function destroy(Baseline $baseline): RedirectResponse
    {
        $rounds = $baseline->roundsAcrossGolfers()->count();
        if ($rounds > 0) {
            $use = $rounds === 1 ? '1 Round uses' : "{$rounds} Rounds use";
            $instead = $baseline->isPickable() ? ' Retire it instead.' : '';
            throw ValidationException::withMessages(['baseline' => "{$use} {$baseline->name}, so it can’t be deleted.{$instead}"]);
        }

        $baseline->delete();
        $this->toast('Baseline deleted', $baseline->name);

        return back();
    }
}
