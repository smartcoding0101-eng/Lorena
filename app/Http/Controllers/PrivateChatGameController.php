<?php

namespace App\Http\Controllers;

use App\Models\PrivateChatGame;
use App\Models\PrivateChatMessage;
use App\Services\WebPushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PrivateChatGameController extends Controller
{
    private static ?bool $gamesTableExists = null;

    private const LUDO_SAFE_SQUARES = [0, 8, 13, 21, 26, 34, 39, 47];

    private const MEMORY_ICONS = ['🌹', '💍', '🍫', '🌙', '💌', '🎵', '🥂', '🦋'];

    private const RIDDLE_BANK = [
        ['word' => 'BESO', 'hint' => 'Se da sin perder nada y dice te quiero sin palabras'],
        ['word' => 'ABRAZO', 'hint' => 'Dos personas unidas formando el lugar más seguro'],
        ['word' => 'LUNA', 'hint' => 'Sale cada noche para iluminar nuestras conversaciones'],
        ['word' => 'ESTRELLA', 'hint' => 'Brilla en lo alto y a veces le pedimos deseos'],
        ['word' => 'CORAZON', 'hint' => 'Late más rápido cuando llega un mensaje tuyo'],
        ['word' => 'ROSA', 'hint' => 'Tiene pétalos suaves, aroma dulce y algunas espinas'],
        ['word' => 'BOLIVIA', 'hint' => 'Nuestra tierra hermosa de altura, valles y selva'],
        ['word' => 'CAFE', 'hint' => 'Bebida caliente ideal para charlar sin prisa'],
        ['word' => 'CHOCOLATE', 'hint' => 'Dulce irresistible que alegra cualquier tarde'],
        ['word' => 'ATARDECER', 'hint' => 'Cuando el cielo se pinta de naranja y rosa al caer el día'],
        ['word' => 'MUSICA', 'hint' => 'Tiene ritmo, melodía y la podemos escuchar juntos'],
        ['word' => 'SONRISA', 'hint' => 'La curva más bonita que aparece cuando me haces reír'],
        ['word' => 'SECRETO', 'hint' => 'Algo que solo tú y yo guardamos entre nosotros'],
        ['word' => 'VIAJE', 'hint' => 'Aventura con maletas, fotos y recuerdos nuevos'],
        ['word' => 'CINE', 'hint' => 'Palomitas, pantalla grande o película sincronizada'],
        ['word' => 'LLUVIA', 'hint' => 'Gotas del cielo que invitan a quedarse abrazados'],
        ['word' => 'ARCOIRIS', 'hint' => 'Aparece con siete colores después de la tormenta'],
        ['word' => 'CARTA', 'hint' => 'Mensaje largo escrito desde el fondo del alma'],
        ['word' => 'PROMESA', 'hint' => 'Un compromiso del corazón que se cumple'],
        ['word' => 'SUEÑO', 'hint' => 'Meta bonita que queremos cumplir juntos'],
        ['word' => 'RELOJ', 'hint' => 'Tiene agujas, pero no cose; marca cada hora'],
        ['word' => 'ESPEJO', 'hint' => 'Si le sonríes, te devuelve la sonrisa al instante'],
        ['word' => 'LLAVE', 'hint' => 'Pequeña pieza que abre puertas y corazones'],
        ['word' => 'MARIPOSA', 'hint' => 'Antes fue oruga y ahora vuela llena de colores'],
        ['word' => 'SILENCIO', 'hint' => 'Tan frágil que con solo nombrarlo se rompe'],
        ['word' => 'VIENTO', 'hint' => 'Corre sin tener pies y silba sin tener boca'],
        ['word' => 'SOMBRA', 'hint' => 'Te sigue a todas partes cuando hay luz y desaparece de noche'],
        ['word' => 'ECO', 'hint' => 'Habla sin tener lengua y responde si le gritas'],
        ['word' => 'VELA', 'hint' => 'Mientras más vive en llamas, más pequeña se vuelve'],
        ['word' => 'BRUJULA', 'hint' => 'Siempre señala el norte para no perder el camino'],
        ['word' => 'FOTOGRAFIA', 'hint' => 'Congela un instante feliz para volverlo a mirar'],
        ['word' => 'CANCION', 'hint' => 'Tiene letra y estribillo que te recuerda a alguien'],
        ['word' => 'ALMUADA', 'hint' => 'Te espera cada noche para cuidar tu descanso'],
        ['word' => 'PARAGUAS', 'hint' => 'Solo se abre cuando el cielo empieza a llorar'],
        ['word' => 'TESORO', 'hint' => 'Algo valioso escondido al final de una búsqueda'],
        ['word' => 'COMPLICES', 'hint' => 'Dos personas que se entienden con una sola mirada'],
    ];

    private const DRAW_WORDS = [
        'CORAZON', 'ROSA', 'SOL', 'LUNA', 'ARCOIRIS', 'CASA', 'GATO', 'PERRO', 'MARIPOSA',
        'AVION', 'BARCO', 'COCHE', 'BICICLETA', 'MONTAÑA', 'ARBOL', 'PLAYA', 'ESTRELLA',
        'NUBE', 'LLUVIA', 'CAFE', 'PIZZA', 'HELADO', 'PASTEL', 'GUITARRA', 'AUDIFONOS',
        'MICROFONO', 'CAMARA', 'REGALO', 'CARTA', 'LLAVE', 'RELOJ', 'CORONA', 'DIAMANTE',
        'BODA', 'FUEGO', 'FLOR', 'ABEJA', 'PAJARO', 'PEZ', 'GLOBO', 'ANILLO', 'LIBRO',
        'PARAGUAS', 'COHETE', 'CASTILLO',
    ];

    private const TRUTH_OR_DARE_DECKS = [
        'romantic' => [
            ['kind' => 'Pregunta', 'text' => '¿Cuál fue el primer detalle o gesto mío que te hizo sonreír?'],
            ['kind' => 'Pregunta', 'text' => 'Si pudiéramos teletransportarnos hoy mismo a cualquier lugar juntos, ¿a dónde iríamos?'],
            ['kind' => 'Verdad', 'text' => '¿Qué canción escuchas y te hace pensar al instante en nosotros?'],
            ['kind' => 'Reto', 'text' => 'Envía en el chat una nota de voz de 10 segundos diciendo algo lindo sin reírte 🎤'],
            ['kind' => 'Pregunta', 'text' => '¿Qué momento nuestro repetirías exactamente igual si pudieras volver atrás un día?'],
            ['kind' => 'Verdad', 'text' => '¿Qué apodo o forma en que te llamo te gusta más escuchar?'],
            ['kind' => 'Reto', 'text' => 'Elige una canción de la lista guardada del chat y ponla para escucharla juntos ahora 🎵'],
            ['kind' => 'Pregunta', 'text' => 'Describe nuestra cita perfecta de fin de semana en tres palabras o una frase corta.'],
            ['kind' => 'Verdad', 'text' => '¿Qué es lo que más admiras de nuestra forma de hablar y apoyarnos?'],
            ['kind' => 'Reto', 'text' => 'Tómate o manda una foto/sticker en el chat que resuma cómo te sientes ahora mismo ✨'],
        ],
        'fun' => [
            ['kind' => 'Verdad', 'text' => '¿Cuál es esa manía graciosa mía que ya reconoces al instante?'],
            ['kind' => 'Reto', 'text' => 'Manda una nota de voz cantando 5 segundos de la canción que tengas en la cabeza 🎶'],
            ['kind' => 'Pregunta', 'text' => 'Si fuéramos un dúo en una película, ¿sería comedia romántica, acción o aventura?'],
            ['kind' => 'Verdad', 'text' => '¿Qué comida podríamos comer juntos toda una semana sin aburrirnos?'],
            ['kind' => 'Reto', 'text' => 'Responde el siguiente mensaje en el chat usando solamente emojis 😂'],
            ['kind' => 'Pregunta', 'text' => '¿Quién de los dos tarda más en elegir qué película ver?'],
            ['kind' => 'Verdad', 'text' => '¿Qué súper poder inútil pero divertido elegirías tener?'],
            ['kind' => 'Reto', 'text' => 'Cambia el tema de colores del chat por uno nuevo durante esta partida 🎨'],
            ['kind' => 'Pregunta', 'text' => '¿Quién dice primero "te extraño" o manda el primer buen día?'],
            ['kind' => 'Reto', 'text' => 'Escribe un piropo exagerado o chiste corto en el chat ahora mismo 💌'],
        ],
        'memories' => [
            ['kind' => 'Recuerdo', 'text' => '¿Qué conversación nuestra por chat se te quedó grabada para siempre?'],
            ['kind' => 'Recuerdo', 'text' => '¿Cuál fue el día que más nos reímos juntos y por qué?'],
            ['kind' => 'Pregunta', 'text' => '¿Qué meta importante te gustaría celebrar juntos dentro de un año?'],
            ['kind' => 'Recuerdo', 'text' => 'Si pusieras título de película a nuestra historia hasta hoy, ¿cuál sería?'],
            ['kind' => 'Verdad', 'text' => '¿Qué foto nuestra guardas como tu favorita o especial?'],
            ['kind' => 'Pregunta', 'text' => '¿Qué lugar de Bolivia o del mundo nos falta visitar juntos?'],
            ['kind' => 'Recuerdo', 'text' => '¿Cuál fue la sorpresa más bonita que recuerdas entre nosotros?'],
            ['kind' => 'Reto', 'text' => 'Manda al chat un recuerdo breve de algo bonito que vivimos este mes 🌸'],
        ],
    ];

    private static function tableExists(): bool
    {
        if (self::$gamesTableExists === true) {
            return true;
        }
        self::$gamesTableExists = Schema::hasTable('private_chat_games');

        return self::$gamesTableExists;
    }

    public static function gamePayload(string $viewerRole): array
    {
        if (! self::tableExists()) {
            return [
                'status' => 'idle',
                'game_type' => null,
                'scores' => ['admin' => 0, 'guest' => 0],
                'version' => 1,
            ];
        }

        $game = PrivateChatGame::singleton();

        return self::serializeGame($game, $viewerRole);
    }

    public static function serializeGame(PrivateChatGame $game, string $viewerRole): array
    {
        $state = is_array($game->state_json) ? $game->state_json : [];
        $sanitized = self::sanitizeStateForViewer($game, $state, $viewerRole);
        $scores = is_array($game->scores_json) ? $game->scores_json : ['admin' => 0, 'guest' => 0];

        return [
            'game_type' => $game->game_type,
            'status' => $game->status ?: 'idle',
            'host_role' => $game->host_role,
            'turn_role' => $game->turn_role,
            'winner_role' => $game->winner_role,
            'is_my_turn' => $game->status === 'active'
                && ($game->turn_role === $viewerRole || $game->turn_role === 'both'),
            'state' => $sanitized,
            'scores' => [
                'admin' => (int) ($scores['admin'] ?? 0),
                'guest' => (int) ($scores['guest'] ?? 0),
            ],
            'last_action_label' => $game->last_action_label,
            'version' => (int) ($game->version ?? 1),
            'updated_at_ms' => $game->updated_at ? $game->updated_at->getTimestampMs() : null,
        ];
    }

    private static function sanitizeStateForViewer(PrivateChatGame $game, array $state, string $viewerRole): array
    {
        $type = $game->game_type;
        $isActive = $game->status === 'active';

        if ($type === 'ludo' && $isActive && $game->turn_role === $viewerRole && isset($state['dice']) && $state['dice'] !== null) {
            $state['legal_tokens'] = self::computeLudoLegalTokens($state['tokens'][$viewerRole] ?? [-1, -1, -1, -1], (int) $state['dice']);
        }

        if ($type === 'riddle' && $isActive) {
            $setter = $state['setter_role'] ?? null;
            if ($setter !== $viewerRole) {
                unset($state['word']);
            }
        }

        if ($type === 'draw' && $isActive) {
            $drawer = $state['drawer_role'] ?? 'admin';
            if ($drawer !== $viewerRole) {
                $secret = (string) ($state['secret_word'] ?? '');
                $state['word_length'] = mb_strlen($secret, 'UTF-8');
                $state['masked_word'] = self::maskWordForHint($secret, $state['revealed_indices'] ?? []);
                unset($state['secret_word']);
            }
        }

        if ($type === 'truth_or_dare') {
            $answers = is_array($state['answers'] ?? null) ? $state['answers'] : [];
            $bothAnswered = ($answers['admin'] ?? null) !== null && ($answers['guest'] ?? null) !== null;
            if (! $bothAnswered && $isActive) {
                $other = $viewerRole === 'admin' ? 'guest' : 'admin';
                $filtered = $answers;
                if (($filtered[$other] ?? null) !== null) {
                    $filtered[$other] = '__SUBMITTED__';
                }
                $state['answers'] = $filtered;
            }
            $state['revealed'] = $bothAnswered;
        }

        if ($type === 'battleship') {
            $other = $viewerRole === 'admin' ? 'guest' : 'admin';
            $enemyFleet = is_array($state['ships'][$other] ?? null) ? $state['ships'][$other] : [];
            if ($isActive) {
                $sunkIds = $state['sunk'][$viewerRole] ?? [];
                $state['sunk_enemy_ships'] = array_values(array_filter(
                    $enemyFleet,
                    fn ($s) => in_array($s['id'] ?? '', $sunkIds, true)
                ));
                if (isset($state['ships'][$other])) {
                    unset($state['ships'][$other]);
                }
            } else {
                $state['sunk_enemy_ships'] = array_values($enemyFleet);
            }
        }

        if ($type === 'memory') {
            $cards = is_array($state['cards'] ?? null) ? $state['cards'] : [];
            $matched = array_map('intval', is_array($state['matched'] ?? null) ? $state['matched'] : []);
            $flipped = array_map('intval', is_array($state['flipped'] ?? null) ? $state['flipped'] : []);
            $visible = [];
            foreach ($cards as $idx => $icon) {
                if (in_array((int) $idx, $matched, true) || in_array((int) $idx, $flipped, true) || ! $isActive) {
                    $visible[$idx] = $icon;
                } else {
                    $visible[$idx] = null;
                }
            }
            $state['cards'] = $visible;
        }

        if ($type === 'penalties' && $isActive) {
            $kicker = $state['kicker_role'] ?? 'admin';
            if ($viewerRole !== $kicker && ($state['pending_kick'] ?? null) !== null) {
                $state['pending_kick'] = '__LOCKED__';
            }
            if ($viewerRole === $kicker && ($state['pending_dive'] ?? null) !== null) {
                $state['pending_dive'] = '__LOCKED__';
            }
        }

        return $state;
    }

    public function state(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $afterVer = (int) $request->query('after_ver', 0);
        if ($afterVer > 0 && self::tableExists()) {
            $curVer = (int) (PrivateChatGame::query()->where('id', 1)->value('version') ?? 1);
            if ($curVer === $afterVer) {
                return response()->json([
                    'success' => true,
                    'unchanged' => true,
                    'version' => $curVer,
                ]);
            }
        }

        return response()->json([
            'success' => true,
            'game' => self::gamePayload($paired['role']),
        ]);
    }

    public function start(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }
        if (! self::tableExists()) {
            return response()->json(['success' => false, 'message' => 'Falta ejecutar php artisan migrate.'], 500);
        }

        $validated = $request->validate([
            'game_type' => ['required', 'string', 'in:ludo,maze,riddle,connect4,draw,truth_or_dare,battleship,memory,penalties'],
            'submode' => ['nullable', 'string', 'max:40'],
            'custom_secret' => ['nullable', 'string', 'max:40'],
            'custom_hint' => ['nullable', 'string', 'max:180'],
        ]);

        $myRole = $paired['role'] === 'admin' ? 'admin' : 'guest';
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';
        $type = $validated['game_type'];
        $submode = trim((string) ($validated['submode'] ?? ''));

        $game = DB::transaction(function () use ($myRole, $type, $submode, $validated, $paired) {
            $g = PrivateChatGame::singleton();
            $g = PrivateChatGame::query()->where('id', $g->id)->lockForUpdate()->first() ?: $g;

            [$turnRole, $initialState, $actionLabel] = self::buildInitialGameState(
                $type,
                $submode,
                $myRole,
                $paired['name'],
                $validated['custom_secret'] ?? null,
                $validated['custom_hint'] ?? null
            );

            $g->forceFill([
                'game_type' => $type,
                'status' => 'active',
                'host_role' => $myRole,
                'turn_role' => $turnRole,
                'winner_role' => null,
                'state_json' => $initialState,
                'last_action_label' => $actionLabel,
                'version' => (int) $g->version + 1,
            ])->save();

            return $g->fresh();
        });

        self::notifyGamePush($peerRole, '🎮 ' . $paired['name'] . ' inició un juego', $game->last_action_label ?: 'Entra para jugar juntos', (int) $game->version);

        return response()->json([
            'success' => true,
            'game' => self::serializeGame($game, $myRole),
        ]);
    }

    public function action(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }
        if (! self::tableExists()) {
            return response()->json(['success' => false, 'message' => 'Falta ejecutar php artisan migrate.'], 500);
        }

        $validated = $request->validate([
            'op' => ['required', 'string', 'max:40'],
            'payload' => ['nullable', 'array'],
        ]);

        $myRole = $paired['role'] === 'admin' ? 'admin' : 'guest';
        $peerRole = $myRole === 'admin' ? 'guest' : 'admin';
        $op = $validated['op'];
        $payload = is_array($validated['payload'] ?? null) ? $validated['payload'] : [];

        $result = DB::transaction(function () use ($myRole, $paired, $op, $payload) {
            $g = PrivateChatGame::singleton();
            $g = PrivateChatGame::query()->where('id', $g->id)->lockForUpdate()->first() ?: $g;

            if ($g->status !== 'active' && ! in_array($op, ['next_card', 'new_round'], true)) {
                return ['error' => 'La partida actual ya terminó.', 'status' => 422, 'game' => $g];
            }

            return match ($g->game_type) {
                'ludo' => self::handleLudoAction($g, $myRole, $paired['name'], $op, $payload),
                'maze' => self::handleMazeAction($g, $myRole, $paired['name'], $op, $payload),
                'riddle' => self::handleRiddleAction($g, $myRole, $paired['name'], $op, $payload),
                'connect4' => self::handleConnect4Action($g, $myRole, $paired['name'], $op, $payload),
                'draw' => self::handleDrawAction($g, $myRole, $paired['name'], $op, $payload),
                'truth_or_dare' => self::handleTruthOrDareAction($g, $myRole, $paired['name'], $op, $payload),
                'battleship' => self::handleBattleshipAction($g, $myRole, $paired['name'], $op, $payload),
                'memory' => self::handleMemoryAction($g, $myRole, $paired['name'], $op, $payload),
                'penalties' => self::handlePenaltiesAction($g, $myRole, $paired['name'], $op, $payload),
                default => ['error' => 'Tipo de juego no válido.', 'status' => 422, 'game' => $g],
            };
        });

        if (! empty($result['error'])) {
            return response()->json([
                'success' => false,
                'message' => $result['error'],
                'game' => self::serializeGame($result['game'], $myRole),
            ], $result['status'] ?? 422);
        }

        /** @var PrivateChatGame $updatedGame */
        $updatedGame = $result['game'];

        if (! empty($result['notify_peer'])) {
            self::notifyGamePush(
                $peerRole,
                (string) ($result['notify_title'] ?? ('🎮 Turno en ' . self::gameTitle($updatedGame->game_type))),
                (string) ($result['notify_body'] ?? ($updatedGame->last_action_label ?: 'Tu pareja acaba de jugar')),
                (int) $updatedGame->version
            );
        }

        if (! empty($result['record_chat'])) {
            self::recordGameChatBubble($myRole, $paired['name'], (string) $result['record_chat']);
        }

        return response()->json([
            'success' => true,
            'correct' => $result['correct'] ?? null,
            'game' => self::serializeGame($updatedGame, $myRole),
        ]);
    }

    public function react(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'emoji' => ['required', 'string', 'in:😂,🔥,❤️,😮,👏,😜,🏆,💨'],
        ]);

        $myRole = $paired['role'] === 'admin' ? 'admin' : 'guest';

        $game = DB::transaction(function () use ($paired, $myRole, $validated) {
            $g = PrivateChatGame::singleton();
            $g = PrivateChatGame::query()->where('id', $g->id)->lockForUpdate()->first() ?: $g;
            $state = is_array($g->state_json) ? $g->state_json : [];
            $state['last_reaction'] = [
                'emoji' => $validated['emoji'],
                'sender_role' => $myRole,
                'sender_name' => $paired['name'],
                'ts' => (int) round(microtime(true) * 1000),
            ];
            $g->forceFill([
                'state_json' => $state,
                'version' => (int) $g->version + 1,
            ])->save();

            return $g->fresh();
        });

        return response()->json([
            'success' => true,
            'game' => self::serializeGame($game, $myRole),
        ]);
    }

    public function stop(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }
        if (! self::tableExists()) {
            return response()->json(['success' => true, 'game' => self::gamePayload($paired['role'])]);
        }

        $myRole = $paired['role'] === 'admin' ? 'admin' : 'guest';

        $game = DB::transaction(function () use ($paired) {
            $g = PrivateChatGame::singleton();
            $g = PrivateChatGame::query()->where('id', $g->id)->lockForUpdate()->first() ?: $g;
            $g->forceFill([
                'status' => 'idle',
                'game_type' => null,
                'turn_role' => null,
                'winner_role' => null,
                'state_json' => [],
                'last_action_label' => $paired['name'] . ' cerró la sala de juegos',
                'version' => (int) $g->version + 1,
            ])->save();

            return $g->fresh();
        });

        return response()->json([
            'success' => true,
            'game' => self::serializeGame($game, $myRole),
        ]);
    }

    private static function buildInitialGameState(
        string $type,
        string $submode,
        string $hostRole,
        string $hostName,
        ?string $customSecret = null,
        ?string $customHint = null
    ): array {
        return match ($type) {
            'ludo' => [
                $hostRole,
                [
                    'tokens' => [
                        'admin' => [-1, -1, -1, -1],
                        'guest' => [-1, -1, -1, -1],
                    ],
                    'dice' => null,
                    'last_dice' => null,
                    'roll_seq' => 0,
                    'last_roller_role' => null,
                    'last_move' => null,
                    'six_streak' => 0,
                    'log' => $hostName . ' tirará primero el dado 🎲 (saca 6 para salir a la partida)',
                ],
                '🎲 Ludo Romántico iniciado por ' . $hostName,
            ],
            'maze' => [
                'both',
                [
                    'submode' => $submode === 'fog' ? 'fog' : 'race',
                    'size' => 15,
                    'grid' => self::generateMazeGrid(15, 15),
                    'goal' => [7, 7],
                    'positions' => [
                        'admin' => [1, 1],
                        'guest' => [13, 13],
                    ],
                    'steps' => ['admin' => 0, 'guest' => 0],
                ],
                '🌀 Carrera de Laberinto (' . ($submode === 'fog' ? 'Niebla' : 'Carrera') . ') iniciada',
            ],
            'riddle' => (function () use ($submode, $hostRole, $hostName, $customSecret, $customHint) {
                $cleanCustom = self::normalizeGuessWord((string) $customSecret);
                if ($submode === 'custom' && mb_strlen($cleanCustom, 'UTF-8') >= 2) {
                    $word = $cleanCustom;
                    $hint = trim(strip_tags((string) $customHint)) ?: ('Pista secreta puesta por ' . $hostName);
                    $setter = $hostRole;
                    $turn = $hostRole === 'admin' ? 'guest' : 'admin';
                } else {
                    $entry = self::RIDDLE_BANK[array_rand(self::RIDDLE_BANK)];
                    $word = self::normalizeGuessWord($entry['word']);
                    $hint = $entry['hint'];
                    $setter = 'bank';
                    $turn = 'both';
                }

                return [
                    $turn,
                    [
                        'submode' => $setter === 'bank' ? 'bank' : 'custom',
                        'setter_role' => $setter,
                        'word' => $word,
                        'masked' => self::computeMaskedChars($word, []),
                        'hint' => $hint,
                        'guessed_letters' => [],
                        'wrong_count' => 0,
                        'max_wrong' => 6,
                    ],
                    '🧩 Nueva adivinanza lista para resolver',
                ];
            })(),
            'connect4' => (function () use ($submode, $hostRole, $hostName) {
                $isInf = $submode === 'infinite_ttt';

                return [
                    $hostRole,
                    $isInf
                        ? [
                            'submode' => 'infinite_ttt',
                            'board' => array_fill(0, 9, null),
                            'queues' => ['admin' => [], 'guest' => []],
                            'win_line' => null,
                        ]
                        : [
                            'submode' => 'classic',
                            'rows' => 6,
                            'cols' => 7,
                            'board' => array_fill(0, 42, null),
                            'win_cells' => null,
                        ],
                    ($isInf ? '❌ Tres en Raya Infinito' : '🔴 Conecta 4') . ' · Turno de ' . $hostName,
                ];
            })(),
            'draw' => (function () use ($hostRole, $hostName, $customSecret) {
                $cleanCustom = self::normalizeGuessWord((string) $customSecret);
                $word = mb_strlen($cleanCustom, 'UTF-8') >= 2
                    ? $cleanCustom
                    : self::DRAW_WORDS[array_rand(self::DRAW_WORDS)];

                return [
                    $hostRole,
                    [
                        'drawer_role' => $hostRole,
                        'drawer_name' => $hostName,
                        'secret_word' => $word,
                        'revealed_indices' => [],
                        'strokes' => [],
                        'wrong_guesses' => [],
                    ],
                    '🎨 ' . $hostName . ' está dibujando para que adivines',
                ];
            })(),
            'truth_or_dare' => (function () use ($submode) {
                $deckKey = array_key_exists($submode, self::TRUTH_OR_DARE_DECKS) ? $submode : 'romantic';
                $deck = self::TRUTH_OR_DARE_DECKS[$deckKey];
                $card = $deck[array_rand($deck)];

                return [
                    'both',
                    [
                        'deck' => $deckKey,
                        'card' => $card,
                        'answers' => ['admin' => null, 'guest' => null],
                        'card_num' => 1,
                    ],
                    '💌 Nueva carta en pareja: ' . $card['kind'],
                ];
            })(),
            'battleship' => [
                $hostRole,
                [
                    'size' => 6,
                    'ships' => [
                        'admin' => self::generateBattleshipFleet(6),
                        'guest' => self::generateBattleshipFleet(6),
                    ],
                    'shots' => ['admin' => [], 'guest' => []],
                    'hits' => ['admin' => [], 'guest' => []],
                    'sunk' => ['admin' => [], 'guest' => []],
                    'last_shot' => null,
                    'shot_seq' => 0,
                ],
                '⚓ Batalla Naval 3D iniciada · Turno de ' . $hostName,
            ],
            'memory' => (function () use ($hostRole, $hostName) {
                $deck = array_merge(self::MEMORY_ICONS, self::MEMORY_ICONS);
                shuffle($deck);

                return [
                    $hostRole,
                    [
                        'cards' => array_values($deck),
                        'flipped' => [],
                        'matched' => [],
                        'pairs' => ['admin' => 0, 'guest' => 0],
                        'last_reveal' => null,
                        'reveal_seq' => 0,
                    ],
                    '🃏 Memoria Romántica 3D · Turno de ' . $hostName,
                ];
            })(),
            'penalties' => [
                'both',
                [
                    'max_kicks' => 3,
                    'round' => 1,
                    'kicker_role' => $hostRole,
                    'keeper_role' => $hostRole === 'admin' ? 'guest' : 'admin',
                    'kicks_taken' => ['admin' => 0, 'guest' => 0],
                    'goals' => ['admin' => 0, 'guest' => 0],
                    'pending_kick' => null,
                    'pending_dive' => null,
                    'last_shot' => null,
                    'shot_seq' => 0,
                    'history' => [],
                ],
                '⚽ Duelo de Penales 3D · Tiro #1 listo',
            ],
        };
    }

    // ── 1. LUDO ROMÁNTICO ────────────────────────────────────────────────────
    private static function computeLudoLegalTokens(array $playerTokens, int $dice): array
    {
        $legal = [];
        foreach ($playerTokens as $idx => $pos) {
            $pos = (int) $pos;
            if ($pos === -1 && $dice === 6) {
                $legal[] = $idx;
            } elseif ($pos >= 0 && $pos < 56 && ($pos + $dice) <= 56) {
                $legal[] = $idx;
            }
        }

        return $legal;
    }

    private static function handleLudoAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        if ($g->turn_role !== $role) {
            return ['error' => 'Aún es el turno de tu pareja.', 'status' => 422, 'game' => $g];
        }

        $state = is_array($g->state_json) ? $g->state_json : [];
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if ($op === 'roll') {
            if (($state['dice'] ?? null) !== null) {
                return ['error' => 'Ya tiraste el dado; mueve una ficha.', 'status' => 422, 'game' => $g];
            }

            $dice = random_int(1, 6);
            $state['last_dice'] = $dice;
            $state['roll_seq'] = (int) ($state['roll_seq'] ?? 0) + 1;
            $state['last_roller_role'] = $role;
            $myTokens = $state['tokens'][$role] ?? [-1, -1, -1, -1];
            $legal = self::computeLudoLegalTokens($myTokens, $dice);

            if (empty($legal)) {
                $state['dice'] = null;
                $state['six_streak'] = 0;
                $allInBase = collect($myTokens)->every(fn ($p) => (int) $p === -1);
                $state['log'] = $allInBase
                    ? "{$name} sacó {$dice} · necesita 6 para salir a la partida (pasa turno)"
                    : "{$name} sacó {$dice} (sin jugadas legales · pasa turno)";
                $g->forceFill([
                    'turn_role' => $peer,
                    'state_json' => $state,
                    'last_action_label' => $state['log'],
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'notify_peer' => true,
                    'notify_body' => "Sacó {$dice} y pasó el turno. ¡Te toca en Ludo! 🎲",
                ];
            }

            $state['dice'] = $dice;
            $hasBaseToken = collect($legal)->contains(fn ($idx) => (int) ($myTokens[$idx] ?? -1) === -1);
            if ($dice === 6 && $hasBaseToken) {
                $state['log'] = "{$name} ¡sacó 6! Sales a la partida y repites turno 🎲";
            } elseif ($dice === 6) {
                $state['log'] = "{$name} ¡sacó 6! Elige ficha y repites turno 🎲";
            } else {
                $state['log'] = "{$name} sacó {$dice} · elige ficha";
            }
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $state['log'],
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op === 'move_token') {
            $dice = $state['dice'] ?? null;
            if ($dice === null) {
                return ['error' => 'Primero lanza el dado.', 'status' => 422, 'game' => $g];
            }
            $dice = (int) $dice;
            $tokenIdx = (int) ($payload['token_index'] ?? -1);
            $myTokens = $state['tokens'][$role] ?? [-1, -1, -1, -1];
            $legal = self::computeLudoLegalTokens($myTokens, $dice);

            if (! in_array($tokenIdx, $legal, true)) {
                return ['error' => 'Esa ficha no puede moverse con este dado.', 'status' => 422, 'game' => $g];
            }

            $oldPos = (int) $myTokens[$tokenIdx];
            $newPos = $oldPos === -1 ? 0 : ($oldPos + $dice);
            $myTokens[$tokenIdx] = $newPos;
            $state['tokens'][$role] = array_values($myTokens);
            $enteredBoard = $oldPos === -1 && $newPos === 0;

            $captured = false;
            if ($newPos >= 0 && $newPos <= 50) {
                $myOffset = $role === 'admin' ? 0 : 26;
                $myGlobal = ($myOffset + $newPos) % 52;
                if (! in_array($myGlobal, self::LUDO_SAFE_SQUARES, true)) {
                    $peerOffset = $peer === 'admin' ? 0 : 26;
                    $peerTokens = $state['tokens'][$peer] ?? [-1, -1, -1, -1];
                    foreach ($peerTokens as $pIdx => $pPos) {
                        $pPos = (int) $pPos;
                        if ($pPos >= 0 && $pPos <= 50) {
                            $pGlobal = ($peerOffset + $pPos) % 52;
                            if ($pGlobal === $myGlobal) {
                                $peerTokens[$pIdx] = -1;
                                $captured = true;
                            }
                        }
                    }
                    $state['tokens'][$peer] = array_values($peerTokens);
                }
            }

            $allHome = collect($myTokens)->every(fn ($p) => (int) $p === 56);
            $state['dice'] = null;

            if ($allHome) {
                $scores = self::incrementScore($g, $role);
                $state['log'] = "🏆 ¡{$name} metió sus 4 fichas y ganó Ludo!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $role,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $state['log'],
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'notify_peer' => true,
                    'notify_title' => '🏆 Fin de Ludo',
                    'notify_body' => $state['log'],
                    'record_chat' => "🏆 {$name} ganó la partida de Ludo Romántico",
                ];
            }

            $bonusTurn = $dice === 6 || $captured || $newPos === 56;
            $streak = $dice === 6 ? ((int) ($state['six_streak'] ?? 0) + 1) : 0;
            if ($streak >= 3) {
                $bonusTurn = false;
                $streak = 0;
            }
            $state['six_streak'] = $streak;

            $nextTurn = $bonusTurn ? $role : $peer;
            $state['last_move'] = [
                'role' => $role,
                'token_index' => $tokenIdx,
                'from' => $oldPos,
                'to' => $newPos,
                'dice' => $dice,
                'captured' => $captured,
            ];
            $moveDesc = $enteredBoard ? 'salió a la partida' : "movió ficha (+{$dice})";
            $extraDesc = $captured ? ' · 💥 ¡Capturó ficha!' : ($newPos === 56 ? ' · 🏁 ¡Ficha en meta!' : ($dice === 6 && $bonusTurn ? ' · 🎲 ¡Repite turno!' : ''));
            $state['log'] = "{$name} {$moveDesc}{$extraDesc}";

            $g->forceFill([
                'turn_role' => $nextTurn,
                'state_json' => $state,
                'last_action_label' => $state['log'],
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => $nextTurn === $peer,
                'notify_body' => $state['log'] . ' · ¡Es tu turno en Ludo!',
            ];
        }

        return ['error' => 'Acción Ludo inválida.', 'status' => 422, 'game' => $g];
    }

    // ── 2. LABERINTO EN VIVO ─────────────────────────────────────────────────
    private static function generateMazeGrid(int $rows, int $cols): array
    {
        $grid = array_fill(0, $rows, array_fill(0, $cols, 1));
        $dirs = [[-2, 0], [2, 0], [0, -2], [0, 2]];
        $stack = [[1, 1]];
        $grid[1][1] = 0;

        while (! empty($stack)) {
            [$r, $c] = end($stack);
            $shuffled = $dirs;
            shuffle($shuffled);
            $moved = false;
            foreach ($shuffled as [$dr, $dc]) {
                $nr = $r + $dr;
                $nc = $c + $dc;
                if ($nr > 0 && $nr < $rows - 1 && $nc > 0 && $nc < $cols - 1 && $grid[$nr][$nc] === 1) {
                    $grid[$r + intdiv($dr, 2)][$c + intdiv($dc, 2)] = 0;
                    $grid[$nr][$nc] = 0;
                    $stack[] = [$nr, $nc];
                    $moved = true;
                    break;
                }
            }
            if (! $moved) {
                array_pop($stack);
            }
        }

        // Asegurar meta central y salidas limpias
        $mid = intdiv($rows, 2);
        $grid[$mid][$mid] = 0;
        $grid[1][1] = 0;
        $grid[$rows - 2][$cols - 2] = 0;

        return $grid;
    }

    private static function handleMazeAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        if (! in_array($op, ['move', 'move_batch'], true)) {
            return ['error' => 'Acción no válida en Laberinto.', 'status' => 422, 'game' => $g];
        }

        $state = is_array($g->state_json) ? $g->state_json : [];
        $grid = $state['grid'] ?? [];
        $size = (int) ($state['size'] ?? count($grid));
        [$r, $c] = $state['positions'][$role] ?? [1, 1];
        [$gr, $gc] = $state['goal'] ?? [7, 7];

        $dirsList = $op === 'move_batch'
            ? array_slice(is_array($payload['dirs'] ?? null) ? $payload['dirs'] : [], 0, 12)
            : [(string) ($payload['dir'] ?? '')];

        $movedCount = 0;
        $reachedGoal = false;

        foreach ($dirsList as $dir) {
            $delta = match ((string) $dir) {
                'up' => [-1, 0],
                'down' => [1, 0],
                'left' => [0, -1],
                'right' => [0, 1],
                default => null,
            };
            if (! $delta) {
                if ($op === 'move') {
                    return ['error' => 'Dirección inválida.', 'status' => 422, 'game' => $g];
                }
                break;
            }
            $nr = (int) $r + $delta[0];
            $nc = (int) $c + $delta[1];
            if ($nr < 0 || $nc < 0 || $nr >= $size || $nc >= $size || (int) ($grid[$nr][$nc] ?? 1) === 1) {
                if ($op === 'move') {
                    return ['error' => 'Hay muro en esa dirección.', 'status' => 422, 'game' => $g];
                }
                break;
            }
            $r = $nr;
            $c = $nc;
            $movedCount++;
            if ($r === (int) $gr && $c === (int) $gc) {
                $reachedGoal = true;
                break;
            }
        }

        if ($movedCount === 0) {
            return ['game' => $g];
        }

        $state['positions'][$role] = [$r, $c];
        $state['steps'][$role] = (int) ($state['steps'][$role] ?? 0) + $movedCount;

        if ($reachedGoal) {
            $scores = self::incrementScore($g, $role);
            $label = "🏆 ¡{$name} llegó primero al corazón del laberinto!";
            $g->forceFill([
                'status' => 'finished',
                'turn_role' => null,
                'winner_role' => $role,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => true,
                'notify_title' => '🌀 Fin del Laberinto',
                'notify_body' => $label,
                'record_chat' => "🌀 {$name} ganó la Carrera de Laberinto en {$state['steps'][$role]} pasos",
            ];
        }

        $g->forceFill([
            'state_json' => $state,
            'last_action_label' => "{$name} avanzó ({$state['steps'][$role]} pasos)",
            'version' => (int) $g->version + 1,
        ])->save();

        return ['game' => $g->fresh()];
    }

    // ── 3. ADIVINANZAS & AHORCADO DÚO ────────────────────────────────────────
    private static function computeMaskedChars(string $word, array $guessed): array
    {
        $chars = mb_str_split($word, 1, 'UTF-8');
        $out = [];
        foreach ($chars as $ch) {
            if ($ch === ' ') {
                $out[] = ' ';
            } else {
                $out[] = in_array($ch, $guessed, true) ? $ch : '_';
            }
        }

        return $out;
    }

    private static function handleRiddleAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $setter = $state['setter_role'] ?? 'bank';
        if ($setter === $role) {
            return ['error' => 'Tú pusiste el acertijo secreto, ¡espera a que tu pareja adivine!', 'status' => 422, 'game' => $g];
        }

        $word = (string) ($state['word'] ?? '');
        $guessed = array_values(is_array($state['guessed_letters'] ?? null) ? $state['guessed_letters'] : []);
        $wrong = (int) ($state['wrong_count'] ?? 0);
        $maxWrong = (int) ($state['max_wrong'] ?? 6);

        if ($op === 'guess_letter') {
            $letter = self::normalizeGuessWord((string) ($payload['letter'] ?? ''));
            if (mb_strlen($letter, 'UTF-8') !== 1) {
                return ['error' => 'Ingresa una sola letra válida.', 'status' => 422, 'game' => $g];
            }
            if (in_array($letter, $guessed, true)) {
                return ['error' => 'Esa letra ya fue probada.', 'status' => 422, 'game' => $g];
            }

            $guessed[] = $letter;
            $hit = str_contains($word, $letter);
            if (! $hit) {
                $wrong++;
            }

            $masked = self::computeMaskedChars($word, $guessed);
            $state['guessed_letters'] = $guessed;
            $state['wrong_count'] = $wrong;
            $state['masked'] = $masked;

            if (! in_array('_', $masked, true)) {
                $scores = self::incrementScore($g, $role);
                $label = "🎉 ¡{$name} adivinó la palabra: {$word}!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $role,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'correct' => true,
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "🧩 {$name} resolvió el acertijo: «{$word}»",
                ];
            }

            if ($wrong >= $maxWrong) {
                $winner = $setter === 'bank' ? 'draw' : $setter;
                $scores = $winner !== 'draw' ? self::incrementScore($g, $winner) : (is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0]);
                $label = "😅 Se agotaron los intentos · Era: {$word}";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $winner,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return ['game' => $g->fresh(), 'correct' => false, 'notify_peer' => true, 'notify_body' => $label];
            }

            $label = "{$name} probó «{$letter}» (" . ($hit ? '✔ Acierto' : '✖ Fallo') . ')';
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => $hit];
        }

        if ($op === 'guess_word') {
            $attempt = self::normalizeGuessWord((string) ($payload['attempt'] ?? ''));
            if ($attempt === '') {
                return ['error' => 'Escribe tu respuesta.', 'status' => 422, 'game' => $g];
            }
            if ($attempt === $word) {
                $state['masked'] = mb_str_split($word, 1, 'UTF-8');
                $scores = self::incrementScore($g, $role);
                $label = "🎉 ¡{$name} acertó la palabra completa: {$word}!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $role,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'correct' => true,
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "🧩 {$name} adivinó «{$word}»",
                ];
            }

            $wrong++;
            $state['wrong_count'] = $wrong;
            if ($wrong >= $maxWrong) {
                $winner = $setter === 'bank' ? 'draw' : $setter;
                $scores = $winner !== 'draw' ? self::incrementScore($g, $winner) : (is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0]);
                $label = "😅 Sin intentos · La palabra era: {$word}";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $winner,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return ['game' => $g->fresh(), 'correct' => false];
            }

            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "{$name} intentó sin éxito",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => false];
        }

        return ['error' => 'Acción no válida.', 'status' => 422, 'game' => $g];
    }

    // ── 4. CONECTA 4 & TRES EN RAYA INFINITO ──────────────────────────────────
    private static function handleConnect4Action(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        if ($g->turn_role !== $role) {
            return ['error' => 'Es el turno de tu pareja.', 'status' => 422, 'game' => $g];
        }

        $state = is_array($g->state_json) ? $g->state_json : [];
        $submode = $state['submode'] ?? 'classic';
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if ($submode === 'infinite_ttt' && $op === 'place') {
            $cell = (int) ($payload['cell'] ?? -1);
            $board = $state['board'] ?? array_fill(0, 9, null);
            if ($cell < 0 || $cell > 8 || $board[$cell] !== null) {
                return ['error' => 'Casilla ocupada o inválida.', 'status' => 422, 'game' => $g];
            }

            $queues = $state['queues'] ?? ['admin' => [], 'guest' => []];
            $myQ = array_values($queues[$role] ?? []);
            if (count($myQ) >= 3) {
                $oldest = array_shift($myQ);
                $board[(int) $oldest] = null;
            }
            $myQ[] = $cell;
            $queues[$role] = $myQ;
            $board[$cell] = $role;
            $state['board'] = $board;
            $state['queues'] = $queues;

            $wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
            foreach ($wins as $line) {
                if ($board[$line[0]] === $role && $board[$line[1]] === $role && $board[$line[2]] === $role) {
                    $state['win_line'] = $line;
                    $scores = self::incrementScore($g, $role);
                    $label = "🏆 ¡{$name} ganó en Tres en Raya Infinito!";
                    $g->forceFill([
                        'status' => 'finished',
                        'turn_role' => null,
                        'winner_role' => $role,
                        'state_json' => $state,
                        'scores_json' => $scores,
                        'last_action_label' => $label,
                        'version' => (int) $g->version + 1,
                    ])->save();

                    return [
                        'game' => $g->fresh(),
                        'notify_peer' => true,
                        'notify_body' => $label,
                        'record_chat' => "❌ {$name} ganó en Tres en Raya Infinito",
                    ];
                }
            }

            $g->forceFill([
                'turn_role' => $peer,
                'state_json' => $state,
                'last_action_label' => "{$name} movió · Turno de tu pareja",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'notify_peer' => true, 'notify_body' => "{$name} jugó su ficha · ¡Tu turno!"];
        }

        if ($submode === 'classic' && $op === 'drop') {
            $col = (int) ($payload['col'] ?? -1);
            $rows = 6;
            $cols = 7;
            $board = $state['board'] ?? array_fill(0, 42, null);
            if ($col < 0 || $col >= $cols) {
                return ['error' => 'Columna inválida.', 'status' => 422, 'game' => $g];
            }

            $targetRow = -1;
            for ($r = $rows - 1; $r >= 0; $r--) {
                if ($board[$r * $cols + $col] === null) {
                    $targetRow = $r;
                    break;
                }
            }
            if ($targetRow === -1) {
                return ['error' => 'Esa columna está llena.', 'status' => 422, 'game' => $g];
            }

            $board[$targetRow * $cols + $col] = $role;
            $state['board'] = $board;
            $winCells = self::findConnect4Win($board, $rows, $cols, $role);

            if ($winCells !== null) {
                $state['win_cells'] = $winCells;
                $scores = self::incrementScore($g, $role);
                $label = "🏆 ¡{$name} conectó 4 y ganó!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $role,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "🔴 {$name} ganó en Conecta 4",
                ];
            }

            $isDraw = ! in_array(null, $board, true);
            if ($isDraw) {
                $label = '🤝 Empate en Conecta 4';
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => 'draw',
                    'state_json' => $state,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return ['game' => $g->fresh(), 'notify_peer' => true, 'notify_body' => $label];
            }

            $g->forceFill([
                'turn_role' => $peer,
                'state_json' => $state,
                'last_action_label' => "{$name} soltó ficha en columna " . ($col + 1),
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'notify_peer' => true, 'notify_body' => "{$name} jugó en Conecta 4 · ¡Te toca!"];
        }

        return ['error' => 'Movimiento no válido.', 'status' => 422, 'game' => $g];
    }

    private static function findConnect4Win(array $board, int $rows, int $cols, string $role): ?array
    {
        $dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for ($r = 0; $r < $rows; $r++) {
            for ($c = 0; $c < $cols; $c++) {
                if ($board[$r * $cols + $c] !== $role) {
                    continue;
                }
                foreach ($dirs as [$dr, $dc]) {
                    $cells = [$r * $cols + $c];
                    for ($k = 1; $k < 4; $k++) {
                        $nr = $r + $dr * $k;
                        $nc = $c + $dc * $k;
                        if ($nr < 0 || $nr >= $rows || $nc < 0 || $nc >= $cols || $board[$nr * $cols + $nc] !== $role) {
                            break;
                        }
                        $cells[] = $nr * $cols + $nc;
                    }
                    if (count($cells) === 4) {
                        return $cells;
                    }
                }
            }
        }

        return null;
    }

    // ── 5. DIBUJA Y ADIVINA (PICTIONARY EN VIVO) ─────────────────────────────
    private static function handleDrawAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $drawer = $state['drawer_role'] ?? 'admin';
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if (in_array($op, ['stroke', 'clear', 'undo', 'hint'], true)) {
            if ($role !== $drawer) {
                return ['error' => 'Solo quien dibuja puede editar el lienzo.', 'status' => 422, 'game' => $g];
            }
            $strokes = is_array($state['strokes'] ?? null) ? $state['strokes'] : [];
            if ($op === 'stroke') {
                $pts = is_array($payload['points'] ?? null) ? array_slice($payload['points'], 0, 220) : [];
                $strokeId = is_string($payload['stroke_id'] ?? null) ? substr($payload['stroke_id'], 0, 32) : null;
                if (count($pts) > 0) {
                    $entry = [
                        'id' => $strokeId,
                        'c' => preg_match('/^#[0-9a-fA-F]{6}$/', (string) ($payload['color'] ?? '')) ? $payload['color'] : '#be185d',
                        'w' => max(2, min(18, (int) ($payload['width'] ?? 4))),
                        'p' => $pts,
                    ];
                    $replaced = false;
                    if ($strokeId) {
                        for ($si = count($strokes) - 1; $si >= 0; $si--) {
                            if (($strokes[$si]['id'] ?? null) === $strokeId) {
                                $strokes[$si] = $entry;
                                $replaced = true;
                                break;
                            }
                        }
                    }
                    if (! $replaced) {
                        $strokes[] = $entry;
                    }
                    if (count($strokes) > 100) {
                        $strokes = array_slice($strokes, -100);
                    }
                    $state['strokes'] = $strokes;
                }
            } elseif ($op === 'undo') {
                array_pop($strokes);
                $state['strokes'] = $strokes;
            } elseif ($op === 'clear') {
                $state['strokes'] = [];
            } elseif ($op === 'hint') {
                $secret = (string) ($state['secret_word'] ?? '');
                $revealed = is_array($state['revealed_indices'] ?? null) ? $state['revealed_indices'] : [];
                $len = mb_strlen($secret, 'UTF-8');
                $candidates = [];
                for ($i = 0; $i < $len; $i++) {
                    if (! in_array($i, $revealed, true) && mb_substr($secret, $i, 1, 'UTF-8') !== ' ') {
                        $candidates[] = $i;
                    }
                }
                if (! empty($candidates)) {
                    $revealed[] = $candidates[array_rand($candidates)];
                    $state['revealed_indices'] = $revealed;
                }
            }

            $g->forceFill([
                'state_json' => $state,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op === 'guess') {
            if ($role === $drawer) {
                return ['error' => 'Tú estás dibujando, espera que tu pareja adivine.', 'status' => 422, 'game' => $g];
            }
            $attempt = self::normalizeGuessWord((string) ($payload['attempt'] ?? ''));
            $secret = self::normalizeGuessWord((string) ($state['secret_word'] ?? ''));
            if ($attempt === '') {
                return ['error' => 'Escribe una respuesta.', 'status' => 422, 'game' => $g];
            }

            if ($attempt === $secret) {
                $scores = self::incrementScore($g, $role);
                $label = "🎨 ¡{$name} adivinó el dibujo: {$secret}!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $role,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'correct' => true,
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "🎨 {$name} adivinó el dibujo «{$secret}»",
                ];
            }

            $wrongGuesses = is_array($state['wrong_guesses'] ?? null) ? $state['wrong_guesses'] : [];
            $wrongGuesses[] = mb_substr($attempt, 0, 30, 'UTF-8');
            $state['wrong_guesses'] = array_slice($wrongGuesses, -8);

            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "{$name} probó «{$attempt}»",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => false];
        }

        return ['error' => 'Acción no válida en Dibuja y Adivina.', 'status' => 422, 'game' => $g];
    }

    // ── 6. PREGUNTAS EN PAREJA / VERDAD O RETO ───────────────────────────────
    private static function handleTruthOrDareAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if ($op === 'answer') {
            $text = trim(strip_tags((string) ($payload['text'] ?? '')));
            if ($text === '') {
                return ['error' => 'Escribe tu respuesta o marca completado.', 'status' => 422, 'game' => $g];
            }

            $answers = is_array($state['answers'] ?? null) ? $state['answers'] : ['admin' => null, 'guest' => null];
            $answers[$role] = Str::limit($text, 300, '');
            $state['answers'] = $answers;

            $bothDone = ($answers['admin'] ?? null) !== null && ($answers['guest'] ?? null) !== null;
            $label = $bothDone
                ? '💞 ¡Ambos respondieron! Respuestas reveladas'
                : "💌 {$name} ya respondió · falta tu pareja";

            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => true,
                'notify_body' => $bothDone ? '¡Ambos respondieron la carta! Mira lo que escribió.' : "{$name} respondió la pregunta · ¡Te toca!",
            ];
        }

        if ($op === 'next_card') {
            $deckKey = (string) ($payload['deck'] ?? ($state['deck'] ?? 'romantic'));
            if (! array_key_exists($deckKey, self::TRUTH_OR_DARE_DECKS)) {
                $deckKey = 'romantic';
            }
            $deck = self::TRUTH_OR_DARE_DECKS[$deckKey];
            $card = $deck[array_rand($deck)];

            $state['deck'] = $deckKey;
            $state['card'] = $card;
            $state['answers'] = ['admin' => null, 'guest' => null];
            $state['card_num'] = (int) ($state['card_num'] ?? 1) + 1;

            $g->forceFill([
                'status' => 'active',
                'turn_role' => 'both',
                'state_json' => $state,
                'last_action_label' => '💌 Carta #' . $state['card_num'] . ': ' . $card['kind'],
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => true,
                'notify_body' => "Nueva carta: {$card['text']}",
            ];
        }

        return ['error' => 'Acción inválida.', 'status' => 422, 'game' => $g];
    }

    // ── 7. BATALLA NAVAL 3D (FLOTA 6×6) ──────────────────────────────────────
    private static function generateBattleshipFleet(int $size = 6): array
    {
        $sizes = [3, 2, 2, 1];
        $occupied = [];
        $fleet = [];

        foreach ($sizes as $idx => $len) {
            $placed = false;
            for ($attempt = 0; $attempt < 120; $attempt++) {
                $horiz = random_int(0, 1) === 1;
                $r = random_int(0, $horiz ? $size - 1 : $size - $len);
                $c = random_int(0, $horiz ? $size - $len : $size - 1);
                $cells = [];
                $ok = true;
                for ($k = 0; $k < $len; $k++) {
                    $cell = ($r + ($horiz ? 0 : $k)) * $size + ($c + ($horiz ? $k : 0));
                    if (in_array($cell, $occupied, true)) {
                        $ok = false;
                        break;
                    }
                    $cells[] = $cell;
                }
                if ($ok) {
                    foreach ($cells as $cell) {
                        $occupied[] = $cell;
                    }
                    $fleet[] = [
                        'id' => 'ship_' . ($idx + 1),
                        'size' => $len,
                        'cells' => $cells,
                    ];
                    $placed = true;
                    break;
                }
            }
            if (! $placed) {
                for ($cell = 0; $cell < $size * $size; $cell++) {
                    if (! in_array($cell, $occupied, true)) {
                        $occupied[] = $cell;
                        $fleet[] = ['id' => 'ship_' . ($idx + 1), 'size' => 1, 'cells' => [$cell]];
                        break;
                    }
                }
            }
        }

        return $fleet;
    }

    private static function handleBattleshipAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $size = (int) ($state['size'] ?? 6);
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if ($op === 'shuffle') {
            $shotsAdmin = $state['shots']['admin'] ?? [];
            $shotsGuest = $state['shots']['guest'] ?? [];
            if (! empty($shotsAdmin) || ! empty($shotsGuest)) {
                return ['error' => 'Ya comenzó la batalla; no puedes mover barcos.', 'status' => 422, 'game' => $g];
            }
            $state['ships'][$role] = self::generateBattleshipFleet($size);
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "⚓ {$name} reorganizó su flota",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op !== 'fire') {
            return ['error' => 'Acción inválida en Batalla Naval.', 'status' => 422, 'game' => $g];
        }
        if ($g->turn_role !== $role) {
            return ['error' => 'Es el turno de disparo de tu pareja.', 'status' => 422, 'game' => $g];
        }

        $cell = (int) ($payload['cell'] ?? -1);
        if ($cell < 0 || $cell >= $size * $size) {
            return ['error' => 'Coordenada fuera del mar.', 'status' => 422, 'game' => $g];
        }

        $shots = array_values(array_map('intval', $state['shots'][$role] ?? []));
        if (in_array($cell, $shots, true)) {
            return ['error' => 'Ya disparaste a esa casilla.', 'status' => 422, 'game' => $g];
        }

        $shots[] = $cell;
        $state['shots'][$role] = $shots;
        $hits = array_values(array_map('intval', $state['hits'][$role] ?? []));
        $sunkIds = array_values($state['sunk'][$role] ?? []);
        $enemyFleet = is_array($state['ships'][$peer] ?? null) ? $state['ships'][$peer] : [];

        $isHit = false;
        $sunkSize = null;
        $totalEnemyCells = 0;

        foreach ($enemyFleet as $ship) {
            $shipCells = array_map('intval', $ship['cells'] ?? []);
            $totalEnemyCells += count($shipCells);
            if (in_array($cell, $shipCells, true)) {
                $isHit = true;
                if (! in_array($cell, $hits, true)) {
                    $hits[] = $cell;
                }
                $allHit = ! empty($shipCells) && collect($shipCells)->every(fn ($c) => in_array($c, $hits, true));
                if ($allHit && ! in_array($ship['id'], $sunkIds, true)) {
                    $sunkIds[] = $ship['id'];
                    $sunkSize = count($shipCells);
                }
            }
        }

        $state['hits'][$role] = $hits;
        $state['sunk'][$role] = $sunkIds;
        $state['shot_seq'] = (int) ($state['shot_seq'] ?? 0) + 1;
        $state['last_shot'] = [
            'seq' => $state['shot_seq'],
            'shooter' => $role,
            'target' => $peer,
            'cell' => $cell,
            'hit' => $isHit,
            'sunk_size' => $sunkSize,
        ];

        if ($totalEnemyCells > 0 && count($hits) >= $totalEnemyCells) {
            $scores = self::incrementScore($g, $role);
            $label = "🏆 ¡{$name} hundió toda la flota enemiga!";
            $g->forceFill([
                'status' => 'finished',
                'turn_role' => null,
                'winner_role' => $role,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => true,
                'notify_title' => '⚓ Fin de Batalla Naval',
                'notify_body' => $label,
                'record_chat' => "⚓ {$name} ganó la Batalla Naval 3D",
            ];
        }

        $nextTurn = $isHit ? $role : $peer;
        $label = $sunkSize
            ? "💥 ¡{$name} hundió un barco ({$sunkSize}) y sigue tirando!"
            : ($isHit ? "🔥 ¡{$name} dio en el blanco! Repite disparo" : "🌊 {$name} cayó al agua · Turno de tu pareja");

        $g->forceFill([
            'turn_role' => $nextTurn,
            'state_json' => $state,
            'last_action_label' => $label,
            'version' => (int) $g->version + 1,
        ])->save();

        return [
            'game' => $g->fresh(),
            'notify_peer' => $nextTurn === $peer,
            'notify_body' => $label,
        ];
    }

    // ── 8. MEMORIA ROMÁNTICA 3D ──────────────────────────────────────────────
    private static function handleMemoryAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        if ($op !== 'flip') {
            return ['error' => 'Acción inválida en Memoria 3D.', 'status' => 422, 'game' => $g];
        }
        if ($g->turn_role !== $role) {
            return ['error' => 'Aún es el turno de tu pareja.', 'status' => 422, 'game' => $g];
        }

        $state = is_array($g->state_json) ? $g->state_json : [];
        $cards = is_array($state['cards'] ?? null) ? $state['cards'] : [];
        $matched = array_values(array_map('intval', $state['matched'] ?? []));
        $flipped = array_values(array_map('intval', $state['flipped'] ?? []));
        $peer = $role === 'admin' ? 'guest' : 'admin';

        $idx = (int) ($payload['index'] ?? -1);
        if ($idx < 0 || $idx >= count($cards)) {
            return ['error' => 'Carta inválida.', 'status' => 422, 'game' => $g];
        }
        if (in_array($idx, $matched, true) || in_array($idx, $flipped, true)) {
            return ['error' => 'Esa carta ya está descubierta.', 'status' => 422, 'game' => $g];
        }

        if (count($flipped) === 0) {
            $state['flipped'] = [$idx];
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "🃏 {$name} volteó la 1.ª carta",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        $firstIdx = (int) $flipped[0];
        $firstIcon = (string) ($cards[$firstIdx] ?? '');
        $secondIcon = (string) ($cards[$idx] ?? '');
        $isMatch = $firstIcon !== '' && $firstIcon === $secondIcon;

        $state['flipped'] = [];
        $state['reveal_seq'] = (int) ($state['reveal_seq'] ?? 0) + 1;
        $state['last_reveal'] = [
            'seq' => $state['reveal_seq'],
            'indices' => [$firstIdx, $idx],
            'icons' => [$firstIcon, $secondIcon],
            'match' => $isMatch,
            'by' => $role,
        ];

        if ($isMatch) {
            $matched[] = $firstIdx;
            $matched[] = $idx;
            $state['matched'] = array_values(array_unique($matched));
            $pairs = $state['pairs'] ?? ['admin' => 0, 'guest' => 0];
            $pairs[$role] = (int) ($pairs[$role] ?? 0) + 1;
            $state['pairs'] = $pairs;

            if (count($state['matched']) >= count($cards)) {
                $adm = (int) ($pairs['admin'] ?? 0);
                $gst = (int) ($pairs['guest'] ?? 0);
                $winner = $adm === $gst ? 'draw' : ($adm > $gst ? 'admin' : 'guest');
                $scores = $winner === 'draw'
                    ? (is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0])
                    : self::incrementScore($g, $winner);
                $label = $winner === 'draw'
                    ? "🤝 ¡Empate perfecto ({$adm}-{$gst}) en Memoria 3D!"
                    : "🏆 ¡" . ($winner === 'admin' ? 'Admin' : 'Invitado') . " ganó Memoria 3D ({$adm}-{$gst})!";

                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $winner,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return [
                    'game' => $g->fresh(),
                    'correct' => true,
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "🃏 Memoria 3D finalizada: {$adm} — {$gst}",
                ];
            }

            $label = "✨ ¡{$name} encontró par de {$firstIcon} y repite turno!";
            $g->forceFill([
                'turn_role' => $role,
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => true];
        }

        $label = "🃏 {$name} no coincidió ({$firstIcon} / {$secondIcon}) · Tu turno";
        $g->forceFill([
            'turn_role' => $peer,
            'state_json' => $state,
            'last_action_label' => $label,
            'version' => (int) $g->version + 1,
        ])->save();

        return [
            'game' => $g->fresh(),
            'correct' => false,
            'notify_peer' => true,
            'notify_body' => 'No coincidió · ¡Es tu turno en Memoria 3D!',
        ];
    }

    // ── 9. DUELO DE PENALES 3D ───────────────────────────────────────────────
    private static function handlePenaltiesAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $kicker = $state['kicker_role'] ?? 'admin';
        $keeper = $state['keeper_role'] ?? ($kicker === 'admin' ? 'guest' : 'admin');
        $zone = (int) ($payload['zone'] ?? -1);

        if ($zone < 0 || $zone > 5) {
            return ['error' => 'Elige una zona válida del arco (1-6).', 'status' => 422, 'game' => $g];
        }

        if ($op === 'kick') {
            if ($role !== $kicker) {
                return ['error' => 'En este tiro te toca atajar como portero.', 'status' => 422, 'game' => $g];
            }
            $state['pending_kick'] = $zone;
        } elseif ($op === 'dive') {
            if ($role !== $keeper) {
                return ['error' => 'En este tiro te toca patear el penal.', 'status' => 422, 'game' => $g];
            }
            $state['pending_dive'] = $zone;
        } else {
            return ['error' => 'Acción inválida en Penales 3D.', 'status' => 422, 'game' => $g];
        }

        $kickZone = $state['pending_kick'] ?? null;
        $diveZone = $state['pending_dive'] ?? null;

        if ($kickZone === null || $diveZone === null) {
            $waitPeer = $kickZone !== null ? $keeper : $kicker;
            $label = $kickZone !== null
                ? "⚽ {$name} apuntó su disparo · Falta que ataje el portero"
                : "🧤 {$name} eligió dónde lanzarse · Falta el pateador";
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => $waitPeer !== $role,
                'notify_body' => $label,
            ];
        }

        $kickZone = (int) $kickZone;
        $diveZone = (int) $diveZone;
        $isGoal = $kickZone !== $diveZone;

        $kicksTaken = $state['kicks_taken'] ?? ['admin' => 0, 'guest' => 0];
        $kicksTaken[$kicker] = (int) ($kicksTaken[$kicker] ?? 0) + 1;
        $goals = $state['goals'] ?? ['admin' => 0, 'guest' => 0];
        if ($isGoal) {
            $goals[$kicker] = (int) ($goals[$kicker] ?? 0) + 1;
        }

        $state['kicks_taken'] = $kicksTaken;
        $state['goals'] = $goals;
        $state['pending_kick'] = null;
        $state['pending_dive'] = null;
        $state['shot_seq'] = (int) ($state['shot_seq'] ?? 0) + 1;
        $state['last_shot'] = [
            'seq' => $state['shot_seq'],
            'round' => (int) ($state['round'] ?? 1),
            'kicker' => $kicker,
            'keeper' => $keeper,
            'kick_zone' => $kickZone,
            'dive_zone' => $diveZone,
            'goal' => $isGoal,
        ];
        $history = is_array($state['history'] ?? null) ? $state['history'] : [];
        $history[] = $state['last_shot'];
        $state['history'] = array_slice($history, -14);

        $maxKicks = (int) ($state['max_kicks'] ?? 3);
        $admG = (int) ($goals['admin'] ?? 0);
        $gstG = (int) ($goals['guest'] ?? 0);
        $admT = (int) ($kicksTaken['admin'] ?? 0);
        $gstT = (int) ($kicksTaken['guest'] ?? 0);
        $admRem = max(0, $maxKicks - $admT);
        $gstRem = max(0, $maxKicks - $gstT);

        $winner = null;
        if ($admT >= $maxKicks && $gstT >= $maxKicks) {
            if ($admT === $gstT && $admG !== $gstG) {
                $winner = $admG > $gstG ? 'admin' : 'guest';
            }
        } else {
            if ($admG > $gstG + $gstRem) {
                $winner = 'admin';
            } elseif ($gstG > $admG + $admRem) {
                $winner = 'guest';
            }
        }

        if ($winner !== null) {
            $scores = self::incrementScore($g, $winner);
            $winName = $winner === 'admin' ? 'Admin' : 'Invitado';
            $label = ($isGoal ? '⚽ ¡GOOOL!' : '🧤 ¡ATAJADA!') . " · 🏆 ¡{$winName} ganó Penales 3D ({$admG}-{$gstG})!";
            $g->forceFill([
                'status' => 'finished',
                'turn_role' => null,
                'winner_role' => $winner,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'notify_peer' => true,
                'notify_title' => '⚽ Fin de Penales 3D',
                'notify_body' => $label,
                'record_chat' => "⚽ Penales 3D: {$winName} ganó {$admG} — {$gstG}",
            ];
        }

        $nextKicker = $keeper;
        $state['round'] = (int) ($state['round'] ?? 1) + 1;
        $state['kicker_role'] = $nextKicker;
        $state['keeper_role'] = $kicker;
        $shotDesc = $isGoal ? '⚽ ¡GOOOL!' : '🧤 ¡ATAJADÓN!';
        $label = "{$shotDesc} ({$admG}-{$gstG}) · Tiro #{$state['round']}";

        $g->forceFill([
            'state_json' => $state,
            'last_action_label' => $label,
            'version' => (int) $g->version + 1,
        ])->save();

        return [
            'game' => $g->fresh(),
            'notify_peer' => true,
            'notify_body' => $label,
        ];
    }

    private static function incrementScore(PrivateChatGame $g, string $winnerRole): array
    {
        $scores = is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0];
        if (in_array($winnerRole, ['admin', 'guest'], true)) {
            $scores[$winnerRole] = (int) ($scores[$winnerRole] ?? 0) + 1;
        }

        return [
            'admin' => (int) ($scores['admin'] ?? 0),
            'guest' => (int) ($scores['guest'] ?? 0),
        ];
    }

    private static function normalizeGuessWord(string $raw): string
    {
        $upper = mb_strtoupper(trim($raw), 'UTF-8');
        $map = ['Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ü' => 'U'];
        $clean = strtr($upper, $map);

        return preg_replace('/[^A-ZÑ ]/u', '', $clean) ?? '';
    }

    private static function maskWordForHint(string $word, array $revealedIndices): string
    {
        $chars = mb_str_split($word, 1, 'UTF-8');
        $out = [];
        foreach ($chars as $i => $ch) {
            if ($ch === ' ') {
                $out[] = ' ';
            } elseif (in_array($i, $revealedIndices, true)) {
                $out[] = $ch;
            } else {
                $out[] = '_';
            }
        }

        return implode(' ', $out);
    }

    private static function gameTitle(?string $type): string
    {
        return match ($type) {
            'ludo' => 'Ludo Romántico',
            'maze' => 'Laberinto 3D',
            'riddle' => 'Adivinanzas & Ahorcado',
            'connect4' => 'Conecta 4 / Tres en Raya 3D',
            'draw' => 'Dibuja y Adivina',
            'truth_or_dare' => 'Preguntas en Pareja',
            'battleship' => 'Batalla Naval 3D',
            'memory' => 'Memoria Romántica 3D',
            'penalties' => 'Penales 3D',
            default => 'Juegos en Pareja',
        };
    }

    private static function notifyGamePush(string $targetRole, string $title, string $body, int $version): void
    {
        try {
            app(WebPushNotificationService::class)->sendPrivateChatGameAlert($targetRole, $title, $body, $version);
        } catch (\Throwable) {
        }
    }

    private static function recordGameChatBubble(string $role, string $name, string $body): void
    {
        if (! Schema::hasTable('private_chat_messages')) {
            return;
        }
        PrivateChatMessage::create([
            'sender_role' => $role,
            'sender_name' => $name,
            'message_type' => 'text',
            'body' => $body,
            'reactions' => [],
        ]);
    }

    private function unpairedResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'unpaired' => true,
            'message' => 'Debes iniciar sesión en el chat privado para jugar.',
        ], 401);
    }
}
