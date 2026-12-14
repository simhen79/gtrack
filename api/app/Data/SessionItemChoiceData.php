<?php

namespace App\Data;

use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Practice\Candidate;
use App\Practice\Levels;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Game or Drill a Session Item could be swapped for. */
#[TypeScript]
class SessionItemChoiceData extends Data
{
    public function __construct(
        /** The Game's id or the Drill's, which a swap sends back. */
        public string $id,
        public SessionItemKind $kind,
        public SgCategory $sg_category,
        public string $name,
        public int $minutes,
        public ?int $balls,
        public ?int $level,
        public bool $starting_level,
    ) {}

    public static function fromCandidate(Candidate $candidate, Levels $levels): self
    {
        return new self(
            $candidate->id(),
            $candidate->kind,
            $candidate->category,
            $candidate->name(),
            $candidate->minutes,
            $candidate->balls,
            $candidate->version ? $levels->for($candidate->version) : null,
            $candidate->version !== null && $levels->isStartingLevel($candidate->version),
        );
    }
}
