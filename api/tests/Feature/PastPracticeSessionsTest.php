<?php

use App\Auth\CurrentGolfer;
use App\Models\GameVersion;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * A Practice Session the golfer played on this day at a Practice Ground with only a putting
 * green, so its one Game is Return Putt 18: ended with this time, or ended early with none.
 * Returns its id.
 */
function returnPuttSession(User $golfer, PracticeGround $ground, string $on, ?int $seconds, ?int $setbacks = null): string
{
    test()->travelTo("{$on} 09:00");
    test()->actingAs($golfer);
    $id = test()->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 30]))->json('id');
    test()->postJson("/api/practice-sessions/{$id}/start")->assertOk();
    test()->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => $seconds === null ? 'abandoned' : 'completed',
        'items' => [itemUpload(liveItem($id, 'Return Putt 18'), score: $seconds, setbacks: $setbacks, playedAt: "{$on}T09:30:00+02:00")],
    ])->assertOk();
    test()->travelBack();

    return $id;
}

function returnPutt18(): GameVersion
{
    return catalogueGame('Return Putt 18', 'putting', ['score_entry' => 'timer', 'score_better' => 'lower', 'balls' => null, 'estimated_minutes' => 25], levels: false);
}

/** A Practice Ground of the golfer's with only a putting green, called this. */
function puttingGround(User $golfer, string $name): PracticeGround
{
    return tap(groundWith($golfer, ['putting_green']))->update(['name' => $name]);
}

/** A completed Practice Session of Flag A (scored 7) and Fairway A (scored 2) at the range bay. Returns its id. */
function completedSession(User $golfer): string
{
    $id = startedSession($golfer);
    test()->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'completed',
        'items' => [itemUpload(liveItem($id, 'Warm-up')), itemUpload(liveItem($id, 'Flag A'), score: 7), itemUpload(liveItem($id, 'Fairway A'), score: 2)],
    ])->assertOk();

    return $id;
}

it('lists completed and abandoned Practice Sessions newest first, but not planned ones, each with its Session Items, score, Level, Game version and Variation', function () {
    $golfer = golfer();
    $completed = completedSession($golfer);
    app(CurrentGolfer::class)->set($golfer);
    PracticeSession::find($completed)->update(['date' => '2026-12-10']);
    GameVersion::where('name', 'Flag A')->update(['version' => 2]);
    $variation = GameVersion::where('name', 'Fairway A')->sole()->variations()->make(['wording' => 'Tight fairway, OB right', 'is_plain' => false]);
    $variation->forceFill(['user_id' => $golfer->id])->save();
    SessionItem::whereHas('gameVersion', fn ($query) => $query->where('name', 'Fairway A'))->update(['variation_id' => $variation->id]);
    returnPutt18();
    $putting = puttingGround($golfer, 'Putting club');
    $abandoned = returnPuttSession($golfer, $putting, '2026-12-18', null);
    $this->postJson('/api/unplanned-sessions', setupFor($putting, ['minutes' => 30]))->assertCreated();

    $this->get('/practice-sessions')->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/index')
        ->has('practice_sessions', 2)
        ->where('practice_sessions.0', ['id' => $abandoned, 'date' => '2026-12-18', 'practice_ground_name' => 'Putting club', 'status' => 'abandoned', 'games' => 1, 'scored' => 0])
        ->where('practice_sessions.1', ['id' => $completed, 'date' => '2026-12-10', 'practice_ground_name' => 'Home club', 'status' => 'completed', 'games' => 2, 'scored' => 2])
        ->where('practice_session.id', $abandoned));

    $this->get("/practice-sessions/{$completed}")->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/index')
        ->has('practice_sessions', 2)
        ->where('practice_session.id', $completed)
        ->where('practice_session.status', 'completed')
        ->where('practice_session.practice_ground_name', 'Home club')
        ->where('practice_session.items.1.name', 'Flag A')
        ->where('practice_session.items.1.score', 7)
        ->where('practice_session.items.1.level', 2)
        ->where('practice_session.items.1.version', 2)
        ->where('practice_session.items.1.variation', null)
        ->where('practice_session.items.2.name', 'Fairway A')
        ->where('practice_session.items.2.score', 2)
        ->where('practice_session.items.2.version', 1)
        ->where('practice_session.items.2.variation', 'Tight fairway, OB right'));

    $this->get("/practice-sessions/{$abandoned}")->assertInertia(fn (Assert $page) => $page
        ->where('practice_session.status', 'abandoned')
        ->where('practice_session.items.1.name', 'Return Putt 18')
        ->where('practice_session.items.1.score', null)
        ->where('practice_session.items.1.level', null)
        ->where('practice_session.items.1.version', 1));
});

