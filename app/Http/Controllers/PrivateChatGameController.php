<?php

namespace App\Http\Controllers;

use App\Models\PrivateChatGame;
use App\Models\PrivateChatMessage;
use App\Services\WebPushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PrivateChatGameController extends Controller
{
    private static ?bool $gamesTableExists = null;

    private const LUDO_SAFE_SQUARES = [0, 8, 13, 21, 26, 34, 39, 47];

    private const MEMORY_ICONS = ['🌹', '💍', '🍫', '🌙', '💌', '🎵', '🥂', '🦋'];

    private const PASSION_CARDS = [
        // ── Preguntas Íntimas (respuesta secreta simultánea + revelación 3D) ──
        ['cat' => 'questions', 'level' => 'soft', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿Qué parte de mi cuerpo te provoca más deseo cuando la acaricio lentamente y cómo te gusta que empiece?'],
        ['cat' => 'questions', 'level' => 'soft', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿Prefieres que empecemos con besos largos y miradas o con caricias directas bajo la ropa? Describe el inicio ideal.'],
        ['cat' => 'questions', 'level' => 'medium', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿Cuál es tu posición favorita cuando quieres sentir máxima cercanía, besos y contacto piel con piel?'],
        ['cat' => 'questions', 'level' => 'medium', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿Qué palabra o frase te enciende más escuchar al oído cuando ya estamos en la cama?'],
        ['cat' => 'questions', 'level' => 'medium', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿En qué lugar de la casa (fuera de la cama) te gustaría tener nuestro próximo encuentro apasionado?'],
        ['cat' => 'questions', 'level' => 'intense', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => 'Confiesa una fantasía o posición intensa que aún no hemos probado pero te encantaría explorar con total confianza conmigo.'],
        ['cat' => 'questions', 'level' => 'intense', 'kind' => 'Pregunta Íntima', 'timer' => 0, 'text' => '¿Te excita más tomar el control y guiar el ritmo o dejarte llevar por completo con los ojos vendados?'],
        ['cat' => 'questions', 'level' => 'soft', 'kind' => 'Acuerdo y Deseo', 'timer' => 0, 'text' => 'Para disfrutar más juntos: ¿qué detalle previo (ambiente, música, ritmo o cuidado) hace que te entregues al 100%?'],

        // ── Posiciones y Encuentros (retos guiados con consejo de comodidad) ──
        ['cat' => 'positions', 'level' => 'soft', 'kind' => 'Posición Romántica', 'timer' => 60, 'text' => 'El Loto Frente a Frente: Siéntate frente a tu pareja abrazando su cintura, respiren al mismo ritmo, bésense lento y balanceen sus cuerpos sin prisa. (Tip: cojín bajo la cadera para comodidad).'],
        ['cat' => 'positions', 'level' => 'soft', 'kind' => 'Posición Cucharita', 'timer' => 60, 'text' => 'Cucharita Profunda: Acuéstense de lado bien pegados; quien va detrás besa cuello y hombros mientras sus manos recorren pecho, cintura y caderas.'],
        ['cat' => 'positions', 'level' => 'medium', 'kind' => 'Posición Amazona', 'timer' => 60, 'text' => 'Arriba al Control (Amazona): Quien queda arriba elige exactamente la velocidad, la profundidad y guía las manos de su pareja hacia donde más siente placer.'],
        ['cat' => 'positions', 'level' => 'medium', 'kind' => 'Posición Elevada', 'timer' => 60, 'text' => 'Misionero Elevado con Almohada: Coloca una almohada firme bajo la cadera para cambiar el ángulo de contacto y mantén mirada fija con besos profundos.'],
        ['cat' => 'positions', 'level' => 'intense', 'kind' => 'Posición Borde', 'timer' => 60, 'text' => 'Borde de la Cama: Uno recostado justo al borde de la cama y el otro de pie guiando el ritmo con agarre firme en caderas o muslos.'],
        ['cat' => 'positions', 'level' => 'intense', 'kind' => 'Posición Invertida', 'timer' => 60, 'text' => 'Ritmo Invertido / Espalda Curvada: Prueba el ángulo de espaldas combinando caricias suaves en la columna y cadera, manteniendo comunicación constante sobre la intensidad.'],

        // ── Palabras y Seducción ──
        ['cat' => 'seduction', 'level' => 'soft', 'kind' => 'Seducción Verbal', 'timer' => 30, 'text' => 'Acércate al oído de tu pareja (o mándale un audio ahora) y susúrrale en voz muy baja qué es lo primero que le harás esta noche.'],
        ['cat' => 'seduction', 'level' => 'soft', 'kind' => 'Mirada y Tensión', 'timer' => 40, 'text' => 'Sostén la mirada a pocos centímetros de sus labios durante 40 segundos sin tocarle aún, diciendo tres cosas que amas de su cuerpo.'],
        ['cat' => 'seduction', 'level' => 'medium', 'kind' => 'Palabras al Oído', 'timer' => 35, 'text' => 'Guía verbalmente a tu pareja por 35 segundos: dile paso a paso exactamente cómo quieres que te bese y dónde ponga sus manos.'],
        ['cat' => 'seduction', 'level' => 'medium', 'kind' => 'Juego de Seducción', 'timer' => 45, 'text' => 'Quita lentamente una prenda (tuya o de tu pareja) usando solamente una mano o los labios, manteniendo una sonrisa provocadora.'],
        ['cat' => 'seduction', 'level' => 'intense', 'kind' => 'Audio / Susurro 18+', 'timer' => 45, 'text' => 'Describe sin filtros pero con dulzura y pasión tu escena favorita juntos, enfocándote en sonidos, respiración y calor.'],

        // ── Caricias y Masajes Sensoriales ──
        ['cat' => 'caresses', 'level' => 'soft', 'kind' => 'Caricia Lenta', 'timer' => 60, 'text' => 'Usa únicamente las yemas de los dedos para recorrer suavemente espalda baja, nuca y cintura de tu pareja durante 60 segundos sin hablar.'],
        ['cat' => 'caresses', 'level' => 'soft', 'kind' => 'Besos sin Manos', 'timer' => 45, 'text' => 'Pon las manos detrás de tu espalda y recorre con besos lentos y aliento tibio el cuello, clavícula y orejas de tu pareja durante 45 segundos.'],
        ['cat' => 'caresses', 'level' => 'medium', 'kind' => 'Masaje Pasional', 'timer' => 90, 'text' => 'Masaje caliente de 90 segundos en hombros, glúteos y parte interna de los muslos alternando presión firme con roces muy ligeros.'],
        ['cat' => 'caresses', 'level' => 'medium', 'kind' => 'Sentidos Vendados', 'timer' => 60, 'text' => 'Tu pareja cierra los ojos (o se los vendas) por 60 segundos mientras la sorprendes alternando besos húmedos, soplidos suaves y caricias en zonas sensibles.'],
        ['cat' => 'caresses', 'level' => 'intense', 'kind' => 'Clímax Lento (Tease)', 'timer' => 75, 'text' => 'Durante 75 segundos dedica caricias y besos continuos muy cerca de su zona más sensible aumentando la excitación, deteniéndote unos segundos justo antes para hacerla desear más.'],
    ];

    private const PASSION_ROULETTE_ACTIONS = ['Besar lentamente', 'Acariciar con las yemas', 'Susurrar algo picante cerca de', 'Dar masaje tibio en', 'Rozar con los labios'];
    private const PASSION_ROULETTE_ZONES = ['el cuello y clavícula', 'los labios y mejillas', 'la espalda baja y cintura', 'la parte interna de los muslos', 'el pecho y costillas', 'las caderas y glúteos'];
    private const PASSION_ROULETTE_MODIFIERS = ['con los ojos cerrados', 'en ritmo muy lento y profundo', 'diciéndole lo mucho que te encanta', 'sin usar las manos', 'con música suave de fondo'];

    private const BIBLE_50X50_BANK = [
        // Nivel 1: Fácil (1..5)
        ['tier' => 1, 'q' => '¿Cuántos libros tiene la Biblia protestante en total?', 'options' => ['66 libros', '73 libros', '52 libros', '80 libros'], 'answer' => 0, 'ref' => '39 AT + 27 NT'],
        ['tier' => 1, 'q' => '¿Quién construyó el arca antes del diluvio universal?', 'options' => ['Moisés', 'Abraham', 'Noé', 'David'], 'answer' => 2, 'ref' => 'Génesis 6:14'],
        ['tier' => 1, 'q' => '¿En qué ciudad nació Jesús?', 'options' => ['Nazaret', 'Jerusalén', 'Belén', 'Capernaúm'], 'answer' => 2, 'ref' => 'Mateo 2:1'],
        ['tier' => 1, 'q' => '¿Con qué arma derrotó David al gigante Goliat?', 'options' => ['Una lanza', 'Una honda y una piedra', 'Una espada de hierro', 'Un arco'], 'answer' => 1, 'ref' => '1 Samuel 17:49'],
        ['tier' => 1, 'q' => '¿Cuántos días y noches estuvo Jesús en el desierto ayunando?', 'options' => ['7 días', '21 días', '40 días', '70 días'], 'answer' => 2, 'ref' => 'Mateo 4:2'],
        ['tier' => 1, 'q' => '¿Quién fue tragado por un gran pez al huir de Dios?', 'options' => ['Jonás', 'Daniel', 'Elías', 'Pedro'], 'answer' => 0, 'ref' => 'Jonás 1:17'],
        ['tier' => 1, 'q' => '¿Cuál fue el primer milagro público de Jesús?', 'options' => ['Caminar sobre el agua', 'Convertir el agua en vino', 'Sanar a un ciego', 'Multiplicar panes'], 'answer' => 1, 'ref' => 'Juan 2:1-11'],
        ['tier' => 1, 'q' => '¿Cuántos mandamientos recibió Moisés en el Monte Sinaí?', 'options' => ['7 mandamientos', '10 mandamientos', '12 mandamientos', '15 mandamientos'], 'answer' => 1, 'ref' => 'Éxodo 20:1-17'],
        ['tier' => 1, 'q' => '¿Quién negó a Jesús tres veces antes de que cantara el gallo?', 'options' => ['Judas', 'Tomás', 'Juan', 'Pedro'], 'answer' => 3, 'ref' => 'Lucas 22:61'],
        ['tier' => 1, 'q' => '¿Quién fue lanzado al foso de los leones por seguir orando?', 'options' => ['José', 'Daniel', 'Jeremías', 'Samuel'], 'answer' => 1, 'ref' => 'Daniel 6:16'],
        // Nivel 2: Intermedio (6..10)
        ['tier' => 2, 'q' => '¿Cuál es el capítulo más largo de toda la Biblia?', 'options' => ['Salmo 23', 'Isaías 53', 'Salmo 119', 'Génesis 1'], 'answer' => 2, 'ref' => 'Salmos 119 (176 vers.)'],
        ['tier' => 2, 'q' => '¿Qué profeta fue alimentado por cuervos junto al arroyo de Querit?', 'options' => ['Eliseo', 'Elías', 'Isaías', 'Oseas'], 'answer' => 1, 'ref' => '1 Reyes 17:5-6'],
        ['tier' => 2, 'q' => '¿Quién vio en sueños una escalera que llegaba hasta el cielo con ángeles?', 'options' => ['Isaac', 'Jacob', 'José', 'Abraham'], 'answer' => 1, 'ref' => 'Génesis 28:12'],
        ['tier' => 2, 'q' => '¿Cuál es el versículo más corto de la Biblia en español?', 'options' => ['Dios es amor', 'Orad sin cesar', 'Jesús lloró', 'Todo lo puedo'], 'answer' => 2, 'ref' => 'Juan 11:35'],
        ['tier' => 2, 'q' => '¿Quién fue elegido como apóstol para reemplazar a Judas Iscariote?', 'options' => ['Bernabé', 'Silas', 'Matías', 'Esteban'], 'answer' => 2, 'ref' => 'Hechos 1:26'],
        ['tier' => 2, 'q' => '¿Qué mujer se convirtió en reina de Persia y salvó a su pueblo?', 'options' => ['Rut', 'Ester', 'Débora', 'Raquel'], 'answer' => 1, 'ref' => 'Ester 2:17'],
        ['tier' => 2, 'q' => '¿Qué libro de la Biblia NO menciona directamente la palabra «Dios»?', 'options' => ['Rut', 'Ester', 'Eclesiastés', 'Filemón'], 'answer' => 1, 'ref' => 'Libro de Ester'],
        ['tier' => 2, 'q' => '¿Cuántas piedras lisas recogió David del arroyo antes de enfrentar a Goliat?', 'options' => ['3 piedras', '5 piedras', '7 piedras', '12 piedras'], 'answer' => 1, 'ref' => '1 Samuel 17:40'],
        ['tier' => 2, 'q' => '¿En qué idioma original se escribió casi todo el Nuevo Testamento?', 'options' => ['Latín', 'Hebreo', 'Griego koiné', 'Arameo'], 'answer' => 2, 'ref' => 'Griego koiné'],
        ['tier' => 2, 'q' => '¿Cuál era el oficio de Lucas, autor del Evangelio y Hechos?', 'options' => ['Pescador', 'Médico', 'Recaudador', 'Carpintero'], 'answer' => 1, 'ref' => 'Colosenses 4:14'],
        // Nivel 3: Difícil (11..15)
        ['tier' => 3, 'q' => '¿En qué isla recibió el apóstol Juan la revelación del Apocalipsis?', 'options' => ['Chipre', 'Malta', 'Creta', 'Patmos'], 'answer' => 3, 'ref' => 'Apocalipsis 1:9'],
        ['tier' => 3, 'q' => '¿Quién fue el hombre que vivió más años según el libro de Génesis (969 años)?', 'options' => ['Enoc', 'Matusalén', 'Lamec', 'Jared'], 'answer' => 1, 'ref' => 'Génesis 5:27'],
        ['tier' => 3, 'q' => '¿Qué nombre le puso el faraón a José en Egipto?', 'options' => ['Zafnat-panea', 'Belsasar', 'Abimelec', 'Melquisedec'], 'answer' => 0, 'ref' => 'Génesis 41:45'],
        ['tier' => 3, 'q' => '¿Qué libro del Nuevo Testamento tiene menos versículos en total?', 'options' => ['Judas', 'Filemón', '2 de Juan', '3 de Juan'], 'answer' => 2, 'ref' => '2 Juan (13 versículos)'],
        ['tier' => 3, 'q' => '¿Cuántos días llevó muerto Lázaro antes de que Jesús lo resucitara?', 'options' => ['2 días', '3 días', '4 días', '7 días'], 'answer' => 2, 'ref' => 'Juan 11:39'],
        ['tier' => 3, 'q' => '¿Qué profeta pidió que el sol y la luna se detuvieran en batalla?', 'options' => ['Gedeón', 'Josué', 'Sansón', 'Barac'], 'answer' => 1, 'ref' => 'Josué 10:12-13'],
        ['tier' => 3, 'q' => '¿Cómo se llamaba la joven esclava que abrió la puerta cuando Pedro salió de prisión?', 'options' => ['Lidia', 'Febe', 'Rode', 'Priscila'], 'answer' => 2, 'ref' => 'Hechos 12:13'],
        ['tier' => 3, 'q' => '¿Qué rey de Judá comenzó a reinar teniendo apenas 8 años de edad?', 'options' => ['Josías', 'Ezequías', 'Manasés', 'Salomón'], 'answer' => 0, 'ref' => '2 Reyes 22:1'],
        ['tier' => 3, 'q' => '¿En qué monte descansó el arca de Noé cuando bajaron las aguas?', 'options' => ['Monte Horeb', 'Monte Carmelo', 'Montes de Ararat', 'Monte Nebo'], 'answer' => 2, 'ref' => 'Génesis 8:4'],
        ['tier' => 3, 'q' => '¿Quién es el autor humano al que se atribuyen la mayoría de los Proverbios?', 'options' => ['David', 'Salomón', 'Asaf', 'Isaías'], 'answer' => 1, 'ref' => 'Proverbios 1:1'],
    ];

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

        if ($type === 'song_guess') {
            $phase = $state['phase'] ?? 'picking';
            $picker = $state['picker_role'] ?? 'admin';
            $rawLines = is_array($state['lyrics_lines'] ?? null) ? $state['lyrics_lines'] : [];
            $shown = (int) ($state['lines_shown'] ?? 6);
            if ($isActive && $viewerRole !== $picker && $phase === 'guessing') {
                $title = (string) ($state['track_name'] ?? '');
                $maskedLines = self::maskSongTitleInLines($rawLines, $title);
                $state['visible_lines'] = array_slice($maskedLines, 0, max(4, $shown));
                $state['total_lines'] = count($maskedLines);
                unset($state['track_name'], $state['lyrics_lines']);
                if (empty($state['artist_revealed'])) {
                    unset($state['artist_name']);
                }
            } else {
                $state['visible_lines'] = $phase === 'picking'
                    ? []
                    : ($isActive ? array_slice($rawLines, 0, max(4, $shown)) : $rawLines);
                $state['total_lines'] = count($rawLines);
                unset($state['lyrics_lines']);
            }
        }

        if ($type === 'bible_50x50' && $isActive) {
            if (isset($state['current']) && is_array($state['current'])) {
                unset($state['current']['answer']);
                if (empty($state['verse_revealed'])) {
                    unset($state['current']['ref']);
                }
            }
        }

        if ($type === 'personal_quiz') {
            $other = $viewerRole === 'admin' ? 'guest' : 'admin';
            $phase = $state['phase'] ?? 'writing';
            $decks = is_array($state['decks'] ?? null) ? $state['decks'] : ['admin' => [], 'guest' => []];
            $answers = is_array($state['answers'] ?? null) ? $state['answers'] : ['admin' => [], 'guest' => []];
            $state['my_deck_count'] = count($decks[$viewerRole] ?? []);
            $state['peer_deck_ready'] = count($decks[$other] ?? []) >= 5;

            if ($isActive && $phase === 'writing') {
                $state['decks'] = [
                    $viewerRole => $decks[$viewerRole] ?? [],
                    $other => [],
                ];
            } elseif ($isActive && $phase === 'answering') {
                $peerDeck = is_array($decks[$other] ?? null) ? $decks[$other] : [];
                $myAns = is_array($answers[$viewerRole] ?? null) ? $answers[$viewerRole] : [];
                $safePeerDeck = [];
                foreach ($peerDeck as $idx => $item) {
                    $answeredAlready = array_key_exists((int) $idx, $myAns);
                    $safePeerDeck[$idx] = [
                        'q' => $item['q'] ?? '',
                        'a' => $answeredAlready ? ($item['a'] ?? '') : null,
                    ];
                }
                $state['decks'] = [
                    $viewerRole => $decks[$viewerRole] ?? [],
                    $other => $safePeerDeck,
                ];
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

        if ($type === 'intimate_passion') {
            $card = is_array($state['card'] ?? null) ? $state['card'] : [];
            if (($card['cat'] ?? '') === 'questions') {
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
            'game_type' => ['required', 'string', 'in:ludo,maze,riddle,connect4,draw,truth_or_dare,song_guess,bible_50x50,personal_quiz,memory,penalties,intimate_passion'],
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

            if ($g->status !== 'active' && ! in_array($op, ['next_card', 'new_round', 'next_turn'], true)) {
                return ['error' => 'La partida actual ya terminó.', 'status' => 422, 'game' => $g];
            }

            return match ($g->game_type) {
                'ludo' => self::handleLudoAction($g, $myRole, $paired['name'], $op, $payload),
                'maze' => self::handleMazeAction($g, $myRole, $paired['name'], $op, $payload),
                'riddle' => self::handleRiddleAction($g, $myRole, $paired['name'], $op, $payload),
                'connect4' => self::handleConnect4Action($g, $myRole, $paired['name'], $op, $payload),
                'draw' => self::handleDrawAction($g, $myRole, $paired['name'], $op, $payload),
                'truth_or_dare' => self::handleTruthOrDareAction($g, $myRole, $paired['name'], $op, $payload),
                'song_guess' => self::handleSongGuessAction($g, $myRole, $paired['name'], $op, $payload),
                'bible_50x50' => self::handleBible50x50Action($g, $myRole, $paired['name'], $op, $payload),
                'personal_quiz' => self::handlePersonalQuizAction($g, $myRole, $paired['name'], $op, $payload),
                'memory' => self::handleMemoryAction($g, $myRole, $paired['name'], $op, $payload),
                'penalties' => self::handlePenaltiesAction($g, $myRole, $paired['name'], $op, $payload),
                'intimate_passion' => self::handleIntimatePassionAction($g, $myRole, $paired['name'], $op, $payload),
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
            'song_guess' => [
                $hostRole,
                [
                    'phase' => 'picking',
                    'picker_role' => $hostRole,
                    'guesser_role' => $hostRole === 'admin' ? 'guest' : 'admin',
                    'track_name' => '',
                    'artist_name' => '',
                    'lyrics_lines' => [],
                    'lines_shown' => 6,
                    'artist_revealed' => false,
                    'masked_title' => '',
                    'wrong_guesses' => [],
                    'max_attempts' => 5,
                    'round' => 1,
                ],
                '🎵 Adivina la Canción · ' . $hostName . ' está buscando una canción',
            ],
            'bible_50x50' => (function () use ($hostRole, $hostName) {
                [$qIdx, $qItem] = self::pickBibleQuestion(1, []);

                return [
                    $hostRole,
                    [
                        'step' => 1,
                        'total_steps' => 15,
                        'used_indices' => $qIdx !== null ? [$qIdx] : [],
                        'current' => $qItem,
                        'eliminated' => [],
                        'verse_revealed' => false,
                        'lives' => ['admin' => 2, 'guest' => 2],
                        'correct_counts' => ['admin' => 0, 'guest' => 0],
                        'lifelines' => [
                            'admin' => ['fifty_fifty' => true, 'verse' => true, 'swap' => true],
                            'guest' => ['fifty_fifty' => true, 'verse' => true, 'swap' => true],
                        ],
                        'last_result' => null,
                    ],
                    '📖 Pregunta Bíblica 50x50 · Nivel 1/15 · Turno de ' . $hostName,
                ];
            })(),
            'personal_quiz' => [
                'both',
                [
                    'phase' => 'writing',
                    'decks' => ['admin' => [], 'guest' => []],
                    'answers' => ['admin' => [], 'guest' => []],
                ],
                '💞 5 Preguntas Personales · Cada uno escribe sus 5 preguntas en secreto',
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
            'intimate_passion' => (function () use ($submode, $hostRole, $hostName) {
                $level = in_array($submode, ['soft', 'medium', 'intense'], true) ? $submode : 'medium';
                $card = self::pickPassionCard('mix', $level);

                return [
                    ($card['cat'] ?? '') === 'questions' ? 'both' : $hostRole,
                    [
                        'category' => 'mix',
                        'level' => $level,
                        'card' => $card,
                        'answers' => ['admin' => null, 'guest' => null],
                        'card_num' => 1,
                        'roulette' => null,
                        'completed_count' => ['admin' => 0, 'guest' => 0],
                    ],
                    '🔥 Pasión & Seducción 18+ iniciado por ' . $hostName,
                ];
            })(),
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

    // ── 7. ADIVINA LA CANCIÓN (BUSCADOR LRCLIB + LETRA POR TURNOS) ───────────
    public function searchSongs(Request $request): JsonResponse
    {
        $paired = PrivateChatController::resolvePairedSession($request);
        if (! $paired) {
            return $this->unpairedResponse();
        }

        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
        ]);

        $query = trim($validated['q']);
        $cacheKey = 'lrc_search_v1_' . sha1(mb_strtolower($query));
        $results = app()->runningUnitTests() ? null : Cache::get($cacheKey);

        if (! is_array($results)) {
            $results = [];
            try {
                $res = Http::withHeaders([
                    'User-Agent' => 'ElJardinDeCarlaLorena/1.0 (https://carlalorenahv.com)',
                    'Lrclib-Client' => 'ElJardinDeCarlaLorena/1.0',
                    'Accept' => 'application/json',
                ])->timeout(6)->get('https://lrclib.net/api/search', [
                    'q' => $query,
                ]);

                if ($res->successful() && is_array($res->json())) {
                    $seen = [];
                    foreach ($res->json() as $item) {
                        if (! empty($item['instrumental'])) {
                            continue;
                        }
                        $plain = trim((string) ($item['plainLyrics'] ?? ''));
                        $track = trim((string) ($item['trackName'] ?? ''));
                        $artist = trim((string) ($item['artistName'] ?? ''));
                        if ($plain === '' || $track === '') {
                            continue;
                        }
                        $sig = mb_strtolower($track . '|' . $artist);
                        if (isset($seen[$sig])) {
                            continue;
                        }
                        $seen[$sig] = true;

                        $lines = array_values(array_filter(
                            array_map('trim', preg_split('/\r\n|\r|\n/', $plain) ?: []),
                            fn ($l) => $l !== '' && ! str_starts_with($l, '[')
                        ));
                        if (count($lines) < 3) {
                            continue;
                        }
                        $results[] = [
                            'id' => (int) ($item['id'] ?? 0),
                            'track_name' => Str::limit($track, 120, ''),
                            'artist_name' => Str::limit($artist ?: 'Artista', 100, ''),
                            'album_name' => Str::limit((string) ($item['albumName'] ?? ''), 100, ''),
                            'duration' => (int) ($item['duration'] ?? 0),
                            'lines' => array_slice($lines, 0, 28),
                        ];
                        if (count($results) >= 10) {
                            break;
                        }
                    }
                }
            } catch (\Throwable) {
            }

            if (! empty($results) && ! app()->runningUnitTests()) {
                Cache::put($cacheKey, $results, now()->addMinutes(15));
            }
        }

        return response()->json([
            'success' => true,
            'results' => $results,
        ]);
    }

    private static function normalizeSongTitle(string $raw): string
    {
        $clean = preg_replace('/\s*[\(\[].*?[\)\]]\s*/u', ' ', trim($raw)) ?? $raw;
        $clean = mb_strtolower($clean, 'UTF-8');
        $clean = strtr($clean, [
            'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
        ]);
        $clean = preg_replace('/[^a-z0-9\s]/u', ' ', $clean) ?? $clean;

        return trim(preg_replace('/\s+/', ' ', $clean) ?? '');
    }

    private static function maskSongTitleInLines(array $lines, string $title): array
    {
        $cleanTitle = trim(preg_replace('/\s*[\(\[].*?[\)\]]\s*/u', '', $title) ?? $title);
        if (mb_strlen($cleanTitle, 'UTF-8') < 3) {
            return $lines;
        }
        $pattern = '/' . preg_quote($cleanTitle, '/') . '/iu';

        return array_map(fn ($line) => preg_replace($pattern, '█████', (string) $line) ?? (string) $line, $lines);
    }

    private static function buildTitleHintMask(string $title): string
    {
        $words = preg_split('/\s+/', trim($title)) ?: [];
        $masked = array_map(function ($w) {
            $len = mb_strlen($w, 'UTF-8');
            if ($len <= 1) {
                return $w;
            }
            $first = mb_substr($w, 0, 1, 'UTF-8');
            return $first . str_repeat(' _', $len - 1);
        }, $words);

        return implode('   ', $masked);
    }

    private static function handleSongGuessAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $phase = $state['phase'] ?? 'picking';
        $picker = $state['picker_role'] ?? 'admin';
        $guesser = $state['guesser_role'] ?? ($picker === 'admin' ? 'guest' : 'admin');

        if ($op === 'next_turn') {
            $nextPicker = $guesser;
            $nextGuesser = $picker;
            $nextName = $nextPicker === 'admin' ? 'Admin' : 'Invitado';
            $state = [
                'phase' => 'picking',
                'picker_role' => $nextPicker,
                'guesser_role' => $nextGuesser,
                'track_name' => '',
                'artist_name' => '',
                'lyrics_lines' => [],
                'lines_shown' => 6,
                'artist_revealed' => false,
                'masked_title' => '',
                'wrong_guesses' => [],
                'max_attempts' => 5,
                'round' => (int) ($state['round'] ?? 1) + 1,
            ];
            $label = "🎵 Ronda #{$state['round']} · Turno de {$nextName} para buscar canción";
            $g->forceFill([
                'status' => 'active',
                'turn_role' => $nextPicker,
                'winner_role' => null,
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op === 'pick_song') {
            if ($phase !== 'picking' || $role !== $picker) {
                return ['error' => 'Aún no es tu turno de elegir canción.', 'status' => 422, 'game' => $g];
            }
            $trackName = trim(strip_tags((string) ($payload['track_name'] ?? '')));
            $artistName = trim(strip_tags((string) ($payload['artist_name'] ?? 'Artista')));
            $rawLines = is_array($payload['lines'] ?? null) ? $payload['lines'] : [];
            $lines = array_values(array_filter(
                array_map(fn ($l) => trim(strip_tags((string) $l)), array_slice($rawLines, 0, 28)),
                fn ($l) => $l !== ''
            ));
            if ($trackName === '' || count($lines) < 2) {
                return ['error' => 'Selecciona una canción que tenga letra visible.', 'status' => 422, 'game' => $g];
            }

            $state['phase'] = 'guessing';
            $state['track_name'] = Str::limit($trackName, 120, '');
            $state['artist_name'] = Str::limit($artistName ?: 'Artista', 100, '');
            $state['lyrics_lines'] = $lines;
            $state['lines_shown'] = min(6, count($lines));
            $state['artist_revealed'] = false;
            $state['masked_title'] = '';
            $state['wrong_guesses'] = [];

            $label = "🎤 {$name} puso una canción · ¡Lee la letra y adivina el nombre!";
            $g->forceFill([
                'turn_role' => $guesser,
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

        if ($phase !== 'guessing' || $role !== $guesser) {
            return ['error' => 'Solo quien adivina puede hacer esa jugada ahora.', 'status' => 422, 'game' => $g];
        }

        if ($op === 'hint') {
            $shown = (int) ($state['lines_shown'] ?? 6);
            $total = count($state['lyrics_lines'] ?? []);
            if ($shown < min(14, $total)) {
                $state['lines_shown'] = min($total, $shown + 5);
                $label = "💡 {$name} desbloqueó más líneas de la letra";
            } elseif (empty($state['artist_revealed'])) {
                $state['artist_revealed'] = true;
                $label = "🌟 Pista: El artista es {$state['artist_name']}";
            } else {
                $state['masked_title'] = self::buildTitleHintMask((string) ($state['track_name'] ?? ''));
                $label = "🔠 Pista de iniciales activada";
            }
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op === 'give_up') {
            $scores = self::incrementScore($g, $picker);
            $track = (string) ($state['track_name'] ?? '');
            $artist = (string) ($state['artist_name'] ?? '');
            $label = "🎶 Era «{$track}» de {$artist} · Punto para quien puso la canción";
            $g->forceFill([
                'status' => 'finished',
                'turn_role' => null,
                'winner_role' => $picker,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => false, 'notify_peer' => true, 'notify_body' => $label];
        }

        if ($op === 'guess') {
            $attemptRaw = trim(strip_tags((string) ($payload['attempt'] ?? '')));
            if ($attemptRaw === '') {
                return ['error' => 'Escribe el nombre de la canción.', 'status' => 422, 'game' => $g];
            }
            $normAttempt = self::normalizeSongTitle($attemptRaw);
            $normTarget = self::normalizeSongTitle((string) ($state['track_name'] ?? ''));

            $matched = $normAttempt !== '' && (
                $normAttempt === $normTarget
                || (mb_strlen($normAttempt, 'UTF-8') >= 5 && str_contains($normTarget, $normAttempt) && mb_strlen($normAttempt, 'UTF-8') >= (int) floor(mb_strlen($normTarget, 'UTF-8') * 0.65))
            );

            if ($matched) {
                $scores = self::incrementScore($g, $guesser);
                $track = (string) ($state['track_name'] ?? '');
                $artist = (string) ($state['artist_name'] ?? '');
                $label = "🏆 ¡{$name} adivinó la canción: «{$track}» ({$artist})!";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $guesser,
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
                    'record_chat' => "🎵 {$name} adivinó «{$track}» de {$artist}",
                ];
            }

            $wrong = is_array($state['wrong_guesses'] ?? null) ? $state['wrong_guesses'] : [];
            $wrong[] = Str::limit($attemptRaw, 50, '');
            $state['wrong_guesses'] = $wrong;
            $maxAtt = (int) ($state['max_attempts'] ?? 5);

            if (count($wrong) >= $maxAtt) {
                $scores = self::incrementScore($g, $picker);
                $track = (string) ($state['track_name'] ?? '');
                $artist = (string) ($state['artist_name'] ?? '');
                $label = "😅 Sin intentos · La canción era «{$track}» ({$artist})";
                $g->forceFill([
                    'status' => 'finished',
                    'turn_role' => null,
                    'winner_role' => $picker,
                    'state_json' => $state,
                    'scores_json' => $scores,
                    'last_action_label' => $label,
                    'version' => (int) $g->version + 1,
                ])->save();

                return ['game' => $g->fresh(), 'correct' => false, 'notify_peer' => true, 'notify_body' => $label];
            }

            $rem = $maxAtt - count($wrong);
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "{$name} probó «{$attemptRaw}» (quedan {$rem} intentos)",
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => false];
        }

        return ['error' => 'Acción inválida en Adivina la Canción.', 'status' => 422, 'game' => $g];
    }

    // ── 8. PREGUNTA BÍBLICA 50x50 (ESCALERA DE 15 + COMODINES 50:50) ─────────
    private static function pickBibleQuestion(int $step, array $usedIndices): array
    {
        $tier = $step <= 5 ? 1 : ($step <= 10 ? 2 : 3);
        $pool = [];
        foreach (self::BIBLE_50X50_BANK as $idx => $item) {
            if (($item['tier'] ?? 1) === $tier && ! in_array($idx, $usedIndices, true)) {
                $pool[] = $idx;
            }
        }
        if (empty($pool)) {
            foreach (self::BIBLE_50X50_BANK as $idx => $item) {
                if (! in_array($idx, $usedIndices, true)) {
                    $pool[] = $idx;
                }
            }
        }
        if (empty($pool)) {
            $idx = array_rand(self::BIBLE_50X50_BANK);
            return [$idx, self::BIBLE_50X50_BANK[$idx]];
        }
        $idx = $pool[array_rand($pool)];

        return [$idx, self::BIBLE_50X50_BANK[$idx]];
    }

    private static function handleBible50x50Action(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        if ($g->turn_role !== $role) {
            return ['error' => 'Es el turno de tu pareja en Pregunta Bíblica 50x50.', 'status' => 422, 'game' => $g];
        }

        $state = is_array($g->state_json) ? $g->state_json : [];
        $peer = $role === 'admin' ? 'guest' : 'admin';
        $current = is_array($state['current'] ?? null) ? $state['current'] : null;
        if (! $current) {
            return ['error' => 'No hay pregunta activa.', 'status' => 422, 'game' => $g];
        }

        if ($op === 'lifeline') {
            $type = (string) ($payload['type'] ?? '');
            $myLifelines = $state['lifelines'][$role] ?? ['fifty_fifty' => false, 'verse' => false, 'swap' => false];
            if (empty($myLifelines[$type])) {
                return ['error' => 'Ya utilizaste ese comodín.', 'status' => 422, 'game' => $g];
            }

            if ($type === 'fifty_fifty') {
                $correct = (int) ($current['answer'] ?? 0);
                $wrongs = array_values(array_diff([0, 1, 2, 3], [$correct]));
                shuffle($wrongs);
                $state['eliminated'] = array_slice($wrongs, 0, 2);
                $myLifelines['fifty_fifty'] = false;
                $label = "🌓 {$name} usó Comodín 50:50 · Quedan 2 opciones";
            } elseif ($type === 'verse') {
                $state['verse_revealed'] = true;
                $myLifelines['verse'] = false;
                $label = "📖 {$name} consultó la cita bíblica";
            } elseif ($type === 'swap') {
                $used = is_array($state['used_indices'] ?? null) ? $state['used_indices'] : [];
                [$newIdx, $newQ] = self::pickBibleQuestion((int) ($state['step'] ?? 1), $used);
                if ($newIdx !== null) {
                    $used[] = $newIdx;
                }
                $state['used_indices'] = $used;
                $state['current'] = $newQ;
                $state['eliminated'] = [];
                $state['verse_revealed'] = false;
                $myLifelines['swap'] = false;
                $label = "🔄 {$name} cambió la pregunta";
            } else {
                return ['error' => 'Comodín inválido.', 'status' => 422, 'game' => $g];
            }

            $state['lifelines'][$role] = $myLifelines;
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        if ($op !== 'answer') {
            return ['error' => 'Acción inválida en Pregunta Bíblica 50x50.', 'status' => 422, 'game' => $g];
        }

        $option = (int) ($payload['option'] ?? -1);
        $eliminated = array_map('intval', is_array($state['eliminated'] ?? null) ? $state['eliminated'] : []);
        if ($option < 0 || $option > 3 || in_array($option, $eliminated, true)) {
            return ['error' => 'Opción inválida o eliminada por 50:50.', 'status' => 422, 'game' => $g];
        }

        $correct = (int) ($current['answer'] ?? 0);
        $isCorrect = $option === $correct;
        $step = (int) ($state['step'] ?? 1);
        $totalSteps = (int) ($state['total_steps'] ?? 15);
        $lives = $state['lives'] ?? ['admin' => 2, 'guest' => 2];
        $counts = $state['correct_counts'] ?? ['admin' => 0, 'guest' => 0];

        $state['last_result'] = [
            'by' => $role,
            'step' => $step,
            'chosen' => $option,
            'correct_idx' => $correct,
            'is_correct' => $isCorrect,
            'ref' => $current['ref'] ?? '',
            'seq' => (int) ($state['last_result']['seq'] ?? 0) + 1,
        ];

        if ($isCorrect) {
            $counts[$role] = (int) ($counts[$role] ?? 0) + 1;
        } else {
            $lives[$role] = max(0, (int) ($lives[$role] ?? 2) - 1);
        }
        $state['lives'] = $lives;
        $state['correct_counts'] = $counts;

        if (! $isCorrect && $lives[$role] <= 0) {
            $scores = self::incrementScore($g, $peer);
            $peerName = $peer === 'admin' ? 'Admin' : 'Invitado';
            $label = "❌ {$name} perdió sus vidas ({$current['ref']}) · 🏆 ¡Ganó {$peerName}!";
            $g->forceFill([
                'status' => 'finished',
                'turn_role' => null,
                'winner_role' => $peer,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'correct' => false,
                'notify_peer' => true,
                'notify_body' => $label,
                'record_chat' => "📖 Pregunta Bíblica 50x50: {$peerName} ganó la escalera",
            ];
        }

        if ($step >= $totalSteps) {
            $admC = (int) ($counts['admin'] ?? 0);
            $gstC = (int) ($counts['guest'] ?? 0);
            $winner = $admC === $gstC ? 'draw' : ($admC > $gstC ? 'admin' : 'guest');
            $scores = $winner === 'draw'
                ? (is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0])
                : self::incrementScore($g, $winner);
            $label = $winner === 'draw'
                ? "🏆 ¡Completaron los 15 niveles bíblicos empatados ({$admC}-{$gstC})!"
                : "🏆 ¡Completaron los 15 niveles! Ganó " . ($winner === 'admin' ? 'Admin' : 'Invitado') . " ({$admC}-{$gstC})";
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
                'correct' => $isCorrect,
                'notify_peer' => true,
                'notify_body' => $label,
                'record_chat' => "📖 Completaron la escalera 50x50 ({$admC} — {$gstC})",
            ];
        }

        $nextStep = $step + 1;
        $used = is_array($state['used_indices'] ?? null) ? $state['used_indices'] : [];
        [$nextIdx, $nextQ] = self::pickBibleQuestion($nextStep, $used);
        if ($nextIdx !== null) {
            $used[] = $nextIdx;
        }
        $state['step'] = $nextStep;
        $state['used_indices'] = $used;
        $state['current'] = $nextQ;
        $state['eliminated'] = [];
        $state['verse_revealed'] = false;

        $label = $isCorrect
            ? "✅ ¡Correcto ({$current['ref']})! · Nivel {$nextStep}/{$totalSteps}"
            : "❌ Incorrecto ({$current['ref']}) · Te queda {$lives[$role]} vida · Nivel {$nextStep}/{$totalSteps}";

        $g->forceFill([
            'turn_role' => $peer,
            'state_json' => $state,
            'last_action_label' => $label,
            'version' => (int) $g->version + 1,
        ])->save();

        return [
            'game' => $g->fresh(),
            'correct' => $isCorrect,
            'notify_peer' => true,
            'notify_body' => $label . ' · ¡Tu turno!',
        ];
    }

    // ── 9. PREGUNTAS PERSONALES (5 POR CADA USUARIO) ─────────────────────────
    private static function normalizePersonalAnswer(string $raw): string
    {
        $clean = mb_strtolower(trim($raw), 'UTF-8');
        $clean = strtr($clean, [
            'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
        ]);
        $clean = preg_replace('/[^a-z0-9\s]/u', ' ', $clean) ?? $clean;

        return trim(preg_replace('/\s+/', ' ', $clean) ?? '');
    }

    private static function handlePersonalQuizAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $phase = $state['phase'] ?? 'writing';
        $peer = $role === 'admin' ? 'guest' : 'admin';

        if ($op === 'save_questions') {
            if ($phase !== 'writing') {
                return ['error' => 'Las preguntas ya quedaron fijadas para esta partida.', 'status' => 422, 'game' => $g];
            }
            $rawQs = is_array($payload['questions'] ?? null) ? $payload['questions'] : [];
            if (count($rawQs) !== 5) {
                return ['error' => 'Debes escribir exactamente 5 preguntas con sus respuestas.', 'status' => 422, 'game' => $g];
            }

            $cleanDeck = [];
            foreach ($rawQs as $i => $row) {
                $qText = trim(strip_tags((string) ($row['q'] ?? '')));
                $aText = trim(strip_tags((string) ($row['a'] ?? '')));
                if (mb_strlen($qText, 'UTF-8') < 3 || $aText === '') {
                    return ['error' => 'Completa la pregunta #' . ($i + 1) . ' y su respuesta correcta.', 'status' => 422, 'game' => $g];
                }
                $cleanDeck[] = [
                    'q' => Str::limit($qText, 180, ''),
                    'a' => Str::limit($aText, 120, ''),
                ];
            }

            $decks = $state['decks'] ?? ['admin' => [], 'guest' => []];
            $decks[$role] = $cleanDeck;
            $state['decks'] = $decks;

            $bothReady = count($decks['admin'] ?? []) === 5 && count($decks['guest'] ?? []) === 5;
            if ($bothReady) {
                $state['phase'] = 'answering';
                $label = '💞 ¡Ambos escribieron sus 5 preguntas! Respondan ahora';
            } else {
                $label = "✍️ {$name} guardó sus 5 preguntas · Falta tu pareja";
            }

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

        if ($op === 'submit_answer') {
            if ($phase !== 'answering') {
                return ['error' => 'Esperando a que ambos escriban sus 5 preguntas.', 'status' => 422, 'game' => $g];
            }
            $idx = (int) ($payload['index'] ?? -1);
            $attempt = trim(strip_tags((string) ($payload['attempt'] ?? '')));
            if ($idx < 0 || $idx > 4 || $attempt === '') {
                return ['error' => 'Escribe tu respuesta antes de enviar.', 'status' => 422, 'game' => $g];
            }

            $peerDeck = $state['decks'][$peer] ?? [];
            if (! isset($peerDeck[$idx])) {
                return ['error' => 'Pregunta no encontrada.', 'status' => 422, 'game' => $g];
            }

            $answers = $state['answers'] ?? ['admin' => [], 'guest' => []];
            $myAns = is_array($answers[$role] ?? null) ? $answers[$role] : [];
            if (isset($myAns[$idx])) {
                return ['error' => 'Ya respondiste esta pregunta.', 'status' => 422, 'game' => $g];
            }

            $expected = (string) ($peerDeck[$idx]['a'] ?? '');
            $normAtt = self::normalizePersonalAnswer($attempt);
            $normExp = self::normalizePersonalAnswer($expected);
            $isCorrect = $normAtt !== '' && (
                $normAtt === $normExp
                || (mb_strlen($normAtt, 'UTF-8') >= 4 && mb_strlen($normExp, 'UTF-8') >= 4 && (str_contains($normExp, $normAtt) || str_contains($normAtt, $normExp)))
            );

            $myAns[$idx] = [
                'attempt' => Str::limit($attempt, 120, ''),
                'correct' => $isCorrect,
                'overridden' => false,
            ];
            $answers[$role] = $myAns;
            $state['answers'] = $answers;

            $admDone = count($answers['admin'] ?? []) >= 5;
            $gstDone = count($answers['guest'] ?? []) >= 5;

            if ($admDone && $gstDone) {
                $admHits = collect($answers['admin'])->where('correct', true)->count();
                $gstHits = collect($answers['guest'])->where('correct', true)->count();
                $winner = $admHits === $gstHits ? 'draw' : ($admHits > $gstHits ? 'admin' : 'guest');
                $scores = $winner === 'draw'
                    ? (is_array($g->scores_json) ? $g->scores_json : ['admin' => 0, 'guest' => 0])
                    : self::incrementScore($g, $winner);
                $state['phase'] = 'finished';
                $label = $winner === 'draw'
                    ? "🤝 ¡Empate perfecto ({$admHits}/5 — {$gstHits}/5) en 5 Preguntas Personales!"
                    : "🏆 ¡" . ($winner === 'admin' ? 'Admin' : 'Invitado') . " conoce mejor a su pareja ({$admHits}/5 — {$gstHits}/5)!";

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
                    'correct' => $isCorrect,
                    'notify_peer' => true,
                    'notify_body' => $label,
                    'record_chat' => "💞 5 Preguntas Personales: Admin {$admHits}/5 — Invitado {$gstHits}/5",
                ];
            }

            $qNum = $idx + 1;
            $label = "{$name} respondió la #{$qNum} (" . ($isCorrect ? '✔ Correcto' : '✖ Falló') . ')';
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => $isCorrect];
        }

        if ($op === 'override_correct') {
            if ($phase !== 'answering') {
                return ['error' => 'Solo puedes validar mientras la ronda sigue abierta.', 'status' => 422, 'game' => $g];
            }
            $idx = (int) ($payload['index'] ?? -1);
            $answers = $state['answers'] ?? ['admin' => [], 'guest' => []];
            if (! isset($answers[$peer][$idx])) {
                return ['error' => 'Tu pareja aún no responde esa pregunta.', 'status' => 422, 'game' => $g];
            }
            $answers[$peer][$idx]['correct'] = true;
            $answers[$peer][$idx]['overridden'] = true;
            $state['answers'] = $answers;

            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => "✅ {$name} dio por buena la respuesta #" . ($idx + 1),
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'correct' => true];
        }

        return ['error' => 'Acción inválida en 5 Preguntas Personales.', 'status' => 422, 'game' => $g];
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

    // ── 12. PASIÓN & SEDUCCIÓN 18+ (POSICIONES, PALABRAS, CARICIAS, RULETA) ──
    private static function pickPassionCard(string $category = 'mix', string $level = 'all'): array
    {
        $pool = array_values(array_filter(self::PASSION_CARDS, function ($card) use ($category, $level) {
            $catOk = $category === 'mix' || ($card['cat'] ?? '') === $category;
            $lvlOk = $level === 'all' || ($card['level'] ?? '') === $level;

            return $catOk && $lvlOk;
        }));
        if (empty($pool)) {
            $pool = array_values(array_filter(
                self::PASSION_CARDS,
                fn ($card) => $category === 'mix' || ($card['cat'] ?? '') === $category
            ));
        }
        if (empty($pool)) {
            $pool = self::PASSION_CARDS;
        }

        return $pool[array_rand($pool)];
    }

    private static function handleIntimatePassionAction(PrivateChatGame $g, string $role, string $name, string $op, array $payload): array
    {
        $state = is_array($g->state_json) ? $g->state_json : [];
        $peer = $role === 'admin' ? 'guest' : 'admin';
        $category = in_array($payload['category'] ?? ($state['category'] ?? 'mix'), ['mix', 'questions', 'positions', 'seduction', 'caresses'], true)
            ? (string) ($payload['category'] ?? ($state['category'] ?? 'mix'))
            : 'mix';
        $level = in_array($payload['level'] ?? ($state['level'] ?? 'medium'), ['all', 'soft', 'medium', 'intense'], true)
            ? (string) ($payload['level'] ?? ($state['level'] ?? 'medium'))
            : 'medium';

        if ($op === 'answer') {
            $text = trim(strip_tags((string) ($payload['text'] ?? '')));
            if ($text === '') {
                return ['error' => 'Escribe tu respuesta íntima en secreto.', 'status' => 422, 'game' => $g];
            }
            $answers = is_array($state['answers'] ?? null) ? $state['answers'] : ['admin' => null, 'guest' => null];
            $answers[$role] = Str::limit($text, 300, '');
            $state['answers'] = $answers;
            $both = ($answers['admin'] ?? null) !== null && ($answers['guest'] ?? null) !== null;
            $label = $both ? '🔥 ¡Ambos confesaron! Mira las respuestas' : "💋 {$name} respondió en secreto · Falta tu pareja";
            $g->forceFill([
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'notify_peer' => true, 'notify_body' => $label];
        }

        if ($op === 'complete') {
            $counts = $state['completed_count'] ?? ['admin' => 0, 'guest' => 0];
            $counts[$role] = (int) ($counts[$role] ?? 0) + 1;
            $state['completed_count'] = $counts;
            $scores = self::incrementScore($g, $role);

            $nextCard = self::pickPassionCard($category, $level);
            $nextTurn = ($nextCard['cat'] ?? '') === 'questions' ? 'both' : $peer;
            $state['category'] = $category;
            $state['level'] = $level;
            $state['card'] = $nextCard;
            $state['answers'] = ['admin' => null, 'guest' => null];
            $state['roulette'] = null;
            $state['card_num'] = (int) ($state['card_num'] ?? 1) + 1;

            $label = "❤️‍🔥 ¡{$name} lo cumplió (+1)! · Turno #" . $state['card_num'];
            $g->forceFill([
                'status' => 'active',
                'turn_role' => $nextTurn,
                'state_json' => $state,
                'scores_json' => $scores,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return [
                'game' => $g->fresh(),
                'correct' => true,
                'notify_peer' => true,
                'notify_body' => "❤️‍🔥 {$name} cumplió el reto y te toca en Pasión 18+",
            ];
        }

        if ($op === 'spin_roulette') {
            $action = self::PASSION_ROULETTE_ACTIONS[array_rand(self::PASSION_ROULETTE_ACTIONS)];
            $zone = self::PASSION_ROULETTE_ZONES[array_rand(self::PASSION_ROULETTE_ZONES)];
            $mod = self::PASSION_ROULETTE_MODIFIERS[array_rand(self::PASSION_ROULETTE_MODIFIERS)];
            $dur = [30, 45, 60, 75][array_rand([30, 45, 60, 75])];

            $state['category'] = $category;
            $state['level'] = $level;
            $state['card_num'] = (int) ($state['card_num'] ?? 1) + 1;
            $state['answers'] = ['admin' => null, 'guest' => null];
            $state['card'] = [
                'cat' => 'caresses',
                'level' => $level === 'all' ? 'medium' : $level,
                'kind' => '🎲 Ruleta del Deseo',
                'timer' => $dur,
                'text' => "{$action} {$zone} ({$mod}) durante {$dur} segundos.",
            ];
            $state['roulette'] = [
                'action' => $action,
                'zone' => $zone,
                'modifier' => $mod,
                'duration' => $dur,
                'seq' => (int) ($state['roulette']['seq'] ?? 0) + 1,
            ];

            $label = "🎲 {$name} giró la Ruleta del Deseo ({$dur}s)";
            $g->forceFill([
                'status' => 'active',
                'turn_role' => $role,
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh(), 'notify_peer' => true, 'notify_body' => $label];
        }

        if (in_array($op, ['next_card', 'skip', 'set_filter'], true)) {
            $nextCard = self::pickPassionCard($category, $level);
            $nextTurn = ($nextCard['cat'] ?? '') === 'questions' ? 'both' : ($op === 'next_card' ? $peer : $role);
            $state['category'] = $category;
            $state['level'] = $level;
            $state['card'] = $nextCard;
            $state['answers'] = ['admin' => null, 'guest' => null];
            $state['roulette'] = null;
            $state['card_num'] = (int) ($state['card_num'] ?? 1) + 1;

            $prefix = $op === 'skip' ? '🤍 Cambio cómodo de carta' : '🔥 Nueva carta 18+';
            $label = "{$prefix} · {$nextCard['kind']}";
            $g->forceFill([
                'status' => 'active',
                'turn_role' => $nextTurn,
                'state_json' => $state,
                'last_action_label' => $label,
                'version' => (int) $g->version + 1,
            ])->save();

            return ['game' => $g->fresh()];
        }

        return ['error' => 'Acción inválida en Pasión & Seducción.', 'status' => 422, 'game' => $g];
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
            'song_guess' => 'Adivina la Canción',
            'bible_50x50' => 'Pregunta Bíblica 50x50',
            'personal_quiz' => '5 Preguntas Personales',
            'memory' => 'Memoria Romántica 3D',
            'penalties' => 'Penales 3D',
            'intimate_passion' => 'Pasión & Seducción 18+',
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
