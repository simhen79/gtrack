<?php

namespace App\Data;

use App\Models\CourseTee;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The Tee a Round was played from. */
#[TypeScript]
class RoundTeeData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}

    public static function fromTee(?CourseTee $tee): ?self
    {
        return $tee ? new self($tee->id, $tee->name) : null;
    }
}
