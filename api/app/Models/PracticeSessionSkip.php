<?php

namespace App\Models;

use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/** An SG Category a Practice Session would have covered, and why it couldn't. */
class PracticeSessionSkip extends Model
{
    use BelongsToGolfer, HasUuids;

    public $timestamps = false;

    protected $fillable = ['sg_category', 'reason'];

    protected function casts(): array
    {
        return ['sg_category' => SgCategory::class];
    }
}
