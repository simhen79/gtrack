<?php

namespace App\Data;

use App\Enums\GenerationStatus;
use App\Models\Generation;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Generation as the phone polls it: queued or running, then done with its Practice Session, or failed with why. */
#[TypeScript]
class GenerationData extends Data
{
    public function __construct(
        public string $id,
        public GenerationStatus $status,
        /** Set once it's done. */
        public ?string $practice_session_id,
        public ?PracticeSessionData $practice_session,
        public ?string $error,
    ) {}

    public static function fromGeneration(Generation $generation): self
    {
        $session = $generation->status === GenerationStatus::Completed ? $generation->practiceSession : null;

        return new self(
            $generation->id,
            $generation->status,
            $session?->id,
            $session === null ? null : PracticeSessionData::fromSession($session),
            $generation->error,
        );
    }
}
