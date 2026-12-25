// Number Names Game — AdaEduGames
// Alternating rounds: Number -> Name (write in book) and Name -> Number (write in book)

const DEFAULT_ROUNDS = 10;

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
];

const TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'
];

const LEVELS_BY_DIGITS = {
  1: [],
  2: [
    { id: '10', label: '10 Multiple', sub: '10, 20, 30…' },
    { id: '5', label: '5 Multiple', sub: '10, 15, 20…' },
    { id: 'all', label: 'All', sub: '10 to 99' }
  ],
  3: [
    { id: '100', label: '100 Multiple', sub: '100, 200…' },
    { id: '10', label: '10 Multiple', sub: '100, 110…' },
    { id: '5', label: '5 Multiple', sub: '100, 105…' },
    { id: 'all', label: 'All', sub: '100 to 1000' }
  ]
};

const settings = {
  digits: 3,    // 1 (0..9), 2 (10..99), 3 (100..1000)
  level: 'all', // 2 digits: '10'|'5'|'all'; 3 digits: '100'|'10'|'5'|'all'
  totalRounds: DEFAULT_ROUNDS
};

let pendingDigits = 3;
let pendingLevel = 'all';
let pendingRounds = DEFAULT_ROUNDS;

// Game Session State
let rounds = [];          // [{ num: number, words: string, mode: 'num-to-word' | 'word-to-num' }]
let currentRoundIdx = 0;  // 0..9
let roundResults = [];    // Array of booleans for graded rounds
let phase = 'AWAITING_GRADE'; // 'AWAITING_GRADE' | 'AWAITING_NEXT' | 'GAME_OVER'
let isAnswerVisible = false;
let currentAnswerGrade = null;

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
const levelSettingGroupEl = document.getElementById('level-setting-group');
const levelOptionsGridEl = document.getElementById('level-options-grid');
const roundsInputEl = document.getElementById('rounds-input');

function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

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
    return o === 0 ? TENS[t] : `${TENS[t]} ${ONES[o]}`;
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

function normalizeLevelForDigits(digits, level) {
  const levels = LEVELS_BY_DIGITS[digits] || [];
  if (levels.length === 0) return 'all';
  const validIds = levels.map((l) => l.id);
  if (validIds.includes(level)) return level;
  if (digits === 2 && level === '100') return '10';
  return validIds[validIds.length - 1];
}

function getLevelConfig(digits, level) {
  const levels = LEVELS_BY_DIGITS[digits] || [];
  return levels.find((l) => l.id === level) || null;
}

