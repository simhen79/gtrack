<?php

namespace App\Models;

use App\Models\Scopes\GolferScope;
use Database\Factories\BaselineFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A standard Strokes Gained is measured against, on the one list admins maintain and every
 * golfer picks from. A retired Baseline can't be picked for a new Round; Rounds on it keep it.
 */
class Baseline extends Model
{
    /** @use HasFactory<BaselineFactory> */
    use HasFactory, HasUuids;

    protected $fillable = ['name'];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'retired_at' => 'datetime',
        ];
    }

    /** A new Baseline goes at the end of the list. */
    protected static function booted(): void
    {
        static::creating(function (self $baseline) {
            $baseline->position ??= (self::max('position') ?? -1) + 1;
        });
    }

    /**
     * Every golfer's Rounds on it, past the golfer scope.
     *
     * @return HasMany<Round, $this>
     */
    public function roundsAcrossGolfers(): HasMany
    {
        return $this->hasMany(Round::class)->withoutGlobalScope(GolferScope::class);
    }

    /**
     * The current golfer's Rounds on it.
     *
     * @return HasMany<Round, $this>
     */
    public function rounds(): HasMany
    {
        return $this->hasMany(Round::class);
    }

    /** @param  Builder<self>  $query */
    public function scopeInOrder(Builder $query): void
    {
        $query->orderBy('position')->orderBy('id');
    }

    /** @param  Builder<self>  $query */
    public function scopePickable(Builder $query): void
    {
        $query->whereNull('retired_at');
    }

    /**
     * The Baselines the current golfer has Rounds on, retired ones included, and their default,
     * in list order: the ones their trends can show.
     *
     * @return Collection<int, self>
     */
    public static function forTrends(): Collection
    {
        return self::whereHas('rounds')->orWhere('id', Setting::value('default_baseline_id'))->inOrder()->get();
    }

    public function isPickable(): bool
    {
        return $this->retired_at === null;
    }
}
