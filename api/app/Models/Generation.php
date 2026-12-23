<?php

namespace App\Models;

use App\Enums\GenerationStatus;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * One run of generating a Practice Session, keyed by the phone's request id, or an admin's LLM
 * Draft, keyed by the browser's. A queued job picks the Games and has the Variations written, or
 * writes the Draft; the client polls it until it's done. One that hasn't finished within the
 * stale cutoff has failed.
 */
class Generation extends Model
{
    use BelongsToGolfer, HasUuids;

    /** A Generation still unfinished after this long has failed. */
    public const STALE_MINUTES = 5;

    protected $fillable = ['request_id', 'status', 'input', 'game_version_id', 'error', 'finished_at'];

    protected function casts(): array
    {
        return [
            'status' => GenerationStatus::class,
            'input' => 'array',
            'finished_at' => 'datetime',
        ];
    }

    /** Fails it when it's been unfinished past the stale cutoff, as a job that died would leave it. */
    public function failIfStale(): self
    {
        if (in_array($this->status, [GenerationStatus::Pending, GenerationStatus::Running], true)
            && $this->created_at->lt(now()->subMinutes(self::STALE_MINUTES))) {
            $this->fail('This took too long. Try again.');
        }

        return $this;
    }

    public function fail(string $error): void
    {
        $this->update(['status' => GenerationStatus::Failed, 'error' => $error, 'finished_at' => now()]);
    }

    /**
     * @return HasOne<PracticeSession, $this>
     */
    public function practiceSession(): HasOne
    {
        return $this->hasOne(PracticeSession::class);
    }

    /**
     * The Draft an LLM drafting Generation wrote.
     *
     * @return BelongsTo<GameVersion, $this>
     */
    public function draft(): BelongsTo
    {
        return $this->belongsTo(GameVersion::class, 'game_version_id');
    }

    /**
     * @return HasMany<LlmCall, $this>
     */
    public function llmCalls(): HasMany
    {
        return $this->hasMany(LlmCall::class);
    }
}
