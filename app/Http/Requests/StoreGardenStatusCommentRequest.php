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
            'comment_type' => ['nullable', 'string', 'in:text,audio,sticker'],
            'body' => ['required_if:comment_type,text', 'nullable', 'string', 'max:500'],
            'audio' => ['required_if:comment_type,audio', 'nullable', 'file', 'max:20480'],
            'audio_duration' => ['nullable', 'integer', 'min:1', 'max:300'],
            'sticker_url' => ['required_if:comment_type,sticker', 'nullable', 'string', 'max:500'],
            'reply_to_id' => ['nullable', 'integer', 'exists:garden_status_comments,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'author_name.required' => 'Por favor escribe tu nombre o apodo para comentar.',
            'author_name.min' => 'Tu nombre debe tener al menos 2 caracteres.',
            'author_name.max' => 'Tu nombre no puede superar los 80 caracteres.',
            'body.required_if' => 'Escribe un comentario antes de enviar.',
            'body.max' => 'El comentario no puede superar los 500 caracteres.',
            'audio.required_if' => 'Graba o adjunta una nota de voz antes de enviar.',
            'sticker_url.required_if' => 'Selecciona un sticker válido antes de enviar.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $rawAuthor = trim(strip_tags((string) $this->input('author_name', '')));
        if ($rawAuthor === '' && $this->user()) {
            $rawAuthor = trim(strip_tags((string) $this->user()->name));
        }

        $commentType = strtolower(trim((string) $this->input('comment_type', '')));
        if (! in_array($commentType, ['text', 'audio', 'sticker'], true)) {
            if ($this->hasFile('audio')) {
                $commentType = 'audio';
            } elseif (trim((string) $this->input('sticker_url', '')) !== '') {
                $commentType = 'sticker';
            } else {
                $commentType = 'text';
            }
        }

        $rawBody = trim(strip_tags((string) $this->input('body', '')));

        $this->merge([
            'author_name' => $rawAuthor,
            'comment_type' => $commentType,
            'body' => $rawBody !== '' ? $rawBody : null,
            'sticker_url' => trim((string) $this->input('sticker_url', '')) ?: null,
            'reply_to_id' => $this->input('reply_to_id') ?: null,
        ]);
    }
}
