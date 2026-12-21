<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatRtcSignal extends Model
{
    protected $table = 'private_chat_rtc_signals';

    protected $fillable = [
        'session_token',
        'sender_role',
        'signal_type',
        'payload',
    ];
}
