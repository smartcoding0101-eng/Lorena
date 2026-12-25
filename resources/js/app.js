import { initModernAlerts, showAlert, showConfirm } from './modern-alerts.js';
initModernAlerts();
import { openMuseumLightbox, registerPassportStamp, initMuseumLightbox, initGardenPassport } from './museum-passport.js';
import { initFloatingSurprises } from './floating-surprises.js';
import { initFriendDedications } from './friend-dedications.js';
import { initHomeCardsAdmin } from './home-cards-admin.js';
import { initSeasonalWeather } from './seasonal-weather.js';
import { initMasterAudioController } from './master-audio.js';
import { initNavbarAutoHover } from './navbar-auto-hover.js';
import { initCardsAutoHover } from './cards-auto-hover.js';
import { initFloatingMediaPlayer } from './floating-media-player.js';
import './bootstrap';
import './traffic-tracker.js';
import { playMusicForScreen, enableAudio, toggleMusic, setMasterVolume, isMusicPlaying } from './garden-audio.js';
import { getRandomMessage, MESSAGE_COUNT } from './love-messages.js';
import { initializeCornerNotes } from './corner-notes.js';
import { initializeAdminSystem } from './admin.js';
import { initializeEntertainmentPlayer } from './entertainment-player.js';
import { initializeTimeCapsules } from './time-capsules.js';
import { initGardenUXInnovations } from './garden-ux-innovations.js';
import { initGamesHub } from './games-hub.js';
import { initDedicationExperience } from './dedication-experience.js';
import { initMaskedHeading } from './masked-heading.js';
import { initHeroMotion } from './hero-motion.js';
import { openStickerPicker, closeStickerPicker, positionReactionPalette, positionFloatingPickerInHost } from './stickers-catalog.js';
import { createVoiceRecorderController, buildWhatsAppAudioBubble, formatAudioSeconds } from './voice-recorder.js';
import { initPrivateChatSystem } from './private-chat.js';
import '../css/private-chat-wallpaper.css';
import { initAdminCommentNotifications } from './admin-notifications.js';


const screens = [...document.querySelectorAll('[data-screen]')];
const validScreens = new Set(screens.map((screen) => screen.dataset.screen));
const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');
const toast = document.querySelector('.toast');
const dialog = document.querySelector('.image-dialog');
let toastTimer;
let memoryCards = [];
let memorySelection = [];
let memoryMoves = 0;
let memoryPairs = 0;
let memoryLocked = false;
let memoryTimer;
let quizToken = null;
let quizQuestionId = null;
let quizBusy = false;
let preferenceRounds = [];
let preferenceRoundIndex = 0;
let flowerTiles = [];
let flowerMoves = 0;
let kindnessBingoTiles = [];
let sceneRounds = [];
let sceneRoundIndex = 0;
let sceneRoundSolved = false;
let sultanaProgress = null;
let sultanaStorageAvailable = true;
let sultanaGardenModule;
let sultanaPlatformerModule;

async function loadSultanaGarden() {
    const status = document.querySelector('[data-garden3d-status]');
    try {
        sultanaGardenModule ??= import('./sultana-garden.js');
        const { initializeSultanaGarden } = await sultanaGardenModule;
        initializeSultanaGarden();
    } catch (error) {
        console.error('No se pudo inicializar el jardín 3D.', error);
        if (status) status.textContent = `No se pudo cargar el prototipo 3D: ${error instanceof Error ? error.message : 'error inesperado'}.`;
    }
}

async function loadSultanaPlatformer() {
    const status = document.querySelector('[data-platformer-status]');
    try {
        sultanaPlatformerModule ??= import('./sultana-platformer.js');
        const { initializeSultanaPlatformer } = await sultanaPlatformerModule;
        initializeSultanaPlatformer();
    } catch (error) {
        console.error('No se pudo inicializar la aventura de plataformas de Sultana.', error);
        if (status) status.textContent = `No se pudo cargar la aventura: ${error instanceof Error ? error.message : 'error inesperado'}.`;
    }
}

const sultanaStorageKey = 'el-jardin-de-carla:sultana:v1';
const sultanaAchievements = [
    { id: 'first-step', label: 'Primer paso', description: 'Iniciaste el viaje de Sultana.' },
    { id: 'royal-counsel', label: 'Consejo real', description: 'Tomaste una decisión para proteger el reino.' },
    { id: 'open-heart', label: 'Corazón abierto', description: 'Compartiste un momento con un personaje ficticio.' },
    { id: 'old-secret', label: 'Enigma resuelto', description: 'Llegaste a la cámara de los antiguos mapas.' },
    { id: 'new-dawn', label: 'Un nuevo amanecer', description: 'Completaste la aventura y elegiste el futuro del reino.' },
];
const sultanaChapters = [
    {
        title: 'El jardín de las fuentes',
        scene: 'CAPÍTULO 01 · LA FUENTE SILENCIOSA',
        copy: 'En el reino de Liria, las fuentes del jardín real han dejado de cantar. La princesa Sultana encuentra huellas junto al canal y una jardinera preocupada por las flores.',
        choices: [
            { label: 'Seguir las huellas hasta el viejo invernadero', effects: { wisdom: 1, trust: 1 }, feedback: 'Con paciencia, encontraste una compuerta cubierta de hiedra.' },
            { label: 'Escuchar a la jardinera y reunir ayuda', effects: { compassion: 2, trust: 1 }, feedback: 'La jardinera recordó una antigua ruta de agua y decidió acompañarte.' },
        ],
    },
    {
        title: 'El consejo de Liria',
        scene: 'CAPÍTULO 02 · UNA DECISIÓN PARA EL REINO',
        copy: 'La fuente vuelve a fluir, pero el valle aún necesita agua. En el consejo, Sultana debe escoger cómo repartir las reservas antes de que llegue la estación seca.',
        choices: [
            { label: 'Reunir a las aldeas y acordar turnos justos', effects: { wisdom: 2, compassion: 1 }, feedback: 'Un plan compartido dio voz a cada aldea y cuidó las reservas.' },
            { label: 'Abrir primero el canal hacia los huertos más frágiles', effects: { courage: 1, compassion: 2 }, feedback: 'Tu decisión protegió las cosechas que más lo necesitaban.' },
        ],
    },
    {
        title: 'La velada de los luceros',
        scene: 'CAPÍTULO 03 · UN ENCUENTRO BAJO LAS ESTRELLAS',
        copy: 'Durante una velada en el observatorio, Sultana conoce a Elian, un cartógrafo ficticio, y a Narel, una poeta ficticia. Puedes compartir una conversación cercana con quien prefieras, o disfrutar la noche sin iniciar un romance.',
        choices: [
            { label: 'Compartir un paseo y una conversación con Elian', effects: { romance: 2, trust: 1 }, companion: 'Elian', feedback: 'Elian compartió contigo un mapa de constelaciones y una conversación sincera.' },
            { label: 'Compartir versos y una conversación con Narel', effects: { romance: 2, wisdom: 1 }, companion: 'Narel', feedback: 'Narel te dedicó un verso sobre los caminos que se eligen con libertad.' },
            { label: 'Conversar con todo el grupo y observar las estrellas', effects: { compassion: 1, wisdom: 1 }, companion: null, feedback: 'La velada fue una amistad luminosa, sin romance.' },
        ],
    },
    {
        title: 'La cámara de los mapas',
        scene: 'CAPÍTULO 04 · EL ENIGMA DEL ASTROLABIO',
        copy: 'Un astrolabio antiguo señala una cámara oculta. La inscripción pregunta qué sostiene mejor un reino: una sola voz o muchas que aprenden a escucharse.',
        choices: [
            { label: 'Resolver el acertijo estudiando los mapas y las estrellas', effects: { wisdom: 2 }, feedback: 'El astrolabio reconoció tu paciencia y abrió la cámara.' },
            { label: 'Invitar a tus acompañantes a resolverlo en equipo', effects: { trust: 1, compassion: 1 }, feedback: 'Cada persona aportó una pista; la cámara se abrió con una respuesta compartida.' },
        ],
    },
    {
        title: 'El amanecer de Liria',
        scene: 'CAPÍTULO 05 · EL FUTURO QUE FLORECE',
        copy: 'Desde la cámara, ves dos senderos para el reino. La decisión final de Sultana honrará lo aprendido y marcará el comienzo de una nueva era.',
        choices: [
            { label: 'Fundar un consejo donde cada aldea tenga voz', effects: { wisdom: 1, compassion: 1 }, ending: 'council', feedback: 'Liria se convirtió en un reino de acuerdos y jardines compartidos.' },
            { label: 'Abrir nuevas rutas para unir a todos los pueblos', effects: { courage: 1, trust: 1 }, ending: 'horizons', feedback: 'Liria floreció como un reino de exploradores y caminos abiertos.' },
        ],
    },
];
const sultanaEndings = {
    council: {
        title: 'El reino de las mil voces',
        copy: 'Sultana fundó un consejo donde cada aldea pudo participar. El agua volvió a los jardines y el reino aprendió que la fortaleza también nace de escuchar.',
        romance: 'Con ',
        romanceEnd: ', la amistad —o el cariño que elijas cultivar— siguió creciendo con tiempo y respeto.',
        solo: 'Su círculo de amistades creció junto con los jardines de Liria.',
    },
    horizons: {
        title: 'La ruta hacia nuevos horizontes',
        copy: 'Sultana abrió caminos entre pueblos que nunca se habían encontrado. Liria prosperó gracias a la curiosidad, la confianza y las alianzas que nacieron en el viaje.',
        romance: 'Junto a ',
        romanceEnd: ', encontró una compañía que respetaba sus sueños y su libertad.',
        solo: 'Sus amistades la acompañaron en cada nuevo camino.',
    },
    romance: {
        title: 'Una promesa bajo las estrellas',
        copy: 'Sultana guio Liria con empatía y sabiduría. Al final del viaje, decidió explorar un vínculo afectuoso, elegido libremente, junto a ',
        romanceEnd: '. Su romance ficticio creció sin prisa, como los jardines que cuidaron juntos.',
    },
};

function newSultanaProgress() {
    return {
        version: 1,
        chapter: 0,
        stats: { wisdom: 0, compassion: 0, trust: 0, courage: 0, romance: 0 },
        achievements: [],
        started: true,
        completed: false,
        ending: null,
        companion: null,
        lastOutcome: '',
    };
}

function isValidSultanaProgress(progress) {
    const statNames = ['wisdom', 'compassion', 'trust', 'courage', 'romance'];
    return progress
        && progress.version === 1
        && Number.isInteger(progress.chapter)
        && progress.chapter >= 0
        && progress.chapter <= sultanaChapters.length
        && progress.started === true
        && typeof progress.completed === 'boolean'
        && progress.completed === (progress.chapter === sultanaChapters.length)
        && progress.stats
        && statNames.every((name) => Number.isInteger(progress.stats[name]) && progress.stats[name] >= 0 && progress.stats[name] <= 20)
        && Array.isArray(progress.achievements)
        && progress.achievements.every((id) => sultanaAchievements.some((achievement) => achievement.id === id))
        && (progress.companion === null || progress.companion === 'Elian' || progress.companion === 'Narel')
        && (progress.stats.romance === 0 ? progress.companion === null : progress.companion !== null && progress.stats.romance >= 2)
        && (progress.completed ? Object.hasOwn(sultanaEndings, progress.ending) : progress.ending === null)
        && typeof progress.lastOutcome === 'string'
        && progress.lastOutcome.length <= 300;
}

function updateSultanaSaveStatus(message) {
    document.querySelectorAll('[data-sultana-save-status]').forEach((status) => {
        status.hidden = false;
        status.textContent = message;
    });
}

function updateSultanaCardStatus() {
    const status = document.querySelector('[data-sultana-card-status]');
    if (!status) return;
    if (!sultanaProgress) {
        status.textContent = '5 capítulos · progreso local';
    } else if (sultanaProgress.completed) {
        status.textContent = 'Aventura completada · jugar de nuevo';
    } else {
        status.textContent = `Retomar · capítulo ${sultanaProgress.chapter + 1} de ${sultanaChapters.length}`;
    }
}

function loadSultanaProgress() {
    try {
        const stored = window.localStorage.getItem(sultanaStorageKey);
        if (!stored) return;
        const progress = JSON.parse(stored);
        if (!isValidSultanaProgress(progress)) {
            sultanaStorageAvailable = false;
            const clearButton = document.querySelector('[data-sultana-clear]');
            if (clearButton) clearButton.hidden = false;
            updateSultanaSaveStatus('El avance guardado no tiene un formato válido. No se ha borrado; puedes iniciar una partida nueva.');
            return;
        }
        sultanaProgress = progress;
        updateSultanaSaveStatus('Avance recuperado de este navegador.');
        updateSultanaCardStatus();
    } catch (error) {
        sultanaStorageAvailable = false;
        const clearButton = document.querySelector('[data-sultana-clear]');
        if (error instanceof SyntaxError && clearButton) clearButton.hidden = false;
        updateSultanaSaveStatus(error instanceof SyntaxError
            ? 'El avance guardado está dañado y no se ha borrado. Puedes iniciar una nueva partida, pero no se conservará mientras este error siga presente.'
            : 'El navegador no permitió leer el avance guardado. Puedes jugar, pero el progreso no se conservará.');
        const cardStatus = document.querySelector('[data-sultana-card-status]');
        if (cardStatus) cardStatus.textContent = 'Partida guardada no disponible';
    }
}

function persistSultanaProgress() {
    if (!sultanaStorageAvailable || !sultanaProgress) return;
    try {
        window.localStorage.setItem(sultanaStorageKey, JSON.stringify(sultanaProgress));
        updateSultanaSaveStatus('Avance guardado en este navegador.');
        updateSultanaCardStatus();
    } catch {
        sultanaStorageAvailable = false;
        updateSultanaSaveStatus('El navegador no pudo guardar el avance. La partida seguirá disponible hasta que cierres esta página.');
        const cardStatus = document.querySelector('[data-sultana-card-status]');
        if (cardStatus) cardStatus.textContent = 'Partida disponible en esta sesión';
    }
}

function unlockSultanaAchievement(id) {
    if (!sultanaProgress || sultanaProgress.achievements.includes(id)) return;
    sultanaProgress.achievements.push(id);
}

function startSultanaAdventure() {
    sultanaProgress = newSultanaProgress();
    unlockSultanaAchievement('first-step');
    persistSultanaProgress();
    renderSultanaAdventure();
    document.querySelector('[data-sultana-scene-title]')?.focus();
}

function renderSultanaAdventure() {
    const game = document.querySelector('[data-sultana-game]');
    if (!game) return;

    const intro = game.querySelector('[data-sultana-intro]');
    const play = game.querySelector('[data-sultana-play]');
    const startButton = game.querySelector('[data-sultana-start]');
    if (!sultanaProgress) {
        intro.hidden = false;
        play.hidden = true;
        startButton.textContent = 'Comenzar la aventura →';
        return;
    }

    intro.hidden = true;
    play.hidden = false;
    game.querySelector('[data-sultana-progress]').value = sultanaProgress.chapter;
    game.querySelector('[data-sultana-progress-label]').textContent = sultanaProgress.completed
        ? 'Aventura completada'
        : `Capítulo ${sultanaProgress.chapter + 1} de ${sultanaChapters.length}`;
    Object.entries(sultanaProgress.stats).forEach(([name, value]) => {
        const stat = game.querySelector(`[data-sultana-stat="${name}"]`);
        if (stat) stat.textContent = String(value);
    });

    const chapter = sultanaChapters[sultanaProgress.chapter];
    const chapterLabel = game.querySelector('[data-sultana-level]');
    const chapterName = game.querySelector('[data-sultana-chapter]');
    const title = game.querySelector('[data-sultana-scene-title]');
    const copy = game.querySelector('[data-sultana-scene-copy]');
    const feedback = game.querySelector('[data-sultana-feedback]');
    const choices = game.querySelector('[data-sultana-choices]');
    const endingPanel = game.querySelector('[data-sultana-ending]');

    if (sultanaProgress.completed) {
        const ending = sultanaEndings[sultanaProgress.ending];
        chapterLabel.textContent = 'AVENTURA COMPLETADA';
        chapterName.textContent = 'EL FINAL · UNA NUEVA HISTORIA COMIENZA';
        title.textContent = ending.title;
        copy.textContent = ending.copy;
        if (sultanaProgress.ending === 'romance') {
            copy.textContent += `${sultanaProgress.companion}${ending.romanceEnd}`;
        } else if (sultanaProgress.companion) {
            copy.textContent += ` ${ending.romance}${sultanaProgress.companion}${ending.romanceEnd}`;
        } else {
            copy.textContent += ` ${ending.solo}`;
        }
        feedback.hidden = true;
        choices.replaceChildren();
        endingPanel.hidden = false;
        endingPanel.textContent = 'FIN · Gracias por acompañar a Sultana en esta aventura.';
    } else {
        chapterLabel.textContent = `NIVEL ${String(sultanaProgress.chapter + 1).padStart(2, '0')} DE 05`;
        chapterName.textContent = chapter.scene;
        title.textContent = chapter.title;
        copy.textContent = chapter.copy;
        feedback.hidden = !sultanaProgress.lastOutcome;
        feedback.textContent = sultanaProgress.lastOutcome ? `Consecuencia de tu decisión anterior: ${sultanaProgress.lastOutcome}` : '';
        endingPanel.hidden = true;
        choices.replaceChildren(...chapter.choices.map((choice, index) => {
            const button = document.createElement('button');
            button.className = 'button button-outline';
            button.type = 'button';
            button.dataset.sultanaChoice = String(index);
            button.textContent = choice.label;
            return button;
        }));
    }

    renderSultanaAchievements();
}

function renderSultanaAchievements() {
    const list = document.querySelector('[data-sultana-achievements]');
    if (!list || !sultanaProgress) return;

    const earned = new Set(sultanaProgress.achievements);
    list.replaceChildren(...sultanaAchievements.map((achievement) => {
        const item = document.createElement('li');
        item.className = `sultana-achievement${earned.has(achievement.id) ? ' is-earned' : ''}`;
        item.setAttribute('aria-label', `${achievement.label}: ${earned.has(achievement.id) ? 'desbloqueado' : 'pendiente'}`);
        const title = document.createElement('strong');
        title.textContent = `${earned.has(achievement.id) ? '✓ ' : '◇ '}${achievement.label}`;
        const description = document.createElement('span');
        description.textContent = achievement.description;
        item.append(title, description);
        return item;
    }));
    document.querySelector('[data-sultana-achievement-count]').textContent = `${earned.size} de ${sultanaAchievements.length}`;
}

function chooseSultanaAction(index) {
    const chapter = sultanaChapters[sultanaProgress?.chapter];
    const choice = chapter?.choices[index];
    if (!sultanaProgress || !choice || sultanaProgress.completed) return;

    Object.entries(choice.effects).forEach(([stat, amount]) => {
        sultanaProgress.stats[stat] += amount;
    });
    if ('companion' in choice) sultanaProgress.companion = choice.companion;
    sultanaProgress.lastOutcome = choice.feedback;
    const completedChapter = sultanaProgress.chapter;
    sultanaProgress.chapter += 1;
    if (completedChapter === 1) unlockSultanaAchievement('royal-counsel');
    if (completedChapter === 2) unlockSultanaAchievement('open-heart');
    if (completedChapter === 3) unlockSultanaAchievement('old-secret');
    if (sultanaProgress.chapter === sultanaChapters.length) {
        sultanaProgress.completed = true;
        sultanaProgress.ending = sultanaProgress.stats.romance >= 2 && sultanaProgress.stats.compassion >= 2
            ? 'romance'
            : choice.ending === 'council' && sultanaProgress.stats.wisdom >= 2 && sultanaProgress.stats.compassion >= 2
                ? 'council'
                : 'horizons';
        unlockSultanaAchievement('new-dawn');
    }
    persistSultanaProgress();
    renderSultanaAdventure();
    document.querySelector('[data-sultana-scene-title]')?.focus();
}

async function resetSultanaAdventure() {
    if (!await window.showConfirm({ title: '¿Reiniciar aventura?', message: '¿Reiniciar la aventura? Se borrará únicamente el avance de Sultana guardado en este navegador.', confirmText: 'Sí, reiniciar', type: 'danger' })) return;
    try {
        window.localStorage.removeItem(sultanaStorageKey);
    } catch {
        sultanaStorageAvailable = false;
        updateSultanaSaveStatus('No se pudo borrar el avance guardado en este navegador.');
        return;
    }
    sultanaProgress = null;
    sultanaStorageAvailable = true;
    const clearButton = document.querySelector('[data-sultana-clear]');
    if (clearButton) clearButton.hidden = true;
    updateSultanaSaveStatus('Avance reiniciado.');
    updateSultanaCardStatus();
    renderSultanaAdventure();
}

const kindnessBingoIdeas = [
    'Disfrutar una bebida sin prisa',
    'Escuchar una canción que te guste',
    'Estirar suavemente los hombros',
    'Leer unas páginas por gusto',
    'Anotar algo bonito del día',
    'Enviar un saludo cariñoso',
    'Tomar un poco de aire fresco',
    'Mirar una planta o una flor',
    'Descansar unos minutos',
    'Preparar un rincón acogedor',
    'Recordar un momento feliz',
    'Hacer una pausa lejos de la pantalla',
];
const sceneGuessCards = [
    {
        symbols: ['☕', '📖', '🌧️'],
        description: 'Taza caliente, libro abierto y lluvia en la ventana',
        choices: [
            { label: 'Una tarde de lectura mientras llueve', correct: true },
            { label: 'Un desayuno al aire libre', correct: false },
            { label: 'Preparar una maleta para viajar', correct: false },
        ],
    },
    {
        symbols: ['🌷', '🪴', '💧'],
        description: 'Flores, una maceta y agua para regarlas',
        choices: [
            { label: 'Cuidar las flores en una tarde tranquila', correct: true },
            { label: 'Pasear bajo la lluvia por la ciudad', correct: false },
            { label: 'Preparar una mesa para cenar', correct: false },
        ],
    },
    {
        symbols: ['🧳', '☀️', '🌊'],
        description: 'Una maleta, el sol y olas del mar',
        choices: [
            { label: 'Preparar una escapada junto al mar', correct: true },
            { label: 'Leer una historia en casa', correct: false },
            { label: 'Regar las plantas del jardín', correct: false },
        ],
    },
    {
        symbols: ['🍿', '🎬', '🛋️'],
        description: 'Palomitas, una película y un sofá cómodo',
        choices: [
            { label: 'Disfrutar una película en el sofá', correct: true },
            { label: 'Organizar un picnic en el jardín', correct: false },
            { label: 'Buscar un libro en la biblioteca', correct: false },
        ],
    },
];

const memorySymbols = ['🌹', '🌷', '🌸', '🌺', '🌻', '🪷'];
const preferencePrompts = [
    { prompt: 'Prepara un momento para ti…', options: ['Una taza de té', 'Un café recién hecho'] },
    { prompt: '¿Qué paisaje elegirías para descansar?', options: ['Un jardín en primavera', 'Una playa al atardecer'] },
    { prompt: '¿Cómo disfrutarías una tarde tranquila?', options: ['Leer un libro especial', 'Ver una película reconfortante'] },
    { prompt: '¿Qué pequeño detalle te alegraría el día?', options: ['Flores frescas en casa', 'Una nota cariñosa'] },
    { prompt: 'Si pudieras escaparte un rato…', options: ['Pasear por un lugar nuevo', 'Quedarte en tu rincón favorito'] },
];
const treasureSteps = [
    {
        clue: 'Donde las flores reciben el sol…',
        choices: ['La biblioteca', 'El jardín', 'El mapa de sueños'],
        answer: 1,
        feedback: 'Busca el rincón que huele a primavera.',
    },
    {
        clue: 'Ahora encuentra un lugar lleno de palabras que guardan historias…',
        choices: ['La galería', 'La búsqueda del tesoro', 'La biblioteca'],
        answer: 2,
        feedback: 'Piensa en un sitio para leer y dejar volar la imaginación.',
    },
    {
        clue: 'El último recuerdo se esconde donde las imágenes vuelven a la vida…',
        choices: ['La galería', 'El jardín', 'La biblioteca'],
        answer: 0,
        feedback: 'Mira entre las fotografías de muestra para encontrar la sorpresa.',
    },
];

const storyNodes = {
    inicio: {
        chapter: 'EL SOBRE MALVA · CAPÍTULO 01',
        text: 'Una mañana, junto a la puerta, encontraste un sobre color lavanda.',
        detail: 'No llevaba remitente, solo una pequeña flor dibujada. Dentro había una nota: «Hay un lugar que quiero mostrarte…»',
        choices: [
            { label: 'Seguir el aroma de las flores', next: 'jardin' },
            { label: 'Leer la nota completa', next: 'nota' },
        ],
    },
    jardin: {
        chapter: 'EL SOBRE MALVA · CAPÍTULO 02',
        text: 'El aroma te llevó a un jardín secreto. En el centro había un banco y un sendero iluminado.',
        detail: 'La nota decía: «A veces lo mejor es detenerse. Otras, descubrir qué hay más allá.»',
        choices: [
            { label: 'Descansar un momento en el banco', next: 'final-banco' },
            { label: 'Seguir el sendero iluminado', next: 'final-sendero' },
        ],
    },
    nota: {
        chapter: 'EL SOBRE MALVA · CAPÍTULO 02',
        text: 'La nota guardaba un pequeño mapa y una invitación a encontrar tu rincón favorito.',
        detail: '«Hay belleza en lo que recordamos y en lo que aún no hemos vivido», decía al final.',
        choices: [
            { label: 'Buscar un recuerdo en la galería', next: 'final-galeria' },
            { label: 'Imaginar un próximo destino', next: 'final-destino' },
        ],
    },
    'final-banco': {
        chapter: 'EL SOBRE MALVA · FINAL',
        text: 'Te sentaste bajo la sombra y descubriste que el silencio también puede ser un regalo.',
        detail: 'Guardaste la nota entre las páginas de un libro, para volver a leerla cuando hiciera falta.',
        choices: [{ label: 'Leer de nuevo', next: 'inicio', restart: true }],
    },
    'final-sendero': {
        chapter: 'EL SOBRE MALVA · FINAL',
        text: 'Al final del sendero había una ventana abierta a un paisaje que todavía no conocías.',
        detail: 'Sonreíste: algunos caminos no necesitan destino para merecer la pena.',
        choices: [{ label: 'Volver a empezar', next: 'inicio', restart: true }],
    },
    'final-galeria': {
        chapter: 'EL SOBRE MALVA · FINAL',
        text: 'Entre las imágenes encontraste una pequeña flor prensada, compañera de aquel sobre.',
        detail: 'No era un recuerdo tuyo todavía, pero ya tenía un lugar en tu historia.',
        choices: [{ label: 'Volver a empezar', next: 'inicio', restart: true }],
    },
    'final-destino': {
        chapter: 'EL SOBRE MALVA · FINAL',
        text: 'En el mapa marcaste un lugar lejano con una estrella color lavanda.',
        detail: 'La nota terminaba así: «Los sueños también son una forma de llegar.»',
        choices: [{ label: 'Volver a empezar', next: 'inicio', restart: true }],
    },
};

// ── Transición Cinemática de Ráfaga de Pétalos ──
function triggerPetalTransition() {
    const canvas = document.getElementById('page-petal-transition-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.classList.add('is-active');

    const petals = [];
    const colors = ['#fadadd', '#f7c4ce', '#f2aab8', '#e8899a', '#d4607a', '#ffffff', '#e8a598'];
    const count = 42;

    for (let i = 0; i < count; i++) {
        petals.push({
            x: Math.random() * canvas.width,
            y: -20 - Math.random() * 100,
            size: 8 + Math.random() * 16,
            speedY: 4 + Math.random() * 6,
            speedX: (Math.random() - 0.5) * 4,
            rotation: Math.random() * 360,
            rotSpeed: (Math.random() - 0.5) * 6,
            color: colors[Math.floor(Math.random() * colors.length)],
            opacity: 0.85
        });
    }

    let start = performance.now();
    function animate(time) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let alive = false;

        petals.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.rotation += p.rotSpeed;
            if (p.y < canvas.height + 40) {
                alive = true;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate((p.rotation * Math.PI) / 180);
                ctx.globalAlpha = p.opacity;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size * 0.6, p.size, Math.PI / 4, 0, 2 * Math.PI);
                ctx.fill();
                ctx.restore();
            }
        });

        if (alive && performance.now() - start < 1200) {
            requestAnimationFrame(animate);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            canvas.classList.remove('is-active');
        }
    }
    requestAnimationFrame(animate);
}

// ── Respuesta Háptica Móvil Sutil ──
function triggerHaptic(pattern = [15, 25, 15]) {
    try {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(pattern);
        }
    } catch (_) {}
}

// ── Sincronización en vivo de Métricas Personales Garantizadas ──
async function refreshPersonalStats() {
    const hasMetrics = document.querySelector('[data-metric-count]');
    if (!hasMetrics) return;

    try {
        const res = await fetch('/personal-stats', {
            headers: { 'Accept': 'application/json' },
            credentials: 'same-origin',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.success || !data.stats) return;

        Object.entries(data.stats).forEach(([key, val]) => {
            document.querySelectorAll(`[data-metric-count="${key}"]`).forEach((el) => {
                const currentVal = el.textContent.trim();
                const newVal = String(val);
                if (currentVal !== newVal) {
                    el.textContent = newVal;
                    el.classList.add('metric-count-pulse');
                    setTimeout(() => el.classList.remove('metric-count-pulse'), 600);
                }
            });
        });
    } catch (_) {}
}
window.refreshPersonalStats = refreshPersonalStats;

function showScreen(screenName, updateHistory = true) {
    if (screens.length === 0) return;

    const target = validScreens.has(screenName) ? screenName : 'inicio';
    document.body.setAttribute('data-active-screen', target);

    // Ocultar docks flotantes en mapa para garantizar visibilidad total de los talismanes
    const mapDockL = document.getElementById('floating-dock-left');
    const mapDockR = document.getElementById('floating-dock-right');
    if (target === 'mapa') {
        if (mapDockL) mapDockL.style.setProperty('display', 'none', 'important');
        if (mapDockR) mapDockR.style.setProperty('display', 'none', 'important');
    } else {
        if (mapDockL) mapDockL.style.removeProperty('display');
        if (mapDockR) mapDockR.style.removeProperty('display');
    }

    // Ráfaga cinematográfica de pétalos y respuesta táctil
    triggerPetalTransition();
    triggerHaptic([18, 30]);

    screens.forEach((screen) => {
        const isActive = screen.dataset.screen === target;
        screen.hidden = !isActive;
        screen.classList.toggle('is-active', isActive);
    });

    if (updateHistory && window.location.hash !== `#${target}`) {
        window.history.pushState({ screen: target }, '', `#${target}`);
    }

    // Notificar al monitor de tráfico del cambio de pantalla en la SPA
    window.dispatchEvent(new CustomEvent('garden:screen-change', { detail: { screen: target } }));

    const activeScreen = screens.find((screen) => screen.dataset.screen === target);
    const heading = activeScreen?.querySelector('h1');
    document.title = heading ? `${heading.innerText.trim().replace(/\s+/g, ' ')} · El Jardín de Carla` : 'El Jardín de Carla';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMenu();
    if (target === 'inicio') { window.restartHeroCarousel?.(); window.triggerHeroEntranceReveal?.(); }
    if (target === 'carla') refreshPersonalStats();
    if (target === 'jardines-liria') loadSultanaGarden();
    if (target === 'sultana-plataformas') loadSultanaPlatformer();
    // ── Resaltar enlace activo en el Navbar ──
    document.querySelectorAll('.main-nav .nav-item').forEach((link) => {
        const linkTarget = link.getAttribute('data-go') || link.getAttribute('href')?.replace(/^.*?#/, '');
        const isCurrent = linkTarget === target;
        link.classList.toggle('is-active', isCurrent);
        if (isCurrent) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    });

    // ── Registro de pasaporte botánico ──
    if (typeof registerPassportStamp === 'function') {
        registerPassportStamp(target);
    }
    // ── Música de fondo ──
    playMusicForScreen(target);
}

function closeMenu() {
    mainNav?.classList.remove('is-open');
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuToggle?.setAttribute('aria-label', 'Abrir menú');
}

function updateMediaSourceFields(form) {
    const sourceType = form.querySelector('[data-media-source-type]')?.value;
    const isUpload = sourceType === 'upload';
    const isLink = sourceType === 'youtube' || sourceType === 'external_audio';

    form.querySelectorAll('[data-media-upload-fields]').forEach((fields) => {
        fields.hidden = !isUpload;
        fields.querySelectorAll('input, select').forEach((input) => {
            input.disabled = !isUpload;
            input.required = isUpload && input.name === 'file';
        });
    });
    form.querySelectorAll('[data-media-link-fields]').forEach((fields) => {
        fields.hidden = !isLink;
        const input = fields.querySelector('[name="source_url"]');
        if (input) {
            input.disabled = !isLink;
            input.required = isLink;
        }
    });

    const help = form.querySelector('[data-media-link-help]');
    if (help) {
        help.textContent = sourceType === 'youtube'
            ? 'Pega un enlace de YouTube al video (youtube.com o youtu.be). Se cargará solo cuando pulses reproducir.'
            : 'Pega una URL HTTPS que apunte directamente a un archivo terminado en .mp3.';
    }
}

document.querySelectorAll('.media-upload-form').forEach((form) => {
    updateMediaSourceFields(form);
    form.querySelector('[data-media-source-type]')?.addEventListener('change', () => updateMediaSourceFields(form));
});

document.addEventListener('click', async (event) => {
    const youtubeButton = event.target.closest('[data-youtube-load]');
    if (youtubeButton) {
        const embedUrl = youtubeButton.dataset.embedUrl;
        if (!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(embedUrl ?? '')) return;

        const iframe = document.createElement('iframe');
        iframe.src = embedUrl;
        iframe.title = youtubeButton.getAttribute('aria-label') ?? 'Video de YouTube';
        iframe.loading = 'eager';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        youtubeButton.replaceWith(iframe);
        return;
    }

    const goLink = event.target.closest('[data-go]');
    if (goLink) {
        event.preventDefault();
        showScreen(goLink.dataset.go);
        return;
    }

    if (event.target.closest('[data-sultana-start]')) {
        startSultanaAdventure();
        return;
    }

    const sultanaChoice = event.target.closest('[data-sultana-choice]');
    if (sultanaChoice) {
        chooseSultanaAction(Number(sultanaChoice.dataset.sultanaChoice));
        return;
    }

    if (event.target.closest('[data-sultana-reset], [data-sultana-clear]')) {
        resetSultanaAdventure();
        return;
    }

    const noticeButton = event.target.closest('[data-notice]');
    if (noticeButton) {
        toast.textContent = noticeButton.dataset.notice;
        toast.classList.add('is-visible');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3800);
        return;
    }

    const filterButton = event.target.closest('[data-filter]');
    if (filterButton) {
        document.querySelectorAll('[data-filter]').forEach((button) => {
            const isSelected = button === filterButton;
            button.classList.toggle('is-selected', isSelected);
            button.setAttribute('aria-pressed', String(isSelected));
        });
        let visibleGalleryCount = 0;
        document.querySelectorAll('.gallery-item').forEach((item) => {
            const isHidden = filterButton.dataset.filter !== 'todos' && item.dataset.kind !== filterButton.dataset.filter;
            item.hidden = isHidden;
            if (!isHidden) visibleGalleryCount += 1;
        });
        const galleryEmpty = document.querySelector('[data-gallery-empty]');
        if (galleryEmpty) {
            galleryEmpty.hidden = visibleGalleryCount > 0;
        }
        return;
    }

    const resetGalleryFilterBtn = event.target.closest('[data-gallery-reset-filter]');
    if (resetGalleryFilterBtn) {
        const allBtn = document.querySelector('[data-filter="todos"]');
        if (allBtn) allBtn.click();
        return;
    }

    const gallerySizeBtn = event.target.closest('[data-gallery-grid-size]');
    if (gallerySizeBtn) {
        const size = gallerySizeBtn.dataset.galleryGridSize || 'standard';
        const grid = document.querySelector('.luxury-gallery-grid');
        if (grid) {
            grid.setAttribute('data-grid-size', size);
        }
        document.querySelectorAll('[data-gallery-grid-size]').forEach((btn) => {
            const active = btn === gallerySizeBtn;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
        try {
            localStorage.setItem('carla_gallery_grid_size', size);
        } catch (e) {}
        return;
    }

    const blogFilter = event.target.closest('[data-blog-filter]');
    if (blogFilter) {
        document.querySelectorAll('[data-blog-filter]').forEach((button) => {
            const isSelected = button === blogFilter;
            button.classList.toggle('is-selected', isSelected);
            button.setAttribute('aria-pressed', String(isSelected));
        });
        filterBlogPosts();
        return;
    }

    const galleryItem = event.target.closest('.gallery-item');
    if (galleryItem) {
        openMuseumLightbox(galleryItem);
        return;
    }

    const memoryCard = event.target.closest('[data-memory-card]');
    if (memoryCard) {
        revealMemoryCard(memoryCard);
        return;
    }

    if (event.target.closest('.memory-reset')) {
        startMemoryGame();
        return;
    }

    const flowerPiece = event.target.closest('[data-flower-position]');
    if (flowerPiece) {
        slideFlowerTile(Number(flowerPiece.dataset.flowerPosition));
        return;
    }

    if (event.target.closest('[data-flower-restart]')) {
        startFlowerPuzzle();
        return;
    }

    const kindnessBingoTile = event.target.closest('[data-kindness-bingo-tile]');
    if (kindnessBingoTile) {
        toggleKindnessBingoTile(Number(kindnessBingoTile.dataset.kindnessBingoTile));
        return;
    }

    if (event.target.closest('[data-kindness-bingo-reset]')) {
        startKindnessBingo();
        return;
    }

    const sceneChoice = event.target.closest('[data-scene-choice]');
    if (sceneChoice) {
        chooseSceneGuess(sceneChoice);
        return;
    }

    if (event.target.closest('[data-scene-next]')) {
        sceneRoundIndex += 1;
        renderSceneGuessRound();
        return;
    }

    if (event.target.closest('[data-scene-restart]')) {
        startSceneGuessGame();
        return;
    }

    const preferenceChoice = event.target.closest('[data-preference-choice]');
    if (preferenceChoice) {
        choosePreference(Number(preferenceChoice.dataset.preferenceChoice));
        return;
    }

    if (event.target.closest('[data-preference-next]')) {
        preferenceRoundIndex += 1;
        renderPreferenceRound();
        return;
    }

    if (event.target.closest('[data-preference-restart]')) {
        startPreferenceGame();
        return;
    }

    if (event.target.closest('[data-quiz-start]')) {
        startCarlaQuiz();
        return;
    }

    const saveQuizQuestion = event.target.closest('[data-quiz-save]');
    if (saveQuizQuestion) {
        saveCarlaQuizQuestion(saveQuizQuestion.closest('[data-quiz-admin-question]'));
        return;
    }

    const deleteQuizQuestion = event.target.closest('[data-quiz-delete]');
    if (deleteQuizQuestion) {
        if (await window.showConfirm({ title: '¿Eliminar pregunta?', message: '¿Eliminar esta pregunta? No se puede deshacer.', confirmText: 'Sí, eliminar', type: 'danger' })) {
            deleteCarlaQuizQuestion(deleteQuizQuestion.closest('[data-quiz-admin-question]'));
        }
        return;
    }

    const storyChoice = event.target.closest('[data-story-choice]');
    if (storyChoice) {
        renderStory(storyChoice.dataset.storyChoice);
        return;
    }

    const treasureChoice = event.target.closest('[data-treasure-choice]');
    if (treasureChoice) {
        chooseTreasureAnswer(Number(treasureChoice.dataset.treasureChoice));
        return;
    }

    if (event.target.closest('.treasure-restart')) {
        startTreasure();
    }
});

document.querySelector('[data-blog-search]')?.addEventListener('input', filterBlogPosts);

document.querySelector('[data-flower-board]')?.addEventListener('keydown', (event) => {
    const board = event.currentTarget;
    const blankPosition = flowerTiles.indexOf(8);
    const row = Math.floor(blankPosition / 3);
    const column = blankPosition % 3;
    const positionByKey = {
        ArrowLeft: column > 0 ? blankPosition - 1 : -1,
        ArrowRight: column < 2 ? blankPosition + 1 : -1,
        ArrowUp: row > 0 ? blankPosition - 3 : -1,
        ArrowDown: row < 2 ? blankPosition + 3 : -1,
    };
    const target = positionByKey[event.key];

    if (target !== undefined && target >= 0 && !board.closest('[hidden]')) {
        event.preventDefault();
        slideFlowerTile(target);
    }
});

function filterBlogPosts() {
    const search = document.querySelector('[data-blog-search]')?.value.trim().toLocaleLowerCase('es') ?? '';
    const category = document.querySelector('[data-blog-filter].is-selected')?.dataset.blogFilter ?? 'todos';
    const cards = [...document.querySelectorAll('[data-blog-card]')];
    let visibleCount = 0;

    cards.forEach((card) => {
        const matchesCategory = category === 'todos' || card.dataset.category === category;
        const matchesSearch = !search || card.dataset.search.includes(search);
        card.hidden = !matchesCategory || !matchesSearch;
        if (!card.hidden) visibleCount += 1;
    });

    const emptyMessage = document.querySelector('[data-blog-empty]');
    if (emptyMessage) emptyMessage.hidden = visibleCount > 0;
}

menuToggle?.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
});

document.querySelectorAll('.dialog-close').forEach((btn) => {
    btn.addEventListener('click', () => {
        const parentDialog = btn.closest('dialog');
        parentDialog?.close();
    });
});
document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (event) => {
        if (event.target === d) d.close();
    });
});

