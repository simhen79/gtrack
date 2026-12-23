<?php

use App\Models\Game;

/** A Streak Game as the editor posts it: 10 balls, no goal unless one is given. */
function streakFields(array $overrides = []): array
{
    return gameFields(['score_entry' => 'streak', 'scoring' => 'Your longest run of hits in a row.', 'goal' => null, ...$overrides]);
}

/** The standard Levels, with this Level's own goal. */
function levelsWithGoal(int $level, ?int $goal): array
{
    $levels = gameFields()['levels'];
    $levels[$level - 1]['goal'] = $goal;

    return $levels;
}

it('refuses to publish a Streak Game with no ball limit, or a goal above it, and says why', function (Closure $overrides, string $field, string $message) {
    $this->actingAs(admin())->post('/admin/games', streakFields($overrides()))
        ->assertSessionHasErrors([$field => $message]);
})->with([
    'no ball limit' => [fn () => ['balls' => null, 'estimated_minutes' => 15], 'balls', 'A Streak Game needs a ball limit.'],
    'a goal above it' => [fn () => ['goal' => 11], 'goal', 'The goal can’t be more than the 10 balls.'],
    'a Level goal above it' => [fn () => ['levels' => levelsWithGoal(2, 12)], 'levels.1.goal', 'Level 2: the goal can’t be more than the 10 balls.'],
]);

it('publishes a Streak Game with a ball limit and a goal up to it', function () {
    $this->actingAs(admin())->post('/admin/games', streakFields(['goal' => 10, 'levels' => levelsWithGoal(2, 6)]))
        ->assertSessionHasNoErrors();

    $game = $this->actingAs(golfer())->getJson('/api/catalogue')->assertJsonCount(1, 'games')->json('games.0');
    expect($game)->toMatchArray(['score_entry' => 'streak', 'goal' => 10])
        ->and($game['levels'][1]['goal'])->toBe(6)
        ->and($game['levels'][0]['goal'])->toBeNull();
});

it('fixes each Session Item\'s goal when the Practice Session starts: its Level\'s own, or the Game\'s, and later edits don\'t change it', function (string $handicapIndex, int $level, int $goal) {
    $golfer = golfer();
    $streak = catalogueGame('Flag Streak', 'approach', ['score_entry' => 'streak', 'goal' => 20, 'balls' => 24]);
    $streak->levels()->where('level', 2)->update(['goal' => 6]);
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50'], handicapIndex: $handicapIndex);
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);
    $id = generateSession($this, setupFor($ground, ['minutes' => 30]))->json('id');

    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk();
    $streak->update(['goal' => 18]);
    $streak->levels()->update(['goal' => 4]);

    expect(liveItem($id, 'Flag Streak'))->toMatchArray(['score_entry' => 'streak', 'level' => $level, 'goal' => $goal]);
})->with([
    'Level 2' => ['12.0', 2, 6],
    'Level 3' => ['4.0', 3, 20],
]);

/** The migration that made the three longest-run Games Streak Games. */
function streakGamesMigration(): object
{
    return require database_path('migrations/2026_12_23_140100_score_longest_run_games_as_streaks.php');
}

it('makes every version of Club Climb, Short Clock and Reverse Ladder a Streak Game in place, and deletes only their scores', function () {
    $golfer = golfer();
    $oldClimb = catalogueGame('Club Climb', 'approach', ['game_id' => Game::forceCreate(['id' => '01m83wz3h66xbjk1nqnpqg8x50'])->id, 'status' => 'retired', 'retired_at' => now()]);
    catalogueGame('Club Climb', 'approach', ['game_id' => $oldClimb->game_id, 'version' => 2]);
    catalogueGame('Short Clock', 'putting', ['game_id' => Game::forceCreate(['id' => '01m83kxb29de431f6q321npwd8'])->id]);
    catalogueGame('Reverse Ladder', 'putting', ['game_id' => Game::forceCreate(['id' => '01m83wz3htqtj9fh0aq305wt48'])->id]);
    catalogueGame('Fairway A', 'off_the_tee');
    roundsWith($golfer, ['approach' => '-2.00', 'off_the_tee' => '-1.00', 'short_game' => '-0.50', 'putting' => '0.50']);
    $this->actingAs($golfer);
    $id = generateSession($this, setupFor(groundWith($golfer, ['range_bay']), ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk();
    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload(liveItem($id, 'Club Climb'), score: 9), itemUpload(liveItem($id, 'Fairway A'), score: 7)],
    ])->assertOk();

    streakGamesMigration()->up();

    expect(liveItem($id, 'Club Climb'))->toMatchArray(['score_entry' => 'streak', 'score' => null])
        ->and(liveItem($id, 'Fairway A'))->toMatchArray(['score_entry' => 'counter', 'score' => 7]);
    $entries = fn (string $gameId) => $this->actingAs(admin())->get("/admin/games/{$gameId}/edit")->inertiaProps();
    $climb = $entries($oldClimb->game_id);
    expect($climb['game'])->toMatchArray(['version' => 2, 'score_entry' => 'streak'])
        ->and(collect($climb['earlier_versions'])->map(fn (array $version) => [$version['version'], $version['score_entry']])->all())->toBe([[1, 'streak']])
        ->and($entries('01m83kxb29de431f6q321npwd8')['game'])->toMatchArray(['version' => 1, 'score_entry' => 'streak'])
        ->and($entries('01m83wz3htqtj9fh0aq305wt48')['game'])->toMatchArray(['version' => 1, 'score_entry' => 'streak']);
});
