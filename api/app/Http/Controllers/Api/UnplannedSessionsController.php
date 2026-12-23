<?php

namespace App\Http\Controllers\Api;

use App\Data\GenerationData;
use App\Data\SplitData;
use App\Data\UnplannedSetupData;
use App\Enums\GenerationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\UnplannedSetupRequest;
use App\Jobs\RunGeneration;
use App\Models\Generation;
use App\Practice\Eligible;
use App\Practice\Generator;
use App\Practice\Ranking;
use App\Practice\Split;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;

/** The phone's Practise now: the setup to start from, the live split, and asking for an Unplanned Session to be generated. */
class UnplannedSessionsController extends Controller
{
    public function setup(): UnplannedSetupData
    {
        return UnplannedSetupData::current();
    }

    /** Cheap enough to call as the controls move. */
    public function split(UnplannedSetupRequest $request): SplitData
    {
        $setup = $request->setup();

        return SplitData::fromSplit(Split::for($setup, Ranking::current(), Eligible::for($setup), $request->chosen()));
    }

    /**
     * Returns the Generation at once and leaves the picking to a queued job. A repeat request
     * with the same request id returns the same Generation.
     */
    public function store(UnplannedSetupRequest $request): JsonResponse
    {
        $requestId = $request->input('request_id');
        $existing = Generation::where('request_id', $requestId)->first();
        if ($existing !== null) {
            return response()->json(GenerationData::fromGeneration($existing->failIfStale()));
        }
        Generator::check($request->setup(), chosen: $request->chosen());

        try {
            $generation = Generation::create(['request_id' => $requestId, 'status' => GenerationStatus::Pending, 'input' => $request->generationInput()]);
        } catch (UniqueConstraintViolationException) {
            // The same request arrived twice at once, and the other one made the Generation.
            return response()->json(GenerationData::fromGeneration(Generation::where('request_id', $requestId)->firstOrFail()));
        }
        RunGeneration::dispatch($generation->id, $generation->user_id);

        return response()->json(GenerationData::fromGeneration($generation->fresh()), 202);
    }
}