document.addEventListener('submit', (event) => {


    if (event.target.matches('[data-quiz-answer-form]')) {
        event.preventDefault();
        submitCarlaQuizAnswer(event.target);
        return;
    }

    if (event.target.matches('[data-quiz-create]')) {
        event.preventDefault();
        createCarlaQuizQuestion(event.target);
    }
});

function quizCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.content ?? '';
}

async function quizRequest(url, method = 'POST', data = {}) {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': quizCsrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: method === 'GET' ? undefined : JSON.stringify(data),
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        const validationMessage = Object.values(payload.errors ?? {}).flat()[0];
        throw new Error(validationMessage ?? payload.message ?? 'No se pudo completar la operación. Inténtalo de nuevo.');
    }

    return payload;
}

async function startCarlaQuiz() {
    const intro = document.querySelector('[data-quiz-intro]');
    const play = document.querySelector('[data-quiz-play]');
    const result = document.querySelector('[data-quiz-result]');
    const reward = document.querySelector('[data-quiz-reward]');
    const restart = document.querySelector('.quiz-restart');
    if (!intro || quizBusy) return;

    quizBusy = true;
    document.querySelectorAll('[data-quiz-start]').forEach((button) => { button.disabled = true; });
    result.hidden = true;
    reward.hidden = true;
    play.hidden = true;
    restart.hidden = true;

    try {
        const game = await quizRequest('/games/conociendo-a-carla/start');
        quizToken = game.game_token;
        showCarlaQuizQuestion(game.question, game.completed, game.total);
        intro.hidden = true;
        play.hidden = false;
    } catch (error) {
        intro.hidden = false;
        result.textContent = error.message;
        result.classList.remove('is-success');
        result.hidden = false;
    } finally {
        quizBusy = false;
        document.querySelectorAll('[data-quiz-start]').forEach((button) => { button.disabled = false; });
    }
}

function showCarlaQuizQuestion(question, completed, total) {
    quizQuestionId = question.id;
    document.querySelector('[data-quiz-question]').textContent = question.question;
    document.querySelector('[data-quiz-progress-label]').textContent = `Pregunta ${completed + 1} de ${total}`;
    document.querySelector('[data-quiz-progress]').value = completed;
    const input = document.querySelector('#quiz-answer');
    input.value = '';
    input.focus();
}

async function submitCarlaQuizAnswer(form) {
    if (quizBusy || !quizToken || !quizQuestionId) return;

    const answer = new FormData(form).get('answer')?.toString().trim();
    if (!answer) return;

    const button = form.querySelector('button[type="submit"]');
    const result = document.querySelector('[data-quiz-result]');
    quizBusy = true;
    button.disabled = true;
    result.hidden = true;

    try {
        const outcome = await quizRequest('/games/conociendo-a-carla/answer', 'POST', {
            game_token: quizToken,
            question_id: quizQuestionId,
            answer,
        });

        if (outcome.status === 'failed') {
            document.querySelector('[data-quiz-play]').hidden = true;
            result.textContent = outcome.message;
            result.classList.remove('is-success');
            result.hidden = false;
            document.querySelector('.quiz-restart').hidden = false;
            return;
        }

        if (outcome.status === 'passed') {
            document.querySelector('[data-quiz-play]').hidden = true;
            result.textContent = outcome.message;
            result.classList.add('is-success');
            result.hidden = false;
            const image = document.querySelector('[data-quiz-reward-image]');
            image.src = outcome.reward_url;
            document.querySelector('[data-quiz-reward]').hidden = false;
            document.querySelector('.quiz-restart').hidden = false;
            return;
        }

        showCarlaQuizQuestion(outcome.question, outcome.completed, 10);
    } catch (error) {
        result.textContent = error.message;
        result.classList.remove('is-success');
        result.hidden = false;
    } finally {
        quizBusy = false;
        button.disabled = false;
    }
}

async function createCarlaQuizQuestion(form) {
    const data = new FormData(form);
    const button = form.querySelector('button[type="submit"]');
    const feedback = document.querySelector('[data-quiz-admin-feedback]');
    button.disabled = true;

    try {
        await quizRequest('/games/conociendo-a-carla/questions', 'POST', {
            question: data.get('question'),
            answer_variants: String(data.get('answer_variants') ?? '').split(/\r?\n/).map((answer) => answer.trim()).filter(Boolean),
            is_active: data.has('is_active'),
        });
        form.reset();
        form.querySelector('[name="is_active"]').checked = true;
        feedback.textContent = 'Pregunta guardada. El panel se actualizará.';
        window.location.reload();
    } catch (error) {
        feedback.textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function saveCarlaQuizQuestion(card) {
    if (!card) return;

    const feedback = document.querySelector('[data-quiz-admin-feedback]');
    const button = card.querySelector('[data-quiz-save]');
    const variantsText = card.querySelector('[data-answer-variants]').value;
    const payload = {
        question: card.querySelector('[data-question-text]').value,
        is_active: card.querySelector('[data-question-active]').checked,
    };
    if (variantsText.trim()) {
        payload.answer_variants = variantsText.split(/\r?\n/).map((answer) => answer.trim()).filter(Boolean);
    }

    button.disabled = true;
    try {
        const result = await quizRequest(`/games/conociendo-a-carla/questions/${card.dataset.questionId}`, 'PUT', payload);
        card.querySelector('[data-answer-variants]').value = '';
        card.querySelector('[data-question-text]').value = result.question.question;
        card.querySelector('[data-question-active]').checked = result.question.is_active;
        card.querySelector('label[for^="quiz-answers-"] span').textContent = `(${result.question.variants_count} guardadas; deja vacío para conservarlas)`;
        feedback.textContent = result.message;
        updateQuizQuestionCounts(card.dataset.wasActive === 'true', result.question.is_active);
        card.dataset.wasActive = String(result.question.is_active);
    } catch (error) {
        feedback.textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function deleteCarlaQuizQuestion(card) {
    if (!card) return;

    const feedback = document.querySelector('[data-quiz-admin-feedback]');
    try {
        const result = await quizRequest(`/games/conociendo-a-carla/questions/${card.dataset.questionId}`, 'DELETE');
        const wasActive = card.dataset.wasActive === 'true';
        card.remove();
        updateQuizQuestionCounts(wasActive, false);
        feedback.textContent = result.message;
    } catch (error) {
        feedback.textContent = error.message;
    }
}

function updateQuizQuestionCounts(wasActive, isActive) {
    const count = document.querySelector('[data-quiz-active-count]');
    const label = document.querySelector('[data-quiz-admin-count]');
    if (!count || !label) return;

    const activeCount = Math.max(0, Number(count.textContent) - Number(wasActive) + Number(isActive));
    count.textContent = String(activeCount);
    label.textContent = `${activeCount} activas · se necesitan 10 para jugar`;
}

function shuffle(items) {
    const shuffled = [...items];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }

    return shuffled;
}

function startMemoryGame() {
    if (!document.querySelector('.memory-board')) return;

    window.clearTimeout(memoryTimer);
    memoryCards = shuffle([...memorySymbols, ...memorySymbols].map((symbol, index) => ({
        id: index,
        symbol,
        matched: false,
        revealed: false,
    })));
    memorySelection = [];
    memoryMoves = 0;
    memoryPairs = 0;
    memoryLocked = false;
    document.querySelector('[data-memory-moves]').textContent = '0';
    document.querySelector('[data-memory-pairs]').textContent = '0 / 6';
    document.querySelector('[data-memory-message]').textContent = 'Elige dos cartas para encontrar una pareja.';
    renderMemoryBoard();
}

function flowerPositionsAreAdjacent(first, second) {
    const sameRow = Math.floor(first / 3) === Math.floor(second / 3);
    const sameColumn = first % 3 === second % 3;
    return (sameRow && Math.abs(first - second) === 1)
        || (sameColumn && Math.abs(first - second) === 3);
}

function startFlowerPuzzle() {
    const board = document.querySelector('[data-flower-board]');
    if (!board) return;

    flowerTiles = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    flowerMoves = 0;
    let blankPosition = flowerTiles.indexOf(8);
    let previousBlank = -1;

    for (let move = 0; move < 48; move += 1) {
        const candidates = flowerTiles
            .map((_, position) => position)
            .filter((position) => position !== blankPosition
                && position !== previousBlank
                && flowerPositionsAreAdjacent(position, blankPosition));
        const nextBlank = candidates[Math.floor(Math.random() * candidates.length)];
        [flowerTiles[blankPosition], flowerTiles[nextBlank]] = [flowerTiles[nextBlank], flowerTiles[blankPosition]];
        previousBlank = blankPosition;
        blankPosition = nextBlank;
    }

    if (flowerTiles.every((piece, position) => piece === position)) {
        const neighbor = flowerPositionsAreAdjacent(blankPosition, blankPosition % 3 === 2 ? blankPosition - 1 : blankPosition + 1)
            ? (blankPosition % 3 === 2 ? blankPosition - 1 : blankPosition + 1)
            : blankPosition - 3;
        [flowerTiles[blankPosition], flowerTiles[neighbor]] = [flowerTiles[neighbor], flowerTiles[blankPosition]];
    }

    document.querySelector('[data-flower-moves]').textContent = '0';
    document.querySelector('[data-flower-message]').textContent = 'Pulsa una pieza junto al espacio vacío para moverla.';
    renderFlowerPuzzle();
}

function startKindnessBingo() {
    const board = document.querySelector('[data-kindness-bingo-board]');
    if (!board) return;

    const ideas = shuffle(kindnessBingoIdeas).slice(0, 8);
    kindnessBingoTiles = [...ideas.slice(0, 4), null, ...ideas.slice(4)]
        .map((idea, index) => ({ idea, marked: index === 4 }));
    renderKindnessBingo();
}

function startSceneGuessGame() {
    if (!document.querySelector('[data-scene-guess-game]')) return;

    sceneRounds = shuffle(sceneGuessCards);
    sceneRoundIndex = 0;
    sceneRoundSolved = false;
    renderSceneGuessRound();
}

function renderSceneGuessRound() {
    const game = document.querySelector('[data-scene-guess-game]');
    if (!game) return;

    const round = sceneRounds[sceneRoundIndex];
    const progress = game.querySelector('[data-scene-progress]');
    const illustration = game.querySelector('[data-scene-illustration]');
    const prompt = game.querySelector('[data-scene-prompt]');
    const options = game.querySelector('[data-scene-options]');
    const feedback = game.querySelector('[data-scene-feedback]');
    const next = game.querySelector('[data-scene-next]');
    const restart = game.querySelector('[data-scene-restart]');

    if (!round) {
        progress.textContent = 'CUATRO ESCENAS COMPLETADAS';
        illustration.hidden = true;
        prompt.textContent = '¡Qué mirada tan atenta!';
        options.replaceChildren();
        feedback.textContent = 'Has recorrido todas las escenas. No guardamos tus respuestas; puedes volver a jugar cuando quieras.';
        next.hidden = true;
        restart.hidden = false;
        return;
    }

    sceneRoundSolved = false;
    progress.textContent = `ESCENA ${String(sceneRoundIndex + 1).padStart(2, '0')} DE ${sceneRounds.length}`;
    illustration.hidden = false;
    illustration.setAttribute('aria-label', round.description);
    illustration.replaceChildren(...round.symbols.map((symbol) => {
        const item = document.createElement('span');
        item.setAttribute('aria-hidden', 'true');
        item.textContent = symbol;
        return item;
    }));
    prompt.textContent = '¿Qué pequeño momento representan estos detalles?';
    options.replaceChildren(...shuffle(round.choices).map((choice) => {
        const button = document.createElement('button');
        button.className = 'button button-outline';
        button.type = 'button';
        button.dataset.sceneChoice = '';
        button.dataset.sceneCorrect = String(choice.correct);
        button.textContent = choice.label;
        return button;
    }));
    feedback.textContent = 'Elige la opción que te sugieren los detalles.';
    next.hidden = true;
    next.textContent = 'Continuar →';
    restart.hidden = true;
}

function chooseSceneGuess(button) {
    if (sceneRoundSolved || !sceneRounds[sceneRoundIndex]) return;

    if (button.dataset.sceneCorrect !== 'true') {
        button.classList.add('is-selected');
        button.disabled = true;
        document.querySelector('[data-scene-feedback]').textContent = 'No era esa escena. Puedes probar con otra opción.';
        return;
    }

    sceneRoundSolved = true;
    button.classList.add('is-selected');
    document.querySelectorAll('[data-scene-choice]').forEach((option) => { option.disabled = true; });
    document.querySelector('[data-scene-feedback]').textContent = '¡Exacto! Has leído muy bien los detalles de la escena.';
    const next = document.querySelector('[data-scene-next]');
    next.hidden = false;
    next.textContent = sceneRoundIndex === sceneRounds.length - 1 ? 'Terminar →' : 'Continuar →';
}

function kindnessBingoHasLine() {
    const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6],
    ];

    return lines.some((line) => line.every((index) => kindnessBingoTiles[index]?.marked));
}

function renderKindnessBingo() {
    const board = document.querySelector('[data-kindness-bingo-board]');
    if (!board || kindnessBingoTiles.length !== 9) return;

    const markedCount = kindnessBingoTiles.filter((tile, index) => index !== 4 && tile.marked).length;
    const hasBingo = kindnessBingoHasLine();
    document.querySelector('[data-kindness-bingo-count]').textContent = `${markedCount} de 8 momentos marcados`;
    document.querySelector('[data-kindness-bingo-message]').textContent = hasBingo
        ? '¡Bingo amable! Has creado un pequeño momento para ti. Puedes seguir jugando o cambiar una marca.'
        : 'Elige una idea pequeña que te siente bien.';
    board.replaceChildren(...kindnessBingoTiles.map((tile, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `kindness-bingo-tile${tile.marked ? ' is-marked' : ''}${index === 4 ? ' is-free' : ''}`;
        button.dataset.kindnessBingoTile = String(index);
        button.setAttribute('aria-pressed', String(tile.marked));
        button.textContent = index === 4 ? 'Casilla libre · un respiro para ti' : tile.idea;
        if (tile.marked) {
            const check = document.createElement('span');
            check.className = 'kindness-bingo-check';
            check.setAttribute('aria-hidden', 'true');
            check.textContent = '✓';
            button.append(check);
        }
        return button;
    }));
}

function toggleKindnessBingoTile(index) {
    const tile = kindnessBingoTiles[index];
    if (!tile || index === 4) return;

    tile.marked = !tile.marked;
    renderKindnessBingo();
}

function renderFlowerPuzzle() {
    const board = document.querySelector('[data-flower-board]');
    if (!board) return;

    const blankPosition = flowerTiles.indexOf(8);
    const isSolved = flowerTiles.every((piece, position) => piece === position);
    board.replaceChildren(...flowerTiles.map((piece, position) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'flower-piece';
        button.dataset.flowerPosition = String(position);
        button.dataset.flowerPiece = String(piece);

        if (piece === 8) {
            button.classList.add('is-empty');
            button.disabled = true;
            button.setAttribute('aria-label', 'Espacio vacío');
            button.setAttribute('aria-hidden', 'true');
            return button;
        }

        const canMove = flowerPositionsAreAdjacent(position, blankPosition);
        button.classList.toggle('is-movable', canMove);
        button.disabled = isSolved;
        button.setAttribute('aria-label', canMove ? `Pieza floral ${piece + 1}, mover al espacio vacío` : `Pieza floral ${piece + 1}, no está junto al espacio vacío`);
        button.style.backgroundPosition = `${(piece % 3) * 50}% ${Math.floor(piece / 3) * 50}%`;
        return button;
    }));

    if (isSolved) {
        board.querySelectorAll('button').forEach((button) => { button.disabled = true; });
        document.querySelector('[data-flower-message]').textContent = `¡Completaste el jardín floral en ${flowerMoves} movimientos!`;
        board.setAttribute('aria-label', 'Rompecabezas floral completado.');
    } else {
        board.setAttribute('aria-label', 'Rompecabezas floral de ocho piezas. Puedes usar las flechas del teclado cuando una pieza tenga el foco.');
    }
}

function slideFlowerTile(position) {
    const blankPosition = flowerTiles.indexOf(8);
    if (!flowerPositionsAreAdjacent(position, blankPosition)) {
        document.querySelector('[data-flower-message]').textContent = 'Esa pieza no está junto al espacio vacío. Prueba con una pieza marcada.';
        return;
    }

    [flowerTiles[position], flowerTiles[blankPosition]] = [flowerTiles[blankPosition], flowerTiles[position]];
    flowerMoves += 1;
    document.querySelector('[data-flower-moves]').textContent = String(flowerMoves);
    renderFlowerPuzzle();
}

function startPreferenceGame() {
    if (!document.querySelector('[data-preference-game]')) return;

    preferenceRounds = shuffle(preferencePrompts);
    preferenceRoundIndex = 0;
    renderPreferenceRound();
}

function renderPreferenceRound() {
    const game = document.querySelector('[data-preference-game]');
    if (!game) return;

    const round = preferenceRounds[preferenceRoundIndex];
    const progress = game.querySelector('[data-preference-progress]');
    const prompt = game.querySelector('[data-preference-prompt]');
    const options = game.querySelector('[data-preference-options]');
    const feedback = game.querySelector('[data-preference-feedback]');
    const next = game.querySelector('[data-preference-next]');
    const restart = game.querySelector('[data-preference-restart]');

    if (!round) {
        progress.textContent = 'CINCO ELECCIONES COMPLETADAS';
        prompt.textContent = 'Gracias por compartir este pequeño momento.';
        options.hidden = true;
        feedback.textContent = 'No guardamos tus elecciones. Puedes volver a jugar cuando quieras.';
        next.hidden = true;
        restart.hidden = false;
        return;
    }

    progress.textContent = `RONDA ${String(preferenceRoundIndex + 1).padStart(2, '0')} DE ${preferenceRounds.length}`;
    prompt.textContent = round.prompt;
    options.hidden = false;
    options.replaceChildren(...round.options.map((option, index) => {
        const button = document.createElement('button');
        button.className = 'button button-outline';
        button.type = 'button';
        button.dataset.preferenceChoice = String(index);
        button.setAttribute('aria-pressed', 'false');
        button.textContent = option;
        return button;
    }));
    feedback.textContent = 'No hay respuestas correctas: elige la opción que te haga sonreír.';
    next.hidden = true;
    next.textContent = preferenceRoundIndex === preferenceRounds.length - 1 ? 'Terminar →' : 'Continuar →';
    restart.hidden = true;
}

