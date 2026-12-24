// Game Configuration and State
const DEFAULT_ROUNDS = 10;
let totalRounds = DEFAULT_ROUNDS;
let pendingRounds = DEFAULT_ROUNDS;
const cloudTracker = window.CloudSync?.createSessionTracker('greater-lesser') || null;

let currentLevel = 1; // Default to Level 1 (Big & Small)
let currentAttempt = 0;
let score = 0;
let wrongAnswers = 0;
let attemptHistory = [];
let roundLogs = [];
let currentShapeName = 'shape';
let currentRoundVisual = null;
let isReviewMode = false;
let isGameOver = false;
let reviewIndex = 0;
let lastGameOverThreeStrikes = false;
let roundPool = [];
let lastButtonPressed = null;
let consecutiveButtonCount = 0;
let consecutivePointsFromCurrentButton = 0;
let lastLessOnTop = null;
let samePositionStreak = 0;
let isAnsweringBlocked = false;
let isWaitingForNext = false;
let roundGeneration = 0;
let nextPromptTimer = null;
let activeChipFlightCancel = null;

// Level 1 & 2 Variables (Big & Small / Greater & Lesser)
let level0Targets = { left: '', right: '' };
let level0TargetSymbol = null; // '<' or '>' in greater-lesser mode
let placedChips = { left: null, right: null };
let placedLevel0Sign = null;
let selectedChip = null;
let selectedLevel0Sign = null;
let isChipAnimating = false;

// Level 2 Variables (Quantities)
let leftCount = 0;
let rightCount = 0;
let countedLeft = 0;
let countedRight = 0;

// Level 2 Settings Configuration (Default: 1 Digit, Easy)
const level2Settings = {
    digits: 1, // 1 (default, with icons), 2 (1-99 numbers), 3 (1-999 numbers)
    difficulty: 'easy' // 'easy', 'medium', 'hard'
};

let pendingDigits = 1;
let pendingDifficulty = 'easy';
let showGuideDots = true;
let showCountingBlocks = true;
let showNumberLine = false;

function isLevel4CubesMode() {
    return currentLevel === 4 && level2Settings.digits === 1;
}

// DOM Elements
const leftContainer = document.getElementById('left-container');
const rightContainer = document.getElementById('right-container');
const smallBoxLeft = document.getElementById('small-box-left');
const smallBoxRight = document.getElementById('small-box-right');
const scoreboard = document.getElementById('scoreboard');
const centerCol = document.getElementById('center-col');
const chipsContainer = document.getElementById('chips-container');
const questionSentence = document.getElementById('question-sentence');
const playArea = document.getElementById('play-area');
const lvlBtn1 = document.getElementById('lvl-btn-1');
const lvlBtn2 = document.getElementById('lvl-btn-2');
const lvlBtn3 = document.getElementById('lvl-btn-3');
const lvlBtn4 = document.getElementById('lvl-btn-4');
const leftColumn = document.getElementById('left-column');
const rightColumn = document.getElementById('right-column');
const level05PromptContainer = document.getElementById('level05-prompt-container');
const level05PromptText = document.getElementById('level05-prompt-text');
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const settingsHint = document.getElementById('settings-hint');
const roundsInput = document.getElementById('rounds-input');
const level4ZebraBackdrop = document.getElementById('level4-zebra-backdrop');
const gtNumberLineRowEl = document.getElementById('gt-number-line-row');
const gtNumberLineEl = document.getElementById('gt-number-line');

// Shape Color Palette (Vibrant, high-contrast, child-friendly)
const SHAPE_COLORS = [
    { name: 'green', hex: '#22c55e', textHex: '#4ade80' },
    { name: 'red', hex: '#ef4444', textHex: '#f87171' },
    { name: 'blue', hex: '#3b82f6', textHex: '#60a5fa' },
    { name: 'yellow', hex: '#eab308', textHex: '#facc15' },
    { name: 'purple', hex: '#a855f7', textHex: '#c084fc' },
    { name: 'orange', hex: '#f97316', textHex: '#fb923c' },
    { name: 'pink', hex: '#ec4899', textHex: '#f472b6' }
];

// SVG Shape Generators
function createCircleSvg(colorHex, size) {
    return `<svg viewBox="0 0 100 100" style="width:${size}px; height:${size}px;" class="shape-svg">
        <circle cx="50" cy="50" r="44" fill="${colorHex}" stroke="rgba(255,255,255,0.35)" stroke-width="4" />
    </svg>`;
}

function createSquareSvg(colorHex, size) {
    return `<svg viewBox="0 0 100 100" style="width:${size}px; height:${size}px;" class="shape-svg">
        <rect x="8" y="8" width="84" height="84" rx="10" fill="${colorHex}" stroke="rgba(255,255,255,0.35)" stroke-width="4" />
    </svg>`;
}

function createRectangleSvg(colorHex, size) {
    // Upright rectangle standing on its base (aspect ratio ~1:1.55, width 54, height 84)
    return `<svg viewBox="0 0 100 100" style="width:${size}px; height:${size}px;" class="shape-svg">
        <rect x="23" y="8" width="54" height="84" rx="8" fill="${colorHex}" stroke="rgba(255,255,255,0.35)" stroke-width="4" />
    </svg>`;
}

function createStraightLineSvg(colorHex, size) {
    // Straight line / bar with long axis running from right upper corner to left lower corner
    // Constant thickness (12px) regardless of length along the long axis
    const fixedViewDim = 240;
    const thickness = 12;
    // Guaranteed minimum length of 54px (aspect ratio 4.5:1) so the small bar is always clearly a bar and never a dot
    const barLength = Math.max(54, size * 0.92);
    const halfLength = barLength / 2;

    return `<svg viewBox="-120 -120 240 240" style="width:${fixedViewDim}px; height:${fixedViewDim}px;" class="shape-svg">
        <rect x="${-thickness / 2}" y="${-halfLength}" width="${thickness}" height="${barLength}" rx="${thickness / 2}" transform="rotate(45)" fill="${colorHex}" stroke="rgba(255,255,255,0.4)" stroke-width="3" />
    </svg>`;
}

function createTriangleSvg(colorHex, size) {
    // Equilateral triangle (side ~84, height ~72.7 centered in 100x100)
    return `<svg viewBox="0 0 100 100" style="width:${size}px; height:${size}px;" class="shape-svg">
        <polygon points="50,13.5 92,86.2 8,86.2" fill="${colorHex}" stroke="rgba(255,255,255,0.35)" stroke-width="4" stroke-linejoin="round" />
    </svg>`;
}

function createPentagonSvg(colorHex, size) {
    // Regular pentagon centered at (50, 52) with radius 42
    return `<svg viewBox="0 0 100 100" style="width:${size}px; height:${size}px;" class="shape-svg">
        <polygon points="50,10 89.9,39 74.7,86 25.3,86 10.1,39" fill="${colorHex}" stroke="rgba(255,255,255,0.35)" stroke-width="4" stroke-linejoin="round" />
    </svg>`;
}

const SHAPES = [
    { type: 'circle', name: 'circle', render: createCircleSvg },
    { type: 'square', name: 'square', render: createSquareSvg },
    { type: 'rectangle', name: 'rectangle', render: createRectangleSvg },
    { type: 'straight-line', name: 'bar', render: createStraightLineSvg },
    { type: 'triangle', name: 'triangle', render: createTriangleSvg },
    { type: 'pentagon', name: 'pentagon', render: createPentagonSvg }
];

// Pre-generate balanced pool of `count` items (supports 2 or 3 choices) to prevent single-choice exploit
function generateBalancedPool(options, count = totalRounds) {
    let pool = [];
    if (count <= 0) return pool;

    if (options.length === 2) {
        const half = Math.floor(count / 2);
        const firstCount = half + (count % 2 === 1 && Math.random() < 0.5 ? 1 : 0);
        const secondCount = count - firstCount;
        for (let i = 0; i < firstCount; i++) pool.push(options[0]);
        for (let i = 0; i < secondCount; i++) pool.push(options[1]);
    } else if (options.length === 3) {
        if (count === 1) {
            pool.push(options[Math.floor(Math.random() * 2)]);
        } else {
            const equalCount = count <= 2 ? 0 : Math.max(1, Math.round(count * 0.2));
            const rem = count - equalCount;
            const firstCount = Math.floor(rem / 2) + (rem % 2 === 1 && Math.random() < 0.5 ? 1 : 0);
            const secondCount = rem - firstCount;
            for (let i = 0; i < firstCount; i++) pool.push(options[0]);
            for (let i = 0; i < secondCount; i++) pool.push(options[1]);
            for (let i = 0; i < equalCount; i++) pool.push(options[2]);
        }
    } else {
        for (let i = 0; i < count; i++) {
            pool.push(options[i % options.length]);
        }
    }
    let shuffled = [...pool];
    let isValid = false;
    let attempts = 0;

    while (!isValid && attempts < 100) {
        attempts++;
        shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }

        // Avoid long streaks of the same sign (max 2 in a row)
        let maxConsecutive = 1;
        let currentConsecutive = 1;
        for (let i = 1; i < shuffled.length; i++) {
            if (shuffled[i] === shuffled[i - 1]) {
                currentConsecutive++;
                if (currentConsecutive > maxConsecutive) maxConsecutive = currentConsecutive;
            } else {
                currentConsecutive = 1;
            }
        }

        if (maxConsecutive <= (attempts > 50 ? 3 : 2)) {
            isValid = true;
        }
    }

    return shuffled;
}

// Level 1 Diverse Emoji Items (Fruits, Animals, Vehicles, Nature & Toys)
const LEVEL_2_ITEMS = [
    { emoji: '🍎', name: 'Apples' },
    { emoji: '🍌', name: 'Bananas' },
    { emoji: '🍓', name: 'Strawberries' },
    { emoji: '🍊', name: 'Oranges' },
    { emoji: '🍉', name: 'Watermelons' },
    { emoji: '🍪', name: 'Cookies' },
    { emoji: '🧁', name: 'Cupcakes' },
    { emoji: '🐶', name: 'Dogs' },
    { emoji: '🐱', name: 'Cats' },
    { emoji: '🐰', name: 'Bunnies' },
    { emoji: '🐸', name: 'Frogs' },
    { emoji: '🦁', name: 'Lions' },
    { emoji: '🐘', name: 'Elephants' },
    { emoji: '🐝', name: 'Bees' },
    { emoji: '🦋', name: 'Butterflies' },
    { emoji: '🚗', name: 'Cars' },
    { emoji: '🚌', name: 'Buses' },
    { emoji: '🚂', name: 'Trains' },
    { emoji: '✈️', name: 'Airplanes' },
    { emoji: '🚀', name: 'Rockets' },
    { emoji: '⚽', name: 'Soccer balls' },
    { emoji: '🎈', name: 'Balloons' },
    { emoji: '⭐', name: 'Stars' },
    { emoji: '☀️', name: 'Suns' },
    { emoji: '🌿', name: 'Leaves' },
    { emoji: '🍁', name: 'Maple leaves' },
    { emoji: '🌻', name: 'Sunflowers' },
    { emoji: '🐟', name: 'Fishes' },
    { emoji: '🦀', name: 'Crabs' }
];

// Update Level Switcher active state
function updateLevelButtonsUI() {
    const activeClasses = 'px-3.5 py-1 md:px-4 md:py-1.5 min-h-[38px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer bg-indigo-600 text-white shadow-md flex items-center justify-center';
    const inactiveClasses = 'px-3.5 py-1 md:px-4 md:py-1.5 min-h-[38px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer text-slate-300 hover:text-white flex items-center justify-center';

    if (lvlBtn1) lvlBtn1.className = (currentLevel === 1) ? activeClasses : inactiveClasses;
    if (lvlBtn2) lvlBtn2.className = (currentLevel === 2) ? activeClasses : inactiveClasses;
    if (lvlBtn3) lvlBtn3.className = (currentLevel === 3) ? activeClasses : inactiveClasses;
    if (lvlBtn4) lvlBtn4.className = (currentLevel === 4) ? activeClasses : inactiveClasses;
    if (settingsBtn) settingsBtn.style.display = 'inline-flex';
}

// Switch between Level 1, Level 2, Level 3, and Level 4
function switchLevel(lvl) {
    if (currentLevel === lvl) return;
    currentLevel = lvl;
    saveSettings();
    updateLevelButtonsUI();
    startGame();
}

// Load persistent settings from localStorage
function loadSettings() {
    try {
        const savedLevel = parseInt(localStorage.getItem('gt_lt_level'), 10);
        if ([1, 2, 3, 4].includes(savedLevel)) {
            currentLevel = savedLevel;
        }
        const savedDigits = parseInt(localStorage.getItem('gt_lt_l2_digits'), 10);
        if ([1, 2, 3].includes(savedDigits)) {
            level2Settings.digits = savedDigits;
        }
        const savedDiff = localStorage.getItem('gt_lt_l2_difficulty');
        if (['easy', 'medium', 'hard'].includes(savedDiff)) {
            level2Settings.difficulty = savedDiff;
        }
        const savedGuideDots = localStorage.getItem('gt_lt_guide_dots');
        if (savedGuideDots === '0' || savedGuideDots === 'false') {
            showGuideDots = false;
        } else if (savedGuideDots === '1' || savedGuideDots === 'true') {
            showGuideDots = true;
        }
        const savedCountingBlocks = localStorage.getItem('gt_lt_counting_blocks');
        if (savedCountingBlocks === '0' || savedCountingBlocks === 'false') {
            showCountingBlocks = false;
        } else if (savedCountingBlocks === '1' || savedCountingBlocks === 'true') {
            showCountingBlocks = true;
        }
        const savedNumberLine = localStorage.getItem('gt_lt_number_line');
        if (savedNumberLine === '0' || savedNumberLine === 'false') {
            showNumberLine = false;
        } else if (savedNumberLine === '1' || savedNumberLine === 'true') {
            showNumberLine = true;
        }
        const savedRounds = parseInt(localStorage.getItem('gt_lt_total_rounds'), 10);
        if (!Number.isNaN(savedRounds) && savedRounds >= 1 && savedRounds <= 30) {
            totalRounds = savedRounds;
        }
    } catch (e) {
        console.warn('Could not load settings from localStorage', e);
    }
    if (showCountingBlocks && showNumberLine) {
        showNumberLine = false;
    }
    pendingDigits = level2Settings.digits;
    pendingDifficulty = level2Settings.difficulty;
    pendingRounds = totalRounds;
    applyGuideDotsUI();
    applyCountingBlocksUI();
    applyNumberLineUI();
    updateScoreboardTogglesUI();
}

