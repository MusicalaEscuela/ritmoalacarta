const track = document.getElementById("track");
const scoreDisplay = document.getElementById("score-display");
const comboDisplay = document.getElementById("combo-display");
const bestComboDisplay = document.getElementById("best-combo-display");
const accuracyDisplay = document.getElementById("accuracy-display");
const progressFill = document.getElementById("progress-fill");
const startButton = document.getElementById("start-button");
const soundButton = document.getElementById("sound-button");
const targetZone = document.getElementById("target-zone");
const keyD = document.getElementById("key-d");
const floatingFeedback = document.getElementById("floating-feedback");
const countdown = document.getElementById("countdown");
const gameMessage = document.getElementById("game-message");

const FALL_TIME = 2450;
const HIT_WINDOWS = {
  perfect: 20,
  great: 42,
  good: 68
};

const INGREDIENTS = {
  tomato: { icon: "🍅", label: "Tomate", lane: 50, tone: 523.25 },
  lettuce: { icon: "🥬", label: "Lechuga", lane: 50, tone: 659.25 },
  onion: { icon: "🧅", label: "Cebolla", lane: 50, tone: 783.99 },
  cheese: { icon: "🧀", label: "Queso", lane: 50, tone: 880.0 },
  blueberry: { icon: "🫐", label: "Blueberry", lane: 50, tone: 987.77 }
};

const beatmap = [
  { time: 300, type: "tomato" },
  { time: 940, type: "lettuce" },
  { time: 1580, type: "onion" },
  { time: 2220, type: "cheese" },
  { time: 2860, type: "tomato" },
  { time: 3500, type: "blueberry" },
  { time: 4140, type: "lettuce" },
  { time: 4780, type: "tomato" },
  { time: 5420, type: "onion" },
  { time: 6060, type: "cheese" },
  { time: 6700, type: "tomato" },
  { time: 7340, type: "lettuce" },
  { time: 7980, type: "blueberry" },
  { time: 8460, type: "blueberry" },
  { time: 9100, type: "cheese" },
  { time: 9740, type: "onion" },
  { time: 10380, type: "tomato" },
  { time: 11020, type: "lettuce" },
  { time: 11660, type: "tomato" },
  { time: 12140, type: "cheese" },
  { time: 12780, type: "blueberry" },
  { time: 13420, type: "onion" },
  { time: 14060, type: "lettuce" },
  { time: 14700, type: "tomato" }
];

const state = {
  score: 0,
  combo: 0,
  bestCombo: 0,
  hits: 0,
  misses: 0,
  resolved: 0,
  running: false,
  muted: false,
  timers: [],
  beatTimer: null,
  feedbackTimer: null,
  audioCtx: null,
  nextId: 0
};

function setRootFallTime() {
  document.documentElement.style.setProperty("--fall-time", `${FALL_TIME}ms`);
}

function ensureAudio() {
  if (state.muted) return null;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;

  if (!state.audioCtx) {
    state.audioCtx = new AudioContext();
  }

  if (state.audioCtx.state === "suspended") {
    state.audioCtx.resume();
  }

  return state.audioCtx;
}

