<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class GardenSetting extends Model
{
    private const NULL_SENTINEL = '__GARDEN_NULL__';

    private static ?bool $tableExistsCache = null;

    protected $table = 'garden_settings';

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'key',
        'value',
    ];

    protected static function booted(): void
    {
        static::saved(function (self $model): void {
            Cache::forget('garden_setting:' . $model->key);
        });

        static::deleted(function (self $model): void {
            Cache::forget('garden_setting:' . $model->key);
        });
    }

    private static function tableExists(): bool
    {
        if (self::$tableExistsCache === true) {
            return true;
        }

        $exists = Schema::hasTable('garden_settings');
        if ($exists) {
            self::$tableExistsCache = true;
        }

        return $exists;
    }

    public static function getBool(string $key, bool $default = false): bool
    {
        $val = static::getValue($key);
        if ($val === null) {
            return $default;
        }

        return in_array(strtolower($val), ['1', 'true', 'yes', 'on'], true);
    }

    public static function setBool(string $key, bool $value): void
    {
        static::setValue($key, $value ? '1' : '0');
    }

    public static function getValue(string $key, ?string $default = null): ?string
    {
        try {
            if (! self::tableExists()) {
                return $default;
            }

            if (app()->runningUnitTests()) {
                $val = static::query()->where('key', $key)->value('value');

                return $val !== null ? (string) $val : $default;
            }

            $cached = Cache::remember('garden_setting:' . $key, 60, static function () use ($key): string {
                $val = static::query()->where('key', $key)->value('value');

                return $val !== null ? (string) $val : self::NULL_SENTINEL;
            });

            return $cached === self::NULL_SENTINEL ? $default : $cached;
        } catch (\Throwable) {
            return $default;
        }
    }

    public static function setValue(string $key, ?string $value): void
    {
        if (! self::tableExists()) {
            return;
        }

        static::query()->updateOrCreate(
            ['key' => $key],
            ['value' => $value]
        );
        Cache::forget('garden_setting:' . $key);
    }
}