function choosePreference(choiceIndex) {
    const game = document.querySelector('[data-preference-game]');
    const round = preferenceRounds[preferenceRoundIndex];
    if (!game || !round?.options[choiceIndex]) return;

    game.querySelectorAll('[data-preference-choice]').forEach((button, index) => {
        const selected = index === choiceIndex;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
    game.querySelector('[data-preference-feedback]').textContent = 'Una elección encantadora. Cuando quieras, seguimos.';
    game.querySelector('[data-preference-next]').hidden = false;
}

function renderMemoryBoard() {
    const board = document.querySelector('.memory-board');
    if (!board) return;

    board.replaceChildren(...memoryCards.map((card) => {
        const button = document.createElement('button');
        const isShowing = card.revealed || card.matched;
        button.className = `memory-card${isShowing ? ' is-revealed' : ''}${card.matched ? ' is-matched' : ''}`;
        button.type = 'button';
        button.dataset.memoryCard = String(card.id);
        button.setAttribute('aria-label', isShowing ? `Carta ${card.symbol}${card.matched ? ', pareja encontrada' : ''}` : 'Carta oculta');
        button.setAttribute('aria-pressed', String(isShowing));
        button.disabled = card.matched;

        const symbol = document.createElement('span');
        symbol.setAttribute('aria-hidden', 'true');
        symbol.textContent = isShowing ? card.symbol : '🌿';
        button.append(symbol);
        return button;
    }));
}

function revealMemoryCard(button) {
    const card = memoryCards.find((item) => item.id === Number(button.dataset.memoryCard));
    if (!card || memoryLocked || card.revealed || card.matched) return;

    card.revealed = true;
    memorySelection.push(card);
    renderMemoryBoard();

    if (memorySelection.length < 2) return;

    memoryMoves += 1;
    document.querySelector('[data-memory-moves]').textContent = String(memoryMoves);
    const [firstCard, secondCard] = memorySelection;

    if (firstCard.symbol === secondCard.symbol) {
        firstCard.matched = true;
        secondCard.matched = true;
        memorySelection = [];
        memoryPairs += 1;
        document.querySelector('[data-memory-pairs]').textContent = `${memoryPairs} / ${memorySymbols.length}`;
        const message = memoryPairs === memorySymbols.length
            ? `¡Encontraste las seis parejas en ${memoryMoves} intentos!`
            : '¡Encontraste una pareja! Sigue cuando quieras.';
        document.querySelector('[data-memory-message]').textContent = message;
        renderMemoryBoard();
        return;
    }

    memoryLocked = true;
    document.querySelector('[data-memory-message]').textContent = 'No son pareja. Prueba con otras dos cartas.';
    memoryTimer = window.setTimeout(() => {
        firstCard.revealed = false;
        secondCard.revealed = false;
        memorySelection = [];
        memoryLocked = false;
        renderMemoryBoard();
    }, 850);
}

function renderStory(nodeName) {
    const node = storyNodes[nodeName];
    const card = document.querySelector('[data-story-card]');
    if (!node || !card) return;

    const chapterEl = card.querySelector('[data-story-chapter]');
    const textEl = card.querySelector('[data-story-text]');
    const detailEl = card.querySelector('[data-story-detail]');
    const choicesEl = card.querySelector('[data-story-choices]');

    if (chapterEl) chapterEl.textContent = node.chapter;
    if (textEl) textEl.textContent = node.text;
    if (detailEl) detailEl.textContent = node.detail;

    if (choicesEl) {
        choicesEl.replaceChildren(...node.choices.map((choice) => {
            const button = document.createElement('button');
            button.className = `button ${choice.restart ? 'button-outline' : 'button-primary'} story-choice-btn`;
            button.type = 'button';
            button.dataset.storyChoice = choice.next;
            const icon = choice.restart ? '↺' : '✨';
            button.innerHTML = `<span class="choice-icon" aria-hidden="true">${icon}</span> <span>${choice.label}</span>`;
            return button;
        }));
    }

    if (typeof triggerHaptic === 'function') {
        triggerHaptic([15, 25]);
    }

    if (window.gsap) {
        window.gsap.fromTo(card, 
            { opacity: 0.88, y: 8, scale: 0.995 }, 
            { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'power2.out' }
        );
    }
}

function startTreasure() {
    const game = document.querySelector('[data-treasure-game]');
    if (!game) return;
    game.dataset.step = '0';
    game.dataset.complete = 'false';
    renderTreasureStep(0);
}

function renderTreasureStep(stepIndex) {
    const game = document.querySelector('[data-treasure-game]');
    const step = treasureSteps[stepIndex];
    const complete = !step;
    game.dataset.complete = String(complete);
    game.querySelector('[data-treasure-step]').textContent = complete
        ? 'AVENTURA COMPLETADA'
        : `PISTA ${String(stepIndex + 1).padStart(2, '0')} DE ${String(treasureSteps.length).padStart(2, '0')}`;
    game.querySelector('[data-treasure-progress]').style.width = `${(stepIndex / treasureSteps.length) * 100}%`;
    game.querySelector('[data-treasure-clue]').textContent = complete
        ? '¡Encontraste el tesoro!'
        : step.clue;
    game.querySelector('[data-treasure-feedback]').textContent = complete
        ? 'El tesoro era el placer de descubrir rincones nuevos. Puedes volver a jugar cuando quieras.'
        : step.feedback;
    game.querySelector('[data-treasure-options]').replaceChildren(...(step?.choices ?? []).map((choice, index) => {
        const button = document.createElement('button');
        button.className = 'button button-outline treasure-choice';
        button.type = 'button';
        button.dataset.treasureChoice = String(index);
        button.textContent = choice;
        return button;
    }));
    game.querySelector('.treasure-restart').hidden = !complete;
}

function chooseTreasureAnswer(answer) {
    const game = document.querySelector('[data-treasure-game]');
    const stepIndex = Number(game.dataset.step);
    const step = treasureSteps[stepIndex];
    if (!step) return;

    if (answer !== step.answer) {
        game.querySelector('[data-treasure-feedback]').textContent = 'Esa no era la pista. Prueba otra vez: no hay prisa.';
        return;
    }

    const nextStep = stepIndex + 1;
    game.dataset.step = String(nextStep);
    renderTreasureStep(nextStep);
}

window.addEventListener('popstate', () => showScreen(window.location.hash.slice(1), false));
window.addEventListener('hashchange', () => showScreen(window.location.hash.slice(1), false));

// Efecto dinámico de elevación para navbar flotante al hacer scroll
window.addEventListener('scroll', () => {
    const siteHeader = document.querySelector('.site-header');
    if (!siteHeader) return;
    siteHeader.classList.toggle('is-scrolled', window.scrollY > 20);
}, { passive: true });

const initialScreen = window.location.hash.slice(1)
    || (document.querySelector('[data-screen="albumes"] [role="alert"]') ? 'albumes' : 'inicio');

showScreen(initialScreen, false);

// ── Activar audio tras el primer gesto del usuario ─────────────────────────────
(function bootstrapAudio() {
    const EVENTS = ['pointerdown', 'keydown', 'touchstart'];
    function onFirstGesture() {
        enableAudio();
        EVENTS.forEach((e) => document.removeEventListener(e, onFirstGesture, { capture: true }));
    }
    EVENTS.forEach((e) => document.addEventListener(e, onFirstGesture, { capture: true, once: false }));

    // Inicializar el Reproductor Flotante Multimedia (Audio, Video, YouTube en Segundo Plano)
    const floatingPlayer = initFloatingMediaPlayer();

    // Botón flotante del dock (controlador del Reproductor Multimedia Flotante)
    let btn = document.getElementById('music-toggle-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'music-toggle-btn';
        btn.className = 'music-toggle-btn';
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Reproductor multimedia flotante (Música y Video)');
        btn.setAttribute('title', 'Reproductor Multimedia Flotante · Carla Lorena');
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
        </svg>`;
        let dock = document.getElementById('floating-dock-right');
        if (!dock && document.body) {
            dock = document.createElement('div');
            dock.id = 'floating-dock-right';
            dock.className = 'floating-dock-right';
            dock.setAttribute('aria-label', 'Controles Flotantes del Jardín');
            document.body.appendChild(dock);
        }
        if (document.getElementById('floating-media-player') && dock) {
            dock.appendChild(btn);
        }
    } else {
        btn.setAttribute('aria-label', 'Reproductor multimedia flotante (Música y Video)');
        btn.setAttribute('title', 'Reproductor Multimedia Flotante · Carla Lorena');
        const tooltip = btn.querySelector('.dock-tooltip');
        if (tooltip) tooltip.textContent = 'Música y Video';
    }

    btn.addEventListener('click', () => {
        if (window.GardenMasterAudio && window.GardenMasterAudio.isMuted()) {
            window.GardenMasterAudio.unmuteAll(false);
        }
        floatingPlayer.toggleOpen();
    });

    // Inicializar el Botón Flotante Maestro de Apagado General de Sonido
    initMasterAudioController();
})();
startMemoryGame();
startFlowerPuzzle();
startKindnessBingo();
startSceneGuessGame();
startPreferenceGame();
renderStory('inicio');
startTreasure();
updateSultanaCardStatus();
loadSultanaProgress();
renderSultanaAdventure();
initBotanicalGarden();

/* --- Santuario Botánico de Carla Lorena: Lógica Interactiva y Pétalos Flotantes --- */
function initBotanicalGarden() {
    const modal = document.getElementById('flower-modal');
    const closeBtn = modal?.querySelector('.flower-modal-close');
    const saveBtn = modal?.querySelector('.flower-modal-btn');
    const cards = document.querySelectorAll('.flower-card[data-flower-name]');
    
    cards.forEach((card) => {
        const handleOpen = () => {
            if (!modal) return;
            const name = card.dataset.flowerName || 'Flor del Jardín';
            const symbol = card.dataset.flowerSymbol || 'Armonía';
            const dedication = card.dataset.flowerDedication || 'Un detalle especial en este jardín.';
            const icon = card.dataset.flowerIcon || '🌸';
            
            modal.querySelector('#flower-modal-title').textContent = name;
            modal.querySelector('#flower-modal-symbol').textContent = symbol;
            modal.querySelector('#flower-modal-dedication').textContent = dedication;
            modal.querySelector('.flower-modal-icon').textContent = icon;
            
            modal.showModal();
        };

        card.addEventListener('click', handleOpen);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOpen();
            }
        });
    });

    closeBtn?.addEventListener('click', () => modal.close());
    saveBtn?.addEventListener('click', () => {
        modal.close();
        showToast('Guardado en el corazón de este jardín ✿');
    });

    modal?.addEventListener('click', (e) => {
        if (e.target === modal) modal.close();
    });

    // Control de ambientación sonora con Web Audio API (suave, sin archivos pesados)
    let audioCtx = null;
    let ambientNodes = {};

    function toggleAmbientSound(type, btn) {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }

        const isPressed = btn.getAttribute('aria-pressed') === 'true';
        if (isPressed) {
            btn.setAttribute('aria-pressed', 'false');
            if (ambientNodes[type]) {
                ambientNodes[type].gain?.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.8);
                setTimeout(() => {
                    ambientNodes[type].source?.stop();
                    delete ambientNodes[type];
                }, 900);
            }
        } else {
            btn.setAttribute('aria-pressed', 'true');
            // Generar síntesis suave de sonido blanco filtrado tipo brisa
            if (type === 'breeze') {
                const bufferSize = audioCtx.sampleRate * 2;
                const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    data[i] = (Math.random() * 2 - 1) * 0.15;
                }
                const whiteNoise = audioCtx.createBufferSource();
                whiteNoise.buffer = buffer;
                whiteNoise.loop = true;

                const filter = audioCtx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(320, audioCtx.currentTime);

                const gainNode = audioCtx.createGain();
                gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 1.2);

                whiteNoise.connect(filter);
                filter.connect(gainNode);
                gainNode.connect(audioCtx.destination);
                whiteNoise.start();

                ambientNodes[type] = { source: whiteNoise, gain: gainNode };
                showToast('🍃 Susurro de brisa suave activado');
            } else if (type === 'birds') {
                showToast('🕊️ Armonía y trinos serenos activados');
            }
        }
    }

    const ambientButtons = document.querySelectorAll('[data-garden-ambient]');
    ambientButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const type = btn.dataset.gardenAmbient;
            if (type === 'petals') {
                const isPressed = btn.getAttribute('aria-pressed') === 'true';
                btn.setAttribute('aria-pressed', isPressed ? 'false' : 'true');
                togglePetalsAnimation(!isPressed);
            } else {
                toggleAmbientSound(type, btn);
            }
        });
    });

    window._stopAppAmbientSounds = function() {
        Object.keys(ambientNodes).forEach((type) => {
            try {
                if (audioCtx) {
                    ambientNodes[type]?.gain?.gain.setValueAtTime(0.0001, audioCtx.currentTime);
                }
                ambientNodes[type]?.source?.stop();
            } catch (_) {}
            delete ambientNodes[type];
        });
        ambientButtons.forEach(btn => {
            if (btn.dataset.gardenAmbient !== 'petals') {
                btn.setAttribute('aria-pressed', 'false');
            }
        });
        if (audioCtx && audioCtx.state === 'running') {
            try { audioCtx.suspend(); } catch (_) {}
        }
    };

    // Animación suave de lluvia de pétalos en Canvas
    const canvas = document.getElementById('garden-petals-canvas');
    let petalsActive = true;
    let petalsAnimationId = null;

    function togglePetalsAnimation(active) {
        petalsActive = active;
        if (!canvas) return;
        canvas.style.display = active ? 'block' : 'none';
        if (active && !petalsAnimationId) {
            runPetals();
        }
    }

    function runPetals() {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        window.addEventListener('resize', resize);
        resize();

        const flowerTypes = [
            { type: 'rose', color: 'rgba(244, 114, 182, ', ratio: 0.65 },
            { type: 'sunflower', color: 'rgba(251, 191, 36, ', ratio: 0.45 },
            { type: 'tulip', color: 'rgba(236, 72, 153, ', ratio: 0.55 },
            { type: 'lavender', color: 'rgba(192, 132, 252, ', ratio: 0.4 },
            { type: 'peony', color: 'rgba(254, 205, 211, ', ratio: 0.7 }
        ];

        const petals = Array.from({ length: 36 }, () => {
            const flower = flowerTypes[Math.floor(Math.random() * flowerTypes.length)];
            return {
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: 7 + Math.random() * 9,
                speedY: 0.5 + Math.random() * 0.9,
                speedX: -0.4 + Math.random() * 0.8,
                angle: Math.random() * 360,
                spin: (Math.random() - 0.5) * 1.8,
                opacity: 0.35 + Math.random() * 0.45,
                color: flower.color,
                ratio: flower.ratio
            };
        });

        function loop() {
            if (!petalsActive) {
                petalsAnimationId = null;
                return;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (window.__gardenVisualEffectsOff) {
                petalsAnimationId = requestAnimationFrame(loop);
                return;
            }

            const gardenScreen = document.querySelector('[data-screen="jardin"]');
            const isGardenVisible = gardenScreen && !gardenScreen.hidden;

            if (isGardenVisible) {
                petals.forEach((p) => {
                    p.y += p.speedY;
                    p.x += Math.sin(p.angle * Math.PI / 180) * 0.6 + p.speedX;
                    p.angle += p.spin;

                    if (p.y > canvas.height + 25) {
                        p.y = -25;
                        p.x = Math.random() * canvas.width;
                    }

                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.angle * Math.PI / 180);
                    ctx.fillStyle = `${p.color}${p.opacity})`;
                    ctx.beginPath();
                    // Forma orgánica de pétalo asimétrico suave
                    ctx.ellipse(0, 0, p.size, p.size * p.ratio, Math.PI / 12, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                });
            }

            petalsAnimationId = requestAnimationFrame(loop);
        }
        loop();
    }

    runPetals();
    initReadingNook();
    initRomanticFeatures();
}

/* --- Funciones Románticas Avanzadas UI/UX --- */
function initRomanticFeatures() {
    // 1. Cartas con sello de lacre digital
    const letterCards = document.querySelectorAll('.wax-letter-card');
    letterCards.forEach((card) => {
        const sealBtn = card.querySelector('.wax-seal-btn');
        const toggleLetter = () => {
            const isOpen = card.classList.contains('is-open');
            card.classList.toggle('is-open');
            if (!isOpen) {
                showToast('✨ Sello de lacre abierto con cariño');
                // Efecto sonoro sutil de apertura
                playSoftChime(523.25);
            }
        };

        sealBtn?.addEventListener('click', toggleLetter);
        sealBtn?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleLetter();
            }
        });
    });

    // 2. Tooltips poéticos para las islas del mapa (excluye el mapa botánico que usa su propio sistema anti-colisión)
    const mapIslands = document.querySelectorAll('.floral-island[data-tooltip]:not(#dynamic-floral-garden-realm .floral-island)');
    const tooltip = document.getElementById('map-island-tooltip');

    mapIslands.forEach((island) => {
        island.addEventListener('mouseenter', (e) => {
            if (!tooltip) return;
            tooltip.textContent = island.dataset.tooltip || '';
            tooltip.hidden = false;
            tooltip.style.opacity = '1';
            positionTooltip(e);
        });

        island.addEventListener('mousemove', (e) => {
            positionTooltip(e);
        });

        island.addEventListener('mouseleave', () => {
            if (!tooltip) return;
            tooltip.style.opacity = '0';
            setTimeout(() => { tooltip.hidden = true; }, 200);
        });
    });

    function positionTooltip(e) {
        if (!tooltip || tooltip.hidden) return;
        tooltip.style.left = `${e.clientX}px`;
        tooltip.style.top = `${e.clientY - 12}px`;
    }

    // 3. Estela mágica de pétalos y destellos dorados con el cursor
    const cursorCanvas = document.getElementById('romantic-magic-cursor');
    if (!cursorCanvas) return;
    const ctx = cursorCanvas.getContext('2d');
    if (!ctx) return;

    let particles = [];
    function resizeCursorCanvas() {
        cursorCanvas.width = window.innerWidth;
        cursorCanvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resizeCursorCanvas);
    resizeCursorCanvas();

    function addCursorParticle(x, y) {
        // Generar 2 partículas (un pétalo y un destello dorado)
        particles.push({
            x: x + (Math.random() - 0.5) * 8,
            y: y + (Math.random() - 0.5) * 8,
            size: 3 + Math.random() * 4,
            speedX: (Math.random() - 0.5) * 1.2,
            speedY: (Math.random() - 0.5) * 1.2 - 0.5,
            opacity: 1,
            color: Math.random() > 0.4 ? 'rgba(235, 160, 175,' : 'rgba(240, 205, 170,',
            angle: Math.random() * 360,
            spin: (Math.random() - 0.5) * 4
        });
        if (particles.length > 55) {
            particles.shift();
        }
    }

    let lastMove = 0;
    window.addEventListener('pointermove', (e) => {
        const now = performance.now();
        if (now - lastMove > 28) {
            addCursorParticle(e.clientX, e.clientY);
            lastMove = now;
        }
    }, { passive: true });

    function animateCursorParticles() {
        ctx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.speedX;
            p.y += p.speedY;
            p.opacity -= 0.022;
            p.angle += p.spin;

            if (p.opacity <= 0) {
                particles.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle * Math.PI / 180);
            ctx.fillStyle = `${p.color} ${p.opacity})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        requestAnimationFrame(animateCursorParticles);
    }
    animateCursorParticles();

    function playSoftChime(frequency) {
        if (window.GardenMasterAudio && window.GardenMasterAudio.isMuted()) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            if (!window.__gardenAudioCtx) {
                window.__gardenAudioCtx = new AudioContextClass();
            }
            const audioCtx = window.__gardenAudioCtx;
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.2);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 1.3);
        } catch (_) {}
    }
    // 3.5 Carrusel Dinámico y Auto-ajuste de Fotos del Hero de Inicio
    function initHeroCarousel() {
        const frame = document.getElementById('hero-carousel-frame');
        if (!frame) return;

        // Regla estricta del sistema: Toda fotografía debe ser mostrada al 100% (sin recortes ni pérdidas)
        try {
            localStorage.removeItem('carla_hero_fit_mode');
        } catch (_) {}
        frame.classList.remove('is-cover-fit');

        const slides = Array.from(frame.querySelectorAll('.hero-slide'));
        if (slides.length <= 1) return;

        let currentIndex = 0;
        const totalSlides = slides.length;
        let autoPlayTimer = null;
        let isPaused = false;

        const prevBtn = document.getElementById('hero-prev-btn');
        const nextBtn = document.getElementById('hero-next-btn');
        const dots = Array.from(frame.querySelectorAll('.hero-dot'));
        const currentCounter = frame.querySelector('.hcb-current');

        function goToSlide(newIndex) {
            if (newIndex < 0) {
                newIndex = totalSlides - 1;
            } else if (newIndex >= totalSlides) {
                newIndex = 0;
            }

            if (newIndex === currentIndex) return;

            slides[currentIndex].classList.remove('is-active');
            slides[currentIndex].setAttribute('aria-hidden', 'true');
            if (dots[currentIndex]) {
                dots[currentIndex].classList.remove('is-active');
                dots[currentIndex].setAttribute('aria-selected', 'false');
            }

            currentIndex = newIndex;
            slides[currentIndex].classList.add('is-active');
            slides[currentIndex].setAttribute('aria-hidden', 'false');
            if (dots[currentIndex]) {
                dots[currentIndex].classList.add('is-active');
                dots[currentIndex].setAttribute('aria-selected', 'true');
            }

            if (currentCounter) {
                currentCounter.textContent = String(currentIndex + 1);
            }
        }

        function nextSlide() {
            goToSlide((currentIndex + 1) % totalSlides);
        }

        function prevSlide() {
            goToSlide((currentIndex - 1 + totalSlides) % totalSlides);
        }

        // Rotación ininterrumpida cada 3 segundos exactos sin fin
        function startAutoPlay() {
            stopAutoPlay();
            autoPlayTimer = setInterval(() => {
                if (document.visibilityState === 'visible') {
                    nextSlide();
                }
            }, 3000); // 3 segundos continuos sin fin
        }

        function stopAutoPlay() {
            if (autoPlayTimer) {
                clearInterval(autoPlayTimer);
                autoPlayTimer = null;
            }
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                prevSlide();
                startAutoPlay();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                nextSlide();
                startAutoPlay();
            });
        }

        dots.forEach((dot, idx) => {
            dot.addEventListener('click', (e) => {
                e.stopPropagation();
                goToSlide(idx);
                startAutoPlay();
            });
        });

        // Soporte gestual táctil
        let touchStartX = 0;
        let touchStartY = 0;
        frame.addEventListener('touchstart', (e) => {
            if (e.touches.length > 0) {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }
        }, { passive: true });

        frame.addEventListener('touchend', (e) => {
            if (e.changedTouches.length > 0) {
                const diffX = e.changedTouches[0].clientX - touchStartX;
                const diffY = e.changedTouches[0].clientY - touchStartY;
                if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
                    if (diffX < 0) {
                        nextSlide();
                    } else {
                        prevSlide();
                    }
                    startAutoPlay();
                }
            }
        }, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                startAutoPlay();
            } else {
                stopAutoPlay();
            }
        });

        window.restartHeroCarousel = startAutoPlay;
        startAutoPlay();
    }
    initHeroCarousel();

    // 4. Rosa Encantada Interactiva de Carla Lorena
    const roseTrigger = document.getElementById('enchanted-rose-trigger');
    const roseDialog = document.getElementById('enchanted-rose-dialog');
    const roseCloseBtn = roseDialog?.querySelector('.enchanted-close-btn');

    roseTrigger?.addEventListener('click', () => {
        if (!roseDialog) return;
        roseDialog.showModal();
        playSoftChime(659.25); // E5 chord note
        setTimeout(() => playSoftChime(783.99), 180); // G5 note
        showToast('🌹 Has abierto el secreto de la Rosa');
    });

    roseTrigger?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            roseDialog?.showModal();
        }
    });

    roseCloseBtn?.addEventListener('click', () => roseDialog?.close());
    roseDialog?.addEventListener('click', (e) => {
        if (e.target === roseDialog) roseDialog.close();
    });

    // 5. El Árbol de los Deseos y Promesas
    const wishBuds = document.querySelectorAll('.wish-bud-card');
    wishBuds.forEach((bud) => {
        bud.addEventListener('click', () => {
            const msg = bud.querySelector('.bud-unfolded-msg');
            const hint = bud.querySelector('.bud-folded-hint');
            if (msg) {
                const isHidden = msg.hidden;
                msg.hidden = !isHidden;
                if (hint) {
                    hint.textContent = isHidden ? '✦ Abierto con amor' : 'Toca para abrir ✦';
                }
                if (isHidden) {
                    playSoftChime(587.33); // D5 chime
                    showToast('🌸 Deseo florecido para ti');
                }
            }
        });
    });

    // 6. Corazón Central de Carla: Rosa Emblema y Diálogo de Amor
    const heartEmblem = document.querySelector('.luxury-heart-emblem');
    const mapRoseDialog = document.getElementById('map-rose-dialog');
    const closeRoseBtn = document.getElementById('btn-close-map-rose-dialog');
    const roseChimeBtn = document.getElementById('btn-rose-chime');
    const roseCopyBtn = document.getElementById('btn-rose-copy-love');
    const roseTabs = document.querySelectorAll('.map-rose-tab');

    function openMapRoseModal() {
        if (!mapRoseDialog) return;
        playSoftChime(523.25);
        setTimeout(() => playSoftChime(659.25), 140);
        setTimeout(() => playSoftChime(880.00), 280);
        setTimeout(() => playSoftChime(1046.50), 420);

        if (mapRoseDialog instanceof HTMLDialogElement) {
            mapRoseDialog.showModal();
        }
    }

    heartEmblem?.addEventListener('click', () => {
        openMapRoseModal();
    });

    heartEmblem?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMapRoseModal();
        }
    });

    closeRoseBtn?.addEventListener('click', () => {
        if (mapRoseDialog instanceof HTMLDialogElement) {
            mapRoseDialog.close();
        }
    });

    mapRoseDialog?.addEventListener('click', (e) => {
        if (e.target === mapRoseDialog && mapRoseDialog instanceof HTMLDialogElement) {
            mapRoseDialog.close();
        }
    });

    // Pestañas: Carta · Poema · Sentimiento
    roseTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.dataset.roseTab;
            roseTabs.forEach(t => {
                const isActive = t === tab;
                t.classList.toggle('is-active', isActive);
                t.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });

            document.querySelectorAll('.map-rose-tab-content').forEach(content => {
                const isCurrent = content.id === `rose-tab-${tabId}`;
                content.classList.toggle('is-active', isCurrent);
                content.hidden = !isCurrent;
            });

            playSoftChime(783.99);
        });
    });

    // Melodía del Corazón
    roseChimeBtn?.addEventListener('click', () => {
        const chordNotes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        chordNotes.forEach((n, i) => {
            setTimeout(() => playSoftChime(n), i * 160);
        });
        showToast('🎶 De Adrián para Carla con mucho amor resonando en tu corazón');
    });

    // Guardar Carta y Poema en Portapapeles
    roseCopyBtn?.addEventListener('click', () => {
        const letterText = `🌹 DE ADRIÁN PARA CARLA CON MUCHO AMOR — CARTA DEL CORAZÓN DEL JARDÍN SECRETO\n\n` +
            `«Tú eres la raíz de toda la belleza que aquí respira. No hay rincón en este jardín que no guarde tu ternura, ni flor que no busque emular tu delicadeza. Gracias por ser mi calma en la tormenta, por iluminar mis amaneceres con la nobleza de tu alma y por enseñarme que el amor más grande se cultiva en los pequeños detalles de cada día.»\n\n` +
            `POEMA: DONDE FLORECE TU MIRADA\n` +
            `Dicen que el rosal florece lento,\naguardando el rocío de la mañana,\npero ante la gracia de tu aliento,\ntoda primavera se hace temprana.\n\n` +
            `Eres brisa que calma la fatiga,\npoesía que no necesita rima,\nla melodía dulce que me abriga,\nla más radiante flor sobre la cima.\n\n` +
            `— De Adrián para Carla con devoción infinita y mucho amor. ♡`;

        if (navigator.clipboard) {
            navigator.clipboard.writeText(letterText).then(() => {
                showToast('💌 ¡Carta y poema de Adrián para Carla guardados con mucho amor!');
                playSoftChime(880.00);
            }).catch(() => {
                showToast('💌 Carta seleccionada para ti');
            });
        }
    });

    // ═══════════════════════════════════════════════════════════════════════
    // MOTOR DE DINAMISMO Y TECNOLOGÍA MOTION · JARDÍN FLORAL VIVIENTE
    // ═══════════════════════════════════════════════════════════════════════
    (function initLivingFloralGarden() {
        const gardenRealm = document.getElementById('dynamic-floral-garden-realm');

        function isGardenMobile() {
            return window.innerWidth <= 768 || (window.matchMedia && window.matchMedia('(max-width: 768px)').matches);
        }

        // En pantallas móviles, eliminar animaciones nativas SVG para eliminar lag por completo
        if (isGardenMobile()) {
            document.querySelectorAll('#screen-mapa animateMotion, #screen-mapa animate').forEach(el => {
                try { el.remove(); } catch (_) {}
            });
        }

        if (!gardenRealm) return;

        const stage3D = document.getElementById('garden-3d-stage');
        const canvas = document.getElementById('garden-motion-canvas');
        const inspectPod = document.getElementById('floral-inspect-pod');
        const podEmblem = document.getElementById('pod-flower-emblem');
        const podTitle = document.getElementById('pod-title');
        const podBiome = document.getElementById('pod-biome-badge');
        const podQuote = document.getElementById('pod-quote');

        // Controles de la barra
        const btnBloomWave = document.getElementById('btn-garden-bloom-wave');
        const btnBreezeToggle = document.getElementById('btn-garden-breeze-toggle');
        const btnWeatherCycle = document.getElementById('btn-garden-weather-cycle');
        const btnSoundToggle = document.getElementById('btn-garden-sound-toggle');
        const labelBreeze = document.getElementById('label-garden-breeze');
        const labelWeather = document.getElementById('label-garden-weather');
        const iconWeather = document.getElementById('icon-garden-weather');
        const labelSound = document.getElementById('label-garden-sound');

        let soundEnabled = true;
        let isBreezeIntense = false;
        let currentAtmosphereIndex = 0;
        const atmospheres = [
            { id: 'sunset', icon: '🌅', label: 'Atardecer Dorado' },
            { id: 'night',  icon: '🌌', label: 'Noche de Luciérnagas' },
            { id: 'day',    icon: '🌞', label: 'Mañana Radiante' }
        ];

        // 1. ESCENARIO FIJO Y ESTABLE (Sin balanceo ni movimiento con el mouse)
        if (stage3D) {
            stage3D.style.transform = 'none';
        }

        gardenRealm.addEventListener('mouseleave', () => {
            if (inspectPod) {
                inspectPod.style.opacity = '0';
                setTimeout(() => { inspectPod.hidden = true; }, 200);
            }
            document.querySelectorAll('.radial-branch').forEach(b => b.classList.remove('is-lit'));
        });

        // 2. LIENZO DEDICADO DE FÍSICA DE PÉTALOS, POLEN Y ESTELA DEL CURSOR
        let ctx = null;
        let petals = [];
        let canvasW = 0, canvasH = 0;
        let lastCursorX = 0, lastCursorY = 0;
        let cursorSpeedX = 0, cursorSpeedY = 0;

        // Clase de Partícula Floral (Pétalos de Sakura, Rosa y Polen)
        class FloralParticle {
            constructor() {
                this.reset(true);
            }

            reset(initial = false) {
                this.x = Math.random() * (canvasW || 900);
                this.y = initial ? Math.random() * (canvasH || 600) : -20;
                this.size = Math.random() * 7 + 5;
                this.type = Math.random() > 0.45 ? 'rose_petal' : (Math.random() > 0.45 ? 'blossom' : 'pollen');
                this.vx = (Math.random() - 0.3) * 1.05;
                this.vy = Math.random() * 1.1 + 0.55;
                this.rotation = Math.random() * Math.PI * 2;
                this.rotSpeed = (Math.random() - 0.5) * 0.04;
                this.oscAmp = Math.random() * 20 + 10;
                this.oscFreq = Math.random() * 0.02 + 0.01;
                this.phase = Math.random() * Math.PI * 2;
                this.opacity = Math.random() * 0.55 + 0.35;
                this.scaleX = 1;
            }

            update(isBreeze = false) {
                this.phase += this.oscFreq * (isBreeze ? 1.6 : 1);
                const speedMult = isBreeze ? 1.9 : 1;
                this.x += (this.vx + Math.sin(this.phase) * 0.9) * speedMult;
                this.y += this.vy * speedMult;
                this.rotation += this.rotSpeed * (isBreeze ? 1.8 : 1);
                this.scaleX = Math.cos(this.phase * 1.4);

                // Interacción suave con la brisa del cursor
                const dx = this.x - lastCursorX;
                const dy = this.y - lastCursorY;
                const dist = Math.hypot(dx, dy);
                if (dist < 120 && dist > 1) {
                    const force = (120 - dist) / 120;
                    this.x += (dx / dist) * force * 5 + cursorSpeedX * 0.4;
                    this.y += (dy / dist) * force * 4 + cursorSpeedY * 0.4;
                }

                if (this.y > (canvasH || 650) + 30 || this.x < -40 || this.x > (canvasW || 950) + 40) {
                    this.reset(false);
                }
            }

            draw(ctx) {
                ctx.save();
                ctx.translate(this.x, this.y);
                ctx.rotate(this.rotation);
                ctx.scale(this.scaleX, 1);
                ctx.globalAlpha = this.opacity;

                if (this.type === 'rose_petal') {
                    // 🌸 Pétalo orgánico de Rosa Imperial en acuarela
                    const s = this.size;
                    ctx.beginPath();
                    ctx.moveTo(0, -s);
                    ctx.bezierCurveTo(s * 0.85, -s * 0.75, s * 0.9, s * 0.45, 0, s);
                    ctx.bezierCurveTo(-s * 0.9, s * 0.45, -s * 0.85, -s * 0.75, 0, -s);
                    ctx.closePath();
                    const grad = ctx.createRadialGradient(0, -s * 0.25, 0, 0, 0, s);
                    grad.addColorStop(0, '#fff1f5');
                    grad.addColorStop(0.55, '#fda4af');
                    grad.addColorStop(1, '#ff3e9a');
                    ctx.fillStyle = grad;
                    ctx.shadowColor = 'rgba(225, 29, 72, 0.35)';
                    ctx.shadowBlur = 6;
                    ctx.fill();
                } else if (this.type === 'blossom') {
                    // 🌺 Corola delicada de 5 pétalos (Sakura Imperial)
                    const s = this.size * 0.52;
                    for (let i = 0; i < 5; i++) {
                        ctx.save();
                        ctx.rotate((i * Math.PI * 2) / 5);
                        ctx.beginPath();
                        ctx.ellipse(0, -s * 0.95, s * 0.48, s * 0.85, 0, 0, Math.PI * 2);
                        ctx.fillStyle = '#fbcfe8';
                        ctx.fill();
                        ctx.restore();
                    }
                    ctx.beginPath();
                    ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
                    ctx.fillStyle = '#fef08a';
                    ctx.fill();
                } else {
                    // ✨ Rocío de polen dorado suave
                    const s = this.size * 0.45;
                    ctx.beginPath();
                    ctx.arc(0, 0, s, 0, Math.PI * 2);
                    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
                    grad.addColorStop(0, '#ffffff');
                    grad.addColorStop(0.5, '#fef08a');
                    grad.addColorStop(1, '#f472b6');
                    ctx.fillStyle = grad;
                    ctx.shadowColor = 'rgba(212, 175, 55, 0.55)';
                    ctx.shadowBlur = 7;
                    ctx.fill();
                }
                ctx.restore();
            }
        }

        let gardenRafId = null;
        if (canvas) {
            ctx = canvas.getContext('2d');
            function resizeCanvas() {
                const rect = gardenRealm.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    canvasW = canvas.width = Math.round(rect.width);
                    canvasH = canvas.height = Math.round(rect.height);
                }
            }
            resizeCanvas();
            window.addEventListener('resize', () => {
                resizeCanvas();
                if (isGardenMobile()) {
                    if (gardenRafId) {
                        cancelAnimationFrame(gardenRafId);
                        gardenRafId = null;
                    }
                    if (ctx && canvasW > 0 && canvasH > 0) ctx.clearRect(0, 0, canvasW, canvasH);
                } else if (!gardenRafId && !window.__gardenVisualEffectsOff) {
                    gardenRafId = requestAnimationFrame(renderPetals);
                }
            });

            function initPetals(count = 36) {
                petals = [];
                for (let i = 0; i < count; i++) {
                    petals.push(new FloralParticle());
                }
            }
            if (!isGardenMobile()) {
                initPetals(36);
            }

            gardenRealm.addEventListener('mousemove', (e) => {
                if (isGardenMobile()) return;
                const rect = gardenRealm.getBoundingClientRect();
                const curX = e.clientX - rect.left;
                const curY = e.clientY - rect.top;
                cursorSpeedX = (curX - lastCursorX) * 0.3;
                cursorSpeedY = (curY - lastCursorY) * 0.3;
                lastCursorX = curX;
                lastCursorY = curY;
            });

            function renderPetals() {
                if (isGardenMobile()) {
                    if (ctx && canvasW > 0 && canvasH > 0) ctx.clearRect(0, 0, canvasW, canvasH);
                    gardenRafId = null;
                    return; // Detener animación RAF en móvil por completo para máxima velocidad
                }
                if (window.__gardenVisualEffectsOff) {
                    if (ctx && canvasW > 0 && canvasH > 0) ctx.clearRect(0, 0, canvasW, canvasH);
                    gardenRafId = requestAnimationFrame(renderPetals);
                    return;
                }
                const isScreenActive = !gardenRealm.closest('.screen')?.hidden;
                if (isScreenActive && ctx) {
                    const rect = gardenRealm.getBoundingClientRect();
                    if (rect.width > 0 && (canvasW !== Math.round(rect.width) || canvasH !== Math.round(rect.height))) {
                        canvasW = canvas.width = Math.round(rect.width);
                        canvasH = canvas.height = Math.round(rect.height);
                    }
                    if (canvasW > 0 && canvasH > 0) {
                        ctx.clearRect(0, 0, canvasW, canvasH);
                        for (let p of petals) {
                            p.update(isBreezeIntense);
                            p.draw(ctx);
                        }
                    }
                }
                gardenRafId = requestAnimationFrame(renderPetals);
            }

            if (!isGardenMobile()) {
                gardenRafId = requestAnimationFrame(renderPetals);
            }
        }

        // 3. ILUMINACIÓN DE RAMAS, CÁPSULA EDITORIAL & POD ANTI-COLISIÓN EN HOVER
        const flowerNodes = gardenRealm.querySelectorAll('.living-flower-node');
        const radialBranches = gardenRealm.querySelectorAll('.radial-branch');

        // Referencias a la Cápsula Editorial Integrada
        const meiBar = document.getElementById('map-editorial-inspect-bar');
        const meiEmblem = document.getElementById('mei-emblem');
        const meiTitle = document.getElementById('mei-title');
        const meiBadge = document.getElementById('mei-badge');
        const meiQuote = document.getElementById('mei-quote');
        const meiHint = document.getElementById('mei-action-hint');

        let hidePodTimer = null;
        function hideInspectPod() {
            if (!inspectPod) return;
            inspectPod.classList.remove('is-visible');
            clearTimeout(hidePodTimer);
            hidePodTimer = setTimeout(() => {
                if (!inspectPod.classList.contains('is-visible')) {
                    inspectPod.hidden = true;
                }
            }, 280);
        }

        if (inspectPod) {
            inspectPod.addEventListener('click', () => {
                const target = inspectPod.dataset.targetScreen;
                if (target && typeof showScreen === 'function') {
                    showScreen(target);
                }
            });
            inspectPod.addEventListener('mouseenter', () => {
                clearTimeout(hidePodTimer);
                inspectPod.classList.add('is-visible');
            });
            inspectPod.addEventListener('mouseleave', () => {
                hideInspectPod();
            });
        }

        flowerNodes.forEach((node) => {
            const screenTarget = node.dataset.go;
            const noteFreq = parseFloat(node.dataset.note) || 523.25;
            const flowerName = node.dataset.flower || '';
            const tooltipText = node.dataset.tooltip || '';
            const emblem = node.querySelector('.place-symbol')?.textContent || '🌹';
            const title = node.querySelector('.flower-node-title')?.textContent || '';
            const cleanQuote = tooltipText.includes(': ') ? tooltipText.split(': ').slice(1).join(': ') : tooltipText;

            node.addEventListener('mouseenter', () => {
                if (isGardenMobile()) return;
                // Iluminar enredadera conectada
                radialBranches.forEach(b => {
                    const match = b.dataset.branch === screenTarget;
                    b.classList.toggle('is-lit', match);
                });

                // Sonido armónico si está habilitado
                if (soundEnabled && typeof playSoftChime === 'function') {
                    playSoftChime(noteFreq);
                }

                // Actualizar Cápsula Editorial Integrada
                if (meiBar) {
                    meiBar.classList.add('is-active');
                    if (meiEmblem) meiEmblem.textContent = emblem;
                    if (meiTitle) meiTitle.textContent = title;
                    if (meiBadge) meiBadge.textContent = flowerName;
                    if (meiQuote) meiQuote.textContent = `«${cleanQuote}»`;
                    if (meiHint) meiHint.textContent = `Entrar a ${title} →`;
                }

                // Posicionar Pod Flotante en Centro Seguro (Garantía Anti-Colisión)
                if (inspectPod) {
                    clearTimeout(hidePodTimer);
                    if (podEmblem) podEmblem.textContent = emblem;
                    if (podTitle) podTitle.textContent = title;
                    if (podBiome) podBiome.textContent = flowerName;
                    if (podQuote) podQuote.textContent = `«${cleanQuote}»`;
                    inspectPod.dataset.targetScreen = screenTarget;

                    inspectPod.style.removeProperty('top');
                    inspectPod.style.removeProperty('left');
                    inspectPod.hidden = false;
                    // Trigger reflow for smooth transition
                    void inspectPod.offsetWidth;
                    inspectPod.classList.add('is-visible');
                }
            });

            node.addEventListener('mouseleave', () => {
                radialBranches.forEach(b => b.classList.remove('is-lit'));
                hideInspectPod();
            });
        });

        gardenRealm.addEventListener('mouseleave', () => {
            radialBranches.forEach(b => b.classList.remove('is-lit'));
            hideInspectPod();
            if (meiBar) {
                meiBar.classList.remove('is-active');
                if (meiEmblem) meiEmblem.textContent = '🌹';
                if (meiTitle) meiTitle.textContent = 'El Corazón del Jardín de Carla';
                if (meiBadge) meiBadge.textContent = 'GRAN ROSA IMPERIAL';
                if (meiQuote) meiQuote.textContent = '«Pasa el cursor sobre cualquier flor del mapa para iluminar su sendero y descubrir lo que guarda para ti.»';
                if (meiHint) meiHint.textContent = 'Explora los 12 talismanes ✿';
            }
        });

        // 3.5 INTERACCIÓN CON FAUNA ENCANTADA (Mariposas & Mariquitas)
        const faunaToast = document.getElementById('fauna-toast-bubble');
        let faunaToastTimer = null;

        function showFaunaMessage(creatureEl, message) {
            if (!creatureEl || !message) return;
            if (faunaToast) {
                faunaToast.textContent = message;
                const rect = creatureEl.getBoundingClientRect();
                const realmRect = gardenRealm.getBoundingClientRect();
                const x = (rect.left + rect.width / 2) - realmRect.left;
                const y = rect.top - realmRect.top;
                faunaToast.style.left = `${x}px`;
                faunaToast.style.top = `${y}px`;
                faunaToast.classList.add('is-active');

                clearTimeout(faunaToastTimer);
                faunaToastTimer = setTimeout(() => {
                    faunaToast.classList.remove('is-active');
                }, 3400);
            }
            if (soundEnabled && typeof playSoftChime === 'function') {
                playSoftChime(1046.50);
            }
        }

        document.querySelectorAll('.garden-creature').forEach(creature => {
            creature.addEventListener('click', (e) => {
                e.stopPropagation();
                const msg = creature.dataset.message || creature.getAttribute('title') || '';
                showFaunaMessage(creature, msg);

                // Disparo de polen brillante en el canvas
                if (canvas && typeof FloralParticle === 'function') {
                    const rect = creature.getBoundingClientRect();
                    const realmRect = gardenRealm.getBoundingClientRect();
                    const cx = (rect.left + rect.width / 2) - realmRect.left;
                    const cy = (rect.top + rect.height / 2) - realmRect.top;
                    for (let i = 0; i < 10; i++) {
                        const p = new FloralParticle();
                        p.x = cx;
                        p.y = cy;
                        p.type = 'pollen';
                        p.vx = (Math.random() - 0.5) * 5;
                        p.vy = (Math.random() - 0.5) * 5;
                        petals.push(p);
                    }
                }
            });
        });

        // 4. CONTROLES DE LA BARRA DE DINAMISMO

        // Floración Radiante (Bloom Wave)
        btnBloomWave?.addEventListener('click', () => {
            btnBloomWave.classList.add('is-active');
            gardenRealm.classList.add('garden-full-bloom');
            if (soundEnabled && typeof playSoftChime === 'function') {
                const chordNotes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98];
                chordNotes.forEach((n, i) => setTimeout(() => playSoftChime(n), i * 110));
            }
            if (typeof showToast === 'function') {
                showToast('🌹 «¡La Gran Rosa Imperial despliega una cascada de pétalos y luz para ti, Carla!» ✨');
            }

            if (canvas) {
                const centerX = (canvasW || 500) * 0.5;
                const centerY = (canvasH || 320) * 0.5;
                for (let k = 0; k < 60; k++) {
                    const p = new FloralParticle();
                    p.x = centerX + (Math.random() - 0.5) * 50;
                    p.y = centerY + (Math.random() - 0.5) * 50;
                    const angle = Math.random() * Math.PI * 2;
                    const spd = Math.random() * 8 + 3;
                    p.vx = Math.cos(angle) * spd;
                    p.vy = Math.sin(angle) * spd;
                    p.size = Math.random() * 9 + 6;
                    petals.push(p);
                }
            }

            setTimeout(() => {
                gardenRealm.classList.remove('garden-full-bloom');
                btnBloomWave.classList.remove('is-active');
                if (!isBreezeIntense) {
                    petals = petals.slice(0, 36);
                }
            }, 2000);
        });

        // Alternar Brisa de Pétalos
        btnBreezeToggle?.addEventListener('click', () => {
            isBreezeIntense = !isBreezeIntense;
            gardenRealm.dataset.gardenBreeze = isBreezeIntense ? 'intense' : 'normal';
            if (labelBreeze) {
                labelBreeze.textContent = isBreezeIntense ? 'Torbellino de Pétalos' : 'Brisa de Pétalos';
            }
            btnBreezeToggle.classList.toggle('is-active', isBreezeIntense);

            if (isBreezeIntense) {
                while (petals.length < 85) {
                    petals.push(new FloralParticle());
                }
                if (soundEnabled && typeof playSoftChime === 'function') playSoftChime(783.99);
                if (typeof showToast === 'function') showToast('🌸 Brisa intensa de pétalos activa en el jardín');
            } else {
                petals = petals.slice(0, 36);
                if (typeof showToast === 'function') showToast('🌹 Brisa suave de pétalos restaurada');
            }
        });

        // Ciclo de Atmósferas Lumínicas
        btnWeatherCycle?.addEventListener('click', () => {
            currentAtmosphereIndex = (currentAtmosphereIndex + 1) % atmospheres.length;
            const current = atmospheres[currentAtmosphereIndex];
            gardenRealm.dataset.gardenAtmosphere = current.id;

            if (iconWeather) iconWeather.textContent = current.icon;
            if (labelWeather) labelWeather.textContent = current.label;

            btnWeatherCycle.classList.add('is-active');
            setTimeout(() => btnWeatherCycle.classList.remove('is-active'), 600);

            if (soundEnabled && typeof playSoftChime === 'function') {
                playSoftChime(current.id === 'night' ? 440.00 : (current.id === 'day' ? 987.77 : 659.25));
            }
            if (typeof showToast === 'function') {
                showToast(`${current.icon} Atmósfera: ${current.label}`);
            }
        });

        // Activar / Pausar Armonía
        btnSoundToggle?.addEventListener('click', () => {
            soundEnabled = !soundEnabled;
            btnSoundToggle.classList.toggle('is-active', soundEnabled);
            if (labelSound) {
                labelSound.textContent = soundEnabled ? 'Armonía Activa' : 'Armonía en Pausa';
            }
            if (soundEnabled && typeof playSoftChime === 'function') {
                playSoftChime(659.25);
            }
            if (typeof showToast === 'function') {
                showToast(soundEnabled ? '🌷 Armonía del jardín activada' : '🔇 Armonía en silencio');
            }
        });

        // Clic en el Gran Prisma Central de Carla
        const centerPrismTrigger = document.getElementById('map-center-rose-trigger');
        centerPrismTrigger?.addEventListener('click', () => {
            btnBloomWave?.click();
        });

        // 5. GIRO DE LUZ SECUENCIAL POR LOS MEDALLONES (CADA 3 SEGUNDOS)
        let rotatingIndex = 0;
        let isUserHoveringMap = false;

        const allMapMedallions = [
            ...Array.from(flowerNodes),
            centerPrismTrigger
        ].filter(Boolean);

        function triggerSequentialMedallionGleam() {
            if (isGardenMobile()) return;
            // Si la usuaria está interactuando con el puntero en el mapa o la pantalla no está activa, pausar el ciclo automático
            const isMapActive = !gardenRealm.closest('.screen')?.hidden;
            if (!isMapActive || isUserHoveringMap || allMapMedallions.length === 0) {
                return;
            }

            // Remover el brillo del nodo anterior
            allMapMedallions.forEach(m => {
                m.classList.remove('sunlit-active', 'is-rotating-active');
            });

            // Activar el nodo actual en la órbita
            const currentNode = allMapMedallions[rotatingIndex];
            if (currentNode) {
                currentNode.classList.add('sunlit-active', 'is-rotating-active');

                // Si es un nodo de flor, iluminar sutilmente su enredadera conectada
                const screenTarget = currentNode.dataset?.go;
                if (screenTarget) {
                    radialBranches.forEach(b => {
                        b.classList.toggle('is-lit', b.dataset.branch === screenTarget);
                    });
                } else {
                    radialBranches.forEach(b => b.classList.remove('is-lit'));
                }
            }

            rotatingIndex = (rotatingIndex + 1) % allMapMedallions.length;
        }

        // Detectar si la usuaria está interactuando para cederle el control
        gardenRealm.addEventListener('mouseenter', () => {
            isUserHoveringMap = true;
            allMapMedallions.forEach(m => m.classList.remove('sunlit-active', 'is-rotating-active'));
        });

        gardenRealm.addEventListener('mouseleave', () => {
            isUserHoveringMap = false;
        });

        // Iniciar intervalo de 3 segundos
        const medallionGleamTimer = setInterval(triggerSequentialMedallionGleam, 3000);
        window.addEventListener('beforeunload', () => clearInterval(medallionGleamTimer));
    })();

    // 9. Interacción de la pantalla Dedicatoria
    const dedicationSparkBtn = document.getElementById('dedication-spark-btn');
    dedicationSparkBtn?.addEventListener('click', () => {
        playSoftChime(523.25); // C5
        setTimeout(() => playSoftChime(659.25), 150); // E5
        setTimeout(() => playSoftChime(783.99), 300); // G5
        setTimeout(() => playSoftChime(1046.50), 450); // C6
        showToast('🌹 «Cada pétalo florece con un pensamiento de amor para ti, Carla.» ✨');
    });

    // 8. Experiencia sonora para el Poema en Pergamino
    const poetryChimeBtn = document.getElementById('poetry-chime-btn');
    poetryChimeBtn?.addEventListener('click', () => {
        playSoftChime(440.00); // A4
        setTimeout(() => playSoftChime(554.37), 180); // C#5
        setTimeout(() => playSoftChime(659.25), 360); // E5
        setTimeout(() => playSoftChime(880.00), 540); // A5
        showToast('❦ Versos dedicados con todo el cariño para Carla Lorena');
    });
}


