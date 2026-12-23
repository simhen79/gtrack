<?php

namespace App\Http\Requests;

use App\Models\Baseline;
use App\Models\Course;
use App\Models\Round;
use App\Models\RoundStats;
use App\Models\SgBand;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class RoundRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $sg = ['required', 'decimal:0,2', 'between:-99.99,99.99'];

        return [
            'played_on' => ['required', 'date'],
            'course_id' => ['required', Rule::exists('courses', 'id')],
            'course_tee_id' => ['nullable', Rule::exists('course_tees', 'id')->where('course_id', $this->input('course_id'))],
            'holes' => ['required', 'integer', Rule::in([9, 18])],
            'par' => ['nullable', 'integer', 'between:27,80'],
            'score' => ['required', 'integer', 'between:18,250'],
            'handicap_index' => ['required', 'decimal:0,1', 'between:-10,54'],
            'course_handicap' => ['required', 'integer', 'between:-20,80'],
            'baseline_id' => ['required', 'string', Rule::exists('baselines', 'id'), $this->pickable(...)],
            ...array_fill_keys(Round::SG_FIELDS, $sg),
            'stats' => ['nullable', 'array:'.implode(',', RoundStats::FIELDS)],
            ...collect(RoundStats::FIELDS)->mapWithKeys(fn (string $field) => ["stats.{$field}" => [
                'nullable', 'integer', 'min:0', str_ends_with($field, '_percent') ? 'max:100' : 'max:99',
            ]])->all(),
            'bands' => ['nullable', 'array'],
            'bands.*' => ['nullable', 'decimal:0,2', 'between:-99.99,99.99'],
        ];
    }

    /** A retired Baseline can't be picked, though a Round already on it keeps it when edited. */
    private function pickable(string $attribute, mixed $value, Closure $fail): void
    {
        $baseline = Baseline::find($value);
        /** @var Round|null $round */
        $round = $this->route('round');

        if ($baseline && ! $baseline->isPickable() && $baseline->id !== $round?->baseline_id) {
            $fail("{$baseline->name} is retired. Pick another Baseline.");
        }
    }

    /**
     * Once any band of Approach or Putting is entered, that SG Category's total is
     * the sum of its bands, whatever total was typed. Blank bands count as 0.
     */
    protected function prepareForValidation(): void
    {
        $entered = array_filter((array) $this->input('bands', []), fn ($value) => $value !== null);
        $categories = SgBand::whereIn('id', array_keys($entered))->pluck('sg_category', 'id');

        foreach ($categories->unique() as $category) {
            $hundredths = $categories->filter(fn ($bandCategory) => $bandCategory === $category)
                ->keys()
                ->sum(fn (string $bandId) => (int) round((float) $entered[$bandId] * 100));

            $this->merge(["sg_{$category->value}" => number_format($hundredths / 100, 2, '.', '')]);
        }
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            $unknown = array_diff(array_keys((array) $this->input('bands', [])), SgBand::pluck('id')->all());

            if ($unknown !== []) {
                $validator->errors()->add('bands', 'That distance band doesn’t exist.');
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        // The Course field posts what was typed in it as course_name, so a refusal can say what matched nothing.
        $typed = trim((string) $this->input('course_name'));
        $noCourse = match (true) {
            $typed === '' => 'Pick a Course.',
            // Such as an old Round's course name that is a Course's name too.
            Course::where('name', $typed)->exists() => "Pick “{$typed}” from the list.",
            default => "No Course matches “{$typed}”. Only an admin adds Courses.",
        };

        return [
            'course_id.required' => $noCourse,
            'course_id.exists' => $noCourse,
            'course_tee_id.exists' => 'Pick one of this Course’s Tees.',
            'baseline_id.required' => 'Pick a Baseline.',
            'baseline_id.exists' => 'Pick a Baseline from the list.',
            'stats.*.min' => ':Attribute can’t be negative.',
            'stats.*_percent.max' => ':Attribute can’t be more than 100%.',
            'stats.*.max' => ':Attribute can’t be more than :max.',
        ];
    }

    /**
     * Name each field as the golfer sees it, so a refusal says what's missing.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'played_on' => 'date',
            'course_id' => 'Course',
            'course_tee_id' => 'Tee',
            'score' => 'Score',
            'handicap_index' => 'Handicap Index',
            'course_handicap' => 'Course Handicap',
            'baseline_id' => 'Baseline',
            'sg_off_the_tee' => 'Off the Tee',
            'sg_approach' => 'Approach',
            'sg_short_game' => 'Short Game',
            'sg_putting' => 'Putting',
            'stats.fairways_hit_percent' => 'fairways hit',
            'stats.fairways_missed_left_percent' => 'fairways missed left',
            'stats.fairways_missed_right_percent' => 'fairways missed right',
            'stats.penalties' => 'penalties',
            'stats.greens_in_regulation_percent' => 'Greens in Regulation',
            'stats.approach_miss_long_percent' => 'Approach misses long',
            'stats.approach_miss_short_percent' => 'Approach misses short',
            'stats.approach_miss_left_percent' => 'Approach misses left',
            'stats.approach_miss_right_percent' => 'Approach misses right',
            'stats.up_and_downs_percent' => 'up and downs',
            'stats.sand_saves_percent' => 'sand saves',
        ];
    }
}
