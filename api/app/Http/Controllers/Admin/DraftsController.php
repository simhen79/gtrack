<?php

namespace App\Http\Controllers\Admin;

use App\Catalogue\Publisher;
use App\Data\DistanceGroupData;
use App\Data\DraftGenerationData;
use App\Data\FacilityData;
use App\Enums\GameStatus;
use App\Enums\GenerationStatus;
use App\Enums\SgCategory;
use App\Http\Controllers\Controller;
use App\Http\Requests\DraftRequest;
use App\Jobs\DraftGame;
use App\Llm\Usage;
use App\Models\GameVersion;
use App\Models\Generation;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DraftsController extends Controller
{
    /**
     * The drafting page: the request form, or the LLM Draft Generation it's waiting on. A
     * finished one opens its Draft on the review screen, the Catalogue's Draft pane with Edit,
     * Approve and Delete; a failed one says why. At the admin's cap LLM drafting is off, and
     * writing a Game by hand is still there.
     */
    public function create(Request $request): Response|RedirectResponse
    {
        $generation = $request->filled('generation')
            ? Generation::findOrFail($request->query('generation'))->failIfStale()
            : null;
        $draft = $generation?->status === GenerationStatus::Completed ? $generation->draft : null;
        if ($draft !== null) {
            return to_route('admin.catalogue', ['item' => $draft->id]);
        }

        return Inertia::render('admin/draft', [
            'llm_drafting' => self::llmDrafting(),
            'generation' => $generation === null ? null : DraftGenerationData::fromGeneration($generation),
            'facilities' => FacilityData::list(),
            'category_facilities' => SgCategory::facilityMap(),
            'distance_groups' => DistanceGroupData::list(),
        ]);
    }

    /** Asks the LLM for a Draft, in a queued job; a repeat request finds the Generation it made. */
    public function store(DraftRequest $request): RedirectResponse
    {
        $requestId = $request->input('request_id');
        $generation = Generation::where('request_id', $requestId)->first();
        if ($generation === null) {
            if (! self::llmDrafting()) {
                throw ValidationException::withMessages(['llm' => 'This month’s AI drafting is used up. Write the Game by hand instead.']);
            }
            try {
                $generation = Generation::create([
                    'request_id' => $requestId,
                    'status' => GenerationStatus::Pending,
                    'input' => $request->safe()->only(['sg_category', 'facility_ids', 'distance_group_id', 'idea']),
                ]);
                DraftGame::dispatch($generation->id, $generation->user_id);
            } catch (UniqueConstraintViolationException) {
                // The same request arrived twice at once, and the other one made the Generation.
                $generation = Generation::where('request_id', $requestId)->firstOrFail();
            }
        }

        return to_route('admin.drafts.create', ['generation' => $generation->id]);
    }

    /** Whether the LLM can draft for this admin: it's switched on and their monthly cap isn't reached. */
    private static function llmDrafting(): bool
    {
        return Usage::enabled() && ! Usage::capReached();
    }

    public function approve(string $draft, Publisher $publisher): RedirectResponse
    {
        $version = $this->draft($draft);
        $publisher->approve($version);
        $this->toast('Draft approved', $version->name);

        return to_route('admin.catalogue', ['item' => $version->id]);
    }

    /**
     * Drafts are the only part of the Catalogue that's ever deleted. A new Game goes
     * with its only Draft.
     */
    public function destroy(string $draft): RedirectResponse
    {
        $version = $this->draft($draft);

        DB::transaction(function () use ($version) {
            $version->delete();

            if (! $version->game->versions()->exists()) {
                $version->game->delete();
            }
        });
        $this->toast('Draft deleted', $version->name);

        return to_route('admin.catalogue');
    }

    private function draft(string $id): GameVersion
    {
        return GameVersion::status(GameStatus::Draft)->findOrFail($id);
    }
}