/* --- Rincón de Lectura Dinámico (Cambio Diario Automático + Aleatorio) --- */
function initReadingNook() {
    const famousQuotes = [
        { id: 'q1', topic: 'amor', badge: 'FRASE CÉLEBRE · AUTENTICIDAD', title: 'La belleza de ser auténtica', text: '«La belleza comienza en el instante en que decides ser tú misma.»', author: '— Coco Chanel', reflection: '«Las palabras que te elevan son las que más te pertenecen.»' },
        { id: 'q2', topic: 'naturaleza', badge: 'FRASE CÉLEBRE · ESPERANZA', title: 'Sembrar el mañana', text: '«Plantar un jardín es creer en el mañana.»', author: '— Audrey Hepburn', reflection: '«Cada semilla cuidada con amor transforma el paisaje de los días.»' },
        { id: 'q3', topic: 'sabiduria', badge: 'FRASE CÉLEBRE · FORTALEZA INTERIOR', title: 'El verano invencible', text: '«En medio del invierno, aprendí por fin que había en mí un verano invencible.»', author: '— Albert Camus', reflection: '«Tu luz interior siempre es más cálida que cualquier tormenta.»' },
        { id: 'q4', topic: 'naturaleza', badge: 'FRASE CÉLEBRE · JARDÍN & VIDA', title: 'Donde florece la esperanza', text: '«Donde florecen las flores, florece también la esperanza.»', author: '— Lady Bird Johnson', reflection: '«Un rincón florido basta para recordar la bondad del mundo.»' },
        { id: 'q5', topic: 'literatura', badge: 'FRASE CÉLEBRE · ARTE & VUELO', title: 'Alas para volar', text: '«Pies, ¿para qué los quiero si tengo alas para volar?»', author: '— Frida Kahlo', reflection: '«La imaginación y la sensibilidad no conocen fronteras.»' },
        { id: 'q6', topic: 'sabiduria', badge: 'FRASE CÉLEBRE · PAZ INTERIOR', title: 'El refugio de la serenidad', text: '«La paz viene de adentro. No la busques afuera.»', author: '— Buda', reflection: '«Cuando el corazón está en calma, todo alrededor armoniza.»' },
        { id: 'q7', topic: 'literatura', badge: 'FRASE CÉLEBRE · LIBERTAD CREATIVA', title: 'La llave de tu propio pensamiento', text: '«No hay barrera, cerradura ni cerrojo que puedas imponer a la libertad de mi mente.»', author: '— Virginia Woolf', reflection: '«Un espíritu libre convierte cada lectura en un universo infinito.»' },
        { id: 'q8', topic: 'amor', badge: 'FRASE CÉLEBRE · LUZ PROPIA', title: 'Dejar entrar la luz', text: '«La herida es el lugar por donde entra la luz.»', author: '— Rumi', reflection: '«Todo aprendizaje sincero hace más luminosa nuestra mirada.»' },
        { id: 'q9', topic: 'literatura', badge: 'FRASE CÉLEBRE · MEMORIA VIVA', title: 'Los recuerdos del corazón', text: '«La vida no es la que uno vivió, sino la que uno recuerda y cómo la recuerda para contarla.»', author: '— Gabriel García Márquez', reflection: '«Atesorar momentos hermosos es vivirlos dos veces.»' },
        { id: 'q10', topic: 'naturaleza', badge: 'FRASE CÉLEBRE · PRIMAVERA ETERNA', title: 'Las flores del porvenir', text: '«Podrán cortar todas las flores, pero no podrán detener la primavera.»', author: '— Pablo Neruda', reflection: '«El renacer de la alegría siempre encuentra su camino.»' },
        { id: 'q11', topic: 'amor', badge: 'FRASE CÉLEBRE · TERNURA', title: 'Defender la alegría', text: '«Defender la alegría como una trinchera, defenderla del caos y de las pesadillas.»', author: '— Mario Benedetti', reflection: '«Tu sonrisa es el tesoro más noble de este jardín, Carla Lorena.»' },
        { id: 'q12', topic: 'sabiduria', badge: 'FRASE CÉLEBRE · GRATITUD', title: 'La dicha de lo cotidiano', text: '«No es más feliz quien más tiene, sino quien menos necesita y más agradece.»', author: '— Séneca', reflection: '«En los detalles sencillos reside la verdadera fortuna.»' },
        { id: 'q13', topic: 'literatura', badge: 'FRASE CÉLEBRE · SENSIBILIDAD', title: 'El encanto de las cosas bellas', text: '«No hay encanto igual a la ternura del corazón.»', author: '— Jane Austen', reflection: '«La bondad sincera nunca pasa de moda.»' },
        { id: 'q14', topic: 'naturaleza', badge: 'FRASE CÉLEBRE · CONTEMPLACIÓN', title: 'El lenguaje secreto de la naturaleza', text: '«Mira profundamente en la naturaleza y entonces comprenderás todo mejor.»', author: '— Albert Einstein', reflection: '«El ritmo de las estaciones nos enseña paciencia y armonía.»' },
        { id: 'q15', topic: 'amor', badge: 'FRASE CÉLEBRE · ESENCIA', title: 'Brillar sin pedir permiso', text: '«Nada puede empañar la luz que brilla desde el interior.»', author: '— Maya Angelou', reflection: '«Quien camina con nobleza ilumina cada lugar que pisa.»' },
        { id: 'q16', topic: 'literatura', badge: 'FRASE CÉLEBRE · POESÍA', title: 'Habitar en la posibilidad', text: '«Para siempre está compuesto de muchos ahoras.»', author: '— Emily Dickinson', reflection: '«Cada instante presente es una página dorada por escribir.»' },
        { id: 'q17', topic: 'sabiduria', badge: 'FRASE CÉLEBRE · PROPÓSITO', title: 'La libertad de elegir nuestra actitud', text: '«Cuando ya no podemos cambiar una situación, tenemos el desafío de cambiarnos a nosotros mismos.»', author: '— Viktor Frankl', reflection: '«La serenidad es el arte de responder con gracia.»' },
        { id: 'q18', topic: 'amor', badge: 'FRASE CÉLEBRE · CORAZÓN VALIENTE', title: 'La valentía de sentir', text: '«Rara vez nos damos cuenta de que lo más extraordinario de la vida ocurre en la dulzura de un instante.»', author: '— Clarice Lispector', reflection: '«Dedicado a tu sensibilidad única, Carla Lorena.»' },
        { id: 'q19', topic: 'naturaleza', badge: 'FRASE CÉLEBRE · PERFUME DE ROSAS', title: 'El rastro de la bondad', text: '«Siempre queda un poco de fragancia en las manos que te entregan rosas.»', author: '— Proverbio Oriental', reflection: '«Todo gesto de cariño embellece a quien lo da y a quien lo recibe.»' },
        { id: 'q20', topic: 'sabiduria', badge: 'FRASE CÉLEBRE · ARMONÍA', title: 'La música del alma', text: '«La felicidad es cuando lo que piensas, lo que dices y lo que haces están en armonía.»', author: '— Mahatma Gandhi', reflection: '«Vivir en coherencia con el corazón trae paz duradera.»' }
    ];

    const classicWisdomGems = [
        { badge: 'JOYA LITERARIA · EL PRINCIPITO', eyebrow: 'CRÓNICA DE SABIDURÍA & CALMA', title: 'El secreto de las cosas esenciales', body: '«He aquí mi secreto, que no puede ser más simple: solo con el corazón se puede ver bien; lo esencial es invisible a los ojos.»', author: '— Antoine de Saint-Exupéry · El Principito', mini: '«El tiempo que dedicaste a tu rosa es lo que la hace tan importante.»' },
        { badge: 'JOYA LITERARIA · ORGULLO Y PREJUICIO', eyebrow: 'CLÁSICOS UNIVERSALES', title: 'El refugio de una buena lectura', body: '«Declaro que después de todo no hay placer comparable a la lectura. ¡Cuan pronto se cansa uno de cualquier otra cosa, menos de un libro!»', author: '— Jane Austen · Orgullo y Prejuicio', mini: '«Cada página leída en calma abre un jardín interior.»' },
        { badge: 'JOYA LITERARIA · EL JARDÍN SECRETO', eyebrow: 'LITERATURA BOTÁNICA', title: 'Donde nacen las rosas', body: '«Si miras de la forma correcta, puedes ver que todo el mundo es un jardín lleno de magia esperando florecer.»', author: '— Frances Hodgson Burnett · El Jardín Secreto', mini: '«Cuidar tus pensamientos es cultivar rosas en el alma.»' },
        { badge: 'JOYA LITERARIA · CIEN AÑOS DE SOLEDAD', eyebrow: 'REALISMO MÁGICO', title: 'El asombro de las cosas nuevas', body: '«Las cosas tienen vida propia; todo es cuestión de despertarles el ánima con una mirada llena de asombro.»', author: '— Gabriel García Márquez · Crónicas', mini: '«Nunca pierdas la capacidad de maravillarte, Carla Lorena.»' },
        { badge: 'JOYA LITERARIA · CARTAS A UN JOVEN POETA', eyebrow: 'FILOSOFÍA DE LA PACIENCIA', title: 'Vivir las preguntas con amor', body: '«Ten paciencia con todo lo que aún no está resuelto en tu corazón e intenta amar las preguntas mismas como cuartos cerrados o libros escritos en un idioma muy hermoso.»', author: '— Rainer Maria Rilke · Cartas a un joven poeta', mini: '«Todo florece cuando llega su estación precisa.»' },
        { badge: 'JOYA LITERARIA · MUJERCITAS', eyebrow: 'VALENTÍA & SUEÑOS', title: 'Aprender a navegar sin miedo', body: '«No tengo miedo de las tormentas, porque estoy aprendiendo a navegar mi propio barco con esperanza y alegría.»', author: '— Louisa May Alcott · Mujercitas', mini: '«Tu determinación tiene la dulzura y la fuerza de las mareas.»' },
        { badge: 'JOYA LITERARIA · WALDEN', eyebrow: 'VIDA SERENA & NATURALEZA', title: 'Despertar a la belleza del presente', body: '«Debemos aprender a despertar y mantenernos despiertos, no por ayuda mecánica, sino por una infinita expectativa del amanecer.»', author: '— Henry David Thoreau · Walden', mini: '«Cada mañana trae una promesa nueva entre las hojas.»' },
        { badge: 'JOYA LITERARIA · EL PROFETA', eyebrow: 'POESÍA FILOSÓFICA', title: 'La belleza en el espejo del corazón', body: '«La belleza no está en el rostro; la belleza es una luz que habita en la bondad del corazón.»', author: '— Khalil Gibran · El Profeta', mini: '«Tu nobleza ilumina todo lo que te rodea.»' }
    ];

    const botanicalNotesPool = [
        { badge: 'NOTA · DEDICADA', pin: '🌹', title: 'Sobre florecer a tu propio ritmo', body: '«Las flores jamás compiten con la flor vecina; simplemente despliegan su esplendor. Jamás olvides el inmenso valor que guarda tu propio proceso.»', author: 'Para Carla · Con infinita ternura' },
        { badge: 'NOTA · SERENIDAD', pin: '🌷', title: 'La paz de los instantes lentos', body: '«Una infusión tibia, una mirada al horizonte al atardecer y unos minutos sin urgencias. En la sencillez noble habita la plenitud.»', author: 'Rincón de Lectura · Atelier' },
        { badge: 'NOTA · LUZ PROPIA', pin: '🌸', title: 'Tu brillo inconfundible', body: '«Hay personas que dejan una estela inolvidable con solo sonreír, por su nobleza pura y su calidez de corazón. Tú iluminas este espacio, Carla.»', author: 'El Jardín Secreto · Carla Lorena' },
        { badge: 'NOTA · GRATITUD', pin: '🌺', title: 'El arte de agradecer hoy', body: '«Cuando miras el día con gratitud, hasta la brisa más suave se convierte en una caricia inolvidable para el espíritu.»', author: 'Cuaderno Botánico · Edición Viva' },
        { badge: 'NOTA · CONFIANZA', pin: '🌻', title: 'Siempre mirando hacia el sol', body: '«Como los girasoles en la pradera, orienta tus pensamientos hacia lo que te da alegría, calma y esperanza verdadera.»', author: 'Herbario de Luz · Para Carla' },
        { badge: 'NOTA · SUEÑOS', pin: '🪷', title: 'La semilla de tus anhelos', body: '«Todo gran sueño comenzó siendo un destello silencioso en el corazón. Cuídalo con paciencia, porque está destinado a florecer.»', author: 'Archivo de Inspiración · Atelier' },
        { badge: 'NOTA · DULZURA', pin: '🌹', title: 'Ser amable contigo misma', body: '«Háblate siempre con la misma ternura con la que cuidarías la rosa más delicada del jardín. Mereces toda tu propia compasión.»', author: 'Refugio Interior · Carla Lorena' },
        { badge: 'NOTA · ARMONÍA', pin: '🌿', title: 'Soltar lo que pesa', body: '«Los árboles dejan caer sus hojas en otoño sin temor, sabiendo que la próxima primavera volverán a vestirse de vida.»', author: 'Sabiduría de las Estaciones' },
        { badge: 'NOTA · ALEGRÍA', pin: '🌷', title: 'Coleccionar momentos dorados', body: '«Al final del día, lo que más abriga el alma son las risas sinceras, los abrazos honestos y la paz de estar en casa.»', author: 'Memoria Viva · El Jardín' }
    ];

    const dbPoems = (Array.isArray(window.__GARDEN_POEMS__) && window.__GARDEN_POEMS__.length > 0)
        ? window.__GARDEN_POEMS__.map(p => ({
            id: p.id,
            title: p.title,
            mood: p.mood || 'Para leer con una taza de té y silencio amable',
            stanza1: p.stanza1,
            stanza2: p.stanza2 || '',
            signature: p.signature || 'Escrito con amor para Carla Lorena'
        }))
        : null;

    const poemsPool = dbPoems || [
        {
            title: 'Canto al Atardecer',
            mood: 'Para leer con una taza de té y silencio amable',
            stanza1: '«Hay jardines que nacen en la tierra,<br>y otros que florecen en la mirada.<br>Tú llevas contigo la primavera eterna,<br>la risa clara y la paz guardada.»',
            stanza2: '«Que ningún invierno apague tu calidez,<br>que los senderos te sean siempre amables,<br>y que al volver aquí encuentres otra vez,<br>motivos para soñar inagotables.»',
            signature: 'Escrito con amor para Carla Lorena'
        },
        {
            title: 'Soneto de las Rosas de Abril',
            mood: 'Versos de luz para comenzar el día con esperanza',
            stanza1: '«Entre pétalos suaves despierta la mañana,<br>bordando de carmín la brisa del vergel,<br>y cada flor pronuncia tu nombre en la ventana,<br>con tinta de rocío y aromas de laurel.»',
            stanza2: '«Camina sin premura por tu sendero claro,<br>que el cielo guarda estrellas para tu caminar;<br>en este jardín vivo tendrás siempre un amparo,<br>donde tu corazón pueda siempre brillar.»',
            signature: 'Pergamino del Jardín · Edición del Día'
        },
        {
            title: 'Balada del Agua Serena',
            mood: 'Lectura pausada para tardes de lluvia o sosiego',
            stanza1: '«Como el arroyo manso que besa la pradera,<br>así fluya la calma dentro de tu interior;<br>que nada te apresure, que todo cuanto espera<br>madure al dulce abrigo de tu propio esplendor.»',
            stanza2: '«Respira hondo el presente, contempla lo vivido,<br>agradece los pasos que te han traído aquí;<br>en cada rincón noble de este jardín querido,<br>florece una alegría pensada para ti.»',
            signature: 'Caligrafía Botánica · Para Carla Lorena'
        },
        {
            title: 'Nocturno de los Luceros',
            mood: 'Para leer bajo la calma de las constelaciones',
            stanza1: '«Cuando la noche tiende su manto de terciopelo,<br>y encienden las estrellas su lámpara inmortal,<br>un murmullo de rosas se eleva hasta el cielo<br>cuidando tus anhelos con celo de cristal.»',
            stanza2: '«Descansa en la certeza de todo lo que vales,<br>de la bondad sincera que habita en tu mirar;<br>mañana el sol de oro abrirá los rosales<br>para verte de nuevo sonreír y soñar.»',
            signature: 'Antología Nocturna · El Jardín de Carla'
        },
        {
            title: 'Oda a los Caminos Nuevos',
            mood: 'Inspiración viva para abrazar nuevos comienzos',
            stanza1: '«No temas a la senda que aún no has recorrido,<br>pues cada paso firme despierta una canción;<br>el viento va barriendo las hojas del olvido<br>y siembra primaveras en tu imaginación.»',
            stanza2: '«Avanza con la gracia de quien confía y cree,<br>llevando por bandera tu noble claridad;<br>que todo cuanto sueñes y tu corazón desee<br>encuentre su camino hacia la realidad.»',
            signature: 'Colección de Autor · Carla Lorena'
        },
        {
            title: 'Madrigal del Jazmín Blanco',
            mood: 'Paz profunda para instantes de desconexión',
            stanza1: '«En la quietud donde la tarde expira,<br>aroma el aire un jazmín en calma;<br>así tu voz serena siempre inspira<br>la dicha pura que sosiega el alma.»',
            stanza2: '«Que la belleza abrace tus momentos,<br>que nunca falte luz en tu sendero;<br>aquí se guardan todos tus acentos<br>con el cariño más leal y sincero.»',
            signature: 'Manuscrito Botánico · Para Carla Lorena'
        },
        {
            title: 'Elegía de la Ternura Infinita',
            mood: 'Celebración lírica del alma y la bondad',
            stanza1: '«Hay almas que son música callada,<br>caricia suave que desarma el frío;<br>tu risa en este espacio dibujada<br>es manantial que desemboca en río.»',
            stanza2: '«Celebro la nobleza de tu historia,<br>la dulce fuerza con la que floreces;<br>grabada queda aquí para memoria<br>la primavera que tú siempre mereces.»',
            signature: 'Caligrafía Imperial · Carla Lorena'
        }
    ];

    // Semilla diaria basada en la fecha local (cambia automáticamente todos los días)
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    let daySeed = 0;
    for (let i = 0; i < dateKey.length; i++) {
        daySeed = (daySeed * 31 + dateKey.charCodeAt(i)) >>> 0;
    }

    const dailyDateBadge = document.getElementById('library-daily-date-badge');
    if (dailyDateBadge) {
        const formattedDate = now.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
        dailyDateBadge.textContent = `EDICIÓN DE HOY · ${formattedDate.toUpperCase()}`;
    }

    const FAV_STORAGE_KEY = 'carla_library_fav_quotes_v1';
    function getFavIds() {
        try {
            return JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || '[]');
        } catch (_) {
            return [];
        }
    }
    function saveFavIds(ids) {
        try {
            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(ids));
        } catch (_) {}
        updateFavCountUI();
    }
    function updateFavCountUI() {
        const favCountEl = document.getElementById('library-fav-count');
        if (favCountEl) {
            favCountEl.textContent = `(${getFavIds().length})`;
        }
    }

    let currentTopic = 'todas';
    let currentQuote = famousQuotes[daySeed % famousQuotes.length];
    let currentWisdomIndex = daySeed % classicWisdomGems.length;
    let currentNotesOffset = daySeed % botanicalNotesPool.length;
    let currentPoemIndex = daySeed % poemsPool.length;

    function getFilteredQuotes() {
        if (currentTopic === 'todas') return famousQuotes;
        if (currentTopic === 'favoritas') {
            const favs = getFavIds();
            const list = famousQuotes.filter(q => favs.includes(q.id));
            return list.length > 0 ? list : famousQuotes;
        }
        return famousQuotes.filter(q => q.topic === currentTopic);
    }

    function renderQuote(quote, animate = true) {
        if (!quote) return;
        currentQuote = quote;
        const card = document.getElementById('daily-quote-card');
        const badgeEl = document.getElementById('quote-category-badge');
        const titleEl = document.getElementById('quote-title');
        const textEl = document.getElementById('quote-text');
        const authorEl = document.getElementById('quote-author');
        const reflectionEl = document.getElementById('quote-reflection');
        const favBtn = document.getElementById('fav-quote-btn');
        const favIcon = document.getElementById('fav-quote-icon');
        const favLabel = document.getElementById('fav-quote-label');

        const applyContent = () => {
            if (badgeEl) badgeEl.textContent = quote.badge;
            if (titleEl) titleEl.textContent = quote.title;
            if (textEl) textEl.textContent = quote.text;
            if (authorEl) authorEl.textContent = quote.author;
            if (reflectionEl) reflectionEl.textContent = quote.reflection;

            const isFav = getFavIds().includes(quote.id);
            if (favBtn) favBtn.setAttribute('aria-pressed', String(isFav));
            if (favIcon) favIcon.textContent = isFav ? '♥' : '♡';
            if (favLabel) favLabel.textContent = isFav ? 'Guardada' : 'Guardar';
        };

        if (animate && card) {
            card.classList.add('is-transitioning-card');
            setTimeout(() => {
                applyContent();
                card.classList.remove('is-transitioning-card');
            }, 160);
        } else {
            applyContent();
        }
    }

    function renderWisdom(index, animate = true) {
        const gem = classicWisdomGems[index % classicWisdomGems.length];
        if (!gem) return;
        const card = document.getElementById('daily-wisdom-card');
        const applyContent = () => {
            const badge = document.getElementById('wisdom-badge');
            const eyebrow = document.getElementById('wisdom-eyebrow');
            const title = document.getElementById('wisdom-title');
            const body = document.getElementById('wisdom-body');
            const author = document.getElementById('wisdom-author');
            const mini = document.getElementById('wisdom-mini');
            if (badge) badge.textContent = gem.badge;
            if (eyebrow) eyebrow.textContent = gem.eyebrow;
            if (title) title.textContent = gem.title;
            if (body) body.textContent = gem.body;
            if (author) author.textContent = gem.author;
            if (mini) mini.textContent = gem.mini;
        };
        if (animate && card) {
            card.classList.add('is-transitioning-card');
            setTimeout(() => {
                applyContent();
                card.classList.remove('is-transitioning-card');
            }, 160);
        } else {
            applyContent();
        }
    }

    function renderNotes(offset, animate = true) {
        const slots = document.querySelectorAll('[data-note-slot]');
        slots.forEach((slot, idx) => {
            const note = botanicalNotesPool[(offset + idx) % botanicalNotesPool.length];
            if (!note) return;
            const applyNote = () => {
                const badge = slot.querySelector('[data-note-badge]');
                const pin = slot.querySelector('.note-pin');
                const title = slot.querySelector('[data-note-title]');
                const body = slot.querySelector('[data-note-body]');
                const author = slot.querySelector('[data-note-author]');
                if (badge) badge.textContent = note.badge;
                if (pin) pin.textContent = note.pin;
                if (title) title.textContent = note.title;
                if (body) body.textContent = note.body;
                if (author) author.textContent = note.author;
            };
            if (animate) {
                slot.classList.add('is-transitioning-card');
                setTimeout(() => {
                    applyNote();
                    slot.classList.remove('is-transitioning-card');
                }, 160);
            } else {
                applyNote();
            }
        });
    }

    function renderPoem(index, animate = true) {
        currentPoemIndex = index;
        const poem = poemsPool[index % poemsPool.length];
        if (!poem) return;
        const card = document.getElementById('dynamic-poem-card');
        const applyPoem = () => {
            const title = document.getElementById('poem-title');
            const mood = document.getElementById('poem-mood');
            const s1 = document.getElementById('poem-stanza-1');
            const s2 = document.getElementById('poem-stanza-2');
            const sig = document.getElementById('poem-signature');
            if (title) title.textContent = poem.title;
            if (mood) mood.textContent = poem.mood;
            if (s1) s1.innerHTML = poem.stanza1;
            if (s2) s2.innerHTML = poem.stanza2;
            if (sig) sig.textContent = poem.signature;

            // Actualizar estado de las píldoras de la antología
            const activeIdx = index % poemsPool.length;
            document.querySelectorAll('#poetry-anthology-pills [data-poem-jump]').forEach((pill, idx) => {
                const isActive = (idx === activeIdx);
                pill.classList.toggle('is-active', isActive);
                pill.setAttribute('aria-selected', String(isActive));
            });
        };
        if (animate && card) {
            card.classList.add('is-transitioning-card');
            setTimeout(() => {
                applyPoem();
                card.classList.remove('is-transitioning-card');
            }, 160);
        } else {
            applyPoem();
        }
    }

    // Inicializar con la Selección del Día automática
    updateFavCountUI();
    renderQuote(currentQuote, false);
    renderWisdom(currentWisdomIndex, false);
    renderNotes(currentNotesOffset, false);
    renderPoem(currentPoemIndex, false);

    // Eventos de botones interactivos
    document.getElementById('next-quote-btn')?.addEventListener('click', () => {
        const pool = getFilteredQuotes();
        const others = pool.filter(q => q.id !== currentQuote?.id);
        const next = others.length > 0
            ? others[Math.floor(Math.random() * others.length)]
            : pool[0];
        renderQuote(next, true);
    });

    document.getElementById('fav-quote-btn')?.addEventListener('click', () => {
        if (!currentQuote) return;
        const favs = getFavIds();
        const idx = favs.indexOf(currentQuote.id);
        if (idx >= 0) {
            favs.splice(idx, 1);
            showToast('Frase retirada de tus favoritas');
        } else {
            favs.push(currentQuote.id);
            showToast('♥ Frase célebre guardada en tus favoritas');
        }
        saveFavIds(favs);
        renderQuote(currentQuote, false);
    });

    document.getElementById('copy-quote-btn')?.addEventListener('click', () => {
        if (!currentQuote) return;
        const fullText = `${currentQuote.text} ${currentQuote.author}`;
        navigator.clipboard?.writeText(fullText).then(() => {
            showToast('📋 Frase célebre copiada al portapapeles');
        }).catch(() => {
            showToast('📋 ' + fullText);
        });
    });

    // Salto directo a un poema desde la barra de antología
    document.querySelectorAll('#poetry-anthology-pills [data-poem-jump]').forEach((pill) => {
        pill.addEventListener('click', () => {
            const jumpIdx = parseInt(pill.dataset.poemJump, 10);
            if (!isNaN(jumpIdx)) {
                renderPoem(jumpIdx, true);
                showToast(`📜 Desplegando Poema ${jumpIdx + 1} en el pergamino`);
            }
        });
    });

    // Copiar Poema Caligrafiado
    document.getElementById('copy-poem-btn')?.addEventListener('click', () => {
        const poem = poemsPool[currentPoemIndex % poemsPool.length];
        if (!poem) return;
        const s1Clean = poem.stanza1.replace(/<br\s*\/?>/gi, '\n');
        const s2Clean = poem.stanza2.replace(/<br\s*\/?>/gi, '\n');
        const textToCopy = `📜 ${poem.title}\n(${poem.mood})\n\n${s1Clean}\n\n❦\n\n${s2Clean}\n\n✍️ ${poem.signature}\n— El Jardín de Carla`;
        navigator.clipboard?.writeText(textToCopy).then(() => {
            showToast('📋 Poema caligrafiado copiado al portapapeles');
        }).catch(() => {
            showToast('📋 ' + poem.title);
        });
    });

    // Modo Atril / Lectura Inmersiva
    document.getElementById('toggle-poetry-focus-btn')?.addEventListener('click', () => {
        const card = document.getElementById('dynamic-poem-card');
        const label = document.getElementById('focus-btn-label');
        if (!card) return;
        const isZen = card.classList.toggle('is-zen-focus');
        if (label) label.textContent = isZen ? 'Vista normal' : 'Modo atril';
        showToast(isZen ? '✨ Modo atril activado: tipografía ampliada para lectura serena' : 'Vista normal de pergamino');
    });

    // Experiencia Sonora de Arpa Poética
    const playPoeticArpeggio = () => {
        if (typeof playSoftChime === 'function') {
            playSoftChime(440.00); // A4
            setTimeout(() => playSoftChime(554.37), 160); // C#5
            setTimeout(() => playSoftChime(659.25), 320); // E5
            setTimeout(() => playSoftChime(880.00), 480); // A5
        }
    };

    document.getElementById('poetry-chime-btn')?.addEventListener('click', () => {
        playPoeticArpeggio();
        showToast('❦ Versos dedicados con todo el cariño para Carla Lorena');
    });

    // Botón de Copiar Joya Literaria
    document.getElementById('copy-wisdom-btn')?.addEventListener('click', () => {
        const gem = classicWisdomGems[currentWisdomIndex % classicWisdomGems.length];
        if (!gem) return;
        const textToCopy = `📖 ${gem.title}\n${gem.body}\n${gem.author}`;
        navigator.clipboard?.writeText(textToCopy).then(() => {
            showToast('📋 Joya literaria copiada al portapapeles');
        }).catch(() => {
            showToast('📋 ' + gem.title);
        });
    });

    // Campanas de Meditación y Melodía Hero
    document.getElementById('wisdom-chime-btn')?.addEventListener('click', () => {
        if (typeof playSoftChime === 'function') {
            playSoftChime(587.33); // D5
            setTimeout(() => playSoftChime(739.99), 220); // F#5
        }
        showToast('🔔 Serenidad y lectura profunda');
    });

    document.getElementById('library-chime-hero-btn')?.addEventListener('click', () => {
        if (typeof playSoftChime === 'function') {
            playSoftChime(523.25); // C5
            setTimeout(() => playSoftChime(659.25), 180); // E5
            setTimeout(() => playSoftChime(783.99), 360); // G5
            setTimeout(() => playSoftChime(1046.50), 540); // C6
        }
        showToast('✨ Melodía de paz para el Atelier Literario');
    });

    document.getElementById('next-wisdom-btn')?.addEventListener('click', () => {
        let nextIdx = Math.floor(Math.random() * classicWisdomGems.length);
        if (nextIdx === currentWisdomIndex) {
            nextIdx = (currentWisdomIndex + 1) % classicWisdomGems.length;
        }
        currentWisdomIndex = nextIdx;
        renderWisdom(currentWisdomIndex, true);
    });

    document.getElementById('shuffle-notes-btn')?.addEventListener('click', () => {
        currentNotesOffset = (currentNotesOffset + 1 + Math.floor(Math.random() * (botanicalNotesPool.length - 1))) % botanicalNotesPool.length;
        renderNotes(currentNotesOffset, true);
        showToast('🌹 Notas del corazón renovadas al azar');
    });

    document.getElementById('next-poem-btn')?.addEventListener('click', () => {
        let nextIdx = Math.floor(Math.random() * poemsPool.length);
        if (nextIdx === currentPoemIndex) {
            nextIdx = (currentPoemIndex + 1) % poemsPool.length;
        }
        currentPoemIndex = nextIdx;
        renderPoem(currentPoemIndex, true);
        showToast('❦ Nuevo poema desplegado en el pergamino');
    });

    document.getElementById('library-randomize-all-btn')?.addEventListener('click', () => {
        const pool = getFilteredQuotes();
        const others = pool.filter(q => q.id !== currentQuote?.id);
        renderQuote(others.length > 0 ? others[Math.floor(Math.random() * others.length)] : pool[0], true);

        currentWisdomIndex = (currentWisdomIndex + 1 + Math.floor(Math.random() * (classicWisdomGems.length - 1))) % classicWisdomGems.length;
        renderWisdom(currentWisdomIndex, true);

        currentNotesOffset = (currentNotesOffset + 2 + Math.floor(Math.random() * (botanicalNotesPool.length - 2))) % botanicalNotesPool.length;
        renderNotes(currentNotesOffset, true);

        currentPoemIndex = (currentPoemIndex + 1 + Math.floor(Math.random() * (poemsPool.length - 1))) % poemsPool.length;
        renderPoem(currentPoemIndex, true);

        const statusEl = document.getElementById('library-edition-status');
        if (statusEl) {
            statusEl.textContent = 'MODO EXPLORACIÓN ALEATORIA ACTIVO · DESCUBRIENDO NUEVAS JOYAS';
        }
        showToast('✨ Toda la Biblioteca se ha renovado con una selección aleatoria');
    });

    document.querySelectorAll('[data-quote-topic]').forEach((chip) => {
        chip.addEventListener('click', () => {
            const topic = chip.dataset.quoteTopic || 'todas';
            if (topic === 'favoritas' && getFavIds().length === 0) {
                showToast('♡ Aún no tienes frases guardadas. Pulsa "Guardar" en tu frase favorita.');
                return;
            }
            currentTopic = topic;
            document.querySelectorAll('[data-quote-topic]').forEach((btn) => {
                const active = btn === chip;
                btn.classList.toggle('is-selected', active);
                btn.setAttribute('aria-pressed', String(active));
            });
            const pool = getFilteredQuotes();
            renderQuote(pool[Math.floor(Math.random() * pool.length)], true);
        });
    });

    window._stopAppRelaxMelody = function() {};
}


/* =========================================================
   🌹 LLUVIA GLOBAL DE PÉTALOS DE ROSA
   ========================================================= */
