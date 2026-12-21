// Pronouns Game — AdaEduGames
// Level 1: Falling Snowflake Words (12 Pronouns + Fry 100 Distractors; Easy & Normal modes)
// Level 2: Display scene illustration + sentence, child taps all pronoun(s) and submits (10 rounds)

const TOTAL_ROUNDS = 10;

// Level 0 target pronouns: subject pronouns on left, matching possessive pronouns opposite on right (all lowercase except "I")
const LEVEL0_LEFT_PRONOUNS = ['I', 'we', 'he', 'she', 'they', 'you'];
const LEVEL0_RIGHT_PRONOUNS = ['mine', 'ours', 'his', 'hers', 'theirs', 'yours'];
const LEVEL0_PRONOUN_DISPLAY = [...LEVEL0_LEFT_PRONOUNS, ...LEVEL0_RIGHT_PRONOUNS];
const LEVEL0_PRONOUN_WORDS = new Set(LEVEL0_PRONOUN_DISPLAY.map((w) => w.toLowerCase()));

// Non-pronoun sight words from Fry 100 (Column 1 of provided Fry 100 sheet, excluding all pronouns)
const FRY_100_DISTRACTORS = [
  'the', 'of', 'and', 'a', 'to', 'in', 'is', 'was', 'for', 'on',
  'are', 'as', 'with', 'at', 'be', 'have', 'from', 'or', 'one', 'had',
  'by', 'words', 'but', 'not', 'all', 'were', 'when', 'can', 'said', 'there',
  'use', 'an', 'each', 'do', 'how', 'if', 'will', 'up', 'other', 'about',
  'out', 'many', 'then', 'so', 'some', 'would', 'make', 'like', 'into', 'time',
  'has', 'look', 'two', 'more', 'write', 'go', 'see', 'number', 'no', 'way',
  'could', 'people', 'than', 'first', 'water', 'been', 'called', 'oil', 'sit', 'now',
  'find', 'long', 'down', 'day', 'did', 'get', 'come', 'made', 'may', 'part'
];

// Level 1 target pronouns: I, me, my, mine, You, yours, He, his, She, her, hers, We, our, ours, They, theirs
const PRONOUN_WORDS = new Set([
  'i', 'me', 'my', 'mine',
  'you', 'yours',
  'he', 'his',
  'she', 'her', 'hers',
  'we', 'our', 'ours',
  'they', 'theirs'
]);

// All 23 paired picture & sentence items from Material_pronounGame
const PRONOUN_SCENES = [
  { image: 'images/iHaveABicycleTheBicycleIsMine.webp', sentence: 'I have a cycle. The cycle is mine.' },
  { image: 'images/youHaveABicycleTheBicycleIsYours.webp', sentence: 'You have a cycle. The cycle is yours.' },
  { image: 'images/heHasABicycleTheBicycleIsHis.webp', sentence: 'He has a cycle. The cycle is his.' },
  { image: 'images/weHaveABicycleTheseBicyclesAreOurs.webp', sentence: 'We have a cycle. These cycles are ours.' },
  { image: 'images/theyHaveABicycleTheseBicyclesAreTheirs.webp', sentence: 'They have a cycle. These cycles are theirs.' },
  { image: 'images/hisHairWasLongerThanHers.webp', sentence: 'His hair was longer than hers.' },
  { image: 'images/theGreenGlovesAreMine.png', sentence: 'The green gloves are mine.' },
  { image: 'images/theRedHatIsHers.png', sentence: 'The red hat is hers.' },
  { image: 'images/sheIsAFriendOfOurs.webp', sentence: 'She is a friend of ours.' },
  { image: 'images/whichBagIsYours.webp', sentence: 'Which bag is yours?' },
  { image: 'images/theirCarIsRedButOursIsBlue.webp', sentence: 'Their car is red but ours is blue.' },
  { image: 'images/weBoughtThatHouseLastYearItIsOurs.webp', sentence: 'We bought that house last year. It is ours.' },
  { image: 'images/thisCarBelongsToMrAndMrsSenItIsTheirs.webp', sentence: 'This car belongs to Mr. and Mrs. Sen. It is theirs.' },
  { image: 'images/iThinkISawJayDropThisPenIThinkItIsHis.webp', sentence: 'I think I saw Jay drop this pen. I think it is his.' },
  { image: 'images/thisBookIsMineItHasMyNameOnIt.webp', sentence: 'This book is mine. It has my name on it.' },
  { image: 'images/myBrotherAndIMadeThatChairItsOurs.webp', sentence: "My brother and I made that chair. It's ours." },
  { image: 'images/excuseMeThisPhoneIsYoursYouForgotToTakeItWithYou.webp', sentence: 'Excuse me. This phone is yours. You forgot to take it with you.' },
  { image: 'images/herSisterDrewThePictureItIsHers.webp', sentence: 'Her sister drew the picture. It is hers.' },
  { image: 'images/theLittleGirlShoutedGiveTheBallToMeItIsMine.webp', sentence: 'The little girl shouted, "Give the ball to me! It is mine!"' },
  { image: 'images/ariaAreYouSureThisBookBelongsToYourMotherDevYesItsHers.webp', sentence: "Aria: Are you sure this book belongs to your mother? Dev: Yes, it's hers." },
  { image: 'images/amanIsThisRadhasPenMiraNoItsNotHers.webp', sentence: "Aman: Is this Radha's pen? Mira: No, it's not hers." },
  { image: 'images/iThinkTheseKeysAreMineILeftThemOnTheTable.webp', sentence: 'I think these keys are mine. I left them on the table.' },
  { image: 'images/tanviCanFindHerClassroomButSumanAndNinaCanNotFindTheirs.webp', sentence: 'Tanvi can find her classroom, but Suman and Nina cannot find theirs.' }
];

// Game State
let currentLevel = 1; // Default Level 1 (Falling Snowflake Words); Level 2 = Picture + Sentence
let level0Difficulty = 'easy'; // 'easy' | 'normal'
let pendingLevel0Difficulty = 'easy';

let rounds = [];
let currentRoundIdx = 0;
let roundResults = [];
let roundLogs = [];
let selectedIndices = new Set();
let phase = 'AWAITING_ANSWER'; // 'AWAITING_ANSWER' | 'AWAITING_NEXT' | 'GAME_OVER' | 'REVIEW'
let reviewIndex = 0;

// Level 0 Falling Words State
const LEVEL0_SPAWN_INTERVAL_MS = 2400;
const LEVEL0_MAX_NO_PRONOUN_SEC = 2.6; // Guarantee a pronoun is floating within 3s at all times
const LEVEL0_FALL_DURATION_SEC = 13.65; // +30% longer fall time (~13.65s) so child has time to react
const LEVEL0_MAX_ACTIVE_PRONOUNS = 2;
const LEVEL0_MAX_ACTIVE_WORDS = 10;
let isLevel0Started = false;
let isLevel0Paused = false;
let pausedBySettings = false;
let level0NoPronounAccumSec = 0;
let fallingWords = []; // { id, word, key, isPronoun, xPct, swayAmpPct, swayFreq, swayPhase, driftPctPerSec, yPx, speedPxPerSec, ageSec, resolved, el }
let nextFallingWordId = 1;
let level0SpawnTimer = null;
let level0RafId = null;
let level0LastFrameTs = 0;
let level0PronounBag = [];
let level0DistractorBag = [];
let level0SpawnSchedule = []; // Planned sequence mixing pronouns & Fry 100 words
let level0SpawnCursor = 0;
let level0ReviewTimer = null;

