<?php

namespace App\Practice;

use App\Enums\PracticeSessionStatus;
use App\Enums\ScoreEntry;
use App\Enums\SessionItemKind;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The phone's whole live state for a Practice Session, saved in one transaction: when each
 * Session Item was opened, each finished Game's final score, and whether the session is over.
 * Scores are keyed by Session Item, so the same upload twice changes nothing the second time.
 * Once the session has ended, or when an upload's snapshot revision is older than the one the
 * session holds (a slow upload overtaken by a newer one), an upload changes nothing.
 */
class Upload
{
    /**
     * @param  array{revision: int, status: string, items: list<array{id: string, started_at: ?string, score: ?int, setbacks: ?int, played_at: ?string}>}  $snapshot
     *
     * @throws ValidationException when it can't be saved, and then nothing is
     */
    public function save(PracticeSession $session, array $snapshot): void
    {
        DB::transaction(function () use ($session, $snapshot) {
            $session = PracticeSession::lockForUpdate()->findOrFail($session->id);
            if ($session->status !== PracticeSessionStatus::InProgress || $snapshot['revision'] < $session->snapshot_revision) {
                return;
            }
            $items = $session->items()->with('score', 'gameVersion')->get()->keyBy('id');

            foreach ($snapshot['items'] as $index => $upload) {
                $this->saveItem(self::check($items->get($upload['id']), $upload, $index), $upload);
            }

            $status = PracticeSessionStatus::from($snapshot['status']);
            if ($status === PracticeSessionStatus::Completed) {
                $unfinished = $items->first(fn (SessionItem $item) => $item->kind === SessionItemKind::Game && ! $item->score()->exists());
                if ($unfinished !== null) {
                    throw ValidationException::withMessages(['status' => "Finish {$unfinished->gameVersion->name} first, or end the Practice Session early."]);
                }
            }
            $session->update(['status' => $status, 'snapshot_revision' => $snapshot['revision']]);
        });
    }

    /** @param  array{id: string, started_at: ?string, score: ?int, setbacks: ?int, played_at: ?string}  $upload */
    private static function check(?SessionItem $item, array $upload, int $index): SessionItem
    {
        $refuse = fn (string $field, string $message) => ValidationException::withMessages(["items.{$index}.{$field}" => $message]);
        if ($item === null) {
            throw $refuse('id', 'That Session Item isn’t in this Practice Session.');
        }
        if ($upload['score'] !== null && $item->kind !== SessionItemKind::Game) {
            throw $refuse('score', 'Only a Game has a score.');
        }
        if ($upload['setbacks'] !== null && $item->gameVersion?->score_entry !== ScoreEntry::Timer) {
            throw $refuse('setbacks', 'Only a timed Game has setbacks.');
        }

        return $item;
    }

    /** @param  array{id: string, started_at: ?string, score: ?int, setbacks: ?int, played_at: ?string}  $upload */
    private function saveItem(SessionItem $item, array $upload): void
    {
        if ($item->started_at === null && $upload['started_at'] !== null) {
            $item->update(['started_at' => Carbon::parse($upload['started_at'])->utc()]);
        }
        if ($upload['score'] !== null) {
            $item->score()->updateOrCreate([], [
                'score' => $upload['score'],
                'setbacks' => $upload['setbacks'],
                'played_at' => Carbon::parse($upload['played_at'])->utc(),
            ]);
        }
    }
}
