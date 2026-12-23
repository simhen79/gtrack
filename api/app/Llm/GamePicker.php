<?php

namespace App\Llm;

use App\Data\SessionFocusData;
use App\Enums\LlmPurpose;
use App\Models\Generation;
use App\Practice\Candidate;
use App\Practice\Focus;
use App\Practice\Levels;
use App\Practice\Ranking;
use App\Practice\Rotation;
use App\Practice\Split;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Collection;
use Laravel\Ai\Attributes\MaxTokens;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasProviderOptions;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;
use Laravel\Ai\Responses\Data\FinishReason;
use Throwable;

/**
 * Picks a Practice Session's Games from the eligible set code produced. It sees SG Category
 * rankings, Levels, last-played dates and Focus labels, never raw stats, and can't change
 * difficulty: code still fits the picks to each block's time. Output naming a Game outside the
 * set, or cut off or not in the shape asked for, gets one retry; a timeout, API error or refusal
 * gets none. Either way the rules-based pick runs instead, silently.
 */
#[MaxTokens(16_000)]
#[Timeout(60)]
class GamePicker implements Agent, HasProviderOptions, HasStructuredOutput
{
    use ModelSettings, Promptable;

    public const EFFORT = 'medium';

    public function instructions(): string
    {
        return <<<'TEXT'
            You pick the Games for a golfer's Practice Session at the range.
            You get the SG Categories the session covers, weakest first, with each one's minutes for Games, and the eligible Games in each.
            For each Game you get its minutes, the golfer's Level in it (1 easiest to 5 hardest), when they last played it, whether it was in their previous session, and the distance groups it works on.
            Each SG Category may have a Focus: the distance group or miss the golfer should work on.
            Return the ids of the Games you'd pick, best first, from only the eligible Games given. Name enough to fill each SG Category's minutes, and keep practice varied.
            TEXT;
    }

    public function schema(JsonSchema $schema): array
    {
        return ['game_ids' => $schema->array()->items($schema->string())->required()];
    }

    /**
     * The LLM's pick of Game ids, best first, or null for the rules-based pick.
     *
     * @param  Collection<int, Candidate>  $eligible
     * @return list<string>|null
     */
    public static function pick(Generation $generation, Split $split, Collection $eligible, Focus $focus, Rotation $rotation): ?array
    {
        $categories = collect($split->categories)->pluck('category');
        $games = $eligible->filter(fn (Candidate $candidate) => $candidate->isGame() && $categories->contains($candidate->category));
        $prompt = json_encode(self::input($split, $games, $focus, $rotation), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        $ids = $games->map(fn (Candidate $candidate) => $candidate->id())->all();

        foreach ([1, 2] as $attempt) {
            try {
                $response = (new self)->prompt($prompt);
            } catch (Throwable $exception) {
                // A timeout or API error: no retry.
                Usage::record($generation, LlmPurpose::PickGames, null, $exception->getMessage());

                return null;
            }

            $finish = $response->steps->last()?->finishReason;
            if ($finish === FinishReason::ContentFilter || ($response->structured === [] && $finish !== FinishReason::Length)) {
                // A refusal, or an answer in prose rather than the shape asked for: no retry.
                Usage::record($generation, LlmPurpose::PickGames, $response->usage, 'Refused');

                return null;
            }
            $picked = $response['game_ids'] ?? null;
            if (is_array($picked) && $picked !== [] && array_diff($picked, $ids) === []) {
                Usage::record($generation, LlmPurpose::PickGames, $response->usage);

                return array_values(array_unique($picked));
            }
            // Output that fails the checks: cut off, not in the shape asked for, a Game outside the eligible set, or none at all. One retry.
            Usage::record($generation, LlmPurpose::PickGames, $response->usage, match (true) {
                ! is_array($picked) => 'Not in the shape asked for',
                $picked === [] => 'Picked no Games',
                default => 'Picked Games outside the eligible set',
            });
        }

        return null;
    }

    /**
     * @param  Collection<int, Candidate>  $games
     * @return array<string, mixed>
     */
    private static function input(Split $split, Collection $games, Focus $focus, Rotation $rotation): array
    {
        $levels = new Levels;

        return [
            'sg_categories_weakest_first' => array_map(fn ($category) => $category->label(), Ranking::current() ?? []),
            'session' => array_map(fn (array $block) => [
                'sg_category' => $block['category']->label(),
                'minutes' => $block['minutes'],
                'focus' => $focus->label($block['category']),
                'eligible_games' => $games->where('category', $block['category'])->values()->map(fn (Candidate $game) => [
                    'id' => $game->id(),
                    'name' => $game->name(),
                    'minutes' => $game->minutes,
                    'level' => $levels->for($game->version),
                    'last_played' => $rotation->lastPlayed($game->id()),
                    'in_previous_session' => $rotation->avoids($game->id()),
                    'distance_groups' => $game->version->distanceGroups->map(SessionFocusData::distance(...))->all(),
                ])->all(),
            ], $split->categories),
        ];
    }
}
