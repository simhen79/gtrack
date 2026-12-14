<?php

namespace App\Models;

use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use App\Models\Scopes\GolferScope;
use Database\Factories\RoundFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Round extends Model
{
    /** @use HasFactory<RoundFactory> */
    use BelongsToGolfer, HasFactory, HasUuids;

    /** The four SG Category values, in entry order. */
    public const SG_FIELDS = ['sg_off_the_tee', 'sg_approach', 'sg_short_game', 'sg_putting'];

    protected $fillable = [
        'baseline_id', 'played_on', 'course_id', 'course_tee_id', 'holes', 'par', 'score',
        'handicap_index', 'course_handicap', ...self::SG_FIELDS,
    ];

    protected function casts(): array
    {
        return [
            'played_on' => 'date',
            'holes' => 'integer',
            'par' => 'integer',
            'score' => 'integer',
            'course_handicap' => 'integer',
            'handicap_index' => 'decimal:1',
            'sg_off_the_tee' => 'decimal:2',
            'sg_approach' => 'decimal:2',
            'sg_short_game' => 'decimal:2',
            'sg_putting' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Baseline, $this>
     */
    public function baseline(): BelongsTo
    {
        return $this->belongsTo(Baseline::class);
    }

    /**
     * @return BelongsTo<Course, $this>
     */
    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    /**
     * @return BelongsTo<CourseTee, $this>
     */
    public function tee(): BelongsTo
    {
        return $this->belongsTo(CourseTee::class, 'course_tee_id');
    }

    /**
     * Every golfer's Rounds, past the golfer scope: only for an admin's upkeep of the shared
     * Courses, which counts and maps Rounds across golfers. Never for showing a golfer's data.
     *
     * @return Builder<self>
     */
    public static function acrossGolfers(): Builder
    {
        return static::withoutGlobalScope(GolferScope::class);
    }

    /** The Course's name, or for a Round from before the list, the course as it was typed. */
    public function courseName(): string
    {
        return $this->course->name ?? $this->course_name;
    }

    /**
     * @return HasOne<RoundStats, $this>
     */
    public function stats(): HasOne
    {
        return $this->hasOne(RoundStats::class);
    }

    /**
     * @return HasMany<RoundSgBand, $this>
     */
    public function sgBands(): HasMany
    {
        return $this->hasMany(RoundSgBand::class);
    }

    /**
     * Replaces the Round's advanced stats and band values. A stat or band left
     * empty isn't stored, and a Round with no stats keeps no stats row.
     *
     * @param  array<string, int|null>  $stats
     * @param  array<string, string|null>  $bands  values by SG band id
     */
    public function saveAdvancedStats(array $stats, array $bands): void
    {
        if (array_filter($stats, fn ($value) => $value !== null) === []) {
            $this->stats()->delete();
        } else {
            $this->stats()->updateOrCreate([], array_replace(array_fill_keys(RoundStats::FIELDS, null), $stats));
        }

        $this->sgBands()->delete();
        foreach (array_filter($bands, fn ($value) => $value !== null) as $bandId => $value) {
            $this->sgBands()->create(['sg_band_id' => $bandId, 'value' => $value]);
        }
    }

    /** An SG Category's value in hundredths per 18 holes. */
    public function sgPer18(SgCategory $category): int
    {
        return $this->per18($this->{"sg_{$category->value}"});
    }

    /** A Strokes Gained value from this Round in hundredths, doubled for a 9-hole Round so every Round counts per 18. */
    public function per18(string $value): int
    {
        return (int) round($value * 100) * intdiv(18, $this->holes);
    }

    /** Summed in hundredths so float rounding never shows. */
    public function sgTotal(): string
    {
        $hundredths = array_sum(array_map(fn (string $field) => (int) round($this->{$field} * 100), self::SG_FIELDS));

        return number_format($hundredths / 100, 2, '.', '');
    }
}