it('corrects and deletes a score, but never the Practice Session', function () {
    $golfer = golfer();
    $id = completedSession($golfer);
    $flag = liveItem($id, 'Flag A');
    $fairway = liveItem($id, 'Fairway A');

    $this->followingRedirects()->put("/practice-sessions/{$id}/items/{$flag['id']}/score", ['score' => 8])
        ->assertInertia(fn (Assert $page) => $page
            ->component('practice-sessions/index')
            ->hasFlash('toast.title', 'Score saved')
            ->where('practice_session.id', $id)
            ->where('practice_session.items.1.score', 8)
            ->where('practice_session.items.1.played_at', $flag['played_at']));

    $this->followingRedirects()->delete("/practice-sessions/{$id}/items/{$fairway['id']}/score")
        ->assertInertia(fn (Assert $page) => $page
            ->hasFlash('toast.title', 'Score deleted')
            ->where('practice_session.items.2.score', null)
            ->whereNot('practice_session.items.2.started_at', null)
            ->where('practice_sessions.0.scored', 1));

    $this->delete("/practice-sessions/{$id}")->assertMethodNotAllowed();
    $this->get("/practice-sessions/{$id}")->assertOk();
});

it('corrects a Return Putt 18 time and its setbacks', function () {
    $golfer = golfer();
    returnPutt18();
    $id = returnPuttSession($golfer, puttingGround($golfer, 'Home club'), '2026-12-18', 1342, 3);
    $timed = liveItem($id, 'Return Putt 18');

    $this->followingRedirects()->put("/practice-sessions/{$id}/items/{$timed['id']}/score", ['score' => 1300, 'setbacks' => 1])
        ->assertInertia(fn (Assert $page) => $page
            ->where('practice_session.items.1.score', 1300)
            ->where('practice_session.items.1.setbacks', 1));
});

it('refuses a score that isn\'t a whole number of zero or more, setbacks on a Game that isn\'t timed, and a score for a Drill or a Game never finished', function () {
    $golfer = golfer();
    $id = completedSession($golfer);
    $flag = liveItem($id, 'Flag A');
    $warmUp = liveItem($id, 'Warm-up');
    $url = "/practice-sessions/{$id}/items/{$flag['id']}/score";

    $this->put($url, ['score' => -1])->assertSessionHasErrors('score');
    $this->put($url, ['score' => 'six'])->assertSessionHasErrors('score');
    $this->put($url, [])->assertSessionHasErrors('score');
    $this->put($url, ['score' => 6, 'setbacks' => 2])->assertSessionHasErrors(['setbacks' => 'Only a timed Game has setbacks.']);
    $this->put("/practice-sessions/{$id}/items/{$warmUp['id']}/score", ['score' => 6])->assertSessionHasErrors(['score' => 'Only a finished Game’s score can be corrected.']);
    $this->delete("/practice-sessions/{$id}/items/{$warmUp['id']}/score")->assertSessionHasErrors(['score' => 'Only a finished Game’s score can be corrected.']);

    expect(liveItem($id, 'Flag A')['score'])->toBe(7);
});

