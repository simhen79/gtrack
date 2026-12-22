<?php

use App\Auth\CurrentGolfer;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use App\Models\User;
use Illuminate\Support\Facades\DB;

it('uploads a finished Session Item\'s final score, keyed by the Session Item', function () {
    $id = startedSession(golfer());
    $flag = liveItem($id, 'Flag A');

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload($flag, score: 7)],
    ])->assertOk()->assertJsonPath('status', 'in_progress');

    expect(liveItem($id, 'Flag A'))->toMatchArray([
        'score' => 7,
        'setbacks' => null,
        'played_at' => '2026-12-17T07:12:00+00:00',
    ]);
});

it('gives the phone each Game\'s score entry and a pad Game\'s keys', function () {
    $id = startedSession(golfer());

    expect(liveItem($id, 'Flag A'))->toMatchArray(['score_entry' => 'counter', 'pad_values' => []])
        ->and(liveItem($id, 'Fairway A'))->toMatchArray(['score_entry' => 'pad', 'pad_values' => [0, 1, 2, 3]])
        ->and(liveItem($id, 'Warm-up'))->toMatchArray(['score_entry' => null, 'started_at' => null, 'score' => null]);
});

it('uploads a timed Game\'s time in seconds with its setbacks', function () {
    $golfer = golfer();
    catalogueGame('Return Putt 18', 'putting', ['score_entry' => 'timer', 'score_better' => 'lower', 'balls' => null, 'estimated_minutes' => 25], levels: false);
    $ground = groundWith($golfer, ['putting_green']);
    $this->actingAs($golfer);
    $id = $this->postJson('/api/unplanned-sessions', setupFor($ground, ['minutes' => 30]))->json('id');
    $this->postJson("/api/practice-sessions/{$id}/start")->assertOk();
    $timed = liveItem($id, 'Return Putt 18');

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload($timed, score: 1342, setbacks: 3)],
    ])->assertOk();

    expect(liveItem($id, 'Return Putt 18'))->toMatchArray(['score_entry' => 'timer', 'score' => 1342, 'setbacks' => 3]);
});

it('changes nothing when the same upload arrives twice', function () {
    $id = startedSession(golfer());
    $upload = [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload(liveItem($id, 'Warm-up')), itemUpload(liveItem($id, 'Flag A'), score: 7)],
    ];
    $this->putJson("/api/practice-sessions/{$id}/snapshot", $upload)->assertOk();
    $rows = fn () => DB::table('scores')->get()->concat(DB::table('session_items')->get())->concat(DB::table('practice_sessions')->get())->toJson();
    $before = $rows();
    $this->travel(5)->minutes();

    $this->putJson("/api/practice-sessions/{$id}/snapshot", $upload)->assertOk();

    expect($rows())->toBe($before)
        ->and(DB::table('scores')->count())->toBe(1);
});

it('sets started_at when the golfer opens a Session Item, so an unfinished Game counts as played, and keeps the first time', function () {
    $id = startedSession(golfer());
    $flag = liveItem($id, 'Flag A');

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload($flag, startedAt: '2026-12-17T09:05:00+02:00')],
    ])->assertOk();
    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload($flag, startedAt: '2026-12-17T09:30:00+02:00')],
    ])->assertOk();

    expect(liveItem($id, 'Flag A'))->toMatchArray(['started_at' => '2026-12-17T07:05:00+00:00', 'score' => null])
        ->and(liveItem($id, 'Fairway A'))->toMatchArray(['started_at' => null]);
});

it('ends the Practice Session early as abandoned, keeping finished Games\' scores and counting an unfinished Game as played', function () {
    $id = startedSession(golfer());

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'abandoned',
        'items' => [
            itemUpload(liveItem($id, 'Warm-up')),
            itemUpload(liveItem($id, 'Flag A'), score: 7),
            itemUpload(liveItem($id, 'Fairway A')),
        ],
    ])->assertOk()->assertJsonPath('status', 'abandoned');

    expect(liveItem($id, 'Flag A'))->toMatchArray(['score' => 7])
        ->and(liveItem($id, 'Fairway A'))->toMatchArray(['started_at' => '2026-12-17T07:05:00+00:00', 'score' => null]);
});

it('completes the Practice Session when every Session Item is done', function () {
    $id = startedSession(golfer());

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'completed',
        'items' => [
            itemUpload(liveItem($id, 'Warm-up')),
            itemUpload(liveItem($id, 'Flag A'), score: 7),
            itemUpload(liveItem($id, 'Fairway A'), score: 18),
        ],
    ])->assertOk()->assertJsonPath('status', 'completed');

    expect(liveItem($id, 'Fairway A'))->toMatchArray(['score' => 18]);
});

