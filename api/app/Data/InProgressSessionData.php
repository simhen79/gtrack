<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The golfer's Practice Session in progress on the phone, for the web to link to. */
#[TypeScript]
class InProgressSessionData extends Data
{
    public function __construct(
        public string $id,
        public string $date,
        public string $practice_ground_name,
    ) {}

    public static function current(): ?self
    {
        $session = PracticeSession::with('practiceGround')->where('status', PracticeSessionStatus::InProgress)->first();

        return $session === null ? null : new self($session->id, $session->date->toDateString(), $session->practiceGround->name);
    }
}