function renderGtNumberLine() {
    if (!gtNumberLineEl || gtNumberLineEl.dataset.rendered === '1') return;
    gtNumberLineEl.dataset.rendered = '1';

    let html = '<div class="gt-nl-inner"><div class="gt-nl-stops">';
    for (let n = 0; n <= 9; n++) {
        let blocksHtml = '';
        for (let k = 0; k < n; k++) {
            blocksHtml += '<img src="media/one.png" alt="" class="gt-nl-cube" draggable="false">';
        }
        html += `
            <div class="gt-nl-stop">
                <div class="gt-nl-header">
                    <span class="gt-nl-num">${n}</span>
                    <span class="gt-nl-tick" aria-hidden="true"></span>
                </div>
                <div class="gt-nl-blocks" aria-hidden="true">${blocksHtml}</div>
            </div>
        `;
    }
    html += '</div></div>';
    gtNumberLineEl.innerHTML = html;
}

function applyNumberLineUI() {
    const showRow = currentLevel === 4 && !isGameOver;
    const visible = showRow && showNumberLine;
    if (visible) {
        renderGtNumberLine();
    }
    if (gtNumberLineRowEl) {
        gtNumberLineRowEl.classList.toggle('hidden', !showRow);
        gtNumberLineRowEl.style.display = showRow ? 'flex' : 'none';
    }
    if (gtNumberLineEl) {
        gtNumberLineEl.classList.toggle('hidden', !visible);
        gtNumberLineEl.style.display = visible ? 'block' : 'none';
    }
    updateLevel4ZebraStripes();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(updateLevel4ZebraStripes);
    }
}

function updateScoreboardTogglesUI() {
    const blocksBtn = document.getElementById('btn-toggle-blocks');
    if (blocksBtn) {
        const showBtn = isLevel4CubesMode();
        blocksBtn.classList.toggle('hidden', !showBtn);
        blocksBtn.style.display = showBtn ? 'inline-flex' : 'none';
        blocksBtn.setAttribute('aria-pressed', showCountingBlocks ? 'true' : 'false');
        blocksBtn.classList.toggle('is-active', showCountingBlocks);
        blocksBtn.classList.toggle('is-off', !showCountingBlocks);
        blocksBtn.title = showCountingBlocks ? 'Counting Blocks: On' : 'Counting Blocks: Off';
    }

    const dotsBtn = document.getElementById('btn-toggle-guide-dots');
    if (dotsBtn) {
        const showBtn = currentLevel === 3 || currentLevel === 4;
        dotsBtn.classList.toggle('hidden', !showBtn);
        dotsBtn.style.display = showBtn ? 'inline-flex' : 'none';
        dotsBtn.setAttribute('aria-pressed', showGuideDots ? 'true' : 'false');
        dotsBtn.classList.toggle('is-active', showGuideDots);
        dotsBtn.classList.toggle('is-off', !showGuideDots);
        dotsBtn.title = showGuideDots ? 'Guide Dots: On' : 'Guide Dots: Off';
    }

    const nlBtn = document.getElementById('btn-toggle-number-line');
    if (nlBtn) {
        nlBtn.setAttribute('aria-pressed', showNumberLine ? 'true' : 'false');
        nlBtn.classList.toggle('is-active', showNumberLine);
        nlBtn.classList.toggle('is-off', !showNumberLine);
        nlBtn.title = showNumberLine ? 'Number Line (0–9): On' : 'Number Line (0–9): Off';
    }
}

function toggleCountingBlocksDirect() {
    if (!isLevel4CubesMode()) return;
    showCountingBlocks = !showCountingBlocks;
    if (showCountingBlocks) {
        showNumberLine = false;
    }
    saveSettings();
    applyCountingBlocksUI();
    applyNumberLineUI();
    updateScoreboardTogglesUI();
}
window.toggleCountingBlocksDirect = toggleCountingBlocksDirect;

function toggleGuideDotsDirect() {
    showGuideDots = !showGuideDots;
    saveSettings();
    applyGuideDotsUI();
    updateScoreboardTogglesUI();
}
window.toggleGuideDotsDirect = toggleGuideDotsDirect;

function toggleNumberLineDirect() {
    if (currentLevel !== 4) return;
    showNumberLine = !showNumberLine;
    if (showNumberLine) {
        showCountingBlocks = false;
    }
    saveSettings();
    applyNumberLineUI();
    applyCountingBlocksUI();
    updateScoreboardTogglesUI();
}
window.toggleNumberLineDirect = toggleNumberLineDirect;

function applyGuideDotsUI() {
    const guideDotsEl = document.getElementById('canvas-guide-dots');
    if (guideDotsEl) {
        guideDotsEl.classList.toggle('is-hidden', !showGuideDots);
        guideDotsEl.style.display = showGuideDots ? '' : 'none';
    }
}

function applyCountingBlocksUI() {
    if (playArea && playArea.classList && !isReviewMode) {
        playArea.classList.toggle('level4-blocks-off', isLevel4CubesMode() && !showCountingBlocks);
    }
    updateLevel4ZebraStripes();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(updateLevel4ZebraStripes);
    }
}

function updateLevel4ZebraStripes() {
    if (!level4ZebraBackdrop || !playArea || !leftColumn || !rightColumn || !leftContainer) return;

    const shouldShow = (!isGameOver || isReviewMode)
        && playArea.classList.contains('level4-cubes-mode')
        && !playArea.classList.contains('level4-blocks-off');

    if (!shouldShow) {
        level4ZebraBackdrop.style.display = 'none';
        return;
    }

    const playRect = playArea.getBoundingClientRect();
    const leftColRect = leftColumn.getBoundingClientRect();
    const rightColRect = rightColumn.getBoundingClientRect();
    const leftContRect = leftContainer.getBoundingClientRect();

    // Extend across inside left box, middle gap, and inside right box
    const borderInset = 4;
    const leftEdge = leftColRect.left + borderInset - playRect.left;
    const rightEdge = rightColRect.right - borderInset - playRect.left;
    const width = rightEdge - leftEdge;
    if (width <= 4 || leftContRect.height <= 4) {
        level4ZebraBackdrop.style.display = 'none';
        return;
    }

    // Align zebra rows with the bottom-up unit cubes inside the counting boxes
    const icons = leftContainer.querySelectorAll('.unit-stack-icon');
    const rightIcons = rightContainer ? rightContainer.querySelectorAll('.unit-stack-icon') : [];
    const sampleIcons = icons.length >= 2 ? icons : (rightIcons.length >= 2 ? rightIcons : (icons.length ? icons : rightIcons));

    let rowPitch = 28;
    let bottomY = leftContRect.bottom - playRect.top;
    if (sampleIcons.length > 0) {
        const firstRect = sampleIcons[0].getBoundingClientRect();
        bottomY = firstRect.bottom - playRect.top + 1;
        if (sampleIcons.length >= 2) {
            const secondRect = sampleIcons[1].getBoundingClientRect();
            const measuredPitch = firstRect.bottom - secondRect.bottom;
            if (measuredPitch > 8) rowPitch = measuredPitch;
        } else if (firstRect.height > 8) {
            rowPitch = firstRect.height + 2;
        }
    }

    // Show 10 strips starting from the bottom up (clamped to container top)
    const maxStripsHeight = rowPitch * 10;
    const minTopY = leftContRect.top - playRect.top;
    const topY = Math.max(minTopY, bottomY - maxStripsHeight);
    const height = Math.max(0, bottomY - topY);
    if (height <= 4) {
        level4ZebraBackdrop.style.display = 'none';
        return;
    }

    level4ZebraBackdrop.style.display = 'block';
    level4ZebraBackdrop.style.left = `${leftEdge.toFixed(1)}px`;
    level4ZebraBackdrop.style.width = `${width.toFixed(1)}px`;
    level4ZebraBackdrop.style.top = `${topY.toFixed(1)}px`;
    level4ZebraBackdrop.style.height = `${height.toFixed(1)}px`;
    level4ZebraBackdrop.style.setProperty('--zebra-row', `${rowPitch.toFixed(2)}px`);
}

function persistLocalSettings() {
    try {
        localStorage.setItem('gt_lt_level', String(currentLevel));
        localStorage.setItem('gt_lt_l2_digits', level2Settings.digits);
        localStorage.setItem('gt_lt_l2_difficulty', level2Settings.difficulty);
        localStorage.setItem('gt_lt_guide_dots', showGuideDots ? '1' : '0');
        localStorage.setItem('gt_lt_counting_blocks', showCountingBlocks ? '1' : '0');
        localStorage.setItem('gt_lt_number_line', showNumberLine ? '1' : '0');
        localStorage.setItem('gt_lt_total_rounds', String(totalRounds));
    } catch (e) {
        console.warn('Could not save settings to localStorage', e);
    }
}

function saveSettings() {
    persistLocalSettings();
    window.CloudSync?.saveSettings('greater-lesser', {
        currentLevel,
        digits: level2Settings.digits,
        difficulty: level2Settings.difficulty,
        showGuideDots,
        showCountingBlocks,
        showNumberLine,
        totalRounds
    });
}

// Settings Modal UI Handlers (All Levels)
function openSettingsModal() {
    const modalTitle = document.getElementById('settings-title');
    if (modalTitle) {
        modalTitle.textContent = `Level ${currentLevel} Settings`;
    }

    pendingDigits = level2Settings.digits;
    pendingDifficulty = level2Settings.difficulty;
    pendingRounds = totalRounds;
    if (roundsInput) roundsInput.value = String(pendingRounds);
    updateSettingsUI();

    if (settingsModal) {
        settingsModal.classList.remove('hidden');
    }
}

function closeSettingsModal() {
    if (settingsModal) {
        settingsModal.classList.add('hidden');
    }
}

// Settings Handlers
function selectDigitSetting(d) {
    pendingDigits = d;
    updateSettingsUI();
}

function selectDifficultySetting(diff) {
    pendingDifficulty = diff;
    updateSettingsUI();
}

