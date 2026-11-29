// Count Up Game — Counting 0 to 1000
// Matches GreaterthanLesserthanGame design philosophy

const settings = {
  digits: 1,        // 1 (0..10), 2 (10..100), 3 (100..1000)
  seriesLength: 10, // Default 10
  difficulty: 'easy' // 'easy', 'medium', 'hard'
};

let pendingDigits = 1;
let pendingSeriesLength = 10;
let pendingDifficulty = 'easy';

// Game Session State
let startNumber = 0;
let currentStep = 0;      // 0 = initial anchor number; 1..seriesLength = child answers
let phase = 'AWAITING_NEXT'; // 'AWAITING_NEXT' | 'AWAITING_GRADE' | 'TRANSITIONING' | 'GAME_OVER'
let visibleIndices = new Set();
let stepResults = [];     // Array of true/false for steps 1..seriesLength
let trailHistory = [];    // Past steps pushed upward as numbers advance

// DOM Elements
const scoreboardEl = document.getElementById('scoreboard');
const stepBadgeEl = document.getElementById('step-badge');
const modePillEl = document.getElementById('mode-pill');
const historyTrailEl = document.getElementById('history-trail');
const activeCardEl = document.getElementById('active-card');
const activeDisplayEl = document.getElementById('active-number-display');
const peekBtnEl = document.getElementById('peek-btn');
const turnPromptEl = document.getElementById('turn-prompt');
const btnNextEl = document.getElementById('btn-next');
const btnCorrectEl = document.getElementById('btn-correct');
const btnWrongEl = document.getElementById('btn-wrong');
const playAreaEl = document.getElementById('play-area');

const settingsModalEl = document.getElementById('settings-modal');
const settingsHintEl = document.getElementById('settings-hint');
const seriesLengthInputEl = document.getElementById('series-length-input');

