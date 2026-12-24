<?php

namespace App\Data;

use App\Models\PracticeSession;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Session Note with its Practice Session's date, as the Practice tab shows it before the next session. */
#[TypeScript]
class SessionNoteData extends Data
{
    public function __construct(
        public string $session_note,
        public string $date,
    ) {}

    /** The golfer's most recent Session Note, skipping sessions without one. */
    public static function latest(): ?self
    {
        $session = PracticeSession::whereNotNull('session_note')->latest('date')->latest('started_at')->first();

        return $session ? new self($session->session_note, $session->date->toDateString()) : null;
    }
}
