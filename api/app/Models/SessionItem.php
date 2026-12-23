<?php

namespace App\Models;

use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * One entry in a Practice Session's order: the warm-up, a Drill or a Game. A Game's Level,
 * targets, goal and wording are null until the session starts, and then never change.
 */
class SessionItem extends Model
{
    use BelongsToGolfer, HasUuids;

    protected $fillable = [
        'position', 'kind', 'sg_category', 'facility_id', 'minutes', 'balls', 'game_id',
        'game_version_id', 'drill_id', 'variation_id', 'picked_for_focus', 'started_at', 'level', 'up', 'down', 'goal', 'wording',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'kind' => SessionItemKind::class,
            'sg_category' => SgCategory::class,
            'minutes' => 'integer',
            'balls' => 'integer',
            'picked_for_focus' => 'boolean',
            'started_at' => 'datetime',
            'level' => 'integer',
            'up' => 'integer',
            'down' => 'integer',
            'goal' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<PracticeSession, $this>
     */
    public function practiceSession(): BelongsTo
    {
        return $this->belongsTo(PracticeSession::class);
    }

    /**
     * @return BelongsTo<Facility, $this>
     */
    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    /**
     * @return BelongsTo<GameVersion, $this>
     */
    public function gameVersion(): BelongsTo
    {
        return $this->belongsTo(GameVersion::class);
    }

    /**
     * @return BelongsTo<Drill, $this>
     */
    public function drill(): BelongsTo
    {
        return $this->belongsTo(Drill::class);
    }

    /**
     * @return BelongsTo<Variation, $this>
     */
    public function variation(): BelongsTo
    {
        return $this->belongsTo(Variation::class);
    }

    /**
     * The final score, once the Game is finished.
     *
     * @return HasOne<Score, $this>
     */
    public function score(): HasOne
    {
        return $this->hasOne(Score::class);
    }
}
