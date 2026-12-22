<?php

namespace App\Models;

use App\Enums\LlmPurpose;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/** One call to the LLM with its usage and cost, failed calls included, counted in the golfer's local month. */
class LlmCall extends Model
{
    use BelongsToGolfer, HasUuids;

    protected $fillable = [
        'generation_id', 'purpose', 'model', 'uncached_input_tokens', 'output_tokens', 'cache_read_tokens', 'cache_write_tokens', 'cost', 'month', 'error',
    ];

    protected function casts(): array
    {
        return [
            'purpose' => LlmPurpose::class,
            'cost' => 'decimal:6',
        ];
    }
}