function updateSettingsUI() {
    const isLevel4 = currentLevel === 4;
    const level4Opts = document.getElementById('settings-level4-options');

    if (level4Opts) {
        level4Opts.style.display = isLevel4 ? '' : 'none';
    }

    // Digit pills
    [1, 2, 3].forEach(d => {
        const btn = document.getElementById(`opt-digit-${d}`);
        if (btn) {
            if (pendingDigits === d) {
                btn.classList.add('setting-pill-active');
            } else {
                btn.classList.remove('setting-pill-active');
            }
        }
    });

    // Difficulty pills
    ['easy', 'medium', 'hard'].forEach(diff => {
        const btn = document.getElementById(`opt-diff-${diff}`);
        if (btn) {
            if (pendingDifficulty === diff) {
                btn.classList.add('setting-pill-active');
            } else {
                btn.classList.remove('setting-pill-active');
            }
        }
    });

    const parsedRounds = roundsInput ? parseInt(roundsInput.value, 10) : pendingRounds;
    const safeRounds = (!Number.isNaN(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 30) ? parsedRounds : DEFAULT_ROUNDS;

    // Hint description
    if (settingsHint) {
        settingsHint.style.display = '';
        if (isLevel4) {
            settingsHint.innerHTML = `${getSettingsHintText(pendingDigits, pendingDifficulty)}<br><b>${safeRounds}</b> round${safeRounds !== 1 ? 's' : ''} per game.`;
        } else if (currentLevel === 3) {
            settingsHint.innerHTML = `✍️ <b>Level 3</b>: Read the comparison words and write <b>&lt;</b>, <b>&gt;</b>, or <b>=</b> • <b>${safeRounds}</b> round${safeRounds !== 1 ? 's' : ''} per game.`;
        } else if (currentLevel === 2) {
            settingsHint.innerHTML = `🔷 <b>Level 2</b>: Compare shape sizes using <b>&lt;</b> and <b>&gt;</b> • <b>${safeRounds}</b> round${safeRounds !== 1 ? 's' : ''} per game.`;
        } else {
            settingsHint.innerHTML = `📐 <b>Level 1</b>: Match <b>Big</b> and <b>Small</b> shapes • <b>${safeRounds}</b> round${safeRounds !== 1 ? 's' : ''} per game.`;
        }
    }
}

function getSettingsHintText(digits, difficulty) {
    if (digits === 1) {
        if (difficulty === 'easy') {
            return '🧊 <b>1 Digit (Easy)</b>: Large contrast with vertically stacked unit cubes (e.g. 2 vs 8). Child compares stack heights!';
        } else if (difficulty === 'medium') {
            return '🧊 <b>1 Digit (Medium)</b>: Moderate count difference (differs by 2–3 stacked cubes). Encourages counting.';
        } else {
            return '🧊 <b>1 Digit (Hard)</b>: Close count difference (differs by 1 stacked cube, e.g. 4 vs 5). Requires careful counting.';
        }
    } else if (digits === 2) {
        if (difficulty === 'easy') {
            return '🔢 <b>2 Digits (Easy)</b>: Numbers differ in the Tens place (e.g. 28 vs 71). Numbers only!';
        } else if (difficulty === 'medium') {
            return '🔢 <b>2 Digits (Medium)</b>: Same Tens digit, differing in the Ones place (e.g. 42 vs 48). Numbers only!';
        } else {
            return '🔢 <b>2 Digits (Hard)</b>: Same Tens digit, Ones digit differs by only 1 or 2 (e.g. 57 vs 58). Numbers only!';
        }
    } else {
        if (difficulty === 'easy') {
            return '💯 <b>3 Digits (Easy)</b>: Hundreds digit is different (e.g. 245 vs 610). Numbers only!';
        } else if (difficulty === 'medium') {
            return '💯 <b>3 Digits (Medium)</b>: Same Hundreds digit, Tens and Ones differ (e.g. 427 vs 483). Numbers only!';
        } else {
            return '💯 <b>3 Digits (Hard)</b>: Same Hundreds and Tens digits, differing only in Ones (e.g. 653 vs 658). Numbers only!';
        }
    }
}

function saveAndApplySettings() {
    let rawRounds = roundsInput ? parseInt(roundsInput.value, 10) : DEFAULT_ROUNDS;
    if (Number.isNaN(rawRounds) || rawRounds < 1) rawRounds = DEFAULT_ROUNDS;
    if (rawRounds > 30) rawRounds = 30;

    const modeChanged = level2Settings.digits !== pendingDigits || level2Settings.difficulty !== pendingDifficulty;
    const roundsChanged = totalRounds !== rawRounds;
    level2Settings.digits = pendingDigits;
    level2Settings.difficulty = pendingDifficulty;
    totalRounds = rawRounds;
    saveSettings();
    closeSettingsModal();
    applyGuideDotsUI();
    applyCountingBlocksUI();
    applyNumberLineUI();
    updateScoreboardTogglesUI();
    if ((currentLevel === 4 && modeChanged) || roundsChanged) {
        startGame();
    }
}

if (roundsInput) {
    roundsInput.addEventListener('input', updateSettingsUI);
}

// Generate numbers based on selected digits and place-value difficulty
function generateLevel2Numbers(targetOperator) {
    let smaller, larger;
    const digits = level2Settings.digits;
    const difficulty = level2Settings.difficulty;

    if (digits === 1) {
        // 1 Digit (0 to 9) - Visual Unit Cubes rendered
        if (difficulty === 'easy') {
            // Stark visual contrast: smaller 0 to 3, larger 6 to 9 (difference >= 3 to 9)
            smaller = Math.floor(Math.random() * 4); // 0, 1, 2, 3
            larger = Math.floor(Math.random() * 4) + 6;  // 6, 7, 8, 9
        } else if (difficulty === 'medium') {
            // Medium contrast: difference is 2 or 3
            smaller = Math.floor(Math.random() * 6); // 0 to 5
            const diff = Math.random() < 0.5 ? 2 : 3;
            larger = smaller + diff;
            if (larger > 9) {
                larger = 9;
                smaller = larger - diff;
            }
        } else {
            // Hard: difference is 1 (e.g. 0 vs 1, 4 vs 5, 7 vs 8)
            smaller = Math.floor(Math.random() * 9); // 0 to 8
            larger = smaller + 1;
        }
    } else if (digits === 2) {
        // 2 Digits (1 or 2 digit numbers: 1 to 99) - Numbers only, no icons
        if (difficulty === 'easy') {
            // Easy: The tens place will be different on LHS and RHS
            const tensSmall = Math.floor(Math.random() * 8); // 0 to 7 (0 gives 1-digit number)
            const tensLarge = Math.floor(Math.random() * (9 - tensSmall)) + tensSmall + 1; // (tensSmall+1) to 9
            const ones1 = Math.floor(Math.random() * 10);
            const ones2 = Math.floor(Math.random() * 10);
            smaller = tensSmall === 0 ? Math.floor(Math.random() * 9) + 1 : tensSmall * 10 + ones1;
            larger = tensLarge * 10 + ones2;
        } else if (difficulty === 'medium') {
            // Medium: Tens place can be same on LHS and RHS, but ones place differs (>= 3)
            const tens = Math.floor(Math.random() * 9) + 1; // 1 to 9
            const onesSmall = Math.floor(Math.random() * 6); // 0 to 5
            const diff = Math.floor(Math.random() * (9 - onesSmall - 3 + 1)) + 3; // 3 to (9 - onesSmall)
            const onesLarge = onesSmall + diff;
            smaller = tens * 10 + onesSmall;
            larger = tens * 10 + onesLarge;
        } else {
            // Hard: Tens place is the same, ones place differs by only 1 or 2
            const tens = Math.floor(Math.random() * 9) + 1; // 1 to 9
            const onesSmall = Math.floor(Math.random() * 8); // 0 to 7
            const diff = (onesSmall >= 8) ? 1 : (Math.random() < 0.6 ? 1 : 2);
            const onesLarge = onesSmall + diff;
            smaller = tens * 10 + onesSmall;
            larger = tens * 10 + onesLarge;
        }
    } else {
        // 3 Digits (1, 2, or 3 digit numbers: 1 to 999) - Numbers only, no icons
        if (difficulty === 'easy') {
            // Easy: The hundreds place will be different on LHS and RHS
            const hSmall = Math.floor(Math.random() * 8); // 0 to 7 (0 gives 1-2 digit number)
            const hLarge = Math.floor(Math.random() * (9 - hSmall)) + hSmall + 1; // (hSmall+1) to 9
            if (hSmall === 0) {
                // 1 or 2 digit number
                smaller = Math.floor(Math.random() * 95) + 5;
            } else {
                smaller = hSmall * 100 + Math.floor(Math.random() * 100);
            }
            larger = hLarge * 100 + Math.floor(Math.random() * 100);
        } else if (difficulty === 'medium') {
            // Medium: The hundreds place can be same on LHS and RHS, but tens and ones place won't be
            const h = Math.floor(Math.random() * 9) + 1; // 1 to 9
            const tensSmall = Math.floor(Math.random() * 8); // 0 to 7
            const tensLarge = Math.floor(Math.random() * (9 - tensSmall)) + tensSmall + 1; // tensSmall+1 to 9
            const ones1 = Math.floor(Math.random() * 10);
            let ones2 = Math.floor(Math.random() * 10);
            if (ones2 === ones1) ones2 = (ones1 + 1) % 10;
            smaller = h * 100 + tensSmall * 10 + ones1;
            larger = h * 100 + tensLarge * 10 + ones2;
        } else {
            // Hard: The hundreds place, tens place can be same on LHS and RHS (differing only in ones)
            const h = Math.floor(Math.random() * 9) + 1; // 1 to 9
            const tens = Math.floor(Math.random() * 10); // 0 to 9
            const onesSmall = Math.floor(Math.random() * 8); // 0 to 7
            const diff = (onesSmall >= 8) ? 1 : (Math.random() < 0.6 ? 1 : 2);
            const onesLarge = onesSmall + diff;
            smaller = h * 100 + tens * 10 + onesSmall;
            larger = h * 100 + tens * 10 + onesLarge;
        }
    }

    if (targetOperator === '<') {
        return { left: smaller, right: larger };
    } else {
        return { left: larger, right: smaller };
    }
}

// Render base-ten place value blocks (hundred.png, ten.png, one.png) to teach place values
function renderPlaceValueBlocks(container, number, side) {
    const h = Math.floor(number / 100);
    const t = Math.floor((number % 100) / 10);
    const o = number % 10;
    const digits = level2Settings.digits;

    const board = document.createElement('div');
    board.className = 'place-value-board';

    // Top equation pill showing expanded number construction (e.g. 200 + 40 + 6 = 246)
    const equation = document.createElement('div');
    equation.className = 'expanded-pill';
    if (digits === 3) {
        equation.innerHTML = `<span>${h * 100}</span> + <span>${t * 10}</span> + <span>${o}</span> = <strong class="text-indigo-200 font-black">${number}</strong>`;
    } else if (digits === 2) {
        equation.innerHTML = `<span>${t * 10}</span> + <span>${o}</span> = <strong class="text-indigo-200 font-black">${number}</strong>`;
    } else {
        equation.innerHTML = `<span class="text-indigo-200 font-black text-lg">${number} Ones</span>`;
    }
    board.appendChild(equation);

    const colsContainer = document.createElement('div');
    colsContainer.className = 'place-cols-container';

    // Hundreds Column (H flats)
    if (digits >= 3) {
        colsContainer.appendChild(createPlaceCol('Hundreds (100)', h, 'hundred', 'media/hundred.png', side, 100));
    }

    // Tens Column (T rods)
    if (digits >= 2) {
        colsContainer.appendChild(createPlaceCol('Tens (10)', t, 'ten', 'media/ten.png', side, 10));
    }

    // Ones Column (O unit cubes)
    colsContainer.appendChild(createPlaceCol('Ones (1)', o, 'one', 'media/one.png', side, 1));

    board.appendChild(colsContainer);
    container.appendChild(board);
}

function createPlaceCol(title, count, typeClass, iconSrc, side, unitValue) {
    const col = document.createElement('div');
    col.className = `place-value-col place-col-${typeClass}`;

    const badge = document.createElement('div');
    badge.className = 'place-badge';
    badge.innerHTML = `<span class="badge-count">${count}</span> <span class="badge-label">${title}</span>`;
    col.appendChild(badge);

    const blocksWrap = document.createElement('div');
    blocksWrap.className = `place-blocks-wrap blocks-${typeClass}`;

    if (count === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'place-empty-note';
        emptyMsg.textContent = '0';
        blocksWrap.appendChild(emptyMsg);
    } else {
        for (let i = 0; i < count; i++) {
            const img = document.createElement('img');
            img.src = iconSrc;
            img.alt = `${title} block`;
            img.className = `place-icon place-icon-${typeClass}`;
            img.draggable = false;

            // Interactive tactile audio and bump feedback when tapping blocks
            img.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                handleBlockTap(img, side, unitValue);
            });

            blocksWrap.appendChild(img);
        }
    }

    col.appendChild(blocksWrap);
    return col;
}

function handleBlockTap(img, side, unitValue) {
    if (isAnsweringBlocked) return;
    const isCounted = img.classList.toggle('block-counted');
    const box = side === 'left' ? smallBoxLeft : smallBoxRight;
    triggerBoxBump(box);
    if (isCounted) {
        if (unitValue === 1) {
            if (side === 'left') {
                countedLeft++;
            } else {
                countedRight++;
            }
        }
    } else {
        if (unitValue === 1) {
            if (side === 'left') {
                countedLeft = Math.max(0, countedLeft - 1);
            } else {
                countedRight = Math.max(0, countedRight - 1);
            }
        }
    }
}

// Render vertically stacked numbered unit blocks (1 at bottom .. count at top) for Level 4 1-Digit mode
function renderVerticalUnitStack(container, count, side) {
    const wrapper = document.createElement('div');
    wrapper.className = 'vertical-unit-stack-wrapper';

    const stack = document.createElement('div');
    stack.className = 'vertical-unit-stack';

    for (let i = 0; i < count; i++) {
        const block = document.createElement('div');
        block.className = 'place-icon unit-stack-icon unit-stack-number-block';
        block.textContent = String(i + 1);
        block.setAttribute('aria-label', `Block ${i + 1}`);

        // Interactive tactile bump feedback when tapping blocks
        block.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            handleBlockTap(block, side, 1);
        });

        stack.appendChild(block);
    }

    wrapper.appendChild(stack);
    container.appendChild(wrapper);
}

// Render clean large typography for 2 and 3 digit numbers (no icons)
function renderNumberCard(container, number) {
    const wrapper = document.createElement('div');
    wrapper.className = 'number-card-container';
    wrapper.innerHTML = `<span class="number-display">${number}</span>`;
    container.appendChild(wrapper);
}

// Calculate shape sizes ensuring smaller shape meets the required size difference
// In Level 0: 2D surface area difference is guaranteed to be a minimum of 85%
// Math: Area_ratio = (small / big)^2 <= (1 - 0.85) = 0.15 => small / big <= sqrt(0.15) ≈ 0.3873
function getShapeSizes(lvl = currentLevel, shapeType = null) {
    const boxRect = leftContainer.getBoundingClientRect();
    const minDim = Math.min(boxRect.width || 380, boxRect.height || 380);

    // Large shape takes around 54% of container dimension
    let bigSize = Math.round(minDim * 0.54);
    if (bigSize < 180) bigSize = 180;
    if (bigSize > 220) bigSize = 220;

    // Linear ratio:
    // For 2D shapes (circle, square, etc.), area scales as ratio^2: 0.38^2 = 0.1444 => >= 85.5% difference
    // For the bar, length ratio 0.28 gives 56px vs 190px (distinct bar, 4.5:1 aspect ratio, never a dot)
    let linearRatio;
    if (lvl === 1 || lvl === 2) {
        linearRatio = (shapeType === 'straight-line') ? 0.28 : 0.38;
    } else {
        linearRatio = (shapeType === 'straight-line') ? 0.46 : 0.48;
    }
    const smallSize = Math.floor(bigSize * linearRatio);

    return { bigSize, smallSize };
}

function clearPendingRoundTimers() {
    if (nextPromptTimer !== null) {
        clearTimeout(nextPromptTimer);
        nextPromptTimer = null;
    }
    if (typeof activeChipFlightCancel === 'function') {
        activeChipFlightCancel();
        activeChipFlightCancel = null;
    }
}

function scheduleNextPrompt(delayMs = 450) {
    if (nextPromptTimer !== null) {
        clearTimeout(nextPromptTimer);
    }
    const gen = roundGeneration;
    nextPromptTimer = setTimeout(() => {
        nextPromptTimer = null;
        if (gen !== roundGeneration) return;
        showNextPrompt();
    }, delayMs);
}

