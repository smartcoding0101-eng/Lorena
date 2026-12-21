<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivateChatTheaterState extends Model
{
    protected $table = 'private_chat_theater_states';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'mode',
        'host_role',
        'media_kind',
        'media_url',
        'media_title',
        'rtc_session_token',
        'is_playing',
        'playback_position',
        'playback_rate',
        'state_updated_at',
        'state_updated_ms',
        'version',
        'queue_json',
        'voice_status',
        'voice_host_role',
        'voice_session_token',
        'voice_admin_joined',
        'voice_guest_joined',
        'voice_admin_muted',
        'voice_guest_muted',
    ];

    protected $casts = [
        'is_playing' => 'boolean',
        'playback_position' => 'float',
        'playback_rate' => 'float',
        'state_updated_at' => 'datetime',
        'state_updated_ms' => 'integer',
        'version' => 'integer',
        'queue_json' => 'array',
        'voice_admin_joined' => 'boolean',
        'voice_guest_joined' => 'boolean',
        'voice_admin_muted' => 'boolean',
        'voice_guest_muted' => 'boolean',
    ];

    public static function singleton(): self
    {
        return static::query()->firstOrCreate(
            ['id' => 1],
            [
                'mode' => 'idle',
                'is_playing' => false,
                'playback_position' => 0,
                'playback_rate' => 1.0,
                'version' => 1,
            ]
        );
    }

    /**
     * Posición estimada del timeline compartido en el instante $nowMs (epoch en ms).
     * Usa el ancla en milisegundos cuando existe; si no, cae al TIMESTAMP (precisión de segundos).
     */
    public function currentEstimatedPosition(?int $nowMs = null): float
    {
        $pos = (float) ($this->playback_position ?? 0);
        if (! $this->is_playing) {
            return max(0.0, $pos);
        }

        $nowMs ??= (int) round(microtime(true) * 1000);
        $anchorMs = (int) ($this->getAttribute('state_updated_ms') ?? 0);

        if ($anchorMs > 0) {
            $elapsed = max(0.0, ($nowMs - $anchorMs) / 1000.0);
        } elseif ($this->state_updated_at) {
            $elapsed = max(0.0, ($nowMs - ($this->state_updated_at->getTimestamp() * 1000)) / 1000.0);
        } else {
            return max(0.0, $pos);
        }

        $rate = max(0.25, min(3.0, (float) ($this->playback_rate ?? 1.0)));

        return max(0.0, $pos + ($elapsed * $rate));
    }
}
