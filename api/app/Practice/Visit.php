<?php

namespace App\Practice;

use App\Enums\SgCategory;
use App\Models\PracticeSession;

/** One planned visit in a Weekly Plan: its day, its setup, and the SG Categories picked for it, if any. */
final readonly class Visit
{
    /** @param  list<SgCategory>|null  $picked  null for the automatic choice */
    public function __construct(
        public string $date,
        public Setup $setup,
        public ?array $picked,
    ) {}

    public static function ofSession(PracticeSession $session): self
    {
        return new self($session->date->toDateString(), Setup::ofSession($session), $session->picked_sg_categories?->values()->all() ?: null);
    }
}