// DOM Elements
const scoreboardEl = document.getElementById('scoreboard');
const roundBadgeEl = document.getElementById('round-badge');
const modePillEl = document.getElementById('mode-pill');
const lvlBtn1El = document.getElementById('lvl-btn-1');
const lvlBtn2El = document.getElementById('lvl-btn-2');
const pauseBtnEl = document.getElementById('pause-btn');
const settingsBtnEl = document.getElementById('settings-btn');
const settingsModalEl = document.getElementById('settings-modal');
const settingsHintEl = document.getElementById('settings-hint');

const level0StageEl = document.getElementById('level0-stage');
const level0InstructionEl = document.getElementById('level0-instruction');
const leftPronounBankEl = document.getElementById('left-pronoun-bank');
const rightPronounBankEl = document.getElementById('right-pronoun-bank');
const fallingFieldEl = document.getElementById('falling-field');
const fallingHeadingEl = document.getElementById('falling-heading');
const fallingWordsLayerEl = document.getElementById('falling-words-layer');
const fallingStartOverlayEl = document.getElementById('falling-start-overlay');
const fallingPauseOverlayEl = document.getElementById('falling-pause-overlay');

const level1StageEl = document.getElementById('level1-stage');
const imageCardEl = document.getElementById('image-card');
const sceneImageEl = document.getElementById('scene-image');
const feedbackLineEl = document.getElementById('feedback-line');
const sentenceCardEl = document.getElementById('sentence-card');
const sentenceWordsEl = document.getElementById('sentence-words');
const btnClearEl = document.getElementById('btn-clear');
const btnSubmitEl = document.getElementById('btn-submit');
const nextBtnEl = document.getElementById('next-btn');

// Persistent Settings (Level + Level 1 Easy / Normal)
function loadSettings() {
  try {
    const savedLvl = parseInt(localStorage.getItem('pronouns_level'), 10);
    if (savedLvl === 1 || savedLvl === 2) {
      currentLevel = savedLvl;
    }
    const savedDiff = localStorage.getItem('pronouns_l0_difficulty');
    if (savedDiff === 'easy' || savedDiff === 'normal') {
      level0Difficulty = savedDiff;
    }
  } catch (e) {
    console.warn('Could not load pronouns settings', e);
  }
  pendingLevel0Difficulty = level0Difficulty;
}

function persistLocalSettings() {
  try {
    localStorage.setItem('pronouns_level', String(currentLevel));
    localStorage.setItem('pronouns_l0_difficulty', level0Difficulty);
  } catch (e) {
    console.warn('Could not save pronouns settings', e);
  }
}

function saveSettings() {
  persistLocalSettings();
  window.CloudSync?.saveSettings('pronouns', { currentLevel, level0Difficulty });
}

function updateLevelButtonsUI() {
  const activeClass = 'px-3 py-1 md:px-3.5 md:py-1.5 min-h-[34px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer bg-indigo-600 text-white shadow-md flex items-center justify-center';
  const inactiveClass = 'px-3 py-1 md:px-3.5 md:py-1.5 min-h-[34px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer text-slate-300 hover:text-white flex items-center justify-center';

  if (lvlBtn1El) lvlBtn1El.className = currentLevel === 1 ? activeClass : inactiveClass;
  if (lvlBtn2El) lvlBtn2El.className = currentLevel === 2 ? activeClass : inactiveClass;

  const isL1 = currentLevel === 1;
  if (pauseBtnEl) pauseBtnEl.style.display = isL1 ? 'inline-flex' : 'none';
  if (settingsBtnEl) settingsBtnEl.style.display = isL1 ? 'inline-flex' : 'none';
  if (modePillEl) {
    modePillEl.style.display = isL1 ? '' : 'none';
    modePillEl.textContent = level0Difficulty === 'easy' ? 'Easy' : 'Normal';
  }
  if (level0StageEl) {
    level0StageEl.classList.toggle('hidden', !isL1);
    level0StageEl.style.display = isL1 ? 'flex' : 'none';
  }
  if (level1StageEl) {
    level1StageEl.classList.toggle('hidden', isL1);
    level1StageEl.style.display = isL1 ? 'none' : 'flex';
  }
}

function switchLevel(lvl) {
  if (currentLevel === lvl) return;
  currentLevel = lvl === 2 ? 2 : 1;
  saveSettings();
  startGame();
}
window.switchLevel = switchLevel;

// Settings Modal Handlers (Level 1 Easy / Normal)
function openSettingsModal() {
  if (currentLevel !== 1) return;
  if (phase === 'AWAITING_ANSWER' && isLevel0Started && !isLevel0Paused) {
    pausedBySettings = true;
    setLevel0Paused(true);
  }
  pendingLevel0Difficulty = level0Difficulty;
  updateSettingsUI();
  if (settingsModalEl) settingsModalEl.classList.remove('hidden');
}

function closeSettingsModal() {
  if (settingsModalEl) settingsModalEl.classList.add('hidden');
  if (pausedBySettings) {
    pausedBySettings = false;
    setLevel0Paused(false);
  }
}

function selectLevel0Difficulty(diff) {
  pendingLevel0Difficulty = diff === 'normal' ? 'normal' : 'easy';
  updateSettingsUI();
}

function updateSettingsUI() {
  ['easy', 'normal'].forEach((d) => {
    const btn = document.getElementById(`opt-diff-${d}`);
    if (btn) btn.classList.toggle('setting-pill-active', pendingLevel0Difficulty === d);
  });
  if (settingsHintEl) {
    settingsHintEl.innerHTML = pendingLevel0Difficulty === 'easy'
      ? '✨ <b>Easy</b>: Shows 6 pronouns on each side and glows an orange box around the matching pronoun as it starts falling.'
      : '🌟 <b>Normal</b>: Hides the side pronoun lists so the child reads and spots all 12 pronouns independently.';
  }
}

function saveAndApplySettings() {
  pausedBySettings = false;
  level0Difficulty = pendingLevel0Difficulty;
  saveSettings();
  if (settingsModalEl) settingsModalEl.classList.add('hidden');
  startGame();
}

