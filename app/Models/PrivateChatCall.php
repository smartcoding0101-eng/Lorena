<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatCall extends Model
{
    protected $table = 'private_chat_calls';

    protected $fillable = [
        'call_uuid',
        'caller_role',
        'caller_name',
        'callee_role',
        'call_type',
        'status',
        'session_token',
        'answered_at',
        'ended_at',
        'duration_seconds',
        'end_reason',
    ];

    protected $casts = [
        'answered_at' => 'datetime',
        'ended_at' => 'datetime',
        'duration_seconds' => 'integer',
    ];
}
