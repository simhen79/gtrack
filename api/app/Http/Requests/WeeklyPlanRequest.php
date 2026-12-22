<?php

namespace App\Http\Requests;

use App\Enums\SgCategory;
use App\Models\PracticeGround;
use App\Models\Setting;
use App\Practice\Planner;
use App\Practice\Setup;
use App\Practice\Split;
use App\Practice\Visit;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A Weekly Plan's planned visits: at most one a day over the next 7 days, each with one of the golfer's
 * Practice Grounds, minutes, the Facilities on hand and, optionally, one or two picked SG Categories.
 */
class WeeklyPlanRequest extends FormRequest
{
    /** @var array<string, PracticeGround> */
    private array $grounds = [];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = Setting::today();

        return [
            'visits' => ['required', 'array', 'min:1', 'max:7'],
            'visits.*.date' => ['required', 'date_format:Y-m-d', 'distinct', 'after_or_equal:'.$today, 'before_or_equal:'.Planner::lastDay($today)],
            'visits.*.practice_ground_id' => ['required', 'uuid'],
            'visits.*.minutes' => ['required', 'integer', 'between:20,120', 'multiple_of:'.Split::STEP_MINUTES],
            'visits.*.facility_ids' => ['required', 'array', 'min:1'],
            'visits.*.facility_ids.*' => ['uuid'],
            'visits.*.sg_categories' => ['present', 'array', 'max:2'],
            'visits.*.sg_categories.*' => [Rule::enum(SgCategory::class)],
        ];
    }

    /**
     * Each visit's Practice Ground must be one of the golfer's on their list, and its Facilities ones it has.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $this->grounds = PracticeGround::with(PracticeGround::WITH)->whereNull('archived_at')
                ->whereIn('id', collect($this->input('visits'))->pluck('practice_ground_id'))->get()->keyBy('id')->all();
            foreach ($this->input('visits') as $index => $visit) {
                $ground = $this->grounds[$visit['practice_ground_id']] ?? null;
                if ($ground === null) {
                    $validator->errors()->add("visits.{$index}.practice_ground_id", 'Pick one of your Practice Grounds.');
                } elseif (collect($visit['facility_ids'])->diff($ground->facilities->pluck('id'))->isNotEmpty()) {
                    $validator->errors()->add("visits.{$index}.facility_ids", 'Pick only Facilities this Practice Ground has.');
                }
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'visits.required' => 'Add at least one visit.',
            'visits.*.date.after_or_equal' => 'Plan visits in the next 7 days.',
            'visits.*.date.before_or_equal' => 'Plan visits in the next 7 days.',
            'visits.*.date.distinct' => 'Plan one visit a day.',
            'visits.*.facility_ids.required' => 'Pick at least one Facility.',
            'visits.*.facility_ids.min' => 'Pick at least one Facility.',
            'visits.*.sg_categories.max' => 'Pick one or two SG Categories.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'visits.*.practice_ground_id' => 'Practice Ground',
            'visits.*.minutes' => 'minutes',
            'visits.*.facility_ids' => 'Facilities',
            'visits.*.sg_categories' => 'SG Categories',
        ];
    }

    /** @return list<Visit> in date order, as the request's indexes */
    public function visits(): array
    {
        return array_map(fn (array $visit) => new Visit(
            $visit['date'],
            Setup::of($this->grounds[$visit['practice_ground_id']], (int) $visit['minutes'], $visit['facility_ids'], null),
            $visit['sg_categories'] === [] ? null : array_map(SgCategory::from(...), array_values(array_unique($visit['sg_categories']))),
        ), $this->input('visits'));
    }
}
