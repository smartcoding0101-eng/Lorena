<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;

class MediaStickerSecurity
{
    public const ALLOWED_IMAGE_EXT = ['jpeg', 'jpg', 'png', 'webp', 'gif'];
    public const ALLOWED_VIDEO_EXT = ['mp4', 'webm', 'mov', 'quicktime'];
    public const ALLOWED_AUDIO_EXT = ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'webm', 'mp4'];

    private const ALLOWED_STICKER_PREFIXES = [
        'https://fonts.gstatic.com/s/e/notoemoji/',
        'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji/',
        'https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji/',
        'https://cdn.jsdelivr.net/gh/twitter/twemoji/',
        '/stickers/',
    ];

    public static function isAllowedStickerUrl(?string $url): bool
    {
        if (! is_string($url)) {
            return false;
        }

        $trimmed = trim($url);
        if ($trimmed === '' || strlen($trimmed) > 500) {
            return false;
        }

        if (preg_match('/[\s<>"\'\(\)]/', $trimmed)) {
            return false;
        }

        foreach (self::ALLOWED_STICKER_PREFIXES as $prefix) {
            if (str_starts_with($trimmed, $prefix)) {
                return true;
            }
        }

        return false;
    }

    public static function sanitizeStickerOverlays(mixed $raw): ?array
    {
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $raw = is_array($decoded) ? $decoded : null;
        }

        if (! is_array($raw) || empty($raw)) {
            return null;
        }

        $clean = [];
        foreach (array_slice($raw, 0, 8) as $item) {
            if (! is_array($item)) {
                continue;
            }

            $url = isset($item['url']) ? trim((string) $item['url']) : '';
            if (! self::isAllowedStickerUrl($url)) {
                continue;
            }

            $x = is_numeric($item['x'] ?? null) ? (float) $item['x'] : 50.0;
            $y = is_numeric($item['y'] ?? null) ? (float) $item['y'] : 50.0;
            $scale = is_numeric($item['scale'] ?? null) ? (float) $item['scale'] : 1.0;

            $clean[] = [
                'url' => $url,
                'alt' => mb_substr(trim(strip_tags((string) ($item['alt'] ?? 'Sticker'))), 0, 60) ?: 'Sticker',
                'x' => round(max(8, min(92, $x)), 2),
                'y' => round(max(10, min(90, $y)), 2),
                'scale' => round(max(0.5, min(2.2, $scale)), 2),
            ];
        }

        return empty($clean) ? null : $clean;
    }

    public static function resolveStrictMediaCategory(UploadedFile $file, string $requestedType): ?string
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: '');
        $mime = strtolower((string) ($file->getMimeType() ?: $file->getClientMimeType() ?: ''));

        if ($requestedType === 'audio') {
            $validExt = $ext === '' || in_array($ext, self::ALLOWED_AUDIO_EXT, true);
            $clientMime = strtolower((string) ($file->getClientMimeType() ?: ''));
            $validMime = str_starts_with($mime, 'audio/')
                || in_array($mime, ['video/webm', 'video/mp4', 'application/ogg'], true)
                || ($mime === 'application/octet-stream'
                    && in_array($ext, ['webm', 'ogg', 'oga', 'm4a', 'aac', 'mp3', 'wav'], true)
                    && (str_starts_with($clientMime, 'audio/') || $clientMime === 'video/webm'));

            return ($validExt && $validMime) ? 'audio' : null;
        }

        if ($requestedType === 'image') {
            $validExt = $ext === '' || in_array($ext, self::ALLOWED_IMAGE_EXT, true);
            $validMime = str_starts_with($mime, 'image/') && ! str_contains($mime, 'svg');

            return ($validExt && $validMime) ? 'image' : null;
        }

        if ($requestedType === 'video') {
            $validExt = $ext === '' || in_array($ext, self::ALLOWED_VIDEO_EXT, true);
            $validMime = str_starts_with($mime, 'video/');

            return ($validExt && $validMime) ? 'video' : null;
        }

        return null;
    }
}