// Initialize / Start Game
function startGame() {
    roundGeneration += 1;
    clearPendingRoundTimers();
    if (cloudTracker) cloudTracker.startSession();

    currentAttempt = 0;
    score = 0;
    wrongAnswers = 0;
    attemptHistory = [];
    roundLogs = [];
    currentRoundVisual = null;
    isReviewMode = false;
    reviewIndex = 0;
    lastGameOverThreeStrikes = false;
    const existingReviewBar = document.getElementById('review-bar');
    if (existingReviewBar) existingReviewBar.remove();
    lastButtonPressed = null;
    consecutiveButtonCount = 0;
    consecutivePointsFromCurrentButton = 0;
    lastLessOnTop = null;
    samePositionStreak = 0;
    isAnsweringBlocked = false;
    isWaitingForNext = false;
    placedChips = { left: null, right: null };
    placedLevel0Sign = null;
    selectedChip = null;
    selectedLevel0Sign = null;
    isChipAnimating = false;

    // Reset Next Button & Scoreboard Tap State
    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        nextBtn.classList.add('hidden');
        nextBtn.style.display = 'none';
        nextBtn.style.animation = 'none';
    }
    if (scoreboard) {
        scoreboard.classList.remove('scoreboard-active-tap');
    }

    // Remove any existing Game Over popup
    isGameOver = false;
    const existingGameOver = document.getElementById('game-over-modal');
    if (existingGameOver) {
        existingGameOver.remove();
    }

    // Configure UI based on Level
    const centerSlot = document.getElementById('level0-center-slot');
    const btnClearCanvas = document.getElementById('btn-clear-canvas');
    const btnSubmitCanvas = document.getElementById('btn-submit-canvas');
    const canvasActionBar = document.getElementById('canvas-action-bar');
    const canvasCard = document.getElementById('canvas-card');

    if (document.body && document.body.classList) {
        document.body.classList.toggle('level4-lite', currentLevel === 4);
    }

    if (playArea && playArea.classList) {
        playArea.classList.toggle('level4-layout', currentLevel === 4);
        playArea.classList.toggle('level4-cubes-mode', isLevel4CubesMode());
        playArea.classList.toggle('level4-blocks-off', isLevel4CubesMode() && !showCountingBlocks);
    }

    if (currentLevel === 1 || currentLevel === 2) {
        if (leftColumn) leftColumn.style.display = 'flex';
        if (rightColumn) rightColumn.style.display = 'flex';
        if (level05PromptContainer) level05PromptContainer.style.display = 'none';
        questionSentence.style.display = 'none';
        chipsContainer.style.display = 'flex';
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';
        if (settingsBtn) settingsBtn.style.display = 'inline-flex';
        if (window.HandwritingCanvas) window.HandwritingCanvas.disable();

        if (currentLevel === 2) {
            if (centerCol) {
                centerCol.style.display = 'flex';
                centerCol.classList.add('center-col-level0');
                centerCol.classList.remove('center-col-level05');
            }
            if (canvasActionBar) {
                canvasActionBar.style.display = 'none';
                canvasActionBar.style.visibility = '';
                canvasActionBar.style.pointerEvents = '';
            }
            if (btnClearCanvas) btnClearCanvas.style.display = 'none';
            if (btnSubmitCanvas) btnSubmitCanvas.style.display = 'none';
            if (canvasCard) canvasCard.style.display = 'none';
            if (centerSlot) centerSlot.style.display = 'flex';
        } else {
            if (centerCol) {
                centerCol.style.display = 'none';
                centerCol.classList.remove('center-col-level0', 'center-col-level05');
            }
            if (centerSlot) centerSlot.style.display = 'none';
        }
        roundPool = generateBalancedPool(['left-small', 'left-big']);
    } else if (currentLevel === 3) {
        // Level 3: Child is presented with "greater than", "lesser than", or "equal to" text and writes the symbol
        if (leftColumn) leftColumn.style.display = 'none';
        if (rightColumn) rightColumn.style.display = 'none';
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';
        if (chipsContainer) chipsContainer.style.display = 'none';
        questionSentence.style.display = 'none';
        if (settingsBtn) settingsBtn.style.display = 'inline-flex';

        if (centerCol) {
            centerCol.style.display = 'flex';
            centerCol.classList.remove('center-col-level0');
            centerCol.classList.add('center-col-level05');
        }
        if (level05PromptContainer) level05PromptContainer.style.display = 'flex';
        if (canvasActionBar) {
            canvasActionBar.style.display = 'flex';
            canvasActionBar.style.visibility = '';
            canvasActionBar.style.pointerEvents = '';
        }
        if (btnClearCanvas) btnClearCanvas.style.display = 'flex';
        if (btnSubmitCanvas) btnSubmitCanvas.style.display = 'flex';
        if (canvasCard) canvasCard.style.display = 'flex';
        if (centerSlot) centerSlot.style.display = 'none';

        if (window.HandwritingCanvas) {
            window.HandwritingCanvas.enable();
            window.HandwritingCanvas.clear();
            window.HandwritingCanvas.resize();
        }
        roundPool = generateBalancedPool(['greater than', 'lesser than', 'equal to']);
    } else {
        // Level 4: Quantities / Numbers (<, >) with Handwriting Recognition Canvas & Settings
        if (leftColumn) leftColumn.style.display = 'flex';
        if (rightColumn) rightColumn.style.display = 'flex';
        if (level05PromptContainer) level05PromptContainer.style.display = 'none';
        if (centerCol) {
            centerCol.style.display = 'flex';
            centerCol.classList.remove('center-col-level05');
            const cubesMode = isLevel4CubesMode();
            if (playArea && playArea.classList) {
                playArea.classList.toggle('level4-cubes-mode', cubesMode);
                playArea.classList.toggle('level4-blocks-off', cubesMode && !showCountingBlocks);
            }

            if (cubesMode) {
                centerCol.classList.remove('center-col-level0');
            } else {
                centerCol.classList.add('center-col-level0');
            }
        }
        if (canvasActionBar) {
            canvasActionBar.style.display = 'flex';
            canvasActionBar.style.visibility = '';
            canvasActionBar.style.pointerEvents = '';
        }
        if (btnClearCanvas) btnClearCanvas.style.display = 'flex';
        if (btnSubmitCanvas) btnSubmitCanvas.style.display = 'flex';
        if (canvasCard) canvasCard.style.display = 'flex';
        if (centerSlot) centerSlot.style.display = 'none';

        questionSentence.style.display = 'none'; // Uncluttered sketch layout
        chipsContainer.style.display = 'none';
        if (smallBoxLeft) smallBoxLeft.style.display = isLevel4CubesMode() ? 'flex' : 'none';
        if (smallBoxRight) smallBoxRight.style.display = isLevel4CubesMode() ? 'flex' : 'none';
        if (settingsBtn) settingsBtn.style.display = 'inline-flex';
        if (window.HandwritingCanvas) {
            window.HandwritingCanvas.enable();
            window.HandwritingCanvas.clear();
            window.HandwritingCanvas.resize();
        }
        roundPool = generateBalancedPool(['<', '>']);
    }

    updateLevelButtonsUI();
    applyGuideDotsUI();
    applyCountingBlocksUI();
    applyNumberLineUI();
    updateScoreboardTogglesUI();
    updateScoreboardUI();
    updateLivesUI();
    nextRound();
}

const SMALL_BOX_BASE_CLASS = 'self-center shrink-0 mt-1.5 md:mt-2 w-[136px] h-[100px] md:w-[148px] md:h-28 bg-transparent rounded-2xl border-4 border-transparent shadow-none flex items-center justify-center text-5xl md:text-6xl font-normal text-indigo-100 opacity-70 select-none z-10 transition-all';

function resetSmallNumberBoxes() {
    if (smallBoxLeft) smallBoxLeft.className = SMALL_BOX_BASE_CLASS;
    if (smallBoxRight) smallBoxRight.className = SMALL_BOX_BASE_CLASS;
    [leftColumn, rightColumn].forEach((col) => {
        if (col && col.classList) col.classList.remove('box-correct', 'box-wrong');
    });
}

function applySmallNumberBoxesFeedback(isCorrect, highlightColumns = isLevel4CubesMode()) {
    const addClasses = currentLevel === 4
        ? (isCorrect ? ['text-emerald-300'] : ['text-rose-300'])
        : (isCorrect
            ? ['text-emerald-300', 'drop-shadow-[0_0_16px_rgba(16,185,129,0.65)]']
            : ['text-rose-300', 'drop-shadow-[0_0_16px_rgba(244,63,94,0.65)]']);
    [smallBoxLeft, smallBoxRight].forEach((box) => {
        if (!box) return;
        box.className = SMALL_BOX_BASE_CLASS;
        box.classList.remove('text-indigo-100');
        box.classList.add(...addClasses);
    });
    const colFeedbackClass = isCorrect ? 'box-correct' : 'box-wrong';
    [leftColumn, rightColumn].forEach((col) => {
        if (!col || !col.classList) return;
        col.classList.remove('box-correct', 'box-wrong');
        if (highlightColumns) {
            col.classList.add(colFeedbackClass);
        }
    });
}

// Setup a new round for the active level
function nextRound() {
    roundGeneration += 1;
    clearPendingRoundTimers();
    if (cloudTracker) cloudTracker.markRoundStart();

    leftContainer.innerHTML = '';
    rightContainer.innerHTML = '';
    leftContainer.onclick = null;
    rightContainer.onclick = null;
    leftContainer.className = 'relative flex-1 w-full game-board bg-slate-800 rounded-3xl overflow-hidden border-4 border-slate-600 flex items-center justify-center';
    rightContainer.className = 'relative flex-1 w-full game-board bg-slate-800 rounded-3xl overflow-hidden border-4 border-slate-600 flex items-center justify-center';
    countedLeft = 0;
    countedRight = 0;
    placedChips = { left: null, right: null };
    selectedChip = null;
    selectedLevel0Sign = null;
    isChipAnimating = false;
    placedLevel0Sign = null;
    document.querySelectorAll('.flying-chip-ghost').forEach(el => el.remove());

    const centerSlot = document.getElementById('level0-center-slot');
    if (centerSlot) {
        centerSlot.className = 'level0-center-drop-slot';
        centerSlot.onclick = null;
        centerSlot.innerHTML = `<span class="text-xs md:text-sm font-extrabold text-indigo-300/80 pointer-events-none select-none text-center px-2">Tap Here</span>`;
        if (currentLevel === 2) {
            centerSlot.style.display = 'flex';
        } else {
            centerSlot.style.display = 'none';
        }
    }

    resetSmallNumberBoxes();

    if (currentLevel === 1 || currentLevel === 2) {
        setupLevel0Round();
    } else if (currentLevel === 3) {
        setupLevel05Round();
    } else {
        setupLevel1Round();
    }
    updateLivesUI();
}

// Setup Level 1 (Big & Small) or Level 2 (Greater & Lesser): Geometric Shapes Comparison
function setupLevel0Round() {
    // 1. Pick geometric shape (circle, square, rectangle, bar, triangle, pentagon)
    const shapeIdx = Math.floor(Math.random() * SHAPES.length);
    const shape = SHAPES[shapeIdx];
    currentShapeName = shape.name;

    // 2. Pick 2 different colors
    const shuffledColors = [...SHAPE_COLORS].sort(() => Math.random() - 0.5);
    const leftColor = shuffledColors[0];
    const rightColor = shuffledColors[1];

    // 3. Determine sizes (Level 1 & 2: minimum 85% 2D surface area difference)
    const { bigSize, smallSize } = getShapeSizes(currentLevel, shape.type);

    // 4. Target from balanced pool
    const poolTarget = roundPool[currentAttempt] || (Math.random() < 0.5 ? 'left-small' : 'left-big');

    let leftSize, rightSize;
    if (poolTarget === 'left-small') {
        leftSize = smallSize;
        rightSize = bigSize;
        level0Targets = { left: 'small', right: 'big' };
        level0TargetSymbol = '<';
    } else {
        leftSize = bigSize;
        rightSize = smallSize;
        level0Targets = { left: 'big', right: 'small' };
        level0TargetSymbol = '>';
    }

    currentRoundVisual = {
        shapeIdx,
        leftHex: leftColor.hex,
        rightHex: rightColor.hex,
        leftSize,
        rightSize
    };

    placedChips = { left: null, right: null };
    selectedChip = null;
    selectedLevel0Sign = null;
    isChipAnimating = false;
    placedLevel0Sign = null;
    document.querySelectorAll('.flying-chip-ghost').forEach(el => el.remove());

    if (currentLevel === 2) {
        // --- GREATER & LESSER MODE ---
        // Render Shapes centered in boxes without top drop slots
        const leftWrapper = document.createElement('div');
        leftWrapper.className = 'shape-container';
        leftWrapper.innerHTML = shape.render(leftColor.hex, leftSize);
        leftContainer.appendChild(leftWrapper);

        const rightWrapper = document.createElement('div');
        rightWrapper.className = 'shape-container';
        rightWrapper.innerHTML = shape.render(rightColor.hex, rightSize);
        rightContainer.appendChild(rightWrapper);

        // Center slot reset
        const centerSlot = document.getElementById('level0-center-slot');
        if (centerSlot) {
            centerSlot.className = 'level0-center-drop-slot';
            centerSlot.innerHTML = `<span class="text-xs md:text-sm font-extrabold text-indigo-300/80 pointer-events-none select-none text-center px-2">Tap Here</span>`;
            centerSlot.onclick = () => handleLevel0CenterSlotTap();
        }

        // Render Greater and Lesser sign chips with images in chipsContainer in random order
        chipsContainer.innerHTML = '';
        const signChoices = Math.random() < 0.5 ? ['>', '<'] : ['<', '>'];

        signChoices.forEach(sign => {
            const btn = document.createElement('button');
            btn.className = 'chip-btn sign-chip-btn tap-chip';
            btn.dataset.sign = sign;
            const imgSrc = sign === '>' ? 'media/GreaterThanSign.jpg' : 'media/LesserThanSign.jpg';
            btn.innerHTML = `<img src="${imgSrc}" class="sign-chip-img" alt="${sign}" draggable="false">`;

            btn.onclick = () => handleLevel0SignTap(sign, btn);

            chipsContainer.appendChild(btn);
        });
    } else {
        // --- BIG & SMALL MODE (DEFAULT) ---
        // Render Shapes in Boxes (with top padding to center nicely below top drop slot)
        const leftWrapper = document.createElement('div');
        leftWrapper.className = 'shape-container pt-8 md:pt-10';
        leftWrapper.innerHTML = shape.render(leftColor.hex, leftSize);
        leftContainer.appendChild(leftWrapper);

        const rightWrapper = document.createElement('div');
        rightWrapper.className = 'shape-container pt-8 md:pt-10';
        rightWrapper.innerHTML = shape.render(rightColor.hex, rightSize);
        rightContainer.appendChild(rightWrapper);

        leftContainer.onclick = () => handleSlotClick('left');
        rightContainer.onclick = () => handleSlotClick('right');

        // Create Destination Slots inside Boxes at center top
        const leftSlot = document.createElement('div');
        leftSlot.id = 'drop-slot-left';
        leftSlot.className = 'level0-drop-slot';
        leftSlot.innerHTML = `<span class="text-xs md:text-sm font-extrabold text-indigo-300/80 pointer-events-none select-none">Tap here</span>`;
        leftSlot.onclick = (e) => {
            e.stopPropagation();
            handleSlotClick('left');
        };
        leftContainer.appendChild(leftSlot);

        const rightSlot = document.createElement('div');
        rightSlot.id = 'drop-slot-right';
        rightSlot.className = 'level0-drop-slot';
        rightSlot.innerHTML = `<span class="text-xs md:text-sm font-extrabold text-indigo-300/80 pointer-events-none select-none">Tap here</span>`;
        rightSlot.onclick = (e) => {
            e.stopPropagation();
            handleSlotClick('right');
        };
        rightContainer.appendChild(rightSlot);

        // Render "small" and "big" chips in chipsContainer with random order
        chipsContainer.innerHTML = '';
        const chipChoices = Math.random() < 0.5 ? ['small', 'big'] : ['big', 'small'];

        chipChoices.forEach(choice => {
            const btn = document.createElement('button');
            btn.className = 'chip-btn tap-chip min-h-[52px] px-8 py-2.5 md:px-11 md:py-3.5 rounded-full text-xl md:text-2xl font-black bg-slate-800/95 text-indigo-100 hover:text-white border-2 border-indigo-400/90 shadow-[0_6px_20px_rgba(0,0,0,0.4),0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_8px_25px_rgba(99,102,241,0.5)] active:scale-95 transition-all select-none backdrop-blur-sm flex items-center justify-center gap-2';
            btn.dataset.chip = choice;
            btn.innerHTML = `<span>${choice}</span>`;

            btn.onclick = () => handleChipTap(choice, btn);

            chipsContainer.appendChild(btn);
        });
    }
}

