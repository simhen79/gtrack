<?php

namespace App\Llm;

use App\Catalogue\ContentFile;
use App\Catalogue\Publisher;
use App\Enums\GameOrigin;
use App\Enums\GameStatus;
use App\Enums\LlmPurpose;
use App\Enums\ScoreBetter;
use App\Enums\ScoreEntry;
use App\Enums\SgCategory;
use App\Models\DistanceGroup;
use App\Models\Facility;
use App\Models\GameVersion;
use App\Models\Generation;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Ai\Attributes\MaxTokens;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasProviderOptions;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;
use Laravel\Ai\Responses\Data\FinishReason;
use Throwable;

/**
 * Drafts a new original Game for an admin, from an SG Category, Facilities, an optional distance
 * group and an optional idea, seeing the Games already in that category. The Draft is saved only
 * when it passes the publish check and keeps to what was asked; output that fails gets one retry,
 * told what failed. A timeout, API error or refusal gets none.
 */
#[MaxTokens(16_000)]
#[Timeout(60)]
class GameDrafter implements Agent, HasProviderOptions, HasStructuredOutput
{
    use ModelSettings, Promptable;

    public const EFFORT = 'medium';

    public function instructions(): string
    {
        $entries = implode(', ', array_column(ScoreEntry::cases(), 'value'));

        return <<<TEXT
            You write new, original golf practice Games for an app's Catalogue. Golfers play them at a practice facility and score each attempt.
            A Game has one SG Category, the Facilities and features it needs, distance groups (Approach and Putting only), and either a number of balls or estimated minutes.
            Its rules are the setup and what the golfer does. Put each number that sets the difficulty in the rules as a {placeholder}, such as "Land within {zone} m of the flag", and give it a value at each Level.
            Scoring says what is counted. Score better is higher or lower. Score entry is one of: {$entries}.
            counter is total hits; pad is the sum of values tapped, so give its padValues; timer needs estimated minutes and counts holes cleared before time runs out; streak is the best run and needs balls; attempts is balls used to get one hit with each club, lower is better; stages is stages cleared and needs estimated minutes.
            Give exactly five Levels, 1 easiest to 5 hardest, Level 3 written for a 5.4 Handicap Index. Each Level gives every placeholder a value, an up target (a score reached about half the time at a comfortable Level) and a down target (a score fallen to about one attempt in five). With higher is better the up target is above the down target; with lower is better it's below.
            Open fields name the parts of the rules a Variation may reword, such as "target order" or "scenario wording"; give none when there's nothing to vary.
            Use only the Facilities, features and distance groups you're given, and include the distance group asked for.
            Make it different from the existing Games in the category. Give it a neutral name of your own, and write in plain British English, in the second person. Note the concept it builds on as its source.
            TEXT;
    }

    public function schema(JsonSchema $schema): array
    {
        $whole = fn () => $schema->integer()->nullable()->required();

        return ['game' => $schema->object([
            'name' => $schema->string()->required(),
            'facilities' => $schema->array()->items($schema->string())->required(),
            'features' => $schema->array()->items($schema->string())->required(),
            'distanceGroups' => $schema->array()->items($schema->string())->required(),
            'balls' => $whole(),
            'estimatedMinutes' => $whole(),
            'rules' => $schema->string()->required(),
            'scoring' => $schema->string()->required(),
            'score' => $schema->object([
                'better' => $schema->string()->enum(array_column(ScoreBetter::cases(), 'value'))->required(),
                'entry' => $schema->string()->enum(array_column(ScoreEntry::cases(), 'value'))->required(),
                'padValues' => $schema->array()->items($schema->integer())->required(),
            ])->withoutAdditionalProperties()->required(),
            'open' => $schema->array()->items($schema->string())->required(),
            'levels' => $schema->array()->items($schema->object([
                'level' => $schema->integer()->required(),
                'settings' => $schema->array()->items($schema->object([
                    'key' => $schema->string()->required(),
                    'value' => $schema->string()->required(),
                ])->withoutAdditionalProperties())->required(),
                'up' => $schema->integer()->required(),
                'down' => $schema->integer()->required(),
            ])->withoutAdditionalProperties())->required(),
            'source' => $schema->object([
                'concept' => $schema->string()->required(),
            ])->withoutAdditionalProperties()->required(),
        ])->withoutAdditionalProperties()->required()];
    }

    /** Why the LLM can't draft for the current admin, or null when it can. */
    public static function unavailable(): ?string
    {
        return match (true) {
            ! Usage::enabled() => 'The LLM is switched off, so it can’t write a Draft. Write the Game by hand instead.',
            Usage::capReached() => 'This month’s AI drafting is used up. Write the Game by hand instead.',
            default => null,
        };
    }

