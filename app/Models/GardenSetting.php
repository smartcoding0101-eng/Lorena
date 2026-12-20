<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class GardenSetting extends Model
{
    protected $table = 'garden_settings';

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'key',
        'value',
    ];

    public static function getBool(string $key, bool $default = false): bool
    {
        try {
            if (! Schema::hasTable('garden_settings')) {
                return $default;
            }

            $val = static::query()->where('key', $key)->value('value');
            if ($val === null) {
                return $default;
            }

            return in_array(strtolower((string) $val), ['1', 'true', 'yes', 'on'], true);
        } catch (\Throwable) {
            return $default;
        }
    }

    public static function setBool(string $key, bool $value): void
    {
        if (! Schema::hasTable('garden_settings')) {
            return;
        }

        static::query()->updateOrCreate(
            ['key' => $key],
            ['value' => $value ? '1' : '0']
        );
    }
}
