<?php

namespace App\Http\Controllers\Api;

use App\Data\PracticeSessionData;
use App\Http\Controllers\Controller;
use App\Models\PracticeSession;
use App\Practice\Starter;
use App\Practice\Upload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    /** The phone's whole live state, after each finished Session Item and on ending. */
    public function snapshot(Request $request, PracticeSession $practiceSession, Upload $upload): PracticeSessionData
    {
        $snapshot = $request->validate([
            'revision' => ['required', 'integer', 'min:0'],
            'status' => ['required', 'in:in_progress,completed,abandoned'],
            'items' => ['present', 'array'],
            'items.*.id' => ['required', 'string', 'distinct'],
            'items.*.started_at' => ['nullable', 'date'],
            'items.*.score' => ['nullable', 'integer'],
            'items.*.setbacks' => ['nullable', 'integer', 'min:0'],
            'items.*.played_at' => ['nullable', 'date', 'required_with:items.*.score'],
        ]);
        $upload->save($practiceSession, $snapshot);

        return $this->show($practiceSession->fresh());
    }

    /** The Session Note has its own save: the phone's uploads stop once the session has ended. */
    public function note(Request $request, PracticeSession $practiceSession): PracticeSessionData
    {
        $request->validate(['session_note' => ['present', 'nullable', 'string', 'max:2000']]);
        $practiceSession->writeNote($request->input('session_note'));

        return $this->show($practiceSession->fresh());
    }
}
