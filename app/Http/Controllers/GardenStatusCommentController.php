<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreGardenStatusCommentRequest;
use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use Illuminate\Http\JsonResponse;

class GardenStatusCommentController extends Controller
{
    /**
     * Lista pública de comentarios de un estado activo (24h).
     */
    public function index(GardenStatus $gardenStatus): JsonResponse
    {
        if (! $gardenStatus->expires_at || $gardenStatus->expires_at->isPast()) {
            return response()->json([
                'success' => false,
                'message' => 'Este estado ya expiró tras sus 24 horas.',
            ], 410);
        }

        $comments = $gardenStatus->comments()
            ->limit(200)
            ->get()
            ->map(fn (GardenStatusComment $comment) => $this->serializeComment($comment));

        return response()->json([
            'success' => true,
            'comments' => $comments,
            'count' => $comments->count(),
        ]);
    }

    /**
     * Publicar un comentario en un estado activo (visitantes o administrador).
     */
    public function store(StoreGardenStatusCommentRequest $request, GardenStatus $gardenStatus): JsonResponse
    {
        if (! $gardenStatus->expires_at || $gardenStatus->expires_at->isPast()) {
            return response()->json([
                'success' => false,
                'message' => 'Este estado ya expiró y no admite nuevos comentarios.',
            ], 410);
        }

        $validated = $request->validated();
        $user = $request->user();
        $isAdminReply = $user !== null && ((bool) ($user->is_admin ?? false) || in_array($user->id, [1, 2], true));

        $comment = $gardenStatus->comments()->create([
            'user_id' => $user?->id,
            'author_name' => $validated['author_name'],
            'body' => $validated['body'],
            'is_admin_reply' => $isAdminReply,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Comentario publicado.',
            'comment' => $this->serializeComment($comment->fresh()),
            'comments_count' => $gardenStatus->comments()->count(),
        ], 201);
    }

    /**
     * Eliminar un comentario (exclusivo Administrador).
     */
    public function destroy(GardenStatusComment $gardenStatusComment): JsonResponse
    {
        $status = $gardenStatusComment->status;
        $gardenStatusComment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Comentario eliminado correctamente.',
            'comments_count' => $status ? $status->comments()->count() : 0,
        ]);
    }

    private function serializeComment(GardenStatusComment $comment): array
    {
        return [
            'id' => $comment->id,
            'garden_status_id' => $comment->garden_status_id,
            'author_name' => $comment->author_name,
            'body' => $comment->body,
            'is_admin_reply' => (bool) $comment->is_admin_reply,
            'time_ago' => $comment->time_ago,
        ];
    }
}
