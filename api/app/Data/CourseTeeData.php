<?php

namespace App\Data;

use App\Models\CourseTee;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** One Tee on a Course: picking it fills in a Round's holes, and its par when it has one. */
#[TypeScript]
class CourseTeeData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
        public int $holes,
        public ?int $par,
    ) {}

    public static function fromTee(CourseTee $tee): self
    {
        return new self($tee->id, $tee->name, $tee->holes, $tee->par);
    }
}