// Level 0 Tap-to-Move & Flight Animation Helpers
function setContainerHover(side, isHovering) {
    const container = side === 'left' ? leftContainer : rightContainer;
    const slot = document.getElementById(`drop-slot-${side}`);
    if (!container) return;
    if (isHovering) {
        container.classList.add('box-hover-active');
        if (slot) slot.classList.add('slot-hover');
    } else {
        container.classList.remove('box-hover-active');
        if (slot) slot.classList.remove('slot-hover');
    }
}

function clearSelectedChipHighlight() {
    document.querySelectorAll('.tap-chip, .chip-btn').forEach(btn => {
        btn.classList.remove('chip-selected');
    });
}

function updateLevel0DestinationHints() {
    const leftSlot = document.getElementById('drop-slot-left');
    const rightSlot = document.getElementById('drop-slot-right');
    const centerSlot = document.getElementById('level0-center-slot');

    if (currentLevel === 2) {
        if (centerSlot) {
            centerSlot.classList.toggle('slot-target-ready', Boolean(selectedLevel0Sign));
        }
        return;
    }

    const showTarget = Boolean(selectedChip);
    if (leftSlot) leftSlot.classList.toggle('slot-target-ready', showTarget && placedChips.left === null);
    if (rightSlot) rightSlot.classList.toggle('slot-target-ready', showTarget && placedChips.right === null);
    if (leftContainer) leftContainer.classList.toggle('box-target-ready', showTarget);
    if (rightContainer) rightContainer.classList.toggle('box-target-ready', showTarget);
}

function nudgeDockChips() {
    const buttons = chipsContainer.querySelectorAll('.tap-chip');
    buttons.forEach(btn => {
        if (btn.style.visibility === 'hidden') return;
        btn.classList.remove('chip-nudge');
        void btn.offsetWidth;
        btn.classList.add('chip-nudge');
        setTimeout(() => btn.classList.remove('chip-nudge'), 480);
    });
}

function animateChipFlight(sourceEl, targetEl, flyingEl, onComplete) {
    if (!sourceEl || !targetEl || typeof flyingEl.animate !== 'function') {
        isChipAnimating = false;
        onComplete();
        return;
    }

    const startRect = sourceEl.getBoundingClientRect();
    const endRect = targetEl.getBoundingClientRect();
    const startX = startRect.left + startRect.width / 2;
    const startY = startRect.top + startRect.height / 2;
    const endX = endRect.left + endRect.width / 2;
    const endY = endRect.top + endRect.height / 2;
    const dx = endX - startX;
    const dy = endY - startY;

    if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
        isChipAnimating = false;
        onComplete();
        return;
    }

    flyingEl.style.left = `${startX}px`;
    flyingEl.style.top = `${startY}px`;
    flyingEl.style.transform = 'translate3d(-50%, -50%, 0) scale(1)';
    document.body.appendChild(flyingEl);

    const flightGen = roundGeneration;
    let finished = false;
    let fallbackTimer = null;
    let anim = null;

    const cleanup = (cancelledByRoundChange = false) => {
        if (finished) return;
        finished = true;
        if (fallbackTimer !== null) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
        }
        if (activeChipFlightCancel === cancelFlight) {
            activeChipFlightCancel = null;
        }
        flyingEl.remove();
        isChipAnimating = false;
        if (!cancelledByRoundChange && flightGen === roundGeneration) {
            onComplete();
        }
    };

    const cancelFlight = () => {
        if (anim && typeof anim.cancel === 'function') {
            try { anim.cancel(); } catch (_) {}
        }
        cleanup(true);
    };
    activeChipFlightCancel = cancelFlight;

    fallbackTimer = setTimeout(() => cleanup(false), 500);

    try {
        anim = flyingEl.animate(
            [
                { transform: 'translate3d(-50%, -50%, 0) scale(1)' },
                { offset: 0.35, transform: `translate3d(calc(-50% + ${dx * 0.38}px), calc(-50% + ${dy * 0.38 - 16}px), 0) scale(1.16)` },
                { transform: `translate3d(calc(-50% + ${dx}px), calc(-50% + ${dy}px), 0) scale(1)` }
            ],
            {
                duration: 420,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'forwards'
            }
        );
        anim.onfinish = () => cleanup(false);
        anim.oncancel = () => cleanup(flightGen !== roundGeneration);
    } catch (_) {
        cleanup(false);
    }
}

function placeChipInBox(side, chipType) {
    if (isAnsweringBlocked) {
        updateDockChipsUI();
        return;
    }

    const otherSide = side === 'left' ? 'right' : 'left';
    if (placedChips[otherSide] === chipType) {
        placedChips[otherSide] = null;
        updateBoxSlotUI(otherSide);
    }

    placedChips[side] = chipType;
    selectedChip = null;
    clearSelectedChipHighlight();
    updateLevel0DestinationHints();

    updateBoxSlotUI('left');
    updateBoxSlotUI('right');
    updateDockChipsUI();

    if (placedChips.left !== null && placedChips.right !== null) {
        checkLevel0Answer();
    }
}

function removeChipFromBox(side) {
    if (isAnsweringBlocked || isChipAnimating) return;
    placedChips[side] = null;
    selectedChip = null;
    clearSelectedChipHighlight();
    updateLevel0DestinationHints();
    updateBoxSlotUI(side);
    updateDockChipsUI();
}

function updateBoxSlotUI(side) {
    const slot = document.getElementById(`drop-slot-${side}`);
    if (!slot) return;

    const val = placedChips[side];
    if (val === null) {
        slot.innerHTML = `<span class="text-xs md:text-sm font-extrabold text-indigo-300/80 pointer-events-none select-none">Tap here</span>`;
        slot.onclick = (e) => {
            e.stopPropagation();
            handleSlotClick(side);
        };
    } else {
        slot.innerHTML = '';
        slot.onclick = null;
        const chipDiv = document.createElement('div');
        chipDiv.className = 'placed-chip chip-btn px-6 py-1.5 md:px-8 md:py-2 rounded-full text-base md:text-lg font-black bg-indigo-600 text-white border-2 border-indigo-300 shadow-md flex items-center gap-2 select-none';
        chipDiv.title = 'Tap to remove';
        chipDiv.innerHTML = `
            <span>${val}</span>
            <span class="chip-remove-x text-xs opacity-75 hover:opacity-100 bg-indigo-800/80 rounded-full w-4 h-4 flex items-center justify-center">✕</span>
        `;
        chipDiv.onclick = (e) => {
            e.stopPropagation();
            if (e.target.closest('.chip-remove-x') || !selectedChip) {
                removeChipFromBox(side);
            } else {
                handleSlotClick(side);
            }
        };
        slot.appendChild(chipDiv);
    }
}

function updateDockChipsUI() {
    const chipBtns = chipsContainer.querySelectorAll('.tap-chip');
    chipBtns.forEach(btn => {
        const type = btn.dataset.chip;
        if (placedChips.left === type || placedChips.right === type) {
            btn.style.visibility = 'hidden';
        } else {
            btn.style.visibility = 'visible';
            btn.style.opacity = '1';
        }
    });
}

function handleChipTap(chipType, chipBtn) {
    if (isAnsweringBlocked || isChipAnimating) return;

    if (selectedChip && selectedChip.type === chipType) {
        selectedChip = null;
        clearSelectedChipHighlight();
        updateLevel0DestinationHints();
        return;
    }

    selectedChip = { type: chipType, el: chipBtn };
    clearSelectedChipHighlight();
    chipBtn.classList.add('chip-selected');
    updateLevel0DestinationHints();
}

function handleSlotClick(side) {
    if (isAnsweringBlocked || isChipAnimating) return;
    if (!selectedChip) {
        nudgeDockChips();
        return;
    }

    const targetSlot = document.getElementById(`drop-slot-${side}`);
    if (!targetSlot) return;

    const { type, el } = selectedChip;
    selectedChip = null;
    isChipAnimating = true;
    clearSelectedChipHighlight();
    updateLevel0DestinationHints();
    setContainerHover(side, true);

    if (el) el.style.visibility = 'hidden';

    const flyingEl = document.createElement('div');
    flyingEl.className = 'chip-btn flying-chip-ghost min-h-[52px] px-8 py-2.5 md:px-11 md:py-3.5 rounded-full text-xl md:text-2xl font-black bg-indigo-600 text-white border-2 border-indigo-300 flex items-center justify-center';
    flyingEl.textContent = type;

    animateChipFlight(el, targetSlot, flyingEl, () => {
        setContainerHover(side, false);
        placeChipInBox(side, type);
    });
}

function checkLevel0Answer() {
    if (isAnsweringBlocked) return;
    isAnsweringBlocked = true;

    const isLeftCorrect = (placedChips.left === level0Targets.left);
    const isRightCorrect = (placedChips.right === level0Targets.right);
    const isCorrect = isLeftCorrect && isRightCorrect;

    const leftSlot = document.getElementById('drop-slot-left');
    const rightSlot = document.getElementById('drop-slot-right');
    const leftPlacedChip = leftSlot ? leftSlot.querySelector('.placed-chip') : null;
    const rightPlacedChip = rightSlot ? rightSlot.querySelector('.placed-chip') : null;

    if (isCorrect) {
        if (leftPlacedChip) leftPlacedChip.classList.add('chip-correct');
        if (rightPlacedChip) rightPlacedChip.classList.add('chip-correct');
        leftContainer.classList.add('box-correct');
        rightContainer.classList.add('box-correct');
        score++;
    } else {
        if (!isLeftCorrect && leftPlacedChip) leftPlacedChip.classList.add('chip-wrong');
        if (!isRightCorrect && rightPlacedChip) rightPlacedChip.classList.add('chip-wrong');
        if (isLeftCorrect && leftPlacedChip) leftPlacedChip.classList.add('chip-correct');
        if (isRightCorrect && rightPlacedChip) rightPlacedChip.classList.add('chip-correct');

        if (!isLeftCorrect) leftContainer.classList.add('box-wrong');
        if (!isRightCorrect) rightContainer.classList.add('box-wrong');
        wrongAnswers++;
    }

    attemptHistory.push(isCorrect);
    roundLogs.push({
        round: currentAttempt + 1,
        level: 1,
        isCorrect,
        prompt: `Big & Small (${currentShapeName})`,
        childAnswer: `Left: ${placedChips.left || '—'}, Right: ${placedChips.right || '—'}`,
        correctAnswer: `Left: ${level0Targets.left}, Right: ${level0Targets.right}`,
        visual: currentRoundVisual ? { ...currentRoundVisual } : null,
        placedLeft: placedChips.left,
        placedRight: placedChips.right,
        targetLeft: level0Targets.left,
        targetRight: level0Targets.right
    });
    showEmojiFeedback(isCorrect);
    updateScoreboardUI();
    updateLivesUI(!isCorrect);
    currentAttempt++;

    scheduleNextPrompt(450);
}

