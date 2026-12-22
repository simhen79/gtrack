<?php

namespace App\Http\Controllers;

use App\Data\PracticeSessionData;
use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A Practice Session on the web. While it's in progress on the phone, the web shows what has
 * been uploaded, read-only, and can abandon it for a lost phone.
 */
class PracticeSessionsController extends Controller
{
    public function show(PracticeSession $practiceSession): Response
    {
        return Inertia::render('practice-sessions/show', [
            'practice_session' => PracticeSessionData::fromSession($practiceSession),
        ]);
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
