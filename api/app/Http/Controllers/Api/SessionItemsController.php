<?php

namespace App\Http\Controllers\Api;

use App\Data\PracticeSessionData;
use App\Data\SessionItemChoiceData;
use App\Enums\PracticeSessionStatus;
use App\Enums\SessionItemKind;
use App\Http\Controllers\Controller;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use App\Practice\Candidate;
use App\Practice\Levels;
use App\Practice\Swap;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Swapping a Session Item before the Practice Session starts. */
class SessionItemsController extends Controller
{
    /** @return list<SessionItemChoiceData> */
    public function alternatives(PracticeSession $practiceSession, SessionItem $item): array
    {
        $levels = new Levels;

        return Swap::alternatives($item)->map(fn (Candidate $candidate) => SessionItemChoiceData::fromCandidate($candidate, $levels))->all();
    }

    public function update(Request $request, PracticeSession $practiceSession, SessionItem $item): PracticeSessionData
    {
        $noun = $item->kind === SessionItemKind::Drill ? 'Drill' : 'Game';
        $request->validate(['id' => ['required', 'string']]);
        if ($practiceSession->status !== PracticeSessionStatus::Planned) {
            throw ValidationException::withMessages(['id' => 'A Practice Session that has started keeps its Session Items.']);
        }
        $pick = Swap::alternatives($item)->first(fn (Candidate $candidate) => $candidate->id() === $request->input('id'))
            ?? throw ValidationException::withMessages(['id' => "Pick another {$noun} in the same SG Category that fits today."]);

        // Picked by hand, so Focus didn't pick it.
        $item->update([...$pick->itemAttributes(), 'picked_for_focus' => false]);

        return PracticeSessionData::fromSession($practiceSession->fresh());
    }
}
