<?php

namespace App\Data;

use App\Models\Course;
use App\Models\Round;
use Illuminate\Support\Collection;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A course name typed on Rounds from before the list, not yet mapped onto a Course. */
#[TypeScript]
class OldSpellingData extends Data
{
    public function __construct(
        public string $spelling,
        public int $rounds,
        public int $golfers,
        /** A Course whose name starts with the spelling's first word, offered as a one-click mapping. */
        public ?RoundCourseData $guess,
    ) {}

    /**
     * Every golfer's typed course names on Rounds with no Course, each once, ignoring case and
     * spaces at the ends, with the most Rounds first.
     *
     * @return Collection<int, self>
     */
    public static function unmapped(): Collection
    {
        return Round::acrossGolfers()
            ->whereNull('course_id')
            ->selectRaw('MIN(TRIM(course_name)) as spelling, COUNT(*) as rounds, COUNT(DISTINCT user_id) as golfers')
            ->groupByRaw('LOWER(TRIM(course_name))')
            ->orderByDesc('rounds')
            ->orderBy('spelling')
            ->toBase()
            ->get()
            ->map(fn (object $row) => new self($row->spelling, (int) $row->rounds, (int) $row->golfers, self::guess($row->spelling)));
    }

    private static function guess(string $spelling): ?RoundCourseData
    {
        $firstWord = addcslashes(strtok($spelling, ' '), '\\%_');

        return RoundCourseData::fromCourse(Course::where('name', 'like', "{$firstWord}%")->orderBy('name')->first());
    }
}
