<?php

namespace Tests\Feature;

use App\Models\GardenStatus;
use App\Models\GardenStatusComment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GardenStatusCommentTest extends TestCase
{
    use RefreshDatabase;

    private function createStatus(bool $expired = false): GardenStatus
    {
        $admin = User::factory()->create(['is_admin' => true]);

        return GardenStatus::create([
            'user_id' => $admin->id,
            'caption' => 'Estado de prueba',
            'media_type' => 'image',
            'image_path' => 'garden-statuses/test.jpg',
            'expires_at' => $expired ? now()->subMinute() : now()->addHours(24),
        ]);
    }

    public function test_public_visitor_can_comment_and_read_active_status_comments(): void
    {
        $status = $this->createStatus();

        $postResponse = $this->postJson(route('garden-statuses.comments.store', $status), [
            'author_name' => '<b>Lucía</b>',
            'body' => '<script>alert(1)</script>¡Qué hermosa foto!',
        ]);

        $postResponse->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('comment.author_name', 'Lucía')
            ->assertJsonPath('comment.body', 'alert(1)¡Qué hermosa foto!')
            ->assertJsonPath('comment.is_admin_reply', false)
            ->assertJsonPath('comments_count', 1);

        $getResponse = $this->getJson(route('garden-statuses.comments.index', $status));

        $getResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('count', 1)
            ->assertJsonPath('comments.0.author_name', 'Lucía');

        $listResponse = $this->getJson(route('garden-statuses.index'));
        $listResponse->assertOk()
            ->assertJsonPath('statuses.0.comments_count', 1);
    }

    public function test_authenticated_admin_comment_marks_admin_reply_and_uses_user_name(): void
    {
        $status = $this->createStatus();
        $admin = User::factory()->create(['name' => 'Carla Admin', 'is_admin' => true]);

        $response = $this->actingAs($admin)->postJson(route('garden-statuses.comments.store', $status), [
            'body' => 'Gracias por estar aquí.',
        ]);

        $response->assertCreated()
            ->assertJsonPath('comment.author_name', 'Carla Admin')
            ->assertJsonPath('comment.is_admin_reply', true);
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

    public function test_only_admin_can_delete_status_comments(): void
    {
        $status = $this->createStatus();
        $comment = GardenStatusComment::create([
            'garden_status_id' => $status->id,
            'author_name' => 'Visitante',
            'body' => 'Comentario de prueba',
            'is_admin_reply' => false,
        ]);

        $this->deleteJson(route('admin.garden-status-comments.destroy', $comment))
            ->assertUnauthorized();

        $normalUser = User::factory()->create(['id' => 99, 'is_admin' => false]);
        $this->actingAs($normalUser)
            ->deleteJson(route('admin.garden-status-comments.destroy', $comment))
            ->assertForbidden();

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->deleteJson(route('admin.garden-status-comments.destroy', $comment))
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('comments_count', 0);

        $this->assertDatabaseMissing('garden_status_comments', ['id' => $comment->id]);
    }

    public function test_deleting_status_cascades_and_deletes_its_comments(): void
    {
        $status = $this->createStatus();
        $comment = GardenStatusComment::create([
            'garden_status_id' => $status->id,
            'author_name' => 'Sofía',
            'body' => 'Se borrará con el estado',
            'is_admin_reply' => false,
        ]);

        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)
            ->deleteJson(route('admin.garden-statuses.destroy', $status))
            ->assertOk();

        $this->assertDatabaseMissing('garden_status_comments', ['id' => $comment->id]);
    }
}