// Utilities
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ================= LEVEL 0: Falling Snowflake Words =================
const pronounAudio = (() => {
  const ctxCtor = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  let ctx = null;
  const buffers = new Map();
  const loading = new Set();
  const htmlAudioCache = new Map();
  let activeSource = null;
  let activeHtmlAudio = null;

  function getHtmlAudio(key) {
    if (!htmlAudioCache.has(key) && typeof Audio !== 'undefined') {
      const a = new Audio(`audio/${key}.mp3`);
      a.preload = 'auto';
      htmlAudioCache.set(key, a);
    }
    return htmlAudioCache.get(key) || null;
  }

  function ensureContext() {
    if (!ctxCtor) return null;
    if (!ctx) ctx = new ctxCtor();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  async function loadBuffer(key) {
    if (buffers.has(key) || loading.has(key)) return;
    const audioCtx = ensureContext();
    if (!audioCtx || typeof fetch !== 'function') return;
    loading.add(key);
    try {
      const resp = await fetch(`audio/${key}.mp3`);
      if (!resp.ok) return;
      const arrBuf = await resp.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrBuf);
      buffers.set(key, decoded);
    } catch {
      // Fallback to HTMLAudioElement if fetch/decode fails (e.g. file://)
    } finally {
      loading.delete(key);
    }
  }

  function preloadAll() {
    LEVEL0_PRONOUN_DISPLAY.forEach((w) => {
      const key = w.toLowerCase();
      getHtmlAudio(key);
      loadBuffer(key);
    });
  }

  function unlockAndPreload() {
    ensureContext();
    preloadAll();
  }

  function play(rawKey) {
    const key = String(rawKey || '').toLowerCase();
    if (!LEVEL0_PRONOUN_WORDS.has(key)) return;

    if (activeSource) {
      try { activeSource.stop(); } catch {}
      activeSource = null;
    }
    if (activeHtmlAudio) {
      try {
        activeHtmlAudio.pause();
        activeHtmlAudio.currentTime = 0;
      } catch {}
      activeHtmlAudio = null;
    }

    const audioCtx = ensureContext();
    const buf = buffers.get(key);
    if (audioCtx && buf) {
      try {
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(audioCtx.destination);
        src.onended = () => {
          if (activeSource === src) activeSource = null;
        };
        activeSource = src;
        src.start(0);
        return;
      } catch {
        activeSource = null;
      }
    }

    const audioEl = getHtmlAudio(key);
    if (audioEl) {
      try {
        audioEl.currentTime = 0;
        activeHtmlAudio = audioEl;
        const p = audioEl.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }
    loadBuffer(key);
  }

  return { unlockAndPreload, play };
})();

function stopLevel0Loop() {
  if (level0SpawnTimer !== null) {
    clearTimeout(level0SpawnTimer);
    level0SpawnTimer = null;
  }
  if (level0RafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(level0RafId);
    level0RafId = null;
  }
  level0LastFrameTs = 0;
}

function clearFallingWords() {
  fallingWords.forEach((fw) => {
    if (fw.el && typeof fw.el.remove === 'function') fw.el.remove();
  });
  fallingWords = [];
  if (fallingWordsLayerEl) fallingWordsLayerEl.innerHTML = '';
  updateSidePronounHighlights();
}

function renderSidePronounBanks() {
  const showBanks = currentLevel === 1 && level0Difficulty === 'easy';
  const fillBank = (el, words) => {
    if (!el) return;
    el.innerHTML = '';
    el.classList.toggle('hidden', !showBanks);
    el.style.display = showBanks ? 'flex' : 'none';
    if (!showBanks) return;
    words.forEach((w) => {
      const item = document.createElement('div');
      item.className = 'pronoun-bank-item';
      item.dataset.pronounKey = w.toLowerCase();
      item.textContent = w;
      el.appendChild(item);
    });
  };
  fillBank(leftPronounBankEl, LEVEL0_LEFT_PRONOUNS);
  fillBank(rightPronounBankEl, LEVEL0_RIGHT_PRONOUNS);
}

function updateSidePronounHighlights() {
  if (currentLevel !== 1 || level0Difficulty !== 'easy') return;
  const activeKeys = new Set(
    fallingWords.filter((fw) => !fw.resolved && fw.isPronoun).map((fw) => fw.key)
  );
  [leftPronounBankEl, rightPronounBankEl].forEach((bank) => {
    if (!bank || !bank.children) return;
    Array.from(bank.children).forEach((chip) => {
      const key = chip.dataset ? chip.dataset.pronounKey : '';
      chip.classList.toggle('pronoun-bank-item--glowing', activeKeys.has(key));
    });
  });
}

function nextFromBag(bagRef, sourceArr) {
  if (bagRef.length === 0) {
    bagRef.push(...shuffleArray(sourceArr));
  }
  return bagRef.shift();
}

function buildLevel0SpawnSchedule() {
  // Interleave target pronouns (45-50%) and Fry 100 distractors smoothly, avoiding >2 distractors or >2 pronouns in a row
  const pattern = shuffleArray([
    true, false, false, true, false, true, false, false, true, false,
    true, false, true, false, false, true, false, true, false, false,
    true, false, false, true
  ]);
  level0PronounBag = shuffleArray(LEVEL0_PRONOUN_DISPLAY);
  level0DistractorBag = shuffleArray(FRY_100_DISTRACTORS);
  level0SpawnSchedule = pattern;
  level0SpawnCursor = 0;
}

function getActivePronounCount() {
  return fallingWords.filter((fw) => !fw.resolved && fw.isPronoun).length;
}

function getActiveFallingWordCount() {
  return fallingWords.filter((fw) => !fw.resolved).length;
}

function updateStartOverlayUI() {
  if (!fallingStartOverlayEl) return;
  const showStart = currentLevel === 1 && phase === 'AWAITING_ANSWER' && !isLevel0Started;
  fallingStartOverlayEl.classList.toggle('hidden', !showStart);
  fallingStartOverlayEl.style.display = showStart ? 'flex' : 'none';
}

function updatePauseUI() {
  if (pauseBtnEl) {
    pauseBtnEl.textContent = isLevel0Paused ? '▶' : '⏸';
    pauseBtnEl.setAttribute('aria-pressed', isLevel0Paused ? 'true' : 'false');
    pauseBtnEl.setAttribute('aria-label', isLevel0Paused ? 'Resume game' : 'Pause game');
    pauseBtnEl.title = isLevel0Paused ? 'Resume game' : 'Pause game';
    pauseBtnEl.disabled = currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started;
    pauseBtnEl.classList.toggle('border-amber-400', isLevel0Paused);
    pauseBtnEl.classList.toggle('text-amber-200', isLevel0Paused);
  }
  if (fallingPauseOverlayEl) {
    const showOverlay = currentLevel === 1 && phase === 'AWAITING_ANSWER' && isLevel0Started && isLevel0Paused;
    fallingPauseOverlayEl.classList.toggle('hidden', !showOverlay);
    fallingPauseOverlayEl.style.display = showOverlay ? 'flex' : 'none';
  }
}

function setLevel0Paused(paused) {
  isLevel0Paused = Boolean(paused);
  if (isLevel0Paused) {
    stopLevel0Loop();
  } else if (currentLevel === 1 && phase === 'AWAITING_ANSWER' && isLevel0Started) {
    scheduleNextLevel0Spawn();
    if (typeof requestAnimationFrame === 'function' && level0RafId === null) {
      level0LastFrameTs = 0;
      level0RafId = requestAnimationFrame(runLevel0AnimationLoop);
    }
  }
  updatePauseUI();
}

function toggleLevel0Pause() {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started) return;
  setLevel0Paused(!isLevel0Paused);
}
window.toggleLevel0Pause = toggleLevel0Pause;

function pickNextLevel0Word() {
  let isPronoun;
  if (getActivePronounCount() >= LEVEL0_MAX_ACTIVE_PRONOUNS) {
    isPronoun = false;
  } else if (getActivePronounCount() === 0 && level0NoPronounAccumSec >= 1.5) {
    isPronoun = true;
  } else if (level0SpawnCursor < level0SpawnSchedule.length) {
    isPronoun = level0SpawnSchedule[level0SpawnCursor];
    level0SpawnCursor += 1;
  } else {
    isPronoun = Math.random() < 0.45;
  }
  const word = isPronoun
    ? nextFromBag(level0PronounBag, LEVEL0_PRONOUN_DISPLAY)
    : nextFromBag(level0DistractorBag, FRY_100_DISTRACTORS);
  return { word, isPronoun };
}

