<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A golf course on the shared list that admins maintain, with its Tees. Shared by every golfer. */
class Course extends Model
{
    use HasUuids;

    protected $fillable = ['name', 'area'];

    /**
     * @return HasMany<CourseTee, $this>
     */
    public function tees(): HasMany
    {
        return $this->hasMany(CourseTee::class)->orderBy('position');
    }

    /**
     * Courses with a word in their name or area starting with each word searched for.
     *
     * @param  Builder<self>  $query
     */
    public function scopeSearch(Builder $query, string $search): void
    {
        foreach (preg_split('/\s+/', trim($search), -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $like = addcslashes($word, '\\%_');
            $query->where(fn (Builder $query) => $query
                ->where('name', 'like', "{$like}%")
                ->orWhere('name', 'like', "% {$like}%")
                ->orWhere('area', 'like', "{$like}%")
                ->orWhere('area', 'like', "% {$like}%"));
        }
    }
}
