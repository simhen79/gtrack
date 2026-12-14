<?php

namespace App\Http\Controllers\Api;

use App\Data\PracticeSessionData;
use App\Http\Controllers\Controller;
use App\Models\PracticeSession;
use App\Practice\Starter;
use Illuminate\Http\JsonResponse;

class PracticeSessionsController extends Controller
{
    public function show(PracticeSession $practiceSession): PracticeSessionData
    {
        return PracticeSessionData::fromSession($practiceSession);
    }

    /** Needs a connection: the phone can't start a Practice Session offline. */
    public function start(PracticeSession $practiceSession, Starter $starter): JsonResponse
    {
        $starter->start($practiceSession);

        // laravel-data answers a POST with 201 Created, but starting creates nothing: answer 200.
        return response()->json($this->show($practiceSession->fresh()));
    }
}
