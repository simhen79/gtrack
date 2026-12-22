<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * A Session Note as the golfer saves it, on the web or the phone. Empty or whitespace-only
 * arrives as null, after the trim and empty-string middleware, and clears it.
 */
class SessionNoteRequest extends FormRequest
{
    public const MAX = 2000;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['session_note' => ['present', 'nullable', 'string', 'max:'.self::MAX]];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['session_note.max' => 'Keep the Session Note to 2,000 characters.'];
    }

    public function note(): ?string
    {
        return $this->validated('session_note');
    }
}
