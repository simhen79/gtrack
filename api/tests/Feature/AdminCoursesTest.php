<?php

use App\Models\Course;

/**
 * A Course as its flyout saves it.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function courseFields(array $overrides = []): array
{
    return [
        'name' => 'Glendower',
        'area' => 'Edenvale',
        'tees' => [['name' => 'Blue', 'holes' => 18, 'par' => 72], ['name' => 'Red', 'holes' => 18, 'par' => null]],
        'spelling' => null,
        ...$overrides,
    ];
}

it('refuses Admin › Courses and its endpoints to a golfer without courses.manage, and opens it for an admin', function () {
    $course = course();
    $this->actingAs(golfer());

    $this->get('/admin/courses')->assertForbidden();
    $this->post('/admin/courses', courseFields())->assertForbidden();
    $this->put("/admin/courses/{$course->id}", courseFields())->assertForbidden();
    $this->delete("/admin/courses/{$course->id}")->assertForbidden();
    $this->post('/admin/courses/spellings', ['spelling' => 'Royal Jhb', 'course_id' => $course->id])->assertForbidden();

    $this->actingAs(admin())->get('/admin/courses')->assertInertia(fn ($page) => $page
        ->component('admin/courses')
        ->where('courses.data.0.name', 'Royal Johannesburg East'));
});

it('adds a Course that golfers can then find and pick, needing a name, an area and Tees of 9 or 18 holes', function () {
    $this->actingAs(admin())
        ->post('/admin/courses', ['name' => ' ', 'area' => '', 'tees' => [['name' => '', 'holes' => 12, 'par' => null]]])
        ->assertSessionHasErrors([
            'name' => 'Give the Course a name.',
            'area' => 'Give the Course its town or area.',
            'tees.0.name' => 'Name this Tee.',
            'tees.0.holes' => 'Pick 9 or 18 holes.',
        ]);

    $this->post('/admin/courses', courseFields())->assertSessionHasNoErrors();

    $this->actingAs(golfer());
    $found = $this->getJson('/courses?search=glen')->json('0');
    expect($found['area'])->toBe('Edenvale')
        ->and(collect($found['tees'])->map(fn ($tee) => [$tee['name'], $tee['holes'], $tee['par']])->all())->toBe([['Blue', 18, 72], ['Red', 18, null]]);
    enterRound(['course_id' => $found['id'], 'course_tee_id' => $found['tees'][1]['id']]);
    $this->get('/rounds')->assertInertia(fn ($page) => $page->where('rounds.0.course_name', 'Glendower'));
});

it('refuses a second Course with the same name in the same area under Name', function () {
    course('Glendower', 'Edenvale');
    $this->actingAs(admin());

    $this->post('/admin/courses', courseFields())
        ->assertSessionHasErrors(['name' => 'There’s already a Course with this name in Edenvale.']);
    $this->post('/admin/courses', courseFields(['area' => 'Gauteng']))->assertSessionHasNoErrors();
});

it('refuses two Tees with the same name on one Course under the second one\'s name', function () {
    $this->actingAs(admin())
        ->post('/admin/courses', courseFields(['tees' => [
            ['name' => 'Blue', 'holes' => 18, 'par' => 72],
            ['name' => 'Red', 'holes' => 18, 'par' => 72],
            ['name' => 'blue ', 'holes' => 9, 'par' => 36],
        ]]))
        ->assertSessionHasErrors(['tees.2.name' => 'This Course already has a blue Tee.'])
        ->assertSessionDoesntHaveErrors(['tees.0.name']);
});

it('shows a changed Course\'s name on its Rounds, and leaves their holes and par alone when a Tee changes', function () {
    $course = course('Glendower', 'Edenvale', ['Blue' => [18, 72]]);
    $golfer = golfer();
    $this->actingAs($golfer);
    $id = enterRound(['course_id' => $course->id, 'course_tee_id' => teeId($course, 'Blue'), 'holes' => 18, 'par' => 72]);

    $this->actingAs(admin())->put("/admin/courses/{$course->id}", courseFields([
        'name' => 'Glendower Country Club',
        'area' => 'Gauteng',
        'tees' => [['id' => teeId($course, 'Blue'), 'name' => 'Medal', 'holes' => 9, 'par' => 35]],
    ]))->assertSessionHasNoErrors();

    $this->actingAs($golfer)->get('/rounds')->assertInertia(fn ($page) => $page
        ->where('rounds.0.course_name', 'Glendower Country Club')
        ->where('rounds.0.course.area', 'Gauteng')
        ->where('rounds.0.tee.name', 'Medal')
        ->where('rounds.0.holes', 18));
    $this->get("/rounds/{$id}/edit")->assertInertia(fn ($page) => $page->where('round.par', 72));
});

it('refuses to delete a Course or a Tee that a Round uses, saying how many Rounds use it, and deletes them once none do', function () {
    $course = course('Glendower', 'Edenvale', ['Blue' => [18, 72], 'Red' => [18, 72], 'Gold' => [18, 72]]);
    foreach ([golfer(), golfer()] as $golfer) {
        $this->actingAs($golfer);
        enterRound(['course_id' => $course->id, 'course_tee_id' => teeId($course, 'Red')]);
    }
    $this->actingAs(admin());
    $blue = ['id' => teeId($course, 'Blue'), 'name' => 'Blue', 'holes' => 18, 'par' => 72];

    $this->delete("/admin/courses/{$course->id}")
        ->assertSessionHasErrors(['course' => '2 Rounds use this Course, so it can’t be deleted.']);
    $this->put("/admin/courses/{$course->id}", courseFields(['tees' => [$blue]]))
        ->assertSessionHasErrors(['tees' => '2 Rounds use the Red Tee, so it can’t be removed.']);
    $this->put("/admin/courses/{$course->id}", courseFields(['tees' => [$blue, ['id' => teeId($course, 'Red'), 'name' => 'Red', 'holes' => 18, 'par' => 72]]]))
        ->assertSessionHasNoErrors();
    expect($this->get('/admin/courses?search=glen')->inertiaProps('courses.data.0.tees'))->toHaveCount(2);

    $unused = course('Glendower', 'Gauteng');
    $this->delete("/admin/courses/{$unused->id}")->assertSessionHasNoErrors();
    $this->get('/admin/courses?search=glen')->assertInertia(fn ($page) => $page
        ->has('courses.data', 1)
        ->where('courses.data.0.area', 'Edenvale'));
});

it('searches the Courses tab by the start of words in names and areas, a page at a time', function () {
    course('Royal Johannesburg East', 'Gauteng');
    course('Humewood', 'Eastern Cape');
    course('Kensington', 'Gauteng');
    foreach (range(1, 55) as $n) {
        Course::create(['name' => sprintf('Course %02d', $n), 'area' => 'Free State']);
    }
    $this->actingAs(admin());

    $this->get('/admin/courses?search=jo')->assertInertia(fn ($page) => $page
        ->where('search', 'jo')
        ->has('courses.data', 1)
        ->where('courses.data.0.name', 'Royal Johannesburg East'));
    $this->get('/admin/courses?search=east')->assertInertia(fn ($page) => $page
        ->where('courses.data.0.name', 'Humewood')
        ->where('courses.data.1.name', 'Royal Johannesburg East')
        ->has('courses.data', 2));
    $this->get('/admin/courses?search=free&page=2')->assertInertia(fn ($page) => $page
        ->where('courses.total', 55)
        ->where('courses.last_page', 2)
        ->has('courses.data', 5)
        ->where('courses.data.0.name', 'Course 51'));
});
