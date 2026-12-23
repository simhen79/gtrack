<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** What an LLM call was for. */
#[TypeScript]
enum LlmPurpose: string
{
    case PickGames = 'pick_games';
    case WriteVariations = 'write_variations';
    case DraftGame = 'draft_game';

}
