<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatPushSubscription extends Model
{
    protected $table = 'private_chat_push_subscriptions';

    protected $fillable = [
        'role',
        'endpoint_hash',
        'endpoint',
        'public_key',
        'auth_token',
        'content_encoding',
        'user_agent',
        'last_notified_at',
    ];

    protected $casts = [
        'last_notified_at' => 'datetime',
    ];
}
