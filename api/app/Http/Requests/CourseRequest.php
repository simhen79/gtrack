<?php

namespace App\Http\Requests;

use App\Models\Course;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** A Course as an admin saves it from its flyout, with all its Tees. */
class CourseRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Course|null $course */
        $course = $this->route('course');

        return [
            'name' => [
                'required', 'string', 'max:255',
                Rule::unique('courses')->where('area', (string) $this->input('area'))->ignore($course),
            ],
            'area' => ['required', 'string', 'max:255'],
            'tees' => ['required', 'array'],
            'tees.*.id' => ['nullable', Rule::exists('course_tees', 'id')->where('course_id', $course?->id)],
            'tees.*.name' => ['required', 'string', 'max:50'],
            'tees.*.holes' => ['required', 'integer', Rule::in([9, 18])],
            'tees.*.par' => ['nullable', 'integer', 'between:27,80'],
            // Adding a Course from Old spellings maps that spelling onto it too.
            'spelling' => [$course ? 'prohibited' : 'nullable', 'string'],
        ];
    }

    /** Names are trimmed, so " Blue" and "Blue" are the same Tee. */
    protected function prepareForValidation(): void
    {
        $trim = fn ($value) => is_string($value) ? trim($value) : $value;

        $this->merge([
            'name' => $trim($this->input('name')),
            'area' => $trim($this->input('area')),
            'tees' => is_array($this->input('tees'))
                ? array_map(fn ($tee) => is_array($tee) ? ['id' => null, ...$tee, 'name' => $trim($tee['name'] ?? null)] : $tee, $this->input('tees'))
                : $this->input('tees'),
        ]);
    }

    /**
     * A Tee's name is unique on its Course: the refusal sits under the later of two the same.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            $seen = [];
            foreach ((array) $this->input('tees') as $index => $tee) {
                $name = mb_strtolower((string) ($tee['name'] ?? ''));
                if ($name !== '' && in_array($name, $seen, true)) {
                    $validator->errors()->add("tees.{$index}.name", "This Course already has a {$tee['name']} Tee.");
                }
                $seen[] = $name;
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Give the Course a name.',
            'name.unique' => 'There’s already a Course with this name in '.$this->input('area').'.',
            'area.required' => 'Give the Course its town or area.',
            'tees.required' => 'Add at least one Tee.',
            'tees.*.name.required' => 'Name this Tee.',
            'tees.*.holes.required' => 'Pick 9 or 18 holes.',
            'tees.*.holes.in' => 'Pick 9 or 18 holes.',
            'tees.*.id.exists' => 'That Tee isn’t on this Course.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['tees.*.par' => 'par'];
    }
}
