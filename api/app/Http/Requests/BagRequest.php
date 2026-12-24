<?php

namespace App\Http\Requests;

use App\Enums\Club;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A Bag: at least one club, each from the standard list and only once. */
class BagRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'clubs' => ['required', 'array', 'min:1'],
            'clubs.*' => ['distinct', Rule::enum(Club::class)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'clubs.required' => 'Tick at least one club.',
            'clubs.min' => 'Tick at least one club.',
            'clubs.*.distinct' => 'Tick each club once.',
            'clubs.*.enum' => 'Pick clubs from the list.',
        ];
    }

    /** @return list<Club> */
    public function clubs(): array
    {
        return array_map(Club::from(...), $this->validated('clubs'));
    }
}
