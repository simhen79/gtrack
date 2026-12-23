<?php

namespace App\Llm;

use App\Auth\CurrentGolfer;
use App\Enums\LlmPurpose;
use App\Enums\MissDirection;
use App\Models\GameVersion;
use App\Models\Generation;
use App\Models\PracticeGround;
use App\Models\Variation;
use App\Practice\Variations;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Attributes\MaxTokens;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasProviderOptions;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;
use Laravel\Ai\Responses\Data\FinishReason;
use Throwable;

/**
 * Writes three Variations of a Game's setup and scenario wording for one golfer, aimed at their
 * current miss. Its rules, scoring and difficulty stay as they are: a Variation keeps every
 * placeholder the Level fills in and has no number the rules don't. One that breaks this is
 * dropped. There's no retry.
 */
#[MaxTokens(4_000)]
#[Timeout(60)]
class VariationWriter implements Agent, HasProviderOptions, HasStructuredOutput
{
    use ModelSettings, Promptable;

    public const EFFORT = 'low';

    public function instructions(): string
    {
        return <<<'TEXT'
            You write Variations of a golf practice Game's wording, so the Game feels fresh while its score still compares.
            A Variation rewrites only the setup and scenario wording of the Game's rules, in the parts its Open fields name.
            Keep the Game itself the same: what is scored, how many balls, and the targets.
            Keep every {placeholder} in braces exactly as written: the Game's Level fills it in.
            Write no numbers that aren't in the rules, so a Variation never changes the difficulty.
            When the golfer has a miss, aim each Variation at it, such as a scenario that punishes that miss.
            Each Variation must differ from the existing ones. Write in plain British English, in the second person.
            TEXT;
    }

    public function schema(JsonSchema $schema): array
    {
        return ['variations' => $schema->array()->items($schema->string())->required()];
    }

    /**
     * Writes up to three new Variations of the version for the current golfer, as many as there's room for.
     *
     * @return int how many were written
     */
    public static function write(Generation $generation, GameVersion $version, ?MissDirection $miss, PracticeGround $ground): int
    {
        $room = Variations::room($version);
        if ($room === 0) {
            return 0;
        }
        $prompt = json_encode([
            'game' => $version->name,
            'rules' => $version->rules,
            'scoring' => $version->scoring,
            'open_fields' => $version->openFields()->orderBy('position')->pluck('name')->all(),
            'miss' => $miss?->value,
            'practice_ground_note' => $ground->note,
            'existing_variations' => Variations::live($version)->pluck('wording')->all(),
            'write' => Variations::WRITTEN,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        try {
            $response = (new self)->prompt($prompt);
        } catch (Throwable $exception) {
            Usage::record($generation, LlmPurpose::WriteVariations, null, $exception->getMessage());

            return 0;
        }
        $wordings = $response['variations'] ?? null;
        if ($response->steps->last()?->finishReason === FinishReason::ContentFilter || ! is_array($wordings)) {
            Usage::record($generation, LlmPurpose::WriteVariations, $response->usage, 'Refused');

            return 0;
        }
        Usage::record($generation, LlmPurpose::WriteVariations, $response->usage);

        $valid = collect($wordings)->filter(fn ($wording) => is_string($wording) && self::keepsTheGame($wording, $version->rules))->take($room);
        foreach ($valid as $wording) {
            $variation = new Variation(['wording' => trim($wording), 'miss_direction' => $miss?->value, 'is_plain' => false]);
            $variation->gameVersion()->associate($version);
            $variation->user_id = app(CurrentGolfer::class)->id();
            $variation->save();
        }

        return $valid->count();
    }

    /** Whether the wording keeps every placeholder of the rules, and has no number they don't. */
    public static function keepsTheGame(string $wording, string $rules): bool
    {
        preg_match_all('/\{[A-Za-z]\w*\}/', $rules, $placeholders);
        preg_match_all('/\d+(?:[.,]\d+)?/', preg_replace('/\{[A-Za-z]\w*\}/', '', $wording), $numbers);
        preg_match_all('/\d+(?:[.,]\d+)?/', preg_replace('/\{[A-Za-z]\w*\}/', '', $rules), $allowed);

        return trim($wording) !== ''
            && collect($placeholders[0])->every(fn (string $placeholder) => str_contains($wording, $placeholder))
            && array_diff($numbers[0], $allowed[0]) === [];
    }
}