function getFallingFieldMetrics() {
  const rect = fallingWordsLayerEl && typeof fallingWordsLayerEl.getBoundingClientRect === 'function'
    ? fallingWordsLayerEl.getBoundingClientRect()
    : { top: 0, left: 0, width: 640, height: 420 };
  const width = rect.width > 40 ? rect.width : 640;
  const height = rect.height > 40 ? rect.height : 420;

  // Spawn words from beneath the centered "Pronouns" heading
  let spawnY = 12;
  let headingMinXPct = 40;
  let headingMaxXPct = 60;
  if (fallingHeadingEl && typeof fallingHeadingEl.getBoundingClientRect === 'function') {
    const hRect = fallingHeadingEl.getBoundingClientRect();
    if (hRect.width > 20 && hRect.height > 10 && rect.width > 40) {
      const relBottom = hRect.bottom - rect.top;
      spawnY = Math.max(4, relBottom - 34);
      const relLeftPct = ((hRect.left - rect.left) / width) * 100;
      const relRightPct = ((hRect.right - rect.left) / width) * 100;
      headingMinXPct = Math.max(25, relLeftPct + 6);
      headingMaxXPct = Math.min(75, relRightPct - 6);
      if (headingMaxXPct <= headingMinXPct) {
        headingMinXPct = 44;
        headingMaxXPct = 56;
      }
    }
  }

  return { width, height, spawnY, headingMinXPct, headingMaxXPct };
}

function pickBestSpawnXPct(widthPx, fieldWidth, headingMinXPct = 40, headingMaxXPct = 60) {
  const halfPadPct = Math.min(20, ((widthPx / 2 + 10) / fieldWidth) * 100);
  const minX = Math.max(halfPadPct, headingMinXPct);
  const maxX = Math.min(100 - halfPadPct, headingMaxXPct);
  const safeMin = Math.min(minX, maxX);
  const safeMax = Math.max(minX, maxX);
  const highWords = fallingWords.filter((fw) => !fw.resolved && fw.yPx < 120);

  let bestX = safeMin + Math.random() * Math.max(1, safeMax - safeMin);
  if (highWords.length === 0) return bestX;

  let bestScore = -1;
  for (let i = 0; i < 8; i += 1) {
    const cand = safeMin + Math.random() * Math.max(1, safeMax - safeMin);
    const minDist = highWords.reduce((m, fw) => Math.min(m, Math.abs(cand - fw.xPct)), 100);
    if (minDist > bestScore) {
      bestScore = minDist;
      bestX = cand;
    }
  }
  return bestX;
}

function pulsePronounsHeading() {
  if (!fallingHeadingEl) return;
  fallingHeadingEl.classList.add('falling-heading--pulse');
  setTimeout(() => {
    if (fallingHeadingEl) fallingHeadingEl.classList.remove('falling-heading--pulse');
  }, 280);
}

function spawnFallingWord(forcedSpec = null) {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started || isLevel0Paused) return null;
  if (roundResults.length >= TOTAL_ROUNDS) return null;

  const isForcedPronounGuarantee = Boolean(forcedSpec && forcedSpec.isPronoun && getActivePronounCount() === 0);
  if (!isForcedPronounGuarantee && getActiveFallingWordCount() >= LEVEL0_MAX_ACTIVE_WORDS) return null;

  const spec = forcedSpec || pickNextLevel0Word();
  if (spec.isPronoun && getActivePronounCount() >= LEVEL0_MAX_ACTIVE_PRONOUNS) {
    return null;
  }
  const { word, isPronoun } = spec;
  if (isPronoun) {
    level0NoPronounAccumSec = 0;
  }
  const { width, height, spawnY, headingMinXPct, headingMaxXPct } = getFallingFieldMetrics();

  const estWidthPx = Math.max(76, word.length * 14 + 38);
  const estHeightPx = 42;
  const baseXPct = pickBestSpawnXPct(estWidthPx, width, headingMinXPct, headingMaxXPct);
  const swayAmpPct = 3.5 + Math.random() * 5; // gentle snowflake sway
  const swayFreq = 1.0 + Math.random() * 1.0;
  const swayPhase = Math.random() < 0.5 ? 0 : Math.PI; // start centered under heading, then sway left or right
  // Fan gently outward from under the "Pronouns" heading so words spread across the field
  const spreadDir = baseXPct < 50 ? -1 : 1;
  const driftPctPerSec = spreadDir * (1.8 + Math.random() * 2.6);
  const speedPxPerSec = Math.max(18, (height - spawnY - 42) / LEVEL0_FALL_DURATION_SEC);

  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'falling-word';
  el.textContent = word;
  el.setAttribute('aria-label', word);

  const fw = {
    id: nextFallingWordId++,
    word,
    key: word.toLowerCase(),
    isPronoun,
    baseXPct,
    xPct: baseXPct,
    swayAmpPct,
    swayFreq,
    swayPhase,
    driftPctPerSec,
    bumpVxPctPerSec: 0,
    bumpVyPxPerSec: 0,
    widthPx: estWidthPx,
    heightPx: estHeightPx,
    yPx: spawnY,
    speedPxPerSec,
    ageSec: 0,
    resolved: false,
    el
  };

  el.style.left = `${fw.xPct.toFixed(2)}%`;
  el.style.transform = `translate(-50%, ${fw.yPx.toFixed(1)}px)`;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleFallingWordTap(fw.id);
  });
  el.onclick = () => handleFallingWordTap(fw.id);

  if (fallingWordsLayerEl) {
    fallingWordsLayerEl.appendChild(el);
  }
  if (el.offsetWidth > 20) fw.widthPx = el.offsetWidth;
  if (el.offsetHeight > 20) fw.heightPx = el.offsetHeight;
  fallingWords.push(fw);
  pulsePronounsHeading();
  updateSidePronounHighlights();
  return fw;
}

function removeFallingWord(fw, delayMs = 260) {
  setTimeout(() => {
    if (fw.el && typeof fw.el.remove === 'function') {
      fw.el.remove();
    }
    fallingWords = fallingWords.filter((item) => item.id !== fw.id);
  }, delayMs);
}

function recordLevel0Outcome(word, isPronoun, isCorrect, outcomeType) {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER') return;
  if (roundResults.length >= TOTAL_ROUNDS) return;

  roundResults.push(isCorrect);
  window._pronounsCloudTracker?.recordRound({
    round: roundResults.length,
    level: 1,
    word,
    outcomeType,
    correct: isCorrect
  });
  roundLogs.push({
    round: roundResults.length,
    level: 1,
    word,
    isPronoun,
    isCorrect,
    outcomeType // 'caught' | 'missed-floor' | 'wrong-word'
  });

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `${roundResults.length} / ${TOTAL_ROUNDS}`;
  }
  updateScoreboardUI();

  if (roundResults.length >= TOTAL_ROUNDS) {
    stopLevel0Loop();
    // Freeze any remaining falling chips and remove them cleanly
    fallingWords.forEach((item) => {
      if (!item.resolved) {
        item.resolved = true;
        if (item.el && typeof item.el.remove === 'function') item.el.remove();
      }
    });
    fallingWords = [];
    updateSidePronounHighlights();
    setTimeout(() => {
      if (currentLevel === 1 && phase === 'AWAITING_ANSWER') {
        endGame();
      }
    }, 380);
  }
}

