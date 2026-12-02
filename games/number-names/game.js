// Number Names Game — AdaEduGames
// 10 alternating rounds: 5x Number -> Name (write in book) and 5x Name -> Number (write in book)

const TOTAL_ROUNDS = 10;

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
];

const TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'
];

const settings = {
  digits: 3 // 1 (0..9), 2 (10..99), 3 (100..1000)
};

let pendingDigits = 3;

// Game Session State
let rounds = [];          // [{ num: number, words: string, mode: 'num-to-word' | 'word-to-num' }]
let currentRoundIdx = 0;  // 0..9
let roundResults = [];    // Array of booleans for graded rounds
let phase = 'AWAITING_GRADE'; // 'AWAITING_GRADE' | 'AWAITING_NEXT' | 'GAME_OVER'

// DOM Elements
const scoreboardEl = document.getElementById('scoreboard');
const roundBadgeEl = document.getElementById('round-badge');
const modePillEl = document.getElementById('mode-pill');
const promptCardEl = document.getElementById('prompt-card');
const promptDisplayEl = document.getElementById('prompt-display');
const answerRevealPillEl = document.getElementById('answer-reveal-pill');
const answerRevealTextEl = document.getElementById('answer-reveal-text');
const peekBtnEl = document.getElementById('peek-btn');
const btnNextEl = document.getElementById('btn-next');
const btnCorrectEl = document.getElementById('btn-correct');
const btnWrongEl = document.getElementById('btn-wrong');

const settingsModalEl = document.getElementById('settings-modal');
const settingsHintEl = document.getElementById('settings-hint');

// Convert 0..1000 to English number words (e.g. 302 -> "three hundred and two")
function numberToWords(n) {
  if (n < 0 || n > 1000 || !Number.isInteger(n)) {
    return String(n);
  }
  if (n === 1000) return 'one thousand';
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o === 0 ? TENS[t] : `${TENS[t]}-${ONES[o]}`;
  }
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return rem === 0
    ? `${ONES[h]} hundred`
    : `${ONES[h]} hundred and ${numberToWords(rem)}`;
}

