<?php

use App\Auth\CurrentGolfer;
use App\Enums\Club;
use App\Enums\SgCategory;
use App\Models\Baseline;
use App\Models\Course;
use App\Models\DistanceGroup;
use App\Models\Drill;
use App\Models\Facility;
use App\Models\Feature;
use App\Models\GameVersion;
use App\Models\LlmCall;
use App\Models\PracticeGround;
use App\Models\Round;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\SignInCode;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/**
 * A signed-up golfer to act as: past first sign-in, so they have settings and a Bag.
 */
function golfer(): User
{
    return withBag(withSettings(newGolfer()));
}

function admin(): User
{
    return withBag(withSettings(User::factory()->create()->assignRole('admin', 'golfer')));
}

/**
 * A golfer at their first sign-in, who hasn't given a fallback Handicap Index yet.
 */
function newGolfer(): User
{
    return User::factory()->create()->assignRole('golfer');
}

/**
 * Written straight to the table so it leaves whatever CurrentGolfer a test has set alone.
 */
function withSettings(User $user, string $fallbackHandicapIndex = '18.0'): User
{
    DB::table('settings')->insert([
        'id' => (string) Str::uuid7(),
        'user_id' => $user->id,
        'fallback_handicap_index' => $fallbackHandicapIndex,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    return $user;
}

/**
 * Written straight to the table, like withSettings(), with the typical 13 unless told otherwise.
 *
 * @param  list<Club>|null  $clubs
 */
function withBag(User $user, ?array $clubs = null): User
{
    DB::table('bag_clubs')->insert(array_map(fn (Club $club) => [
        'id' => (string) Str::uuid7(),
        'user_id' => $user->id,
        'club' => $club->value,
        'created_at' => now(),
        'updated_at' => now(),
    ], $clubs ?? Club::typical()));

    return $user;
}

/**
 * Signs in through the real email-code flow, as a browser would, and returns the
 * session cookie that browser now holds. Fakes notifications.
 */
function signInWithCode(User $user): string
{
    forgetBrowserState();
    Notification::fake();
    test()->post('/login/code', ['email' => $user->email]);

    $code = null;
    Notification::assertSentTo($user, SignInCode::class, function ($notification) use (&$code) {
        $code = $notification->oneTimePassword->password;

        return true;
    });

    $response = test()->post('/login', ['email' => $user->email, 'code' => $code])->assertRedirect('/');

    return $response->getCookie(config('session.cookie'), decrypt: false)->getValue();
}

/**
 * The next request comes from the browser holding this session cookie, with
 * nothing remembered in memory from earlier requests in the test.
 */
function fromBrowser(string $sessionCookie): TestCase
{
    forgetBrowserState();

    return test()->withUnencryptedCookie(config('session.cookie'), $sessionCookie);
}

/**
 * Signs in through the phone's email-code flow and returns the bearer token.
 * Needs notifications faked.
 */
function phoneToken(User $user): string
{
    test()->postJson('/api/login/code', ['email' => $user->email])->assertNoContent();

    $code = null;
    Notification::assertSentTo($user, SignInCode::class, function ($notification) use (&$code) {
        $code = $notification->oneTimePassword->password;

        return true;
    });

    return test()->postJson('/api/login', ['email' => $user->email, 'code' => $code, 'device_name' => 'iPhone'])
        ->assertOk()
        ->json('token');
}

/** The next request comes from a phone holding this token, and nothing else. */
function fromPhone(string $token): TestCase
{
    forgetBrowserState();

    return test()->withToken($token);
}

/**
 * Every golfer-data endpoint gets one of these: a second golfer must neither see
 * nor change a record that belongs to the first.
 *
 *     assertGolferIsolation(
 *         fn () => Round::factory()->create(),
 *         fn (Round $round) => [
 *             test()->getJson("/api/rounds/{$round->id}"),
 *             test()->patchJson("/api/rounds/{$round->id}", ['score' => 70]),
 *         ],
 *     );
 *
 * @param  Closure(): Model  $makeOwned  creates the record, run as its owner
 * @param  Closure(Model): array<int, TestResponse>  $attempts  the reads and writes the second golfer tries
 */
function assertGolferIsolation(Closure $makeOwned, Closure $attempts): void
{
    app(CurrentGolfer::class)->set(golfer());
    $record = $makeOwned();
    app(CurrentGolfer::class)->clear();

    // Read past the golfer scope: outside a request there is no current golfer.
    $read = fn () => $record->newQueryWithoutScopes()->find($record->getKey())?->getAttributes();
    $before = $read();

    test()->actingAs(golfer());

    // The golfer scope hides other golfers' rows, so to the second golfer the
    // record doesn't exist: 404, never a 403 that would confirm the id is real.
    foreach ($attempts($record) as $response) {
        $response->assertNotFound();
    }

    expect($read())->toBe($before);
}

/**
 * The test app is one long-lived process, so it remembers the signed-in user and
 * session between requests. A real request starts clean; this makes it so.
 */
function forgetBrowserState(): void
{
    app('auth')->forgetGuards();
    app()->forgetInstance('auth.driver');
    app('session')->forgetDrivers();
    app()->forgetInstance('session.store');
}

/**
 * The tables with a user_id column, read from the test database: golfer-owned.
 *
 * @return Collection<int, string>
 */
function tablesWithUserId(): Collection
{
    return DB::table('information_schema.columns')
        ->where('table_schema', DB::getDatabaseName())
        ->where('column_name', 'user_id')
        ->orderBy('table_name')
        ->pluck('table_name');
}

/**
 * A Course on the shared list, with Tees given as name => [holes, par], made once per name and area.
 *
 * @param  array<string, array{int, int|null}>  $tees
 */
function course(string $name = 'Royal Johannesburg East', string $area = 'Gauteng', array $tees = ['White' => [18, 72], 'Blue' => [18, 72]]): Course
{
    $course = Course::firstOrCreate(['name' => $name, 'area' => $area]);
    if ($course->wasRecentlyCreated) {
        foreach (array_keys($tees) as $position => $tee) {
            $course->tees()->create(['position' => $position, 'name' => $tee, 'holes' => $tees[$tee][0], 'par' => $tees[$tee][1]]);
        }
    }

    return $course->load('tees');
}

/** A Tee of a Course made by course(). */
function teeId(Course $course, string $name): string
{
    return $course->tees->firstWhere('name', $name)->id;
}

/**
 * A Round from before the list of Courses, with the course and tees as the golfer typed them.
 *
 * @param  array<string, mixed>  $attributes
 */
function oldRound(User $golfer, array $attributes = []): Round
{
    app(CurrentGolfer::class)->set($golfer);

    return Round::factory()->create(['baseline_id' => Baseline::first() ?? Baseline::factory(), ...$attributes]);
}

/**
 * A complete Round as the entry form posts it.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function roundFields(array $overrides = []): array
{
    return [
        'played_on' => '2026-11-15',
        'course_id' => course()->id,
        'course_tee_id' => teeId(course(), 'White'),
        'holes' => 18,
        'par' => 72,
        'score' => 84,
        'handicap_index' => '12.4',
        'course_handicap' => 14,
        'sg_off_the_tee' => '-1.25',
        'sg_approach' => '-2.10',
        'sg_short_game' => '0.40',
        'sg_putting' => '1.05',
        'baseline_id' => Baseline::where('is_default', true)->value('id'),
        ...$overrides,
    ];
}

/** Saves a Round through the form and returns its id, as the list shows it. */
function enterRound(array $overrides = []): string
{
    test()->post('/rounds', roundFields($overrides))->assertSessionHasNoErrors();

    return test()->get('/rounds')->inertiaProps('rounds.0.id');
}

/**
 * A Drill as the editor posts it, linking reference rows by id.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function drillFields(array $overrides = []): array
{
    return [
        'name' => 'Gate Drill',
        'sg_category' => 'putting',
        'balls' => 20,
        'estimated_minutes' => null,
        'seconds_per_ball' => null,
        'setup' => 'Two tees just wider than the putter head. Twenty strokes through the gate.',
        'source_concept' => null,
        'source_url' => null,
        'facility_ids' => [Facility::where('key', 'putting_green')->value('id')],
        'feature_ids' => [],
        'distance_group_ids' => [],
        ...$overrides,
    ];
}

function facilityId(string $key): string
{
    return Facility::where('key', $key)->value('id');
}

function featureId(string $facilityKey, string $key): string
{
    return Feature::where('facility_id', facilityId($facilityKey))->where('key', $key)->value('id');
}

/**
 * A Practice Ground as the editor posts it, linking reference rows by id.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function practiceGroundFields(array $overrides = []): array
{
    return [
        'name' => 'Home club',
        'note' => 'The chipping green slopes back to front.',
        'facility_ids' => [facilityId('range_bay'), facilityId('putting_green')],
        'feature_ids' => [featureId('range_bay', 'target_flags'), featureId('putting_green', 'slopes')],
        ...$overrides,
    ];
}

/**
 * A Game as the editor posts it: an Approach Game at the range bay with five Levels of
 * `{zone}`, linking reference rows by id.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function gameFields(array $overrides = []): array
{
    return [
        'name' => 'Flag Zone 100-150',
        'sg_category' => 'approach',
        'balls' => 10,
        'estimated_minutes' => null,
        'seconds_per_ball' => null,
        'rules' => 'Pick a flag between 100 and 150 m. Land within {zone} m of it, first bounce.',
        'scoring' => '1 point per ball that lands inside the zone',
        'score_better' => 'higher',
        'score_entry' => 'counter',
        'pad_values' => [],
        'open' => ['target order'],
        'source_concept' => null,
        'source_url' => null,
        'facility_ids' => [facilityId('range_bay')],
        'feature_ids' => [featureId('range_bay', 'target_flags')],
        'distance_group_ids' => [DistanceGroup::where('sg_category', 'approach')->orderBy('position')->skip(1)->value('id')],
        'levels' => collect([30, 25, 20, 15, 10])
            ->map(fn (int $zone) => ['settings' => ['zone' => (string) $zone], 'up' => 6, 'down' => 2])
            ->all(),
        ...$overrides,
    ];
}

/** A distance group by its content-format name, such as "100-150" or "5+". */
function distanceGroupId(string $category, string $name): ?string
{
    return DistanceGroup::where('sg_category', $category)->get()
        ->first(fn (DistanceGroup $group) => $group->min_metres.($group->max_metres === null ? '+' : "-{$group->max_metres}") === $name)
        ?->id;
}

/**
 * A published Game in the Catalogue with its plain Variation and, unless `levels` is false,
 * five Levels of `{zone}` from 30 m at Level 1 to 10 m at Level 5, with targets up 5 and
 * down 1 at Level 1, rising by one a Level.
 *
 * @param  array<string, mixed>  $attributes
 */
function catalogueGame(string $name, string $category, array $attributes = [], ?string $facility = null, bool $levels = true): GameVersion
{
    $factory = GameVersion::factory()->published();
    $version = ($levels ? $factory->withLevels([[5, 1], [6, 2], [7, 3], [8, 4], [9, 5]]) : $factory)->create([
        'name' => $name,
        'sg_category' => $category,
        'rules' => $levels ? "Play {$name}. Land within {zone} m of the target." : "Play {$name}.",
        ...$attributes,
    ]);
    if ($facility !== null) {
        $version->facilities()->sync([facilityId($facility)]);
    }
    $version->variations()->create(['wording' => $version->rules, 'is_plain' => true]);

    return $version;
}

/** A Drill in the Catalogue, at the first Facility its SG Category allows unless one is given. */
function catalogueDrill(string $name, string $category, int $balls = 15, ?string $facility = null): Drill
{
    $drill = Drill::factory()->create(['name' => $name, 'sg_category' => $category, 'balls' => $balls]);
    $drill->facilities()->attach(facilityId($facility ?? SgCategory::from($category)->facilityKeys()[0]));

    return $drill;
}

/**
 * The golfer's Rounds, all on one Baseline, each with these Strokes Gained by SG Category.
 *
 * @param  array<string, string>  $sg  by SG Category value
 */
function roundsWith(User $golfer, array $sg, int $count = 5, string $handicapIndex = '12.0'): void
{
    app(CurrentGolfer::class)->set($golfer);
    $baseline = Baseline::first() ?? Baseline::factory()->create();
    foreach (range(1, $count) as $daysAgo) {
        Round::factory()->create([
            'baseline_id' => $baseline->id,
            'played_on' => now()->subDays($daysAgo)->toDateString(),
            'handicap_index' => $handicapIndex,
            ...collect($sg)->mapWithKeys(fn (string $value, string $category) => ["sg_{$category}" => $value])->all(),
        ]);
    }
}

/** A Practice Ground of the golfer's with these Facilities and every one of their features. */
function groundWith(User $golfer, array $facilityKeys = ['range_bay', 'chipping_area', 'putting_green', 'practice_bunker']): PracticeGround
{
    app(CurrentGolfer::class)->set($golfer);
    $ground = PracticeGround::create(['name' => 'Home club']);
    $facilityIds = array_map(facilityId(...), $facilityKeys);
    $ground->saveFacilities($facilityIds, Feature::whereIn('facility_id', $facilityIds)->pluck('id')->all());

    return $ground;
}

/**
 * The setup an Unplanned Session is generated from.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function setupFor(PracticeGround $ground, array $overrides = []): array
{
    return [
        'practice_ground_id' => $ground->id,
        'minutes' => 60,
        'facility_ids' => $ground->facilities()->pluck('facilities.id')->all(),
        'ball_cap' => null,
        'request_id' => (string) Str::uuid7(),
        ...$overrides,
    ];
}

/**
 * Asks for an Unplanned Session as the phone does, and returns the Practice Session the
 * Generation made, as the phone reads it once the Generation is done. The queue runs
 * synchronously in tests, so it's done by the time the request returns. A refused request
 * comes back as it is.
 *
 * @param  TestCase|object  $test  the test, or a proxy to it such as actingAs() returns
 * @param  array<string, mixed>  $setup
 */
function generateSession(object $test, array $setup): TestResponse
{
    $response = $test->postJson('/api/unplanned-sessions', $setup);
    if (! $response->isSuccessful()) {
        return $response;
    }
    expect($response->json('status'))->toBe('completed');

    return $test->getJson('/api/practice-sessions/'.$response->json('practice_session_id'))->assertOk();
}

/**
 * A started Practice Session at the range bay: the warm-up, Flag A (Approach, a counter Game)
 * and Fairway A (Off the Tee, a pad Game scoring 0 to 3 a ball). Returns its id, the golfer
 * signed in.
 */
function startedSession(User $golfer): string
{
    catalogueGame('Flag A', 'approach');
    catalogueGame('Fairway A', 'off_the_tee', ['score_entry' => 'pad'])
        ->padValues()->createMany([['position' => 0, 'value' => 0], ['position' => 1, 'value' => 1], ['position' => 2, 'value' => 2], ['position' => 3, 'value' => 3]]);
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    $ground = groundWith($golfer, ['range_bay']);
    test()->actingAs($golfer);
    $id = generateSession(test(), setupFor($ground, ['minutes' => 20]))->json('id');
    test()->postJson("/api/practice-sessions/{$id}/start")->assertOk();

    return $id;
}

/** The Session Item called this in the Practice Session, as the phone reads it. */
function liveItem(string $sessionId, string $name): array
{
    return collect(test()->getJson("/api/practice-sessions/{$sessionId}")->json('items'))->firstWhere('name', $name);
}

/**
 * What the phone uploads for one Session Item.
 *
 * @return array<string, mixed>
 */
function itemUpload(array $item, ?int $score = null, ?int $setbacks = null, string $startedAt = '2026-12-17T09:05:00+02:00', ?string $playedAt = '2026-12-17T09:12:00+02:00'): array
{
    return [
        'id' => $item['id'],
        'started_at' => $startedAt,
        'score' => $score,
        'setbacks' => $setbacks,
        'played_at' => $score === null ? null : $playedAt,
    ];
}

/** The LLM switched on, as an Anthropic API key in the server's settings does. */
function llmOn(): void
{
    config(['ai.providers.anthropic.key' => 'test-key']);
}

/** An LLM call the golfer has already made, costing this much, in their local month. */
function spent(User $golfer, string $month, string $cost): void
{
    app(CurrentGolfer::class)->set($golfer);
    LlmCall::create([
        'purpose' => 'pick_games', 'model' => 'claude-opus-5-5', 'uncached_input_tokens' => 0, 'output_tokens' => 0,
        'cache_read_tokens' => 0, 'cache_write_tokens' => 0, 'cost' => $cost, 'month' => $month,
    ]);
}

/**
 * Rounds on one Baseline, oldest first, one a day from 1 October, each with the
 * Strokes Gained given by `$putting` and the other categories at 0.00.
 *
 * @param  array<int, string>  $putting
 * @return Collection<int, Round>
 */
function roundsOn(User $golfer, Baseline $baseline, array $putting, int $holes = 18): Collection
{
    app(CurrentGolfer::class)->set($golfer);
    $rounds = collect($putting)->map(fn (string $value, int $i) => Round::factory()->for($baseline)->create([
        'played_on' => now()->setDate(2026, 10, 1)->addDays($i)->toDateString(),
        'holes' => $holes,
        'sg_off_the_tee' => '0.00',
        'sg_approach' => '0.00',
        'sg_short_game' => '0.00',
        'sg_putting' => $value,
    ]));
    app(CurrentGolfer::class)->clear();

    return $rounds;
}

/** A Baseline on the shared list, added at its end if it isn't there, and optionally the golfer's default. */
function baselineOf(User $golfer, string $name, bool $default = false): Baseline
{
    app(CurrentGolfer::class)->set($golfer);
    $baseline = Baseline::firstOrCreate(['name' => $name]);
    if ($default) {
        Setting::sole()->update(['default_baseline_id' => $baseline->id]);
    }
    app(CurrentGolfer::class)->clear();

    return $baseline;
}

/** Five Games and a Drill in each SG Category, 10 balls each, each at its SG Category's first Facility. */
function weekCatalogue(): void
{
    foreach (['off_the_tee' => 'Fairway', 'approach' => 'Flag', 'short_game' => 'Chip', 'putting' => 'Putt'] as $category => $word) {
        foreach (['One', 'Two', 'Three', 'Four', 'Five'] as $number) {
            catalogueGame("{$word} {$number}", $category);
        }
        catalogueDrill("{$word} Drill", $category);
    }
}

/** Putting weakest, then Approach, Short Game and Off the Tee. */
function weekRounds(User $golfer): void
{
    roundsWith($golfer, ['putting' => '-2.00', 'approach' => '-1.00', 'short_game' => '-0.50', 'off_the_tee' => '0.50']);
}

/**
 * A planned visit as the golfer enters it: a day from today, its minutes, the Practice Ground and the Facilities on hand.
 *
 * @param  list<string>  $facilities  Facility keys
 * @param  list<string>  $picked  SG Categories
 * @return array<string, mixed>
 */
function plannedVisit(PracticeGround $ground, int $day, array $facilities = ['range_bay', 'chipping_area', 'putting_green', 'practice_bunker'], int $minutes = 60, array $picked = []): array
{
    return [
        'date' => now()->addDays($day)->toDateString(),
        'practice_ground_id' => $ground->id,
        'minutes' => $minutes,
        'facility_ids' => array_map(facilityId(...), $facilities),
        'sg_categories' => $picked,
    ];
}

/** The admin list as name => [retired, list default], in list order. */
function adminBaselines(): array
{
    return collect(test()->get('/admin/baselines')->inertiaProps('baselines'))
        ->mapWithKeys(fn (array $baseline) => [$baseline['name'] => [$baseline['retired'], $baseline['is_default']]])
        ->all();
}

/** A Baseline on the shared list, by name. */
function baseline(string $name): Baseline
{
    return Baseline::where('name', $name)->firstOrFail();
}

/** Retires a Baseline on the shared list, as an admin would. */
function retireBaseline(string $name): Baseline
{
    return tap(baseline($name), fn (Baseline $baseline) => $baseline->forceFill(['retired_at' => now()])->save());
}

/** Round entry's Baselines by name, in the order it lists them. */
function roundEntryBaselines(string $url = '/rounds/create'): array
{
    return collect(test()->get($url)->inertiaProps('baselines'))->pluck('name')->all();
}

/** The admin list's names, in list order. */
function adminBaselineNames(): array
{
    return collect(test()->get('/admin/baselines')->inertiaProps('baselines'))->pluck('name')->all();
}