function handleFallingWordTap(wordId) {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || isLevel0Paused) return;
  const fw = fallingWords.find((item) => item.id === wordId);
  if (!fw || fw.resolved) return;

  fw.resolved = true;
  updateSidePronounHighlights();

  if (fw.isPronoun) {
    pronounAudio.play(fw.key);
    if (fw.el) {
      fw.el.classList.add('falling-word--correct');
      fw.el.style.opacity = '0';
      fw.el.style.transform = `translate(-50%, ${fw.yPx.toFixed(1)}px) scale(1.18)`;
    }
    showEmojiFeedback(true);
    removeFallingWord(fw, 260);
    recordLevel0Outcome(fw.word, true, true, 'caught');
  } else {
    if (fw.el) {
      fw.el.classList.add('falling-word--wrong');
      fw.el.style.opacity = '0';
    }
    if (level0InstructionEl) {
      level0InstructionEl.className = 'text-sm md:text-base font-normal text-rose-300 mb-1.5 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
      level0InstructionEl.textContent = `"${fw.word}" is not a pronoun!`;
      if (level0ReviewTimer) clearTimeout(level0ReviewTimer);
      level0ReviewTimer = setTimeout(() => {
        if (currentLevel === 1 && phase === 'AWAITING_ANSWER' && level0InstructionEl) {
          level0InstructionEl.className = 'is-instruction text-sm md:text-base font-light text-indigo-200 opacity-50 mb-1.5 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
          level0InstructionEl.textContent = 'Tap only the pronouns before they reach the floor';
        }
      }, 1100);
    }
    showEmojiFeedback(false);
    removeFallingWord(fw, 320);
    recordLevel0Outcome(fw.word, false, false, 'wrong-word');
  }
}

function updateWordHorizontalPos(fw, width) {
  const halfPadPct = Math.min(20, ((fw.widthPx / 2 + 8) / width) * 100);
  const minX = Math.max(10, halfPadPct);
  const maxX = Math.min(90, 100 - halfPadPct);

  if (fw.baseXPct < minX) {
    fw.baseXPct = minX;
    fw.driftPctPerSec = Math.abs(fw.driftPctPerSec);
    fw.bumpVxPctPerSec = Math.abs(fw.bumpVxPctPerSec);
  } else if (fw.baseXPct > maxX) {
    fw.baseXPct = maxX;
    fw.driftPctPerSec = -Math.abs(fw.driftPctPerSec);
    fw.bumpVxPctPerSec = -Math.abs(fw.bumpVxPctPerSec);
  }

  const sway = Math.sin(fw.ageSec * fw.swayFreq + fw.swayPhase) * fw.swayAmpPct;
  fw.xPct = Math.max(minX, Math.min(maxX, fw.baseXPct + sway));
}

function resolveFallingWordCollisions(width) {
  const active = fallingWords.filter((fw) => !fw.resolved);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        const a = active[i];
        const b = active[j];

        const ax = (a.xPct / 100) * width;
        const ay = a.yPx + a.heightPx / 2;
        const bx = (b.xPct / 100) * width;
        const by = b.yPx + b.heightPx / 2;

        const minDx = (a.widthPx + b.widthPx) / 2 + 10;
        const minDy = (a.heightPx + b.heightPx) / 2 + 8;
        const dx = bx - ax;
        const dy = by - ay;

        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          const overlapX = minDx - Math.abs(dx);
          const overlapY = minDy - Math.abs(dy);
          const dirX = dx !== 0 ? Math.sign(dx) : (a.id < b.id ? 1 : -1);
          const dirY = dy !== 0 ? Math.sign(dy) : (a.id < b.id ? 1 : -1);

          if (overlapX <= overlapY * 1.4) {
            const sepPct = ((overlapX * 0.56) / width) * 100;
            a.baseXPct -= dirX * sepPct;
            b.baseXPct += dirX * sepPct;
            a.bumpVxPctPerSec = -dirX * 16;
            b.bumpVxPctPerSec = dirX * 16;
            a.driftPctPerSec = -dirX * Math.max(1.1, Math.abs(a.driftPctPerSec));
            b.driftPctPerSec = dirX * Math.max(1.1, Math.abs(b.driftPctPerSec));
          } else {
            a.yPx = Math.max(4, a.yPx - dirY * overlapY * 0.55);
            b.yPx = Math.max(4, b.yPx + dirY * overlapY * 0.55);
            a.bumpVyPxPerSec = -dirY * 18;
            b.bumpVyPxPerSec = dirY * 18;
            const nudgePct = Math.max(1.5, ((overlapX * 0.25) / width) * 100);
            a.baseXPct -= dirX * nudgePct;
            b.baseXPct += dirX * nudgePct;
            a.bumpVxPctPerSec = -dirX * 12;
            b.bumpVxPctPerSec = dirX * 12;
          }

          updateWordHorizontalPos(a, width);
          updateWordHorizontalPos(b, width);
        }
      }
    }
  }
}

function stepLevel0Frame(dtSec) {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || isLevel0Paused) return;
  const { width, height } = getFallingFieldMetrics();
  const floorY = Math.max(120, height - 42);

  for (const fw of fallingWords) {
    if (fw.resolved) continue;
    if (fw.el) {
      if (fw.el.offsetWidth > 20) fw.widthPx = fw.el.offsetWidth;
      if (fw.el.offsetHeight > 20) fw.heightPx = fw.el.offsetHeight;
    }

    fw.ageSec += dtSec;
    fw.yPx = Math.max(4, fw.yPx + (fw.speedPxPerSec + fw.bumpVyPxPerSec) * dtSec);
    fw.baseXPct += (fw.driftPctPerSec + fw.bumpVxPctPerSec) * dtSec;
    fw.bumpVxPctPerSec *= Math.exp(-3.6 * dtSec);
    fw.bumpVyPxPerSec *= Math.exp(-4.5 * dtSec);
    updateWordHorizontalPos(fw, width);
  }

  resolveFallingWordCollisions(width);

  for (const fw of [...fallingWords]) {
    if (fw.resolved) continue;

    if (fw.el) {
      fw.el.style.left = `${fw.xPct.toFixed(2)}%`;
      fw.el.style.transform = `translate(-50%, ${fw.yPx.toFixed(1)}px)`;
    }

    if (fw.yPx >= floorY) {
      fw.resolved = true;
      updateSidePronounHighlights();

      if (fw.isPronoun) {
        if (fw.el) {
          fw.el.classList.add('falling-word--wrong');
          fw.el.style.opacity = '0';
        }
        showEmojiFeedback(false);
        removeFallingWord(fw, 320);
        recordLevel0Outcome(fw.word, true, false, 'missed-floor');
      } else {
        // Fry 100 distractor safely reaches floor and disappears
        if (fw.el) {
          fw.el.style.transition = 'opacity 0.28s ease';
          fw.el.style.opacity = '0';
        }
        removeFallingWord(fw, 280);
      }
    }
  }

  // Ensure no more than 3s elapses without a pronoun floating in the central area
  if (getActivePronounCount() > 0) {
    level0NoPronounAccumSec = 0;
  } else {
    level0NoPronounAccumSec += dtSec;
    if (level0NoPronounAccumSec >= LEVEL0_MAX_NO_PRONOUN_SEC && roundResults.length < TOTAL_ROUNDS) {
      spawnFallingWord({
        word: nextFromBag(level0PronounBag, LEVEL0_PRONOUN_DISPLAY),
        isPronoun: true
      });
      level0NoPronounAccumSec = 0;
    }
  }
}

