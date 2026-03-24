// --- REFERENCIAS A ELEMENTOS DEL DOM ---
const track = document.getElementById('track');
const scoreDisplay = document.getElementById('score-display');
const startButton = document.getElementById('start-button');
const gameAudio = document.getElementById('game-audio');
const keyD = document.getElementById('key-d');

// --- ESTADO DEL JUEGO ---
let score = 0;
const fallTime = 3000; // 3 segundos (debe coincidir con la animación CSS)

// --- MAPA DE RITMO (BEATMAP) ---
// Aquí defines cuándo debe aparecer cada nota en milisegundos.
// 'type' es para el color del ingrediente.
const beatmap = [
    { time: 1000, type: 'tomato' },
    { time: 2000, type: 'lettuce' },
    { time: 2500, type: 'onion' },
    { time: 3500, type: 'tomato' },
    { time: 4000, type: 'tomato' },
    { time: 5000, type: 'lettuce' },
];

// --- FUNCIONES DEL JUEGO ---

// Función para crear y lanzar una nota
function createNote(noteData) {
    const noteElement = document.createElement('div');
    noteElement.classList.add('note', noteData.type);
    track.appendChild(noteElement);

    // Eliminar la nota después de que termine de caer para no saturar la página
    setTimeout(() => {
        if (noteElement.parentNode) { // Solo intenta remover si aún existe
            noteElement.remove();
        }
    }, fallTime);
}

// Función para iniciar el juego
function startGame() {
    console.log("Iniciando juego...");
    score = 0;
    updateScore();
    startButton.style.display = 'none'; // Oculta el botón de inicio

    // Lanza cada nota según el tiempo definido en el beatmap
    beatmap.forEach(noteData => {
        setTimeout(() => {
            createNote(noteData);
        }, noteData.time);
    });

    // Inicia la música un poco antes para sincronizar
    gameAudio.currentTime = 0;
    gameAudio.play();
}

// Actualiza el puntaje en la pantalla
function updateScore(points = 0) {
    score += points;
    scoreDisplay.textContent = `Puntaje: ${score}`;
}

// --- MANEJO DE ENTRADA (INPUT) DEL JUGADOR ---

function handleKeyPress(event) {
    // Solo reacciona a la tecla 'd'
    if (event.key.toLowerCase() !== 'd') {
        return;
    }

    // Efecto visual en la tecla
    keyD.classList.add('active');
    setTimeout(() => keyD.classList.remove('active'), 100);

    const targetPosition = 600 - 20 - 50; // Posición de la zona objetivo
    const tolerance = 50; // Margen de error (qué tan cerca debe estar la nota)
    let noteHit = false;

    // Busca todas las notas que están en pantalla
    document.querySelectorAll('.note').forEach(note => {
        const notePosition = note.getBoundingClientRect().top - track.getBoundingClientRect().top;
        
        // Comprueba si la nota está dentro de la zona de acierto
        if (notePosition > targetPosition - tolerance && notePosition < targetPosition + tolerance) {
            console.log('¡Acierto!');
            note.remove(); // Elimina la nota acertada
            updateScore(10);
            noteHit = true;
        }
    });

    if (!noteHit) {
        console.log('Fallo');
        updateScore(-2); // Penalización por fallo
    }
}

// --- EVENT LISTENERS ---
startButton.addEventListener('click', startGame);
document.addEventListener('keydown', handleKeyPress);
