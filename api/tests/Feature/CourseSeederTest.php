<?php

use Database\Seeders\CourseSeeder;

/**
 * Every Course on Admin › Courses, read page by page, keyed by name and area.
 *
 * @return array<string, array<string, mixed>>
 */
function listedCourses(): array
{
    $courses = [];
    $page = 1;
    do {
        $props = test()->get("/admin/courses?page={$page}")->inertiaProps('courses');
        foreach ($props['data'] as $course) {
            $courses["{$course['name']}|{$course['area']}"] = $course;
        }
        $page++;
    } while ($page <= $props['last_page']);

    return $courses;
}

it('seeds every course on GolfRSA\'s list with its area and White, Blue and Red Tees of its holes and no par', function () {
    $this->seed(CourseSeeder::class);

    $courses = $this->actingAs(admin())->get('/admin/courses')->assertOk();
    expect($courses->inertiaProps('courses.total'))->toBe(413);

    $listed = listedCourses();
    $rows = array_map(str_getcsv(...), array_slice(file(base_path('database/data/courses.csv'), FILE_IGNORE_NEW_LINES), 1));
    expect($listed)->toHaveCount(413);
    foreach ($rows as [$name, $area, $holes]) {
        $tees = collect($listed["{$name}|{$area}"]['tees'])->map(fn (array $tee) => [$tee['name'], $tee['holes'], $tee['par']])->all();
        expect($tees)->toBe([['White', (int) $holes, null], ['Blue', (int) $holes, null], ['Red', (int) $holes, null]]);
    }
    expect($listed['Hermanus|Western Cape']['tees'][0]['holes'])->toBe(18);
});

it('adds and changes nothing when it runs again', function () {
    $this->seed(CourseSeeder::class);
    $this->actingAs(admin());
    $before = listedCourses();

    $this->seed(CourseSeeder::class);

    expect(listedCourses())->toBe($before);
});

it('leaves a seeded course an admin changed as the admin left it', function () {
    $this->seed(CourseSeeder::class);
    $this->actingAs(admin());
    $akasia = listedCourses()['Akasia|Gauteng'];

    $this->put("/admin/courses/{$akasia['id']}", [
        'name' => 'Akasia',
        'area' => 'Pretoria',
        'tees' => [['id' => $akasia['tees'][0]['id'], 'name' => 'Championship', 'holes' => 18, 'par' => 72]],
    ])->assertSessionHasNoErrors();
    $this->seed(CourseSeeder::class);

    $listed = listedCourses();
    expect($listed['Akasia|Pretoria']['tees'])->toBe([['id' => $akasia['tees'][0]['id'], 'name' => 'Championship', 'holes' => 18, 'par' => 72]]);
    // The name and area no longer match the list, so the seeder adds it again, as #64 accepts.
    expect($listed)->toHaveKey('Akasia|Gauteng')->toHaveCount(414);
});