function scheduleNextLevel0Spawn() {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started || isLevel0Paused) return;
  level0SpawnTimer = setTimeout(() => {
    level0SpawnTimer = null;
    if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started || isLevel0Paused) return;
    if (roundResults.length < TOTAL_ROUNDS) {
      spawnFallingWord();
      scheduleNextLevel0Spawn();
    }
  }, LEVEL0_SPAWN_INTERVAL_MS);
}

function runLevel0AnimationLoop(ts) {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || !isLevel0Started || isLevel0Paused) {
    level0RafId = null;
    return;
  }
  if (!level0LastFrameTs) level0LastFrameTs = ts;
  const dtSec = Math.min(0.1, Math.max(0.001, (ts - level0LastFrameTs) / 1000));
  level0LastFrameTs = ts;

  stepLevel0Frame(dtSec);

  if (currentLevel === 1 && phase === 'AWAITING_ANSWER' && isLevel0Started && !isLevel0Paused && typeof requestAnimationFrame === 'function') {
    level0RafId = requestAnimationFrame(runLevel0AnimationLoop);
  } else {
    level0RafId = null;
  }
}

function startLevel0() {
  stopLevel0Loop();
  isLevel0Started = false;
  isLevel0Paused = false;
  pausedBySettings = false;
  level0NoPronounAccumSec = 0;
  clearFallingWords();
  buildLevel0SpawnSchedule();
  renderSidePronounBanks();
  updateStartOverlayUI();
  updatePauseUI();

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `0 / ${TOTAL_ROUNDS}`;
  }
  if (level0InstructionEl) {
    level0InstructionEl.className = 'is-instruction text-sm md:text-base font-light text-indigo-200 opacity-50 mb-1.5 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    level0InstructionEl.textContent = 'Tap Start to begin — tap only the pronouns before they reach the floor';
  }
}

function beginLevel0Play() {
  if (currentLevel !== 1 || phase !== 'AWAITING_ANSWER' || isLevel0Started) return;
  isLevel0Started = true;
  isLevel0Paused = false;
  pausedBySettings = false;
  level0NoPronounAccumSec = 0;
  updateStartOverlayUI();
  updatePauseUI();
  pronounAudio.unlockAndPreload();

  if (level0InstructionEl) {
    level0InstructionEl.className = 'is-instruction text-sm md:text-base font-light text-indigo-200 opacity-50 mb-1.5 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    level0InstructionEl.textContent = 'Tap only the pronouns before they reach the floor';
  }

  spawnFallingWord();
  scheduleNextLevel0Spawn();
  if (typeof requestAnimationFrame === 'function') {
    level0LastFrameTs = 0;
    level0RafId = requestAnimationFrame(runLevel0AnimationLoop);
  }
}
window.beginLevel0Play = beginLevel0Play;