function getRangeForDigits(digits) {
  if (digits === 1) return { min: 0, max: 9 };
  if (digits === 2) return { min: 10, max: 99 };
  return { min: 100, max: 1000 };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Persistent Settings
function loadSettings() {
  try {
    const savedDigits = parseInt(localStorage.getItem('number_names_digits'), 10);
    if ([1, 2, 3].includes(savedDigits)) {
      settings.digits = savedDigits;
    }
  } catch (e) {
    console.warn('Could not load Number Names settings', e);
  }
  pendingDigits = settings.digits;
}

function saveSettings() {
  try {
    localStorage.setItem('number_names_digits', String(settings.digits));
  } catch (e) {
    console.warn('Could not save Number Names settings', e);
  }
}

// Generate 10 unique numbers and alternate modes (5 Number->Name, 5 Name->Number)
function buildRounds(digits) {
  const { min, max } = getRangeForDigits(digits);
  const picked = new Set();

  while (picked.size < TOTAL_ROUNDS) {
    picked.add(randomInt(min, max));
  }

  // Shuffle picked numbers cleanly (Fisher-Yates)
  const nums = Array.from(picked);
  for (let i = nums.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }

  return nums.map((num, idx) => ({
    num,
    words: numberToWords(num),
    mode: idx % 2 === 0 ? 'num-to-word' : 'word-to-num'
  }));
}

// Start / Reset Game
function startGame() {
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();

  rounds = buildRounds(settings.digits);
  currentRoundIdx = 0;
  roundResults = [];
  phase = 'AWAITING_GRADE';

  updateModePill();
  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

function updateModePill() {
  if (!modePillEl) return;
  const label = settings.digits === 1
    ? '1 Digit (0–9)'
    : settings.digits === 2
      ? '2 Digits (10–99)'
      : '3 Digits (100–1000)';
  modePillEl.textContent = label;
}

function renderRound(animate = true) {
  const round = rounds[currentRoundIdx];
  if (!round) return;

  promptCardEl.classList.remove('box-correct', 'box-wrong', 'card-enter');
  if (animate) {
    void promptCardEl.offsetWidth;
    promptCardEl.classList.add('card-enter');
  }

  const isNumToWord = round.mode === 'num-to-word';

  promptDisplayEl.classList.remove('prompt-display--number', 'prompt-display--words');
  if (isNumToWord) {
    promptDisplayEl.classList.add('prompt-display--number');
    promptDisplayEl.textContent = String(round.num);
  } else {
    promptDisplayEl.classList.add('prompt-display--words');
    promptDisplayEl.textContent = round.words;
  }

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `Round ${currentRoundIdx + 1} of ${TOTAL_ROUNDS}`;
  }

  hideAnswerReveal();
  if (peekBtnEl) {
    peekBtnEl.classList.remove('hidden');
  }
}

function showAnswerReveal(gradeResult = null) {
  const round = rounds[currentRoundIdx];
  if (!round || !answerRevealPillEl || !answerRevealTextEl) return;

  const expectedAnswer = round.mode === 'num-to-word' ? round.words : String(round.num);
  answerRevealTextEl.textContent = expectedAnswer;

  answerRevealPillEl.classList.remove(
    'hidden',
    'answer-reveal-pill--correct',
    'answer-reveal-pill--wrong'
  );
  if (gradeResult === true) {
    answerRevealPillEl.classList.add('answer-reveal-pill--correct');
  } else if (gradeResult === false) {
    answerRevealPillEl.classList.add('answer-reveal-pill--wrong');
  }
}

function hideAnswerReveal() {
  if (!answerRevealPillEl) return;
  answerRevealPillEl.classList.add('hidden');
  answerRevealPillEl.classList.remove('answer-reveal-pill--correct', 'answer-reveal-pill--wrong');
}

function updateControlsUI() {
  const isLastRound = currentRoundIdx >= TOTAL_ROUNDS - 1;

  if (phase === 'AWAITING_GRADE') {
    btnCorrectEl.disabled = false;
    btnWrongEl.disabled = false;
    btnNextEl.disabled = true;
    btnNextEl.textContent = isLastRound ? 'Finish 🎉' : 'Next ➡️';
    if (scoreboardEl) scoreboardEl.classList.remove('scoreboard-active-tap');
  } else if (phase === 'AWAITING_NEXT') {
    btnCorrectEl.disabled = true;
    btnWrongEl.disabled = true;
    btnNextEl.disabled = false;
    btnNextEl.textContent = isLastRound ? 'Finish 🎉' : 'Next ➡️';
    if (scoreboardEl) scoreboardEl.classList.add('scoreboard-active-tap');
  } else {
    btnCorrectEl.disabled = true;
    btnWrongEl.disabled = true;
    btnNextEl.disabled = true;
    if (scoreboardEl) scoreboardEl.classList.remove('scoreboard-active-tap');
  }
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  for (let i = 0; i < TOTAL_ROUNDS; i += 1) {
    const marker = document.createElement('span');
    if (i < roundResults.length) {
      marker.innerText = roundResults[i] ? '✅' : '❌';
    } else {
      marker.innerText = '⚪';
      marker.style.opacity = (i === currentRoundIdx && phase !== 'GAME_OVER') ? '0.85' : '0.3';
    }
    scoreboardEl.appendChild(marker);
  }
}

// Adult grades the child's written work in their book
function gradeRound(isCorrect) {
  if (phase !== 'AWAITING_GRADE') return;

  phase = 'AWAITING_NEXT';
  roundResults.push(isCorrect);

  promptCardEl.classList.remove('box-correct', 'box-wrong');
  promptCardEl.classList.add(isCorrect ? 'box-correct' : 'box-wrong');

  showAnswerReveal(isCorrect);
  if (peekBtnEl) {
    peekBtnEl.classList.add('hidden');
  }

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();
  updateControlsUI();
}

// Advance to next round or finish after Round 10
function advanceRound() {
  if (phase !== 'AWAITING_NEXT') return;

  if (currentRoundIdx >= TOTAL_ROUNDS - 1) {
    endGame();
    return;
  }

  currentRoundIdx += 1;
  phase = 'AWAITING_GRADE';
  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

// Emoji Feedback Animation (Matches GreaterthanLesserthanGame & Count Up)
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

// Game Over Modal
function endGame() {
  phase = 'GAME_OVER';
  updateControlsUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = roundResults.filter(Boolean).length;
  let numToWordScore = 0;
  let wordToNumScore = 0;
  rounds.forEach((r, idx) => {
    if (roundResults[idx]) {
      if (r.mode === 'num-to-word') numToWordScore += 1;
      else wordToNumScore += 1;
    }
  });

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] z-50 w-80 md:w-96 animate-popIn';

  const title = score >= 8 ? '🎉 Amazing Job!' : '🎉 All Done!';

  modal.innerHTML = `
    <div class="text-3xl md:text-4xl font-black text-white mb-2">${title}</div>
    <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-3">Score: ${score} / ${TOTAL_ROUNDS}</div>
    <div class="text-xs md:text-sm text-indigo-200 font-bold bg-slate-900/70 border border-slate-700 rounded-2xl py-2 px-3 mb-6">
      🔢→📝 Write Name: ${numToWordScore}/5 &nbsp;•&nbsp; 📝→🔢 Write Number: ${wordToNumScore}/5
    </div>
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

function getSettingsHintText(digits) {
  const rangeStr = digits === 1
    ? '0 to 9'
    : digits === 2
      ? '10 to 99'
      : '100 to 1000 (1000 included)';
  return `🔢 <b>${digits} Digit${digits > 1 ? 's' : ''}</b> (${rangeStr})<br>10 alternating rounds: 5 write-the-name &amp; 5 write-the-number.`;
}

function updateSettingsUI() {
  [1, 2, 3].forEach((d) => {
    const btn = document.getElementById(`opt-digit-${d}`);
    if (btn) {
      btn.classList.toggle('setting-pill-active', pendingDigits === d);
    }
  });

  if (settingsHintEl) {
    settingsHintEl.innerHTML = getSettingsHintText(pendingDigits);
  }
}

function saveAndApplySettings() {
  settings.digits = pendingDigits;
  saveSettings();
  closeSettingsModal();
  startGame();
}

if (settingsModalEl) {
  settingsModalEl.addEventListener('click', (e) => {
    if (e.target === settingsModalEl) {
      closeSettingsModal();
    }
  });
}

// Discreet Adult Hold-to-Peek on active ungraded card
if (peekBtnEl) {
  const startPeek = (e) => {
    if (phase !== 'AWAITING_GRADE') return;
    e.preventDefault();
    e.stopPropagation();
    showAnswerReveal(null);
  };
  const endPeek = (e) => {
    if (phase !== 'AWAITING_GRADE') return;
    e.preventDefault();
    e.stopPropagation();
    hideAnswerReveal();
  };
  peekBtnEl.addEventListener('pointerdown', startPeek);
  peekBtnEl.addEventListener('pointerup', endPeek);
  peekBtnEl.addEventListener('pointerleave', endPeek);
  peekBtnEl.addEventListener('pointercancel', endPeek);
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSettingsModal();
    return;
  }
  if (e.key === 'Enter' || e.key === 'ArrowRight') {
    if (phase === 'AWAITING_NEXT') advanceRound();
  }
});

// Initialize on load
window.onload = () => {
  loadSettings();
  startGame();
};
