<?php

namespace App\Data;

use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A golfer's row on the admin LLM usage page: their monthly cap and this local month's spending. */
#[TypeScript]
class LlmUsageGolferData extends Data
{
    public function __construct(
        public string $id,
        public string $email,
        /** Dollars, such as "5.00". */
        public string $cap,
        /** This local month's cost in dollars, to six decimals. */
        public string $month_cost,
        public int $month_calls,
        public int $month_uncached_input_tokens,
        public int $month_output_tokens,
        public int $month_cache_read_tokens,
        public int $month_cache_write_tokens,
    ) {}
}
