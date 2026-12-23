<?php

namespace App\Data;

use App\Models\Round;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * What the Round entry form opens with: a saved Round when editing, or the
 * details carried over from the last Round when entering a new one.
 */
#[TypeScript]
class RoundFormData extends Data
{
    public function __construct(
        public ?string $id,
        public string $played_on,
        /** What the Course field opens with: the Course's name, or on a Round from before the list, the course as typed. */
        public string $course_name,
        public ?CourseData $course,
        public ?string $course_tee_id,
        public ?int $holes,
        public ?int $par,
        public ?int $score,
        public ?string $handicap_index,
        public ?int $course_handicap,
        public ?string $baseline_id,
        public ?string $sg_off_the_tee,
        public ?string $sg_approach,
        public ?string $sg_short_game,
        public ?string $sg_putting,
        public RoundStatsData $stats,
        /** @var array<string, string> Strokes Gained by SG band id, only the bands entered */
        public array $bands,
    ) {}

    public static function fromRound(Round $round): self
    {
        return new self(
            $round->id,
            $round->played_on->toDateString(),
            $round->courseName(),
            $round->course ? CourseData::fromCourse($round->course) : null,
            $round->course_tee_id,
            $round->holes,
            $round->par,
            $round->score,
            $round->handicap_index,
            $round->course_handicap,
            $round->baseline_id,
            $round->sg_off_the_tee,
            $round->sg_approach,
            $round->sg_short_game,
            $round->sg_putting,
            RoundStatsData::fromStats($round->stats),
            $round->sgBands->pluck('value', 'sg_band_id')->all(),
        );
    }

    /**
     * Course, Tee, holes, par and handicaps carry over; the day's numbers don't. The Course and
     * Tee carry over only from a Round on a Course, not one from before the list. The Baseline is
     * the one pre-selected, not the last Round's.
     */
    public static function carriedOver(string $today, ?Round $last, ?string $baselineId): self
    {
        $course = $last?->course;

        return new self(
            null,
            $today,
            $course->name ?? '',
            $course ? CourseData::fromCourse($course) : null,
            $course ? $last->course_tee_id : null,
            $last->holes ?? 18,
            $last?->par,
            null,
            $last?->handicap_index,
            $last?->course_handicap,
            $baselineId,
            null, null, null, null,
            new RoundStatsData,
            [],
        );
    }
}
