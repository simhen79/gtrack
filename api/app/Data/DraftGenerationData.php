<?php

namespace App\Data;

use App\Enums\GenerationStatus;
use App\Models\Generation;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** An admin's LLM Draft Generation as the drafting page polls it: running, or failed with why. */
#[TypeScript]
class DraftGenerationData extends Data
{
    public function __construct(
        public string $id,
        public GenerationStatus $status,
        public ?string $error,
    ) {}

    public static function fromGeneration(Generation $generation): self
    {
        return new self($generation->id, $generation->status, $generation->error);
    }
}
