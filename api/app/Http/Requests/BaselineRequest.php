<?php

namespace App\Http\Requests;

use App\Models\Baseline;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A Baseline's name as an admin adds or renames it. */
class BaselineRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Baseline|null $baseline */
        $baseline = $this->route('baseline');

        return [
            // name_key is the trimmed, lower-case name, so this ignores case and surrounding spaces.
            'name' => ['required', 'string', 'max:50', Rule::unique('baselines', 'name_key')->ignore($baseline)],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Give the Baseline a name.',
            'name.unique' => 'There’s already a Baseline called “'.$this->input('name').'”.',
        ];
    }
}
