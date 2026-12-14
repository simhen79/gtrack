<?php

namespace App\Data;

use App\Models\Round;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A row on the golfer's list of Rounds, with what its detail shows. Needs its Course and Tee loaded. */
#[TypeScript]
class RoundSummaryData extends Data
{
    public function __construct(
        public string $id,
        public string $played_on,
        /** The Course's name, or the course as typed on a Round from before the list. */
        public string $course_name,
        public ?RoundCourseData $course,
        public ?RoundTeeData $tee,
        /** The Tee's name, or the tees as typed on a Round from before the list. */
        public ?string $tees,
        public int $holes,
        public int $score,
        public string $baseline,
        public string $sg_total,
        public string $sg_off_the_tee,
        public string $sg_approach,
        public string $sg_short_game,
        public string $sg_putting,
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
            RoundCourseData::fromCourse($round->course),
            RoundTeeData::fromTee($round->tee),
            $round->tee->name ?? $round->tees,
            $round->holes,
            $round->score,
            $round->baseline->name,
            $round->sgTotal(),
            $round->sg_off_the_tee,
            $round->sg_approach,
            $round->sg_short_game,
            $round->sg_putting,
            RoundStatsData::fromStats($round->stats),
            $round->sgBands->pluck('value', 'sg_band_id')->all(),
        );
    }
}