function getNumberPool(digits, level) {
  const { min, max } = getRangeForDigits(digits);
  let step = 1;
  if (digits > 1) {
    if (level === '100') step = 100;
    else if (level === '10') step = 10;
    else if (level === '5') step = 5;
  }
  const pool = [];
  for (let n = min; n <= max; n += 1) {
    if (n % step === 0) {
      pool.push(n);
    }
  }
  return pool;
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Persistent Settings
function loadSettings() {
  try {
    const savedDigits = parseInt(localStorage.getItem('number_names_digits'), 10);
    if ([1, 2, 3].includes(savedDigits)) {
      settings.digits = savedDigits;
    }
    const savedLevel = localStorage.getItem('number_names_level');
    if (savedLevel) {
      settings.level = normalizeLevelForDigits(settings.digits, savedLevel);
    }
    const savedRounds = parseInt(localStorage.getItem('number_names_total_rounds'), 10);
    if (!Number.isNaN(savedRounds) && savedRounds >= 1 && savedRounds <= 30) {
      settings.totalRounds = savedRounds;
    }
  } catch (e) {
    console.warn('Could not load Number Names settings', e);
  }
  pendingDigits = settings.digits;
  pendingLevel = settings.level;
  pendingRounds = settings.totalRounds;
}

function persistLocalSettings() {
  try {
    localStorage.setItem('number_names_digits', String(settings.digits));
    localStorage.setItem('number_names_level', settings.level);
    localStorage.setItem('number_names_total_rounds', String(settings.totalRounds));
  } catch (e) {
    console.warn('Could not save Number Names settings', e);
  }
}

function saveSettings() {
  persistLocalSettings();
  window.CloudSync?.saveSettings('number-names', { ...settings });
}

// Grouped rounds: Name -> Number first, then Number -> Name next
function buildRounds(digits, level, totalRounds = settings.totalRounds) {
  const shuffledPool = shuffleArray(getNumberPool(digits, level));
  const firstHalfCount = Math.ceil(totalRounds / 2);
  let nums;

  if (shuffledPool.length >= totalRounds) {
    nums = shuffledPool.slice(0, totalRounds);
  } else {
    // Pool has fewer items than totalRounds (e.g. 2-digit multiples of 10 has 9 numbers: 10..90).
    // Include every number once, then fill remaining slots avoiding repeats within the same half.
    nums = [...shuffledPool];
    while (nums.length < totalRounds) {
      const inSecondHalf = nums.length >= firstHalfCount;
      const usedInHalf = new Set(inSecondHalf ? nums.slice(firstHalfCount) : nums);
      const candidates = shuffledPool.filter((val) => !usedInHalf.has(val) && val !== nums[nums.length - 1]);
      const fallback = shuffledPool.filter((val) => val !== nums[nums.length - 1]);
      const pickFrom = candidates.length > 0 ? candidates : fallback;
      nums.push(pickFrom[randomInt(0, pickFrom.length - 1)]);
    }
  }

  return nums.map((num, idx) => ({
    num,
    words: capitalizeFirst(numberToWords(num)),
    mode: idx < firstHalfCount ? 'word-to-num' : 'num-to-word'
  }));
}

// Start / Reset Game
function startGame() {
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();

  rounds = buildRounds(settings.digits, settings.level, settings.totalRounds);
  currentRoundIdx = 0;
  roundResults = [];
  phase = 'AWAITING_GRADE';
  window._numberNamesCloudTracker = window._numberNamesCloudTracker || window.CloudSync?.createSessionTracker('number-names') || null;
  window._numberNamesCloudTracker?.startSession();

  updateModePill();
  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

function updateModePill() {
  if (!modePillEl) return;
  if (settings.digits === 1) {
    modePillEl.textContent = '1 Digit (0–9)';
    return;
  }
  const digitLabel = settings.digits === 2 ? '2 Digits' : '3 Digits';
  const levelCfg = getLevelConfig(settings.digits, settings.level);
  modePillEl.textContent = levelCfg ? `${digitLabel} • ${levelCfg.label}` : digitLabel;
}

function renderRound(animate = true) {
  const round = rounds[currentRoundIdx];
  if (!round) return;
  if (animate) {
    window._numberNamesCloudTracker?.markRoundStart();
  }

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
    roundBadgeEl.textContent = `Round ${currentRoundIdx + 1} of ${settings.totalRounds}`;
  }

  currentAnswerGrade = null;
  hideAnswerReveal();
  if (peekBtnEl) {
    peekBtnEl.classList.remove('hidden');
  }
}

function updatePeekBtnUI() {
  if (!peekBtnEl) return;
  peekBtnEl.classList.toggle('is-visible', isAnswerVisible);
  peekBtnEl.setAttribute('aria-pressed', isAnswerVisible ? 'true' : 'false');
  peekBtnEl.title = isAnswerVisible ? 'Hide answer' : 'Show answer';
}

function showAnswerReveal(gradeResult = null) {
  const round = rounds[currentRoundIdx];
  if (!round || !answerRevealPillEl || !answerRevealTextEl) return;

  currentAnswerGrade = gradeResult;
  isAnswerVisible = true;
  const expectedAnswer = round.mode === 'num-to-word' ? capitalizeFirst(round.words) : String(round.num);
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
  updatePeekBtnUI();
}

function hideAnswerReveal() {
  isAnswerVisible = false;
  if (answerRevealPillEl) {
    answerRevealPillEl.classList.add('hidden');
    answerRevealPillEl.classList.remove('answer-reveal-pill--correct', 'answer-reveal-pill--wrong');
  }
  updatePeekBtnUI();
}

function toggleAnswerVisibility() {
  if (isAnswerVisible) {
    hideAnswerReveal();
  } else {
    showAnswerReveal(currentAnswerGrade);
  }
}

function updateControlsUI() {
  const isLastRound = currentRoundIdx >= settings.totalRounds - 1;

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

function createRoundMarkerSvg(mode, status) {
  const palette = {
    correct: { fill: '#10b981', stroke: '#6ee7b7', strokeWidth: '1.8' },
    wrong: { fill: '#f43f5e', stroke: '#fda4af', strokeWidth: '1.8' },
    current: { fill: 'rgba(99, 102, 241, 0.38)', stroke: '#a5b4fc', strokeWidth: '2.2' },
    pending: { fill: 'rgba(148, 163, 184, 0.2)', stroke: 'rgba(226, 232, 240, 0.55)', strokeWidth: '1.8' }
  }[status];

  const isCircle = mode === 'num-to-word';
  const outerShape = isCircle
    ? `<circle cx="12" cy="12" r="9.5" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="${palette.strokeWidth}" />`
    : `<polygon points="12,1.3 22.7,12 12,22.7 1.3,12" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="${palette.strokeWidth}" stroke-linejoin="round" />`;

  let innerMark = '';
  if (status === 'correct') {
    innerMark = isCircle
      ? '<path d="M7.5 12.2 L10.6 15.3 L16.8 8.8" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />'
      : '<path d="M8.1 12.3 L10.7 14.9 L15.9 9.4" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />';
  } else if (status === 'wrong') {
    innerMark = isCircle
      ? '<path d="M8.6 8.6 L15.4 15.4 M15.4 8.6 L8.6 15.4" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" />'
      : '<path d="M9.1 9.1 L14.9 14.9 M14.9 9.1 L9.1 14.9" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />';
  }

  return `<svg viewBox="0 0 24 24" aria-hidden="true">${outerShape}${innerMark}</svg>`;
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  if (settings.totalRounds <= 15) {
    for (let i = 0; i < settings.totalRounds; i += 1) {
      const round = rounds[i];
      const mode = round ? round.mode : (i % 2 === 0 ? 'num-to-word' : 'word-to-num');
      let status = 'pending';
      if (i < roundResults.length) {
        status = roundResults[i] ? 'correct' : 'wrong';
      } else if (i === currentRoundIdx && phase !== 'GAME_OVER') {
        status = 'current';
      }

      const marker = document.createElement('span');
      marker.className = `round-marker round-marker--${status}`;
      const modeLabel = mode === 'num-to-word' ? 'Name the number' : 'Write the number';
      marker.title = (phase === 'GAME_OVER' || phase === 'REVIEW')
        ? `Tap to inspect Round ${i + 1}: ${modeLabel}`
        : `Round ${i + 1}: ${modeLabel}`;
      marker.setAttribute('aria-label', `Round ${i + 1}: ${modeLabel}, ${status}`);
      marker.innerHTML = createRoundMarkerSvg(mode, status);
      if ((phase === 'GAME_OVER' || phase === 'REVIEW') && i < roundResults.length) {
        marker.style.cursor = 'pointer';
        if (phase === 'REVIEW' && i === currentRoundIdx) {
          marker.style.transform = 'scale(1.22)';
          marker.style.filter = 'drop-shadow(0 0 8px rgba(129, 140, 248, 0.95))';
        }
        marker.onclick = (e) => {
          e.stopPropagation();
          if (phase === 'REVIEW') renderReviewRound(i);
          else enterReviewMode(i);
        };
      }
      scoreboardEl.appendChild(marker);
    }
  } else {
    const correctCount = roundResults.filter(Boolean).length;
    const wrongCount = roundResults.length - correctCount;
    scoreboardEl.innerHTML = `
      <span class="text-sm font-black text-indigo-200">Round: ${roundResults.length} / ${settings.totalRounds}</span>
      <span class="text-slate-500">•</span>
      <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
      <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
    `;
  }
}

function enterReviewMode(startIdx = 0) {
  if (!roundResults.length) return;
  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();
  phase = 'REVIEW';
  updateControlsUI();
  renderReviewRound(Math.max(0, Math.min(startIdx, roundResults.length - 1)));
}

function exitReviewMode() {
  const bar = document.getElementById('review-bar');
  if (bar) bar.remove();
  endGame();
}

function renderReviewRound(idx) {
  const r = rounds[idx];
  if (!r || idx >= roundResults.length) return;
  currentRoundIdx = idx;
  const isCorrect = roundResults[idx];

  renderRound(false);
  promptCardEl.classList.remove('box-correct', 'box-wrong');
  promptCardEl.classList.add(isCorrect ? 'box-correct' : 'box-wrong');
  showAnswerReveal(isCorrect);
  if (peekBtnEl) peekBtnEl.classList.remove('hidden');

  let reviewBar = document.getElementById('review-bar');
  if (!reviewBar) {
    reviewBar = document.createElement('div');
    reviewBar.id = 'review-bar';
    reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
    document.body.appendChild(reviewBar);
  }

  const statusText = isCorrect
    ? '<span class="text-emerald-300 font-black">✅ Correct</span>'
    : '<span class="text-rose-300 font-black">❌ Wrong</span>';

  reviewBar.innerHTML = `
    <button type="button" onclick="renderReviewRound(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
    <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
      <span class="text-indigo-300 font-black">Round ${idx + 1}/${settings.totalRounds}:</span>
      ${statusText}
    </div>
    <button type="button" onclick="renderReviewRound(${idx + 1})" ${idx >= roundResults.length - 1 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
    <button type="button" onclick="exitReviewMode()"
      class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
  `;

  updateScoreboardUI();
}

// Adult grades the child's written work in their book
function gradeRound(isCorrect) {
  if (phase !== 'AWAITING_GRADE') return;

  phase = 'AWAITING_NEXT';
  roundResults.push(isCorrect);
  const currentR = rounds[currentRoundIdx];
  window._numberNamesCloudTracker?.recordRound({
    round: currentRoundIdx + 1,
    num: currentR?.num,
    mode: currentR?.mode,
    correct: isCorrect
  });

  promptCardEl.classList.remove('box-correct', 'box-wrong');
  promptCardEl.classList.add(isCorrect ? 'box-correct' : 'box-wrong');

  showAnswerReveal(isCorrect);
  if (peekBtnEl) {
    peekBtnEl.classList.remove('hidden');
  }

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();
  updateControlsUI();
}

// Advance to next round or finish after final round
function advanceRound() {
  if (phase !== 'AWAITING_NEXT') return;

  if (currentRoundIdx >= settings.totalRounds - 1) {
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

// Game Over Modal (Centered on screen)
function closeScoreCardModal() {
  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();
}
window.closeScoreCardModal = closeScoreCardModal;

function endGame() {
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();
  phase = 'GAME_OVER';
  updateControlsUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = roundResults.filter(Boolean).length;
  let numToWordScore = 0;
  let numToWordTotal = 0;
  let wordToNumScore = 0;
  let wordToNumTotal = 0;
  rounds.forEach((r, idx) => {
    if (r.mode === 'num-to-word') {
      numToWordTotal += 1;
      if (roundResults[idx]) numToWordScore += 1;
    } else {
      wordToNumTotal += 1;
      if (roundResults[idx]) wordToNumScore += 1;
    }
  });

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

  const total = settings.totalRounds;
  const title = score >= Math.ceil(total * 0.8) ? '🎉 Amazing Job!' : '🎉 All Done!';

  modal.innerHTML = `
    <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-80 md:w-96 animate-popIn">
      <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
        class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
      <div class="text-3xl md:text-4xl font-black text-white mb-2 pr-8">${title}</div>
      <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-3">Score: ${score} / ${total}</div>
      <div class="text-xs md:text-sm text-indigo-200 font-bold bg-slate-900/70 border border-slate-700 rounded-2xl py-2 px-3 mb-6">
        🔢→📝 Write Name: ${numToWordScore}/${numToWordTotal} &nbsp;•&nbsp; 📝→🔢 Write Number: ${wordToNumScore}/${wordToNumTotal}
      </div>
      <div class="flex flex-col gap-3">
        <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Review 🔍</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  updateScoreboardUI();

  if (window._numberNamesCloudTracker && roundResults.length > 0) {
    const syncPromise = window._numberNamesCloudTracker.finishSession({
      levelLabel: `${settings.digits}D • ${settings.level}`,
      modeKey: `D${settings.digits}_${settings.level}_${settings.totalRounds}r`,
      config: { ...settings },
      score,
      totalRounds: total
    });
    window.CloudSync?.appendScoreCardStats(modal, syncPromise, 0);
  }
}

// Settings Modal Handlers
function openSettingsModal() {
  pendingDigits = settings.digits;
  pendingLevel = normalizeLevelForDigits(pendingDigits, settings.level);
  pendingRounds = settings.totalRounds;
  if (roundsInputEl) roundsInputEl.value = String(pendingRounds);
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
  if (d > 1) {
    pendingLevel = normalizeLevelForDigits(d, pendingLevel);
  }
  updateSettingsUI();
}

function selectLevelSetting(levelId) {
  pendingLevel = levelId;
  updateSettingsUI();
}

function getSettingsHintText(digits, level, totalRounds) {
  const rangeStr = digits === 1
    ? '0 to 9'
    : digits === 2
      ? '10 to 99'
      : '100 to 1000 (1000 included)';
  const levelCfg = getLevelConfig(digits, level);
  const levelLine = levelCfg
    ? ` • <b>${levelCfg.label}</b> (${levelCfg.sub})`
    : ' • No sub-levels';
  const wordToNumCount = Math.ceil(totalRounds / 2);
  const numToWordCount = Math.floor(totalRounds / 2);
  return `🔢 <b>${digits} Digit${digits > 1 ? 's' : ''}</b> (${rangeStr})${levelLine}<br>${totalRounds} round${totalRounds > 1 ? 's' : ''}: ${wordToNumCount} diamond${wordToNumCount !== 1 ? 's' : ''} (name → number) first, then ${numToWordCount} circle${numToWordCount !== 1 ? 's' : ''} (number → name).`;
}

function updateSettingsUI() {
  [1, 2, 3].forEach((d) => {
    const btn = document.getElementById(`opt-digit-${d}`);
    if (btn) {
      btn.classList.toggle('setting-pill-active', pendingDigits === d);
    }
  });

  const levels = LEVELS_BY_DIGITS[pendingDigits] || [];
  if (levelSettingGroupEl && levelOptionsGridEl) {
    if (levels.length === 0) {
      levelSettingGroupEl.classList.add('hidden');
      levelOptionsGridEl.innerHTML = '';
    } else {
      levelSettingGroupEl.classList.remove('hidden');
      levelOptionsGridEl.className = `grid gap-2 ${levels.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`;
      levelOptionsGridEl.innerHTML = '';

      levels.forEach((lvl) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = `opt-level-${lvl.id}`;
        btn.className = `setting-pill flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl border-2 transition-all cursor-pointer${pendingLevel === lvl.id ? ' setting-pill-active' : ''}`;
        btn.onclick = () => selectLevelSetting(lvl.id);
        btn.innerHTML = `
          <span class="text-sm font-black">${lvl.label}</span>
          <span class="text-[11px] text-indigo-200/80 font-medium mt-0.5">${lvl.sub}</span>
        `;
        levelOptionsGridEl.appendChild(btn);
      });
    }
  }

  const parsedRounds = roundsInputEl ? parseInt(roundsInputEl.value, 10) : pendingRounds;
  const safeRounds = (!Number.isNaN(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 30) ? parsedRounds : DEFAULT_ROUNDS;

  if (settingsHintEl) {
    settingsHintEl.innerHTML = getSettingsHintText(pendingDigits, pendingLevel, safeRounds);
  }
}

function saveAndApplySettings() {
  let rawRounds = roundsInputEl ? parseInt(roundsInputEl.value, 10) : DEFAULT_ROUNDS;
  if (Number.isNaN(rawRounds) || rawRounds < 1) rawRounds = DEFAULT_ROUNDS;
  if (rawRounds > 30) rawRounds = 30;

  settings.digits = pendingDigits;
  settings.level = normalizeLevelForDigits(pendingDigits, pendingLevel);
  settings.totalRounds = rawRounds;
  saveSettings();
  closeSettingsModal();
  startGame();
}

if (roundsInputEl) {
  roundsInputEl.addEventListener('input', updateSettingsUI);
}

if (settingsModalEl) {
  settingsModalEl.addEventListener('click', (e) => {
    if (e.target === settingsModalEl) {
      closeSettingsModal();
    }
  });
}

// Expose toggle handler for button onclick
window.toggleAnswerVisibility = toggleAnswerVisibility;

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
  window.CloudSync?.loadSettings('number-names', (remote) => {
    if (!remote || roundResults.length > 0 || phase === 'GAME_OVER') return;
    let changed = false;
    if ([1, 2, 3].includes(remote.digits) && settings.digits !== remote.digits) { settings.digits = remote.digits; changed = true; }
    if (typeof remote.level === 'string') {
      const normalized = normalizeLevelForDigits(settings.digits, remote.level);
      if (settings.level !== normalized) { settings.level = normalized; changed = true; }
    }
    if (remote.totalRounds >= 1 && remote.totalRounds <= 30 && settings.totalRounds !== remote.totalRounds) { settings.totalRounds = remote.totalRounds; changed = true; }
    pendingDigits = settings.digits;
    pendingLevel = settings.level;
    pendingRounds = settings.totalRounds;
    persistLocalSettings();
    if (changed) startGame();
  });
};
