<?php

namespace App\Http\Controllers;

use App\Data\PracticeDashboardData;
use App\Data\PracticeSessionData;
use App\Data\PracticeSessionSummaryData;
use App\Data\TimedGameHistoryData;
use App\Enums\PracticeSessionStatus;
use App\Http\Requests\SessionNoteRequest;
use App\Models\PracticeSession;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The golfer's past Practice Sessions on the web: the list, and the one open beside it. While
 * one is in progress on the phone, the web shows what has been uploaded, read-only, and can
 * abandon it for a lost phone.
 */
class PracticeSessionsController extends Controller
{
    /** Opens the newest. */
    public function index(): Response
    {
        return $this->page(null);
    }

    public function show(PracticeSession $practiceSession): Response
    {
        return $this->page($practiceSession);
    }

    private function page(?PracticeSession $open): Response
    {
        $sessions = PracticeSession::with('practiceGround', 'items.score')
            ->whereNot('status', PracticeSessionStatus::Planned)
            ->latest('date')->latest()->get();
        $open ??= $sessions->first();

        return Inertia::render('practice-sessions/index', [
            'practice_sessions' => $sessions->map(PracticeSessionSummaryData::fromSession(...)),
            'practice_session' => $open === null ? null : PracticeSessionData::fromSession($open),
            'timed_games' => TimedGameHistoryData::forGolfer(),
            'dashboard' => PracticeDashboardData::forGolfer(),
        ]);
    }

    public function note(SessionNoteRequest $request, PracticeSession $practiceSession): RedirectResponse
    {
        $practiceSession->saveSessionNote($request->note());
        $this->toast($request->note() === null ? 'Session Note cleared' : 'Session Note saved');

        return to_route('practice-sessions.show', $practiceSession);
    }

    /** Ends it as abandoned: uploaded scores stay, and the phone's later uploads change nothing. */
    public function abandon(PracticeSession $practiceSession): RedirectResponse
    {
        DB::transaction(function () use ($practiceSession) {
            $session = PracticeSession::lockForUpdate()->findOrFail($practiceSession->id);
            if ($session->status !== PracticeSessionStatus::InProgress) {
                throw ValidationException::withMessages(['practice_session' => 'This Practice Session isn’t in progress.']);
            }
            $session->update(['status' => PracticeSessionStatus::Abandoned]);
        });

        $this->toast('Practice Session abandoned', $practiceSession->practiceGround->name);

        return to_route('practice-sessions.show', $practiceSession);
    }
}
