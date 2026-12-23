<?php

namespace App\Http\Requests;

use App\Enums\SgCategory;
use App\Models\Facility;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** An admin's request for an LLM Draft: an SG Category, its Facilities, and optionally a distance group and an idea. */
class DraftRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'request_id' => ['required', 'uuid'],
            'sg_category' => ['required', Rule::enum(SgCategory::class)],
            'facility_ids' => ['required', 'array', 'min:1'],
            'facility_ids.*' => ['distinct', Rule::exists('facilities', 'id')],
            'distance_group_id' => ['nullable', Rule::exists('distance_groups', 'id')->where('sg_category', $this->input('sg_category'))],
            'idea' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * A Game is played only at the Facilities its SG Category allows.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $category = SgCategory::from($this->input('sg_category'));
            $allowed = Facility::whereIn('key', $category->facilityKeys())->orderBy('position')->get();
            if (collect($this->input('facility_ids'))->diff($allowed->pluck('id'))->isNotEmpty()) {
                $names = $allowed->pluck('name')->map(fn (string $name) => Str::lower($name));
                $validator->errors()->add('facility_ids', "{$category->label()} Games are played at the {$names->join(', ', ' or ')} only.");
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'sg_category' => 'SG Category',
            'facility_ids' => 'Facilities',
            'distance_group_id' => 'distance group',
        ];
    }
}
