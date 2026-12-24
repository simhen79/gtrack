<?php

use App\Auth\CurrentGolfer;
use App\Models\PracticeSession;
use App\Models\User;

/** Ends the started Practice Session as the phone's final upload does. */
function endSession(string $id, string $status): void
{
    $items = $status === 'completed'
        ? [itemUpload(liveItem($id, 'Warm-up')), itemUpload(liveItem($id, 'Flag A'), score: 7), itemUpload(liveItem($id, 'Fairway A'), score: 18)]
        : [];
    test()->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 1, 'status' => $status, 'items' => $items])
        ->assertOk()->assertJsonPath('status', $status);
}

it('saves a Session Note on a completed or abandoned Practice Session and returns it with the session', function (string $status) {
    $id = startedSession(golfer());
    endSession($id, $status);

    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Hold the finish on the wedges.'])
        ->assertOk()->assertJsonPath('session_note', 'Hold the finish on the wedges.');

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('session_note', 'Hold the finish on the wedges.');
})->with(['completed', 'abandoned']);

it('refuses a Session Note on a planned or in-progress Practice Session, and stores nothing', function () {
    $golfer = golfer();
    $id = startedSession($golfer);
    $planned = generateSession($this, setupFor(groundWith($golfer, ['range_bay']), ['minutes' => 20]))->json('id');

    foreach ([$id, $planned] as $session) {
        $this->putJson("/api/practice-sessions/{$session}/note", ['session_note' => 'Too soon.'])
            ->assertUnprocessable()->assertJsonValidationErrors(['session_note' => 'once the Practice Session is over']);
        $this->getJson("/api/practice-sessions/{$session}")->assertJsonPath('session_note', null);
    }
    expect($this->getJson("/api/practice-sessions/{$planned}")->json('status'))->toBe('planned')
        ->and($this->getJson("/api/practice-sessions/{$id}")->json('status'))->toBe('in_progress');
});

it('keeps the last save of a Session Note', function () {
    $id = startedSession(golfer());
    endSession($id, 'abandoned');
    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Grip pressure low.'])->assertOk();

    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Tempo, not grip, did it.'])->assertOk();

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('session_note', 'Tempo, not grip, did it.');
});

it('clears a Session Note saved empty or as whitespace', function (?string $empty) {
    $id = startedSession(golfer());
    endSession($id, 'completed');
    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Grip pressure low.'])->assertOk();

    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => $empty])
        ->assertOk()->assertJsonPath('session_note', null);

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('session_note', null);
})->with(['empty' => '', 'whitespace' => "  \n\t ", 'null' => null]);

it('stores a Session Note of 2,000 characters and refuses 2,001', function () {
    $id = startedSession(golfer());
    endSession($id, 'completed');

    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => str_repeat('a', 2000)])
        ->assertOk()->assertJsonPath('session_note', str_repeat('a', 2000));
    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => str_repeat('b', 2001)])
        ->assertUnprocessable()->assertJsonValidationErrors(['session_note' => '2000']);

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('session_note', str_repeat('a', 2000));
});

it('leaves the Session Note alone when an ended session\'s state is uploaded again', function () {
    $id = startedSession(golfer());
    endSession($id, 'abandoned');
    $this->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Hold the finish.'])->assertOk();

    $this->putJson("/api/practice-sessions/{$id}/snapshot", ['revision' => 2, 'status' => 'abandoned', 'items' => [], 'session_note' => 'Overwritten?'])
        ->assertOk();

    $this->getJson("/api/practice-sessions/{$id}")->assertJsonPath('session_note', 'Hold the finish.');
});

it('gives the Practice tab the most recent Session Note, with its session\'s date, or none', function () {
    $golfer = golfer();
    $this->travelTo('2026-12-18 09:00');
    $first = startedSession($golfer);
    $this->getJson('/api/weekly-plan')->assertOk()->assertJsonPath('latest_session_note', null);
    endSession($first, 'completed');
    $this->putJson("/api/practice-sessions/{$first}/note", ['session_note' => 'Low hands on the chips.'])->assertOk();

    $this->travelTo('2026-12-20 09:00');
    $ground = groundWith($golfer, ['range_bay']);
    $this->actingAs($golfer);
    $second = generateSession($this, setupFor($ground, ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$second}/start")->assertOk();
    endSession($second, 'abandoned');
    $this->putJson("/api/practice-sessions/{$second}/note", ['session_note' => 'Tempo, not grip.'])->assertOk();

    $this->travelTo('2026-12-22 09:00');
    $latest = generateSession($this, setupFor($ground, ['minutes' => 20]))->json('id');
    $this->postJson("/api/practice-sessions/{$latest}/start")->assertOk();
    endSession($latest, 'abandoned');

    $this->getJson('/api/weekly-plan')->assertOk()
        ->assertJsonPath('latest_session_note', ['session_note' => 'Tempo, not grip.', 'date' => '2026-12-20']);
});

it('keeps a golfer\'s Session Notes from other golfers', function () {
    assertGolferIsolation(
        function () {
            $golfer = User::find(app(CurrentGolfer::class)->id());
            $id = startedSession($golfer);
            endSession($id, 'completed');
            test()->putJson("/api/practice-sessions/{$id}/note", ['session_note' => 'Mine alone.'])->assertOk();
            app(CurrentGolfer::class)->set($golfer);

            return PracticeSession::find($id);
        },
        fn (PracticeSession $session) => [
            test()->putJson("/api/practice-sessions/{$session->id}/note", ['session_note' => 'Not yours.']),
        ],
    );

    $this->getJson('/api/weekly-plan')->assertOk()->assertJsonPath('latest_session_note', null);
});
