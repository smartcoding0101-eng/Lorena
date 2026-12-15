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
        'author_name',
        'body',
        'is_admin_reply',
    ];

    protected $casts = [
        'is_admin_reply' => 'boolean',
    ];

    protected $appends = [
        'time_ago',
    ];

    public function status(): BelongsTo
    {
        return $this->belongsTo(GardenStatus::class, 'garden_status_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function getTimeAgoAttribute(): string
    {
        if (! $this->created_at) {
            return 'Justo ahora';
        }

        return $this->created_at->locale('es')->diffForHumans();
    }
}
