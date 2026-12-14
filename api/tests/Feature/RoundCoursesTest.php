<?php

use Illuminate\Support\Facades\Notification;

it('offers the Courses with a word in their name or area starting with what\'s typed, once two letters are typed, at most 50', function () {
    $houghton = course('Houghton', 'Gauteng', ['White' => [18, 72], 'Red' => [18, null]]);
    course('Royal Johannesburg East', 'Gauteng');
    course('Kensington', 'Gauteng');
    course('Humewood', 'Eastern Cape');
    foreach (range(1, 55) as $n) {
        course("Hout Bay {$n}", 'Western Cape');
    }
    $this->actingAs(golfer());

    expect($this->getJson('/courses?search=ho')->assertOk()->json())->toHaveCount(50)
        ->and($this->getJson('/courses?search=hou')->json('0'))->toBe([
            'id' => $houghton->id,
            'name' => 'Houghton',
            'area' => 'Gauteng',
            'tees' => [
                ['id' => teeId($houghton, 'White'), 'name' => 'White', 'holes' => 18, 'par' => 72],
                ['id' => teeId($houghton, 'Red'), 'name' => 'Red', 'holes' => 18, 'par' => null],
            ],
        ])
        ->and(collect($this->getJson('/courses?search=jo')->json())->pluck('name')->all())->toBe(['Royal Johannesburg East'])
        ->and(collect($this->getJson('/courses?search=eastern')->json())->pluck('name')->all())->toBe(['Humewood'])
        ->and(collect($this->getJson('/courses?search=ast')->json())->pluck('name')->all())->toBe([])
        ->and($this->getJson('/courses?search=h')->json())->toBe([]);

    Notification::fake();
    $token = phoneToken(golfer());
    expect(collect(fromPhone($token)->getJson('/api/courses?search=jo')->assertOk()->json())->pluck('name')->all())->toBe(['Royal Johannesburg East']);
});

it('refuses a Round with no Course, or a course name that matches none, under the Course field', function () {
    $this->actingAs(golfer())
        ->post('/rounds', roundFields(['new_baseline' => 'Scratch', 'course_id' => null, 'course_tee_id' => null]))
        ->assertSessionHasErrors(['course_id' => 'Pick a Course.']);

    $this->post('/rounds', roundFields(['new_baseline' => 'Scratch', 'course_id' => null, 'course_tee_id' => null, 'course_name' => ' Nowhere Links ']))
        ->assertSessionHasErrors(['course_id' => 'No Course matches “Nowhere Links”. Only an admin adds Courses.']);

    $this->get('/rounds')->assertInertia(fn ($page) => $page->has('rounds', 0));
});

it('offers only the picked Course\'s Tees, each with its holes and par, and keeps the holes and par the golfer set', function () {
    $short = course('Kensington', 'Gauteng', ['Yellow' => [9, 36], 'Red' => [9, null]]);
    $this->actingAs(golfer());
    $id = enterRound(['course_id' => $short->id, 'course_tee_id' => teeId($short, 'Red'), 'holes' => 18, 'par' => 70]);

    $this->get("/rounds/{$id}/edit")->assertInertia(fn ($page) => $page
        ->where('round.course.tees', [
            ['id' => teeId($short, 'Yellow'), 'name' => 'Yellow', 'holes' => 9, 'par' => 36],
            ['id' => teeId($short, 'Red'), 'name' => 'Red', 'holes' => 9, 'par' => null],
        ])
        ->where('round.course_tee_id', teeId($short, 'Red'))
        ->where('round.holes', 18)
        ->where('round.par', 70));
});

it('gives a Round saved on a Course and Tee its Course and Tee, on the Rounds page and in Edit Round', function () {
    $course = course();
    $this->actingAs(golfer());
    $id = enterRound(['course_id' => $course->id, 'course_tee_id' => teeId($course, 'Blue')]);

    $this->get('/rounds')->assertInertia(fn ($page) => $page
        ->where('rounds.0.course_name', 'Royal Johannesburg East')
        ->where('rounds.0.course', ['id' => $course->id, 'name' => 'Royal Johannesburg East', 'area' => 'Gauteng'])
        ->where('rounds.0.tee', ['id' => teeId($course, 'Blue'), 'name' => 'Blue']));
    $this->get("/rounds/{$id}/edit")->assertInertia(fn ($page) => $page
        ->where('round.course.id', $course->id)
        ->where('round.course.name', 'Royal Johannesburg East')
        ->where('round.course.area', 'Gauteng')
        ->where('round.course_tee_id', teeId($course, 'Blue')));
});

it('pre-fills a new Round\'s Course and Tee from the last Round on a Course, and leaves them empty after an old Round', function () {
    $course = course();
    $this->actingAs($golfer = golfer());
    enterRound(['played_on' => '2026-11-01', 'course_tee_id' => teeId($course, 'Blue')]);

    $this->get('/rounds/create')->assertInertia(fn ($page) => $page
        ->where('round.course.id', $course->id)
        ->where('round.course_name', 'Royal Johannesburg East')
        ->where('round.course_tee_id', teeId($course, 'Blue')));

    oldRound($golfer, ['played_on' => '2026-11-08', 'course_name' => 'Royal Jhb East', 'tees' => 'Blue']);

    $this->get('/rounds/create')->assertInertia(fn ($page) => $page
        ->where('round.course', null)
        ->where('round.course_name', '')
        ->where('round.course_tee_id', null));
});

it('refuses a Tee from another Course under Tees', function () {
    $other = course('Houghton', 'Gauteng', ['Black' => [18, 72]]);

    $this->actingAs(golfer())
        ->post('/rounds', roundFields(['new_baseline' => 'Scratch', 'course_tee_id' => teeId($other, 'Black')]))
        ->assertSessionHasErrors(['course_tee_id' => 'Pick one of this Course’s Tees.']);
});

it('makes the golfer pick a Course to save an old Round that has none', function () {
    $this->actingAs($golfer = golfer());
    $round = oldRound($golfer, ['course_name' => 'Royal Jhb East', 'tees' => 'Blue']);

    $this->get("/rounds/{$round->id}/edit")->assertInertia(fn ($page) => $page
        ->where('round.course', null)
        ->where('round.course_name', 'Royal Jhb East'));
    $this->put("/rounds/{$round->id}", roundFields(['baseline_id' => $round->baseline_id, 'course_id' => null, 'course_tee_id' => null, 'course_name' => 'Royal Jhb East']))
        ->assertSessionHasErrors(['course_id' => 'No Course matches “Royal Jhb East”. Only an admin adds Courses.']);

    $this->put("/rounds/{$round->id}", roundFields(['baseline_id' => $round->baseline_id]))->assertSessionHasNoErrors();
    $this->get('/rounds')->assertInertia(fn ($page) => $page
        ->where('rounds.0.course_name', 'Royal Johannesburg East')
        ->where('rounds.0.tee.name', 'White'));
});

it('asks the golfer to pick a Course from the list when they typed its name without picking it', function () {
    course('Glendower', 'Gauteng');
    $this->actingAs($golfer = golfer());
    $round = oldRound($golfer, ['course_name' => 'Glendower']);

    $this->put("/rounds/{$round->id}", roundFields(['baseline_id' => $round->baseline_id, 'course_id' => null, 'course_tee_id' => null, 'course_name' => 'glendower ']))
        ->assertSessionHasErrors(['course_id' => 'Pick “glendower” from the list.']);
});
