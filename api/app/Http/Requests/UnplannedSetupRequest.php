<?php

namespace App\Http\Requests;

use App\Models\PracticeGround;
use App\Practice\Setup;
use App\Practice\Split;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** The setup for an Unplanned Session: one of the golfer's Practice Grounds, minutes, the Facilities on hand and a range ball cap. */
class UnplannedSetupRequest extends FormRequest
{
    private ?PracticeGround $ground = null;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'practice_ground_id' => ['required', 'uuid'],
            'minutes' => ['required', 'integer', 'between:20,120', 'multiple_of:'.Split::STEP_MINUTES],
            'facility_ids' => ['required', 'array', 'min:1'],
            'facility_ids.*' => ['distinct', 'uuid'],
            'ball_cap' => ['nullable', 'integer', 'between:1,500'],
            // Generating needs the phone's id for the request, so a repeat finds the same Generation.
            'request_id' => [$this->isMethod('post') ? 'required' : 'nullable', 'uuid'],
        ];
    }

    /**
     * The Practice Ground must be one of the golfer's on their list, and today's Facilities ones it has.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $this->ground = PracticeGround::with(PracticeGround::WITH)->whereNull('archived_at')->find($this->input('practice_ground_id'));
            if ($this->ground === null) {
                $validator->errors()->add('practice_ground_id', 'Pick one of your Practice Grounds.');
            } elseif (collect($this->input('facility_ids'))->diff($this->ground->facilities->pluck('id'))->isNotEmpty()) {
                $validator->errors()->add('facility_ids', 'Pick only Facilities this Practice Ground has.');
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'facility_ids.required' => 'Pick at least one Facility on hand today.',
            'facility_ids.min' => 'Pick at least one Facility on hand today.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'practice_ground_id' => 'Practice Ground',
            'facility_ids' => 'Facilities',
            'ball_cap' => 'range ball cap',
        ];
    }

    /**
     * What a Generation keeps to make the setup again in its job.
     *
     * @return array{practice_ground_id: string, minutes: int, facility_ids: list<string>, ball_cap: int|null}
     */
    public function generationInput(): array
    {
        return [
            'practice_ground_id' => $this->ground->id,
            'minutes' => $this->integer('minutes'),
            'facility_ids' => array_values($this->input('facility_ids')),
            'ball_cap' => $this->filled('ball_cap') ? $this->integer('ball_cap') : null,
        ];
    }

    public function setup(): Setup
    {
        return Setup::of($this->ground, $this->integer('minutes'), $this->input('facility_ids'), $this->filled('ball_cap') ? $this->integer('ball_cap') : null);
    }
}
