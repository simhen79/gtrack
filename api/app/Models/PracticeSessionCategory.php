<?php

namespace App\Models;

use App\Enums\SgCategory;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/** An SG Category a Practice Session covers and its minutes: one part of the split. */
class PracticeSessionCategory extends Model
{
    use BelongsToGolfer, HasUuids;

    public $timestamps = false;

    protected $fillable = ['position', 'sg_category', 'minutes'];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'sg_category' => SgCategory::class,
            'minutes' => 'integer',
        ];
    }
}
