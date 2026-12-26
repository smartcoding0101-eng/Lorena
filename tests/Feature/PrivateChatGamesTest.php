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
            ->assertDontSee('data-start-game="battleship"', false)
            ->assertSee('data-start-game="song_guess"', false)
            ->assertSee('data-start-game="bible_50x50"', false)
            ->assertSee('data-start-game="personal_quiz"', false)
            ->assertSee('data-start-game="memory"', false)
            ->assertSee('data-start-game="penalties"', false)
            ->assertSee('data-start-game="intimate_passion"', false);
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

        // Batalla Naval fue eliminada
        $this->postJson('/private-chat/games/start', ['game_type' => 'battleship'])
            ->assertStatus(422);

        // 7) Adivina la Canción: buscador LRCLIB + letra censurando el título + turnos
        \Illuminate\Support\Facades\Http::fake([
            'https://lrclib.net/*' => \Illuminate\Support\Facades\Http::response([
                [
                    'id' => 991,
                    'trackName' => 'Amor Eterno',
                    'artistName' => 'Dúo Jardín',
                    'albumName' => 'Romántico',
                    'duration' => 210,
                    'instrumental' => false,
                    'plainLyrics' => "Tu eres mi amor eterno\nBajo las estrellas brillando\nSiempre juntos caminando\nCon el corazon cantando",
                ],
            ], 200),
        ]);

        $this->postJson('/private-chat/games/start', ['game_type' => 'song_guess'])
            ->assertOk()
            ->assertJsonPath('game.state.phase', 'picking');

        $searchRes = $this->getJson('/private-chat/games/songs/search?q=Amor')
            ->assertOk()
            ->assertJsonPath('results.0.track_name', 'Amor Eterno');

        $lines = $searchRes->json('results.0.lines');
        $this->postJson('/private-chat/games/action', [
            'op' => 'pick_song',
            'payload' => [
                'track_name' => 'Amor Eterno',
                'artist_name' => 'Dúo Jardín',
                'lines' => $lines,
            ],
        ])->assertOk()
            ->assertJsonPath('game.state.phase', 'guessing')
            ->assertJsonPath('game.turn_role', 'guest');

        // Para quien adivina: título oculto, artista oculto y título censurado dentro de la letra
        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'guest',
        ])->assertOk();

        $guesserState = $this->getJson('/private-chat/games/state')->assertOk();
        $this->assertArrayNotHasKey('track_name', $guesserState->json('game.state'));
        $this->assertArrayNotHasKey('artist_name', $guesserState->json('game.state'));
        $this->assertStringContainsString('█████', (string) $guesserState->json('game.state.visible_lines.0'));

        $this->postJson('/private-chat/games/action', [
            'op' => 'guess',
            'payload' => ['attempt' => 'amor eterno'],
        ])->assertOk()
            ->assertJsonPath('correct', true)
            ->assertJsonPath('game.status', 'finished')
            ->assertJsonPath('game.winner_role', 'guest');

        // 8) Pregunta Bíblica 50x50: oculta answer y ref hasta que responda o use comodín
        $bibleStart = $this->postJson('/private-chat/games/start', ['game_type' => 'bible_50x50'])
            ->assertOk()
            ->assertJsonPath('game.state.step', 1);
        $this->assertArrayNotHasKey('answer', $bibleStart->json('game.state.current'));
        $this->assertArrayNotHasKey('ref', $bibleStart->json('game.state.current'));

        $llRes = $this->postJson('/private-chat/games/action', [
            'op' => 'lifeline',
            'payload' => ['type' => 'fifty_fifty'],
        ])->assertOk()
            ->assertJsonPath('game.state.lifelines.guest.fifty_fifty', false);
        $this->assertCount(2, $llRes->json('game.state.eliminated'));

        // 9) 5 Preguntas Personales: preguntas y respuestas secretas ocultas hasta responder
        $this->postJson('/private-chat/games/start', ['game_type' => 'personal_quiz'])
            ->assertOk()
            ->assertJsonPath('game.state.phase', 'writing');

        $guestQuestions = [
            ['q' => 'Mi fruta favorita', 'a' => 'Mango'],
            ['q' => 'Mi color favorito', 'a' => 'Rosa'],
            ['q' => 'Mi ciudad natal', 'a' => 'La Paz'],
            ['q' => 'Mi bebida favorita', 'a' => 'Café'],
            ['q' => 'Mi estación favorita', 'a' => 'Primavera'],
        ];
        $this->postJson('/private-chat/games/action', [
            'op' => 'save_questions',
            'payload' => ['questions' => $guestQuestions],
        ])->assertOk()
            ->assertJsonPath('game.state.my_deck_count', 5);

        $this->withSession([])->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
        ])->assertOk();

        // Admin NO puede ver las 5 preguntas de Guest mientras ambos no terminen de escribir
        $adminWriting = $this->getJson('/private-chat/games/state')->assertOk()
            ->assertJsonPath('game.state.peer_deck_ready', true);
        $this->assertCount(0, $adminWriting->json('game.state.decks.guest'));

        $adminQuestions = [
            ['q' => 'Mi deporte', 'a' => 'Fútbol'],
            ['q' => 'Mi helado', 'a' => 'Chocolate'],
            ['q' => 'Mi película', 'a' => 'Up'],
            ['q' => 'Mi mascota', 'a' => 'Luna'],
            ['q' => 'Mi sueño', 'a' => 'Viajar'],
        ];
        $answeringState = $this->postJson('/private-chat/games/action', [
            'op' => 'save_questions',
            'payload' => ['questions' => $adminQuestions],
        ])->assertOk()
            ->assertJsonPath('game.state.phase', 'answering');

        // Ya ve la pregunta #0 de Guest, pero su respuesta correcta 'Mango' sigue oculta hasta responder
        $this->assertSame('Mi fruta favorita', $answeringState->json('game.state.decks.guest.0.q'));
        $this->assertNull($answeringState->json('game.state.decks.guest.0.a'));

        $this->postJson('/private-chat/games/action', [
            'op' => 'submit_answer',
            'payload' => ['index' => 0, 'attempt' => 'mango'],
        ])->assertOk()
            ->assertJsonPath('correct', true)
            ->assertJsonPath('game.state.decks.guest.0.a', 'Mango');

        // 10) Memoria 3D & Penales 3D siguen operativos
        $this->postJson('/private-chat/games/start', ['game_type' => 'memory'])->assertOk();
        $this->postJson('/private-chat/games/start', ['game_type' => 'penalties'])->assertOk();
    }

    public function test_intimate_passion_couple_game_syncs_and_protects_secrets(): void
    {
        $this->postJson('/private-chat/pair', [
            'password' => 'Admin12345',
            'role' => 'admin',
            'display_name' => 'Administrador',
        ])->assertOk();

        // 11) Pasión & Seducción 18+: preguntas secretas ocultas hasta que ambos confiesan + ruleta y categorías
        $this->postJson('/private-chat/games/start', ['game_type' => 'intimate_passion', 'submode' => 'medium'])
            ->assertOk()
            ->assertJsonPath('game.game_type', 'intimate_passion');

        $this->postJson('/private-chat/games/action', [
            'op' => 'set_filter',
            'payload' => ['category' => 'questions', 'level' => 'intense'],
        ])->assertOk()
            ->assertJsonPath('game.state.card.cat', 'questions');

        $this->postJson('/private-chat/games/action', [
            'op' => 'answer',
            'payload' => ['text' => 'Masaje lento al oído'],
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
            'op' => 'spin_roulette',
            'payload' => ['category' => 'caresses', 'level' => 'medium'],
        ])->assertOk()
            ->assertJsonPath('game.state.roulette.seq', 1);

        $this->postJson('/private-chat/games/action', [
            'op' => 'complete',
            'payload' => ['category' => 'positions', 'level' => 'medium'],
        ])->assertOk()
            ->assertJsonPath('game.scores.guest', 1);
    }
}
