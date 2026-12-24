<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatGame extends Model
{
    protected $table = 'private_chat_games';

    protected $fillable = [
        'game_type',
        'status',
        'host_role',
        'turn_role',
        'winner_role',
        'state_json',
        'scores_json',
        'version',
        'last_action_label',
    ];

    protected $casts = [
        'state_json' => 'array',
        'scores_json' => 'array',
        'version' => 'integer',
    ];

    public static function singleton(): self
    {
        $row = static::query()->find(1);
        if ($row) {
            return $row;
        }

        return static::query()->create([
            'id' => 1,
            'status' => 'idle',
            'scores_json' => [
                'admin' => 0,
                'guest' => 0,
            ],
            'version' => 1,
        ]);
    }
}