it('keeps a corrected score within what its Game can score: up to one hit a ball on a counter, and the pad\'s lowest to highest value a ball on a pad', function () {
    $golfer = golfer();
    $id = completedSession($golfer);
    GameVersion::where('name', 'Fairway A')->sole()->padValues()->create(['position' => 4, 'value' => -2]);
    $flag = liveItem($id, 'Flag A');
    $fairway = liveItem($id, 'Fairway A');
    $flagUrl = "/practice-sessions/{$id}/items/{$flag['id']}/score";
    $fairwayUrl = "/practice-sessions/{$id}/items/{$fairway['id']}/score";

    $this->put($flagUrl, ['score' => $flag['balls'] + 1])->assertSessionHasErrors(['score' => "Flag A scores 0 to {$flag['balls']}."]);
    $this->put($flagUrl, ['score' => $flag['balls']])->assertSessionHasNoErrors();
    $this->put($fairwayUrl, ['score' => -2 * $fairway['balls'] - 1])->assertSessionHasErrors('score');
    $this->put($fairwayUrl, ['score' => 3 * $fairway['balls'] + 1])->assertSessionHasErrors('score');
    $this->put($fairwayUrl, ['score' => -2 * $fairway['balls']])->assertSessionHasNoErrors();

    expect(liveItem($id, 'Flag A')['score'])->toBe($flag['balls'])
        ->and(liveItem($id, 'Fairway A')['score'])->toBe(-2 * $fairway['balls']);
});

it('refuses to correct or delete a score while the Practice Session is in progress on the phone', function () {
    $id = startedSession(golfer());
    $flag = liveItem($id, 'Flag A');
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'in_progress', 'items' => [itemUpload($flag, score: 7)]])->assertOk();
    $locked = 'This Practice Session is still in progress on the phone. Scores lock until it ends.';

    $this->from("/practice-sessions/{$id}")->put("/practice-sessions/{$id}/items/{$flag['id']}/score", ['score' => 8])
        ->assertRedirect("/practice-sessions/{$id}")
        ->assertSessionHasErrors(['score' => $locked]);
    $this->delete("/practice-sessions/{$id}/items/{$flag['id']}/score")->assertSessionHasErrors(['score' => $locked]);

    expect(liveItem($id, 'Flag A')['score'])->toBe(7);
});

it('groups Return Putt 18\'s times and best time by Practice Ground, oldest first', function () {
    $golfer = golfer();
    $game = returnPutt18();
    $home = puttingGround($golfer, 'Home club');
    $away = puttingGround($golfer, 'Putting club');
    $first = returnPuttSession($golfer, $home, '2026-12-01', 1400, 4);
    $away1 = returnPuttSession($golfer, $away, '2026-12-05', 1500);
    $best = returnPuttSession($golfer, $home, '2026-12-08', 1342, 2);
    returnPuttSession($golfer, $home, '2026-12-12', null);
    $latest = returnPuttSession($golfer, $home, '2026-12-15', 1380);

    $this->get('/practice-sessions')->assertInertia(fn (Assert $page) => $page
        ->has('timed_games', 2)
        ->where('timed_games.0', [
            'game_id' => $game->game_id,
            'name' => 'Return Putt 18',
            'practice_ground_id' => $home->id,
            'practice_ground_name' => 'Home club',
            'best' => 1342,
            'times' => [
                ['practice_session_id' => $first, 'date' => '2026-12-01', 'score' => 1400, 'setbacks' => 4],
                ['practice_session_id' => $best, 'date' => '2026-12-08', 'score' => 1342, 'setbacks' => 2],
                ['practice_session_id' => $latest, 'date' => '2026-12-15', 'score' => 1380, 'setbacks' => null],
            ],
        ])
        ->where('timed_games.1.practice_ground_name', 'Putting club')
        ->where('timed_games.1.best', 1500)
        ->where('timed_games.1.times', [['practice_session_id' => $away1, 'date' => '2026-12-05', 'score' => 1500, 'setbacks' => null]]));
});

