<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreGardenStatusCommentRequest;
use App\Http\Requests\UpdateGardenStatusCommentRequest;
use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GardenStatusCommentController extends Controller
{
    public const ALLOWED_REACTIONS = ['❤️', '😂', '😭', '🤔', '😢', '👏', '🔥', '😍'];

    /**
     * Estado de conexión de Carla / Administrador principal.
     */
    public static function adminPresencePayload(): array
    {
        $admin = User::query()
            ->where('is_admin', true)
            ->orderBy('id')
            ->first();

        if (! $admin || ! $admin->last_seen_at) {
            return [
                'is_online' => false,
                'label' => 'Últ. vez desconectado',
                'last_seen_iso' => null,
            ];
        }

        $isOnline = $admin->last_seen_at->gt(now()->subSeconds(90));

        return [
            'is_online' => $isOnline,
            'label' => $isOnline
                ? 'En línea ahora'
                : 'Últ. vez ' . $admin->last_seen_at->locale('es')->diffForHumans(),
            'last_seen_iso' => $admin->last_seen_at->toIso8601String(),
        ];
    }

    /**
     * Lista pública / sincronización en vivo de comentarios de un estado activo (24h).
     */
    public function index(Request $request, GardenStatus $gardenStatus): JsonResponse
    {
        if (! $gardenStatus->expires_at || $gardenStatus->expires_at->isPast()) {
            return response()->json([
                'success' => false,
                'message' => 'Este estado ya expiró tras sus 24 horas.',
            ], 410);
        }

        $this->touchAuthenticatedPresence($request);

        $comments = $gardenStatus->comments()
            ->with('replyTo:id,author_name,body')
            ->limit(200)
            ->get()
            ->map(fn (GardenStatusComment $comment) => $this->serializeComment($comment, $request));

        return response()->json([
            'success' => true,
            'comments' => $comments,
            'count' => $comments->count(),
            'admin_presence' => self::adminPresencePayload(),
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

        $this->touchAuthenticatedPresence($request);

        $validated = $request->validated();
        $user = $request->user();
        $isAdminReply = $this->isUserAdmin($user);

        $replyToId = $validated['reply_to_id'] ?? null;
        if ($replyToId !== null) {
            $belongsToStatus = GardenStatusComment::query()
                ->where('id', $replyToId)
                ->where('garden_status_id', $gardenStatus->id)
                ->exists();
            if (! $belongsToStatus) {
                $replyToId = null;
            }
        }

        $rawEditToken = $isAdminReply ? null : Str::random(40);

        $comment = $gardenStatus->comments()->create([
            'user_id' => $user?->id,
            'reply_to_id' => $replyToId,
            'author_name' => $validated['author_name'],
            'body' => $validated['body'],
            'reactions' => [],
            'is_admin_reply' => $isAdminReply,
            'edit_token_hash' => $rawEditToken ? hash('sha256', $rawEditToken) : null,
        ]);

        if ($rawEditToken && $request->hasSession()) {
            $request->session()->put("status_comment_tokens.{$comment->id}", $rawEditToken);
        }

        $comment = $comment->fresh(['replyTo:id,author_name,body']);

        return response()->json([
            'success' => true,
            'message' => 'Comentario publicado.',
            'comment' => $this->serializeComment($comment, $request, forceOwn: true),
            'edit_token' => $rawEditToken,
            'comments_count' => $gardenStatus->comments()->count(),
            'admin_presence' => self::adminPresencePayload(),
        ], 201);
    }

    /**
     * Editar comentario: Admin en cualquier momento; Invitado/Autor hasta 30 minutos.
     */
    public function update(
        UpdateGardenStatusCommentRequest $request,
        GardenStatus $gardenStatus,
        GardenStatusComment $gardenStatusComment
    ): JsonResponse {
        if ((int) $gardenStatusComment->garden_status_id !== (int) $gardenStatus->id) {
            abort(404);
        }

        if (! $gardenStatus->expires_at || $gardenStatus->expires_at->isPast()) {
            return response()->json([
                'success' => false,
                'message' => 'Este estado ya expiró y no admite ediciones.',
            ], 410);
        }

        $this->touchAuthenticatedPresence($request);

        $user = $request->user();
        $isAdmin = $this->isUserAdmin($user);

        if (! $isAdmin) {
            $rawToken = $this->resolveEditToken($request, $gardenStatusComment->id);
            $ownsComment = ($user && $gardenStatusComment->user_id && (int) $gardenStatusComment->user_id === (int) $user->id)
                || $gardenStatusComment->matchesEditToken($rawToken);

            if (! $ownsComment) {
                return response()->json([
                    'success' => false,
                    'message' => 'No tienes permiso para editar este comentario.',
                ], 403);
            }

            if (! $gardenStatusComment->isWithinGuestEditWindow()) {
                return response()->json([
                    'success' => false,
                    'message' => 'El tiempo límite de 30 minutos para editar este comentario ya expiró.',
                ], 403);
            }
        }

        $validated = $request->validated();
        $gardenStatusComment->forceFill([
            'body' => $validated['body'],
            'edited_at' => now(),
        ])->save();

        $gardenStatusComment->load('replyTo:id,author_name,body');

        return response()->json([
            'success' => true,
            'message' => 'Comentario actualizado.',
            'comment' => $this->serializeComment($gardenStatusComment, $request),
        ]);
    }

    /**
     * Reaccionar con emoji a un comentario (toggle por sesión/usuario).
     */
    public function react(
        Request $request,
        GardenStatus $gardenStatus,
        GardenStatusComment $gardenStatusComment
    ): JsonResponse {
        if ((int) $gardenStatusComment->garden_status_id !== (int) $gardenStatus->id) {
            abort(404);
        }

        if (! $gardenStatus->expires_at || $gardenStatus->expires_at->isPast()) {
            return response()->json([
                'success' => false,
                'message' => 'Este estado ya expiró.',
            ], 410);
        }

        $validated = $request->validate([
            'emoji' => ['required', 'string', 'in:' . implode(',', self::ALLOWED_REACTIONS)],
        ]);

        $this->touchAuthenticatedPresence($request);

        $actorKey = $this->actorKey($request);
        $emoji = $validated['emoji'];
        $reactions = is_array($gardenStatusComment->reactions) ? $gardenStatusComment->reactions : [];
        $reactors = isset($reactions[$emoji]) && is_array($reactions[$emoji]) ? $reactions[$emoji] : [];

        if (in_array($actorKey, $reactors, true)) {
            $reactors = array_values(array_diff($reactors, [$actorKey]));
        } else {
            $reactors[] = $actorKey;
        }

        if (empty($reactors)) {
            unset($reactions[$emoji]);
        } else {
            $reactions[$emoji] = $reactors;
        }

        $gardenStatusComment->forceFill(['reactions' => $reactions])->save();
        $gardenStatusComment->load('replyTo:id,author_name,body');

        return response()->json([
            'success' => true,
            'comment' => $this->serializeComment($gardenStatusComment, $request),
        ]);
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

    private function serializeComment(GardenStatusComment $comment, Request $request, bool $forceOwn = false): array
    {
        $user = $request->user();
        $isAdmin = $this->isUserAdmin($user);
        $rawToken = $this->resolveEditToken($request, $comment->id);
        $isOwn = $forceOwn
            || ($user && $comment->user_id && (int) $comment->user_id === (int) $user->id)
            || $comment->matchesEditToken($rawToken);

        $canEdit = $isAdmin || ($isOwn && $comment->isWithinGuestEditWindow());

        $actorKey = $this->actorKey($request);
        $rawReactions = is_array($comment->reactions) ? $comment->reactions : [];
        $reactionCounts = [];
        $userReactions = [];

        foreach ($rawReactions as $emoji => $reactors) {
            if (! is_array($reactors) || count($reactors) === 0) {
                continue;
            }
            $reactionCounts[$emoji] = count($reactors);
            if (in_array($actorKey, $reactors, true)) {
                $userReactions[] = $emoji;
            }
        }

        return [
            'id' => $comment->id,
            'garden_status_id' => $comment->garden_status_id,
            'reply_to_id' => $comment->reply_to_id,
            'reply_to' => $comment->replyTo ? [
                'id' => $comment->replyTo->id,
                'author_name' => $comment->replyTo->author_name,
                'body' => Str::limit($comment->replyTo->body, 80),
            ] : null,
            'author_name' => $comment->author_name,
            'body' => $comment->body,
            'is_admin_reply' => (bool) $comment->is_admin_reply,
            'is_own' => $isOwn,
            'can_edit' => $canEdit,
            'is_edited' => $comment->edited_at !== null,
            'reactions' => $reactionCounts,
            'user_reactions' => $userReactions,
            'time_ago' => $comment->time_ago,
        ];
    }

    private function resolveEditToken(Request $request, int $commentId): ?string
    {
        $fromInput = $request->input('edit_token') ?: $request->header('X-Comment-Edit-Token');
        if (is_string($fromInput) && $fromInput !== '') {
            return $fromInput;
        }

        if ($request->hasSession()) {
            $fromSession = $request->session()->get("status_comment_tokens.{$commentId}");
            if (is_string($fromSession) && $fromSession !== '') {
                return $fromSession;
            }
        }

        return null;
    }

    private function actorKey(Request $request): string
    {
        if ($request->user()) {
            return 'user:' . $request->user()->id;
        }

        if ($request->hasSession()) {
            $actorId = $request->session()->get('chat_actor_id');
            if (! is_string($actorId) || $actorId === '') {
                $actorId = Str::uuid()->toString();
                $request->session()->put('chat_actor_id', $actorId);
            }

            return 'sess:' . $actorId;
        }

        return 'ip:' . sha1((string) $request->ip());
    }

    private function isUserAdmin(?User $user): bool
    {
        return $user !== null && ((bool) ($user->is_admin ?? false) || in_array($user->id, [1, 2], true));
    }

    private function touchAuthenticatedPresence(Request $request): void
    {
        $user = $request->user();
        if ($user && (! $user->last_seen_at || $user->last_seen_at->lt(now()->subSeconds(20)))) {
            $user->forceFill(['last_seen_at' => now()])->saveQuietly();
        }
    }
}