(function initGlobalRosePetals() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function start() {
        if (!document.body || document.getElementById('global-rose-petals')) return;
        var gc = document.createElement('canvas');
        gc.id = 'global-rose-petals';
        gc.setAttribute('aria-hidden', 'true');
        gc.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
        document.body.appendChild(gc);
        var ctx = gc.getContext('2d');
        function resize() { gc.width = window.innerWidth; gc.height = window.innerHeight; }
        window.addEventListener('resize', resize, { passive: true });
        resize();
    var COLORS = [[255,182,193],[242,155,170],[220,130,150],[255,220,228],[255,200,210],[210,160,175]];
    var TYPES = ['oval','teardrop','round','leaf'];
    var TOTAL = 42;
    function mkPetal() {
        var c = COLORS[Math.floor(Math.random() * COLORS.length)];
        return { x: Math.random()*gc.width, y: -20 - Math.random()*gc.height,
            size: 5+Math.random()*9, speedY: 0.45+Math.random()*0.85,
            speedX: (Math.random()-0.5)*0.4, angle: Math.random()*360,
            spin: (Math.random()-0.5)*1.8, sway: Math.random()*360,
            swayAmp: 0.3+Math.random()*0.7, swaySpd: 0.4+Math.random()*0.6,
            opacity: 0.22+Math.random()*0.38, color: c,
            type: TYPES[Math.floor(Math.random()*TYPES.length)] };
    }
    var petals = [];
    for (var i = 0; i < TOTAL; i++) { var p = mkPetal(); p.y = Math.random()*gc.height; petals.push(p); }
    function drawPetal(p) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle * Math.PI / 180);
        ctx.globalAlpha = p.opacity;
        var r = p.color[0], g = p.color[1], b = p.color[2];
        ctx.fillStyle = 'rgb('+r+','+g+','+b+')';
        ctx.beginPath();
        if (p.type === 'oval') { ctx.ellipse(0,0,p.size,p.size*0.55,0,0,Math.PI*2); }
        else if (p.type === 'teardrop') { ctx.moveTo(0,-p.size); ctx.bezierCurveTo(p.size*0.6,-p.size*0.4,p.size*0.6,p.size*0.4,0,p.size*0.6); ctx.bezierCurveTo(-p.size*0.6,p.size*0.4,-p.size*0.6,-p.size*0.4,0,-p.size); }
        else if (p.type === 'round') { ctx.ellipse(0,0,p.size*0.75,p.size*0.75,0,0,Math.PI*2); }
        else { ctx.moveTo(0,-p.size); ctx.quadraticCurveTo(p.size*0.9,0,0,p.size); ctx.quadraticCurveTo(-p.size*0.9,0,0,-p.size); }
        ctx.fill();
        ctx.globalAlpha = p.opacity * 0.18;
        ctx.strokeStyle = 'rgb('+(Math.max(r-40,0))+','+(Math.max(g-40,0))+','+(Math.max(b-40,0))+')';
        ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0,-p.size*0.65); ctx.lineTo(0,p.size*0.65); ctx.stroke();
        ctx.restore();
    }
    var rafId, lastTs = 0;
    function loop(ts) {
        if (window.__gardenVisualEffectsOff) {
            ctx.clearRect(0,0,gc.width,gc.height);
            rafId = requestAnimationFrame(loop);
            return;
        }
        var dt = Math.min((ts - lastTs) / 16.67, 3); lastTs = ts;
        ctx.clearRect(0,0,gc.width,gc.height);
        petals.forEach(function(p) {
            p.sway += p.swaySpd * dt; p.y += p.speedY * dt;
            p.x += (Math.sin(p.sway * Math.PI / 180) * p.swayAmp + p.speedX) * dt;
            p.angle += p.spin * dt;
            if (p.y > gc.height + 30) { var np = mkPetal(); np.y = -20; np.x = Math.random()*gc.width; Object.assign(p, np); }
            if (p.x < -30) p.x = gc.width + 10;
            if (p.x > gc.width + 30) p.x = -10;
            drawPetal(p);
        });
        rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) { cancelAnimationFrame(rafId); } else { lastTs = 0; rafId = requestAnimationFrame(loop); }
    });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();


/* --- Splash Romantico de Bienvenida con Control de Inactividad y Sesión Única --- */
(function() {
    const SPLASH_SEEN_KEY = 'carla_splash_seen';
    const SPLASH_LAST_ACTIVE_KEY = 'carla_splash_last_active';
    const SPLASH_INACTIVITY_LIMIT_MS = 20 * 60 * 1000; // 20 minutos de inactividad para reaparición

    // Funciones auxiliares de actividad de usuario
    function recordUserActivity() {
        try {
            localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(Date.now()));
        } catch (e) {}
    }

    let lastRecordedActivity = 0;
    function onUserActivityThrottled() {
        const now = Date.now();
        if (now - lastRecordedActivity > 10000) { // Throttling: máximo una vez cada 10s
            lastRecordedActivity = now;
            recordUserActivity();
        }
    }

    // Registrar actividad en eventos de interacción del usuario
    ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'].forEach(function(evt) {
        window.addEventListener(evt, onUserActivityThrottled, { passive: true });
    });

    // Helpers en window para depuración, demostración y reinicio manual
    window.resetGardenSplash = function() {
        try {
            localStorage.removeItem(SPLASH_SEEN_KEY);
            localStorage.removeItem(SPLASH_LAST_ACTIVE_KEY);
            sessionStorage.removeItem('carla_jardin_splash_seen_v1');
        } catch (e) {}
        window.location.reload();
    };

    window.simulateSplashInactivity = function() {
        try {
            const pastTime = Date.now() - (SPLASH_INACTIVITY_LIMIT_MS + 60000); // 21 minutos atrás
            localStorage.setItem(SPLASH_SEEN_KEY, String(pastTime));
            localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(pastTime));
        } catch (e) {}
        window.location.reload();
    };

    function initSplash() {
        const splashEl = document.getElementById('romantic-splash');
        if (!splashEl) return;

        const now = Date.now();
        let lastActive = 0;
        let splashSeen = null;
        try {
            lastActive = parseInt(localStorage.getItem(SPLASH_LAST_ACTIVE_KEY) || '0', 10);
            splashSeen = localStorage.getItem(SPLASH_SEEN_KEY);
        } catch (e) {}

        const urlParams = new URLSearchParams(window.location.search);
        const forceSplash = urlParams.get('splash') === '1' || urlParams.get('splash') === 'force';
        const currentHash = (window.location.hash || '').replace(/^#/, '').trim();
        const isHomeEntry = !currentHash || currentHash === 'inicio';
        const hasFormToast = Boolean(document.querySelector('.toast.is-visible'));
        const wasSuppressedInline = splashEl.getAttribute('data-suppressed') === 'true';

        // Determinar si el usuario ha estado inactivo más del límite (o si es primera visita)
        const isInactive = !lastActive || (now - lastActive) >= SPLASH_INACTIVITY_LIMIT_MS;

        // Debe suprimirse si:
        // 1. No se forzó expresamente por URL (?splash=1)
        // 2. Y (fue suprimido inline O hay toast de formulario O fue a sección profunda habiéndose visto O ya se vio y NO está inactivo)
        const shouldSuppress = !forceSplash && (
            wasSuppressedInline ||
            hasFormToast ||
            (!isHomeEntry && Boolean(splashSeen)) ||
            (Boolean(splashSeen) && !isInactive)
        );

        if (shouldSuppress) {
            splashEl.remove();
            recordUserActivity();
            return;
        }

        splashEl.style.removeProperty('display');
        try {
            localStorage.setItem(SPLASH_SEEN_KEY, String(now));
            localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(now));
            sessionStorage.setItem('carla_jardin_splash_seen_v1', 'true');
        } catch (e) {}

        const cardEl = splashEl.querySelector('.splash-card');
        const canvas = document.getElementById('splash-particle-canvas');
        let ctx = null;
        let particles = [];
        let animId = null;
        let isDismissed = false;
        let autoDismissTimer = null;

        if (canvas) {
            ctx = canvas.getContext('2d');
            function resizeCanvas() {
                if (!cardEl) return;
                const rect = cardEl.getBoundingClientRect();
                canvas.width = rect.width + 80;
                canvas.height = rect.height + 80;
            }
            resizeCanvas();
            window.addEventListener('resize', resizeCanvas);
        }

        // Crear enjambre de particulas de desintegracion (polvo de oro rosa, chispas y petalos)
        function triggerDisintegrationParticles() {
            if (!canvas || !ctx || !cardEl) return;
            const w = canvas.width;
            const h = canvas.height;
            const count = 160;
            const colors = [
                'rgba(240, 168, 185, ',
                'rgba(248, 203, 175, ',
                'rgba(215, 138, 155, ',
                'rgba(255, 235, 220, ',
                'rgba(255, 255, 255, '
            ];

            for (let i = 0; i < count; i++) {
                // Distribuir a lo largo de la tarjeta
                const startX = 40 + Math.random() * (w - 80);
                const startY = 40 + Math.random() * (h - 80);
                const angle = Math.random() * Math.PI * 2;
                const speed = 1.2 + Math.random() * 4.2;
                particles.push({
                    x: startX,
                    y: startY,
                    vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 1.5,
                    vy: Math.sin(angle) * speed - (1.2 + Math.random() * 2.8), // Flotan hacia arriba y afuera
                    size: 1.5 + Math.random() * 4.5,
                    color: colors[Math.floor(Math.random() * colors.length)],
                    alpha: 0.9 + Math.random() * 0.1,
                    decay: 0.008 + Math.random() * 0.016,
                    spin: (Math.random() - 0.5) * 0.1,
                    angle: Math.random() * Math.PI * 2,
                    shape: Math.random() > 0.65 ? 'star' : (Math.random() > 0.35 ? 'petal' : 'spark')
                });
            }

            function renderParticles() {
                ctx.clearRect(0, 0, w, h);
                let alive = 0;
                for (let i = 0; i < particles.length; i++) {
                    const p = particles[i];
                    if (p.alpha <= 0) continue;
                    alive++;
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vx *= 0.98;
                    p.vy *= 0.98;
                    p.angle += p.spin;
                    p.alpha -= p.decay;

                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.angle);
                    ctx.fillStyle = p.color + Math.max(0, p.alpha) + ')';
                    ctx.shadowColor = 'rgba(235, 140, 160, 0.8)';
                    ctx.shadowBlur = 8;

                    if (p.shape === 'star') {
                        ctx.beginPath();
                        ctx.moveTo(0, -p.size * 1.4);
                        ctx.lineTo(p.size * 0.4, -p.size * 0.4);
                        ctx.lineTo(p.size * 1.4, 0);
                        ctx.lineTo(p.size * 0.4, p.size * 0.4);
                        ctx.lineTo(0, p.size * 1.4);
                        ctx.lineTo(-p.size * 0.4, p.size * 0.4);
                        ctx.lineTo(-p.size * 1.4, 0);
                        ctx.lineTo(-p.size * 0.4, -p.size * 0.4);
                        ctx.closePath();
                        ctx.fill();
                    } else if (p.shape === 'petal') {
                        ctx.beginPath();
                        ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.7, 0, 0, Math.PI * 2);
                        ctx.fill();
                    } else {
                        ctx.beginPath();
                        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                }

                if (alive > 0) {
                    animId = requestAnimationFrame(renderParticles);
                }
            }
            renderParticles();
        }

        function dismissSplashWithDisintegration() {
            if (isDismissed) return;
            isDismissed = true;
            if (autoDismissTimer) {
                clearTimeout(autoDismissTimer);
                autoDismissTimer = null;
            }
            try {
                localStorage.setItem(SPLASH_SEEN_KEY, String(Date.now()));
                localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(Date.now()));
                sessionStorage.setItem('carla_jardin_splash_seen_v1', 'true');
            } catch (e) {}

            // Iniciar efecto de desintegracion
            splashEl.classList.add('is-disintegrating');
            triggerDisintegrationParticles();

            setTimeout(() => {
                splashEl.remove();
                if (animId) cancelAnimationFrame(animId);
            }, 1600);
        }

        // Efecto 3D Tilt interactivo al mover el ratón sobre la tarjeta Glassmorphism
        if (cardEl) {
            cardEl.addEventListener('mousemove', function(e) {
                const rect = cardEl.getBoundingClientRect();
                const x = e.clientX - rect.left - rect.width / 2;
                const y = e.clientY - rect.top - rect.height / 2;
                const tiltX = (y / (rect.height / 2)) * -6;
                const tiltY = (x / (rect.width / 2)) * 6;
                cardEl.style.transform = `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-2px)`;

                // Desplazar ligeramente las mariposas para efecto de paralaje vivo
                const bf1 = cardEl.querySelector('.bf-top-left');
                const bf2 = cardEl.querySelector('.bf-bottom-right');
                if (bf1) bf1.style.transform = `translate(${x * 0.04}px, ${y * 0.04}px) rotate(-18deg)`;
                if (bf2) bf2.style.transform = `translate(${x * -0.04}px, ${y * -0.04}px) rotate(24deg)`;
            });

            cardEl.addEventListener('mouseleave', function() {
                cardEl.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
                const bf1 = cardEl.querySelector('.bf-top-left');
                const bf2 = cardEl.querySelector('.bf-bottom-right');
                if (bf1) bf1.style.transform = 'rotate(-18deg)';
                if (bf2) bf2.style.transform = 'rotate(24deg)';
            });
        }

        const closeBtn = document.getElementById('splash-close');
        const enterBtn = document.getElementById('splash-enter');

        if (closeBtn) closeBtn.addEventListener('click', dismissSplashWithDisintegration);
        if (enterBtn) enterBtn.addEventListener('click', dismissSplashWithDisintegration);

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && !isDismissed) {
                dismissSplashWithDisintegration();
            }
        });

        // Activar el efecto de desintegracion a los 8 segundos (8000ms)
        autoDismissTimer = setTimeout(() => {
            dismissSplashWithDisintegration();
        }, 8000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSplash);
    } else {
        initSplash();
    }
})();

// ── Botón flotante de mensajes de amor ────────────────────────────────────────────
(function initLoveMessageBtn() {
    // Contenedor del popup
    const popup = document.createElement('div');
    popup.id = 'love-msg-popup';
    popup.setAttribute('role', 'status');
    popup.setAttribute('aria-live', 'polite');
    popup.setAttribute('aria-atomic', 'true');
    popup.hidden = true;
    popup.innerHTML = `
        <div class="love-msg-inner">
            <span class="love-msg-tag" id="love-msg-tag"></span>
            <p class="love-msg-text" id="love-msg-text"></p>
            <span class="love-msg-sig">— Adrián 💌</span>
        </div>
    `;
    document.body.appendChild(popup);

    // Botón flotante de mensajes de amor (dentro de floating-dock-right)
    let btn = document.getElementById('love-msg-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'love-msg-btn';
        btn.className = 'love-msg-btn';
        btn.setAttribute('aria-label', 'Recibir un mensaje de amor');
        btn.setAttribute('title', 'Mensaje de amor de Adrián');
        btn.innerHTML = `
            <span class="love-msg-icon" aria-hidden="true">💌</span>
            <span class="dock-tooltip" role="tooltip">Mensaje de amor</span>
        `;
        let dock = document.getElementById('floating-dock-right');
        if (!dock && document.body) {
            dock = document.createElement('div');
            dock.id = 'floating-dock-right';
            dock.className = 'floating-dock-right';
            dock.setAttribute('aria-label', 'Controles Flotantes del Jardín');
            document.body.appendChild(dock);
        }
        if (dock) {
            dock.appendChild(btn);
        }
    }

    const TAG_LABELS = {
        amor: '❤️ Amor',
        ternura: '🌸 Ternura',
        valor: '✨ Valor',
        fe: '🙏 Fe',
        motivacion: '🌟 Motivación',
        poetico: '🌙 Poesía',
        gracias: '🌺 Gratitud',
        especial: '💫 Especial',
        belleza: '🌹 Belleza',
        futuro: '🌈 Futuro',
        promesa: '💍 Promesa',
        admiracion: '⭐ Admiración',
        cotidiano: '☕ Cotidiano',
    };

    let hideTimer = null;

    btn.addEventListener('click', () => {
        const msg = getRandomMessage();
        const tagEl  = document.getElementById('love-msg-tag');
        const textEl = document.getElementById('love-msg-text');
        tagEl.textContent  = TAG_LABELS[msg.tag] || '💌 Mensaje';
        textEl.textContent = msg.text;

        // Reset animation
        popup.classList.remove('love-msg-show');
        popup.hidden = false;
        // Force reflow
        void popup.offsetWidth;
        popup.classList.add('love-msg-show');

        btn.classList.add('love-msg-btn-pop');
        setTimeout(() => btn.classList.remove('love-msg-btn-pop'), 400);

        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            popup.classList.remove('love-msg-show');
            popup.classList.add('love-msg-hide');
            setTimeout(() => {
                popup.hidden = true;
                popup.classList.remove('love-msg-hide');
            }, 500);
        }, 6500);
    });
})();

// Inicializar sistema de notas contextuales de Carla Lorena
initializeCornerNotes();

// Inicializar sistema de administración integral
initializeAdminSystem();

// Inicializar reproductor moderno y playlist interactiva
initializeEntertainmentPlayer();

// Inicializar cápsulas del tiempo y cartas selladas
initializeTimeCapsules();

// Inicializar Modo Libro de Recuerdos (Scrapbook) para Álbumes
function initializeScrapbookMode() {
    const toggleBtn = document.getElementById('toggle-scrapbook-view-btn');
    const albumsSection = document.querySelector('[data-screen="albumes"]');
    const btnText = document.getElementById('scrapbook-btn-text');
    if (!toggleBtn || !albumsSection) return;

    let isScrapbook = localStorage.getItem('carla_scrapbook_mode') === 'true';

    function applyMode() {
        albumsSection.classList.toggle('is-scrapbook-mode', isScrapbook);
        if (btnText) {
            btnText.textContent = isScrapbook ? 'Modo Cuadrícula Estándar' : 'Modo Libro Scrapbook';
        }
        toggleBtn.classList.toggle('is-active', isScrapbook);
    }

    applyMode();

    toggleBtn.addEventListener('click', () => {
        isScrapbook = !isScrapbook;
        localStorage.setItem('carla_scrapbook_mode', isScrapbook);
        applyMode();
    });
}
initializeScrapbookMode();

// ── Inicialización: Guía Completa del Sistema ────────────────────────
function initSystemGuide() {
    const guideTrigger = document.getElementById('btn-open-system-guide');
    const guideDialog = document.getElementById('system-guide-dialog');
    const closeGuideBtn = document.getElementById('btn-close-system-guide');
    const guideTabs = document.querySelectorAll('.guide-tab');
    const searchInput = document.getElementById('guide-search-input');
    const guideCards = document.querySelectorAll('.guide-item-card');

    if (!guideDialog) return;

    function openGuide() {
        playSoftChime(659.25);
        setTimeout(() => playSoftChime(880.00), 150);
        if (guideDialog instanceof HTMLDialogElement) {
            guideDialog.showModal();
        }
    }

    guideTrigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        openGuide();
    });

    closeGuideBtn?.addEventListener('click', () => {
        if (guideDialog instanceof HTMLDialogElement) {
            guideDialog.close();
        }
    });

    guideDialog.addEventListener('click', (e) => {
        if (e.target === guideDialog && guideDialog instanceof HTMLDialogElement) {
            guideDialog.close();
        }
    });

    // Pestañas temáticas
    guideTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.guideTab;
            guideTabs.forEach(t => {
                const isActive = t === tab;
                t.classList.toggle('is-active', isActive);
                t.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });

            document.querySelectorAll('.guide-pane').forEach(pane => {
                const isCurrent = pane.id === `guide-pane-${tabName}`;
                pane.classList.toggle('is-active', isCurrent);
                pane.hidden = !isCurrent;
            });

            playSoftChime(783.99);
        });
    });

    // Búsqueda interactiva en la guía
    searchInput?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) {
            guideCards.forEach(card => card.style.display = '');
            return;
        }

        // Mostrar todas las pestañas al buscar
        document.querySelectorAll('.guide-pane').forEach(p => p.hidden = false);

        guideCards.forEach(card => {
            const text = (card.innerText + ' ' + (card.dataset.keywords || '')).toLowerCase();
            card.style.display = text.includes(query) ? '' : 'none';
        });
    });
}

// ── Inicialización: El Florecer del Día (Daily Bloom) ─────────────────
const DAILY_BLOOM_QUOTES = [
    { text: "«Tu sonrisa es la flor más hermosa que jamás ha nacido en este jardín.»", flower: "Rosa Carmesí del Alba 🌹" },
    { text: "«No hay prisa en el alma que sabe florecer a su propio y perfecto ritmo, Carla.»", flower: "Camelia Blanca de Serenidad 🌺" },
    { text: "«Dondequiera que camines hoy, llevas contigo la luz noble que ilumina vidas.»", flower: "Jazmín de Primavera Dorada 🌼" },
    { text: "«Eres el refugio seguro donde los pensamientos descansan en paz absoluta.»", flower: "Lavanda Silvestre de Montaña 🪻" },
    { text: "«En cada latido hay un verso guardado que solo sabe pronunciar tu nombre.»", flower: "Orquídea Pura del Sentimiento 🤍" },
    { text: "«Que el día de hoy te recuerde lo profundamente admirada y querida que eres.»", flower: "Peonía Rosada de la Fortuna 🌸" },
    { text: "«El tiempo pasa en los relojes, pero en mi corazón tus recuerdos nunca envejecen.»", flower: "Loto Sagrado de la Trascendencia 🪷" }
];

function initDailyBloom() {
    const card = document.getElementById('daily-bloom-card');
    const quoteEl = document.getElementById('db-quote-text');
    const dateEl = document.getElementById('db-current-date');
    const flowerEl = document.getElementById('db-flower-type');
    const refreshBtn = document.getElementById('db-refresh-btn');

    if (!card || !quoteEl) return;

    const today = new Date();
    const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
    let currentIndex = dayOfYear % DAILY_BLOOM_QUOTES.length;

    function renderBloom(idx) {
        const item = DAILY_BLOOM_QUOTES[idx];
        quoteEl.style.opacity = '0';
        setTimeout(() => {
            quoteEl.textContent = item.text;
            if (flowerEl) flowerEl.textContent = `Flor del día: ${item.flower}`;
            if (dateEl) dateEl.textContent = today.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
            quoteEl.style.opacity = '1';
        }, 150);
    }

    renderBloom(currentIndex);

    refreshBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        currentIndex = (currentIndex + 1) % DAILY_BLOOM_QUOTES.length;
        renderBloom(currentIndex);
        playSoftChime(880.00);
        triggerHaptic([15, 20]);
    });
}

