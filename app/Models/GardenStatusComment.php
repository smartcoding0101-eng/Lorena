<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GardenStatusComment extends Model
{
    protected $table = 'garden_status_comments';

    protected $fillable = [
        'garden_status_id',
        'user_id',
        'reply_to_id',
        'author_name',
        'comment_type',
        'body',
        'audio_path',
        'audio_duration',
        'sticker_url',
        'reactions',
        'is_admin_reply',
        'edit_token_hash',
        'edited_at',
    ];

    protected $hidden = [
        'edit_token_hash',
    ];

    protected $casts = [
        'is_admin_reply' => 'boolean',
        'audio_duration' => 'integer',
        'reactions' => 'array',
        'edited_at' => 'datetime',
    ];

    protected $appends = [
        'time_ago',
        'audio_url',
    ];

    public function status(): BelongsTo
    {
        return $this->belongsTo(GardenStatus::class, 'garden_status_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function replyTo(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reply_to_id');
    }

    public function isWithinGuestEditWindow(): bool
    {
        return $this->created_at !== null && $this->created_at->gt(now()->subMinutes(30));
    }

    public function matchesEditToken(?string $rawToken): bool
    {
        if (! $rawToken || ! $this->edit_token_hash) {
            return false;
        }

        return hash_equals($this->edit_token_hash, hash('sha256', $rawToken));
    }

    public function getAudioUrlAttribute(): ?string
    {
        if (! $this->audio_path) {
            return null;
        }

        return asset('storage/' . ltrim((string) $this->audio_path, '/'));
    }

    public function getTimeAgoAttribute(): string
    {
        if (! $this->created_at) {
            return 'Justo ahora';
        }

        return $this->created_at->locale('es')->diffForHumans();
    }
}
