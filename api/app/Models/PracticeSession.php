<?php

namespace App\Models;

use App\Enums\PracticeSessionStatus;
use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Casts\AsEnumCollection;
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

    protected $fillable = ['practice_ground_id', 'weekly_plan_id', 'generation_id', 'ai_limit_reached', 'picked_sg_categories', 'date', 'minutes', 'ball_cap', 'status', 'started_at', 'snapshot_revision', 'session_note'];

    protected $attributes = ['snapshot_revision' => 0];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'minutes' => 'integer',
            'ball_cap' => 'integer',
            'picked_sg_categories' => AsEnumCollection::of(SgCategory::class),
            'ai_limit_reached' => 'boolean',
            'status' => PracticeSessionStatus::class,
            'snapshot_revision' => 'integer',
            'started_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<PracticeGround, $this>
     */
    public function practiceGround(): BelongsTo
    {
        return $this->belongsTo(PracticeGround::class);
    }

    /**
     * @return BelongsTo<WeeklyPlan, $this>
     */
    public function weeklyPlan(): BelongsTo
    {
        return $this->belongsTo(WeeklyPlan::class);
    }

    /**
     * @return BelongsTo<Generation, $this>
     */
    public function generation(): BelongsTo
    {
        return $this->belongsTo(Generation::class);
    }

    /**
     * Saves the Session Note, its own save apart from the phone's uploads, which stop once the
     * session has ended. The last save wins, and an empty one clears it.
     *
     * @throws ValidationException before the session has ended
     */
    public function writeNote(?string $note): void
    {
        if (! in_array($this->status, [PracticeSessionStatus::Completed, PracticeSessionStatus::Abandoned], true)) {
            throw ValidationException::withMessages(['session_note' => 'Write a Session Note once the Practice Session is over.']);
        }
        $note = trim($note ?? '');
        $this->update(['session_note' => $note === '' ? null : $note]);
    }

    /** A planned session whose date has passed unplayed. It isn't stored. */
    public function lapsed(): bool
    {
        return $this->status === PracticeSessionStatus::Planned && $this->weekly_plan_id !== null && $this->date->toDateString() < Setting::today();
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
