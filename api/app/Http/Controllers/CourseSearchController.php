<?php

namespace App\Http\Controllers;

use App\Data\CourseData;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** Round entry's Course field, on the web and the phone: the list covers the country, so it's searched here. */
class CourseSearchController extends Controller
{
    public const MAX_RESULTS = 50;

    /** @return Collection<int, CourseData> */
    public function index(Request $request): Collection
    {
        $search = trim((string) $request->query('search'));
        if (mb_strlen($search) < 2) {
            return collect();
        }

        return Course::with('tees')->search($search)->orderBy('name')->orderBy('area')
            ->limit(self::MAX_RESULTS)->get()
            ->map(CourseData::fromCourse(...));
    }
}
