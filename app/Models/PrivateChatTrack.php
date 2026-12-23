<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatTrack extends Model
{
    protected $table = 'private_chat_tracks';

    protected $fillable = [
        'title',
        'artist',
        'source_type',
        'file_path',
        'mime_type',
        'file_size',
        'external_url',
        'added_by_role',
        'added_by_name',
    ];

    protected $casts = [
        'file_size' => 'integer',
    ];

    public function resolvedUrl(): string
    {
        if ($this->source_type === 'upload' && $this->id) {
            return '/private-chat/music/tracks/' . $this->id . '/stream';
        }

        return (string) ($this->external_url ?? '');
    }
}
