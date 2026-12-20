<?php

namespace App\Http\Controllers;

use App\Models\GardenSetting;
use App\Models\GardenStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GardenStatusController extends Controller
{
    private const MEDIA_MAX_KILOBYTES = 51200; // 50 MB (imágenes y videos)

    /**
     * Lista pública de estados activos (últimas 24 horas).
     */
    public function index(): JsonResponse
    {
        $statuses = GardenStatus::active()
            ->with('user:id,name')
            ->withCount('comments')
            ->orderBy('created_at', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'statuses' => $statuses,
            'count' => $statuses->count(),
            'allow_guest_statuses' => GardenSetting::getBool('allow_guest_statuses', true),
            'admin_presence' => GardenStatusCommentController::adminPresencePayload(),
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Subida de uno o varios estados (fotos o videos, duración 24h) por Admin o Invitado (si está habilitado).
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user !== null && ((bool) ($user->is_admin ?? false) || in_array($user->id, [1, 2], true));

        if (! $isAdmin && ! GardenSetting::getBool('allow_guest_statuses', true)) {
            return response()->json([
                'success' => false,
                'message' => 'La publicación de estados para invitados está deshabilitada temporalmente.',
            ], 403);
        }

        $rules = [
            'caption' => ['nullable', 'string', 'max:280'],
            'image' => [
                'nullable',
                'file',
                'mimes:jpeg,png,webp,gif,jpg,mp4,webm,mov,quicktime',
                'max:' . self::MEDIA_MAX_KILOBYTES,
            ],
            'images' => ['nullable', 'array', 'max:10'],
            'images.*' => [
                'required',
                'file',
                'mimes:jpeg,png,webp,gif,jpg,mp4,webm,mov,quicktime',
                'max:' . self::MEDIA_MAX_KILOBYTES,
            ],
        ];

        if (! $isAdmin) {
            $request->merge([
                'author_name' => trim(strip_tags((string) $request->input('author_name', ''))),
            ]);
            $rules['author_name'] = ['required', 'string', 'min:2', 'max:80'];
        }

        $request->validate($rules, [
            'author_name.required' => 'Por favor escribe tu nombre o apodo para publicar tu estado.',
            'author_name.min' => 'Tu nombre debe tener al menos 2 caracteres.',
        ]);

        $files = [];
        if ($request->hasFile('images')) {
            $files = $request->file('images');
        } elseif ($request->hasFile('image')) {
            $files = [$request->file('image')];
        }

        if (empty($files)) {
            return response()->json([
                'message' => 'Selecciona al menos una foto o video para publicar en el estado.',
            ], 422);
        }

        $caption = trim(strip_tags((string) $request->input('caption', '')));
        $authorName = $isAdmin
            ? ($user?->name ?: 'Carla Lorena')
            : trim(strip_tags((string) $request->input('author_name', 'Invitado')));

        if ($isAdmin && $user) {
            $user->forceFill(['last_seen_at' => now()])->saveQuietly();
        }

        $expiresAt = now()->addHours(24);
        $created = [];

        foreach ($files as $uploadedFile) {
            $ext = strtolower($uploadedFile->getClientOriginalExtension() ?: 'jpg');
            $isVideo = in_array($ext, ['mp4', 'webm', 'mov', 'quicktime'], true)
                || str_starts_with((string) $uploadedFile->getMimeType(), 'video/');

            $mediaType = $isVideo ? 'video' : 'image';
            $safeName = Str::uuid()->toString() . '.' . $ext;
            $path = $uploadedFile->storeAs('garden-statuses', $safeName, 'public');

            $status = GardenStatus::create([
                'user_id' => $user?->id,
                'author_name' => $authorName,
                'is_guest' => ! $isAdmin,
                'caption' => $caption !== '' ? $caption : null,
                'media_type' => $mediaType,
                'image_path' => $path,
                'expires_at' => $expiresAt,
            ]);

            $created[] = $status->fresh()->load('user:id,name')->loadCount('comments');
        }

        return response()->json([
            'success' => true,
            'message' => count($created) === 1
                ? 'Estado publicado por 24 horas.'
                : count($created) . ' estados publicados por 24 horas.',
            'statuses' => $created,
        ], 201);
    }

    /**
     * Eliminar un estado manualmente antes de las 24 horas (exclusivo Admin).
     */
    public function destroy(GardenStatus $gardenStatus): JsonResponse
    {
        if ($gardenStatus->image_path && Storage::disk('public')->exists($gardenStatus->image_path)) {
            Storage::disk('public')->delete($gardenStatus->image_path);
        }

        $gardenStatus->delete();

        return response()->json([
            'success' => true,
            'message' => 'Estado eliminado correctamente.',
        ]);
    }
}
