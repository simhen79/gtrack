<?php

namespace App\Models;

use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A finished Game's final score, one per Session Item. An unfinished Game has none. */
class Score extends Model
{
    use BelongsToGolfer, HasUuids;

    protected $fillable = ['score', 'setbacks', 'played_at'];

    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'setbacks' => 'integer',
            'played_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<SessionItem, $this>
     */
    public function sessionItem(): BelongsTo
    {
        return $this->belongsTo(SessionItem::class);
    }
}
