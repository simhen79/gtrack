<?php

namespace App\Http\Controllers;

use App\Enums\ScoreEntry;
use App\Models\PracticeSession;
use App\Models\Score;
use App\Models\SessionItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Correcting or deleting a finished Game's score on the web. Proficiency is replayed from
 * scores, so the Level follows. A deleted score leaves the Game counting as played, and the
 * Practice Session itself is never deleted.
 */
class ScoresController extends Controller
{
    public function update(Request $request, PracticeSession $practiceSession, SessionItem $item): RedirectResponse
    {
        self::refuseUnlessOver($practiceSession);
        $score = self::scoreOf($item);
        $timed = $item->gameVersion->score_entry === ScoreEntry::Timer;
        $validated = $request->validate([
            'score' => ['required', 'integer', 'min:0'],
            'setbacks' => ['nullable', 'integer', 'min:0', function (string $attribute, mixed $value, \Closure $fail) use ($timed) {
                if (! $timed) {
                    $fail('Only a timed Game has setbacks.');
                }
            }],
        ]);
        $score->update(['score' => $validated['score'], 'setbacks' => $timed ? ($validated['setbacks'] ?? null) : null]);
        $this->toast('Score saved', $item->gameVersion->name);

        return to_route('practice-sessions.show', $practiceSession);
    }

    public function destroy(PracticeSession $practiceSession, SessionItem $item): RedirectResponse
    {
        self::refuseUnlessOver($practiceSession);
        self::scoreOf($item)->delete();
        $this->toast('Score deleted', $item->gameVersion->name);

        return to_route('practice-sessions.show', $practiceSession);
    }

    /** The phone owns a Practice Session's scores until it ends, and an ended one never restarts. */
    private static function refuseUnlessOver(PracticeSession $session): void
    {
        $session->isOver() || throw ValidationException::withMessages(['score' => 'This Practice Session is still in progress on the phone. Scores lock until it ends.']);
    }

    private static function scoreOf(SessionItem $item): Score
    {
        return $item->score ?? throw ValidationException::withMessages(['score' => 'Only a finished Game’s score can be corrected.']);
    }
}