it('refuses to complete a Practice Session with a Game unfinished, and saves nothing', function () {
    $id = startedSession(golfer());

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'completed',
        'items' => [itemUpload(liveItem($id, 'Flag A'), score: 7)],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['status' => 'Finish Fairway A first, or end the Practice Session early.']);

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('status', 'in_progress');
    expect(liveItem($id, 'Flag A'))->toMatchArray(['started_at' => null, 'score' => null]);
});

it('changes nothing when an upload arrives after the Practice Session has ended', function () {
    $id = startedSession(golfer());
    $flag = liveItem($id, 'Flag A');
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => [itemUpload($flag, score: 7)]])->assertOk();

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload($flag, score: 9), itemUpload(liveItem($id, 'Fairway A'))],
    ])->assertOk()->assertJsonPath('status', 'abandoned');

    expect(liveItem($id, 'Flag A'))->toMatchArray(['score' => 7])
        ->and(liveItem($id, 'Fairway A'))->toMatchArray(['started_at' => null]);
});

it('refuses a Session Item from another Practice Session, a score for the warm-up, and setbacks for an untimed Game', function () {
    $golfer = golfer();
    $id = startedSession($golfer);
    $flag = liveItem($id, 'Flag A');
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => []])->assertOk();
    app(CurrentGolfer::class)->set($golfer);
    $other = $this->postJson('/api/unplanned-sessions', setupFor(PracticeGround::first(), ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$other}/start")->assertOk();

    $this->putJson("/api/practice-sessions/{$other}/snapshot", ['revision' => 1, 'status' => 'in_progress', 'items' => [itemUpload($flag, score: 7)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items.0.id' => 'That Session Item isn’t in this Practice Session.']);
    $this->putJson("/api/practice-sessions/{$other}/snapshot", ['revision' => 1, 'status' => 'in_progress', 'items' => [itemUpload(liveItem($other, 'Warm-up'), score: 1)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items.0.score' => 'Only a Game has a score.']);
    $this->putJson("/api/practice-sessions/{$other}/snapshot", ['revision' => 1, 'status' => 'in_progress', 'items' => [itemUpload(liveItem($other, 'Flag A'), score: 7, setbacks: 1)]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['items.0.setbacks' => 'Only a timed Game has setbacks.']);

    expect(liveItem($other, 'Flag A'))->toMatchArray(['started_at' => null, 'score' => null]);
});

it('hides another golfer\'s Practice Session from uploads', function () {
    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());
            $id = startedSession($golfer);
            app(CurrentGolfer::class)->set($golfer);

            return PracticeSession::find($id);
        },
        function (PracticeSession $session) {
            $item = $session->newQueryWithoutScopes()->find($session->id)->items()->withoutGlobalScopes()->where('kind', 'game')->first();

            return [
                test()->putJson("/api/practice-sessions/{$session->id}/snapshot", [
                    'revision' => 1,
                    'status' => 'abandoned',
                    'items' => [itemUpload(['id' => $item->id], score: 7)],
                ]),
            ];
        },
    );
});

it('offers the Practice Session in progress for the phone to resume', function () {
    $golfer = golfer();
    $id = startedSession($golfer);

    $this->getJson('/api/unplanned-sessions/setup')->assertOk()->assertJsonPath('in_progress_id', $id);

    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => []])->assertOk();
    $this->getJson('/api/unplanned-sessions/setup')->assertJsonPath('in_progress_id', null);
});

it('ignores an upload with an older snapshot revision than the one it holds', function () {
    $id = startedSession(golfer());
    $flag = liveItem($id, 'Flag A');
    $fairway = liveItem($id, 'Fairway A');

    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 5, 'status' => 'in_progress', 'items' => [itemUpload($flag, score: 7)]])
        ->assertOk()->assertJsonPath('snapshot_revision', 5);

    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 4,
        'status' => 'abandoned',
        'items' => [itemUpload($flag, score: 3), itemUpload($fairway, score: 2)],
    ])->assertOk()->assertJsonPath('status', 'in_progress')->assertJsonPath('snapshot_revision', 5);

    expect(liveItem($id, 'Flag A')['score'])->toBe(7)
        ->and(liveItem($id, 'Fairway A')['score'])->toBeNull();
});
