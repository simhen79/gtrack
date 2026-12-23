<?php

/*
| The LLM that picks Games and writes Variations, through laravel/ai. It's off while there's no
| Anthropic API key, and Generations then use the rules-based pick.
*/

return [
    'model' => env('LLM_MODEL', 'claude-opus-5-5'),

    // Dollars per million tokens, to work out each call's cost when it's made.
    'prices' => [
        'claude-opus-5-5' => ['input' => 4.00, 'output' => 20.00, 'cache_read' => 0.20, 'cache_write' => 5.00],
    ],
];
