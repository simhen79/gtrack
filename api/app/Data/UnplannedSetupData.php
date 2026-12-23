<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Enums\SgCategory;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * The setup an Unplanned Session is generated from: the one used last time, its picked SG Categories
 * too, or the first time the first Practice Ground with all its Facilities, 60 minutes, no ball cap
 * and Automatic.
 */
#[TypeScript]
class UnplannedSetupData extends Data
{
    /**
     * @param  list<string>  $facility_ids
     * @param  list<SgCategory>  $sg_categories  the picked SG Categories, or none for Automatic
     */
    public function __construct(
        /** Null while the golfer has no Practice Ground. */
        public ?string $practice_ground_id,
        public int $minutes,
        public array $facility_ids,
        public ?int $ball_cap,
        public array $sg_categories,
        /** The Practice Session in progress, for the phone to resume. */
        public ?string $in_progress_id,
    ) {}

    public static function current(): self
    {
        $inProgress = PracticeSession::where('status', PracticeSessionStatus::InProgress)->value('id');
        $last = PracticeSession::with('practiceGround', 'facilities')->whereNull('weekly_plan_id')->latest()->first();
        if ($last !== null && $last->practiceGround->archived_at === null) {
            return new self($last->practice_ground_id, $last->minutes, $last->facilities->pluck('id')->all(), $last->ball_cap, $last->picked_sg_categories?->values()->all() ?? [], $inProgress);
        }

        $ground = PracticeGround::with('facilities')->whereNull('archived_at')->orderBy('name')->first();

        return new self($ground?->id, 60, $ground?->facilities->pluck('id')->all() ?? [], null, [], $inProgress);
    }
}