// Level 0 Greater-Lesser Mode Helpers (Tap Start Symbol -> Tap Center Destination)
function handleLevel0SignTap(sign, chipBtn) {
    if (isAnsweringBlocked || isChipAnimating) return;

    if (selectedLevel0Sign && selectedLevel0Sign.sign === sign) {
        selectedLevel0Sign = null;
        clearSelectedChipHighlight();
        updateLevel0DestinationHints();
        return;
    }

    selectedLevel0Sign = { sign, el: chipBtn };
    clearSelectedChipHighlight();
    chipBtn.classList.add('chip-selected');
    updateLevel0DestinationHints();
}

function handleLevel0CenterSlotTap() {
    if (isAnsweringBlocked || isChipAnimating) return;
    if (!selectedLevel0Sign) {
        nudgeDockChips();
        return;
    }

    const centerSlot = document.getElementById('level0-center-slot');
    if (!centerSlot) return;

    const { sign, el } = selectedLevel0Sign;
    selectedLevel0Sign = null;
    isChipAnimating = true;
    clearSelectedChipHighlight();
    updateLevel0DestinationHints();
    centerSlot.classList.add('slot-hover');

    if (el) el.style.opacity = '0.25';

    const imgSrc = sign === '>' ? 'media/GreaterThanSign.jpg' : 'media/LesserThanSign.jpg';
    const flyingEl = document.createElement('div');
    flyingEl.className = 'sign-chip-btn flying-chip-ghost';
    flyingEl.innerHTML = `<img src="${imgSrc}" class="sign-chip-img" alt="${sign}">`;

    animateChipFlight(el, centerSlot, flyingEl, () => {
        centerSlot.classList.remove('slot-hover');
        if (el) el.style.opacity = '';
        placeLevel0Sign(sign);
    });
}

function placeLevel0Sign(sign) {
    if (isAnsweringBlocked) return;
    placedLevel0Sign = sign;

    const centerSlot = document.getElementById('level0-center-slot');
    if (!centerSlot) return;

    const imgSrc = sign === '>' ? 'media/GreaterThanSign.jpg' : 'media/LesserThanSign.jpg';
    centerSlot.innerHTML = `<img src="${imgSrc}" class="sign-chip-img" alt="${sign}">`;

    const signBtns = chipsContainer.querySelectorAll('.sign-chip-btn');
    signBtns.forEach(btn => {
        if (btn.dataset.sign === sign) {
            btn.classList.add('chip-selected');
        } else {
            btn.classList.remove('chip-selected');
        }
    });

    checkLevel0SignAnswer();
}

function checkLevel0SignAnswer() {
    if (isAnsweringBlocked) return;
    isAnsweringBlocked = true;

    const centerSlot = document.getElementById('level0-center-slot');
    const isCorrect = (placedLevel0Sign === level0TargetSymbol);

    if (isCorrect) {
        if (centerSlot) centerSlot.classList.add('slot-correct');
        leftContainer.classList.add('box-correct');
        rightContainer.classList.add('box-correct');
        score++;
    } else {
        if (centerSlot) centerSlot.classList.add('slot-wrong');
        leftContainer.classList.add('box-wrong');
        rightContainer.classList.add('box-wrong');
        wrongAnswers++;
    }

    attemptHistory.push(isCorrect);
    roundLogs.push({
        round: currentAttempt + 1,
        level: 2,
        isCorrect,
        prompt: `Left (${level0Targets.left} ${currentShapeName}) ___ Right (${level0Targets.right} ${currentShapeName})`,
        childAnswer: placedLevel0Sign || '—',
        correctAnswer: level0TargetSymbol,
        visual: currentRoundVisual ? { ...currentRoundVisual } : null,
        placedSign: placedLevel0Sign,
        targetSymbol: level0TargetSymbol
    });
    showEmojiFeedback(isCorrect);
    updateScoreboardUI();
    updateLivesUI(!isCorrect);
    currentAttempt++;

    scheduleNextPrompt(450);
}

// Level 0.5 Target state
let level05Target = '';

// Setup Level 0.5: Child is presented with "greater than", "lesser than", or "equal to" text
function setupLevel05Round() {
    isAnsweringBlocked = false;
    isWaitingForNext = false;

    // Pick target from balanced 10-item pool
    level05Target = roundPool[currentAttempt] || (['greater than', 'lesser than', 'equal to'][Math.floor(Math.random() * 3)]);

    const promptText = document.getElementById('level05-prompt-text');
    if (promptText) {
        promptText.textContent = level05Target;
        // Keep consistent amber styling across "greater than", "lesser than", and "equal to" so the child reads the text rather than guessing by color
        promptText.className = 'text-2xl md:text-4xl lg:text-5xl font-black px-7 py-3 rounded-2xl bg-slate-800/95 border-2 border-amber-400/60 text-amber-300 drop-shadow-[0_4px_16px_rgba(245,158,11,0.4)] shadow-lg transition-all flex items-center justify-center text-center';
    }

    const canvasCard = document.getElementById('canvas-card');
    if (canvasCard) {
        canvasCard.classList.remove('canvas-success', 'canvas-shake');
    }

    if (window.HandwritingCanvas) {
        window.HandwritingCanvas.clear();
        window.HandwritingCanvas.enable();
        window.HandwritingCanvas.resize();
    }
}

// Handle handwriting recognition symbol in Level 0.5
function handleLevel05Guess(symbol) {
    if (isAnsweringBlocked) return;
    isAnsweringBlocked = true;

    if (window.HandwritingCanvas) {
        window.HandwritingCanvas.disable();
    }

    let isCorrect = false;
    if (level05Target === 'greater than' && symbol === '>') {
        isCorrect = true;
    } else if (level05Target === 'lesser than' && symbol === '<') {
        isCorrect = true;
    } else if (level05Target === 'equal to' && symbol === '=') {
        isCorrect = true;
    }

    const canvasCard = document.getElementById('canvas-card');
    const promptText = document.getElementById('level05-prompt-text');

    if (isCorrect) {
        score++;
        if (canvasCard) {
            canvasCard.classList.add('canvas-success');
        }
        if (promptText) {
            promptText.classList.remove('border-amber-400/60', 'border-sky-400/60');
            promptText.classList.add('border-emerald-400', 'text-emerald-300', 'shadow-[0_0_20px_rgba(16,185,129,0.5)]');
        }
    } else {
        wrongAnswers++;
        if (canvasCard) {
            canvasCard.classList.add('canvas-shake');
        }
        if (promptText) {
            promptText.classList.remove('border-amber-400/60', 'border-sky-400/60', 'border-emerald-400/60');
            promptText.classList.add('border-rose-400', 'text-rose-300', 'shadow-[0_0_20px_rgba(244,63,94,0.5)]');
        }
    }

    const capturedStrokes = window.HandwritingCanvas && typeof window.HandwritingCanvas.getStrokes === 'function'
        ? window.HandwritingCanvas.getStrokes()
        : [];
    attemptHistory.push(isCorrect);
    roundLogs.push({
        round: currentAttempt + 1,
        level: 3,
        isCorrect,
        prompt: `"${level05Target}"`,
        childAnswer: symbol || '—',
        correctAnswer: level05Target === 'greater than' ? '>' : (level05Target === 'lesser than' ? '<' : '='),
        targetText: level05Target,
        strokes: capturedStrokes
    });
    showEmojiFeedback(isCorrect);
    updateScoreboardUI();
    updateLivesUI(!isCorrect);
    currentAttempt++;

    scheduleNextPrompt(450);
}

function applyLevel4FeedbackUI(isCorrect, cubesMode = isLevel4CubesMode()) {
    applySmallNumberBoxesFeedback(isCorrect, cubesMode);
    if (cubesMode) {
        leftContainer.querySelectorAll('.place-icon').forEach(b => b.classList.add('block-counted'));
        rightContainer.querySelectorAll('.place-icon').forEach(b => b.classList.add('block-counted'));
    } else {
        const borderClass = isCorrect ? 'border-emerald-400' : 'border-rose-400';
        const shadowClass = isCorrect
            ? 'shadow-[0_0_20px_rgba(16,185,129,0.4)]'
            : 'shadow-[0_0_20px_rgba(244,63,94,0.4)]';
        [leftContainer, rightContainer].forEach((container) => {
            if (!container) return;
            container.classList.remove('border-slate-600');
            container.classList.add(borderClass, shadowClass);
        });
    }
}

// Setup Level 4: Quantities / Numbers (1 Digit: Vertical one.png Stack | 2 or 3 Digits: Number Only)
function setupLevel1Round() {
    const targetOperator = roundPool[currentAttempt] || (Math.random() < 0.5 ? '<' : '>');
    const generated = generateLevel2Numbers(targetOperator);
    leftCount = generated.left;
    rightCount = generated.right;

    const cubesMode = isLevel4CubesMode();
    if (playArea && playArea.classList) {
        playArea.classList.toggle('level4-cubes-mode', cubesMode);
        playArea.classList.toggle('level4-blocks-off', cubesMode && !showCountingBlocks);
    }

    if (cubesMode) {
        // 1 Digit Mode: Unit cubes stacked vertically (one.png) + small boxes (cubes visibility controlled by CSS)
        renderVerticalUnitStack(leftContainer, leftCount, 'left');
        renderVerticalUnitStack(rightContainer, rightCount, 'right');
        if (centerCol) centerCol.classList.remove('center-col-level0');
        if (smallBoxLeft) {
            smallBoxLeft.style.display = 'flex';
            smallBoxLeft.textContent = leftCount;
        }
        if (smallBoxRight) {
            smallBoxRight.style.display = 'flex';
            smallBoxRight.textContent = rightCount;
        }
    } else {
        // 2 or 3 Digit Mode: Show only the number card and the writing box (no cubes or extra boxes)
        renderNumberCard(leftContainer, leftCount);
        renderNumberCard(rightContainer, rightCount);
        if (centerCol) centerCol.classList.add('center-col-level0');
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';
    }

    countedLeft = 0;
    countedRight = 0;

    // Clear and enable handwriting recognition canvas for player to draw > or <
    if (window.HandwritingCanvas) {
        window.HandwritingCanvas.clear();
        window.HandwritingCanvas.enable();
        window.HandwritingCanvas.resize();
    }

    updateLevel4ZebraStripes();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(updateLevel4ZebraStripes);
    }
}

// Setup Level 2: Geometric Shapes & Sizes (with "bigger" and "smaller" chips)
function setupLevel2Round() {
    // 1. Pick geometric shape (circle, square, rectangle, equilateral triangle, pentagon)
    const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];

    // 2. Pick 2 different colors
    const shuffledColors = [...SHAPE_COLORS].sort(() => Math.random() - 0.5);
    const leftColor = shuffledColors[0];
    const rightColor = shuffledColors[1];

    // 3. Determine sizes with at least 50% difference
    const { bigSize, smallSize } = getShapeSizes(2, shape.type);

    // 4. Target from balanced pool: 'bigger' or 'smaller'
    const target = roundPool[currentAttempt] || (Math.random() < 0.5 ? 'bigger' : 'smaller');

    let leftSize, rightSize;
    if (target === 'bigger') {
        leftSize = bigSize;
        rightSize = smallSize;
    } else {
        leftSize = smallSize;
        rightSize = bigSize;
    }

    // 5. Render Shapes in Boxes
    const leftWrapper = document.createElement('div');
    leftWrapper.className = 'shape-container';
    leftWrapper.innerHTML = shape.render(leftColor.hex, leftSize);
    leftContainer.appendChild(leftWrapper);

    const rightWrapper = document.createElement('div');
    rightWrapper.className = 'shape-container';
    rightWrapper.innerHTML = shape.render(rightColor.hex, rightSize);
    rightContainer.appendChild(rightWrapper);

    // 6. Sentence: "The [color1] [shape] is ______ than the [color2] [shape]."
    questionSentence.innerHTML = `The <span style="color: ${leftColor.textHex}; font-weight: 800;">${leftColor.name}</span> ${shape.name} is <span id="sentence-blank" class="px-2.5 py-0.5 rounded-lg bg-slate-700/70 border border-slate-500 font-extrabold text-indigo-200">______</span> than the <span style="color: ${rightColor.textHex}; font-weight: 800;">${rightColor.name}</span> ${shape.name}.`;

    // 7. Render "bigger" and "smaller" chips just above the boxes
    chipsContainer.innerHTML = '';
    const chipChoices = Math.random() < 0.5 ? ['bigger', 'smaller'] : ['smaller', 'bigger'];

    chipChoices.forEach(choice => {
        const btn = document.createElement('button');
        btn.className = 'chip-btn min-h-[52px] px-8 py-2.5 md:px-11 md:py-3.5 rounded-full text-xl md:text-2xl font-black bg-slate-800/95 text-indigo-100 hover:text-white border-2 border-indigo-400/90 shadow-[0_6px_20px_rgba(0,0,0,0.4),0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_8px_25px_rgba(99,102,241,0.5)] active:scale-95 transition-all cursor-pointer select-none backdrop-blur-sm flex items-center justify-center';
        btn.textContent = choice;
        btn.onclick = () => handleLevel2Guess(choice, target, btn);
        chipsContainer.appendChild(btn);
    });
}

// Draw emojis arranged diagonally from right-upper to left-lower corner, populated outward from the center
function drawDots(container, count, emojiChar, side) {
    const step = 7.8; // Uniform step percentage along X and Y axes

    for (let i = 0; i < count; i++) {
        const dot = document.createElement('div');
        dot.classList.add('dot');
        dot.textContent = emojiChar;

        // Offset from center in units of steps (negative = top-right, positive = bottom-left)
        const offset = i - (count - 1) / 2;
        const leftPos = 50 - (offset * step);
        const topPos = 50 + (offset * step);

        dot.style.top = `${topPos}%`;
        dot.style.left = `${leftPos}%`;

        // Interactive touch/click counting
        dot.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            handleDotCount(dot, side);
        });

        container.appendChild(dot);
    }
}

