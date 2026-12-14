<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One Tee on a Course, with its holes and optional par. Shared by every golfer. */
class CourseTee extends Model
{
    use HasUuids;

    protected $fillable = ['position', 'name', 'holes', 'par'];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'holes' => 'integer',
            'par' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Course, $this>
     */
    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }
}