    /**
     * Drafts the Game a Generation asked for.
     *
     * @param  array{sg_category: string, facility_ids: list<string>, distance_group_id: ?string, idea: ?string}  $input
     * @return GameVersion|string the Draft, or why there's none, for the admin
     */
    public static function draft(Generation $generation, array $input): GameVersion|string
    {
        $category = SgCategory::from($input['sg_category']);
        $facilities = Facility::with('features')->whereIn('id', $input['facility_ids'])->orderBy('position')->get();
        $group = DistanceGroup::find($input['distance_group_id'] ?? null);
        $groupName = $group === null ? null : ContentFile::groupName($group);
        $prompt = json_encode([
            'sg_category' => $category->label(),
            'facilities' => $facilities->map(fn (Facility $facility) => [
                'key' => $facility->key,
                'features' => $facility->features->pluck('key')->all(),
            ])->all(),
            'distance_groups' => $category->hasDistanceGroups()
                ? DistanceGroup::where('sg_category', $category)->orderBy('position')->get()->map(ContentFile::groupName(...))->all()
                : [],
            'distance_group_asked_for' => $groupName,
            'idea' => $input['idea'] ?? null,
            'existing_games' => self::existing($category),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $problem = null;
        foreach ([1, 2] as $attempt) {
            $retry = $problem === null ? '' : "\n\nYour previous Game failed this check, so write it again: {$problem}";
            try {
                $response = (new self)->prompt($prompt.$retry);
            } catch (Throwable $exception) {
                Usage::record($generation, LlmPurpose::DraftGame, null, $exception->getMessage());

                return 'The LLM couldn’t be reached, or took too long. Try again.';
            }

            $finish = $response->steps->last()?->finishReason;
            if ($finish === FinishReason::ContentFilter || ($response->structured === [] && $finish !== FinishReason::Length)) {
                Usage::record($generation, LlmPurpose::DraftGame, $response->usage, 'Refused');

                return 'The LLM declined to write this Draft. Try another idea.';
            }

            $problem = self::problem($response['game'] ?? null, $category, $facilities->pluck('key')->all(), $groupName, $finish);
            if ($problem === null) {
                try {
                    $draft = app(Publisher::class)->draftChecked(GameOrigin::Llm, self::content($response['game'], $category));
                    Usage::record($generation, LlmPurpose::DraftGame, $response->usage);

                    return $draft;
                } catch (ValidationException $exception) {
                    $problem = collect($exception->errors())->flatten()->first();
                }
            }
            Usage::record($generation, LlmPurpose::DraftGame, $response->usage, $problem);
        }

        return "The LLM’s Draft failed the checks twice. The last problem: {$problem}";
    }

    /**
     * What's wrong with the answer before the publish check, or null when nothing is.
     *
     * @param  list<string>  $facilityKeys  the Facilities asked for
     */
    private static function problem(mixed $game, SgCategory $category, array $facilityKeys, ?string $groupName, ?FinishReason $finish): ?string
    {
        if ($finish === FinishReason::Length) {
            return 'The answer was cut off.';
        }
        if (! is_array($game) || ! is_array($game['levels'] ?? null) || ! is_array($game['facilities'] ?? null)) {
            return 'The answer wasn’t a Game in the shape asked for.';
        }
        // The publish check allows a Game with no Levels, but an LLM Draft comes with all five.
        if ($game['levels'] === []) {
            return 'Give exactly five Levels.';
        }
        $others = array_diff($game['facilities'], $facilityKeys);
        if ($others !== []) {
            return 'It uses Facilities that weren’t asked for: '.implode(', ', $others).'.';
        }
        if ($groupName !== null && ! in_array($groupName, (array) ($game['distanceGroups'] ?? []), true)) {
            return "It doesn’t include the distance group asked for, {$groupName}.";
        }
        try {
            self::content($game, $category);
        } catch (ValidationException $exception) {
            return collect($exception->errors())->flatten()->first();
        } catch (Throwable) {
            return 'The answer wasn’t a Game in the shape asked for.';
        }

        return null;
    }

    /**
     * The answer in the Game editor's shape, in the SG Category asked for.
     *
     * @param  array<string, mixed>  $game
     * @return array<string, mixed>
     *
     * @throws ValidationException when the editor would refuse it
     */
    private static function content(array $game, SgCategory $category): array
    {
        return ContentFile::gameFields([
            ...$game,
            'id' => (string) Str::ulid(),
            'version' => 1,
            'category' => $category->value,
            'levels' => collect($game['levels'])->map(fn (array $level) => [
                ...$level,
                'settings' => collect($level['settings'] ?? [])->mapWithKeys(fn (array $setting) => [$setting['key'] => $setting['value']])->all(),
            ])->all(),
        ]);
    }

    /**
     * The Games already in the category, Drafts included, so the new one differs.
     *
     * @return list<array<string, mixed>>
     */
    private static function existing(SgCategory $category): array
    {
        return GameVersion::with('distanceGroups')
            ->where('sg_category', $category)
            ->whereIn('status', [GameStatus::Published, GameStatus::Draft])
            ->orderBy('name')
            ->get()
            ->map(fn (GameVersion $version) => [
                'name' => $version->name,
                'rules' => $version->rules,
                'scoring' => $version->scoring,
                'score_entry' => $version->score_entry->value,
                'distance_groups' => $version->distanceGroups->map(ContentFile::groupName(...))->all(),
            ])
            ->all();
    }
}
