<?php

namespace App\Data;

use App\Enums\LlmPurpose;
use App\Models\LlmCall;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** One LLM call on the admin usage page, failed ones included. */
#[TypeScript]
class LlmCallData extends Data
{
    public function __construct(
        /** The golfer's email. */
        public string $golfer,
        public LlmPurpose $purpose,
        public string $model,
        public int $uncached_input_tokens,
        public int $output_tokens,
        public int $cache_read_tokens,
        public int $cache_write_tokens,
        /** Dollars, to six decimals. */
        public string $cost,
        /** The golfer's local month, such as "2026-12". */
        public string $month,
        public bool $failed,
    ) {}

    public static function fromCall(LlmCall $call, string $golfer): self
    {
        return new self(
            $golfer,
            $call->purpose,
            $call->model,
            $call->uncached_input_tokens,
            $call->output_tokens,
            $call->cache_read_tokens,
            $call->cache_write_tokens,
            $call->cost,
            $call->month,
            $call->error !== null,
        );
    }
}
