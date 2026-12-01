<?php

namespace App\Http\Controllers\Admin;

use App\Data\CourseData;
use App\Data\OldSpellingData;
use App\Http\Controllers\Controller;
use App\Http\Requests\CourseRequest;
use App\Models\Course;
use App\Models\CourseTee;
use App\Models\Round;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CoursesController extends Controller
{
    public const PER_PAGE = 50;

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search'));

        return Inertia::render('admin/courses', [
            'search' => $search,
            'courses' => Course::with('tees')->search($search)->orderBy('name')->orderBy('area')
                ->paginate(self::PER_PAGE)->withQueryString()
                ->through(CourseData::fromCourse(...)),
            'spellings' => OldSpellingData::unmapped(),
            'adding' => $request->routeIs('admin.courses.create'),
            // "Add a Course" on Old spellings opens the flyout on that spelling.
            'spelling' => $request->query('spelling'),
        ]);
    }

    public function store(CourseRequest $request): RedirectResponse
    {
        $course = DB::transaction(function () use ($request) {
            $course = Course::create($request->safe()->only('name', 'area'));
            $this->saveTees($course, $request->validated('tees'));
            if ($request->filled('spelling')) {
                $this->moveSpelling($request->validated('spelling'), $course);
            }

            return $course;
        });
        $this->toast('Course added', $course->name);

        return back();
    }

    public function update(CourseRequest $request, Course $course): RedirectResponse
    {
        DB::transaction(function () use ($request, $course) {
            $course->update($request->safe()->only('name', 'area'));
            $this->saveTees($course, $request->validated('tees'));
        });
        $this->toast('Course saved', $course->name);

        return back();
    }

    public function destroy(Course $course): RedirectResponse
    {
        $rounds = Round::acrossGolfers()->where('course_id', $course->id)->count();
        if ($rounds > 0) {
            throw ValidationException::withMessages(['course' => self::roundsUse($rounds).' this Course, so it can’t be deleted.']);
        }

        $course->delete();
        $this->toast('Course deleted', $course->name);

        return back();
    }

    /**
     * Makes the Course's Tees the ones given, in order: a Tee with an id is changed, one without
     * is added, and one left out is deleted, unless a Round uses it. Changing a Tee leaves the
     * holes and par of Rounds played from it as they were saved.
     *
     * @param  array<int, array{id: ?string, name: string, holes: int, par: ?int}>  $tees
     */
    private function saveTees(Course $course, array $tees): void
    {
        $removed = $course->tees()->whereNotIn('id', array_filter(array_column($tees, 'id')))->get();
        foreach ($removed as $tee) {
            $rounds = Round::acrossGolfers()->where('course_tee_id', $tee->id)->count();
            if ($rounds > 0) {
                throw ValidationException::withMessages(['tees' => self::roundsUse($rounds)." the {$tee->name} Tee, so it can’t be removed."]);
            }
        }
        $course->tees()->whereKey($removed->modelKeys())->delete();

        // Out of the way first, so Tees can swap names without tripping the unique name.
        $course->tees()->update(['name' => DB::raw("CONCAT('~', id)")]);
        foreach (array_values($tees) as $position => $tee) {
            $attributes = ['position' => $position, 'name' => $tee['name'], 'holes' => $tee['holes'], 'par' => $tee['par'] ?? null];
            $tee['id'] === null
                ? $course->tees()->create($attributes)
                : CourseTee::whereKey($tee['id'])->update($attributes);
        }
    }

    public function mapSpelling(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'spelling' => ['required', 'string'],
            'course_id' => ['required', Rule::exists('courses', 'id')],
        ], ['course_id.*' => 'Pick a Course.']);

        $course = Course::findOrFail($validated['course_id']);
        $this->moveSpelling($validated['spelling'], $course);
        $this->toast('Rounds moved', "“{$validated['spelling']}” is now {$course->name}");

        return back();
    }

    /** Puts every golfer's Rounds typed with this spelling, in any case, on the Course. Their typed tees stay as text. */
    private function moveSpelling(string $spelling, Course $course): void
    {
        Round::acrossGolfers()->whereNull('course_id')
            ->whereRaw('LOWER(TRIM(course_name)) = ?', [mb_strtolower(trim($spelling))])
            ->update(['course_id' => $course->id]);
    }

    private static function roundsUse(int $rounds): string
    {
        return $rounds === 1 ? '1 Round uses' : "{$rounds} Rounds use";
    }
}
