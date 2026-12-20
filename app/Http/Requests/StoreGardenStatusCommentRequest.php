<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreGardenStatusCommentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'author_name' => ['required', 'string', 'min:2', 'max:80'],
            'body' => ['required', 'string', 'min:1', 'max:500'],
            'reply_to_id' => ['nullable', 'integer', 'exists:garden_status_comments,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'author_name.required' => 'Por favor escribe tu nombre o apodo para comentar.',
            'author_name.min' => 'Tu nombre debe tener al menos 2 caracteres.',
            'author_name.max' => 'Tu nombre no puede superar los 80 caracteres.',
            'body.required' => 'Escribe un comentario antes de enviar.',
            'body.max' => 'El comentario no puede superar los 500 caracteres.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $rawAuthor = trim(strip_tags((string) $this->input('author_name', '')));
        if ($rawAuthor === '' && $this->user()) {
            $rawAuthor = trim(strip_tags((string) $this->user()->name));
        }

        $this->merge([
            'author_name' => $rawAuthor,
            'body' => trim(strip_tags((string) $this->input('body', ''))),
            'reply_to_id' => $this->input('reply_to_id') ?: null,
        ]);
    }
}
