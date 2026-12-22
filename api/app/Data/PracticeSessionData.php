<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use App\Models\PracticeSessionCategory;
use App\Models\PracticeSessionSkip;
use App\Models\SessionItem;
use App\Practice\Levels;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Practice Session with its split, any skipped SG Categories, the Focus it was built with, and its Session Items in order. */
#[TypeScript]
class PracticeSessionData extends Data
{
    /**
     * @param  list<string>  $facility_ids
     * @param  list<SessionCategoryData>  $categories  weakest first
     * @param  list<SessionSkipData>  $skips
     * @param  list<SessionFocusData>  $focuses  only the SG Categories that had one
     * @param  list<SessionItemData>  $items
     * @param  int  $snapshot_revision  the phone's latest upload: an older one is ignored
     */
    public function __construct(
        public string $id,
        public PracticeSessionStatus $status,
        public string $date,
        public string $practice_ground_id,
        public string $practice_ground_name,
        public int $minutes,
        public ?int $ball_cap,
        public array $facility_ids,
        public array $categories,
        public array $skips,
        public array $focuses,
        public array $items,
        public int $snapshot_revision,
        /** Written once the session is over; null when there's none. */
        public ?string $session_note,
    ) {}

    public static function fromSession(PracticeSession $session): self
    {
        $session->loadMissing(PracticeSession::WITH);
        $levels = new Levels;

        return new self(
            $session->id,
            $session->status,
            $session->date->toDateString(),
            $session->practice_ground_id,
            $session->practiceGround->name,
            $session->minutes,
            $session->ball_cap,
            $session->facilities->pluck('id')->all(),
            $session->categories->map(fn (PracticeSessionCategory $category) => new SessionCategoryData($category->sg_category, $category->minutes))->all(),
            $session->skips->map(fn (PracticeSessionSkip $skip) => new SessionSkipData($skip->sg_category, $skip->reason))->all(),
            $session->focuses->map(SessionFocusData::fromFocus(...))->all(),
            $session->items->map(fn (SessionItem $item) => SessionItemData::fromItem(
                $item, $session->status, $levels, $session->focuses->firstWhere('sg_category', $item->sg_category),
            ))->all(),
            $session->snapshot_revision,
            $session->session_note,
        );
    }
}