// ================= LEVEL 1: Picture + Sentence Pronoun Tap =================
// Split sentence into word tokens preserving leading/trailing punctuation
function tokenizeSentence(sentence) {
  return sentence.trim().split(/\s+/).map((raw, idx) => {
    const match = raw.match(/^([^A-Za-z0-9']*)([A-Za-z0-9']+)([^A-Za-z0-9']*)$/);
    const leadingPunct = match ? match[1] : '';
    const word = match ? match[2] : raw;
    const trailingPunct = match ? match[3] : '';
    const isPronoun = PRONOUN_WORDS.has(word.toLowerCase());
    return { idx, leadingPunct, word, trailingPunct, isPronoun };
  });
}

function buildRounds() {
  const picked = shuffleArray(PRONOUN_SCENES).slice(0, TOTAL_ROUNDS);
  return picked.map((item) => {
    const tokens = tokenizeSentence(item.sentence);
    const expectedIndices = tokens.filter((t) => t.isPronoun).map((t) => t.idx);
    return {
      image: item.image,
      sentence: item.sentence,
      tokens,
      expectedIndices
    };
  });
}

function hideNextOverlay() {
  if (nextBtnEl) {
    nextBtnEl.classList.add('hidden');
    nextBtnEl.style.display = 'none';
    nextBtnEl.style.animation = 'none';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.remove('scoreboard-active-tap');
  }
}

function showNextOverlay() {
  if (currentLevel !== 2 || phase === 'GAME_OVER' || phase === 'REVIEW') return;
  phase = 'AWAITING_NEXT';
  updateControlsUI();

  if (nextBtnEl) {
    nextBtnEl.classList.remove('hidden');
    nextBtnEl.style.display = 'inline-flex';
    nextBtnEl.style.animation = 'none';
    void nextBtnEl.offsetWidth;
    nextBtnEl.style.animation = 'nextCenterPopIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
    nextBtnEl.textContent = (currentRoundIdx >= TOTAL_ROUNDS - 1) ? 'See Results 🎉' : 'Next ➡️';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.add('scoreboard-active-tap');
  }
}

function startGame() {
  stopLevel0Loop();
  clearFallingWords();
  if (level0ReviewTimer) {
    clearTimeout(level0ReviewTimer);
    level0ReviewTimer = null;
  }

  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();

  hideNextOverlay();
  isLevel0Started = false;
  isLevel0Paused = false;
  pausedBySettings = false;
  level0NoPronounAccumSec = 0;
  currentRoundIdx = 0;
  roundResults = [];
  roundLogs = [];
  selectedIndices = new Set();
  reviewIndex = 0;
  phase = 'AWAITING_ANSWER';

  updateLevelButtonsUI();
  updateStartOverlayUI();
  updatePauseUI();
  updateScoreboardUI();
  updateControlsUI();
  window._pronounsCloudTracker = window._pronounsCloudTracker || window.CloudSync?.createSessionTracker('pronouns') || null;
  window._pronounsCloudTracker?.startSession();

  if (currentLevel === 1) {
    startLevel0();
  } else {
    rounds = buildRounds();
    renderRound(true);
  }
}

function renderSentenceTokens(tokens, options = {}) {
  if (!sentenceWordsEl) return;
  const { interactive = true, selectedSet = selectedIndices, revealResult = false } = options;

  sentenceWordsEl.innerHTML = '';
  tokens.forEach((tok) => {
    const chunk = document.createElement('span');
    chunk.className = 'word-chunk';

    if (tok.leadingPunct) {
      const pre = document.createElement('span');
      pre.className = 'word-punct';
      pre.textContent = tok.leadingPunct;
      chunk.appendChild(pre);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'word-chip';
    btn.textContent = tok.word;
    btn.disabled = !interactive;

    const isSelected = selectedSet.has(tok.idx);
    if (revealResult) {
      if (isSelected && tok.isPronoun) {
        btn.classList.add('word-chip--correct');
      } else if (isSelected && !tok.isPronoun) {
        btn.classList.add('word-chip--wrong');
      } else if (!isSelected && tok.isPronoun) {
        btn.classList.add('word-chip--missed');
      }
    } else if (isSelected) {
      btn.classList.add('word-chip--selected');
    }

    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    if (interactive) {
      btn.onclick = () => toggleWord(tok.idx);
    }

    chunk.appendChild(btn);

    if (tok.trailingPunct) {
      const post = document.createElement('span');
      post.className = 'word-punct';
      post.textContent = tok.trailingPunct;
      chunk.appendChild(post);
    }

    sentenceWordsEl.appendChild(chunk);
  });
}

function renderRound(animate = true) {
  const round = rounds[currentRoundIdx];
  if (!round) return;

  selectedIndices = new Set();

  if (imageCardEl) {
    imageCardEl.classList.remove('card-enter');
    if (animate) {
      void imageCardEl.offsetWidth;
      imageCardEl.classList.add('card-enter');
    }
  }
  if (sentenceCardEl) {
    sentenceCardEl.classList.remove('sentence-shake', 'card-enter');
    if (animate) {
      void sentenceCardEl.offsetWidth;
      sentenceCardEl.classList.add('card-enter');
    }
  }

  if (sceneImageEl) {
    sceneImageEl.src = round.image;
    sceneImageEl.alt = round.sentence;
  }

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `Round ${currentRoundIdx + 1} of ${TOTAL_ROUNDS}`;
  }

  renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
}

function toggleWord(wordIdx) {
  if (currentLevel !== 2 || phase !== 'AWAITING_ANSWER') return;
  if (selectedIndices.has(wordIdx)) {
    selectedIndices.delete(wordIdx);
  } else {
    selectedIndices.add(wordIdx);
  }
  const round = rounds[currentRoundIdx];
  if (round) {
    renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
  }
}

function clearSelection() {
  if (currentLevel !== 2 || phase !== 'AWAITING_ANSWER') return;
  selectedIndices = new Set();
  const round = rounds[currentRoundIdx];
  if (round) {
    renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
  }
}

function nudgeSelectionRequired() {
  if (sentenceCardEl) {
    sentenceCardEl.classList.remove('sentence-shake');
    void sentenceCardEl.offsetWidth;
    sentenceCardEl.classList.add('sentence-shake');
    setTimeout(() => {
      if (sentenceCardEl) sentenceCardEl.classList.remove('sentence-shake');
    }, 380);
  }
  if (feedbackLineEl) {
    feedbackLineEl.className = 'text-sm md:text-base font-normal text-amber-300 mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.textContent = 'Tap at least one pronoun first!';
  }
}

function submitAnswer() {
  if (currentLevel !== 2 || phase !== 'AWAITING_ANSWER') return;
  const round = rounds[currentRoundIdx];
  if (!round) return;

  if (selectedIndices.size === 0) {
    nudgeSelectionRequired();
    return;
  }

  const expectedSet = new Set(round.expectedIndices);
  const isCorrect =
    selectedIndices.size === expectedSet.size &&
    round.expectedIndices.every((idx) => selectedIndices.has(idx));

  roundResults.push(isCorrect);
  const expectedWords = round.tokens.filter((t) => t.isPronoun).map((t) => t.word);
  const selectedWords = round.tokens.filter((t) => selectedIndices.has(t.idx)).map((t) => t.word);
  window._pronounsCloudTracker?.recordRound({
    round: currentRoundIdx + 1,
    level: 2,
    expectedWords,
    selectedWords,
    correct: isCorrect
  });

  roundLogs.push({
    round: currentRoundIdx + 1,
    level: 2,
    image: round.image,
    sentence: round.sentence,
    tokens: round.tokens,
    expectedWords,
    selectedWords,
    selectedIndices: Array.from(selectedIndices),
    isCorrect
  });

  renderSentenceTokens(round.tokens, { interactive: false, selectedSet: selectedIndices, revealResult: true });

  if (feedbackLineEl) {
    feedbackLineEl.className = 'mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.innerHTML = isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ Great! ${expectedWords.join(', ')}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Pronouns: ${expectedWords.join(', ')}</span>`;
  }

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();
  showNextOverlay();
}

function advanceRound() {
  if (currentLevel !== 2 || phase !== 'AWAITING_NEXT') return;
  hideNextOverlay();

  if (currentRoundIdx >= TOTAL_ROUNDS - 1) {
    endGame();
    return;
  }

  currentRoundIdx += 1;
  phase = 'AWAITING_ANSWER';
  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

function updateControlsUI() {
  const canEdit = currentLevel === 2 && phase === 'AWAITING_ANSWER';
  if (btnClearEl) btnClearEl.disabled = !canEdit;
  if (btnSubmitEl) btnSubmitEl.disabled = !canEdit;

  if (feedbackLineEl && currentLevel === 2 && phase === 'AWAITING_ANSWER') {
    feedbackLineEl.className = 'is-instruction text-sm md:text-base font-light text-indigo-200 opacity-50 mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.textContent = 'Tap all the pronouns in the sentence, then tap Submit';
  }
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  for (let i = 0; i < TOTAL_ROUNDS; i += 1) {
    const marker = document.createElement('span');
    if (i < roundResults.length) {
      marker.innerText = roundResults[i] ? '✅' : '❌';
      if (phase === 'GAME_OVER' || phase === 'REVIEW') {
        marker.style.cursor = 'pointer';
        marker.title = `Tap to inspect Round ${i + 1}`;
        marker.className = 'inline-flex items-center justify-center rounded-full px-0.5 transition-all';
        if (phase === 'REVIEW' && i === reviewIndex) {
          marker.style.transform = 'scale(1.28)';
          marker.style.boxShadow = '0 0 0 2px #818cf8';
          marker.style.background = 'rgba(99, 102, 241, 0.35)';
        }
        marker.onclick = (e) => {
          e.stopPropagation();
          if (phase === 'REVIEW') renderReviewRound(i);
          else enterReviewMode(i);
        };
      }
    } else {
      marker.innerText = '⚪';
      marker.style.opacity = (i === roundResults.length && phase !== 'GAME_OVER' && phase !== 'REVIEW') ? '0.75' : '0.3';
    }
    scoreboardEl.appendChild(marker);
  }
}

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

// Review Mode (supports both Level 0 falling events & Level 1 sentences)
function enterReviewMode(startIdx = 0) {
  if (!roundLogs.length) return;
  stopLevel0Loop();
  clearFallingWords();
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  hideNextOverlay();
  isLevel0Paused = false;
  pausedBySettings = false;
  phase = 'REVIEW';
  updateStartOverlayUI();
  updatePauseUI();
  reviewIndex = Math.max(0, Math.min(startIdx, roundLogs.length - 1));
  updateControlsUI();
  renderReviewRound(reviewIndex);
}

function exitReviewMode() {
  const bar = document.getElementById('review-bar');
  if (bar) bar.remove();
  endGame();
}

function renderReviewRound(idx) {
  const entry = roundLogs[idx];
  if (!entry) return;
  reviewIndex = idx;
  currentRoundIdx = idx;

  if (entry.level === 1) {
    if (roundBadgeEl) roundBadgeEl.textContent = `Word ${entry.round} of ${TOTAL_ROUNDS}`;
    if (fallingWordsLayerEl) {
      fallingWordsLayerEl.innerHTML = '';
      const previewWord = document.createElement('div');
      previewWord.className = `falling-word ${entry.isCorrect ? 'falling-word--correct' : 'falling-word--wrong'}`;
      previewWord.style.left = '50%';
      previewWord.style.top = '45%';
      previewWord.style.transform = 'translate(-50%, -50%) scale(1.25)';
      previewWord.textContent = entry.word;
      fallingWordsLayerEl.appendChild(previewWord);
    }
    if (level0InstructionEl) {
      level0InstructionEl.className = 'mb-1.5 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
      const detail = entry.outcomeType === 'caught'
        ? `✓ Tapped pronoun "${entry.word}" before it reached the floor`
        : entry.outcomeType === 'missed-floor'
          ? `✗ Pronoun "${entry.word}" reached the floor`
          : `✗ "${entry.word}" is not a pronoun`;
      level0InstructionEl.innerHTML = `<span class="feedback-pill ${entry.isCorrect ? 'feedback-pill--correct' : 'feedback-pill--wrong'}">${detail}</span>`;
    }
  } else {
    if (sceneImageEl) {
      sceneImageEl.src = entry.image;
      sceneImageEl.alt = entry.sentence;
    }
    if (roundBadgeEl) {
      roundBadgeEl.textContent = `Round ${entry.round} of ${TOTAL_ROUNDS}`;
    }
    if (imageCardEl) imageCardEl.classList.remove('card-enter');
    if (sentenceCardEl) sentenceCardEl.classList.remove('sentence-shake', 'card-enter');

    renderSentenceTokens(entry.tokens, {
      interactive: false,
      selectedSet: new Set(entry.selectedIndices),
      revealResult: true
    });

    if (feedbackLineEl) {
      feedbackLineEl.className = 'mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
      feedbackLineEl.innerHTML = entry.isCorrect
        ? `<span class="feedback-pill feedback-pill--correct">✓ ${entry.expectedWords.join(', ')}</span>`
        : `<span class="feedback-pill feedback-pill--wrong">✗ Pronouns: ${entry.expectedWords.join(', ')}</span>`;
    }
  }

  let reviewBar = document.getElementById('review-bar');
  if (!reviewBar) {
    reviewBar = document.createElement('div');
    reviewBar.id = 'review-bar';
    reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
    document.body.appendChild(reviewBar);
  }

  const ansColor = entry.isCorrect ? 'text-emerald-300' : 'text-rose-300';
  let summaryHtml = '';
  if (entry.level === 1) {
    const desc = entry.outcomeType === 'caught' ? 'Tapped ✅' : (entry.outcomeType === 'missed-floor' ? 'Hit floor ❌' : 'Wrong word ❌');
    summaryHtml = `<span class="text-indigo-300 font-black">#${entry.round}:</span> <span class="${ansColor}"><b>${entry.word}</b> (${desc})</span>`;
  } else {
    const tappedLabel = entry.selectedWords.length ? entry.selectedWords.join(', ') : '—';
    summaryHtml = `
      <span class="text-indigo-300 font-black">R${entry.round}:</span>
      <span class="${ansColor}">Tapped: <b>${tappedLabel}</b></span>
      <span class="text-slate-400 mx-1">•</span>
      <span class="text-emerald-300">Pronouns: <b>${entry.expectedWords.join(', ')}</b></span>
    `;
  }

  reviewBar.innerHTML = `
    <button type="button" onclick="renderReviewRound(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
    <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">${summaryHtml}</div>
    <button type="button" onclick="renderReviewRound(${idx + 1})" ${idx >= roundLogs.length - 1 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
    <button type="button" onclick="exitReviewMode()"
      class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
  `;

  updateScoreboardUI();
}

// Centered Score Card Modal with Close Button (No next-level button)
function closeScoreCardModal() {
  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();
}
window.closeScoreCardModal = closeScoreCardModal;

function endGame() {
  stopLevel0Loop();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();
  hideNextOverlay();
  isLevel0Paused = false;
  pausedBySettings = false;
  phase = 'GAME_OVER';
  updatePauseUI();
  updateControlsUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = roundResults.filter(Boolean).length;
  const title = score >= 8 ? '🎉 Amazing Job!' : '🎉 All Done!';

  let detailHtml = '';
  if (currentLevel === 1) {
    const caught = roundLogs.filter((l) => l.outcomeType === 'caught').length;
    const missed = roundLogs.filter((l) => l.outcomeType === 'missed-floor').length;
    const wrongWords = roundLogs.filter((l) => l.outcomeType === 'wrong-word').length;
    detailHtml = `<div class="text-xs md:text-sm text-indigo-200 font-bold bg-slate-900/70 border border-slate-700 rounded-2xl py-2 px-3 mb-5">✅ Caught: ${caught} &nbsp;•&nbsp; ⬇️ Missed: ${missed} &nbsp;•&nbsp; ❌ Wrong: ${wrongWords}</div>`;
  }

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

  modal.innerHTML = `
    <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-80 md:w-96 animate-popIn">
      <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
        class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
      <div class="text-3xl md:text-4xl font-black text-white mb-2 pr-8">${title}</div>
      <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-4">Score: ${score} / ${TOTAL_ROUNDS}</div>
      ${detailHtml}
      <div class="flex flex-col gap-3">
        <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Review 🔍</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  updateScoreboardUI();

  if (window._pronounsCloudTracker && roundResults.length > 0) {
    const levelLabel = currentLevel === 1 ? `Level 1 (${level0Difficulty})` : 'Level 2 (Sentence)';
    const modeKey = currentLevel === 1 ? `L1_${level0Difficulty}_${TOTAL_ROUNDS}r` : `L2_${TOTAL_ROUNDS}r`;
    const syncPromise = window._pronounsCloudTracker.finishSession({
      levelLabel,
      modeKey,
      config: { currentLevel, level0Difficulty, totalRounds: TOTAL_ROUNDS },
      score,
      totalRounds: TOTAL_ROUNDS
    });
    window.CloudSync?.appendScoreCardStats(modal, syncPromise, 0);
  }
}

if (settingsModalEl) {
  settingsModalEl.addEventListener('click', (e) => {
    if (e.target === settingsModalEl) closeSettingsModal();
  });
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSettingsModal();
    return;
  }
  if (currentLevel === 1 && phase === 'AWAITING_ANSWER' && !isLevel0Started && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    beginLevel0Play();
    return;
  }
  if (currentLevel === 2 && (e.key === 'Enter' || e.key === 'ArrowRight')) {
    if (phase === 'AWAITING_ANSWER') submitAnswer();
    else if (phase === 'AWAITING_NEXT') advanceRound();
  }
});

// Expose inline handlers for HTML onclick attributes
window.startGame = startGame;
window.clearSelection = clearSelection;
window.submitAnswer = submitAnswer;
window.advanceRound = advanceRound;
window.enterReviewMode = enterReviewMode;
window.exitReviewMode = exitReviewMode;
window.renderReviewRound = renderReviewRound;
window.openSettingsModal = openSettingsModal;
window.closeSettingsModal = closeSettingsModal;
window.selectLevel0Difficulty = selectLevel0Difficulty;
window.saveAndApplySettings = saveAndApplySettings;

// Initialize on load
window.onload = () => {
  loadSettings();
  startGame();
  window.CloudSync?.loadSettings('pronouns', (remote) => {
    if (!remote || roundResults.length > 0 || phase === 'GAME_OVER') return;
    let changed = false;
    if ((remote.currentLevel === 1 || remote.currentLevel === 2) && currentLevel !== remote.currentLevel) {
      currentLevel = remote.currentLevel;
      changed = true;
    }
    if ((remote.level0Difficulty === 'easy' || remote.level0Difficulty === 'normal') && level0Difficulty !== remote.level0Difficulty) {
      level0Difficulty = remote.level0Difficulty;
      pendingLevel0Difficulty = level0Difficulty;
      changed = true;
    }
    persistLocalSettings();
    if (changed) {
      startGame();
    }
  });
};
