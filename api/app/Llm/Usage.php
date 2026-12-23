<?php

namespace App\Llm;

use App\Enums\LlmPurpose;
use App\Models\Generation;
use App\Models\LlmCall;
use App\Models\Setting;
use Laravel\Ai\Responses\Data\TextUsage;
use Laravel\Ai\Responses\Data\Usage as TokenUsage;

/**
 * The current golfer's LLM spending: each call recorded with its cost, failed calls included,
 * and their monthly cap, counted by their local calendar month.
 */
class Usage
{
    /** The LLM is off while there's no Anthropic API key; Generations then use the rules-based pick. */
    public static function enabled(): bool
    {
        return filled(config('ai.providers.anthropic.key'));
    }

    /** The golfer's local calendar month, such as 2026-12. */
    public static function month(): string
    {
        return now(Setting::value('timezone') ?? config('app.timezone'))->format('Y-m');
    }

    /** Whether this month's recorded cost has reached the golfer's cap. Checked as each Generation starts. */
    public static function capReached(): bool
    {
        $cap = Setting::value('llm_monthly_cap') ?? 5;

        return (float) LlmCall::where('month', self::month())->sum('cost') >= (float) $cap;
    }

    /** Records one call: what came back, or the usage of nothing at all when the call failed before any. */
    public static function record(?Generation $generation, LlmPurpose $purpose, ?TokenUsage $usage, ?string $error = null): void
    {
        $model = config('llm.model');
        $cacheRead = $usage instanceof TextUsage ? ($usage->cacheReadInputTokens ?? 0) : 0;
        $cacheWrite = $usage instanceof TextUsage ? ($usage->cacheWriteInputTokens ?? 0) : 0;
        $uncached = max(0, ($usage->inputTokens ?? 0) - $cacheRead - $cacheWrite);
        $output = $usage->outputTokens ?? 0;
        $prices = config("llm.prices.{$model}") ?? config('llm.prices.claude-opus-5-5');

        LlmCall::create([
            'generation_id' => $generation?->id,
            'purpose' => $purpose,
            'model' => $model,
            'uncached_input_tokens' => $uncached,
            'output_tokens' => $output,
            'cache_read_tokens' => $cacheRead,
            'cache_write_tokens' => $cacheWrite,
            'cost' => ($uncached * $prices['input'] + $output * $prices['output'] + $cacheRead * $prices['cache_read'] + $cacheWrite * $prices['cache_write']) / 1_000_000,
            'month' => self::month(),
            'error' => $error === null ? null : mb_substr($error, 0, 255),
        ]);
    }
}