it('hides another golfer\'s past Practice Sessions, their scores and Session Notes', function () {
    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());
            $id = completedSession($golfer);
            app(CurrentGolfer::class)->set($golfer);

            return PracticeSession::find($id);
        },
        function (PracticeSession $session) {
            $item = $session->items()->withoutGlobalScopes()->whereNotNull('game_version_id')->first();

            return [
                test()->get("/practice-sessions/{$session->id}"),
                test()->put("/practice-sessions/{$session->id}/items/{$item->id}/score", ['score' => 1]),
                test()->delete("/practice-sessions/{$session->id}/items/{$item->id}/score"),
                test()->put("/practice-sessions/{$session->id}/note", ['session_note' => 'Mine now']),
            ];
        },
    );
});

it('lists none of another golfer\'s Practice Sessions or Return Putt 18 times', function () {
    $other = golfer();
    returnPutt18();
    returnPuttSession($other, puttingGround($other, 'Home club'), '2026-12-08', 1342);

    $this->actingAs(golfer())->get('/practice-sessions')->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/index')
        ->where('practice_sessions', [])
        ->where('practice_session', null)
        ->where('timed_games', []));
});

it('shows a completed or ended-early Practice Session\'s Session Note, and adds, edits and clears it', function (string $status) {
    $id = startedSession(golfer());
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => $status, 'items' => [
        itemUpload(liveItem($id, 'Flag A'), score: 7), itemUpload(liveItem($id, 'Fairway A'), score: 2),
    ]])->assertOk();
    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page->where('practice_session.session_note', null));

    $this->followingRedirects()->put("/practice-sessions/{$id}/note", ['session_note' => 'Hold the finish.'])
        ->assertInertia(fn (Assert $page) => $page
            ->hasFlash('toast.title', 'Session Note saved')
            ->where('practice_session.id', $id)
            ->where('practice_session.session_note', 'Hold the finish.'));

    $long = str_repeat('a', 2000);
    $this->put("/practice-sessions/{$id}/note", ['session_note' => $long])->assertSessionHasNoErrors();
    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page->where('practice_session.session_note', $long));

    $this->followingRedirects()->put("/practice-sessions/{$id}/note", ['session_note' => "  \n "])
        ->assertInertia(fn (Assert $page) => $page
            ->hasFlash('toast.title', 'Session Note cleared')
            ->where('practice_session.session_note', null));
})->with(['completed', 'abandoned']);

it('refuses a Session Note over 2,000 characters', function () {
    $id = completedSession(golfer());
    $this->put("/practice-sessions/{$id}/note", ['session_note' => 'Hold the finish.']);

    $this->put("/practice-sessions/{$id}/note", ['session_note' => str_repeat('a', 2001)])
        ->assertSessionHasErrors(['session_note' => 'Keep the Session Note to 2,000 characters.']);

    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page->where('practice_session.session_note', 'Hold the finish.'));
});

it('refuses a Session Note while the Practice Session is in progress on the phone', function () {
    $id = startedSession(golfer());

    $this->from("/practice-sessions/{$id}")->put("/practice-sessions/{$id}/note", ['session_note' => 'Hold the finish.'])
        ->assertRedirect("/practice-sessions/{$id}")
        ->assertSessionHasErrors(['session_note' => 'A Session Note opens once the Practice Session ends.']);

    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page
        ->where('practice_session.status', 'in_progress')
        ->where('practice_session.session_note', null));
});

