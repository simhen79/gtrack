<?php

namespace App\Data;

use App\Models\Course;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The Course a Round was played on. */
#[TypeScript]
class RoundCourseData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
        public string $area,
    ) {}

    public static function fromCourse(?Course $course): ?self
    {
        return $course ? new self($course->id, $course->name, $course->area) : null;
    }
}
