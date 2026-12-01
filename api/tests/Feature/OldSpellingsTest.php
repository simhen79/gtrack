<?php

it('lists each course name typed on old Rounds once, ignoring case and spaces at the ends, with its Rounds and golfers, most Rounds first', function () {
    $ann = golfer();
    $ben = golfer();
    oldRound($ann, ['course_name' => 'Royal Jhb']);
    oldRound($ann, ['course_name' => 'royal jhb ']);
    oldRound($ben, ['course_name' => ' Royal JHB']);
    oldRound($ben, ['course_name' => 'Houghton']);
    oldRound($ann, ['course_name' => 'Glendower']);
    oldRound($ann, ['course_name' => 'Glendower']);
    $this->actingAs($ann);
    enterRound(['new_baseline' => 'On the list']);

    $this->actingAs(admin())->get('/admin/courses')->assertInertia(fn ($page) => $page
        ->has('spellings', 3)
        ->where('spellings.0.rounds', 3)
        ->where('spellings.0.golfers', 2)
        ->where('spellings.0.spelling', fn (string $spelling) => strtolower($spelling) === 'royal jhb')
        ->where('spellings.1', ['spelling' => 'Glendower', 'rounds' => 2, 'golfers' => 1, 'guess' => null])
        ->where('spellings.2', ['spelling' => 'Houghton', 'rounds' => 1, 'golfers' => 1, 'guess' => null])
        // A guess at the Course it means: one whose name starts with the spelling's first word.
        ->where('spellings.0.guess.name', 'Royal Johannesburg East'));
});

it('maps a spelling onto a Course for every golfer\'s Rounds, keeping their typed tees, and takes it off the list', function () {
    $ann = golfer();
    $ben = golfer();
    oldRound($ann, ['course_name' => 'Royal Jhb', 'tees' => 'Blue', 'played_on' => '2026-10-02']);
    oldRound($ben, ['course_name' => 'royal jhb ', 'tees' => 'Back', 'played_on' => '2026-10-02']);
    oldRound($ben, ['course_name' => 'Houghton', 'played_on' => '2026-10-01']);
    $course = course();

    $this->actingAs(admin())
        ->post('/admin/courses/spellings', ['spelling' => 'ROYAL JHB', 'course_id' => $course->id])
        ->assertSessionHasNoErrors();

    $this->get('/admin/courses')->assertInertia(fn ($page) => $page
        ->where('spellings', [['spelling' => 'Houghton', 'rounds' => 1, 'golfers' => 1, 'guess' => null]]));
    foreach ([[$ann, 'Blue'], [$ben, 'Back']] as [$golfer, $tees]) {
        $this->actingAs($golfer)->get('/rounds')->assertInertia(fn ($page) => $page
            ->where('rounds.0.course_name', 'Royal Johannesburg East')
            ->where('rounds.0.course.id', $course->id)
            ->where('rounds.0.tee', null)
            ->where('rounds.0.tees', $tees));
    }

    // "Add a Course" on a spelling opens the flyout on it, then adds the Course and maps the spelling onto it in one save.
    $this->actingAs(admin())->get('/admin/courses/create?spelling=Houghton')->assertInertia(fn ($page) => $page
        ->where('adding', true)
        ->where('spelling', 'Houghton'));
    $this->post('/admin/courses', [
        'name' => 'Houghton', 'area' => 'Gauteng', 'tees' => [['name' => 'White', 'holes' => 18, 'par' => 72]], 'spelling' => 'Houghton',
    ])->assertSessionHasNoErrors();
    $this->get('/admin/courses')->assertInertia(fn ($page) => $page->where('spellings', []));
    $this->actingAs($ben)->get('/rounds')->assertInertia(fn ($page) => $page->where('rounds.1.course.name', 'Houghton'));
});