// Range config per digit selection
function getRangeForDigits(digits) {
  if (digits === 1) return { min: 0, max: 10 };
  if (digits === 2) return { min: 10, max: 100 };
  return { min: 100, max: 1000 };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Persistent Settings
function loadSettings() {
  try {
    const savedDigits = parseInt(localStorage.getItem('count_up_digits'), 10);
    if ([1, 2, 3].includes(savedDigits)) settings.digits = savedDigits;

    const savedLen = parseInt(localStorage.getItem('count_up_series_length'), 10);
    if (!Number.isNaN(savedLen) && savedLen >= 1 && savedLen <= 100) {
      settings.seriesLength = savedLen;
    }

    const savedDiff = localStorage.getItem('count_up_difficulty');
    if (['easy', 'medium', 'hard'].includes(savedDiff)) {
      settings.difficulty = savedDiff;
    }
  } catch (e) {
    console.warn('Could not load Count Up settings', e);
  }
  pendingDigits = settings.digits;
  pendingSeriesLength = settings.seriesLength;
  pendingDifficulty = settings.difficulty;
}

function saveSettings() {
  try {
    localStorage.setItem('count_up_digits', String(settings.digits));
    localStorage.setItem('count_up_series_length', String(settings.seriesLength));
    localStorage.setItem('count_up_difficulty', settings.difficulty);
  } catch (e) {
    console.warn('Could not save Count Up settings', e);
  }
}

// Build visibility schedule based on Easy / Medium / Hard
function generateVisibilitySet(length, difficulty) {
  const set = new Set([0]); // First number always shows up

  if (difficulty === 'easy') {
    // First and every alternate number shows up (0, 2, 4, 6, ...)
    for (let i = 2; i <= length; i += 2) {
      set.add(i);
    }
  } else if (difficulty === 'medium') {
    // First and every 3rd to 5th number shows up randomly
    let idx = 0;
    while (idx <= length) {
      idx += randomInt(3, 5);
      if (idx <= length) set.add(idx);
    }
  } else {
    // Hard: First and every 12th to 15th number shows up randomly
    let idx = 0;
    while (idx <= length) {
      idx += randomInt(12, 15);
      if (idx <= length) set.add(idx);
    }
  }

  return set;
}

// Pick random starting number inside [min, max] (10, 100, 1000 included)
function pickStartNumber(digits) {
  const { min, max } = getRangeForDigits(digits);
  return randomInt(min, max);
}

// Start / Reset Game
function startGame() {
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();

  startNumber = pickStartNumber(settings.digits);
  currentStep = 0;
  phase = 'AWAITING_NEXT';
  stepResults = [];
  trailHistory = [];
  visibleIndices = generateVisibilitySet(settings.seriesLength, settings.difficulty);

  updateModePill();
  renderTrail();
  renderActiveCard(false);
  updateScoreboardUI();
  updateControlsUI();
}

function updateModePill() {
  if (!modePillEl) return;
  const digitLabel = settings.digits === 1 ? '1 Digit (0–10)' : settings.digits === 2 ? '2 Digits (10–100)' : '3 Digits (100–1000)';
  const diffLabel = settings.difficulty.charAt(0).toUpperCase() + settings.difficulty.slice(1);
  modePillEl.textContent = `${digitLabel} • ${diffLabel}`;
}

function renderActiveCard(animate = true, peekOverride = false) {
  const currentNum = startNumber + currentStep;
  const isVisible = visibleIndices.has(currentStep) || peekOverride;

  activeCardEl.classList.remove('box-correct', 'box-wrong', 'active-number-card--mystery', 'card-enter');
  activeDisplayEl.classList.remove('count-number-display--mystery');

  if (animate) {
    void activeCardEl.offsetWidth;
    activeCardEl.classList.add('card-enter');
  }

  if (isVisible) {
    activeDisplayEl.textContent = String(currentNum);
  } else {
    activeDisplayEl.textContent = '?';
    activeDisplayEl.classList.add('count-number-display--mystery');
    activeCardEl.classList.add('active-number-card--mystery');
  }

  if (peekBtnEl) {
    if (visibleIndices.has(currentStep) || peekOverride) {
      peekBtnEl.classList.add('hidden');
    } else {
      peekBtnEl.classList.remove('hidden');
    }
  }

  if (stepBadgeEl) {
    if (currentStep === 0) {
      stepBadgeEl.textContent = 'Start';
    } else {
      stepBadgeEl.textContent = `Step ${currentStep} of ${settings.seriesLength}`;
    }
  }
}

function renderTrail() {
  if (!historyTrailEl) return;
  historyTrailEl.innerHTML = '';

  // Keep up to 5 most recent items above the center card, fading upward progressively
  const maxVisibleTrail = 5;
  const recent = trailHistory.slice(-maxVisibleTrail);
  const fadeOpacities = [0.68, 0.44, 0.25, 0.12, 0.04];
  const scales = [0.92, 0.84, 0.76, 0.68, 0.60];

  // Iterate from newest (bottom of column-reverse) to oldest (top)
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const item = recent[i];
    const age = recent.length - 1 - i; // 0 = just moved up
    const div = document.createElement('div');
    div.className = 'trail-item';
    if (!item.shown) div.classList.add('trail-item--hidden');
    if (item.result === true) div.classList.add('trail-item--correct');
    if (item.result === false) div.classList.add('trail-item--wrong');

    div.textContent = item.shown ? String(item.value) : '?';
    div.style.opacity = String(fadeOpacities[age] ?? 0.04);
    div.style.transform = `scale(${scales[age] ?? 0.6})`;

    historyTrailEl.appendChild(div);
  }
}