it('sums up the golfer\'s practice: Practice Sessions in 30 days and a week at a time, time practised by SG Category, and Games whose Level moved', function () {
    $golfer = golfer();
    returnPutt18();
    $ground = puttingGround($golfer, 'Home club');
    returnPuttSession($golfer, $ground, '2026-10-01', 1500);
    returnPuttSession($golfer, $ground, '2026-11-01', 1450);
    $recent = returnPuttSession($golfer, $ground, '2026-12-10', 1400);
    $ended = returnPuttSession($golfer, $ground, '2026-12-20', null);
    $minutes = liveItem($recent, 'Return Putt 18')['minutes'] + liveItem($ended, 'Return Putt 18')['minutes'];

    // Flag A played at Level 2, then at Level 4; Fairway A at Level 2, then Level 1.
    $this->travelTo('2026-12-05 09:00');
    $first = completedSession($golfer);
    $this->travelTo('2026-12-18 09:00');
    app(CurrentGolfer::class)->set($golfer);
    $second = $this->postJson('/api/unplanned-sessions', setupFor(PracticeSession::find($first)->practiceGround, ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$second}/start")->assertOk();
    $this->putJson("/api/practice-sessions/{$second}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => [
        itemUpload(liveItem($second, 'Flag A')), itemUpload(liveItem($second, 'Fairway A')),
    ]])->assertOk();
    app(CurrentGolfer::class)->set($golfer);
    SessionItem::where('practice_session_id', $second)->whereRelation('gameVersion', 'name', 'Flag A')->update(['level' => 4]);
    SessionItem::where('practice_session_id', $second)->whereRelation('gameVersion', 'name', 'Fairway A')->update(['level' => 1]);
    $rangeMinutes = fn (string $name) => liveItem($first, $name)['minutes'] + liveItem($second, $name)['minutes'];

    $this->travelTo('2026-12-22 12:00');
    $this->get('/practice-sessions')->assertInertia(fn (Assert $page) => $page
        ->where('dashboard.sessions_30_days', 4)
        ->where('dashboard.weeks', [1, 0, 0, 0, 0, 1, 1, 2])
        ->where('dashboard.minutes', [
            'off_the_tee' => $rangeMinutes('Fairway A'),
            'approach' => $rangeMinutes('Flag A'),
            'short_game' => 0,
            'putting' => $minutes,
        ])
        ->where('dashboard.games_up', 1)
        ->where('dashboard.level_moves', [
            ['name' => 'Flag A', 'from' => 2, 'to' => 4],
            ['name' => 'Fairway A', 'from' => 2, 'to' => 1],
        ]));
});

it('counts a Level move within one Game version, never from an older version to a newer one', function () {
    $golfer = golfer();
    $this->travelTo('2026-12-05 09:00');
    $first = completedSession($golfer);
    $this->travelTo('2026-12-18 09:00');
    app(CurrentGolfer::class)->set($golfer);
    $second = $this->postJson('/api/unplanned-sessions', setupFor(PracticeSession::find($first)->practiceGround, ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$second}/start")->assertOk();
    $this->putJson("/api/practice-sessions/{$second}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => [
        itemUpload(liveItem($second, 'Flag A')), itemUpload(liveItem($second, 'Fairway A')),
    ]])->assertOk();
    app(CurrentGolfer::class)->set($golfer);
    $v1 = GameVersion::where('name', 'Flag A')->sole();
    $v2 = tap($v1->replicate(['published_game_id'])->fill(['version' => 2, 'status' => 'retired']))->save();
    SessionItem::where('practice_session_id', $first)->where('game_version_id', $v1->id)->update(['level' => 4]);
    SessionItem::where('practice_session_id', $second)->where('game_version_id', $v1->id)->update(['game_version_id' => $v2->id, 'level' => 2]);
    SessionItem::where('practice_session_id', $second)->whereRelation('gameVersion', 'name', 'Fairway A')->update(['level' => 3]);

    $this->get('/practice-sessions')->assertInertia(fn (Assert $page) => $page
        ->where('dashboard.games_up', 1)
        ->where('dashboard.level_moves', [['name' => 'Fairway A', 'from' => 2, 'to' => 3]]));
});
