<?php

namespace App\Llm;

use Laravel\Ai\Enums\Lab;

/**
 * Claude through Anthropic only, with the model from the server setting and no fallback to
 * another provider or model. The HTTP client laravel/ai uses doesn't retry.
 */
trait ModelSettings
{
    public function provider(): string
    {
        return 'anthropic';
    }

    public function model(): string
    {
        return config('llm.model');
    }

    /** @return array<string, mixed> */
    public function providerOptions(Lab|string $provider): array
    {
        return ['output_config' => ['effort' => static::EFFORT]];
    }
}