function updateControlsUI() {
  if (phase === 'AWAITING_NEXT') {
    btnNextEl.disabled = false;
    btnCorrectEl.disabled = true;
    btnWrongEl.disabled = true;
    turnPromptEl.textContent = 'Write the next number, then tap Next';
  } else if (phase === 'AWAITING_GRADE') {
    btnNextEl.disabled = true;
    btnCorrectEl.disabled = false;
    btnWrongEl.disabled = false;
    turnPromptEl.textContent = 'Adult check: Tap Correct or Wrong';
  } else {
    btnNextEl.disabled = true;
    btnCorrectEl.disabled = true;
    btnWrongEl.disabled = true;
  }
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  if (settings.seriesLength <= 15) {
    for (let i = 0; i < settings.seriesLength; i += 1) {
      const marker = document.createElement('span');
      if (i < stepResults.length) {
        marker.innerText = stepResults[i] ? '✅' : '❌';
      } else {
        marker.innerText = '⚪';
        marker.style.opacity = (i === stepResults.length && phase !== 'GAME_OVER') ? '0.75' : '0.3';
      }
      scoreboardEl.appendChild(marker);
    }
  } else {
    const correctCount = stepResults.filter(Boolean).length;
    const wrongCount = stepResults.length - correctCount;
    scoreboardEl.innerHTML = `
      <span class="text-sm font-black text-indigo-200">Progress: ${stepResults.length} / ${settings.seriesLength}</span>
      <span class="text-slate-500">•</span>
      <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
      <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
    `;
  }
}

// Child presses Next: current number moves up into fading trail, next number enters center
function advanceStep() {
  if (phase !== 'AWAITING_NEXT') return;
  if (currentStep >= settings.seriesLength) return;

  const prevResult = currentStep === 0 ? null : stepResults[currentStep - 1];
  const wasGraded = currentStep > 0 && stepResults.length >= currentStep;
  trailHistory.push({
    value: startNumber + currentStep,
    shown: visibleIndices.has(currentStep) || wasGraded,
    result: prevResult
  });

  currentStep += 1;
  phase = 'AWAITING_GRADE';

  renderTrail();
  renderActiveCard(true);
  updateControlsUI();
}

// Adult chooses Correct or Wrong
function gradeStep(isCorrect) {
  if (phase !== 'AWAITING_GRADE') return;
  phase = 'TRANSITIONING';

  stepResults.push(isCorrect);
  // Reveal the number as soon as the adult grades it so it appears clearly as it goes up
  renderActiveCard(false, true);
  activeCardEl.classList.add(isCorrect ? 'box-correct' : 'box-wrong');

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();
  updateControlsUI();

  if (currentStep >= settings.seriesLength) {
    setTimeout(() => {
      endGame();
    }, 650);
  } else {
    setTimeout(() => {
      activeCardEl.classList.remove('box-correct', 'box-wrong');
      phase = 'AWAITING_NEXT';
      updateControlsUI();
    }, 450);
  }
}

// Emoji Feedback Animation (Matches GreaterthanLesserthanGame)
function showEmojiFeedback(isCorrect) {
  const emoji = document.createElement('div');
  emoji.classList.add('emoji-feedback');

  if (isCorrect) {
    emoji.innerText = '✅😉👍';
    emoji.classList.add('fly-up');
  } else {
    emoji.innerText = '❌😟❌';
    emoji.classList.add('fly-down');
  }

  document.body.appendChild(emoji);
  setTimeout(() => {
    emoji.remove();
  }, 2000);
}

// Game Over Modal (Matches GreaterthanLesserthanGame)
function endGame() {
  phase = 'GAME_OVER';
  updateControlsUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = stepResults.filter(Boolean).length;
  const total = settings.seriesLength;
  const endNum = startNumber + total;

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] z-50 w-80 md:w-96 animate-popIn';

  const title = score >= Math.ceil(total * 0.8) ? '🎉 Amazing Job!' : '🎉 Series Complete!';

  modal.innerHTML = `
    <div class="text-3xl md:text-4xl font-black text-white mb-2">${title}</div>
    <div class="text-sm md:text-base text-indigo-200 font-bold mb-2">Counted ${startNumber} → ${endNum}</div>
    <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-6">Score: ${score} / ${total}</div>
    <div class="flex flex-col gap-3">
      <button type="button" onclick="startGame()" class="w-full min-h-[52px] py-3.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Play Again 🔄</button>
      <a href="../../index.html" class="w-full min-h-[52px] py-3.5 bg-slate-700 hover:bg-slate-600 active:bg-slate-800 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center no-underline">🏠 All Games</a>
    </div>
  `;

  document.body.appendChild(modal);
}