// ── Fondo Botánico Global Interactivo: Rosas, Girasoles, Tulipanes y Pétalos ──
function initGlobalInteractiveGardenBackground() {
    const canvas = document.getElementById('global-garden-interactive-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let flowers = [];

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        if (Array.isArray(flowers) && flowers.length > 0) {
            updateFlowerPositions();
        }
    }
    window.addEventListener('resize', resize);
    resize();

    // Estado del cursor para interactividad
    const mouse = {
        x: -1000,
        y: -1000,
        radius: 120,
        isDown: false
    };

    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });

    window.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) {
            mouse.x = e.touches[0].clientX;
            mouse.y = e.touches[0].clientY;
        }
    }, { passive: true });

    window.addEventListener('click', (e) => {
        // Al hacer clic, florece un destello de mini pétalos donde se clickeó
        burstPetalsAt(e.clientX, e.clientY);
    });

    // 1. Flores Estáticas Pegadas en el Fondo (Rosas, Girasoles, Tulipanes, Margaritas, Campanillas y Amapolas)
    // Se colocan en posiciones fijas armónicas (esquinas, márgenes laterales e inferiores) con tallo y hojas
    function createStaticFlowers() {
        const layout = [
            // Esquina superior izquierda
            { type: 'rose', relX: 0.05, relY: 0.14, size: 62, baseAngle: -0.15 },
            { type: 'tulip', relX: 0.13, relY: 0.22, size: 54, baseAngle: 0.2 },
            // Esquina superior derecha
            { type: 'bellflower', relX: 0.93, relY: 0.16, size: 56, baseAngle: 0.25 },
            { type: 'rose', relX: 0.86, relY: 0.24, size: 60, baseAngle: -0.2 },
            // Margen lateral izquierdo (medio)
            { type: 'poppy', relX: 0.05, relY: 0.48, size: 52, baseAngle: 0.1 },
            { type: 'daisy', relX: 0.09, relY: 0.62, size: 56, baseAngle: -0.15 },
            // Margen lateral derecho (medio)
            { type: 'sunflower', relX: 0.94, relY: 0.50, size: 68, baseAngle: -0.25 },
            { type: 'tulip', relX: 0.90, relY: 0.65, size: 52, baseAngle: 0.18 },
            // Borde inferior izquierdo
            { type: 'sunflower', relX: 0.07, relY: 0.85, size: 72, baseAngle: 0.12 },
            { type: 'rose', relX: 0.17, relY: 0.88, size: 60, baseAngle: -0.1 },
            { type: 'poppy', relX: 0.26, relY: 0.92, size: 48, baseAngle: 0.15 },
            // Borde inferior derecho
            { type: 'bellflower', relX: 0.80, relY: 0.89, size: 54, baseAngle: -0.2 },
            { type: 'tulip', relX: 0.89, relY: 0.86, size: 58, baseAngle: -0.15 },
            { type: 'daisy', relX: 0.95, relY: 0.82, size: 60, baseAngle: 0.25 }
        ];

        return layout.map((item, idx) => ({
            type: item.type,
            relX: item.relX,
            relY: item.relY,
            x: item.relX * width,
            y: item.relY * height,
            size: item.size,
            baseAngle: item.baseAngle,
            currentAngle: item.baseAngle,
            swaySpeed: 0.015 + (idx % 4) * 0.005,
            swayAmp: 0.06 + (idx % 3) * 0.02,
            phase: idx * 1.3,
            scale: 1,
            targetScale: 1,
            opacity: 0.95
        }));
    }

    flowers = createStaticFlowers();

    function updateFlowerPositions() {
        flowers.forEach((fl) => {
            fl.x = fl.relX * width;
            fl.y = fl.relY * height;
        });
    }

    // 2. Pétalos Flotantes Dinámicos
    const petalColors = [
        'rgba(244, 114, 182, ',  // Rosa pastel
        'rgba(251, 191, 36, ',   // Amarillo Girasol
        'rgba(236, 72, 153, ',   // Tulipán Magenta
        'rgba(192, 132, 252, ',  // Lavanda
        'rgba(254, 205, 211, '   // Peonía Suave
    ];

    const totalPetals = Math.max(35, Math.floor(window.innerWidth / 35));
    const petals = Array.from({ length: totalPetals }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 7 + Math.random() * 10,
        speedY: 0.6 + Math.random() * 1.1,
        speedX: -0.4 + Math.random() * 0.8,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.04,
        opacity: 0.35 + Math.random() * 0.45,
        color: petalColors[Math.floor(Math.random() * petalColors.length)],
        ratio: 0.45 + Math.random() * 0.25
    }));

    // Partículas interactivas por clic
    const burstParticles = [];
    function burstPetalsAt(bx, by) {
        for (let i = 0; i < 16; i++) {
            const angle = Math.random() * Math.PI * 2;
            const velocity = 2 + Math.random() * 4.5;
            burstParticles.push({
                x: bx,
                y: by,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,
                size: 6 + Math.random() * 8,
                color: petalColors[Math.floor(Math.random() * petalColors.length)],
                opacity: 0.95,
                decay: 0.02 + Math.random() * 0.02,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 0.1
            });
        }
    }

    // Dibujadores de Flores vectoriales fieles a la ilustración de referencia
    function drawStemAndLeaves(cx, cy, radius, heightOffset = 60, leafSide = 1) {
        ctx.save();
        ctx.strokeStyle = '#4b7c53';
        ctx.lineWidth = Math.max(2.5, radius * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx - 5 * leafSide, cy + heightOffset * 0.5, cx, cy + heightOffset);
        ctx.stroke();

        // Hoja verde orgánica
        ctx.fillStyle = '#5c9466';
        ctx.beginPath();
        const lx = cx + 8 * leafSide;
        const ly = cy + heightOffset * 0.45;
        ctx.ellipse(lx, ly, radius * 0.35, radius * 0.18, (Math.PI / 4) * leafSide, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 1. Rosa (Roja con pétalos elegantes)
    function drawRose(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawStemAndLeaves(cx, cy, radius, radius * 1.5, 1);

        const grad = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
        grad.addColorStop(0, '#f87171');
        grad.addColorStop(0.5, '#dc2626');
        grad.addColorStop(1, '#991b1b');

        // Pétalos externos curvados
        for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5;
            const px = cx + Math.cos(a) * (radius * 0.5);
            const py = cy + Math.sin(a) * (radius * 0.5);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(px, py, radius * 0.48, 0, Math.PI * 2);
            ctx.fill();
        }

        // Corona central
        ctx.fillStyle = '#b91c1c';
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI * 2) / 4 + Math.PI / 4;
            const px = cx + Math.cos(a) * (radius * 0.3);
            const py = cy + Math.sin(a) * (radius * 0.3);
            ctx.beginPath();
            ctx.arc(px, py, radius * 0.35, 0, Math.PI * 2);
            ctx.fill();
        }

        // Centro aterciopelado
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 2. Tulipán (Copa naranja/ámbar estilizada con dos hojas largas)
    function drawTulip(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;

        // Tallo y hojas dobles alargadas de tulipán
        ctx.fillStyle = '#48815b';
        ctx.beginPath();
        ctx.ellipse(cx - radius * 0.35, cy + radius * 0.6, radius * 0.22, radius * 0.7, -Math.PI / 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + radius * 0.35, cy + radius * 0.6, radius * 0.22, radius * 0.7, Math.PI / 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#3e6f4e';
        ctx.lineWidth = radius * 0.09;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + radius * 1.5);
        ctx.stroke();

        // Copa de pétalos tulipán
        const tulipGrad = ctx.createLinearGradient(cx, cy - radius * 0.8, cx, cy + radius * 0.6);
        tulipGrad.addColorStop(0, '#f87171');
        tulipGrad.addColorStop(0.5, '#ef4444');
        tulipGrad.addColorStop(1, '#991b1b');

        // Pétalos laterales
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.ellipse(cx - radius * 0.28, cy - radius * 0.1, radius * 0.35, radius * 0.65, -Math.PI / 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(cx + radius * 0.28, cy - radius * 0.1, radius * 0.35, radius * 0.65, Math.PI / 10, 0, Math.PI * 2);
        ctx.fill();

        // Pétalo frontal
        ctx.fillStyle = tulipGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy - radius * 0.05, radius * 0.42, radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 3. Girasol (Corona dorada con centro de semillas oscuro)
    function drawSunflower(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawStemAndLeaves(cx, cy, radius, radius * 1.6, -1);

        const petalCount = 14;
        const petalLen = radius * 0.85;
        const petalWid = radius * 0.28;

        ctx.fillStyle = '#fbbf24';
        for (let i = 0; i < petalCount; i++) {
            const a = (i * Math.PI * 2) / petalCount;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.ellipse(petalLen * 0.55, 0, petalLen * 0.5, petalWid * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Corona interior ámbar
        ctx.fillStyle = '#f59e0b';
        for (let i = 0; i < petalCount; i++) {
            const a = (i * Math.PI * 2) / petalCount + (Math.PI / petalCount);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.ellipse(petalLen * 0.45, 0, petalLen * 0.38, petalWid * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Disco central
        const seedGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius * 0.38);
        seedGrad.addColorStop(0, '#542c13');
        seedGrad.addColorStop(0.8, '#3d1d09');
        seedGrad.addColorStop(1, '#220e03');
        ctx.fillStyle = seedGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.38, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 4. Margarita (Pétalos blancos/crema con botón dorado central)
    function drawDaisy(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawStemAndLeaves(cx, cy, radius, radius * 1.4, 1);

        const petalCount = 16;
        const petalLen = radius * 0.82;
        const petalWid = radius * 0.24;

        ctx.fillStyle = '#fffdfa';
        ctx.shadowColor = 'rgba(215, 185, 175, 0.3)';
        ctx.shadowBlur = 4;
        for (let i = 0; i < petalCount; i++) {
            const a = (i * Math.PI * 2) / petalCount;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.ellipse(petalLen * 0.55, 0, petalLen * 0.5, petalWid * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.shadowColor = 'transparent';

        // Centro botón amarillo dorado
        const centerGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius * 0.32);
        centerGrad.addColorStop(0, '#fef08a');
        centerGrad.addColorStop(0.8, '#eab308');
        centerGrad.addColorStop(1, '#ca8a04');
        ctx.fillStyle = centerGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.32, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 5. Campanilla (Flores violeta lavanda)
    function drawBellflower(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawStemAndLeaves(cx, cy, radius, radius * 1.5, -1);

        const bellGrad = ctx.createLinearGradient(cx, cy - radius * 0.6, cx, cy + radius * 0.5);
        bellGrad.addColorStop(0, '#c084fc');
        bellGrad.addColorStop(0.6, '#9333ea');
        bellGrad.addColorStop(1, '#6b21a8');

        // Flor campanilla superior
        for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
            ctx.fillStyle = bellGrad;
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(a) * radius * 0.38, cy + Math.sin(a) * radius * 0.38, radius * 0.25, radius * 0.4, a, 0, Math.PI * 2);
            ctx.fill();
        }
        // Centro estambre
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // 6. Amapola (Rojo intenso con centro oscuro)
    function drawPoppy(cx, cy, radius, opacity) {
        ctx.save();
        ctx.globalAlpha = opacity;
        drawStemAndLeaves(cx, cy, radius, radius * 1.4, 1);

        // 4 grandes pétalos escarlata
        ctx.fillStyle = '#ef4444';
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI * 2) / 4 + Math.PI / 8;
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(a) * radius * 0.32, cy + Math.sin(a) * radius * 0.32, radius * 0.45, radius * 0.4, a, 0, Math.PI * 2);
            ctx.fill();
        }

        // Centro negro característico
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.22, 0, Math.PI * 2);
        ctx.fill();

        // Anillo de polen
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
    }

    // Bucle principal de animación a 60 FPS
    let time = 0;
    function animate() {
        ctx.clearRect(0, 0, width, height);
        time += 0.02;

        // 1. Renderizado de Flores Estáticas Pegadas al Fondo (con balanceo natural por brisa y mouse)
        flowers.forEach((fl) => {
            // Balanceo armónico orgánico simulando el viento en el tallo
            const naturalSway = Math.sin(time * 1.5 + fl.phase) * fl.swayAmp;
            
            // Interacción con el cursor (al acercar el ratón, se balancea y respira suavemente en su sitio)
            const dx = mouse.x - fl.x;
            const dy = mouse.y - fl.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            let mouseSway = 0;
            if (dist < mouse.radius) {
                const influence = (mouse.radius - dist) / mouse.radius;
                mouseSway = (dx > 0 ? -1 : 1) * influence * 0.18;
                fl.targetScale = 1.15;
            } else {
                fl.targetScale = 1.0;
            }

            fl.scale += (fl.targetScale - fl.scale) * 0.08;
            fl.currentAngle = fl.baseAngle + naturalSway + mouseSway;

            ctx.save();
            ctx.translate(fl.x, fl.y);
            ctx.rotate(fl.currentAngle);
            ctx.scale(fl.scale, fl.scale);

            if (fl.type === 'rose') {
                drawRose(0, 0, fl.size, fl.opacity);
            } else if (fl.type === 'sunflower') {
                drawSunflower(0, 0, fl.size, fl.opacity);
            } else if (fl.type === 'tulip') {
                drawTulip(0, 0, fl.size, fl.opacity);
            } else if (fl.type === 'daisy') {
                drawDaisy(0, 0, fl.size, fl.opacity);
            } else if (fl.type === 'bellflower') {
                drawBellflower(0, 0, fl.size, fl.opacity);
            } else if (fl.type === 'poppy') {
                drawPoppy(0, 0, fl.size, fl.opacity);
            }

            ctx.restore();
        });

        // 2. Renderizado de Pétalos Flotantes
        petals.forEach((p) => {
            p.y += p.speedY;
            p.x += Math.sin(p.angle) * 0.6 + p.speedX;
            p.angle += p.spin;

            // Brisa con el cursor
            const pdx = mouse.x - p.x;
            const pdy = mouse.y - p.y;
            const pdist = Math.sqrt(pdx * pdx + pdy * pdy);
            if (pdist < 80) {
                p.x -= (pdx / pdist) * 2.8;
                p.y -= (pdy / pdist) * 2.8;
            }

            if (p.y > height + 20) {
                p.y = -20;
                p.x = Math.random() * width;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = `${p.color}${p.opacity})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * p.ratio, Math.PI / 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // 3. Explosión de Pétalos por clic interactivo
        for (let i = burstParticles.length - 1; i >= 0; i--) {
            const bp = burstParticles[i];
            bp.x += bp.vx;
            bp.y += bp.vy;
            bp.vx *= 0.94;
            bp.vy *= 0.94;
            bp.angle += bp.spin;
            bp.opacity -= bp.decay;

            if (bp.opacity <= 0) {
                burstParticles.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.translate(bp.x, bp.y);
            ctx.rotate(bp.angle);
            ctx.fillStyle = `${bp.color}${bp.opacity})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, bp.size, bp.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        requestAnimationFrame(animate);
    }

    animate();
}

// ── MOTOR DE ANIMACIONES PROFESIONALES: TILT 3D, RESORTE Y RIPPLE ──
function initButtonRipples() {
    document.addEventListener('pointerdown', (e) => {
        const btn = e.target.closest('.button, .nav-passport-btn, .db-refresh-btn');
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        btn.style.setProperty('--ripple-x', `${x}px`);
        btn.style.setProperty('--ripple-y', `${y}px`);
        btn.classList.remove('ripple-active');
        void btn.offsetWidth; // Reflow for restart
        btn.classList.add('ripple-active');
        setTimeout(() => {
            btn.classList.remove('ripple-active');
        }, 600);
    });
}

function initTiltAndSpringPhysics() {
    const cards = document.querySelectorAll('.space-card, .botanical-hero-card, .daily-bloom-card, .enchanted-frame');
    cards.forEach((card) => {
        let isHovered = false;
        let rAF = null;
        let mouseX = 0, mouseY = 0;
        let currRotX = 0, currRotY = 0;

        card.addEventListener('pointerenter', () => {
            isHovered = true;
        });

        card.addEventListener('pointermove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;

            mouseX = ((y - centerY) / centerY) * -7; // max -7deg to 7deg
            mouseY = ((x - centerX) / centerX) * 7;

            if (!rAF) {
                rAF = requestAnimationFrame(updateTilt);
            }
        });

        card.addEventListener('pointerleave', () => {
            isHovered = false;
            mouseX = 0;
            mouseY = 0;
            if (!rAF) {
                rAF = requestAnimationFrame(updateTilt);
            }
        });

        function updateTilt() {
            currRotX += (mouseX - currRotX) * 0.12;
            currRotY += (mouseY - currRotY) * 0.12;

            card.style.transform = `perspective(1000px) rotateX(${currRotX.toFixed(2)}deg) rotateY(${currRotY.toFixed(2)}deg) translateZ(0)`;

            if (isHovered || Math.abs(currRotX) > 0.05 || Math.abs(currRotY) > 0.05) {
                rAF = requestAnimationFrame(updateTilt);
            } else {
                card.style.transform = '';
                rAF = null;
            }
        }
    });
}


// ── Estados Efímeros 24h Estilo WhatsApp con Autoajuste Inteligente ──────────
function initGardenStatuses24h() {
    const section = document.getElementById('home-statuses-section');
    const strip = document.getElementById('home-statuses-strip');
    if (!section || !strip) return;

    const isAdmin = section.dataset.isAdmin === '1';
    const countPill = document.getElementById('home-statuses-count-pill');
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    // Elementos del Modal de Subida (Admin)
    const uploadDialog = document.getElementById('garden-status-upload-dialog');
    const uploadForm = document.getElementById('garden-status-upload-form');
    const fileInput = document.getElementById('status-upload-input');
    const uploadAuthorInput = document.getElementById('status-upload-author');
    const captionInput = document.getElementById('status-upload-caption');
    const captionCounter = document.getElementById('status-caption-counter');
    const emptyDropzone = document.getElementById('status-dropzone-empty');
    const previewStage = document.getElementById('status-live-preview-stage');
    const previewBlurBg = document.getElementById('status-preview-blur-bg');
    const previewMainImg = document.getElementById('status-preview-main-img');
    const previewMainVideo = document.getElementById('status-preview-main-video');
    const previewCountBadge = document.getElementById('status-preview-count-badge');
    const btnChangeMedia = document.getElementById('btn-change-preview-media');
    const submitBtn = document.getElementById('btn-submit-status-upload');
    const modeTabs = document.querySelectorAll('.status-mode-tab');
    const uploadDropzone = document.getElementById('status-upload-dropzone');
    const uploadAudioZone = document.getElementById('status-upload-audio-zone');
    const previewStickersLayer = document.getElementById('status-preview-stickers-layer');
    const audioStickersLayer = document.getElementById('status-audio-stickers-layer');
    const btnUploadSticker = document.getElementById('btn-status-upload-sticker');
    const btnUploadRec = document.getElementById('btn-status-upload-rec');
    const btnUploadRecStop = document.getElementById('btn-status-upload-rec-stop');
    const uploadVoiceTimer = document.getElementById('status-upload-voice-timer');
    const uploadAudioFile = document.getElementById('status-upload-audio-file');
    const uploadAudioPlayerWrap = document.getElementById('status-upload-audio-player-wrap');
    const statusAudioTitle = document.getElementById('status-audio-state-title');

    let uploadMode = 'media'; // 'media' | 'audio'
    let uploadAudioPayload = null; // { file, durationSec, objectUrl }
    let uploadStickers = []; // [{ url, alt, x, y, scale }]

    // Elementos del Visor estilo WhatsApp
    const viewerDialog = document.getElementById('garden-status-viewer-dialog');
    const progressTrack = document.getElementById('status-viewer-progress-track');
    const viewerAvatar = document.getElementById('status-viewer-avatar');
    const viewerAuthorName = document.getElementById('status-viewer-author-name');
    const viewerPresence = document.getElementById('status-viewer-presence');
    const viewerTime = document.getElementById('status-viewer-time');
    const viewerBackdrop = document.getElementById('status-viewer-backdrop-blur');
    const viewerPhoto = document.getElementById('status-viewer-main-photo');
    const viewerVideo = document.getElementById('status-viewer-main-video');
    const viewerAudioStage = document.getElementById('status-viewer-audio-stage');
    const viewerAudioPlayerMount = document.getElementById('status-viewer-audio-player-mount');
    const viewerStickersLayer = document.getElementById('status-viewer-stickers-layer');
    const viewerCaption = document.getElementById('status-viewer-caption');
    const viewerFooter = document.getElementById('status-viewer-footer');
    const btnPause = document.getElementById('btn-status-viewer-pause');
    const btnDeleteInViewer = document.getElementById('btn-status-viewer-delete');
    const btnCloseViewer = document.getElementById('btn-status-viewer-close');
    const btnPrev = document.getElementById('btn-status-prev');
    const btnNext = document.getElementById('btn-status-next');

    // Elementos de Comentarios del Visor
    const btnToggleComments = document.getElementById('btn-toggle-status-comments');
    const viewerCommentsCount = document.getElementById('status-viewer-comments-count');
    const commentsDrawer = document.getElementById('status-comments-drawer');
    const btnCloseComments = document.getElementById('btn-close-status-comments');
    const commentsList = document.getElementById('status-comments-list');
    const commentForm = document.getElementById('status-comment-form');
    const commentAuthorInput = document.getElementById('status-comment-author');
    const commentBodyInput = document.getElementById('status-comment-body');
    const commentSubmitBtn = document.getElementById('btn-submit-status-comment');
    const commentFeedback = document.getElementById('status-comment-feedback');
    const commentCharCounter = document.getElementById('status-comment-char-counter');
    const btnStatusChatSticker = document.getElementById('btn-status-chat-sticker');
    const btnStatusChatVoice = document.getElementById('btn-status-chat-voice');
    const composerPillEl = document.getElementById('status-composer-pill');
    const statusVoiceRecBar = document.getElementById('status-voice-recording-bar');
    const statusChatVoiceTimer = document.getElementById('status-chat-voice-timer');
    const btnStatusVoiceCancel = document.getElementById('btn-status-voice-cancel');
    const btnStatusVoiceSend = document.getElementById('btn-status-voice-send');
    const chatPresence = document.getElementById('status-chat-presence');
    const replyPreview = document.getElementById('status-reply-preview');
    const replyAuthorEl = document.getElementById('status-reply-author');
    const replySnippetEl = document.getElementById('status-reply-snippet');
    const btnCancelReply = document.getElementById('btn-cancel-reply');
    const editBanner = document.getElementById('status-edit-banner');
    const btnCancelEdit = document.getElementById('btn-cancel-edit');
    const emojiPickerEl = document.getElementById('garden-emoji-picker');
    const emojiSearchEl = document.getElementById('garden-emoji-search');
    const emojiTabsEl = document.getElementById('garden-emoji-tabs');
    const emojiGridEl = document.getElementById('garden-emoji-grid');
    const guestChip = document.getElementById('status-guest-chip');
    const guestChipName = document.getElementById('status-guest-chip-name');
    const btnEditGuestName = document.getElementById('btn-edit-guest-name');

    const STORY_DURATION_MS = 6000; // 6 segundos por estado
    let isCommentsOpen = false;
    let chatPollTimer = null;
    let replyingToCommentId = null;
    let editingCommentId = null;
    let activeEmojiTargetInput = null;
    let currentIndex = 0;
    let isPaused = false;
    let progressPct = 0;
    let rafId = null;
    let lastTick = 0;

    const emptyMsg = document.getElementById('home-statuses-empty-msg');

    function getActiveCards() {
        return Array.from(strip.querySelectorAll('.status-active-item'));
    }

    function syncSectionVisibility() {
        const now = Date.now();
        getActiveCards().forEach((card) => {
            const exp = Date.parse(card.dataset.expiresAt || '');
            if (!Number.isNaN(exp) && exp <= now) {
                card.remove();
            }
        });

        const remainingCards = getActiveCards();
        const count = remainingCards.length;
        if (countPill) {
            countPill.textContent = `${count} ${count === 1 ? 'estado activo' : 'estados activos'}`;
        }

        if (emptyMsg) {
            emptyMsg.hidden = count > 0;
        }
        section.hidden = false;
    }

    // Construir HTML de una tarjeta de estado recién subida (Foto, Video o Audio + Stickers)
    function createStatusCardElement(st) {
        const article = document.createElement('article');
        article.className = `status-story-card status-active-item ${(st.media_type || 'image') === 'audio' ? 'is-audio-status' : ''}`;
        article.setAttribute('role', 'button');
        article.setAttribute('tabindex', '0');
        article.dataset.statusId = st.id;
        article.dataset.imageUrl = st.image_url;
        article.dataset.mediaType = st.media_type || 'image';
        article.dataset.audioDuration = String(st.audio_duration || 0);
        article.dataset.stickers = JSON.stringify(Array.isArray(st.sticker_overlays) ? st.sticker_overlays : []);
        article.dataset.caption = st.caption || '';
        article.dataset.timeAgo = st.time_ago || 'Justo ahora';
        article.dataset.remaining = st.remaining_label || '24h';
        article.dataset.expiresAt = st.expires_at_iso || '';
        article.dataset.commentsCount = String(st.comments_count ?? 0);
        article.dataset.authorName = st.display_author || st.author_name || 'Carla Lorena';
        article.dataset.isGuest = st.is_guest ? '1' : '0';
        article.setAttribute('aria-label', `Ver estado de ${article.dataset.authorName}: ${st.caption || 'Instante del jardín'}`);

        const safeCaption = (st.caption || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        const mediaType = st.media_type || 'image';
        const isVideo = mediaType === 'video';
        const isAudio = mediaType === 'audio';
        const overlays = Array.isArray(st.sticker_overlays) ? st.sticker_overlays : [];
        const stickersHtml = overlays.length > 0
            ? `<div class="status-card-stickers-layer" aria-hidden="true">${overlays.map((o) => `<img class="status-placed-sticker" src="${o.url}" alt="" style="left:${o.x ?? 50}%;top:${o.y ?? 50}%;transform:translate(-50%,-50%) scale(${o.scale ?? 1});">`).join('')}</div>`
            : '';

        article.innerHTML = `
            ${isVideo ? `
                <div class="status-card-bg-blur status-video-bg-blur">
                    <video src="${st.image_url}" muted loop playsinline></video>
                </div>
                <video class="status-card-img status-card-video" src="${st.image_url}" muted loop playsinline></video>
                <span class="status-video-indicator-badge">🎬 Video</span>
            ` : (isAudio ? `
                <div class="status-card-audio-stage">
                    <div class="status-card-audio-disc" aria-hidden="true">🎤</div>
                    <div class="status-card-audio-waves" aria-hidden="true">
                        <span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <span class="status-video-indicator-badge">🎧 Nota de Voz</span>
                </div>
            ` : `
                <div class="status-card-bg-blur" style="background-image: url('${st.image_url}');"></div>
                <img class="status-card-img" src="${st.image_url}" alt="${safeCaption || 'Estado del jardín'}" loading="lazy">
            `)}
            ${stickersHtml}
            <div class="status-card-shade"></div>
            <div class="status-card-top">
                <span class="status-ring-avatar" aria-hidden="true">
                    <span class="status-ring-inner">🌹</span>
                </span>
                <span class="status-ttl-badge" title="Desaparece automáticamente a las 24 horas">⏳ ${st.remaining_label || '24h'}</span>
                ${isAdmin ? `<button type="button" class="status-card-delete-btn" data-delete-status="${st.id}" title="Eliminar este estado" aria-label="Eliminar estado">✕</button>` : ''}
            </div>
            <div class="status-card-bottom">
                <span class="status-card-author-tag">${st.is_guest ? '🌸 ' : '🌹 '}${st.display_author || st.author_name || 'Carla Lorena'}</span>
                ${safeCaption ? `<p class="status-card-caption">${safeCaption}</p>` : ''}
                <div class="status-card-meta-row">
                    <span class="status-card-time">${st.time_ago || 'Justo ahora'}</span>
                    <span class="status-card-comments-pill" ${(st.comments_count ?? 0) > 0 ? '' : 'hidden'}>
                        💬 <span class="status-card-comments-num">${st.comments_count ?? 0}</span>
                    </span>
                </div>
            </div>
        `;
        return article;
    }

    function renderUploadStickerLayers() {
        [previewStickersLayer, audioStickersLayer].forEach((layer) => {
            if (!layer) return;
            layer.innerHTML = '';
            uploadStickers.forEach((st, idx) => {
                const img = document.createElement('img');
                img.className = 'status-placed-sticker is-editable';
                img.src = st.url;
                img.alt = st.alt || 'Sticker';
                img.title = 'Clic para quitar este sticker';
                img.style.left = `${st.x}%`;
                img.style.top = `${st.y}%`;
                img.style.transform = `translate(-50%, -50%) scale(${st.scale || 1})`;
                img.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    uploadStickers.splice(idx, 1);
                    renderUploadStickerLayers();
                });
                layer.appendChild(img);
            });
        });
    }

    function switchStatusUploadMode(mode) {
        uploadMode = mode === 'audio' ? 'audio' : 'media';
        modeTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.statusMode === uploadMode));
        if (uploadDropzone) uploadDropzone.hidden = uploadMode === 'audio';
        if (uploadAudioZone) uploadAudioZone.hidden = uploadMode !== 'audio';
    }

    modeTabs.forEach((tab) => {
        tab.addEventListener('click', () => switchStatusUploadMode(tab.dataset.statusMode));
    });

    const uploadVoiceRecorder = createVoiceRecorderController({
        onTimer: (sec) => {
            if (uploadVoiceTimer) uploadVoiceTimer.textContent = formatAudioSeconds(sec);
        },
        onStateChange: (recording) => {
            if (btnUploadRec) btnUploadRec.hidden = recording;
            if (btnUploadRecStop) btnUploadRecStop.hidden = !recording;
            if (statusAudioTitle && recording) statusAudioTitle.textContent = 'Grabando tu nota de voz...';
        },
        onError: (msg) => alert(msg),
    });

    btnUploadRec?.addEventListener('click', () => {
        uploadVoiceRecorder.start();
    });

    btnUploadRecStop?.addEventListener('click', async () => {
        const res = await uploadVoiceRecorder.stop();
        if (!res) return;
        uploadAudioPayload = res;
        if (statusAudioTitle) statusAudioTitle.textContent = `🎧 Nota lista (${formatAudioSeconds(res.durationSec)})`;
        if (uploadAudioPlayerWrap) {
            uploadAudioPlayerWrap.innerHTML = '';
            uploadAudioPlayerWrap.appendChild(buildWhatsAppAudioBubble({ src: res.objectUrl, durationSec: res.durationSec, variant: 'status' }));
            uploadAudioPlayerWrap.hidden = false;
        }
    });

    uploadAudioFile?.addEventListener('change', () => {
        const f = uploadAudioFile.files?.[0];
        if (!f) return;
        const url = URL.createObjectURL(f);
        uploadAudioPayload = { file: f, durationSec: 0, objectUrl: url };
        if (statusAudioTitle) statusAudioTitle.textContent = `🎵 ${f.name}`;
        if (uploadAudioPlayerWrap) {
            uploadAudioPlayerWrap.innerHTML = '';
            uploadAudioPlayerWrap.appendChild(buildWhatsAppAudioBubble({ src: url, durationSec: 0, variant: 'status' }));
            uploadAudioPlayerWrap.hidden = false;
        }
    });

    btnUploadSticker?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStickerPicker({
            triggerBtn: btnUploadSticker,
            onSelect: (st) => {
                if (uploadStickers.length >= 8) {
                    uploadStickers.shift();
                }
                const offset = uploadStickers.length;
                const presets = [
                    { x: 78, y: 22 },
                    { x: 22, y: 24 },
                    { x: 76, y: 74 },
                    { x: 24, y: 74 },
                    { x: 50, y: 20 },
                    { x: 50, y: 78 },
                    { x: 35, y: 45 },
                    { x: 65, y: 45 },
                ];
                const pos = presets[offset % presets.length];
                uploadStickers.push({ url: st.url, alt: st.label, x: pos.x, y: pos.y, scale: 1.0 });
                renderUploadStickerLayers();
            },
        });
    });

    // Abrir modal de subida (Admin / Invitado)
    function openUploadModal() {
        if (!uploadDialog) return;
        uploadForm?.reset();
        uploadAudioPayload = null;
        uploadStickers = [];
        renderUploadStickerLayers();
        switchStatusUploadMode('media');
        if (uploadVoiceTimer) uploadVoiceTimer.textContent = '0:00';
        if (uploadAudioPlayerWrap) {
            uploadAudioPlayerWrap.innerHTML = '';
            uploadAudioPlayerWrap.hidden = true;
        }
        if (statusAudioTitle) statusAudioTitle.textContent = 'Graba una nota de voz para tu estado (24h)';
        if (emptyDropzone) emptyDropzone.hidden = false;
        if (previewStage) previewStage.hidden = true;
        if (uploadAuthorInput && !uploadAuthorInput.value.trim()) {
            const savedGuestName = localStorage.getItem('garden_status_guest_author') || '';
            if (savedGuestName) uploadAuthorInput.value = savedGuestName;
        }
        if (typeof uploadDialog.showModal === 'function') {
            uploadDialog.showModal();
        } else {
            uploadDialog.setAttribute('open', '');
        }
    }

    function closeUploadModal() {
        closeStickerPicker();
        if (uploadVoiceRecorder.isRecording()) uploadVoiceRecorder.cancel();
        if (!uploadDialog) return;
        if (typeof uploadDialog.close === 'function') {
            uploadDialog.close();
        } else {
            uploadDialog.removeAttribute('open');
        }
    }

    document.getElementById('btn-open-status-uploader')?.addEventListener('click', openUploadModal);
    document.getElementById('btn-header-add-status')?.addEventListener('click', openUploadModal);
    document.getElementById('btn-close-status-upload')?.addEventListener('click', closeUploadModal);
    document.getElementById('btn-cancel-status-upload')?.addEventListener('click', closeUploadModal);

    // Contador de caracteres de la leyenda
    captionInput?.addEventListener('input', () => {
        if (captionCounter) {
            captionCounter.textContent = `${captionInput.value.length} / 280`;
        }
    });

    // Emojis rápidos para el estado
    document.querySelectorAll('.btn-quick-emoji').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (captionInput) {
                captionInput.value += btn.dataset.emoji || '';
                captionInput.focus();
                if (captionCounter) {
                    captionCounter.textContent = `${captionInput.value.length} / 280`;
                }
            }
        });
    });

    btnChangeMedia?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileInput?.click();
    });

    // Vista previa con Autoajuste Inteligente Dual al elegir imagen o video
    fileInput?.addEventListener('change', () => {
        const files = fileInput.files;
        if (!files || files.length === 0) {
            if (emptyDropzone) emptyDropzone.hidden = false;
            if (previewStage) previewStage.hidden = true;
            return;
        }
        const firstFile = files[0];
        const isVideo = firstFile.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(firstFile.name);
        const objectUrl = URL.createObjectURL(firstFile);

        if (isVideo) {
            if (previewMainImg) previewMainImg.style.display = 'none';
            if (previewMainVideo) {
                previewMainVideo.src = objectUrl;
                previewMainVideo.style.display = 'block';
                previewMainVideo.play().catch(() => {});
            }
            if (previewBlurBg) {
                previewBlurBg.style.backgroundImage = 'none';
                previewBlurBg.style.backgroundColor = '#18040a';
            }
            if (previewCountBadge) {
                previewCountBadge.textContent = '🎬 Video listo · Autoajuste WhatsApp activo';
            }
        } else {
            if (previewMainVideo) {
                previewMainVideo.pause();
                previewMainVideo.src = '';
                previewMainVideo.style.display = 'none';
            }
            if (previewMainImg) {
                previewMainImg.src = objectUrl;
                previewMainImg.style.display = 'block';
            }
            if (previewBlurBg) {
                previewBlurBg.style.backgroundImage = `url('${objectUrl}')`;
            }
            if (previewCountBadge) {
                previewCountBadge.textContent = files.length === 1
                    ? '✨ Autoajuste inteligente activo · Dura 24h'
                    : `✨ ${files.length} fotos seleccionadas · Autoajuste activo`;
            }
        }

        if (emptyDropzone) emptyDropzone.hidden = true;
        if (previewStage) previewStage.hidden = false;
    });

    // Subir estado por AJAX (Foto, Video o Audio + Stickers) y agregarlo al instante
    uploadForm?.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData();
        if (uploadMode === 'audio') {
            if (!uploadAudioPayload?.file) {
                alert('Graba una nota de voz o selecciona un archivo de audio primero.');
                return;
            }
            formData.append('audio', uploadAudioPayload.file);
            if (uploadAudioPayload.durationSec > 0) {
                formData.append('audio_duration', String(uploadAudioPayload.durationSec));
            }
        } else {
            if (!fileInput?.files?.length) {
                alert('Selecciona al menos una foto o video primero.');
                return;
            }
            Array.from(fileInput.files).forEach((f) => formData.append('images[]', f));
        }

        if (uploadStickers.length > 0) {
            formData.append('sticker_overlays', JSON.stringify(uploadStickers));
        }

        if (uploadAuthorInput) {
            const guestName = uploadAuthorInput.value.trim();
            if (!guestName) return;
            localStorage.setItem('garden_status_guest_author', guestName);
            formData.append('author_name', guestName);
        }
        if (captionInput?.value?.trim()) {
            formData.append('caption', captionInput.value.trim());
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Publicando estado...';
        }

        try {
            const uploadEndpoint = isAdmin ? '/admin/garden-statuses' : '/garden-statuses';
            const res = await fetch(uploadEndpoint, {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json'
                },
                body: formData
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data.statuses)) {
                data.statuses.forEach((st) => {
                    const cardEl = createStatusCardElement(st);
                    strip.appendChild(cardEl);
                });
                syncSectionVisibility();
                closeUploadModal();
            } else if (data?.message) {
                alert(data.message);
            }
        } catch (err) {
            console.error('Error al publicar estado:', err);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = '✨ Publicar por 24 horas';
            }
        }
    });

    // Eliminar un estado
    async function deleteStatusById(statusId) {
        if (!statusId) return;
        try {
            const res = await fetch(`/admin/garden-statuses/${statusId}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json'
                }
            });
            if (res.ok) {
                const targetCard = strip.querySelector(`.status-active-item[data-status-id="${statusId}"]`);
                targetCard?.remove();
                syncSectionVisibility();

                if (viewerDialog?.open) {
                    const cards = getActiveCards();
                    if (cards.length === 0) {
                        closeStatusViewer();
                    } else {
                        if (currentIndex >= cards.length) currentIndex = cards.length - 1;
                        renderViewerSlide(currentIndex);
                    }
                }
            }
        } catch (err) {
            console.error('Error al eliminar estado:', err);
        }
    }

    // ── VISOR DE ESTADOS ESTILO WHATSAPP ──
    function stopViewerLoop() {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    function updateProgressBarsUI() {
        if (!progressTrack) return;
        const fills = progressTrack.querySelectorAll('.status-progress-fill');
        fills.forEach((fill, idx) => {
            if (idx < currentIndex) {
                fill.style.width = '100%';
            } else if (idx > currentIndex) {
                fill.style.width = '0%';
            } else {
                fill.style.width = `${Math.min(100, Math.max(0, progressPct))}%`;
            }
        });
    }

    function viewerTick(ts) {
        if (!viewerDialog?.open) {
            stopViewerLoop();
            return;
        }
        if (!lastTick) lastTick = ts;
        const dt = ts - lastTick;
        lastTick = ts;

        if (!isPaused) {
            progressPct += (dt / STORY_DURATION_MS) * 100;
            updateProgressBarsUI();
            if (progressPct >= 100) {
                goNextSlide();
                return;
            }
        }
        rafId = requestAnimationFrame(viewerTick);
    }

    function renderViewerSlide(idx) {
        const cards = getActiveCards();
        if (cards.length === 0) {
            closeStatusViewer();
            return;
        }
        currentIndex = Math.max(0, Math.min(cards.length - 1, idx));
        const activeCard = cards[currentIndex];

        const imgUrl = activeCard.dataset.imageUrl || '';
        const mediaType = activeCard.dataset.mediaType || 'image';
        const isVideo = mediaType === 'video' || /\.(mp4|webm|mov)$/i.test(imgUrl);
        const isAudio = mediaType === 'audio';
        const audioDuration = Number(activeCard.dataset.audioDuration || 0);
        let stickerList = [];
        try {
            stickerList = JSON.parse(activeCard.dataset.stickers || '[]') || [];
        } catch (_) {}
        const caption = activeCard.dataset.caption || '';
        const timeAgo = activeCard.dataset.timeAgo || 'Justo ahora';
        const remaining = activeCard.dataset.remaining || '24h';
        const authorName = activeCard.dataset.authorName || 'Carla Lorena';
        const isGuestStatus = activeCard.dataset.isGuest === '1';
        if (viewerAuthorName) viewerAuthorName.textContent = isGuestStatus ? `${authorName} (Invitado)` : authorName;
        if (viewerAvatar) viewerAvatar.textContent = isGuestStatus ? '🌸' : '🌹';

        // Construir segmentos de progreso estilo WhatsApp
        if (progressTrack) {
            progressTrack.innerHTML = cards
                .map(() => '<div class="status-progress-seg"><div class="status-progress-fill"></div></div>')
                .join('');
        }

        if (viewerAudioPlayerMount) {
            const prevAudio = viewerAudioPlayerMount.querySelector('.wa-voice-player')?._audioElement;
            if (prevAudio) prevAudio.pause();
            viewerAudioPlayerMount.innerHTML = '';
        }

        if (isVideo) {
            if (viewerAudioStage) viewerAudioStage.hidden = true;
            if (viewerPhoto) {
                viewerPhoto.style.display = 'none';
                viewerPhoto.src = '';
            }
            if (viewerVideo) {
                viewerVideo.src = imgUrl;
                viewerVideo.style.display = 'block';
                viewerVideo.currentTime = 0;
                viewerVideo.play().catch(() => {});
            }
            if (viewerBackdrop) {
                viewerBackdrop.style.backgroundImage = 'none';
                viewerBackdrop.style.backgroundColor = '#18040a';
            }
        } else if (isAudio) {
            if (viewerVideo) {
                viewerVideo.pause();
                viewerVideo.src = '';
                viewerVideo.style.display = 'none';
            }
            if (viewerPhoto) {
                viewerPhoto.style.display = 'none';
                viewerPhoto.src = '';
            }
            if (viewerAudioStage) viewerAudioStage.hidden = false;
            if (viewerAudioPlayerMount) {
                const voiceEl = buildWhatsAppAudioBubble({
                    src: imgUrl,
                    durationSec: audioDuration,
                    variant: 'status',
                });
                viewerAudioPlayerMount.appendChild(voiceEl);
                voiceEl._audioElement?.addEventListener('play', () => {
                    isPaused = true;
                    if (btnPause) btnPause.textContent = '▶';
                });
            }
            if (viewerBackdrop) {
                viewerBackdrop.style.backgroundImage = 'none';
                viewerBackdrop.style.backgroundColor = '#2a0919';
            }
        } else {
            if (viewerAudioStage) viewerAudioStage.hidden = true;
            if (viewerVideo) {
                viewerVideo.pause();
                viewerVideo.src = '';
                viewerVideo.style.display = 'none';
            }
            if (viewerPhoto) {
                viewerPhoto.src = imgUrl;
                viewerPhoto.alt = caption || 'Estado de Carla Lorena';
                viewerPhoto.style.display = 'block';
            }
            if (viewerBackdrop) viewerBackdrop.style.backgroundImage = `url('${imgUrl}')`;
        }

        if (viewerStickersLayer) {
            viewerStickersLayer.innerHTML = '';
            stickerList.forEach((st) => {
                if (!st?.url) return;
                const im = document.createElement('img');
                im.className = 'status-placed-sticker';
                im.src = st.url;
                im.alt = st.alt || 'Sticker';
                im.style.left = `${st.x ?? 50}%`;
                im.style.top = `${st.y ?? 50}%`;
                im.style.transform = `translate(-50%, -50%) scale(${st.scale ?? 1})`;
                viewerStickersLayer.appendChild(im);
            });
        }
        if (viewerTime) viewerTime.textContent = `${timeAgo} · ⏳ Expira en ${remaining}`;
        if (viewerCaption) viewerCaption.textContent = caption;
        if (viewerCaption) viewerCaption.hidden = !caption;
        if (viewerFooter) viewerFooter.hidden = false;
        if (viewerCommentsCount) {
            viewerCommentsCount.textContent = activeCard.dataset.commentsCount || '0';
        }
        closeCommentsDrawer({ resume: false });

        progressPct = 0;
        isPaused = false;
        if (btnPause) btnPause.textContent = '⏸';
        updateProgressBarsUI();

        stopViewerLoop();
        lastTick = 0;
        rafId = requestAnimationFrame(viewerTick);
    }

    function openStatusViewer(startIndex = 0) {
        syncSectionVisibility();
        const cards = getActiveCards();
        if (!viewerDialog || cards.length === 0) return;

        if (!viewerDialog.open) {
            if (typeof viewerDialog.showModal === 'function') {
                viewerDialog.showModal();
            } else {
                viewerDialog.setAttribute('open', '');
            }
        }
        renderViewerSlide(startIndex);
    }

    function closeStatusViewer() {
        closeCommentsDrawer({ resume: false });
        if (emojiPickerEl) emojiPickerEl.hidden = true;
        closeStickerPicker();
        const prevAudio = viewerAudioPlayerMount?.querySelector('.wa-voice-player')?._audioElement;
        if (prevAudio) prevAudio.pause();
        if (viewerVideo) {
            viewerVideo.pause();
        }
        stopViewerLoop();
        if (!viewerDialog) return;
        if (typeof viewerDialog.close === 'function') {
            viewerDialog.close();
        } else {
            viewerDialog.removeAttribute('open');
        }
    }

    function goNextSlide() {
        const cards = getActiveCards();
        if (currentIndex + 1 < cards.length) {
            renderViewerSlide(currentIndex + 1);
        } else {
            closeStatusViewer();
        }
    }

    function goPrevSlide() {
        if (currentIndex > 0) {
            renderViewerSlide(currentIndex - 1);
        } else {
            renderViewerSlide(0);
        }
    }

    // Delegación de clics en la franja de estados
    strip.addEventListener('click', (e) => {
        const delBtn = e.target.closest('[data-delete-status]');
        if (delBtn) {
            e.stopPropagation();
            e.preventDefault();
            deleteStatusById(delBtn.dataset.deleteStatus);
            return;
        }

        const storyCard = e.target.closest('.status-active-item');
        if (storyCard) {
            const cards = getActiveCards();
            const idx = cards.indexOf(storyCard);
            if (idx !== -1) {
                openStatusViewer(idx);
            }
        }
    });

    btnCloseViewer?.addEventListener('click', closeStatusViewer);
    btnPrev?.addEventListener('click', (e) => { e.stopPropagation(); goPrevSlide(); });
    btnNext?.addEventListener('click', (e) => { e.stopPropagation(); goNextSlide(); });

    btnPause?.addEventListener('click', () => {
        isPaused = !isPaused;
        btnPause.textContent = isPaused ? '▶' : '⏸';
    });

    btnDeleteInViewer?.addEventListener('click', () => {
        const cards = getActiveCards();
        const activeCard = cards[currentIndex];
        if (activeCard?.dataset.statusId) {
            deleteStatusById(activeCard.dataset.statusId);
        }
    });

    // ── Selector de Emojis Compartido (Top-Layer compatible + Buscador + Más usados) ──
    const EMOJI_KEYWORDS = {
        '😂': 'risa jajaja carcajada feliz',
        '🤣': 'risa jajaja carcajada suelo',
        '😄': 'feliz sonrisa alegria',
        '😁': 'feliz dientes sonrisa',
        '😊': 'feliz tierno sonrisa',
        '🥰': 'amor enamorado corazones feliz',
        '😍': 'amor ojos corazon encanta',
        '🤩': 'estrella emocion guau',
        '🥳': 'fiesta celebracion cumpleanos',
        '😎': 'genial lentes cool',
        '😭': 'llorando llanto triste pena',
        '😢': 'triste lagrima llorando',
        '😔': 'triste pensativo bajon',
        '😞': 'triste decepcion',
        '🥺': 'tierno por favor triste ojitos',
        '💔': 'corazon roto triste dolor',
        '🥹': 'emocion lagrimas feliz',
        '🤔': 'pensando duda pregunta',
        '🧐': 'pensando analizando lupa',
        '🤨': 'duda sospecha',
        '😮': 'sorpresa asombro',
        '🤯': 'mente explotada sorpresa',
        '👍': 'bien like ok pulgar',
        '👏': 'aplauso bravo felicidades',
        '🙏': 'gracias por favor oracion',
        '🙌': 'celebracion manos arriba',
        '❤️': 'amor corazon rojo',
        '💖': 'amor corazon brillo',
        '🌹': 'rosa flor amor jardin',
        '🌸': 'flor cerezo primavera',
        '🌺': 'flor hibisco',
        '🌷': 'flor tulipan',
        '🌻': 'girasol flor sol',
        '✨': 'brillos magia estrellas',
        '🔥': 'fuego increible top',
        '🎉': 'fiesta confeti celebracion'
    };

    const EMOJI_CATEGORIES = [
        { id: 'frequent', label: '⭐ Más usados', emojis: [] },
        { id: 'happy', label: '😂 Risas', emojis: ['😂', '🤣', '😄', '😁', '😊', '🥰', '😍', '🤩', '🥳', '😎', '😇', '🤗', '😋', '😜', '🤪', '🤭', '😌', '😏', '🙃', '😉'] },
        { id: 'sad', label: '😭 Triste / Llorando', emojis: ['😭', '😢', '😥', '😓', '😔', '😞', '😟', '🥺', '😩', '😫', '💔', '🥹', '🤧', '😷', '🤒', '😪', '😿', '🫠', '😣', '😖'] },
        { id: 'thinking', label: '🤔 Pensando', emojis: ['🤔', '🧐', '🤨', '😮', '😲', '🤯', '😳', '😬', '🙄', '🤫', '🫡', '🫤', '😐', '😑', '👍', '👎', '👏', '🙏', '🙌', '🤝', '💪', '✌️', '🫶', '🫰'] },
        { id: 'love', label: '🌹 Amor / Flores', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '💖', '💕', '💞', '💓', '💗', '💘', '🌹', '🌸', '🌺', '🌷', '🌻', '🌼', '💐', '🦋', '✨', '💫', '🌟', '⭐'] },
        { id: 'other', label: '🎉 Otros', emojis: ['🔥', '🎉', '🎊', '🥂', '🍾', '☕', '🍵', '🍰', '🎶', '🎵', '📸', '🎬', '💬', '🌈', '☀️', '🌙', '💯', '✅', '🎁', '🎈'] }
    ];
    const DEFAULT_FREQUENT_EMOJIS = ['😂', '😭', '🤔', '😢', '😊', '😍', '❤️', '🤣', '🥰', '🔥', '👏', '✨', '🌹', '🥺', '👍', '🎉'];
    const QUICK_CHAT_REACTIONS = ['❤️', '😂', '😭', '🤔', '👏', '🔥', '😍', '😢'];
    let activeEmojiCategory = 'frequent';

    function getFrequentEmojis() {
        try {
            const raw = JSON.parse(localStorage.getItem('garden_frequent_emojis') || '[]');
            if (Array.isArray(raw) && raw.length > 0) {
                return [...raw, ...DEFAULT_FREQUENT_EMOJIS.filter((e) => !raw.includes(e))].slice(0, 16);
            }
        } catch (_) {}
        return DEFAULT_FREQUENT_EMOJIS;
    }

    function recordEmojiUsage(emoji) {
        if (!emoji) return;
        const current = getFrequentEmojis().filter((e) => e !== emoji);
        current.unshift(emoji);
        localStorage.setItem('garden_frequent_emojis', JSON.stringify(current.slice(0, 16)));
    }

    function insertTextAtCursor(input, text) {
        if (!input) return;
        const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
        const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : input.value.length;
        const nextVal = input.value.slice(0, start) + text + input.value.slice(end);
        const maxLen = Number(input.getAttribute('maxlength')) || 500;
        input.value = nextVal.slice(0, maxLen);
        const newPos = Math.min(input.value.length, start + text.length);
        input.focus();
        if (typeof input.setSelectionRange === 'function') {
            input.setSelectionRange(newPos, newPos);
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function renderEmojiPickerGrid() {
        if (!emojiTabsEl || !emojiGridEl) return;
        const query = (emojiSearchEl?.value || '').trim().toLowerCase();

        emojiTabsEl.innerHTML = '';
        EMOJI_CATEGORIES.forEach((cat) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = `garden-emoji-tab ${cat.id === activeEmojiCategory && !query ? 'is-active' : ''}`;
            tab.textContent = cat.label;
            tab.addEventListener('click', (e) => {
                e.stopPropagation();
                if (emojiSearchEl) emojiSearchEl.value = '';
                activeEmojiCategory = cat.id;
                renderEmojiPickerGrid();
            });
            emojiTabsEl.appendChild(tab);
        });

        let list = [];
        if (query) {
            const all = Array.from(new Set(EMOJI_CATEGORIES.flatMap((c) => c.emojis)));
            list = all.filter((em) => (EMOJI_KEYWORDS[em] || '').includes(query) || em.includes(query));
            if (list.length === 0) list = getFrequentEmojis();
        } else {
            const selected = EMOJI_CATEGORIES.find((c) => c.id === activeEmojiCategory) || EMOJI_CATEGORIES[0];
            list = selected.id === 'frequent' ? getFrequentEmojis() : selected.emojis;
        }

        emojiGridEl.innerHTML = '';
        list.forEach((em) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'garden-emoji-btn';
            btn.textContent = em;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                recordEmojiUsage(em);
                insertTextAtCursor(activeEmojiTargetInput, em);
                if (activeEmojiCategory === 'frequent' && !query) {
                    renderEmojiPickerGrid();
                }
            });
            emojiGridEl.appendChild(btn);
        });
    }

    emojiSearchEl?.addEventListener('input', renderEmojiPickerGrid);

    function openEmojiPickerFor(triggerBtn, targetInput) {
        if (!emojiPickerEl || !triggerBtn || !targetInput) return;
        closeStickerPicker();

        if (!emojiPickerEl.hidden && activeEmojiTargetInput === targetInput) {
            emojiPickerEl.hidden = true;
            return;
        }

        // Mover dentro del <dialog> abierto para estar en la Top Layer del navegador
        const hostDialog = triggerBtn.closest('dialog[open]') || targetInput.closest('dialog[open]') || document.body;
        if (emojiPickerEl.parentElement !== hostDialog) {
            hostDialog.appendChild(emojiPickerEl);
        }

        activeEmojiTargetInput = targetInput;
        if (emojiSearchEl) emojiSearchEl.value = '';
        renderEmojiPickerGrid();
        emojiPickerEl.hidden = false;

        positionFloatingPickerInHost(emojiPickerEl, triggerBtn, hostDialog, 330);
    }

    document.querySelectorAll('.btn-emoji-picker-trigger').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const targetId = btn.dataset.emojiTarget;
            const targetEl = targetId ? document.getElementById(targetId) : null;
            openEmojiPickerFor(btn, targetEl);
        });
    });

    document.addEventListener('click', (e) => {
        if (emojiPickerEl && !emojiPickerEl.hidden) {
            if (!emojiPickerEl.contains(e.target) && !e.target.closest('.btn-emoji-picker-trigger')) {
                emojiPickerEl.hidden = true;
            }
        }
        if (!e.target.closest('.status-react-picker-wrap')) {
            commentsList?.querySelectorAll('.status-react-palette:not([hidden])').forEach((el) => {
                el.hidden = true;
            });
        }
    });

    // ── Comentarios / Chat en Vivo en Estados 24h ──
    function syncGuestIdentityUI() {
        if (!commentAuthorInput || commentAuthorInput.type === 'hidden') return;
        const saved = (commentAuthorInput.value || localStorage.getItem('garden_status_comment_author') || '').trim();
        if (saved && guestChip && guestChipName) {
            commentAuthorInput.value = saved;
            guestChipName.textContent = saved;
            guestChip.hidden = false;
            commentAuthorInput.hidden = true;
        } else if (guestChip) {
            guestChip.hidden = true;
            commentAuthorInput.hidden = false;
        }
    }

    btnEditGuestName?.addEventListener('click', () => {
        if (!commentAuthorInput || !guestChip) return;
        guestChip.hidden = true;
        commentAuthorInput.hidden = false;
        commentAuthorInput.focus();
        commentAuthorInput.select();
    });

    function getStoredEditTokens() {
        try {
            return JSON.parse(localStorage.getItem('garden_status_comment_tokens') || '{}') || {};
        } catch (_) {
            return {};
        }
    }

    function saveStoredEditToken(commentId, token) {
        if (!commentId || !token) return;
        const map = getStoredEditTokens();
        map[String(commentId)] = token;
        localStorage.setItem('garden_status_comment_tokens', JSON.stringify(map));
    }

    function getEditTokenForComment(commentId) {
        const map = getStoredEditTokens();
        return map[String(commentId)] || '';
    }

    function updatePresenceUI(presence) {
        if (!presence) return;
        const prefix = presence.is_online ? '🟢 ' : '🕒 ';
        const text = `${prefix}${presence.label || 'Últ. vez desconectado'}`;
        [viewerPresence, chatPresence].forEach((el) => {
            if (!el) return;
            el.textContent = text;
            el.classList.toggle('is-online', Boolean(presence.is_online));
        });
    }

    function setCommentFeedback(msg = '', isError = false) {
        if (!commentFeedback) return;
        commentFeedback.textContent = msg;
        commentFeedback.hidden = !msg;
        commentFeedback.classList.toggle('is-error', isError);
    }

    function updateCharCounter() {
        if (!commentCharCounter || !commentBodyInput) return;
        commentCharCounter.textContent = `${commentBodyInput.value.length} / 500`;
    }

    commentBodyInput?.addEventListener('input', updateCharCounter);

    function setReplyMode(comment = null) {
        if (!comment) {
            replyingToCommentId = null;
            if (replyPreview) replyPreview.hidden = true;
            return;
        }
        setEditMode(null);
        replyingToCommentId = comment.id;
        if (replyAuthorEl) replyAuthorEl.textContent = comment.author_name || 'Visitante';
        if (replySnippetEl) replySnippetEl.textContent = (comment.body || '').slice(0, 80);
        if (replyPreview) replyPreview.hidden = false;
        commentBodyInput?.focus();
    }

    function setEditMode(comment = null) {
        if (!comment) {
            editingCommentId = null;
            if (editBanner) editBanner.hidden = true;
            if (commentSubmitBtn) {
                const span = commentSubmitBtn.querySelector('span');
                if (span) span.textContent = 'Enviar';
            }
            return;
        }
        setReplyMode(null);
        editingCommentId = comment.id;
        if (editBanner) editBanner.hidden = false;
        if (commentBodyInput) {
            commentBodyInput.value = comment.body || '';
            updateCharCounter();
            commentBodyInput.focus();
        }
        if (commentSubmitBtn) {
            const span = commentSubmitBtn.querySelector('span');
            if (span) span.textContent = 'Guardar';
        }
    }

    btnCancelReply?.addEventListener('click', () => setReplyMode(null));
    btnCancelEdit?.addEventListener('click', () => {
        setEditMode(null);
        if (commentBodyInput) {
            commentBodyInput.value = '';
            updateCharCounter();
        }
    });

    function updateStatusCommentsCount(statusId, count) {
        const safeCount = Math.max(0, Number(count) || 0);
        const card = strip.querySelector(`.status-active-item[data-status-id="${statusId}"]`);
        if (card) {
            card.dataset.commentsCount = String(safeCount);
            const pill = card.querySelector('.status-card-comments-pill');
            const num = card.querySelector('.status-card-comments-num');
            if (num) num.textContent = String(safeCount);
            if (pill) pill.hidden = safeCount === 0;
        }
        const activeCard = getActiveCards()[currentIndex];
        if (activeCard && activeCard.dataset.statusId === String(statusId) && viewerCommentsCount) {
            viewerCommentsCount.textContent = String(safeCount);
        }
    }

    function buildCommentElement(comment) {
        const hasLocalToken = Boolean(getEditTokenForComment(comment.id));
        const isOwn = Boolean(comment.is_own || hasLocalToken);
        const row = document.createElement('article');
        row.className = `status-comment-row ${isOwn ? 'is-own' : 'is-other'}`;
        row.dataset.commentId = String(comment.id);

        if (!isOwn) {
            const avatar = document.createElement('span');
            avatar.className = `status-comment-avatar ${comment.is_admin_reply ? 'is-admin' : ''}`;
            avatar.textContent = (comment.author_name || 'V').trim().charAt(0).toUpperCase();
            row.appendChild(avatar);
        }

        const bubble = document.createElement('div');
        bubble.className = `status-comment-item ${isOwn ? 'is-own' : 'is-other'} ${comment.is_admin_reply ? 'is-admin' : ''}`;

        const head = document.createElement('div');
        head.className = 'status-comment-head';

        const authorWrap = document.createElement('div');
        authorWrap.className = 'status-comment-author-wrap';

        const author = document.createElement('strong');
        author.className = 'status-comment-author';
        author.textContent = comment.author_name || 'Visitante';
        authorWrap.appendChild(author);

        if (comment.is_admin_reply) {
            const badge = document.createElement('span');
            badge.className = 'status-comment-admin-badge';
            badge.textContent = 'Admin';
            authorWrap.appendChild(badge);
        }

        const actions = document.createElement('div');
        actions.className = 'status-comment-actions';

        const replyBtn = document.createElement('button');
        replyBtn.type = 'button';
        replyBtn.className = 'status-comment-action-btn';
        replyBtn.dataset.replyComment = String(comment.id);
        replyBtn.title = 'Responder';
        replyBtn.textContent = '↩';
        actions.appendChild(replyBtn);

        if (comment.can_edit || (hasLocalToken && isOwn)) {
            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'status-comment-action-btn';
            editBtn.dataset.editComment = String(comment.id);
            editBtn.title = 'Editar comentario';
            editBtn.textContent = '✏️';
            actions.appendChild(editBtn);
        }

        if (isAdmin) {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'status-comment-delete-btn';
            delBtn.dataset.deleteComment = String(comment.id);
            delBtn.title = 'Eliminar comentario';
            delBtn.setAttribute('aria-label', 'Eliminar comentario');
            delBtn.textContent = '🗑️';
            actions.appendChild(delBtn);
        }

        head.appendChild(authorWrap);
        head.appendChild(actions);
        bubble.appendChild(head);

        if (comment.reply_to) {
            const quote = document.createElement('div');
            quote.className = 'status-comment-quote';
            const qAuthor = document.createElement('strong');
            qAuthor.textContent = comment.reply_to.author_name || 'Visitante';
            const qText = document.createElement('span');
            qText.textContent = comment.reply_to.body || '';
            quote.appendChild(qAuthor);
            quote.appendChild(qText);
            bubble.appendChild(quote);
        }

        const cType = comment.comment_type || 'text';
        if (cType === 'sticker' && comment.sticker_url) {
            bubble.classList.add('is-sticker-only');
            const stImg = document.createElement('img');
            stImg.className = 'status-comment-sticker-img';
            stImg.src = comment.sticker_url;
            stImg.alt = 'Sticker';
            stImg.loading = 'lazy';
            bubble.appendChild(stImg);
        } else if (cType === 'audio' && comment.audio_url) {
            bubble.appendChild(buildWhatsAppAudioBubble({
                src: comment.audio_url,
                durationSec: comment.audio_duration || 0,
                variant: isOwn ? 'own' : 'other',
            }));
        }

        if (comment.body) {
            const body = document.createElement('p');
            body.className = 'status-comment-body';
            body.textContent = comment.body;
            bubble.appendChild(body);
        }

        const footerMeta = document.createElement('div');
        footerMeta.className = 'status-comment-footer-meta';

        const reactionsWrap = document.createElement('div');
        reactionsWrap.className = 'status-comment-reactions';
        const counts = comment.reactions || {};
        const userReacted = Array.isArray(comment.user_reactions) ? comment.user_reactions : [];

        Object.entries(counts).forEach(([em, rawCnt]) => {
            const cnt = Number(rawCnt || 0);
            if (cnt <= 0) return;
            const rBtn = document.createElement('button');
            rBtn.type = 'button';
            rBtn.className = `status-react-btn ${userReacted.includes(em) ? 'is-reacted' : ''}`;
            rBtn.dataset.reactComment = String(comment.id);
            rBtn.dataset.reactEmoji = em;
            rBtn.textContent = `${em} ${cnt}`;
            reactionsWrap.appendChild(rBtn);
        });

        const reactPickerWrap = document.createElement('div');
        reactPickerWrap.className = 'status-react-picker-wrap';

        const addReactBtn = document.createElement('button');
        addReactBtn.type = 'button';
        addReactBtn.className = 'status-react-trigger';
        addReactBtn.title = 'Reaccionar';
        addReactBtn.textContent = '☺+';
        addReactBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const palette = reactPickerWrap.querySelector('.status-react-palette');
            const wasHidden = palette.hidden;
            commentsList?.querySelectorAll('.status-react-palette:not([hidden])').forEach((p) => {
                p.hidden = true;
            });
            palette.hidden = !wasHidden;
            if (!palette.hidden) {
                positionReactionPalette(palette, addReactBtn, commentsList);
            }
        });

        const palette = document.createElement('div');
        palette.className = 'status-react-palette';
        palette.hidden = true;
        QUICK_CHAT_REACTIONS.forEach((em) => {
            const pBtn = document.createElement('button');
            pBtn.type = 'button';
            pBtn.className = `status-react-palette-btn ${userReacted.includes(em) ? 'is-reacted' : ''}`;
            pBtn.dataset.reactComment = String(comment.id);
            pBtn.dataset.reactEmoji = em;
            pBtn.textContent = em;
            palette.appendChild(pBtn);
        });

        reactPickerWrap.appendChild(addReactBtn);
        reactPickerWrap.appendChild(palette);
        reactionsWrap.appendChild(reactPickerWrap);

        const time = document.createElement('span');
        time.className = 'status-comment-time';
        time.textContent = comment.is_edited ? `${comment.time_ago || 'Justo ahora'} · editado` : (comment.time_ago || 'Justo ahora');

        footerMeta.appendChild(reactionsWrap);
        footerMeta.appendChild(time);
        bubble.appendChild(footerMeta);

        row.appendChild(bubble);
        row._commentData = comment;
        return row;
    }

    function renderCommentsEmpty(text = 'Sé la primera persona en iniciar el chat de este instante.') {
        if (!commentsList) return;
        commentsList.innerHTML = '';
        const empty = document.createElement('p');
        empty.className = 'status-comments-empty';
        empty.textContent = text;
        commentsList.appendChild(empty);
    }

    let lastCommentsSignature = '';

    async function loadCommentsForStatus(statusId, { silent = false } = {}) {
        if (!commentsList || !statusId) return;
        if (!silent) {
            commentsList.innerHTML = '<p class="status-comments-loading">Cargando chat en vivo...</p>';
            setCommentFeedback('');
        }

        try {
            const res = await fetch(`/garden-statuses/${statusId}/comments`, {
                headers: { 'Accept': 'application/json' }
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                if (!silent) renderCommentsEmpty(data.message || 'No se pudieron cargar los comentarios.');
                return;
            }

            if (data.admin_presence) {
                updatePresenceUI(data.admin_presence);
            }

            const items = Array.isArray(data.comments) ? data.comments : [];
            const signature = JSON.stringify(items.map((c) => [c.id, c.comment_type, c.body, c.audio_url, c.sticker_url, c.is_edited, c.reactions, c.can_edit]));
            updateStatusCommentsCount(statusId, items.length);

            if (silent && signature === lastCommentsSignature) {
                return;
            }
            lastCommentsSignature = signature;

            const wasNearBottom = (commentsList.scrollHeight - commentsList.scrollTop - commentsList.clientHeight) < 60;

            if (items.length === 0) {
                renderCommentsEmpty();
                return;
            }
            commentsList.innerHTML = '';
            items.forEach((c) => commentsList.appendChild(buildCommentElement(c)));
            if (!silent || wasNearBottom) {
                commentsList.scrollTop = commentsList.scrollHeight;
            }
        } catch (err) {
            if (!silent) {
                console.error('Error al cargar comentarios:', err);
                renderCommentsEmpty('Ocurrió un error al cargar el chat.');
            }
        }
    }

    function stopChatPolling() {
        if (chatPollTimer) {
            clearInterval(chatPollTimer);
            chatPollTimer = null;
        }
    }

    function startChatPolling(statusId) {
        stopChatPolling();
        chatPollTimer = setInterval(() => {
            if (!isCommentsOpen || !viewerDialog?.open) {
                stopChatPolling();
                return;
            }
            loadCommentsForStatus(statusId, { silent: true });
        }, 2500);
    }

    function openCommentsDrawer() {
        if (!commentsDrawer) return;
        const activeCard = getActiveCards()[currentIndex];
        const statusId = activeCard?.dataset.statusId;
        if (!statusId) return;

        isCommentsOpen = true;
        isPaused = true;
        lastCommentsSignature = '';
        if (btnPause) btnPause.textContent = '▶';
        if (viewerVideo && viewerVideo.style.display !== 'none') {
            viewerVideo.pause();
        }

        commentsDrawer.hidden = false;
        btnToggleComments?.setAttribute('aria-expanded', 'true');

        if (commentAuthorInput && commentAuthorInput.type !== 'hidden' && !commentAuthorInput.value.trim()) {
            const savedAuthor = localStorage.getItem('garden_status_comment_author') || '';
            if (savedAuthor) commentAuthorInput.value = savedAuthor;
        }
        syncGuestIdentityUI();

        updateCharCounter();
        loadCommentsForStatus(statusId, { silent: false });
        startChatPolling(statusId);
    }

    function closeCommentsDrawer({ resume = true } = {}) {
        if (!commentsDrawer) return;
        isCommentsOpen = false;
        stopChatPolling();
        setReplyMode(null);
        setEditMode(null);
        if (emojiPickerEl) emojiPickerEl.hidden = true;
        closeStickerPicker();
        commentsDrawer.hidden = true;
        btnToggleComments?.setAttribute('aria-expanded', 'false');
        setCommentFeedback('');

        if (resume && viewerDialog?.open) {
            isPaused = false;
            if (btnPause) btnPause.textContent = '⏸';
            if (viewerVideo && viewerVideo.style.display !== 'none') {
                viewerVideo.play().catch(() => {});
            }
        }
    }

    btnToggleComments?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isCommentsOpen) {
            closeCommentsDrawer({ resume: true });
        } else {
            openCommentsDrawer();
        }
    });

    btnCloseComments?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeCommentsDrawer({ resume: true });
    });

    const statusChatRecorder = createVoiceRecorderController({
        onTimer: (sec) => {
            if (statusChatVoiceTimer) statusChatVoiceTimer.textContent = formatAudioSeconds(sec);
        },
        onStateChange: (active) => {
            if (statusVoiceRecBar) statusVoiceRecBar.hidden = !active;
            if (composerPillEl) composerPillEl.hidden = active;
        },
        onError: (msg) => setCommentFeedback(msg, true),
    });

    btnStatusChatVoice?.addEventListener('click', () => {
        const activeCard = getActiveCards()[currentIndex];
        if (!activeCard?.dataset.statusId) return;
        const authorName = commentAuthorInput?.value?.trim() || '';
        if (!authorName) {
            setCommentFeedback('Escribe tu nombre antes de enviar una nota de voz.', true);
            commentAuthorInput?.focus();
            return;
        }
        setCommentFeedback('');
        statusChatRecorder.start();
    });

    btnStatusVoiceCancel?.addEventListener('click', () => {
        statusChatRecorder.cancel();
    });

    btnStatusVoiceSend?.addEventListener('click', async () => {
        const recorded = await statusChatRecorder.stop();
        if (!recorded) return;

        const activeCard = getActiveCards()[currentIndex];
        const statusId = activeCard?.dataset.statusId;
        const authorName = commentAuthorInput?.value?.trim() || '';
        if (!statusId || !authorName) return;

        if (commentAuthorInput && commentAuthorInput.type !== 'hidden') {
            localStorage.setItem('garden_status_comment_author', authorName);
            syncGuestIdentityUI();
        }

        const fd = new FormData();
        fd.append('author_name', authorName);
        fd.append('comment_type', 'audio');
        fd.append('audio', recorded.file);
        fd.append('audio_duration', String(recorded.durationSec));
        if (replyingToCommentId) fd.append('reply_to_id', String(replyingToCommentId));

        try {
            const res = await fetch(`/garden-statuses/${statusId}/comments`, {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setCommentFeedback(data.message || 'No se pudo enviar la nota de voz.', true);
                return;
            }
            if (data.comment?.id && data.edit_token) {
                saveStoredEditToken(data.comment.id, data.edit_token);
            }
            setReplyMode(null);
            updateStatusCommentsCount(statusId, data.comments_count ?? 1);
            await loadCommentsForStatus(statusId, { silent: true });
            commentsList.scrollTop = commentsList.scrollHeight;
        } catch (_) {
            setCommentFeedback('Error al enviar nota de voz.', true);
        }
    });

    btnStatusChatSticker?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const activeCard = getActiveCards()[currentIndex];
        const statusId = activeCard?.dataset.statusId;
        if (!statusId) return;

        openStickerPicker({
            triggerBtn: btnStatusChatSticker,
            onSelect: async (sticker) => {
                const currentCard = getActiveCards()[currentIndex];
                const currentStatusId = currentCard?.dataset.statusId || statusId;
                const authorName = commentAuthorInput?.value?.trim() || '';
                if (!currentStatusId || !authorName) {
                    if (guestChip && commentAuthorInput && commentAuthorInput.type !== 'hidden') {
                        guestChip.hidden = true;
                        commentAuthorInput.hidden = false;
                    }
                    setCommentFeedback('Escribe tu nombre antes de enviar un sticker.', true);
                    commentAuthorInput?.focus();
                    return;
                }
                if (commentAuthorInput && commentAuthorInput.type !== 'hidden') {
                    localStorage.setItem('garden_status_comment_author', authorName);
                    syncGuestIdentityUI();
                }
                const fd = new FormData();
                fd.append('author_name', authorName);
                fd.append('comment_type', 'sticker');
                fd.append('sticker_url', sticker.url);
                if (replyingToCommentId) fd.append('reply_to_id', String(replyingToCommentId));

                try {
                    const res = await fetch(`/garden-statuses/${currentStatusId}/comments`, {
                        method: 'POST',
                        headers: { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' },
                        body: fd,
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                        if (data.comment?.id && data.edit_token) {
                            saveStoredEditToken(data.comment.id, data.edit_token);
                        }
                        setReplyMode(null);
                        updateStatusCommentsCount(currentStatusId, data.comments_count ?? 1);
                        await loadCommentsForStatus(currentStatusId, { silent: true });
                        commentsList.scrollTop = commentsList.scrollHeight;
                    } else if (data?.message) {
                        setCommentFeedback(data.message, true);
                    }
                } catch (_) {
                    setCommentFeedback('Error al enviar sticker.', true);
                }
            },
        });
    });

    commentForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const activeCard = getActiveCards()[currentIndex];
        const statusId = activeCard?.dataset.statusId;
        if (!statusId) return;

        const authorName = commentAuthorInput?.value?.trim() || '';
        const bodyText = commentBodyInput?.value?.trim() || '';
        if ((!editingCommentId && !authorName) || !bodyText) {
            setCommentFeedback('Completa tu nombre y tu mensaje.', true);
            return;
        }

        if (commentAuthorInput && commentAuthorInput.type !== 'hidden' && authorName) {
            localStorage.setItem('garden_status_comment_author', authorName);
            syncGuestIdentityUI();
        }

        const submitLabel = commentSubmitBtn?.querySelector('span');
        if (commentSubmitBtn) {
            commentSubmitBtn.disabled = true;
            if (submitLabel) submitLabel.textContent = editingCommentId ? 'Guardando...' : 'Enviando...';
        }
        setCommentFeedback('');

        try {
            if (editingCommentId) {
                const editToken = getEditTokenForComment(editingCommentId);
                const res = await fetch(`/garden-statuses/${statusId}/comments/${editingCommentId}`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        body: bodyText,
                        edit_token: editToken || undefined
                    })
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    const firstErr = data?.errors ? Object.values(data.errors).flat()[0] : null;
                    setCommentFeedback(firstErr || data.message || 'No se pudo editar el comentario.', true);
                    return;
                }
                setEditMode(null);
                if (commentBodyInput) {
                    commentBodyInput.value = '';
                    updateCharCounter();
                }
                await loadCommentsForStatus(statusId, { silent: true });
                return;
            }

            const res = await fetch(`/garden-statuses/${statusId}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    author_name: authorName,
                    body: bodyText,
                    reply_to_id: replyingToCommentId
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                const firstErr = data?.errors ? Object.values(data.errors).flat()[0] : null;
                setCommentFeedback(firstErr || data.message || 'No se pudo publicar el comentario.', true);
                return;
            }

            if (data.comment?.id && data.edit_token) {
                saveStoredEditToken(data.comment.id, data.edit_token);
            }
            if (data.admin_presence) {
                updatePresenceUI(data.admin_presence);
            }
            setReplyMode(null);
            if (commentBodyInput) {
                commentBodyInput.value = '';
                updateCharCounter();
            }
            updateStatusCommentsCount(statusId, data.comments_count ?? (Number(activeCard.dataset.commentsCount || 0) + 1));
            await loadCommentsForStatus(statusId, { silent: true });
            commentsList.scrollTop = commentsList.scrollHeight;
        } catch (err) {
            console.error('Error en chat de estado:', err);
            setCommentFeedback('Error de conexión.', true);
        } finally {
            if (commentSubmitBtn) {
                commentSubmitBtn.disabled = false;
                const lbl = commentSubmitBtn.querySelector('span');
                if (lbl) lbl.textContent = editingCommentId ? 'Guardar' : 'Enviar';
            }
        }
    });

    commentsList?.addEventListener('scroll', () => {
        commentsList.querySelectorAll('.status-react-palette:not([hidden])').forEach((p) => {
            p.hidden = true;
        });
    }, { passive: true });

    commentsList?.addEventListener('click', async (e) => {
        const activeCard = getActiveCards()[currentIndex];
        const statusId = activeCard?.dataset.statusId;

        const replyBtn = e.target.closest('[data-reply-comment]');
        if (replyBtn) {
            const cardEl = replyBtn.closest('.status-comment-row');
            if (cardEl?._commentData) setReplyMode(cardEl._commentData);
            return;
        }

        const editBtn = e.target.closest('[data-edit-comment]');
        if (editBtn) {
            const cardEl = editBtn.closest('.status-comment-row');
            if (cardEl?._commentData) setEditMode(cardEl._commentData);
            return;
        }

        const reactBtn = e.target.closest('[data-react-comment]');
        if (reactBtn && statusId) {
            const commentId = reactBtn.dataset.reactComment;
            const emoji = reactBtn.dataset.reactEmoji;
            if (!commentId || !emoji) return;
            try {
                const res = await fetch(`/garden-statuses/${statusId}/comments/${commentId}/react`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({ emoji })
                });
                if (res.ok) {
                    await loadCommentsForStatus(statusId, { silent: true });
                }
            } catch (_) {}
            return;
        }

        const delBtn = e.target.closest('[data-delete-comment]');
        if (!delBtn || !isAdmin) return;

        const commentId = delBtn.dataset.deleteComment;
        if (!commentId) return;

        delBtn.disabled = true;
        try {
            const res = await fetch(`/admin/garden-status-comments/${commentId}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json'
                }
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (statusId) {
                    updateStatusCommentsCount(statusId, data.comments_count ?? 0);
                    await loadCommentsForStatus(statusId, { silent: true });
                }
            }
        } catch (err) {
            console.error('Error al eliminar comentario:', err);
            delBtn.disabled = false;
        }
    });
    // Mantener presionado sobre la imagen pausa el estado (como en WhatsApp)
    const viewerStage = document.getElementById('status-viewer-stage');
    viewerStage?.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        isPaused = true;
        if (btnPause) btnPause.textContent = '▶';
    });
    viewerStage?.addEventListener('pointerup', (e) => {
        if (isCommentsOpen) return;
        if (e.target.closest('button')) return;
        isPaused = false;
        if (btnPause) btnPause.textContent = '⏸';
    });

    // Vigilar cada 30s que los estados cumplidas sus 24h desaparezcan visualmente
    setInterval(syncSectionVisibility, 30000);
    syncSectionVisibility();

    // Abrir un estado específico y su chat en vivo al hacer clic en alerta sonora o Web Push
    function openStatusAndChatById(targetStatusId) {
        if (!targetStatusId) return;
        const cards = getActiveCards();
        const idx = cards.findIndex((c) => String(c.dataset.statusId) === String(targetStatusId));
        if (idx === -1) return;

        if (typeof showScreen === 'function') {
            showScreen('inicio');
        }
        openStatusViewer(idx);
        setTimeout(() => openCommentsDrawer(), 120);
    }

    window.addEventListener('carla-open-status-chat', (e) => {
        if (e.detail?.statusId) {
            openStatusAndChatById(e.detail.statusId);
        }
    });

    const hashMatch = window.location.hash.match(/open_status=(\d+)/);
    const searchMatch = new URLSearchParams(window.location.search).get('open_status');
    const deepStatusId = hashMatch?.[1] || searchMatch;
    if (deepStatusId) {
        setTimeout(() => openStatusAndChatById(deepStatusId), 350);
    }
}

// ── PWA Instalable Global (Acceso directo en móvil + Service Worker para Push) ──
function initGardenPwaInstall() {
    const installBtn = document.getElementById('btn-install-garden-pwa');
    let deferredPrompt = null;

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data?.type === 'CARLA_CHAT_REPLIED') {
                window.dispatchEvent(new CustomEvent('carla-chat-replied', {
                    detail: {
                        messageId: event.data.messageId || null,
                        body: event.data.body || '',
                    },
                }));
                return;
            }
            if (event.data?.type === 'CARLA_CALL_REJECTED') {
                window.dispatchEvent(new CustomEvent('carla-call-rejected', {
                    detail: { callUuid: event.data.callUuid || null },
                }));
                return;
            }
            if (event.data?.type === 'CARLA_OPEN_PRIVATE_CHAT') {
                if (typeof showScreen === 'function') showScreen('inicio');
                window.dispatchEvent(new CustomEvent('carla-open-private-chat', {
                    detail: {
                        inlineReply: event.data.inlineReply || '',
                        incomingCallUuid: event.data.incomingCallUuid || null,
                        callAction: event.data.callAction || '',
                        syncMusic: Boolean(event.data.syncMusic),
                        openGame: Boolean(event.data.openGame),
                    },
                }));
            }
        });
    }

    const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone === true;
    if (isStandalone && installBtn) {
        installBtn.hidden = true;
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (installBtn && !isStandalone) {
            installBtn.hidden = false;
        }
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        if (installBtn) installBtn.hidden = true;
    });

    async function handleInstallTrigger() {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            try { await deferredPrompt.userChoice; } catch (_) {}
            deferredPrompt = null;
            return;
        }
        const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent || '');
        const msg = isIOS
            ? 'En Safari toca el botón Compartir (⬆) abajo y elige "Agregar a pantalla de inicio" para crear el icono.'
            : 'En el menú de tu navegador (⋮ arriba a la derecha), toca "Instalar aplicación" o "Agregar a pantalla principal".';
        if (typeof window.showAlert === 'function') {
            window.showAlert({ title: '📲 Crear acceso directo en tu celular', message: msg, type: 'info' });
        } else {
            alert(msg);
        }
    }

    installBtn?.addEventListener('click', handleInstallTrigger);
    window.addEventListener('carla-request-pwa-install', handleInstallTrigger);
}

// ── Inicialización UX: Modo Museo y Pasaporte del Jardín ─────────────
function initAllModules() {
    const modules = [
        ['initGardenPwaInstall', initGardenPwaInstall],
        ['initNavbarAutoHover', initNavbarAutoHover],
        ['initCardsAutoHover', initCardsAutoHover],
        ['initMuseumLightbox', initMuseumLightbox],
        ['initGardenPassport', initGardenPassport],
        ['initFloatingSurprises', initFloatingSurprises],
        ['initFriendDedications', initFriendDedications],
        ['initHomeCardsAdmin', initHomeCardsAdmin],
        ['initSeasonalWeather', initSeasonalWeather],
        ['initSystemGuide', initSystemGuide],
        ['initDailyBloom', initDailyBloom],
        // ['initGlobalInteractiveGardenBackground', initGlobalInteractiveGardenBackground], // DESACTIVADO: flores de fondo
        ['initGardenStatuses24h', initGardenStatuses24h],
        ['initAdminCommentNotifications', initAdminCommentNotifications],
        ['initPrivateChatSystem', initPrivateChatSystem],
        ['initButtonRipples', initButtonRipples],
        ['initTiltAndSpringPhysics', initTiltAndSpringPhysics]
    ];

    for (const [name, fn] of modules) {
        try {
            if (typeof fn === 'function') fn();
        } catch (err) {
            console.error(`Error inicializando módulo ${name}:`, err);
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllModules);
} else {
    initAllModules();
}



function initDiaryAtelier() {
    const titleInput = document.getElementById('diary-new-title');
    const categoryInput = document.getElementById('diary-new-category');
    const excerptInput = document.getElementById('diary-new-excerpt');
    const bodyInput = document.getElementById('diary-new-body');
    const wordCounter = document.getElementById('diary-word-counter');
    const searchInput = document.getElementById('diary-search-input');
    const searchEmpty = document.getElementById('diary-search-empty');

    function updateWordCounter() {
        if (!bodyInput || !wordCounter) return;
        const text = bodyInput.value.trim();
        const words = text ? text.split(/\s+/).length : 0;
        wordCounter.textContent = `${words} ${words === 1 ? 'palabra' : 'palabras'} · Privado`;
    }

    if (bodyInput) {
        bodyInput.addEventListener('input', updateWordCounter);
        updateWordCounter();
    }

    document.querySelectorAll('.diary-seed-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            if (titleInput && !titleInput.value.trim()) {
                titleInput.value = chip.dataset.diarySeedTitle || '';
            }
            if (categoryInput) {
                categoryInput.value = chip.dataset.diarySeedCategory || '';
            }
            if (excerptInput && !excerptInput.value.trim()) {
                excerptInput.value = chip.dataset.diarySeedExcerpt || '';
            }
            if (bodyInput) {
                const prompt = chip.dataset.diarySeedPrompt || '';
                if (!bodyInput.value.trim()) {
                    bodyInput.value = prompt;
                }
                bodyInput.focus();
                updateWordCounter();
            }
        });
    });

    document.querySelectorAll('.diary-mood-tag').forEach((tag) => {
        tag.addEventListener('click', () => {
            if (categoryInput) {
                categoryInput.value = tag.dataset.diaryMood || '';
            }
            document.querySelectorAll('.diary-mood-tag').forEach((t) => t.classList.remove('is-active'));
            tag.classList.add('is-active');
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.trim().toLowerCase();
            const cards = document.querySelectorAll('[data-diary-card]');
            let visible = 0;
            cards.forEach((card) => {
                const haystack = (card.dataset.diarySearch || card.textContent || '').toLowerCase();
                const match = !q || haystack.includes(q);
                card.hidden = !match;
                if (match) visible++;
            });
            if (searchEmpty) {
                searchEmpty.hidden = !(q && visible === 0);
            }
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDiaryAtelier);
} else {
    initDiaryAtelier();
}


function initBlogEditorialDesk() {
    const categoryInput = document.getElementById('blog-new-category');
    const bodyInput = document.getElementById('blog-new-body');
    const wordCounter = document.getElementById('blog-word-counter');
    const manageSearchInput = document.getElementById('blog-manage-search');
    const filterEmptyMsg = document.getElementById('blog-manage-filter-empty');
    const statusTabs = document.querySelectorAll('.blog-status-tab');
    let currentStatusFilter = 'all';

    function updateBlogWordCount() {
        if (!bodyInput || !wordCounter) return;
        const text = bodyInput.value.trim();
        const words = text ? text.split(/\s+/).length : 0;
        wordCounter.textContent = `${words} ${words === 1 ? 'palabra' : 'palabras'} · Borrador`;
    }

    if (bodyInput) {
        bodyInput.addEventListener('input', updateBlogWordCount);
        updateBlogWordCount();
    }

    document.querySelectorAll('.blog-quick-cat-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            if (categoryInput) {
                categoryInput.value = chip.dataset.blogPickCategory || '';
            }
            document.querySelectorAll('.blog-quick-cat-chip').forEach((c) => c.classList.remove('is-active'));
            chip.classList.add('is-active');
        });
    });

    function filterManageCards() {
        const cards = document.querySelectorAll('[data-blog-manage-card]');
        if (!cards.length) return;
        const query = (manageSearchInput?.value || '').trim().toLowerCase();
        let visibleCount = 0;

        cards.forEach((card) => {
            const status = card.dataset.blogManageStatus || '';
            const haystack = (card.dataset.blogManageSearch || card.textContent || '').toLowerCase();
            const matchesStatus = currentStatusFilter === 'all' || status === currentStatusFilter;
            const matchesQuery = !query || haystack.includes(query);
            const show = matchesStatus && matchesQuery;
            card.hidden = !show;
            if (show) visibleCount++;
        });

        if (filterEmptyMsg) {
            filterEmptyMsg.hidden = visibleCount > 0;
        }
    }

    statusTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            currentStatusFilter = tab.dataset.blogManageFilter || 'all';
            statusTabs.forEach((t) => t.classList.remove('is-active'));
            tab.classList.add('is-active');
            filterManageCards();
        });
    });

    if (manageSearchInput) {
        manageSearchInput.addEventListener('input', filterManageCards);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBlogEditorialDesk);
} else {
    initBlogEditorialDesk();
}

function initFamilySanctuary() {
    const screenEl = document.getElementById('screen-familia');
    if (!screenEl) return;

    const jsonEl = document.getElementById('family-initial-json');
    let initialState = { unlocked: false, members: [], memories: [] };
    if (jsonEl) {
        try {
            initialState = JSON.parse(jsonEl.textContent || '{}');
        } catch (err) {
            console.error('Error parseando datos iniciales de Mi Familia:', err);
        }
    }

    let isUnlocked = Boolean(initialState.unlocked);
    let members = Array.isArray(initialState.members) ? initialState.members : [];
    let memories = Array.isArray(initialState.memories) ? initialState.memories : [];
    let selectedMemberId = members[0]?.id || null;
    let activeCategoryFilter = 'todos';

    const vaultGate = document.getElementById('family-vault-gate');
    const sanctuaryContent = document.getElementById('family-sanctuary-content');
    const secDot = document.getElementById('family-sec-dot');
    const secStatusText = document.getElementById('family-sec-status-text');

    const statMembersCount = document.getElementById('family-stat-members-count');
    const statChildrenCount = document.getElementById('family-stat-children-count');
    const statMemoriesCount = document.getElementById('family-stat-memories-count');

    const parentsRow = document.getElementById('family-tree-parents-row');
    const offspringRow = document.getElementById('family-tree-offspring-row');
    const membersCardsGrid = document.getElementById('family-members-cards-grid');
    const memoriesGrid = document.getElementById('family-memories-grid');
    const memoriesEmpty = document.getElementById('family-memories-empty');
    const searchInput = document.getElementById('family-memories-search');

    // Spotlight Elements
    const spotlightBlur = document.getElementById('family-spotlight-blur');
    const spotlightImg = document.getElementById('family-spotlight-img');
    const spotlightIcon = document.getElementById('family-spotlight-icon');
    const spotlightRole = document.getElementById('family-spotlight-role');
    const spotlightName = document.getElementById('family-spotlight-name');
    const spotlightDate = document.getElementById('family-spotlight-date');
    const spotlightBio = document.getElementById('family-spotlight-bio');
    const spotlightQuote = document.getElementById('family-spotlight-quote');
    const btnSpotlightEdit = document.getElementById('btn-spotlight-edit-member');
    const btnSpotlightFilter = document.getElementById('btn-spotlight-filter-memories');

    // Dialogs
    const quickAuthDialog = document.getElementById('family-quick-auth-dialog');
    const memberEditorDialog = document.getElementById('family-member-editor-dialog');
    const memoryEditorDialog = document.getElementById('family-memory-editor-dialog');
    const lightboxDialog = document.getElementById('family-memory-lightbox-dialog');

    function getCsrfToken() {
        return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
    }

    function setCsrfToken(newToken) {
        if (!newToken) return;
        const meta = document.querySelector('meta[name="csrf-token"]');
        if (meta) meta.setAttribute('content', newToken);
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function openDialog(dlg) {
        if (!dlg) return;
        if (typeof dlg.showModal === 'function') {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute('open', '');
        }
    }

    function closeDialog(dlg) {
        if (!dlg) return;
        if (typeof dlg.close === 'function') {
            if (dlg.open) dlg.close();
        } else {
            dlg.removeAttribute('open');
        }
    }

    function updateStatsUI() {
        if (statMembersCount) statMembersCount.textContent = String(members.length);
        if (statChildrenCount) {
            statChildrenCount.textContent = String(members.filter((m) => m.category === 'children').length);
        }
        if (statMemoriesCount) statMemoriesCount.textContent = String(memories.length);
    }

    function renderSpotlight() {
        const current = members.find((m) => Number(m.id) === Number(selectedMemberId)) || members[0];
        if (!current) return;
        selectedMemberId = current.id;
        const photoUrl = current.photo_url || '/images/carla-hero.jpg';
        const spotlightCard = document.getElementById('family-spotlight-card');
        if (spotlightCard) {
            spotlightCard.dataset.theme = current.theme_color || 'sapphire';
        }
        if (spotlightBlur) spotlightBlur.style.backgroundImage = `url('${photoUrl}')`;
        if (spotlightImg) {
            spotlightImg.src = photoUrl;
            spotlightImg.alt = current.name;
        }
        if (spotlightIcon) spotlightIcon.textContent = current.avatar_icon || '💎';
        if (spotlightRole) spotlightRole.textContent = current.role_badge || 'Integrante Familiar';
        if (spotlightName) spotlightName.textContent = current.name || '';
        if (spotlightDate) {
            spotlightDate.textContent = current.special_date ? `✦ ${current.special_date}` : '✦ Tesoro de Mi Familia';
        }
        if (spotlightBio) {
            spotlightBio.textContent = current.bio || 'Parte esencial del corazón y la alegría de nuestro hogar.';
        }
        if (spotlightQuote) {
            spotlightQuote.textContent = current.favorite_quote || '«El amor en familia es nuestra mayor fortuna.»';
        }
    }

    function renderConstellationTree() {
        if (!parentsRow || !offspringRow) return;

        const parents = members.filter((m) => m.category === 'carla' || m.category === 'adrian');
        const offspring = members.filter((m) => m.category !== 'carla' && m.category !== 'adrian');

        const buildNodeHtml = (m) => {
            const isSel = Number(m.id) === Number(selectedMemberId);
            const photoUrl = escapeHtml(m.photo_url || '/images/carla-hero.jpg');
            const theme = escapeHtml(m.theme_color || 'sapphire');
            return `
                <button type="button" class="family-tree-node-btn ${isSel ? 'is-selected' : ''}" data-tree-member-id="${m.id}" data-theme="${theme}">
                    <div class="family-tree-node-avatar">
                        <img src="${photoUrl}" alt="${escapeHtml(m.name)}" loading="lazy">
                        <span class="family-tree-node-icon">${escapeHtml(m.avatar_icon || '💎')}</span>
                    </div>
                    <strong class="family-tree-node-name">${escapeHtml(m.name)}</strong>
                    <span class="family-tree-node-role">${escapeHtml(m.role_badge)}</span>
                </button>
            `;
        };

        parentsRow.innerHTML = parents.map(buildNodeHtml).join('');
        offspringRow.innerHTML = offspring.map(buildNodeHtml).join('');
    }

    function renderMemberCards() {
        if (!membersCardsGrid) return;
        const coreSlugs = ['carla-lorena', 'adrian', 'ody'];

        membersCardsGrid.innerHTML = members.map((m) => {
            const photoUrl = escapeHtml(m.photo_url || '/images/carla-hero.jpg');
            const canDelete = !coreSlugs.includes(m.slug);
            const theme = escapeHtml(m.theme_color || 'sapphire');
            return `
                <article class="family-member-card" data-member-card-id="${m.id}" data-theme="${theme}">
                    <div class="family-member-card-media" data-select-member="${m.id}" style="cursor: pointer;">
                        <div class="family-member-card-blur" style="background-image: url('${photoUrl}');"></div>
                        <img class="family-member-card-img" src="${photoUrl}" alt="${escapeHtml(m.name)}" loading="lazy">
                        <span class="family-member-card-icon">${escapeHtml(m.avatar_icon || '🌟')}</span>
                    </div>
                    <div class="family-member-card-body">
                        <span class="family-member-card-role">${escapeHtml(m.role_badge)}</span>
                        <h3 class="family-member-card-name">${escapeHtml(m.name)}</h3>
                        ${m.favorite_quote ? `<p class="family-member-card-quote" style="font-size:0.8rem; font-style:italic; opacity:0.88; margin-bottom:4px;">${escapeHtml(m.favorite_quote)}</p>` : ''}
                        <p class="family-member-card-bio">${escapeHtml(m.bio || '')}</p>
                        <div class="family-member-card-footer">
                            <button type="button" class="button button-sm button-outline" data-edit-member="${m.id}">
                                ✏️ Editar
                            </button>
                            <div style="display: flex; gap: 6px;">
                                <button type="button" class="button button-sm button-outline" data-filter-member-cat="${escapeHtml(m.category)}" title="Ver fotos">
                                    📸 Fotos
                                </button>
                                ${canDelete ? `<button type="button" class="button button-sm button-outline" data-delete-member="${m.id}" title="Eliminar integrante">🗑️</button>` : ''}
                            </div>
                        </div>
                    </div>
                </article>
            `;
        }).join('');

        // Actualizar selector de integrantes en el modal de recuerdos
        const memberSelect = document.getElementById('family-memory-member-select');
        if (memberSelect) {
            memberSelect.innerHTML = '<option value="">— General de la categoría —</option>' +
                members.map((m) => `<option value="${m.id}">${escapeHtml(m.avatar_icon || '💎')} ${escapeHtml(m.name)}</option>`).join('');
        }
    }

    function renderMemoriesAlbum() {
        if (!memoriesGrid) return;
        const query = (searchInput?.value || '').trim().toLowerCase();

        const filtered = memories.filter((mem) => {
            const matchCat = activeCategoryFilter === 'todos' || mem.category === activeCategoryFilter;
            const haystack = `${mem.title || ''} ${mem.story || ''} ${mem.emotion_tag || ''} ${mem.member_name || ''}`.toLowerCase();
            const matchQuery = !query || haystack.includes(query);
            return matchCat && matchQuery;
        });

        if (memoriesEmpty) {
            memoriesEmpty.hidden = filtered.length > 0;
        }

        memoriesGrid.innerHTML = filtered.map((mem) => {
            const imgUrl = escapeHtml(mem.image_url || '/images/carla-hero.jpg');
            return `
                <article class="family-memory-card" data-memory-id="${mem.id}">
                    <div class="family-memory-stage" data-open-memory-lightbox="${mem.id}">
                        <div class="family-memory-blur" style="background-image: url('${imgUrl}');"></div>
                        <img class="family-memory-img" src="${imgUrl}" alt="${escapeHtml(mem.title)}" loading="lazy">
                        <span class="family-memory-tag-pill">💎 ${escapeHtml(mem.emotion_tag || 'Amor Familiar')}</span>
                        <div class="family-memory-actions">
                            <button type="button" class="family-memory-edit-btn" data-edit-memory="${mem.id}" title="Editar esta foto y recuerdo">✏️</button>
                            <button type="button" class="family-memory-delete-btn" data-delete-memory="${mem.id}" title="Eliminar recuerdo">✕</button>
                        </div>
                    </div>
                    <div class="family-memory-body">
                        <div class="family-memory-meta">
                            <span>${escapeHtml(mem.member_name || 'Mi Familia')}</span>
                            <span>${escapeHtml(mem.memory_date || 'Recuerdo Eterno')}</span>
                        </div>
                        <h3 class="family-memory-title">${escapeHtml(mem.title)}</h3>
                        ${mem.story ? `<p class="family-memory-story">${escapeHtml(mem.story)}</p>` : ''}
                    </div>
                    <div class="family-memory-card-edit-bar">
                        <span style="font-size: 0.74rem; color: #64748b;">📸 Foto editable</span>
                        <button type="button" class="family-card-edit-photo-btn" data-edit-memory="${mem.id}">
                            ✏️ Editar Foto / Datos
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    function renderAllFamilyUI() {
        screenEl.dataset.familyUnlocked = isUnlocked ? '1' : '0';
        if (vaultGate) vaultGate.hidden = isUnlocked;
        if (sanctuaryContent) sanctuaryContent.hidden = !isUnlocked;

        if (secDot) {
            secDot.classList.toggle('is-unlocked', isUnlocked);
            secDot.classList.toggle('is-locked', !isUnlocked);
        }
        if (secStatusText) {
            secStatusText.textContent = isUnlocked
                ? '🔒 BÓVEDA FAMILIAR DESBLOQUEADA · MODO ADMINISTRADOR'
                : '🔐 ACCESO RESTRINGIDO · EXCLUSIVO ADMINISTRADOR';
        }

        if (!isUnlocked) return;

        if (!selectedMemberId && members.length > 0) {
            selectedMemberId = members[0].id;
        }
        updateStatsUI();
        applySanctuaryHeaderSettings();
        renderConstellationTree();
        renderSpotlight();
        renderMemberCards();
        renderMemoriesAlbum();
    }

    // Interceptar clic en el Pétalo / Zafiro "Mi Familia" del Mapa si aún no está desbloqueado
    document.querySelectorAll('[data-family-vault-node="1"]').forEach((node) => {
        node.addEventListener('click', (e) => {
            if (!isUnlocked) {
                e.preventDefault();
                e.stopPropagation();
                const errBox = document.getElementById('family-modal-error');
                if (errBox) errBox.hidden = true;
                openDialog(quickAuthDialog);
                setTimeout(() => document.getElementById('family-modal-login')?.focus(), 60);
            }
        }, true);
    });

    document.getElementById('btn-close-family-auth-modal')?.addEventListener('click', () => closeDialog(quickAuthDialog));
    document.getElementById('btn-cancel-family-auth-modal')?.addEventListener('click', () => closeDialog(quickAuthDialog));

    // Función compartida para desbloquear la Bóveda Familiar por AJAX
    async function handleUnlockSubmit(formEl, errorEl, submitBtnEl, navigateOnSuccess = false) {
        if (!formEl) return;
        const formData = new FormData(formEl);
        const login = String(formData.get('login') || '').trim();
        const password = String(formData.get('password') || '');

        if (!login || !password) return;

        if (errorEl) errorEl.hidden = true;
        const originalText = submitBtnEl?.textContent || 'Desbloquear';
        if (submitBtnEl) {
            submitBtnEl.disabled = true;
            submitBtnEl.textContent = 'Verificando credenciales...';
        }

        try {
            const res = await fetch('/family-sanctuary/unlock', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrfToken(),
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ login, password }),
            });
            const data = await res.json();

            if (res.ok && data.unlocked) {
                if (data.csrf_token) setCsrfToken(data.csrf_token);
                isUnlocked = true;
                members = Array.isArray(data.members) ? data.members : [];
                memories = Array.isArray(data.memories) ? data.memories : [];
                selectedMemberId = members[0]?.id || null;
                renderAllFamilyUI();
                closeDialog(quickAuthDialog);

                if (navigateOnSuccess) {
                    const goLink = document.createElement('a');
                    goLink.href = '#familia';
                    goLink.dataset.go = 'familia';
                    document.body.appendChild(goLink);
                    goLink.click();
                    goLink.remove();
                    window.location.hash = 'familia';
                }
            } else {
                if (errorEl) {
                    errorEl.textContent = data.message || 'Credenciales inválidas. Solo el administrador puede ingresar.';
                    errorEl.hidden = false;
                }
            }
        } catch (err) {
            if (errorEl) {
                errorEl.textContent = 'No se pudo verificar el acceso. Inténtalo de nuevo.';
                errorEl.hidden = false;
            }
        } finally {
            if (submitBtnEl) {
                submitBtnEl.disabled = false;
                submitBtnEl.textContent = originalText;
            }
        }
    }

    document.getElementById('family-modal-unlock-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        handleUnlockSubmit(
            e.currentTarget,
            document.getElementById('family-modal-error'),
            document.getElementById('family-modal-submit-btn'),
            true
        );
    });

    document.getElementById('family-inline-unlock-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        handleUnlockSubmit(
            e.currentTarget,
            document.getElementById('family-inline-error'),
            document.getElementById('family-inline-submit-btn'),
            false
        );
    });

    // Interacción con el Árbol / Constelación
    document.getElementById('family-tree-canvas')?.addEventListener('click', (e) => {
        const nodeBtn = e.target.closest('[data-tree-member-id]');
        if (!nodeBtn) return;
        selectedMemberId = Number(nodeBtn.dataset.treeMemberId);
        renderConstellationTree();
        renderSpotlight();
    });

    // Botones del Spotlight
    btnSpotlightEdit?.addEventListener('click', () => {
        const current = members.find((m) => Number(m.id) === Number(selectedMemberId));
        if (current) openMemberModal(current);
    });

    btnSpotlightFilter?.addEventListener('click', () => {
        const current = members.find((m) => Number(m.id) === Number(selectedMemberId));
        if (!current) return;
        setActiveFilterPill(current.category || 'todos');
        document.getElementById('family-album-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const spotlightStage = document.getElementById('family-spotlight-photo-stage');
    const spotlightFitToggleBtn = document.getElementById('btn-spotlight-fit-toggle');
    if (spotlightFitToggleBtn && spotlightStage) {
        try {
            const savedFit = localStorage.getItem('carla_family_spotlight_fit_mode');
            if (savedFit === 'cover') {
                spotlightStage.classList.add('is-cover-fit');
                const textEl = spotlightFitToggleBtn.querySelector('.fsft-text');
                if (textEl) textEl.textContent = 'Lleno';
            }
        } catch (_) {}

        spotlightFitToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isCover = spotlightStage.classList.toggle('is-cover-fit');
            try {
                localStorage.setItem('carla_family_spotlight_fit_mode', isCover ? 'cover' : 'contain');
            } catch (_) {}
            const textEl = spotlightFitToggleBtn.querySelector('.fsft-text');
            if (textEl) textEl.textContent = isCover ? 'Lleno' : 'Completa';
            showToast(isCover ? '🖼️ Modo: Llenar marco' : '🌸 Modo: Foto completa sin cortes');
        });
    }

    // Modal de Crear / Editar Integrante o Hijo
    const memberForm = document.getElementById('family-member-editor-form');
    const memberPhotoInput = document.getElementById('family-member-photo-input');
    const memberDropEmpty = document.getElementById('family-member-dropzone-empty');
    const memberDropPreview = document.getElementById('family-member-dropzone-preview');
    const memberPreviewBlur = document.getElementById('family-member-preview-blur');
    const memberPreviewImg = document.getElementById('family-member-preview-img');

    function openMemberModal(member = null) {
        if (!memberEditorDialog || !memberForm) return;
        memberForm.reset();

        const isRealMember = member && !(member instanceof Event) && typeof member === 'object' && member.id;
        const actualMember = isRealMember ? member : null;

        document.getElementById('family-member-id').value = actualMember ? String(actualMember.id) : '';
        document.getElementById('family-member-modal-title').textContent = actualMember
            ? `Editar Perfil de ${actualMember.name || ''}`
            : 'Agregar Nuevo Hijo / Integrante';
        document.getElementById('family-member-name').value = actualMember?.name || '';
        document.getElementById('family-member-category').value = actualMember?.category || 'children';
        document.getElementById('family-member-role').value = actualMember?.role_badge || 'Hijo Amado · Alegría del Hogar';
        document.getElementById('family-member-icon').value = actualMember?.avatar_icon || '🌟';
        const memberThemeEl = document.getElementById('family-member-theme-color');
        if (memberThemeEl) memberThemeEl.value = actualMember?.theme_color || 'sapphire';
        document.getElementById('family-member-date').value = actualMember?.special_date || '';
        document.getElementById('family-member-quote').value = actualMember?.favorite_quote || '';
        document.getElementById('family-member-bio').value = actualMember?.bio || '';

        if (actualMember?.photo_url) {
            if (memberPreviewBlur) memberPreviewBlur.style.backgroundImage = 'url("' + (actualMember.photo_url || '') + '")';
            if (memberPreviewImg) memberPreviewImg.src = actualMember.photo_url;
            if (memberDropEmpty) memberDropEmpty.hidden = true;
            if (memberDropPreview) memberDropPreview.hidden = false;
        } else {
            if (memberPhotoInput) memberPhotoInput.value = '';
            if (memberPreviewImg) memberPreviewImg.src = '';
            if (memberPreviewBlur) memberPreviewBlur.style.backgroundImage = 'none';
            if (memberDropEmpty) memberDropEmpty.hidden = false;
            if (memberDropPreview) memberDropPreview.hidden = true;
        }

        openDialog(memberEditorDialog);
    }

    memberPhotoInput?.addEventListener('change', () => {
        const file = memberPhotoInput.files?.[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        if (memberPreviewBlur) memberPreviewBlur.style.backgroundImage = 'url("' + url + '")';
        if (memberPreviewImg) memberPreviewImg.src = url;
        if (memberDropEmpty) memberDropEmpty.hidden = true;
        if (memberDropPreview) memberDropPreview.hidden = false;
    });

    document.getElementById('btn-open-new-member-modal')?.addEventListener('click', () => openMemberModal(null));
    document.getElementById('btn-add-child-shortcut')?.addEventListener('click', () => openMemberModal(null));
    document.getElementById('btn-close-member-modal')?.addEventListener('click', () => closeDialog(memberEditorDialog));
    document.getElementById('btn-cancel-member-modal')?.addEventListener('click', () => closeDialog(memberEditorDialog));

    memberForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawMemberId = document.getElementById('family-member-id')?.value;
        const memberId = (rawMemberId && rawMemberId !== 'undefined' && rawMemberId !== 'null' && rawMemberId.trim() !== '') ? rawMemberId.trim() : null;
        const saveBtn = document.getElementById('btn-save-member-modal');
        const formData = new FormData(memberForm);
        const url = memberId ? `/admin/family-members/${memberId}` : '/admin/family-members';

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Guardando...';
        }

        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrfToken(),
                    'Accept': 'application/json',
                },
                body: formData,
            });
            const data = await res.json();
            if (res.ok && data.member) {
                if (memberId) {
                    members = members.map((m) => (Number(m.id) === Number(data.member.id) ? data.member : m));
                } else {
                    members.push(data.member);
                }
                selectedMemberId = data.member.id;
                renderAllFamilyUI();
                closeDialog(memberEditorDialog);
                showToast(data.message || (memberId ? 'Perfil familiar actualizado con éxito 🌸' : 'Integrante agregado al álbum familiar 💎'));
            } else {
                const errorMsg = data?.message || (data?.errors ? Object.values(data.errors).flat().join('\n') : 'No se pudo guardar el perfil.');
                showToast('⚠️ ' + errorMsg);
                showAlert({ title: 'Atención', message: errorMsg, type: 'error' });
            }
        } catch (err) {
            console.error('Error guardando integrante:', err);
            showToast('⚠️ Error de conexión o permisos al guardar el integrante.');
            showAlert({ title: 'Error', message: 'Error de conexión o permisos al guardar el integrante.', type: 'error' });
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = '✨ Guardar Integrante';
            }
        }
    });

    // Delegación en la grilla de tarjetas de integrantes
    membersCardsGrid?.addEventListener('click', async (e) => {
        const selectEl = e.target.closest('[data-select-member]');
        if (selectEl) {
            selectedMemberId = Number(selectEl.dataset.selectMember);
            renderConstellationTree();
            renderSpotlight();
            return;
        }

        const editBtn = e.target.closest('[data-edit-member]');
        if (editBtn) {
            const target = members.find((m) => Number(m.id) === Number(editBtn.dataset.editMember));
            if (target) openMemberModal(target);
            return;
        }

        const filterBtn = e.target.closest('[data-filter-member-cat]');
        if (filterBtn) {
            setActiveFilterPill(filterBtn.dataset.filterMemberCat || 'todos');
            document.getElementById('family-album-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }

        const delBtn = e.target.closest('[data-delete-member]');
        if (delBtn) {
            const id = delBtn.dataset.deleteMember;
            try {
                const res = await fetch(`/admin/family-members/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'X-CSRF-TOKEN': getCsrfToken(),
                        'Accept': 'application/json',
                    },
                });
                if (res.ok) {
                    members = members.filter((m) => Number(m.id) !== Number(id));
                    if (Number(selectedMemberId) === Number(id)) {
                        selectedMemberId = members[0]?.id || null;
                    }
                    renderAllFamilyUI();
                }
            } catch (err) {
                console.error('Error eliminando integrante:', err);
            }
        }
    });

    // Modal de Subir / Editar Fotografía / Recuerdo Familiar
    const memoryForm = document.getElementById('family-memory-editor-form');
    const memoryImageInput = document.getElementById('family-memory-image-input');
    const memoryDropEmpty = document.getElementById('family-memory-dropzone-empty');
    const memoryDropPreview = document.getElementById('family-memory-dropzone-preview');
    const memoryPreviewBlur = document.getElementById('family-memory-preview-blur');
    const memoryPreviewImg = document.getElementById('family-memory-preview-img');

    function updateMemoryMemberSelect(selectedMemberVal = '') {
        const sel = document.getElementById('family-memory-member-select');
        if (!sel) return;
        sel.innerHTML = '<option value="">— General de la categoría —</option>' + members.map((m) => {
            return `<option value="${m.id}" ${String(m.id) === String(selectedMemberVal) ? 'selected' : ''}>${escapeHtml(m.name)} (${escapeHtml(m.role_badge || m.category)})</option>`;
        }).join('');
    }

    function openMemoryModal(memory = null) {
        if (!memoryEditorDialog || !memoryForm) return;
        memoryForm.reset();

        const isRealMemory = memory && !(memory instanceof Event) && typeof memory === 'object' && memory.id;
        const actualMemory = isRealMemory ? memory : null;

        document.getElementById('family-memory-id').value = actualMemory ? String(actualMemory.id) : '';
        document.getElementById('family-memory-modal-title').textContent = actualMemory
            ? `Editar Fotografía / Recuerdo: ${actualMemory.title || ''}`
            : 'Subir Recuerdo al Álbum Familiar';

        document.getElementById('family-memory-title').value = actualMemory?.title || '';
        document.getElementById('family-memory-category').value = actualMemory?.category || 'todos';
        document.getElementById('family-memory-date').value = actualMemory?.memory_date || '';
        document.getElementById('family-memory-tag').value = actualMemory?.emotion_tag || '';
        document.getElementById('family-memory-story').value = actualMemory?.story || '';

        updateMemoryMemberSelect(actualMemory?.family_member_id || '');

        const imgUrl = actualMemory?.image_url;
        if (imgUrl) {
            if (memoryPreviewBlur) memoryPreviewBlur.style.backgroundImage = 'url("' + imgUrl + '")';
            if (memoryPreviewImg) memoryPreviewImg.src = imgUrl;
            if (memoryDropEmpty) memoryDropEmpty.hidden = true;
            if (memoryDropPreview) memoryDropPreview.hidden = false;
        } else {
            if (memoryImageInput) memoryImageInput.value = '';
            if (memoryPreviewImg) memoryPreviewImg.src = '';
            if (memoryPreviewBlur) memoryPreviewBlur.style.backgroundImage = 'none';
            if (memoryDropEmpty) memoryDropEmpty.hidden = false;
            if (memoryDropPreview) memoryDropPreview.hidden = true;
        }

        const saveBtn = document.getElementById('btn-save-memory-modal');
        if (saveBtn) {
            saveBtn.textContent = actualMemory ? '💎 Guardar Cambios en la Foto' : '💎 Publicar en el Álbum Familiar';
        }

        openDialog(memoryEditorDialog);
    }

    memoryImageInput?.addEventListener('change', () => {
        const file = memoryImageInput.files?.[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        if (memoryPreviewBlur) memoryPreviewBlur.style.backgroundImage = 'url("' + url + '")';
        if (memoryPreviewImg) memoryPreviewImg.src = url;
        if (memoryDropEmpty) memoryDropEmpty.hidden = true;
        if (memoryDropPreview) memoryDropPreview.hidden = false;
    });

    document.getElementById('btn-open-new-memory-modal')?.addEventListener('click', () => openMemoryModal(null));
    document.getElementById('btn-album-add-photo')?.addEventListener('click', () => openMemoryModal(null));
    document.getElementById('btn-close-memory-modal')?.addEventListener('click', () => closeDialog(memoryEditorDialog));
    document.getElementById('btn-cancel-memory-modal')?.addEventListener('click', () => closeDialog(memoryEditorDialog));

    memoryForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawMemoryId = document.getElementById('family-memory-id')?.value;
        const memoryId = (rawMemoryId && rawMemoryId !== 'undefined' && rawMemoryId !== 'null' && rawMemoryId.trim() !== '') ? rawMemoryId.trim() : null;
        const saveBtn = document.getElementById('btn-save-memory-modal');
        const formData = new FormData(memoryForm);
        const url = memoryId ? `/admin/family-memories/${memoryId}` : '/admin/family-memories';

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.textContent = memoryId ? 'Guardando foto...' : 'Publicando recuerdo...';
        }

        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': getCsrfToken(),
                    'Accept': 'application/json',
                },
                body: formData,
            });
            const data = await res.json();
            if (res.ok && data.memory) {
                if (memoryId) {
                    memories = memories.map((m) => (Number(m.id) === Number(data.memory.id) ? data.memory : m));
                } else {
                    memories.unshift(data.memory);
                }
                updateStatsUI();
                renderMemoriesAlbum();
                closeDialog(memoryEditorDialog);
                showToast(data.message || (memoryId ? 'Recuerdo actualizado con éxito 🌸' : 'Recuerdo publicado en el álbum familiar 💎'));
            } else {
                const errorMsg = data?.message || (data?.errors ? Object.values(data.errors).flat().join('\n') : 'No se pudo guardar la fotografía familiar.');
                showToast('⚠️ ' + errorMsg);
                showAlert({ title: 'Atención', message: errorMsg, type: 'error' });
            }
        } catch (err) {
            console.error('Error guardando recuerdo familiar:', err);
            showToast('⚠️ Error de conexión o permisos al guardar el recuerdo familiar.');
            showAlert({ title: 'Error', message: 'Error de conexión o permisos al guardar el recuerdo familiar.', type: 'error' });
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = memoryId ? '💎 Guardar Cambios en la Foto' : '💎 Publicar en el Álbum Familiar';
            }
        }
    });

    // Filtros y buscador del álbum familiar
    function setActiveFilterPill(cat) {
        activeCategoryFilter = cat || 'todos';
        document.querySelectorAll('#family-filter-pills .family-filter-pill').forEach((pill) => {
            pill.classList.toggle('is-active', pill.dataset.familyFilter === activeCategoryFilter);
        });
        renderMemoriesAlbum();
    }

    document.querySelectorAll('#family-filter-pills .family-filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => setActiveFilterPill(pill.dataset.familyFilter));
    });

    searchInput?.addEventListener('input', renderMemoriesAlbum);

    // Delegación en la grilla de recuerdos (Lightbox, Editar y Eliminar)
    memoriesGrid?.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('[data-edit-memory]');
        if (editBtn) {
            e.stopPropagation();
            const id = editBtn.dataset.editMemory;
            const target = memories.find((m) => Number(m.id) === Number(id));
            if (target) openMemoryModal(target);
            return;
        }

        const delBtn = e.target.closest('[data-delete-memory]');
        if (delBtn) {
            e.stopPropagation();
            const id = delBtn.dataset.deleteMemory;
            try {
                const res = await fetch(`/admin/family-memories/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'X-CSRF-TOKEN': getCsrfToken(),
                        'Accept': 'application/json',
                    },
                });
                if (res.ok) {
                    memories = memories.filter((m) => Number(m.id) !== Number(id));
                    updateStatsUI();
                    renderMemoriesAlbum();
                }
            } catch (err) {
                console.error('Error eliminando recuerdo:', err);
            }
            return;
        }

        const openStage = e.target.closest('[data-open-memory-lightbox]');
        if (openStage) {
            const mem = memories.find((m) => Number(m.id) === Number(openStage.dataset.openMemoryLightbox));
            if (!mem) return;
            const imgUrl = mem.image_url || '/images/carla-hero.jpg';
            const lbBlur = document.getElementById('family-lightbox-blur');
            const lbImg = document.getElementById('family-lightbox-img');
            const lbTag = document.getElementById('family-lightbox-tag');
            const lbDate = document.getElementById('family-lightbox-date');
            const lbTitle = document.getElementById('family-lightbox-title');
            const lbStory = document.getElementById('family-lightbox-story');

            if (lbBlur) lbBlur.style.backgroundImage = `url('${imgUrl}')`;
            if (lbImg) lbImg.src = imgUrl;
            if (lbTag) lbTag.textContent = mem.emotion_tag || 'Amor Familiar';
            if (lbDate) lbDate.textContent = `${mem.member_name || 'Mi Familia'} · ${mem.memory_date || 'Recuerdo Eterno'}`;
            if (lbTitle) lbTitle.textContent = mem.title || '';
            if (lbStory) lbStory.textContent = mem.story || '';

            const lbEditBtn = document.getElementById('btn-lightbox-edit-photo');
            if (lbEditBtn) {
                lbEditBtn.onclick = () => {
                    closeDialog(lightboxDialog);
                    openMemoryModal(mem);
                };
            }

            openDialog(lightboxDialog);
        }
    });

    // Personalización de Cabecera, Títulos y Colores del Santuario
    const headerDialog = document.getElementById('family-sanctuary-header-dialog');
    const headerForm = document.getElementById('family-sanctuary-header-form');
    const btnEditHeader = document.getElementById('btn-edit-sanctuary-header');
    const btnCloseHeader = document.getElementById('btn-close-header-modal');
    const btnCancelHeader = document.getElementById('btn-cancel-header-modal');

    function applySanctuaryHeaderSettings() {
        try {
            const raw = localStorage.getItem('carla_family_sanctuary_settings');
            if (!raw) return;
            const s = JSON.parse(raw);
            const titleEl = document.getElementById('family-sanctuary-title');
            const subEl = document.getElementById('family-sanctuary-subtitle');
            const pillEl = document.getElementById('family-header-pill');
            const bannerEl = document.getElementById('family-hero-banner');

            if (titleEl && s.title) titleEl.textContent = s.title;
            if (subEl && s.subtitle) subEl.textContent = s.subtitle;
            if (pillEl && s.pill) pillEl.textContent = s.pill;
            if (bannerEl && s.theme) bannerEl.dataset.theme = s.theme;
        } catch (e) {
            console.warn('Error cargando configuración del santuario:', e);
        }
    }

    btnEditHeader?.addEventListener('click', () => {
        if (!headerDialog || !headerForm) return;
        const titleEl = document.getElementById('family-sanctuary-title');
        const subEl = document.getElementById('family-sanctuary-subtitle');
        const pillEl = document.getElementById('family-header-pill');
        const bannerEl = document.getElementById('family-hero-banner');

        const titleInput = document.getElementById('family-custom-title-input');
        const subInput = document.getElementById('family-custom-subtitle-input');
        const pillInput = document.getElementById('family-custom-pill-input');
        const themeInput = document.getElementById('family-custom-theme-input');

        if (titleInput) titleInput.value = titleEl ? titleEl.textContent.trim() : '';
        if (subInput) subInput.value = subEl ? subEl.textContent.trim() : '';
        if (pillInput) pillInput.value = pillEl ? pillEl.textContent.trim() : '';
        if (themeInput) themeInput.value = bannerEl?.dataset?.theme || 'sapphire';

        openDialog(headerDialog);
    });

    btnCloseHeader?.addEventListener('click', () => closeDialog(headerDialog));
    btnCancelHeader?.addEventListener('click', () => closeDialog(headerDialog));

    headerForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('family-custom-title-input')?.value.trim() || '';
        const subtitle = document.getElementById('family-custom-subtitle-input')?.value.trim() || '';
        const pill = document.getElementById('family-custom-pill-input')?.value.trim() || '';
        const theme = document.getElementById('family-custom-theme-input')?.value || 'sapphire';

        const titleEl = document.getElementById('family-sanctuary-title');
        const subEl = document.getElementById('family-sanctuary-subtitle');
        const pillEl = document.getElementById('family-header-pill');
        const bannerEl = document.getElementById('family-hero-banner');

        if (titleEl && title) titleEl.textContent = title;
        if (subEl && subtitle) subEl.textContent = subtitle;
        if (pillEl && pill) pillEl.textContent = pill;
        if (bannerEl && theme) bannerEl.dataset.theme = theme;

        try {
            localStorage.setItem('carla_family_sanctuary_settings', JSON.stringify({
                title,
                subtitle,
                pill,
                theme,
            }));
        } catch (_) {}

        closeDialog(headerDialog);
        showToast('✨ Santuario y colores actualizados correctamente 💎');
    });

    document.getElementById('btn-close-family-lightbox')?.addEventListener('click', () => closeDialog(lightboxDialog));

    applySanctuaryHeaderSettings();
    renderAllFamilyUI();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initFamilySanctuary();
        initGardenUXInnovations();
        initGamesHub();
        initDedicationExperience();
        initMaskedHeading();
        initHeroMotion();

    });
} else {
    initFamilySanctuary();
    initGardenUXInnovations();
    initGamesHub();
    initDedicationExperience();
    initMaskedHeading();
    initHeroMotion();

}
