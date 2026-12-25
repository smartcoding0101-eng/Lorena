<?php

namespace Tests\Feature;

use App\Models\PrivateChatMessage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrivateChatGamesTest extends TestCase
{
    use RefreshDatabase;

    public function test_unpaired_user_cannot_access_chat_games(): void
    {
        $this->getJson('/private-chat/games/state')->assertStatus(401);
        $this->postJson('/private-chat/games/start', ['game_type' => 'ludo'])->assertStatus(401);
        $this->postJson('/private-chat/games/action', ['op' => 'roll'])->assertStatus(401);
    }

    public function test_home_renders_couple_games_modal_and_all_six_game_cards(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get('/')
            ->assertOk()
            ->assertDontSee('id="pchat-games-btn"', false)
            ->assertSee('id="pchat-more-games-btn"', false)
            ->assertSee('id="pchat-games-modal"', false)
            ->assertSee('id="pchat-games-sfx-btn"', false)
            ->assertSee('data-start-game="ludo"', false)
            ->assertSee('data-start-game="maze"', false)
            ->assertSee('data-start-game="riddle"', false)
            ->assertSee('data-start-game="connect4"', false)
            ->assertSee('data-start-game="draw"', false)
            ->assertSee('data-start-game="truth_or_dare"', false)
            ->assertSee('data-start-game="battleship"', false)
            ->assertSee('data-start-game="memory"', false)
            ->assertSee('data-start-game="penalties"', false);
    }

    public function test_all_six_in_chat_games_sync_and_protect_secrets(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        // 1) Ludo
        $ludoStart = $this->postJson('/private-chat/games/start', ['game_type' => 'ludo'])
            ->assertOk()
            ->assertJsonPath('game.game_type', 'ludo')
            ->assertJsonPath('game.status', 'active')
            ->assertJsonPath('game.turn_role', 'admin')
            ->assertJsonPath('game.state.roll_seq', 0);

        $ludoRoll = $this->postJson('/private-chat/games/action', ['op' => 'roll'])
            ->assertOk()
            ->assertJsonPath('game.state.roll_seq', 1)
            ->assertJsonPath('game.state.last_roller_role', 'admin');

        $lastDice = (int) $ludoRoll->json('game.state.last_dice');
        $this->assertGreaterThanOrEqual(1, $lastDice);
        $this->assertLessThanOrEqual(6, $lastDice);
        if ($lastDice === 6) {
            $this->assertSame(6, $ludoRoll->json('game.state.dice'));
            $this->postJson('/private-chat/games/action', [
                'op' => 'move_token',
                'payload' => ['token_index' => 0],
            ])->assertOk()
                ->assertJsonPath('game.state.tokens.admin.0', 0)
                ->assertJsonPath('game.turn_role', 'admin');
        } else {
            $this->assertNull($ludoRoll->json('game.state.dice'));
            $this->assertSame('guest', $ludoRoll->json('game.turn_role'));
        }

        // 2) Laberinto (ambos modos: carrera y niebla)
        $mazeRes = $this->postJson('/private-chat/games/start', ['game_type' => 'maze', 'submode' => 'fog'])
            ->assertOk()
            ->assertJsonPath('game.state.submode', 'fog')
            ->assertJsonPath('game.turn_role', 'both');
        $grid = $mazeRes->json('game.state.grid');
        $dir = ($grid[1][2] ?? 1) === 0 ? 'right' : 'down';
        $mazeStep = $this->postJson('/private-chat/games/action', ['op' => 'move_batch', 'payload' => ['dirs' => [$dir]]])
            ->assertOk()
            ->assertJsonPath('game.state.steps.admin', 1);

        $curVer = (int) $mazeStep->json('game.version');
        $this->getJson("/private-chat/games/state?after_ver={$curVer}")
            ->assertOk()
            ->assertJsonPath('unchanged', true);

        // 3) Adivinanzas & Ahorcado: la palabra secreta NO se expone al adivinador
        $this->postJson('/private-chat/games/start', [
            'game_type' => 'riddle',
            'submode' => 'custom',
            'custom_secret' => 'BOLIVIA',
            'custom_hint' => 'Nuestro país',
        ])->assertOk()
            ->assertJsonPath('game.state.word', 'BOLIVIA');

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $guestRiddle = $this->getJson('/private-chat/games/state')->assertOk();
        $this->assertArrayNotHasKey('word', $guestRiddle->json('game.state'));

        $this->postJson('/private-chat/games/action', [
            'op' => 'guess_word',
            'payload' => ['attempt' => 'bolivia'],
        ])->assertOk()
            ->assertJsonPath('correct', true)
            ->assertJsonPath('game.status', 'finished')
            ->assertJsonPath('game.winner_role', 'guest')
            ->assertJsonPath('game.scores.guest', 1);

        // 4) Conecta 4 & Tres en Raya Infinito
        $this->postJson('/private-chat/games/start', ['game_type' => 'connect4', 'submode' => 'infinite_ttt'])
            ->assertOk()
            ->assertJsonPath('game.state.submode', 'infinite_ttt');

        $this->postJson('/private-chat/games/action', ['op' => 'place', 'payload' => ['cell' => 4]])
            ->assertOk()
            ->assertJsonPath('game.state.board.4', 'guest')
            ->assertJsonPath('game.turn_role', 'admin');
    }

    public function test_draw_and_truth_or_dare_sync_and_protect_secrets(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
            'display_name' => 'Carla',
        ])->assertOk();

        // 5) Dibuja y Adivina: secret_word oculto para quien adivina
        $this->postJson('/private-chat/games/start', [
            'game_type' => 'draw',
            'custom_secret' => 'ESTRELLA',
        ])->assertOk()
            ->assertJsonPath('game.state.secret_word', 'ESTRELLA');

        $this->postJson('/private-chat/games/action', [
            'op' => 'stroke',
            'payload' => ['color' => '#be185d', 'width' => 4, 'points' => [[0.1, 0.2], [0.4, 0.5]]],
        ])->assertOk();

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        $adminDrawState = $this->getJson('/private-chat/games/state')->assertOk();
        $this->assertArrayNotHasKey('secret_word', $adminDrawState->json('game.state'));

        $this->postJson('/private-chat/games/action', [
            'op' => 'guess',
            'payload' => ['attempt' => 'estrella'],
        ])->assertOk()
            ->assertJsonPath('correct', true)
            ->assertJsonPath('game.status', 'finished')
            ->assertJsonPath('game.scores.admin', 1);

        // 6) Preguntas en Pareja / Verdad o Reto: respuesta oculta hasta que ambos responden
        $this->postJson('/private-chat/games/start', [
            'game_type' => 'truth_or_dare',
            'submode' => 'romantic',
        ])->assertOk()
            ->assertJsonPath('game.state.revealed', false);

        $this->postJson('/private-chat/games/action', [
            'op' => 'answer',
            'payload' => ['text' => 'Tu risa'],
        ])->assertOk()
            ->assertJsonPath('game.state.revealed', false);

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $this->getJson('/private-chat/games/state')
            ->assertOk()
            ->assertJsonPath('game.state.answers.admin', '__SUBMITTED__')
            ->assertJsonPath('game.state.revealed', false);

        $this->postJson('/private-chat/games/action', [
            'op' => 'answer',
            'payload' => ['text' => 'Nuestras llamadas'],
        ])->assertOk()
            ->assertJsonPath('game.state.revealed', true)
            ->assertJsonPath('game.state.answers.admin', 'Tu risa')
            ->assertJsonPath('game.state.answers.guest', 'Nuestras llamadas');

        $this->postJson('/private-chat/games/stop')
            ->assertOk()
            ->assertJsonPath('game.status', 'idle');

        $this->assertGreaterThan(0, PrivateChatMessage::query()->count());
    }

    public function test_three_new_3d_couple_games_sync_and_protect_secrets(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        // 7) Batalla Naval 3D: barcos rivales ocultos para el visor activo
        $bsStart = $this->postJson('/private-chat/games/start', ['game_type' => 'battleship'])
            ->assertOk()
            ->assertJsonPath('game.game_type', 'battleship')
            ->assertJsonPath('game.state.size', 6);
        $this->assertArrayHasKey('admin', $bsStart->json('game.state.ships'));
        $this->assertArrayNotHasKey('guest', $bsStart->json('game.state.ships'));

        $this->postJson('/private-chat/games/action', ['op' => 'shuffle'])->assertOk();
        $this->postJson('/private-chat/games/action', ['op' => 'fire', 'payload' => ['cell' => 0]])
            ->assertOk()
            ->assertJsonPath('game.state.shot_seq', 1);

        // 8) Memoria 3D: cartas boca abajo no revelan iconos en JSON
        $memStart = $this->postJson('/private-chat/games/start', ['game_type' => 'memory'])
            ->assertOk()
            ->assertJsonPath('game.game_type', 'memory');
        $this->assertCount(16, $memStart->json('game.state.cards'));
        $this->assertNull($memStart->json('game.state.cards.0'));

        $memFlip1 = $this->postJson('/private-chat/games/action', ['op' => 'flip', 'payload' => ['index' => 0]])
            ->assertOk()
            ->assertJsonPath('game.state.flipped.0', 0);
        $this->assertNotNull($memFlip1->json('game.state.cards.0'));
        $this->assertNull($memFlip1->json('game.state.cards.1'));

        $this->postJson('/private-chat/games/action', ['op' => 'flip', 'payload' => ['index' => 1]])
            ->assertOk()
            ->assertJsonPath('game.state.reveal_seq', 1);

        // 9) Penales 3D: elección simultánea secreta hasta que ambos eligen
        $this->postJson('/private-chat/games/start', ['game_type' => 'penalties'])
            ->assertOk()
            ->assertJsonPath('game.game_type', 'penalties')
            ->assertJsonPath('game.state.kicker_role', 'admin');

        $this->postJson('/private-chat/games/action', ['op' => 'kick', 'payload' => ['zone' => 2]])
            ->assertOk()
            ->assertJsonPath('game.state.pending_kick', 2)
            ->assertJsonPath('game.state.shot_seq', 0);

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        // El portero solo ve __LOCKED__, nunca la esquina exacta del pateador
        $this->getJson('/private-chat/games/state')
            ->assertOk()
            ->assertJsonPath('game.state.pending_kick', '__LOCKED__');

        $penResolve = $this->postJson('/private-chat/games/action', ['op' => 'dive', 'payload' => ['zone' => 4]])
            ->assertOk()
            ->assertJsonPath('game.state.shot_seq', 1)
            ->assertJsonPath('game.state.last_shot.goal', true)
            ->assertJsonPath('game.state.goals.admin', 1)
            ->assertJsonPath('game.state.kicker_role', 'guest');
    }
}