// Settings Modal Handlers
function openSettingsModal() {
  pendingDigits = settings.digits;
  pendingSeriesLength = settings.seriesLength;
  pendingDifficulty = settings.difficulty;

  if (seriesLengthInputEl) {
    seriesLengthInputEl.value = String(pendingSeriesLength);
  }
  updateSettingsUI();
  if (settingsModalEl) {
    settingsModalEl.classList.remove('hidden');
  }
}

function closeSettingsModal() {
  if (settingsModalEl) {
    settingsModalEl.classList.add('hidden');
  }
}

function selectDigitSetting(d) {
  pendingDigits = d;
  updateSettingsUI();
}

function selectDifficultySetting(diff) {
  pendingDifficulty = diff;
  updateSettingsUI();
}

function getSettingsHintText(digits, difficulty, len) {
  const rangeStr = digits === 1 ? '0 to 10 (10 included)' : digits === 2 ? '10 to 100 (100 included)' : '100 to 1000 (1000 included)';
  let diffStr = '';
  if (difficulty === 'easy') {
    diffStr = 'First and every alternate number shows up.';
  } else if (difficulty === 'medium') {
    diffStr = 'First and every 3rd to 5th number shows up randomly.';
  } else {
    diffStr = 'First and every 12th to 15th number shows up randomly.';
  }
  return `🔢 <b>${digits} Digit${digits > 1 ? 's' : ''}</b> (${rangeStr}) • Series of <b>${len}</b>.<br>${diffStr}`;
}

function updateSettingsUI() {
  [1, 2, 3].forEach((d) => {
    const btn = document.getElementById(`opt-digit-${d}`);
    if (btn) {
      btn.classList.toggle('setting-pill-active', pendingDigits === d);
    }
  });

  ['easy', 'medium', 'hard'].forEach((diff) => {
    const btn = document.getElementById(`opt-diff-${diff}`);
    if (btn) {
      btn.classList.toggle('setting-pill-active', pendingDifficulty === diff);
    }
  });

  const parsedLen = seriesLengthInputEl ? parseInt(seriesLengthInputEl.value, 10) : pendingSeriesLength;
  const safeLen = (!Number.isNaN(parsedLen) && parsedLen >= 1 && parsedLen <= 100) ? parsedLen : 10;

  if (settingsHintEl) {
    settingsHintEl.innerHTML = getSettingsHintText(pendingDigits, pendingDifficulty, safeLen);
  }
}

function saveAndApplySettings() {
  let rawLen = seriesLengthInputEl ? parseInt(seriesLengthInputEl.value, 10) : 10;
  if (Number.isNaN(rawLen) || rawLen < 1) rawLen = 10;
  if (rawLen > 100) rawLen = 100;

  settings.digits = pendingDigits;
  settings.seriesLength = rawLen;
  settings.difficulty = pendingDifficulty;

  saveSettings();
  closeSettingsModal();
  startGame();
}

if (seriesLengthInputEl) {
  seriesLengthInputEl.addEventListener('input', () => {
    updateSettingsUI();
  });
}

if (settingsModalEl) {
  settingsModalEl.addEventListener('click', (e) => {
    if (e.target === settingsModalEl) {
      closeSettingsModal();
    }
  });
}

// Discreet Adult Hold-to-Peek on mystery '?' cards
if (peekBtnEl) {
  const startPeek = (e) => {
    e.preventDefault();
    e.stopPropagation();
    renderActiveCard(false, true);
  };
  const endPeek = (e) => {
    e.preventDefault();
    e.stopPropagation();
    renderActiveCard(false, false);
  };
  peekBtnEl.addEventListener('pointerdown', startPeek);
  peekBtnEl.addEventListener('pointerup', endPeek);
  peekBtnEl.addEventListener('pointerleave', endPeek);
  peekBtnEl.addEventListener('pointercancel', endPeek);
}

// Keyboard shortcuts for convenience
window.addEventListener('keydown', (e) => {
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) return;
  if (e.key === 'Enter' || e.key === 'ArrowRight') {
    if (phase === 'AWAITING_NEXT') advanceStep();
  }
});

// Initialize on load
window.onload = () => {
  loadSettings();
  startGame();
};