// Trigger a bump animation on the small count box (skipped in Level 4 for old iPads)
function triggerBoxBump(box) {
    if (!box || currentLevel === 4) return;
    box.classList.remove('count-bump');
    void box.offsetWidth; // Force DOM reflow to re-trigger CSS keyframe
    box.classList.add('count-bump');
}

// Silent counting (sounds disabled per user preference)
function playCountSound(count) {
    // No-op
}

function playUncountSound() {
    // No-op
}

// Handle tapping/clicking an emoji to provide tactile bump feedback
function handleDotCount(dot, side) {
    if (isAnsweringBlocked) return;

    const isCounted = dot.classList.contains('dot-counted');

    if (!isCounted) {
        dot.classList.add('dot-counted');
        if (side === 'left') {
            countedLeft++;
            if (smallBoxLeft) {
                triggerBoxBump(smallBoxLeft);
            }
        } else {
            countedRight++;
            if (smallBoxRight) {
                triggerBoxBump(smallBoxRight);
            }
        }
    } else {
        // Untap to uncount if tapped again
        dot.classList.remove('dot-counted');
        if (side === 'left') {
            countedLeft = Math.max(0, countedLeft - 1);
            if (smallBoxLeft) {
                triggerBoxBump(smallBoxLeft);
            }
        } else {
            countedRight = Math.max(0, countedRight - 1);
            if (smallBoxRight) {
                triggerBoxBump(smallBoxRight);
            }
        }
    }
}

// Handle Level 1 Symbol Input (<, >, or =)
function handleLevel1Guess(operator) {
    if (operator === 'bigger' || operator === 'smaller') {
        return handleLevel2Guess(operator);
    }
    if (isAnsweringBlocked) return;
    isAnsweringBlocked = true;

    // Disable handwriting canvas while showing feedback
    if (window.HandwritingCanvas) {
        window.HandwritingCanvas.disable();
    }

    // Reveal true totals and highlight all emojis / place-value blocks upon answering
    if (smallBoxLeft) smallBoxLeft.textContent = leftCount;
    if (smallBoxRight) smallBoxRight.textContent = rightCount;
    leftContainer.querySelectorAll('.dot').forEach(d => d.classList.add('dot-counted'));
    rightContainer.querySelectorAll('.dot').forEach(d => d.classList.add('dot-counted'));
    leftContainer.querySelectorAll('.place-icon').forEach(b => b.classList.add('block-counted'));
    rightContainer.querySelectorAll('.place-icon').forEach(b => b.classList.add('block-counted'));

    if (operator === lastButtonPressed) {
        consecutiveButtonCount++;
    } else {
        lastButtonPressed = operator;
        consecutiveButtonCount = 1;
        consecutivePointsFromCurrentButton = 0;
    }

    let isCorrect = false;
    if (operator === '<' && leftCount < rightCount) {
        isCorrect = true;
    } else if (operator === '>' && leftCount > rightCount) {
        isCorrect = true;
    } else if (operator === '=' && leftCount === rightCount) {
        isCorrect = true;
    }

    if (isCorrect) {
        if (consecutivePointsFromCurrentButton >= 5) {
            isCorrect = false;
        } else {
            consecutivePointsFromCurrentButton++;
        }
    }

    const sentenceBlank = document.getElementById('sentence-blank');
    if (sentenceBlank) {
        const opText = operator === '<' ? 'lesser than' : (operator === '>' ? 'greater than' : 'equal to');
        sentenceBlank.innerText = opText;
        sentenceBlank.className = isCorrect ? 'px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400 font-extrabold text-emerald-300' : 'px-2.5 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400 font-extrabold text-rose-300';
    }

    showEmojiFeedback(isCorrect);

    if (isCorrect) {
        score++;
        applyLevel4FeedbackUI(true);
    } else {
        wrongAnswers++;
        applyLevel4FeedbackUI(false);
    }
    const capturedStrokes = window.HandwritingCanvas && typeof window.HandwritingCanvas.getStrokes === 'function'
        ? window.HandwritingCanvas.getStrokes()
        : [];
    attemptHistory.push(isCorrect);
    roundLogs.push({
        round: currentAttempt + 1,
        level: 4,
        isCorrect,
        prompt: `${leftCount} ___ ${rightCount}`,
        childAnswer: operator || '—',
        correctAnswer: leftCount < rightCount ? '<' : (leftCount > rightCount ? '>' : '='),
        leftCount,
        rightCount,
        digits: level2Settings.digits,
        showBlocks: showCountingBlocks,
        strokes: capturedStrokes
    });

    updateScoreboardUI();
    updateLivesUI(!isCorrect);
    currentAttempt++;

    // Pause and wait for child to reflect instead of auto-advancing
    scheduleNextPrompt(450);
}

// Handle Level 2 Chip Tap ("bigger" or "smaller")
function handleLevel2Guess(choice, targetChoice, chipBtn) {
    if (choice === '<' || choice === '>' || choice === '=') {
        return handleLevel1Guess(choice);
    }
    if (isAnsweringBlocked) return;
    isAnsweringBlocked = true;

    // Anti-spam guard: track consecutive same button presses
    if (choice === lastButtonPressed) {
        consecutiveButtonCount++;
    } else {
        lastButtonPressed = choice;
        consecutiveButtonCount = 1;
        consecutivePointsFromCurrentButton = 0;
    }

    let isCorrect = (choice === targetChoice);

    if (isCorrect) {
        if (consecutivePointsFromCurrentButton >= 5) {
            isCorrect = false;
        } else {
            consecutivePointsFromCurrentButton++;
        }
    }

    const sentenceBlank = document.getElementById('sentence-blank');

    if (isCorrect) {
        if (chipBtn) chipBtn.classList.add('chip-correct');
        if (sentenceBlank) {
            sentenceBlank.innerHTML = `<span class="text-emerald-400 font-extrabold">${choice}</span>`;
            sentenceBlank.className = 'px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400 font-extrabold text-emerald-300';
        }
        score++;
    } else {
        if (chipBtn) chipBtn.classList.add('chip-wrong');
        if (sentenceBlank) {
            sentenceBlank.innerHTML = `<span class="text-rose-400 font-extrabold">${choice}</span>`;
            sentenceBlank.className = 'px-2.5 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400 font-extrabold text-rose-300';
        }
        wrongAnswers++;
    }

    attemptHistory.push(isCorrect);
    showEmojiFeedback(isCorrect);
    updateScoreboardUI();
    updateLivesUI(!isCorrect);
    currentAttempt++;

    // Pause and wait for child to reflect instead of auto-advancing
    scheduleNextPrompt(450);
}

// Show Next prompt button and activate scoreboard tap for reflection
function showNextPrompt() {
    isWaitingForNext = true;
    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        nextBtn.classList.remove('hidden');
        nextBtn.style.display = 'inline-flex';
        nextBtn.style.animation = 'none';
        if (currentLevel !== 4) {
            void nextBtn.offsetWidth;
            nextBtn.style.animation = 'overlayPopIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
        }
        if (currentAttempt >= totalRounds) {
            nextBtn.innerHTML = 'See Results 🎉';
        } else {
            nextBtn.innerHTML = 'Next ➡️';
        }
    }
    if (scoreboard) {
        scoreboard.classList.add('scoreboard-active-tap');
    }
}

// Advance to next round when Next button or score bar is tapped
function goToNextRound() {
    if (!isWaitingForNext) return;
    isWaitingForNext = false;
    clearPendingRoundTimers();

    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        nextBtn.classList.add('hidden');
        nextBtn.style.display = 'none';
        nextBtn.style.animation = 'none';
    }
    if (scoreboard) {
        scoreboard.classList.remove('scoreboard-active-tap');
    }

    if (currentAttempt >= totalRounds) {
        endGame(false);
    } else {
        isAnsweringBlocked = false;
        nextRound();
    }
}

// Emoji Feedback (shown across all levels; static centered in Level 4 lite mode for old iPads)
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

// Update the bottom scoreboard display (shared across all levels)
function updateScoreboardUI() {
    scoreboard.innerHTML = '';
    const hasModal = Boolean(document.getElementById('game-over-modal'));

    if (totalRounds <= 15) {
        for (let i = 0; i < totalRounds; i++) {
            const marker = document.createElement('span');
            if (i < attemptHistory.length) {
                marker.innerText = attemptHistory[i] ? '✅' : '❌';
                if (isReviewMode || isGameOver || hasModal) {
                    marker.style.cursor = 'pointer';
                    marker.title = `Tap to inspect Round ${i + 1}`;
                    marker.className = 'inline-flex items-center justify-center rounded-full px-0.5 transition-all';
                    if (isReviewMode && i === reviewIndex) {
                        marker.style.transform = 'scale(1.28)';
                        marker.style.boxShadow = '0 0 0 2px #818cf8';
                        marker.style.background = 'rgba(99, 102, 241, 0.35)';
                    }
                    marker.onclick = (e) => {
                        e.stopPropagation();
                        if (isReviewMode) {
                            renderReviewRound(i);
                        } else {
                            enterReviewMode(i);
                        }
                    };
                }
            } else {
                marker.innerText = '⚪';
                marker.style.opacity = '0.3';
            }
            scoreboard.appendChild(marker);
        }
    } else {
        const correctCount = attemptHistory.filter(Boolean).length;
        const wrongCount = attemptHistory.length - correctCount;
        scoreboard.innerHTML = `
            <span class="text-sm font-black text-indigo-200">Round: ${attemptHistory.length} / ${totalRounds}</span>
            <span class="text-slate-500">•</span>
            <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
            <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
        `;
    }
}

function enterReviewMode(startIdx = 0) {
    if (!roundLogs.length) return;
    isReviewMode = true;
    reviewIndex = Math.max(0, Math.min(startIdx, roundLogs.length - 1));

    const modal = document.getElementById('game-over-modal');
    if (modal) modal.remove();

    renderReviewRound(reviewIndex);
}

function exitReviewMode() {
    isReviewMode = false;
    const bar = document.getElementById('review-bar');
    if (bar) bar.remove();
    endGame(lastGameOverThreeStrikes);
}

