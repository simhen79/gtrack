<?php

namespace App\Models;

use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A golfer's planned Practice Sessions for 7 days from the day it was made. A golfer's Weekly Plans can't overlap. */
class WeeklyPlan extends Model
{
    use BelongsToGolfer, HasUuids;

    public const DAYS = 7;

    protected $fillable = ['starts_on', 'ends_on', 'targets'];

    protected function casts(): array
    {
        return ['starts_on' => 'date', 'ends_on' => 'date', 'targets' => 'array'];
    }

    /** The golfer's plan covering today, if any. */
    public static function current(): ?self
    {
        return self::where('starts_on', '<=', Setting::today())->where('ends_on', '>=', Setting::today())->latest('starts_on')->first();
    }

    /**
     * Plans covering any day from `$from` to `$to`.
     *
     * @param  Builder<self>  $query
     */
    public function scopeOverlapping(Builder $query, string $from, string $to): void
    {
        $query->where('starts_on', '<=', $to)->where('ends_on', '>=', $from);
    }

    /**
     * @return HasMany<PracticeSession, $this>
     */
    public function sessions(): HasMany
    {
        return $this->hasMany(PracticeSession::class)->orderBy('date');
    }
}