function playTone(frequency, duration = 0.12, type = "sine", gainValue = 0.08, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 0.92), start + duration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playNoise(duration = 0.06, gainValue = 0.035, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = "highpass";
  filter.frequency.setValueAtTime(1800, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
  source.stop(start + duration);
}

function playCountdownSound(number) {
  playTone(number === "¡Ya!" ? 880 : 440 + Number(number) * 90, 0.13, "triangle", 0.06);
}

function playHitSound(quality, ingredientType) {
  const baseTone = INGREDIENTS[ingredientType]?.tone || 660;

  if (quality === "perfect") {
    playTone(baseTone, 0.1, "sine", 0.08);
    playTone(baseTone * 1.5, 0.12, "triangle", 0.05, 0.05);
    return;
  }

  if (quality === "great") {
    playTone(baseTone, 0.11, "triangle", 0.07);
    return;
  }

  playTone(baseTone * 0.75, 0.09, "sine", 0.05);
}

function playMissSound() {
  playTone(150, 0.13, "sawtooth", 0.045);
}

function startBackingBeat() {
  let step = 0;
  stopBackingBeat();

  state.beatTimer = window.setInterval(() => {
    if (!state.running || state.muted) return;

    if (step % 4 === 0) {
      playTone(92, 0.08, "sine", 0.07);
    }

    if (step % 2 === 1) {
      playNoise(0.045, 0.025);
    }

    if (step % 8 === 6) {
      playTone(330, 0.08, "triangle", 0.025);
    }

    step += 1;
  }, 320);
}

function stopBackingBeat() {
  if (state.beatTimer) {
    window.clearInterval(state.beatTimer);
    state.beatTimer = null;
  }
}

function resetGameState() {
  state.timers.forEach((timer) => window.clearTimeout(timer));
  state.timers = [];
  stopBackingBeat();

  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.hits = 0;
  state.misses = 0;
  state.resolved = 0;
  state.running = false;
  state.nextId = 0;

  track.innerHTML = "";
  floatingFeedback.textContent = "";
  countdown.textContent = "";
  updateHud();
}

function updateHud() {
  const played = state.hits + state.misses;
  const accuracy = played === 0 ? 100 : Math.max(0, Math.round((state.hits / played) * 100));
  const progress = Math.min(100, Math.round((state.resolved / beatmap.length) * 100));

  scoreDisplay.textContent = state.score;
  comboDisplay.textContent = state.combo;
  bestComboDisplay.textContent = state.bestCombo;
  accuracyDisplay.textContent = `${accuracy}%`;
  progressFill.style.width = `${progress}%`;
}

function showCountdown(value) {
  countdown.textContent = value;
  countdown.classList.remove("show");
  void countdown.offsetWidth;
  countdown.classList.add("show");
  playCountdownSound(value);
}

function showFeedback(text, tone = "normal") {
  floatingFeedback.textContent = text;
  floatingFeedback.dataset.tone = tone;
  floatingFeedback.classList.remove("show");
  void floatingFeedback.offsetWidth;
  floatingFeedback.classList.add("show");

  window.clearTimeout(state.feedbackTimer);
  state.feedbackTimer = window.setTimeout(() => {
    floatingFeedback.classList.remove("show");
  }, 530);
}

function createNote(noteData) {
  if (!state.running) return;

  const ingredient = INGREDIENTS[noteData.type] || INGREDIENTS.tomato;
  const note = document.createElement("div");

  note.className = `note ${noteData.type}`;
  note.dataset.id = String(state.nextId);
  note.dataset.type = noteData.type;
  note.dataset.icon = ingredient.icon;
  note.dataset.resolved = "false";
  note.style.left = `${ingredient.lane}%`;
  note.title = ingredient.label;

  state.nextId += 1;

  note.addEventListener("animationend", () => {
    if (note.dataset.resolved === "true") return;
    registerMiss(note, false);
  });

  track.appendChild(note);
}

function scheduleGame() {
  beatmap.forEach((noteData) => {
    const timer = window.setTimeout(() => createNote(noteData), noteData.time);
    state.timers.push(timer);
  });

  const endTimer = window.setTimeout(() => {
    if (state.running && state.resolved >= beatmap.length) {
      finishGame();
    }
  }, beatmap[beatmap.length - 1].time + FALL_TIME + 900);

  state.timers.push(endTimer);
}

function startGame() {
  resetGameState();
  setRootFallTime();
  ensureAudio();

  startButton.disabled = true;
  startButton.textContent = "Preparando receta...";
  gameMessage.textContent = "Mira el plato. Cuando el ingrediente cruce la línea, presiona D, espacio o toca la zona.";

  const steps = ["3", "2", "1", "¡Ya!"];
  steps.forEach((step, index) => {
    const timer = window.setTimeout(() => {
      showCountdown(step);

      if (step === "¡Ya!") {
        state.running = true;
        startBackingBeat();
        scheduleGame();
        startButton.textContent = "Partida en curso";
      }
    }, index * 720);

    state.timers.push(timer);
  });
}

function getTargetCenter() {
  const targetRect = targetZone.getBoundingClientRect();
  const trackRect = track.getBoundingClientRect();
  return targetRect.top + targetRect.height / 2 - trackRect.top;
}

function getNoteCenter(note) {
  const noteRect = note.getBoundingClientRect();
  const trackRect = track.getBoundingClientRect();
  return noteRect.top + noteRect.height / 2 - trackRect.top;
}

function findClosestNote() {
  const notes = [...track.querySelectorAll('.note[data-resolved="false"]')];
  const targetCenter = getTargetCenter();

  return notes.reduce((closest, note) => {
    const distance = Math.abs(getNoteCenter(note) - targetCenter);

    if (!closest || distance < closest.distance) {
      return { note, distance };
    }

    return closest;
  }, null);
}

function judgeHit(distance) {
  if (distance <= HIT_WINDOWS.perfect) return { quality: "perfect", label: "Perfecto", points: 30 };
  if (distance <= HIT_WINDOWS.great) return { quality: "great", label: "Genial", points: 18 };
  if (distance <= HIT_WINDOWS.good) return { quality: "good", label: "Bien", points: 10 };
  return null;
}

function registerHit(note, judgement) {
  note.dataset.resolved = "true";
  note.classList.add("is-hit");

  state.hits += 1;
  state.resolved += 1;
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.score += judgement.points + Math.min(20, state.combo);

  playHitSound(judgement.quality, note.dataset.type);
  showFeedback(judgement.quality === "perfect" ? "¡Perfecto!" : `¡${judgement.label}!`, judgement.quality);

  window.setTimeout(() => note.remove(), 210);
  updateHud();
  maybeFinishGame();
}

function registerMiss(note, manual = true) {
  if (note && note.dataset.resolved === "true") return;

  if (note) {
    note.dataset.resolved = "true";
    note.classList.add("is-missed");
    window.setTimeout(() => note.remove(), 170);
  }

  state.misses += 1;
  state.resolved += note ? 1 : 0;
  state.combo = 0;
  state.score = Math.max(0, state.score - (manual ? 5 : 3));

  playMissSound();
  showFeedback(manual ? "Muy pronto" : "Se fue", "miss");
  updateHud();
  maybeFinishGame();
}

function handleRhythmInput(event) {
  if (event?.type === "keydown") {
    const key = event.key.toLowerCase();
    const validKey = key === "d" || key === " " || key === "spacebar";
    if (!validKey) return;
    event.preventDefault();
  }

  if (!state.running) return;

  keyD.classList.add("active");
  window.setTimeout(() => keyD.classList.remove("active"), 120);

  const closest = findClosestNote();

  if (!closest) {
    registerMiss(null, true);
    return;
  }

  const judgement = judgeHit(closest.distance);

  if (!judgement) {
    registerMiss(null, true);
    return;
  }

  registerHit(closest.note, judgement);
}

function maybeFinishGame() {
  if (state.running && state.resolved >= beatmap.length) {
    finishGame();
  }
}

function finishGame() {
  state.running = false;
  state.timers.forEach((timer) => window.clearTimeout(timer));
  state.timers = [];
  stopBackingBeat();

  track.querySelectorAll(".note").forEach((note) => note.remove());

  const played = state.hits + state.misses;
  const accuracy = played === 0 ? 0 : Math.round((state.hits / played) * 100);
  const verdict = accuracy >= 90
    ? "Chef musical nivel leyenda. Insoportable, pero admirable."
    : accuracy >= 70
      ? "Buena receta. No ganó MasterChef, pero sobrevivió con dignidad."
      : "La cocina quedó rara, pero el ritmo se entrena. Otra ronda y menos drama.";

  showFeedback("¡Fin!", "end");
  playTone(523.25, 0.12, "triangle", 0.06);
  playTone(659.25, 0.12, "triangle", 0.06, 0.12);
  playTone(783.99, 0.18, "triangle", 0.06, 0.24);

  startButton.disabled = false;
  startButton.textContent = "Jugar otra vez";
  gameMessage.textContent = `${verdict} Puntaje final: ${state.score}. Precisión: ${accuracy}%.`;
  updateHud();
}

function toggleSound() {
  state.muted = !state.muted;
  soundButton.classList.toggle("is-muted", state.muted);
  soundButton.setAttribute("aria-pressed", String(state.muted));
  soundButton.textContent = state.muted ? "🔇 Silencio" : "🔊 Sonido";

  if (!state.muted) {
    ensureAudio();
    playTone(660, 0.08, "triangle", 0.04);
  }
}

startButton.addEventListener("click", startGame);
soundButton.addEventListener("click", toggleSound);
document.addEventListener("keydown", handleRhythmInput);
targetZone.addEventListener("pointerdown", handleRhythmInput);
targetZone.addEventListener("keydown", handleRhythmInput);

setRootFallTime();
updateHud();