function renderReviewRound(idx) {
    const entry = roundLogs[idx];
    if (!entry) return;
    reviewIndex = idx;

    leftContainer.innerHTML = '';
    rightContainer.innerHTML = '';
    leftContainer.onclick = null;
    rightContainer.onclick = null;
    leftContainer.className = 'relative flex-1 w-full game-board bg-slate-800 rounded-3xl overflow-hidden border-4 border-slate-600 flex items-center justify-center';
    rightContainer.className = 'relative flex-1 w-full game-board bg-slate-800 rounded-3xl overflow-hidden border-4 border-slate-600 flex items-center justify-center';
    if (chipsContainer) chipsContainer.style.display = 'none';
    questionSentence.style.display = 'none';

    const centerSlot = document.getElementById('level0-center-slot');
    const btnClearCanvas = document.getElementById('btn-clear-canvas');
    const btnSubmitCanvas = document.getElementById('btn-submit-canvas');
    const canvasActionBar = document.getElementById('canvas-action-bar');
    const canvasCard = document.getElementById('canvas-card');

    const isReviewCubesMode = entry.level === 4 && entry.digits === 1;
    const isReviewBlocksOff = isReviewCubesMode && entry.showBlocks === false;
    if (playArea && playArea.classList) {
        playArea.classList.toggle('level4-layout', entry.level === 4);
        playArea.classList.toggle('level4-cubes-mode', isReviewCubesMode);
        playArea.classList.toggle('level4-blocks-off', isReviewBlocksOff);
    }
    applyCountingBlocksUI();
    resetSmallNumberBoxes();

    if (entry.level === 1 && entry.visual) {
        if (leftColumn) leftColumn.style.display = 'flex';
        if (rightColumn) rightColumn.style.display = 'flex';
        if (level05PromptContainer) level05PromptContainer.style.display = 'none';
        if (centerCol) centerCol.style.display = 'none';
        if (centerSlot) centerSlot.style.display = 'none';
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';

        const shape = SHAPES[entry.visual.shapeIdx] || SHAPES[0];
        const leftW = document.createElement('div');
        leftW.className = 'shape-container pt-8 md:pt-10';
        leftW.innerHTML = shape.render(entry.visual.leftHex, entry.visual.leftSize);
        leftContainer.appendChild(leftW);

        const rightW = document.createElement('div');
        rightW.className = 'shape-container pt-8 md:pt-10';
        rightW.innerHTML = shape.render(entry.visual.rightHex, entry.visual.rightSize);
        rightContainer.appendChild(rightW);

        const leftOk = entry.placedLeft === entry.targetLeft;
        const rightOk = entry.placedRight === entry.targetRight;
        leftContainer.classList.add(leftOk ? 'box-correct' : 'box-wrong');
        rightContainer.classList.add(rightOk ? 'box-correct' : 'box-wrong');

        const mkSlot = (val, ok) => {
            const s = document.createElement('div');
            s.className = 'level0-drop-slot';
            s.innerHTML = `<div class="placed-chip px-6 py-1.5 rounded-full text-base font-black border-2 ${ok ? 'chip-correct' : 'chip-wrong'}">${val || '—'}</div>`;
            return s;
        };
        leftContainer.appendChild(mkSlot(entry.placedLeft, leftOk));
        rightContainer.appendChild(mkSlot(entry.placedRight, rightOk));
    } else if (entry.level === 2 && entry.visual) {
        if (leftColumn) leftColumn.style.display = 'flex';
        if (rightColumn) rightColumn.style.display = 'flex';
        if (level05PromptContainer) level05PromptContainer.style.display = 'none';
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';
        if (centerCol) {
            centerCol.style.display = 'flex';
            centerCol.classList.add('center-col-level0');
            centerCol.classList.remove('center-col-level05');
        }
        if (canvasActionBar) {
            canvasActionBar.style.display = 'none';
            canvasActionBar.style.visibility = '';
            canvasActionBar.style.pointerEvents = '';
        }
        if (btnClearCanvas) btnClearCanvas.style.display = 'none';
        if (btnSubmitCanvas) btnSubmitCanvas.style.display = 'none';
        if (canvasCard) canvasCard.style.display = 'none';

        const shape = SHAPES[entry.visual.shapeIdx] || SHAPES[0];
        const leftW = document.createElement('div');
        leftW.className = 'shape-container';
        leftW.innerHTML = shape.render(entry.visual.leftHex, entry.visual.leftSize);
        leftContainer.appendChild(leftW);

        const rightW = document.createElement('div');
        rightW.className = 'shape-container';
        rightW.innerHTML = shape.render(entry.visual.rightHex, entry.visual.rightSize);
        rightContainer.appendChild(rightW);

        leftContainer.classList.add(entry.isCorrect ? 'box-correct' : 'box-wrong');
        rightContainer.classList.add(entry.isCorrect ? 'box-correct' : 'box-wrong');

        if (centerSlot) {
            centerSlot.style.display = 'flex';
            centerSlot.className = `level0-center-drop-slot ${entry.isCorrect ? 'slot-correct' : 'slot-wrong'}`;
            const imgSrc = entry.placedSign === '>' ? 'media/GreaterThanSign.jpg' : 'media/LesserThanSign.jpg';
            centerSlot.innerHTML = entry.placedSign
                ? `<img src="${imgSrc}" class="sign-chip-img" alt="${entry.placedSign}">`
                : '<span class="text-sm font-black">—</span>';
        }
    } else if (entry.level === 3) {
        if (leftColumn) leftColumn.style.display = 'none';
        if (rightColumn) rightColumn.style.display = 'none';
        if (smallBoxLeft) smallBoxLeft.style.display = 'none';
        if (smallBoxRight) smallBoxRight.style.display = 'none';
        if (centerCol) {
            centerCol.style.display = 'flex';
            centerCol.classList.remove('center-col-level0');
            centerCol.classList.add('center-col-level05');
        }
        if (level05PromptContainer) level05PromptContainer.style.display = 'flex';
        const promptText = document.getElementById('level05-prompt-text');
        if (promptText) {
            promptText.textContent = entry.targetText;
            promptText.className = `text-2xl md:text-4xl lg:text-5xl font-black px-7 py-3 rounded-2xl bg-slate-800/95 border-2 shadow-lg flex items-center justify-center text-center ${
                entry.isCorrect ? 'border-emerald-400 text-emerald-300' : 'border-rose-400 text-rose-300'
            }`;
        }
        if (canvasActionBar) {
            canvasActionBar.style.display = 'none';
            canvasActionBar.style.visibility = '';
            canvasActionBar.style.pointerEvents = '';
        }
        if (canvasCard) {
            canvasCard.style.display = 'flex';
            canvasCard.classList.remove('canvas-success', 'canvas-shake');
            canvasCard.classList.add(entry.isCorrect ? 'canvas-success' : 'canvas-shake');
        }
        if (centerSlot) centerSlot.style.display = 'none';
        if (window.HandwritingCanvas) {
            window.HandwritingCanvas.disable();
            window.HandwritingCanvas.resize();
            if (typeof window.HandwritingCanvas.setStrokes === 'function') {
                window.HandwritingCanvas.setStrokes(entry.strokes || []);
            }
        }
    } else {
        // Level 4
        if (leftColumn) leftColumn.style.display = 'flex';
        if (rightColumn) rightColumn.style.display = 'flex';
        if (level05PromptContainer) level05PromptContainer.style.display = 'none';
        if (centerCol) {
            centerCol.style.display = 'flex';
            centerCol.classList.remove('center-col-level05');
            if (isReviewCubesMode) centerCol.classList.remove('center-col-level0');
            else centerCol.classList.add('center-col-level0');
        }
        if (canvasActionBar) {
            if (isReviewCubesMode) {
                canvasActionBar.style.display = 'flex';
                canvasActionBar.style.visibility = 'hidden';
                canvasActionBar.style.pointerEvents = 'none';
            } else {
                canvasActionBar.style.display = 'none';
                canvasActionBar.style.visibility = '';
                canvasActionBar.style.pointerEvents = '';
            }
        }
        if (canvasCard) {
            canvasCard.style.display = 'flex';
            canvasCard.classList.remove('canvas-success', 'canvas-shake');
            canvasCard.classList.add(entry.isCorrect ? 'canvas-success' : 'canvas-shake');
        }
        if (centerSlot) centerSlot.style.display = 'none';

        if (isReviewCubesMode) {
            renderVerticalUnitStack(leftContainer, entry.leftCount, 'left');
            renderVerticalUnitStack(rightContainer, entry.rightCount, 'right');
            if (smallBoxLeft) { smallBoxLeft.style.display = 'flex'; smallBoxLeft.textContent = entry.leftCount; }
            if (smallBoxRight) { smallBoxRight.style.display = 'flex'; smallBoxRight.textContent = entry.rightCount; }
            applySmallNumberBoxesFeedback(entry.isCorrect, true);
        } else {
            renderNumberCard(leftContainer, entry.leftCount);
            renderNumberCard(rightContainer, entry.rightCount);
            if (smallBoxLeft) smallBoxLeft.style.display = 'none';
            if (smallBoxRight) smallBoxRight.style.display = 'none';
            leftContainer.classList.add(entry.isCorrect ? 'box-correct' : 'box-wrong');
            rightContainer.classList.add(entry.isCorrect ? 'box-correct' : 'box-wrong');
        }

        if (window.HandwritingCanvas) {
            window.HandwritingCanvas.disable();
            window.HandwritingCanvas.resize();
            if (typeof window.HandwritingCanvas.setStrokes === 'function') {
                window.HandwritingCanvas.setStrokes(entry.strokes || []);
            }
        }
    }

    updateLevel4ZebraStripes();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(updateLevel4ZebraStripes);
    }

    let reviewBar = document.getElementById('review-bar');
    if (!reviewBar) {
        reviewBar = document.createElement('div');
        reviewBar.id = 'review-bar';
        reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
        document.body.appendChild(reviewBar);
    }

    const ansColor = entry.isCorrect ? 'text-emerald-300' : 'text-rose-300';
    reviewBar.innerHTML = `
        <button type="button" onclick="renderReviewRound(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
            class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
        <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
            <span class="text-indigo-300 font-black">R${entry.round}:</span>
            <span class="${ansColor}">You: <b>${entry.childAnswer}</b></span>
            <span class="text-slate-400 mx-1">•</span>
            <span class="text-emerald-300">Answer: <b>${entry.correctAnswer}</b></span>
        </div>
        <button type="button" onclick="renderReviewRound(${idx + 1})" ${idx >= roundLogs.length - 1 ? 'disabled' : ''}
            class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
        <button type="button" onclick="exitReviewMode()"
            class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
    `;

    updateScoreboardUI();
}

// Update the top-left round badge (all configured rounds are always playable)
function updateLivesUI() {
    const livesContainer = document.getElementById('lives-container');
    if (!livesContainer) return;

    const displayRound = Math.min(currentAttempt + 1, totalRounds);
    livesContainer.textContent = `Round ${displayRound} of ${totalRounds}`;
}

// Show Game Over modal centered over the screen
function closeScoreCardModal() {
    const existingGameOver = document.getElementById('game-over-modal');
    if (existingGameOver) existingGameOver.remove();
    updateScoreboardUI();
}
window.closeScoreCardModal = closeScoreCardModal;

function endGame(isThreeStrikes = false) {
    lastGameOverThreeStrikes = isThreeStrikes;
    isGameOver = true;
    isReviewMode = false;
    const existingReviewBar = document.getElementById('review-bar');
    if (existingReviewBar) existingReviewBar.remove();
    roundGeneration += 1;
    clearPendingRoundTimers();
    isWaitingForNext = false;
    const nextBtn = document.getElementById('next-btn');
    if (nextBtn) {
        nextBtn.classList.add('hidden');
        nextBtn.style.display = 'none';
        nextBtn.style.animation = 'none';
    }
    if (scoreboard) scoreboard.classList.remove('scoreboard-active-tap');

    if (chipsContainer) chipsContainer.style.display = 'none';
    if (centerCol) centerCol.style.display = 'none';
    if (window.HandwritingCanvas) window.HandwritingCanvas.disable();
    if (smallBoxLeft) smallBoxLeft.style.display = 'none';
    if (smallBoxRight) smallBoxRight.style.display = 'none';
    applyNumberLineUI();
    updateLevel4ZebraStripes();

    const existingGameOver = document.getElementById('game-over-modal');
    if (existingGameOver) existingGameOver.remove();

    const gameOverModal = document.createElement('div');
    gameOverModal.id = 'game-over-modal';
    gameOverModal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

    const title = isThreeStrikes ? 'Game Over!' : (score >= Math.ceil(totalRounds * 0.8) ? '🎉 Amazing Job!' : '🎉 Game Over!');
    const reason = isThreeStrikes ? '<div class="text-rose-400 font-extrabold text-sm md:text-base uppercase tracking-wider mb-2">❌ 3 Wrong Answers</div>' : '';

    const modalAnim = currentLevel === 4 ? '' : ' style="animation: shapePopIn 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;"';
    gameOverModal.innerHTML = `
        <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-7 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-[92vw] max-w-md max-h-[90dvh] overflow-y-auto"${modalAnim}>
            <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
                class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
            <div class="text-3xl md:text-4xl font-black text-white mb-1 pr-8 whitespace-nowrap">${title}</div>
            ${reason}
            <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold whitespace-nowrap mb-5">Score: ${score} / ${totalRounds}</div>
            <div class="flex flex-col gap-2.5">
                <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[48px] py-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg font-bold shadow-xl transition-all cursor-pointer whitespace-nowrap flex items-center justify-center">Review 🔍</button>
            </div>
        </div>
    `;

    document.body.appendChild(gameOverModal);
    updateScoreboardUI();

    if (cloudTracker && attemptHistory.length > 0) {
        const playedRounds = attemptHistory.length;
        const levelLabel = currentLevel === 4
            ? `Level 4 (${level2Settings.digits}D ${level2Settings.difficulty})`
            : `Level ${currentLevel}`;
        const modeKey = currentLevel === 4
            ? `L4_d${level2Settings.digits}_${level2Settings.difficulty}_${totalRounds}r`
            : `L${currentLevel}_${totalRounds}r`;
        const compactLogs = roundLogs.map((r, idx) => ({
            round: idx + 1,
            level: r.level,
            correct: Boolean(r.isCorrect)
        }));
        const syncPromise = cloudTracker.finishSession({
            levelLabel,
            modeKey,
            config: {
                currentLevel,
                digits: level2Settings.digits,
                difficulty: level2Settings.difficulty,
                showGuideDots,
                showCountingBlocks,
                totalRounds
            },
            score,
            totalRounds: playedRounds,
            roundsLog: compactLogs
        });
        window.CloudSync?.appendScoreCardStats(gameOverModal, syncPromise, 0);
    }
}

// Global callback for handwriting symbol recognition
function onSymbolRecognized(symbol) {
    if (currentLevel === 3) {
        handleLevel05Guess(symbol);
    } else if (currentLevel === 4) {
        handleLevel1Guess(symbol);
    }
}
window.onSymbolRecognized = onSymbolRecognized;

// Close settings modal when clicking outside on dark backdrop
if (settingsModal && settingsModal.addEventListener) {
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            closeSettingsModal();
        }
    });
}

// Start Game on window load
window.onload = () => {
    loadSettings();
    updateLevelButtonsUI();
    if (window.HandwritingCanvas) {
        window.HandwritingCanvas.init({
            canvasId: 'handwriting-canvas',
            cardId: 'canvas-card',
            hintId: 'canvas-hint',
            clearBtnId: 'btn-clear-canvas',
            submitBtnId: 'btn-submit-canvas',
            onSymbolRecognized: function (symbol) {
                onSymbolRecognized(symbol);
            }
        });
    }
    startGame();
    window.CloudSync?.loadSettings('greater-lesser', (remote) => {
        if (!remote || currentAttempt > 0 || isGameOver) return;
        let changed = false;
        if ([1, 2, 3, 4].includes(remote.currentLevel) && currentLevel !== remote.currentLevel) {
            currentLevel = remote.currentLevel;
            changed = true;
        }
        if ([1, 2, 3].includes(remote.digits) && level2Settings.digits !== remote.digits) {
            level2Settings.digits = remote.digits;
            changed = true;
        }
        if (['easy', 'medium', 'hard'].includes(remote.difficulty) && level2Settings.difficulty !== remote.difficulty) {
            level2Settings.difficulty = remote.difficulty;
            changed = true;
        }
        if (typeof remote.showGuideDots === 'boolean') showGuideDots = remote.showGuideDots;
        if (typeof remote.showCountingBlocks === 'boolean') showCountingBlocks = remote.showCountingBlocks;
        if (typeof remote.showNumberLine === 'boolean') showNumberLine = remote.showNumberLine;
        if (showCountingBlocks && showNumberLine) showNumberLine = false;
        if (remote.totalRounds >= 1 && remote.totalRounds <= 30 && totalRounds !== remote.totalRounds) {
            totalRounds = remote.totalRounds;
            changed = true;
        }
        pendingDigits = level2Settings.digits;
        pendingDifficulty = level2Settings.difficulty;
        pendingRounds = totalRounds;
        persistLocalSettings();
        updateLevelButtonsUI();
        applyGuideDotsUI();
        applyCountingBlocksUI();
        applyNumberLineUI();
        updateScoreboardTogglesUI();
        if (changed) startGame();
    });
};

window.addEventListener('resize', updateLevel4ZebraStripes);
