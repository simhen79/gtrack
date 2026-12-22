<?php

namespace App\Models;

use App\Enums\PracticeSessionStatus;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

/** One visit's plan of Session Items. Without a Weekly Plan it's an Unplanned Session. */
class PracticeSession extends Model
{
    use BelongsToGolfer, HasUuids;

    /** The relations PracticeSessionData reads. */
    public const WITH = [
        'practiceGround', 'facilities', 'categories', 'skips', 'focuses.distanceGroup',
        'items.facility', 'items.score', 'items.variation', 'items.gameVersion.levels.settings', 'items.gameVersion.padValues', 'items.gameVersion.distanceGroups', 'items.drill.distanceGroups',
    ];

    protected $fillable = ['practice_ground_id', 'date', 'minutes', 'ball_cap', 'status', 'started_at', 'snapshot_revision', 'session_note'];

    protected $attributes = ['snapshot_revision' => 0];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'minutes' => 'integer',
            'ball_cap' => 'integer',
            'ai_limit_reached' => 'boolean',
            'status' => PracticeSessionStatus::class,
            'snapshot_revision' => 'integer',
            'started_at' => 'datetime',
        ];
    }

    /** Completed, or ended early: the phone is done with it. */
    public function isOver(): bool
    {
        return in_array($this->status, [PracticeSessionStatus::Completed, PracticeSessionStatus::Abandoned], true);
    }

    /**
     * Saves the Session Note, or clears it when null. Only once the session is over: until then
     * the phone is still playing it. Phone and web follow the same rule, and the last save wins.
     *
     * @throws ValidationException
     */
    public function saveSessionNote(?string $note): void
    {
        $this->isOver() || throw ValidationException::withMessages(['session_note' => 'A Session Note opens once the Practice Session ends.']);
        $this->update(['session_note' => $note]);
    }

    /**
     * @return BelongsTo<PracticeGround, $this>
     */
    public function practiceGround(): BelongsTo
    {
        return $this->belongsTo(PracticeGround::class);
    }

    /**
     * The Facilities on hand that day.
     *
     * @return BelongsToMany<Facility, $this>
     */
    public function facilities(): BelongsToMany
    {
        return $this->belongsToMany(Facility::class, 'practice_session_facility')->orderBy('position');
    }

    /**
     * @return HasMany<PracticeSessionCategory, $this>
     */
    public function categories(): HasMany
    {
        return $this->hasMany(PracticeSessionCategory::class)->orderBy('position');
    }

    /**
     * @return HasMany<PracticeSessionSkip, $this>
     */
    public function skips(): HasMany
    {
        return $this->hasMany(PracticeSessionSkip::class);
    }

    /**
     * The Focus it was built with, in the SG Categories that had one.
     *
     * @return HasMany<PracticeSessionFocus, $this>
     */
    public function focuses(): HasMany
    {
        return $this->hasMany(PracticeSessionFocus::class);
    }

    /**
     * @return HasMany<SessionItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(SessionItem::class)->orderBy('position');
    }
}
