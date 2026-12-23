<?php

use App\Auth\CurrentGolfer;
use App\Models\PracticeSession;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('shows a Practice Session in progress on the web with its uploaded scores, read-only', function () {
    $id = startedSession(golfer());
    $this->putJson("/api/practice-sessions/{$id}/snapshot", [
        'revision' => 1,
        'status' => 'in_progress',
        'items' => [itemUpload(liveItem($id, 'Warm-up')), itemUpload(liveItem($id, 'Flag A'), score: 7)],
    ])->assertOk();

    $this->get('/')->assertInertia(fn (Assert $page) => $page
        ->component('home')
        ->where('next_session.id', $id)
        ->where('next_session.practice_ground_name', 'Home club'));

    $this->get("/practice-sessions/{$id}")->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/show')
        ->where('practice_session.status', 'in_progress')
        ->where('practice_session.items.0.name', 'Warm-up')
        ->whereNot('practice_session.items.0.started_at', null)
        ->where('practice_session.items.1.name', 'Flag A')
        ->where('practice_session.items.1.score', 7)
        ->where('practice_session.items.2.name', 'Fairway A')
        ->where('practice_session.items.2.score', null));
});

it('abandons a Practice Session in progress from the web, so a lost phone doesn\'t block a new one', function () {
    $id = startedSession(golfer());
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'in_progress', 'items' => [itemUpload(liveItem($id, 'Flag A'), score: 7)]])->assertOk();

    $this->followingRedirects()->post("/practice-sessions/{$id}/abandon")->assertInertia(fn (Assert $page) => $page
        ->component('practice-sessions/show')
        ->hasFlash('toast.title', 'Practice Session abandoned')
        ->where('practice_session.status', 'abandoned')
        ->where('practice_session.items.1.score', 7));
    $this->get('/')->assertInertia(fn (Assert $page) => $page->where('next_session', null));
    $this->getJson('/api/unplanned-sessions/setup')->assertJsonPath('in_progress_id', null);

    // The lost phone's later upload changes nothing.
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 2, 'status' => 'in_progress', 'items' => [itemUpload(liveItem($id, 'Fairway A'), score: 2)]])
        ->assertOk()->assertJsonPath('status', 'abandoned');
    expect(liveItem($id, 'Fairway A')['score'])->toBeNull();
});

it('abandons only a Practice Session in progress', function () {
    $id = startedSession(golfer());
    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => 'abandoned', 'items' => []])->assertOk();

    $this->from("/practice-sessions/{$id}")->post("/practice-sessions/{$id}/abandon")
        ->assertRedirect("/practice-sessions/{$id}")
        ->assertSessionHasErrors(['practice_session' => 'This Practice Session isn’t in progress.']);
});

it('hides another golfer\'s Practice Session in progress on the web', function () {
    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());
            $id = startedSession($golfer);
            app(CurrentGolfer::class)->set($golfer);

            return PracticeSession::find($id);
        },
        fn (PracticeSession $session) => [
            test()->get("/practice-sessions/{$session->id}"),
            test()->post("/practice-sessions/{$session->id}/abandon"),
        ],
    );
});

it('doesn\'t show another golfer\'s Practice Session in progress on Home', function () {
    startedSession(golfer());

    $this->actingAs(golfer())->get('/')->assertInertia(fn (Assert $page) => $page->where('next_session', null));
});
