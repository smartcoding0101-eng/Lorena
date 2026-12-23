<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatPresence extends Model
{
    protected $table = 'private_chat_presences';

    protected $primaryKey = 'role';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'role',
        'display_name',
        'last_seen_at',
        'typing_until',
        'typing_mode',
        'chat_open_until',
    ];

    protected $casts = [
        'last_seen_at' => 'datetime',
        'typing_until' => 'datetime',
        'chat_open_until' => 'datetime',
    ];
}
