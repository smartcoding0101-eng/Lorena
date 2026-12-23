<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PrivateChatMessage extends Model
{
    protected $table = 'private_chat_messages';

    protected $fillable = [
        'sender_role',
        'sender_name',
        'message_type',
        'body',
        'media_path',
        'media_mime',
        'media_duration',
        'sticker_url',
        'reply_to_id',
        'is_forwarded',
        'is_pinned',
        'view_once',
        'viewed_by_recipient_at',
        'reactions',
        'edited_at',
        'read_at',
        'deleted_for_everyone_at',
    ];

    protected $casts = [
        'body' => 'encrypted',
        'media_duration' => 'integer',
        'is_forwarded' => 'boolean',
        'is_pinned' => 'boolean',
        'view_once' => 'boolean',
        'viewed_by_recipient_at' => 'datetime',
        'reactions' => 'array',
        'edited_at' => 'datetime',
        'read_at' => 'datetime',
        'deleted_for_everyone_at' => 'datetime',
    ];

    protected $appends = [
        'media_url',
        'time_label',
    ];

    public function replyTo(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reply_to_id');
    }

    public function getMediaUrlAttribute(): ?string
    {
        if (! $this->media_path) {
            return null;
        }

        if ($this->id) {
            return '/private-chat/media/' . $this->id;
        }

        return asset('storage/' . ltrim((string) $this->media_path, '/'));
    }

    public function getTimeLabelAttribute(): string
    {
        if (! $this->created_at) {
            return '';
        }

        $tz = config('app.display_timezone', 'America/La_Paz');

        return $this->created_at->copy()->timezone($tz)->format('H:i');
    }
}
