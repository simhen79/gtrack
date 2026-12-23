<?php

namespace App\Practice;

use App\Enums\GameStatus;
use App\Enums\PracticeSessionStatus;
use App\Enums\SessionItemKind;
use App\Models\GameVersion;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use App\Models\Setting;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Starts a Practice Session in one transaction: it goes `in_progress` and every Game's Session
 * Item is resolved and fixed, or nothing changes. Each takes its Game's latest published version
 * (with the plain Variation when the planned one was the old version's), or a rules-based
 * replacement for a retired Game, then the Level, its targets and the wording.
 */
class Starter
{
    /**
     * @throws ValidationException keyed `practice_session` when it can't start
     */
    public function start(PracticeSession $session): void
    {
        try {
            DB::transaction(function () use ($session) {
                $session = PracticeSession::lockForUpdate()->findOrFail($session->id);
                if ($session->status !== PracticeSessionStatus::Planned) {
                    throw self::refusal('This Practice Session has already started.');
                }
                if ($session->lapsed()) {
                    throw self::refusal('This Practice Session lapsed, and nothing carries over.');
                }
                if ($session->weekly_plan_id !== null && $session->date->toDateString() > Setting::today()) {
                    throw self::refusal('This Practice Session is planned for '.$session->date->format('l').'.');
                }
                if (PracticeSession::where('status', PracticeSessionStatus::InProgress)->exists()) {
                    throw self::refusal('Finish the Practice Session in progress before starting another.');
                }

                $levels = new Levels;
                foreach ($session->items()->with('facility', 'gameVersion', 'variation')->where('kind', SessionItemKind::Game)->get() as $item) {
                    $this->resolve($item, $levels);
                }
                $session->update(['status' => PracticeSessionStatus::InProgress, 'started_at' => now()]);
            });
        } catch (UniqueConstraintViolationException) {
            // Another start won the race for the golfer's one session in progress.
            throw self::refusal('Finish the Practice Session in progress before starting another.');
        }
    }

    private function resolve(SessionItem $item, Levels $levels): void
    {
        $version = GameVersion::with('levels.settings')->status(GameStatus::Published)->where('game_id', $item->game_id)->first();
        if ($version === null) {
            $replacement = Swap::alternatives($item)->first(fn (Candidate $candidate) => $candidate->isGame())
                ?? throw self::refusal("{$item->gameVersion->name} has left the Catalogue and no other Game fits today. Regenerate the Practice Session.");
            $plain = Swap::alternatives($item, withFocus: false)->first(fn (Candidate $candidate) => $candidate->isGame());
            // Focus changed the replacement when, without it, a different Game would have been picked.
            $item->fill([...$replacement->itemAttributes(), 'picked_for_focus' => $replacement->id() !== $plain->id()]);
            $version = $replacement->version;
        } elseif ($version->id !== $item->game_version_id) {
            $item->fill(Candidate::of($version, $item->facility)->itemAttributes());
        }

        $row = $levels->row($version);
        $item->fill([
            'level' => $row?->level,
            'up' => $row?->up,
            'down' => $row?->down,
            'goal' => $levels->goal($version),
            'wording' => $levels->wording($version, $item->variation),
        ])->save();
    }

    private static function refusal(string $message): ValidationException
    {
        return ValidationException::withMessages(['practice_session' => $message]);
    }
}
