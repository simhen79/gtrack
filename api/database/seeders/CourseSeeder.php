<?php

namespace Database\Seeders;

use App\Models\Course;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * GolfRSA's club list, one Course per row, each with placeholder White, Blue and Red Tees of
 * the row's holes and no par. Runs once per environment; run again, it adds only the rows whose
 * name and area aren't on the list, so it never changes what an admin has since edited.
 */
class CourseSeeder extends Seeder
{
    public const TEES = ['White', 'Blue', 'Red'];

    public function run(): void
    {
        $rows = array_map(str_getcsv(...), array_slice(file(database_path('data/courses.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES), 1));

        DB::transaction(function () use ($rows) {
            foreach ($rows as [$name, $area, $holes]) {
                $course = Course::firstOrCreate(['name' => $name, 'area' => $area]);

                if ($course->wasRecentlyCreated) {
                    foreach (self::TEES as $position => $tee) {
                        $course->tees()->create(['position' => $position, 'name' => $tee, 'holes' => (int) $holes]);
                    }
                }
            }
        });
    }
}
