<?php

namespace App\Data;

use App\Models\Course;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A Course on the shared list, with its area and Tees. */
#[TypeScript]
class CourseData extends Data
{
    public function __construct(
        public string $id,
        public string $name,
        public string $area,
        /** @var CourseTeeData[] */
        public array $tees,
    ) {}

    /** Needs the Course's tees loaded. */
    public static function fromCourse(Course $course): self
    {
        return new self($course->id, $course->name, $course->area, $course->tees->map(CourseTeeData::fromTee(...))->all());
    }
}
