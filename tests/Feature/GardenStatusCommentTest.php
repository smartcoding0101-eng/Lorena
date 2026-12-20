<?php

namespace Tests\Feature;

use App\Models\GardenSetting;
use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GardenStatusCommentTest extends TestCase
{
    use RefreshDatabase;

    private function createStatus(bool $expired = false): GardenStatus
    {
        $admin = User::factory()->create([
            'is_admin' => true,
            'last_seen_at' => now(),
        ]);

        return GardenStatus::create([
            'user_id' => $admin->id,
            'author_name' => $admin->name,
            'is_guest' => false,
            'caption' => 'Estado de prueba',
            'media_type' => 'image',
            'image_path' => 'garden-statuses/test.jpg',
            'expires_at' => $expired ? now()->subMinute() : now()->addHours(24),
        ]);
    }

    public function test_guest_can_upload_status_by_default_and_admin_can_toggle_setting(): void
    {
        Storage::fake('public');

        $file = UploadedFile::fake()->image('momento.jpg', 400, 600);
        $this->postJson(route('garden-statuses.store'), [
            'author_name' => 'Ana Visitante',
            'caption' => '¡Hola jardín! 🌸',
            'images' => [$file],
        ])->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('statuses.0.author_name', 'Ana Visitante')
            ->assertJsonPath('statuses.0.is_guest', true);

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->putJson(route('admin.settings.update'), ['allow_guest_statuses' => false])
            ->assertOk();

        $this->assertFalse(GardenSetting::getBool('allow_guest_statuses', true));

        auth()->logout();

        $file2 = UploadedFile::fake()->image('bloqueado.jpg', 400, 600);
        $this->postJson(route('garden-statuses.store'), [
            'author_name' => 'Pedro',
            'images' => [$file2],
        ])->assertForbidden();
    }

    public function test_public_visitor_can_comment_reply_react_and_read_presence(): void
    {
        $status = $this->createStatus();

        $first = $this->postJson(route('garden-statuses.comments.store', $status), [
            'author_name' => '<b>Lucía</b>',
            'body' => '<script>alert(1)</script>¡Qué hermosa foto!',
        ]);

        $first->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('comment.author_name', 'Lucía')
            ->assertJsonPath('comment.body', 'alert(1)¡Qué hermosa foto!')
            ->assertJsonPath('comment.is_admin_reply', false)
            ->assertJsonPath('admin_presence.is_online', true)
            ->assertJsonPath('comments_count', 1);

        $firstId = $first->json('comment.id');

        $reply = $this->postJson(route('garden-statuses.comments.store', $status), [
            'author_name' => 'Carlos',
            'body' => 'Totalmente de acuerdo 😂',
            'reply_to_id' => $firstId,
        ]);

        $reply->assertCreated()
            ->assertJsonPath('comment.reply_to.id', $firstId)
            ->assertJsonPath('comment.reply_to.author_name', 'Lucía');

        $this->withSession(['chat_actor_id' => 'visitor-1'])
            ->postJson(route('garden-statuses.comments.react', [$status, $firstId]), [
                'emoji' => '❤️',
            ])->assertOk()
            ->assertJsonPath('comment.reactions.❤️', 1);

        // Segundo clic quita la reacción (toggle)
        $this->withSession(['chat_actor_id' => 'visitor-1'])
            ->postJson(route('garden-statuses.comments.react', [$status, $firstId]), [
                'emoji' => '❤️',
            ])->assertOk()
            ->assertJsonPath('comment.reactions', []);
    }

    public function test_guest_can_edit_own_comment_within_30_minutes_and_blocked_afterwards(): void
    {
        $status = $this->createStatus();

        $res = $this->postJson(route('garden-statuses.comments.store', $status), [
            'author_name' => 'Mateo',
            'body' => 'Mensaje original',
        ])->assertCreated();

        $commentId = $res->json('comment.id');
        $editToken = $res->json('edit_token');

        $this->patchJson(route('garden-statuses.comments.update', [$status, $commentId]), [
            'body' => 'Mensaje editado ✨',
            'edit_token' => $editToken,
        ])->assertOk()
            ->assertJsonPath('comment.body', 'Mensaje editado ✨')
            ->assertJsonPath('comment.is_edited', true);

        // Token ajeno rechazado
        $this->patchJson(route('garden-statuses.comments.update', [$status, $commentId]), [
            'body' => 'Intento ajeno',
            'edit_token' => 'token-invalido',
        ])->assertForbidden();

        // Simular que pasaron 31 minutos
        GardenStatusComment::query()->whereKey($commentId)->update([
            'created_at' => now()->subMinutes(31),
        ]);

        $this->patchJson(route('garden-statuses.comments.update', [$status, $commentId]), [
            'body' => 'Edición tardía',
            'edit_token' => $editToken,
        ])->assertForbidden();
    }

    public function test_admin_can_edit_any_comment_anytime_and_delete_comments(): void
    {
        $status = $this->createStatus();
        $comment = GardenStatusComment::create([
            'garden_status_id' => $status->id,
            'author_name' => 'Visitante',
            'body' => 'Comentario antiguo',
            'is_admin_reply' => false,
            'created_at' => now()->subHours(5),
        ]);

        $normalUser = User::factory()->create(['id' => 99, 'is_admin' => false]);
        $this->actingAs($normalUser)
            ->deleteJson(route('admin.garden-status-comments.destroy', $comment))
            ->assertForbidden();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->patchJson(route('garden-statuses.comments.update', [$status, $comment]), [
                'body' => 'Moderado por admin',
            ])->assertOk()
            ->assertJsonPath('comment.body', 'Moderado por admin')
            ->assertJsonPath('comment.is_edited', true);

        $this->actingAs($admin)
            ->deleteJson(route('admin.garden-status-comments.destroy', $comment))
            ->assertOk()
            ->assertJsonPath('comments_count', 0);

        $this->assertDatabaseMissing('garden_status_comments', ['id' => $comment->id]);
    }

    public function test_expired_status_rejects_reading_and_posting_comments(): void
    {
        $status = $this->createStatus(expired: true);

        $this->getJson(route('garden-statuses.comments.index', $status))
            ->assertStatus(410);

        $this->postJson(route('garden-statuses.comments.store', $status), [
            'author_name' => 'Mateo',
            'body' => '¿Todavía se puede comentar?',
        ])->assertStatus(410);
    }
}
