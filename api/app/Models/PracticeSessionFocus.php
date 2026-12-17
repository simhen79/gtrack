<?php

namespace App\Models;

use App\Enums\MissDirection;
use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** The Focus in one SG Category a Practice Session was built with. */
class PracticeSessionFocus extends Model
{
    use BelongsToGolfer, HasUuids;

    protected $table = 'practice_session_focuses';

    public $timestamps = false;

    protected $fillable = ['sg_category', 'distance_group_id', 'miss_direction'];

    protected function casts(): array
    {
        return [
            'sg_category' => SgCategory::class,
            'miss_direction' => MissDirection::class,
        ];
    }

    /**
     * @return BelongsTo<DistanceGroup, $this>
     */
    public function distanceGroup(): BelongsTo
    {
        return $this->belongsTo(DistanceGroup::class);
    }
}
