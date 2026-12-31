// Subtraction Game — Columnar T | O Subtraction with Borrow Writing & Handwriting Recognition
// Harmonized with Addition, Count Up, Swap n Add & Greater or Lesser Design System

const PLACES = ['T', 'O'];

const settings = {
  level: 1,            // 1: 1-digit, 2: 2-digit no borrow, 3: 2-digit - 1-digit, 4: 2-digit - 2-digit, 5: all mixed
  borrowMode: 'mixed', // 'mixed' | 'borrow' | 'none' (applies to Levels 3–5)
  totalRounds: 10,
  showNumberLine: true,
  showToGrid: true
};

let pendingLevel = 1;
let pendingBorrowMode = 'mixed';
let pendingRounds = 10;

// Game Session State
let currentRound = 0;       // 1..totalRounds
let roundProblems = [];     // Pre-generated sequence for the game
let currentA = 0;           // minuend
let currentB = 0;           // subtrahend
let currentDiff = 0;        // expected result (always >= 0)
let phase = 'AWAITING_ANSWER'; // 'AWAITING_ANSWER' | 'AWAITING_NEXT' | 'TRANSITIONING' | 'GAME_OVER' | 'REVIEW'
let stepResults = [];
let stepLogs = [];
let nextPromptTimer = null;
let reviewIndex = 0;
let lastProblemKey = '';

// Canvas Slots & Tool Mode
let scratchBox = null; // 1 unified writable scratch canvas spanning the entire grid above the answer row
let answerBoxes = []; // 2 slots: T, O (matches Addition writing area)
let eraserMode = false;
const ERASER_RADIUS = 20;

// DOM Elements
const roundBadgeEl = document.getElementById('round-badge');
const scoreboardEl = document.getElementById('scoreboard');
const turnPromptEl = document.getElementById('turn-prompt');
const subtractionBoardEl = document.getElementById('subtraction-board');
const scratchAreaEl = document.getElementById('scratch-area');
const borrowRowEl = document.getElementById('borrow-row');
const answerAreaEl = document.getElementById('answer-area');
const eraserBtnEl = document.getElementById('eraser-btn');
const toGridBtnEl = document.getElementById('to-grid-btn');
const numberLineBtnEl = document.getElementById('number-line-btn');
const numberLineEl = document.getElementById('number-line');
const canvasSubmitBtnEl = document.getElementById('canvasSubmitBtn');
const nextBtnEl = document.getElementById('next-btn');
let numberLineCtrl = null;

const num1Els = {
  T: document.getElementById('num1-T'),
  O: document.getElementById('num1-O')
};
const num2Els = {
  T: document.getElementById('num2-T'),
  O: document.getElementById('num2-O')
};

const settingsModalEl = document.getElementById('settings-modal');
const settingsHintEl = document.getElementById('settings-hint');
const roundsInputEl = document.getElementById('rounds-input');

// =========================================================
// Helpers & Settings Persistence
// =========================================================
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function loadSettings() {
  try {
    const savedLvl = parseInt(localStorage.getItem('subtraction_level'), 10);
    if ([1, 2, 3, 4, 5].includes(savedLvl)) settings.level = savedLvl;

    const savedBorrow = localStorage.getItem('subtraction_borrow_mode');
    if (['mixed', 'borrow', 'none'].includes(savedBorrow)) settings.borrowMode = savedBorrow;

    const savedRounds = parseInt(localStorage.getItem('subtraction_total_rounds'), 10);
    if (!Number.isNaN(savedRounds) && savedRounds >= 1 && savedRounds <= 30) {
      settings.totalRounds = savedRounds;
    }

    const savedNumberLine = localStorage.getItem('subtraction_show_number_line');
    if (savedNumberLine === '0' || savedNumberLine === 'false') {
      settings.showNumberLine = false;
    } else if (savedNumberLine === '1' || savedNumberLine === 'true') {
      settings.showNumberLine = true;
    }

    const savedToGrid = localStorage.getItem('subtraction_show_to_grid');
    if (savedToGrid === '0' || savedToGrid === 'false') {
      settings.showToGrid = false;
    } else if (savedToGrid === '1' || savedToGrid === 'true') {
      settings.showToGrid = true;
    }
  } catch (e) {
    console.warn('Could not load Subtraction settings', e);
  }
  pendingLevel = settings.level;
  pendingBorrowMode = settings.borrowMode;
  pendingRounds = settings.totalRounds;
}

function persistLocalSettings() {
  try {
    localStorage.setItem('subtraction_level', String(settings.level));
    localStorage.setItem('subtraction_borrow_mode', settings.borrowMode);
    localStorage.setItem('subtraction_total_rounds', String(settings.totalRounds));
    localStorage.setItem('subtraction_show_number_line', settings.showNumberLine ? '1' : '0');
    localStorage.setItem('subtraction_show_to_grid', settings.showToGrid ? '1' : '0');
  } catch (e) {
    console.warn('Could not save Subtraction settings', e);
  }
}

function applyToGridUI() {
  const show = settings.showToGrid !== false;
  if (subtractionBoardEl) {
    subtractionBoardEl.classList.toggle('hide-to-guides', !show);
  }
  if (toGridBtnEl) {
    toGridBtnEl.setAttribute('aria-pressed', show ? 'true' : 'false');
    toGridBtnEl.classList.toggle('to-grid-btn-active', show);
    toGridBtnEl.title = show ? 'T O & Grid: On' : 'T O & Grid: Off';
  }
}

function toggleToGrid() {
  settings.showToGrid = !settings.showToGrid;
  applyToGridUI();
  saveSettings();
}
window.toggleToGrid = toggleToGrid;

function initNumberLine() {
  if (numberLineCtrl || !window.NumberLineHelper) return;
  numberLineCtrl = window.NumberLineHelper.create({
    containerEl: numberLineEl,
    toggleBtnEl: numberLineBtnEl,
    initialVisible: settings.showNumberLine,
    onToggle(visible) {
      settings.showNumberLine = visible;
      saveSettings();
    }
  });
}

function toggleNumberLine() {
  if (!numberLineCtrl) initNumberLine();
  if (numberLineCtrl) numberLineCtrl.toggle();
}
window.toggleNumberLine = toggleNumberLine;

function saveSettings() {
  persistLocalSettings();
  window.CloudSync?.saveSettings('subtraction', { ...settings });
}

function needsBorrow(a, b) {
  return (a % 10) < (b % 10);
}

function generateProblemForSubLevel(subLevel, borrowMode, specialType = null) {
  // Guarantees non-negative answers (a >= b, diff >= 0)
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let a = 0;
    let b = 0;

    if (specialType === 'same') {
      if (subLevel === 1) {
        a = randomInt(1, 9);
        b = a;
      } else {
        a = randomInt(10, 99);
        b = a;
      }
    } else if (specialType === 'zero') {
      if (subLevel === 1) {
        a = randomInt(1, 9);
        b = 0;
      } else {
        a = randomInt(10, 99);
        b = 0;
      }
    } else if (subLevel === 1) {
      // Level 1: Single-digit subtraction (1..9 minus 0..a)
      a = randomInt(1, 9);
      b = Math.random() < 0.15 ? 0 : randomInt(1, a);
    } else if (subLevel === 2) {
      // Level 2: 2-digit subtraction WITHOUT borrowing (10..99 minus 10..a)
      const aO = randomInt(0, 9);
      const aT = randomInt(1, 9);
      const bT = randomInt(1, aT);
      const bO = randomInt(0, aO);
      a = aT * 10 + aO;
      b = bT * 10 + bO;
    } else if (subLevel === 3) {
      // Level 3: 2-digit minus single-digit WITH or WITHOUT borrowing
      if (borrowMode === 'borrow') {
        const aO = randomInt(0, 8);
        const aT = randomInt(1, 9);
        a = aT * 10 + aO;
        b = randomInt(aO + 1, 9);
      } else if (borrowMode === 'none') {
        a = randomInt(10, 99);
        b = randomInt(0, a % 10);
      } else {
        const r = Math.random();
        if (r < 0.15) {
          a = randomInt(10, 99);
          b = 0;
        } else if (r < 0.65) {
          const aO = randomInt(0, 8);
          const aT = randomInt(1, 9);
          a = aT * 10 + aO;
          b = randomInt(aO + 1, 9);
        } else {
          const aO = randomInt(1, 9);
          const aT = randomInt(1, 9);
          a = aT * 10 + aO;
          b = randomInt(1, aO);
        }
      }
    } else {
      // Level 4: 2-digit minus 2-digit WITH or WITHOUT borrowing (10..99 minus 10..a)
      if (borrowMode === 'borrow') {
        const aO = randomInt(0, 8);
        const aT = randomInt(2, 9);
        const bO = randomInt(aO + 1, 9);
        const bT = randomInt(1, aT - 1);
        a = aT * 10 + aO;
        b = bT * 10 + bO;
      } else if (borrowMode === 'none') {
        const aO = randomInt(0, 9);
        const aT = randomInt(1, 9);
        const bO = randomInt(0, aO);
        const bT = randomInt(1, aT);
        a = aT * 10 + aO;
        b = bT * 10 + bO;
      } else {
        a = randomInt(15, 99);
        b = randomInt(10, a);
      }
    }

    if (b > a || a < 0 || b < 0 || a > 99) continue;
    if (subLevel === 1 && (a > 9 || b > 9)) continue;
    if (subLevel === 2 && (a < 10 || b < 10 || needsBorrow(a, b))) continue;
    if (subLevel === 3 && (a < 10 || b > 9)) continue;
    if (subLevel === 4 && (a < 10 || b < 10)) continue;

    if (!specialType && (subLevel === 3 || subLevel === 4)) {
      const borrow = needsBorrow(a, b);
      if (borrowMode === 'borrow' && !borrow) continue;
      if (borrowMode === 'none' && borrow) continue;
    }

    const key = `${a}-${b}`;
    if (key === lastProblemKey && attempt < 250) continue;
    lastProblemKey = key;
    return { a, b, diff: a - b };
  }

  // Fallback guaranteed non-negative problems
  if (specialType === 'same') {
    const val = subLevel === 1 ? 6 : 45;
    return { a: val, b: val, diff: 0 };
  }
  if (specialType === 'zero') {
    const val = subLevel === 1 ? 7 : 45;
    return { a: val, b: 0, diff: val };
  }
  if (subLevel === 1) return { a: 8, b: 3, diff: 5 };
  if (subLevel === 2) return { a: 68, b: 25, diff: 43 };
  if (subLevel === 3) return borrowMode === 'none' ? { a: 47, b: 3, diff: 44 } : { a: 42, b: 7, diff: 35 };
  return borrowMode === 'none' ? { a: 68, b: 25, diff: 43 } : { a: 52, b: 27, diff: 25 };
}

function buildRoundProblems(level, borrowMode, totalRounds) {
  const problems = [];
  const specialIdx = randomInt(0, Math.max(0, totalRounds - 1));

  // Build balanced random sub-level list for Level 5 (mix of Levels 1–4)
  const subLevels = [];
  if (level === 5) {
    const pool = [1, 2, 3, 4];
    for (let i = 0; i < totalRounds; i += 1) {
      if (i % 4 === 0) {
        // Shuffle 4-level block so all 4 levels appear evenly
        for (let k = pool.length - 1; k > 0; k -= 1) {
          const j = randomInt(0, k);
          [pool[k], pool[j]] = [pool[j], pool[k]];
        }
      }
      subLevels.push(pool[i % 4]);
    }
  } else {
    for (let i = 0; i < totalRounds; i += 1) {
      subLevels.push(level);
    }
  }

  for (let i = 0; i < totalRounds; i += 1) {
    const subLvl = subLevels[i];
    let specialType = null;
    if (i === specialIdx) {
      if (subLvl === 1) {
        specialType = Math.random() < 0.5 ? 'same' : 'zero';
      } else if (subLvl === 3) {
        specialType = 'zero';
      } else {
        specialType = 'same';
      }
    }
    problems.push(generateProblemForSubLevel(subLvl, borrowMode, specialType));
  }
  return problems;
}

function splitDigits(n) {
  const s = String(n);
  const len = s.length;
  return {
    T: len >= 2 ? s[len - 2] : '',
    O: s[len - 1]
  };
}

// =========================================================
// TensorFlow.js + MNIST CNN Digit Recognition Engine
// =========================================================
const mnistCNN = (() => {
  let model = null;
  let isReady = false;
  let isLoading = false;

  const offCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (offCanvas) {
    offCanvas.width = 28;
    offCanvas.height = 28;
  }
  const offCtx = offCanvas ? offCanvas.getContext('2d', { willReadFrequently: true }) : null;

  async function init() {
    if (isReady || isLoading) return;
    isLoading = true;

    if (typeof tf === 'undefined') {
      isLoading = false;
      return;
    }

    try {
      await tf.ready();

      if (window.MNIST_MODEL_JSON && window.MNIST_WEIGHTS_BASE64) {
        try {
          const binStr = window.atob(window.MNIST_WEIGHTS_BASE64);
          const len = binStr.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i += 1) {
            bytes[i] = binStr.charCodeAt(i);
          }
          const memoryHandler = {
            load: async () => ({
              modelTopology: window.MNIST_MODEL_JSON.modelTopology,
              weightsManifest: window.MNIST_MODEL_JSON.weightsManifest,
              weightSpecs: window.MNIST_MODEL_JSON.weightsManifest[0].weights,
              weightData: bytes.buffer,
              format: window.MNIST_MODEL_JSON.format || 'layers-model'
            })
          };
          model = await tf.loadLayersModel(memoryHandler);
          isReady = true;
        } catch (memErr) {
          console.warn('Memory model load fallback:', memErr);
        }
      }

      if (!model) {
        model = await tf.loadLayersModel('../swap-n-add/model/model.json');
        isReady = true;
      }

      if (model) {
        tf.tidy(() => {
          const dummy = tf.zeros([1, 28, 28, 1]);
          model.predict(dummy);
        });
      }
    } catch (err) {
      console.error('MNIST CNN initialization error:', err);
    } finally {
      isLoading = false;
    }
  }

  function isAvailable() {
    return isReady && model !== null && offCtx !== null;
  }

  function strokesTo28x28(strokes) {
    if (!strokes || strokes.length === 0 || !offCtx) return null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let totalPts = 0;

    for (const stroke of strokes) {
      for (const p of stroke) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        totalPts += 1;
      }
    }
    if (totalPts < 2) return null;

    const w = maxX - minX;
    const h = maxY - minY;
    if (w < 4 && h < 4) return null;

    offCtx.fillStyle = '#000000';
    offCtx.fillRect(0, 0, 28, 28);

    const maxDim = Math.max(w, h, 1);
    const scale = 20.0 / maxDim;
    const scaledW = w * scale;
    const scaledH = h * scale;

    const dx = (28 - scaledW) / 2 - minX * scale;
    const dy = (28 - scaledH) / 2 - minY * scale;

    offCtx.strokeStyle = '#ffffff';
    offCtx.lineWidth = 2.4;
    offCtx.lineCap = 'round';
    offCtx.lineJoin = 'round';

    for (const stroke of strokes) {
      if (stroke.length < 2) {
        if (stroke.length === 1) {
          offCtx.beginPath();
          offCtx.arc(stroke[0].x * scale + dx, stroke[0].y * scale + dy, 1.2, 0, Math.PI * 2);
          offCtx.fillStyle = '#ffffff';
          offCtx.fill();
        }
        continue;
      }
      offCtx.beginPath();
      offCtx.moveTo(stroke[0].x * scale + dx, stroke[0].y * scale + dy);
      for (let i = 1; i < stroke.length; i += 1) {
        offCtx.lineTo(stroke[i].x * scale + dx, stroke[i].y * scale + dy);
      }
      offCtx.stroke();
    }

    const imgData = offCtx.getImageData(0, 0, 28, 28);
    const data = imgData.data;
    let totalMass = 0;
    let massX = 0;
    let massY = 0;

    for (let y = 0; y < 28; y += 1) {
      for (let x = 0; x < 28; x += 1) {
        const val = data[(y * 28 + x) * 4];
        if (val > 10) {
          totalMass += val;
          massX += x * val;
          massY += y * val;
        }
      }
    }

    if (totalMass > 0) {
      const comX = massX / totalMass;
      const comY = massY / totalMass;
      const shiftX = Math.round(14 - comX);
      const shiftY = Math.round(14 - comY);

      if ((shiftX !== 0 || shiftY !== 0) && Math.abs(shiftX) <= 3 && Math.abs(shiftY) <= 3) {
        const shiftedCanvas = document.createElement('canvas');
        shiftedCanvas.width = 28;
        shiftedCanvas.height = 28;
        const sCtx = shiftedCanvas.getContext('2d');
        sCtx.fillStyle = '#000000';
        sCtx.fillRect(0, 0, 28, 28);
        sCtx.drawImage(offCanvas, shiftX, shiftY);
        const shiftedData = sCtx.getImageData(0, 0, 28, 28).data;
        const floatArr = new Float32Array(28 * 28);
        for (let i = 0; i < 28 * 28; i += 1) {
          floatArr[i] = shiftedData[i * 4] / 255.0;
        }
        return floatArr;
      }
    }

    const floatArr = new Float32Array(28 * 28);
    for (let i = 0; i < 28 * 28; i += 1) {
      floatArr[i] = data[i * 4] / 255.0;
    }
    return floatArr;
  }

  function predictDigit(strokes) {
    if (!isAvailable()) return null;
    const floatData = strokesTo28x28(strokes);
    if (!floatData) return null;

    return tf.tidy(() => {
      const tensor = tf.tensor4d(floatData, [1, 28, 28, 1]);
      const output = model.predict(tensor);
      const probs = output.dataSync();
      let bestIdx = 0;
      let bestProb = probs[0];
      for (let i = 1; i < 10; i += 1) {
        if (probs[i] > bestProb) {
          bestProb = probs[i];
          bestIdx = i;
        }
      }
      if (bestProb < 0.40) return null;
      return { digit: bestIdx, confidence: bestProb };
    });
  }

  return { init, isAvailable, predictDigit };
})();

// =========================================================
// Geometric Point-Cloud Fallback Recognizer ($P+)
// =========================================================
const recognizer = (() => {
  function ls(a, b, n) {
    if (n <= 1) return [a];
    const res = [];
    const denom = n - 1;
    for (let i = 0; i < n; i += 1) {
      res.push(a + ((b - a) * i) / denom);
    }
    return res;
  }

  function resampleSingle(points, n = 36) {
    if (!points || points.length <= 1) {
      return points && points.length === 1 ? Array(n).fill(points[0]) : Array(n).fill({ x: 0.5, y: 0.5 });
    }
    let totalLen = 0;
    for (let i = 0; i < points.length - 1; i += 1) {
      totalLen += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    if (totalLen === 0) return Array(n).fill(points[0]);
    const interval = totalLen / (n - 1);
    const res = [{ x: points[0].x, y: points[0].y }];
    let d = 0;
    const pts = points.map((p) => ({ x: p.x, y: p.y }));
    let i = 0;
    while (i < pts.length - 1 && res.length < n) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const seg = Math.hypot(dx, dy);
      if (d + seg >= interval) {
        const t = (interval - d) / seg;
        const nx = pts[i].x + t * dx;
        const ny = pts[i].y + t * dy;
        res.push({ x: nx, y: ny });
        pts[i] = { x: nx, y: ny };
        d = 0;
      } else {
        d += seg;
        i += 1;
      }
    }
    while (res.length < n) {
      res.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
    }
    return res;
  }

  function resampleStrokes(strokes, totalPts = 36) {
    if (!strokes || strokes.length === 0) return Array(totalPts).fill({ x: 0.5, y: 0.5 });
    const lengths = strokes.map((s) => {
      if (!s || s.length < 2) return 1e-4;
      let l = 0;
      for (let i = 0; i < s.length - 1; i += 1) {
        l += Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y);
      }
      return Math.max(l, 1e-4);
    });
    const totalLen = lengths.reduce((sum, l) => sum + l, 0);
    const counts = lengths.map((l) => Math.max(4, Math.round((totalPts * l) / totalLen)));
    const sumCounts = counts.reduce((sum, c) => sum + c, 0);
    const diff = sumCounts - totalPts;
    let maxIdx = 0;
    for (let i = 1; i < counts.length; i += 1) {
      if (counts[i] > counts[maxIdx]) maxIdx = i;
    }
    counts[maxIdx] = Math.max(4, counts[maxIdx] - diff);

    const result = [];
    for (let i = 0; i < strokes.length; i += 1) {
      result.push(...resampleSingle(strokes[i], counts[i]));
    }
    return result;
  }

  function normalizePoints(points) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    points.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    const w = Math.max(maxX - minX, 1e-4);
    const h = Math.max(maxY - minY, 1e-4);
    return {
      pts: points.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h })),
      w, h, aspect: w / h, minX, maxX, minY, maxY
    };
  }

  function normalizePtsOnly(points) {
    return normalizePoints(points).pts;
  }

  function pointCloudDist(pts1, pts2) {
    let d1 = 0;
    for (let i = 0; i < pts1.length; i += 1) {
      let minD = Infinity;
      for (let j = 0; j < pts2.length; j += 1) {
        const d = (pts1[i].x - pts2[j].x) ** 2 + (pts1[i].y - pts2[j].y) ** 2;
        if (d < minD) minD = d;
      }
      d1 += Math.sqrt(minD);
    }
    let d2 = 0;
    for (let j = 0; j < pts2.length; j += 1) {
      let minD = Infinity;
      for (let i = 0; i < pts1.length; i += 1) {
        const d = (pts2[j].x - pts1[i].x) ** 2 + (pts2[j].y - pts1[i].y) ** 2;
        if (d < minD) minD = d;
      }
      d2 += Math.sqrt(minD);
    }
    return (d1 + d2) / (pts1.length + pts2.length);
  }

  function buildTemplates() {
    const tpls = {};
    const pts0_1 = ls(0, 2 * Math.PI, 36).map((t) => ({ x: 0.5 + 0.45 * Math.sin(t), y: 0.5 - 0.48 * Math.cos(t) }));
    tpls[0] = [resampleSingle(normalizePtsOnly(pts0_1), 36)];

    const pts1_1 = ls(0, 1, 36).map((t) => ({ x: 0.5, y: t }));
    const pts1_2 = ls(0, 1, 10).map((t) => ({ x: 0.2 + 0.3 * t, y: 0.2 - 0.2 * t })).concat(ls(0, 1, 26).map((t) => ({ x: 0.5, y: t })));
    tpls[1] = [resampleSingle(normalizePtsOnly(pts1_1), 36), resampleSingle(normalizePtsOnly(pts1_2), 36)];

    const pts2_1 = ls(-Math.PI * 0.85, Math.PI * 0.15, 14).map((t) => ({ x: 0.5 + 0.38 * Math.cos(t), y: 0.26 + 0.24 * Math.sin(t) })).concat(
      ls(0, 1, 12).map((t) => ({ x: 0.82 - 0.72 * t, y: 0.38 + 0.57 * t })),
      ls(0, 1, 10).map((t) => ({ x: 0.10 + 0.85 * t, y: 0.96 }))
    );
    const pts2_2 = ls(-Math.PI * 0.85, Math.PI * 0.15, 14).map((t) => ({ x: 0.5 + 0.38 * Math.cos(t), y: 0.26 + 0.24 * Math.sin(t) })).concat(
      ls(0, 1, 10).map((t) => ({ x: 0.82 - 0.65 * t, y: 0.38 + 0.52 * t })),
      ls(Math.PI * 0.5, -Math.PI * 1.0, 6).map((t) => ({ x: 0.17 + 0.12 * Math.cos(t), y: 0.90 + 0.08 * Math.sin(t) })),
      ls(0, 1, 8).map((t) => ({ x: 0.2 + 0.75 * t, y: 0.95 }))
    );
    tpls[2] = [resampleSingle(normalizePtsOnly(pts2_1), 36), resampleSingle(normalizePtsOnly(pts2_2), 36)];

    const pts3_1 = ls(-Math.PI * 0.8, Math.PI * 0.5, 12).map((t) => ({ x: 0.5 + 0.38 * Math.cos(t), y: 0.26 + 0.22 * Math.sin(t) })).concat(
      ls(0, 1, 4).map((t) => ({ x: 0.5 - 0.15 * t, y: 0.48 })),
      ls(0, 1, 4).map((t) => ({ x: 0.35 + 0.15 * t, y: 0.48 })),
      ls(-Math.PI * 0.5, Math.PI * 0.8, 14).map((t) => ({ x: 0.5 + 0.40 * Math.cos(t), y: 0.72 + 0.24 * Math.sin(t) }))
    );
    const pts3_2 = ls(0, 1, 8).map((t) => ({ x: 0.15 + 0.75 * t, y: 0.05 })).concat(
      ls(0, 1, 10).map((t) => ({ x: 0.90 - 0.48 * t, y: 0.05 + 0.42 * t })),
      ls(-Math.PI * 0.45, Math.PI * 0.8, 18).map((t) => ({ x: 0.48 + 0.42 * Math.cos(t), y: 0.70 + 0.26 * Math.sin(t) }))
    );
    tpls[3] = [resampleSingle(normalizePtsOnly(pts3_1), 36), resampleSingle(normalizePtsOnly(pts3_2), 36)];

    const s4_a1 = ls(0, 1, 14).map((t) => ({ x: 0.75 - 0.65 * t, y: 0.05 + 0.60 * t })).concat(ls(0, 1, 14).map((t) => ({ x: 0.10 + 0.85 * t, y: 0.65 })));
    const s4_a2 = ls(0, 1, 18).map((t) => ({ x: 0.75, y: 0.08 + 0.87 * t }));
    const s4_b = ls(0, 1, 12).map((t) => ({ x: 0.75 - 0.65 * t, y: 0.05 + 0.60 * t })).concat(
      ls(0, 1, 12).map((t) => ({ x: 0.10 + 0.85 * t, y: 0.65 })),
      ls(0, 1, 8).map((t) => ({ x: 0.95 - 0.20 * t, y: 0.65 - 0.55 * t })),
      ls(0, 1, 12).map((t) => ({ x: 0.75, y: 0.10 + 0.85 * t }))
    );
    tpls[4] = [resampleStrokes([normalizePtsOnly(s4_a1), normalizePtsOnly(s4_a2)], 36), resampleSingle(normalizePtsOnly(s4_b), 36)];

    const pts5_1 = ls(0, 1, 8).map((t) => ({ x: 0.85 - 0.65 * t, y: 0.05 })).concat(
      ls(0, 1, 8).map((t) => ({ x: 0.20, y: 0.05 + 0.40 * t })),
      ls(-Math.PI * 0.6, Math.PI * 0.75, 20).map((t) => ({ x: 0.48 + 0.42 * Math.cos(t), y: 0.70 + 0.26 * Math.sin(t) }))
    );
    const s5_2_stem_belly = ls(0, 1, 8).map((t) => ({ x: 0.20, y: 0.08 + 0.38 * t })).concat(
      ls(-Math.PI * 0.6, Math.PI * 0.75, 20).map((t) => ({ x: 0.48 + 0.42 * Math.cos(t), y: 0.70 + 0.26 * Math.sin(t) }))
    );
    const s5_2_top_bar = ls(0, 1, 10).map((t) => ({ x: 0.18 + 0.70 * t, y: 0.08 }));
    tpls[5] = [resampleSingle(normalizePtsOnly(pts5_1), 36), resampleStrokes([normalizePtsOnly(s5_2_stem_belly), normalizePtsOnly(s5_2_top_bar)], 36)];

    const pts6_a = ls(0, 1, 14).map((t) => ({ x: 0.75 - 0.55 * t, y: 0.05 + 0.52 * t })).concat(
      ls(Math.PI * 0.95, Math.PI * 2.95, 22).map((t) => ({ x: 0.50 + 0.34 * Math.cos(t), y: 0.74 + 0.22 * Math.sin(t) }))
    );
    const pts6_b = ls(0, Math.PI, 14).map((t) => ({ x: 0.50 + 0.32 * Math.cos(t), y: 0.28 - 0.24 * Math.sin(t) })).concat(
      ls(0, 1, 8).map((t) => ({ x: 0.18, y: 0.28 + 0.35 * t })),
      ls(Math.PI * 0.95, Math.PI * 2.95, 18).map((t) => ({ x: 0.50 + 0.34 * Math.cos(t), y: 0.74 + 0.22 * Math.sin(t) }))
    );
    const pts6_c = ls(0, 1, 14).map((t) => ({ x: 0.50 - 0.32 * t, y: 0.05 + 0.55 * t })).concat(
      ls(Math.PI * 0.9, Math.PI * 2.95, 22).map((t) => ({ x: 0.48 + 0.32 * Math.cos(t), y: 0.75 + 0.22 * Math.sin(t) }))
    );
    tpls[6] = [
      resampleSingle(normalizePtsOnly(pts6_a), 36),
      resampleSingle(normalizePtsOnly(pts6_b), 36),
      resampleSingle(normalizePtsOnly(pts6_c), 36)
    ];

    const pts7_1 = ls(0, 1, 14).map((t) => ({ x: 0.10 + 0.85 * t, y: 0.05 })).concat(ls(0, 1, 22).map((t) => ({ x: 0.92 - 0.65 * t, y: 0.05 + 0.90 * t })));
    const pts7_2 = ls(0, 1, 5).map((t) => ({ x: 0.15, y: 0.20 - 0.15 * t })).concat(
      ls(0, 1, 12).map((t) => ({ x: 0.15 + 0.80 * t, y: 0.05 })),
      ls(0, 1, 20).map((t) => ({ x: 0.92 - 0.65 * t, y: 0.05 + 0.90 * t }))
    );
    tpls[7] = [resampleSingle(normalizePtsOnly(pts7_1), 36), resampleSingle(normalizePtsOnly(pts7_2), 36)];

    const pts8_1 = ls(0, 2 * Math.PI, 36).map((t) => ({ x: 0.5 + 0.44 * Math.sin(2 * t), y: 0.5 - 0.46 * Math.cos(t) }));
    const s8_top = ls(0, 2 * Math.PI, 18).map((t) => ({ x: 0.5 + 0.38 * Math.sin(t), y: 0.27 - 0.24 * Math.cos(t) }));
    const s8_bot = ls(0, 2 * Math.PI, 18).map((t) => ({ x: 0.5 - 0.44 * Math.sin(t), y: 0.73 + 0.25 * Math.cos(t) }));
    tpls[8] = [resampleSingle(normalizePtsOnly(pts8_1), 36), resampleStrokes([normalizePtsOnly(s8_top), normalizePtsOnly(s8_bot)], 36)];

    const pts9_1 = ls(-Math.PI * 0.5, Math.PI * 1.5, 20).map((t) => ({ x: 0.50 + 0.38 * Math.cos(t), y: 0.30 + 0.26 * Math.sin(t) })).concat(
      ls(0, 1, 16).map((t) => ({ x: 0.88 - 0.05 * t, y: 0.30 + 0.66 * t }))
    );
    const pts9_2 = ls(-Math.PI * 0.5, Math.PI * 1.5, 20).map((t) => ({ x: 0.50 + 0.38 * Math.cos(t), y: 0.30 + 0.26 * Math.sin(t) })).concat(
      ls(0, 1, 10).map((t) => ({ x: 0.88, y: 0.30 + 0.58 * t })),
      ls(0, 1, 6).map((t) => ({ x: 0.88 - 0.35 * t, y: 0.90 + 0.08 * t }))
    );
    tpls[9] = [resampleSingle(normalizePtsOnly(pts9_1), 36), resampleSingle(normalizePtsOnly(pts9_2), 36)];

    return tpls;
  }

  const templates = buildTemplates();

  function extractFeatures(pts, strokes) {
    const firstPt = pts[0];
    const lastPt = pts[pts.length - 1];
    const closure = Math.hypot(firstPt.x - lastPt.x, firstPt.y - lastPt.y);

    let topLeft = 0, topRight = 0, midLeft = 0, midCenter = 0, midRight = 0, botLeft = 0, botRight = 0, botCenter = 0;
    const botDeep = [], topDeep = [];

    pts.forEach((p) => {
      if (p.x < 0.45 && p.y < 0.40) topLeft += 1;
      if (p.x > 0.55 && p.y < 0.40) topRight += 1;
      if (p.x < 0.35 && p.y >= 0.35 && p.y <= 0.65) midLeft += 1;
      if (p.x >= 0.35 && p.x <= 0.65 && p.y >= 0.35 && p.y <= 0.65) midCenter += 1;
      if (p.x > 0.65 && p.y >= 0.35 && p.y <= 0.65) midRight += 1;
      if (p.x < 0.45 && p.y > 0.65) botLeft += 1;
      if (p.x > 0.55 && p.y > 0.65) botRight += 1;
      if (p.x >= 0.35 && p.x <= 0.65 && p.y > 0.75) botCenter += 1;
      if (p.y > 0.82) botDeep.push(p);
      if (p.y < 0.20) topDeep.push(p);
    });

    const botMinX = botDeep.length > 0 ? Math.min(...botDeep.map((p) => p.x)) : 0.5;
    const botMaxX = botDeep.length > 0 ? Math.max(...botDeep.map((p) => p.x)) : 0.5;
    const botWidth = botDeep.length > 0 ? botMaxX - botMinX : 0;

    const topMinX = topDeep.length > 0 ? Math.min(...topDeep.map((p) => p.x)) : 0.5;
    const topMaxX = topDeep.length > 0 ? Math.max(...topDeep.map((p) => p.x)) : 0.5;
    const topWidth = topDeep.length > 0 ? topMaxX - topMinX : 0;

    const topRightArc = pts.filter((p) => p.x > 0.50 && p.y >= 0.12 && p.y <= 0.32).length;
    const topLeftStem = pts.filter((p) => p.x < 0.35 && p.y >= 0.15 && p.y <= 0.48).length;
    const midLeftCross = pts.filter((p) => p.x < 0.30 && p.y >= 0.48 && p.y <= 0.78).length;
    const botHalfLeft = pts.filter((p) => p.x < 0.35 && p.y > 0.55).length;

    const topBarPts = pts.filter((p) => p.y < 0.18);
    let hasTopBar = false;
    if (topBarPts.length >= 3) {
      const tbMinX = Math.min(...topBarPts.map((p) => p.x));
      const tbMaxX = Math.max(...topBarPts.map((p) => p.x));
      if (tbMinX < 0.35 && tbMaxX > 0.65) hasTopBar = true;
    }

    let has6BottomLoop = false;
    if (strokes.length === 1 && closure > 0.35) {
      const stemLimit = Math.max(1, Math.floor(pts.length * 0.6));
      let minDToStem = 1.0;
      for (let i = 0; i < stemLimit; i += 1) {
        const d = Math.hypot(lastPt.x - pts[i].x, lastPt.y - pts[i].y);
        if (d < minDToStem) minDToStem = d;
      }
      const hasDeepBot = pts.some((p) => p.y > 0.80);
      const hasRightSide = pts.some((p) => p.x > 0.60 && p.y > 0.45);
      if (minDToStem < 0.22 && hasDeepBot && hasRightSide) has6BottomLoop = true;
    }

    let isClosed = false;
    if (strokes.length === 1) {
      const s0 = strokes[0];
      if (Math.hypot(s0[0].x - s0[s0.length - 1].x, s0[0].y - s0[s0.length - 1].y) < 0.35) isClosed = true;
    } else if (strokes.length === 2) {
      const s0 = strokes[0], s1 = strokes[1];
      const c0 = Math.hypot(s0[0].x - s0[s0.length - 1].x, s0[0].y - s0[s0.length - 1].y);
      const c1 = Math.hypot(s1[0].x - s1[s1.length - 1].x, s1[0].y - s1[s1.length - 1].y);
      if (c0 < 0.35 && c1 < 0.35) isClosed = true;
    }

    return {
      firstPt, lastPt, closure, topLeft, topRight, midLeft, midCenter, midRight,
      botLeft, botRight, botCenter, botDeepCount: botDeep.length, botMinX, botMaxX,
      botWidth, topDeepCount: topDeep.length, topMinX, topMaxX, topWidth,
      topRightArc, topLeftStem, midLeftCross, botHalfLeft, hasTopBar, has6BottomLoop, isClosed
    };
  }

  function recognizeSingleDigitFromStrokes(strokes) {
    if (!strokes || strokes.length === 0) return null;
    const allPts = strokes.flat();
    if (allPts.length < 2) return null;

    const normInfo = normalizePoints(allPts);
    const { aspect, w, h } = normInfo;

    if (w < 10 && h < 10) return null;
    if (aspect > 1.6) return null;
    if (h >= 16 && aspect < 0.38) return 1;
    if (aspect < 0.20) return null;

    const normStrokes = strokes.map((s) =>
      s.map((p) => ({ x: (p.x - normInfo.minX) / normInfo.w, y: (p.y - normInfo.minY) / normInfo.h }))
    );

    let normTotalLen = 0;
    normStrokes.forEach((ns) => {
      for (let i = 0; i < ns.length - 1; i += 1) {
        normTotalLen += Math.hypot(ns[i + 1].x - ns[i].x, ns[i + 1].y - ns[i].y);
      }
    });
    if (normTotalLen > 5.2) return null;

    const resampled = resampleStrokes(normStrokes, 36);
    const feat = extractFeatures(resampled, normStrokes);
    const scores = {};

    for (let d = 0; d <= 9; d += 1) {
      const variants = templates[d] || [];
      let bestDScore = Infinity;

      for (let v = 0; v < variants.length; v += 1) {
        let dist = pointCloudDist(resampled, variants[v]);

        if (d === 0) {
          dist += feat.isClosed ? -0.05 : 0.25;
          dist += feat.midCenter <= 1 ? -0.03 : 0.25;
          dist += (feat.topWidth > 0.50 && feat.botWidth > 0.50) ? -0.03 : 0.15;
        } else if (d === 1) {
          dist += aspect < 0.42 ? -0.08 : 0.30;
        } else if (d === 2) {
          if (feat.isClosed) dist += 0.30;
          if (feat.lastPt.x < 0.45 || feat.lastPt.y < 0.65) dist += 0.20;
          dist += (feat.botDeepCount >= 3 && feat.botMinX < 0.35 && feat.botMaxX > 0.65) ? -0.05 : 0.20;
          if (feat.botLeft < 2) dist += 0.18;
        } else if (d === 3) {
          if (feat.isClosed) dist += 0.30;
          if (feat.midLeft >= 3) dist += 0.25;
          else if (feat.midLeft <= 1) dist -= 0.04;
          if (feat.topLeftStem >= 3) dist += 0.25;
          dist += feat.lastPt.x < 0.60 ? -0.03 : 0.15;
          if (feat.topRight >= 2 && feat.botRight >= 2) dist -= 0.03;
        } else if (d === 4) {
          dist += feat.midLeftCross >= 2 ? -0.06 : 0.25;
          if (feat.botDeepCount > 0 && feat.botMinX > 0.45) dist -= 0.04;
          else if (feat.botDeepCount > 0 && feat.botMinX < 0.35) dist += 0.25;
          if (feat.isClosed) dist += 0.25;
          if (feat.botRight >= 2) dist -= 0.03;
        } else if (d === 5) {
          dist += feat.topLeftStem >= 2 ? -0.04 : 0.20;
          dist += feat.topRightArc === 0 ? -0.04 : 0.25;
          if (feat.has6BottomLoop) dist += 0.35;
          if (!feat.hasTopBar && feat.botRight >= 2 && feat.midLeft >= 2) dist += 0.25;
          if (feat.isClosed) dist += 0.30;
          if (feat.botRight === 0) dist += 0.20;
        } else if (d === 6) {
          if (strokes.length > 1) dist += 0.20;
          if (feat.has6BottomLoop) dist -= 0.08;
          dist += (feat.botLeft >= 2 && feat.botRight >= 2) ? -0.05 : 0.25;
          dist += feat.botDeepCount >= 3 ? -0.03 : 0.20;
          if (feat.isClosed) dist += 0.25;
          if (!feat.has6BottomLoop && feat.lastPt.y > 0.82 && feat.lastPt.x < 0.40) dist += 0.25;
        } else if (d === 7) {
          dist += feat.topWidth > 0.55 ? -0.05 : 0.25;
          dist += feat.botRight <= 1 ? -0.06 : 0.30;
          dist += (feat.botDeepCount > 0 && feat.botMaxX < 0.65) ? -0.04 : 0.20;
        } else if (d === 8) {
          if (!feat.isClosed && feat.closure > 0.45) dist += 0.30;
          else if (feat.isClosed) dist -= 0.04;
          dist += feat.midCenter >= 2 ? -0.03 : 0.25;
          dist += feat.topRightArc >= 2 ? -0.03 : 0.25;
          dist += feat.midLeft >= 2 ? -0.03 : 0.25;
          if (feat.topWidth < 0.45) dist += 0.25;
        } else if (d === 9) {
          dist += feat.botRight >= 2 ? -0.05 : 0.35;
          dist += feat.botHalfLeft <= 1 ? -0.06 : 0.35;
          dist += feat.topWidth > 0.50 ? -0.04 : 0.20;
          if (feat.topLeft >= 2 && feat.topRight >= 2) dist -= 0.03;
        }

        if (dist < bestDScore) bestDScore = dist;
      }
      scores[d] = bestDScore;
    }

    const sortedScores = Object.entries(scores)
      .map(([digit, s]) => ({ digit: Number(digit), score: s }))
      .sort((a, b) => a.score - b.score);

    const best = sortedScores[0];
    const second = sortedScores.length > 1 ? sortedScores[1] : { score: Infinity };

    if (best.score > 0.15) return null;
    if (best.score > 0.10 && (second.score - best.score) < 0.02) return null;
    return best.digit;
  }

  function recognizeStrokes(strokes) {
    if (!strokes || strokes.length === 0) return null;
    const validStrokes = strokes.filter((s) => {
      if (!s || s.length < 2) return false;
      let len = 0;
      for (let i = 0; i < s.length - 1; i += 1) {
        len += Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y);
      }
      return len > 5;
    });
    if (validStrokes.length === 0) return null;
    return recognizeSingleDigitFromStrokes(validStrokes);
  }

  return { recognizeStrokes };
})();

function recognizeBoxStrokes(strokes) {
  if (!strokes || strokes.length === 0) return null;
  if (mnistCNN.isAvailable()) {
    const res = mnistCNN.predictDigit(strokes);
    if (res !== null) return res.digit;
  }
  return recognizer.recognizeStrokes(strokes);
}

// =========================================================
// Eraser Tool Helpers
// =========================================================
function setEraserMode(enabled) {
  eraserMode = Boolean(enabled);
  if (eraserBtnEl) {
    eraserBtnEl.classList.toggle('eraser-btn-active', eraserMode);
    eraserBtnEl.setAttribute('aria-pressed', eraserMode ? 'true' : 'false');
    eraserBtnEl.title = eraserMode ? 'Eraser ON (tap to switch back to pen)' : 'Eraser';
  }
  if (subtractionBoardEl) {
    subtractionBoardEl.classList.toggle('eraser-mode', eraserMode);
  }
}

function toggleEraser() {
  if (phase !== 'AWAITING_ANSWER') return;
  setEraserMode(!eraserMode);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function eraseStrokesAt(box, pt, radius = ERASER_RADIUS) {
  if (!box.strokes || box.strokes.length === 0) return false;
  const nextStrokes = [];
  let changed = false;

  for (const stroke of box.strokes) {
    let current = [];
    for (let i = 0; i < stroke.length; i += 1) {
      const p = stroke[i];
      const hitPoint = Math.hypot(p.x - pt.x, p.y - pt.y) <= radius;
      const hitSeg = i > 0
        && distToSegment(pt.x, pt.y, stroke[i - 1].x, stroke[i - 1].y, p.x, p.y) <= radius;

      if (hitPoint || hitSeg) {
        changed = true;
        if (current.length >= 2) {
          nextStrokes.push(current);
        }
        current = [];
      } else {
        current.push(p);
      }
    }
    if (current.length >= 2) {
      nextStrokes.push(current);
    }
  }

  if (changed) {
    box.strokes = nextStrokes;
  }
  return changed;
}

function drawEraserRing(box, pt) {
  if (!box || !box.ctx || !pt) return;
  box.ctx.save();
  box.ctx.beginPath();
  box.ctx.arc(pt.x, pt.y, ERASER_RADIUS, 0, Math.PI * 2);
  box.ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
  box.ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
  box.ctx.lineWidth = 2;
  box.ctx.fill();
  box.ctx.stroke();
  box.ctx.restore();
}

// =========================================================
// Canvas Factory for Unified Scratch Area & Answer Row
// =========================================================
function getCanvasPoint(box, e) {
  const rect = box.canvasEl.getBoundingClientRect();
  const scaleX = rect.width ? (box.cssWidth / rect.width) : 1;
  const scaleY = rect.height ? (box.cssHeight / rect.height) : 1;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
    t: performance.now()
  };
}

function createWritingBox(place, isScratch, existingSlotEl = null) {
  const slotEl = existingSlotEl || document.createElement('div');
  if (!existingSlotEl) {
    slotEl.className = isScratch ? 'scratch-area-slot' : 'digit-canvas-slot';
    slotEl.dataset.place = place;
  }

  let readPill = null;
  let readEl = null;

  if (!isScratch) {
    const slotHeader = document.createElement('div');
    slotHeader.className = 'digit-slot-header select-none';

    readPill = document.createElement('div');
    readPill.className = 'digit-read-pill flex items-center justify-center bg-slate-900/80 min-w-[28px] h-7 px-2 rounded-full border border-slate-600/80 shadow-sm backdrop-blur-sm';
    readPill.title = `${place} digit read`;

    readEl = document.createElement('span');
    readEl.className = 'text-sm md:text-base font-black text-sky-400 leading-none';
    readEl.textContent = '—';
    readPill.appendChild(readEl);

    slotHeader.appendChild(readPill);
    slotEl.appendChild(slotHeader);
  }

  const canvasEl = document.createElement('canvas');
  canvasEl.className = isScratch
    ? 'write-canvas scratch-write-canvas cursor-crosshair'
    : 'write-canvas relative z-10 w-full h-full cursor-crosshair';

  slotEl.appendChild(canvasEl);

  // Orange ink at 50% canvas opacity for scratch area; sky-blue for answer row; identical 3.75 stroke width
  const strokeColor = isScratch ? '#f97316' : '#38bdf8';
  const strokeGlow = isScratch ? 'rgba(249, 115, 22, 0.35)' : 'rgba(56, 189, 248, 0.45)';
  const lineWidth = 3.75;

  const box = {
    place,
    isScratch,
    slotEl,
    canvasEl,
    ctx: canvasEl.getContext('2d'),
    readPill,
    readEl,
    strokeColor,
    strokeGlow,
    lineWidth,
    strokes: [],
    currentStroke: [],
    isDrawing: false,
    erasingInStroke: false,
    eraserChanged: false,
    activePenId: null,
    cssWidth: isScratch ? 240 : 160,
    cssHeight: isScratch ? 280 : 160,
    recognizedDigit: ''
  };

  canvasEl.addEventListener('pointerdown', (e) => {
    if (phase !== 'AWAITING_ANSWER') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (e.pointerType === 'pen') {
      box.activePenId = e.pointerId;
    } else if (box.activePenId !== null && e.pointerType === 'touch') {
      return;
    }

    e.preventDefault();
    try {
      canvasEl.setPointerCapture(e.pointerId);
    } catch {
      // Fallback
    }

    box.isDrawing = true;
    const pt = getCanvasPoint(box, e);

    if (eraserMode) {
      box.erasingInStroke = true;
      box.eraserChanged = eraseStrokesAt(box, pt);
      redrawBox(box);
      drawEraserRing(box, pt);
      return;
    }

    box.erasingInStroke = false;
    box.eraserChanged = false;
    box.currentStroke = [pt];

    if (box.ctx) {
      box.ctx.beginPath();
      box.ctx.arc(pt.x, pt.y, box.lineWidth / 2.2, 0, Math.PI * 2);
      box.ctx.fillStyle = box.strokeColor;
      box.ctx.fill();
    }
  });

  canvasEl.addEventListener('pointermove', (e) => {
    if (!box.isDrawing) return;
    if (box.activePenId !== null && e.pointerType === 'touch') return;

    e.preventDefault();
    const pt = getCanvasPoint(box, e);

    if (box.erasingInStroke) {
      if (eraseStrokesAt(box, pt)) {
        box.eraserChanged = true;
      }
      redrawBox(box);
      drawEraserRing(box, pt);
      return;
    }

    box.currentStroke.push(pt);

    if (box.ctx && box.currentStroke.length >= 2) {
      const p1 = box.currentStroke[box.currentStroke.length - 2];
      const p2 = box.currentStroke[box.currentStroke.length - 1];

      box.ctx.beginPath();
      box.ctx.strokeStyle = box.strokeColor;
      box.ctx.lineWidth = box.lineWidth;
      box.ctx.lineCap = 'round';
      box.ctx.lineJoin = 'round';
      box.ctx.shadowColor = box.strokeGlow;
      box.ctx.shadowBlur = 4;

      box.ctx.moveTo(p1.x, p1.y);
      box.ctx.lineTo(p2.x, p2.y);
      box.ctx.stroke();
    }
  });

  const finishStroke = (e) => {
    if (!box.isDrawing) return;
    if (e.pointerId === box.activePenId) {
      box.activePenId = null;
    }

    box.isDrawing = false;
    try {
      canvasEl.releasePointerCapture(e.pointerId);
    } catch {
      // Fallback
    }

    if (box.erasingInStroke) {
      box.erasingInStroke = false;
      redrawBox(box);
      if (box.eraserChanged && !box.isScratch) {
        evaluateBox(box);
      }
      box.eraserChanged = false;
      return;
    }

    if (box.currentStroke.length >= 2) {
      box.strokes.push(box.currentStroke);
      box.currentStroke = [];
      if (!box.isScratch) {
        evaluateBox(box);
      }
    } else {
      box.currentStroke = [];
    }
  };

  canvasEl.addEventListener('pointerup', finishStroke);
  canvasEl.addEventListener('pointercancel', finishStroke);

  return box;
}

function initCanvases() {
  if (borrowRowEl) {
    borrowRowEl.innerHTML = '';
    PLACES.forEach((p) => {
      const slotEl = document.createElement('div');
      slotEl.className = 'borrow-slot';
      slotEl.dataset.place = p;

      const wm = document.createElement('div');
      wm.className = 'to-watermark';
      wm.setAttribute('aria-hidden', 'true');
      wm.textContent = p;
      slotEl.appendChild(wm);

      borrowRowEl.appendChild(slotEl);
    });
  }

  // Unified writable scratch canvas spanning the entire grid above the blue answer lines
  if (scratchAreaEl) {
    scratchAreaEl.querySelectorAll(':scope > canvas.write-canvas').forEach((el) => el.remove());
    scratchBox = createWritingBox('SCRATCH', true, scratchAreaEl);
  } else {
    scratchBox = null;
  }

  if (answerAreaEl) {
    answerAreaEl.innerHTML = '';
    answerBoxes = PLACES.map((p) => {
      const box = createWritingBox(p, false);
      answerAreaEl.appendChild(box.slotEl);
      return box;
    });
  }

  resizeAllCanvases();
  window.addEventListener('resize', () => resizeAllCanvases());
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => resizeAllCanvases());
    if (scratchAreaEl) ro.observe(scratchAreaEl);
    if (answerAreaEl) ro.observe(answerAreaEl);
  }
}

function resizeBoxCanvas(box) {
  if (!box || !box.canvasEl || !box.ctx) return;
  // Measure un-transformed CSS layout dimensions so animations (e.g. boardPopIn scale(0.96)) never skew stroke scaling
  const layoutW = box.canvasEl.clientWidth;
  const layoutH = box.canvasEl.clientHeight;
  let cssW = layoutW;
  let cssH = layoutH;
  if (!cssW || !cssH) {
    const rect = box.canvasEl.getBoundingClientRect();
    cssW = rect.width;
    cssH = rect.height;
  }
  box.cssWidth = cssW || (box.isScratch ? 240 : 160);
  box.cssHeight = cssH || (box.isScratch ? 280 : 160);

  const dpr = window.devicePixelRatio || 1;
  const backingW = Math.max(1, Math.round(box.cssWidth * dpr));
  const backingH = Math.max(1, Math.round(box.cssHeight * dpr));
  if (box.canvasEl.width !== backingW || box.canvasEl.height !== backingH) {
    box.canvasEl.width = backingW;
    box.canvasEl.height = backingH;
  }

  box.ctx.setTransform(backingW / box.cssWidth, 0, 0, backingH / box.cssHeight, 0, 0);

  redrawBox(box);
}

function resizeAllCanvases() {
  if (scratchBox) resizeBoxCanvas(scratchBox);
  answerBoxes.forEach(resizeBoxCanvas);
}

function redrawBox(box) {
  if (!box || !box.ctx) return;
  box.ctx.clearRect(0, 0, box.cssWidth, box.cssHeight);
  if (box.strokes.length === 0) return;

  box.ctx.strokeStyle = box.strokeColor;
  box.ctx.lineWidth = box.lineWidth;
  box.ctx.lineCap = 'round';
  box.ctx.lineJoin = 'round';
  box.ctx.shadowColor = box.strokeGlow;
  box.ctx.shadowBlur = 4;

  box.strokes.forEach((stroke) => {
    if (stroke.length < 2) return;
    box.ctx.beginPath();
    box.ctx.moveTo(stroke[0].x, stroke[0].y);
    for (let i = 1; i < stroke.length; i += 1) {
      box.ctx.lineTo(stroke[i].x, stroke[i].y);
    }
    box.ctx.stroke();
  });
}

function updateBoxReadUI(box) {
  if (box.isScratch || !box.readEl) return;
  box.readEl.textContent = box.recognizedDigit !== '' ? box.recognizedDigit : '—';
}

function evaluateBox(box) {
  if (phase !== 'AWAITING_ANSWER' || box.isScratch) return;
  if (box.strokes.length === 0) {
    box.recognizedDigit = '';
    updateBoxReadUI(box);
    return;
  }
  const digit = recognizeBoxStrokes(box.strokes);
  box.recognizedDigit = digit !== null ? String(digit) : '';
  updateBoxReadUI(box);
  clearAnswerFeedback();
}

function clearAllCanvases() {
  clearAnswerFeedback();
  (scratchBox ? [scratchBox, ...answerBoxes] : [...answerBoxes]).forEach((box) => {
    box.strokes = [];
    box.currentStroke = [];
    box.isDrawing = false;
    box.erasingInStroke = false;
    box.eraserChanged = false;
    box.recognizedDigit = '';
    if (box.ctx) {
      box.ctx.clearRect(0, 0, box.cssWidth, box.cssHeight);
    }
    updateBoxReadUI(box);
  });
}

function clearAnswerFeedback() {
  if (answerAreaEl) {
    answerAreaEl.classList.remove('canvas-success', 'canvas-shake');
  }
}

function setAnswerFeedback(stateClass) {
  if (!answerAreaEl) return;
  answerAreaEl.classList.remove('canvas-success', 'canvas-shake');
  if (stateClass) {
    answerAreaEl.classList.add(stateClass);
  }
}

function nudgeAnswerRequired() {
  if (!answerAreaEl) return;
  answerAreaEl.classList.remove('canvas-shake');
  void answerAreaEl.offsetWidth;
  answerAreaEl.classList.add('canvas-shake');
  setTimeout(() => {
    if (answerAreaEl && phase === 'AWAITING_ANSWER') {
      answerAreaEl.classList.remove('canvas-shake');
    }
  }, 380);
}

// =========================================================
// Game Flow
// =========================================================
function clearPendingNextTimer() {
  if (nextPromptTimer !== null) {
    clearTimeout(nextPromptTimer);
    nextPromptTimer = null;
  }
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
  if (phase === 'GAME_OVER') return;
  phase = 'AWAITING_NEXT';
  updateControlsUI();

  if (nextBtnEl) {
    nextBtnEl.classList.remove('hidden');
    nextBtnEl.style.display = 'inline-flex';
    nextBtnEl.style.animation = 'none';
    void nextBtnEl.offsetWidth;
    nextBtnEl.style.animation = 'overlayPopIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
    nextBtnEl.textContent = (currentRound >= settings.totalRounds) ? 'See Results 🎉' : 'Next ➡️';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.add('scoreboard-active-tap');
  }
}

function updateLevelButtonsUI() {
  [1, 2, 3, 4, 5].forEach((lvl) => {
    const btn = document.getElementById(`lvl-btn-${lvl}`);
    if (!btn) return;
    if (settings.level === lvl) {
      btn.className = 'px-2 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer bg-indigo-600 text-white shadow-md flex items-center justify-center';
    } else {
      btn.className = 'px-2 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs md:text-sm font-extrabold transition-all cursor-pointer text-slate-300 hover:text-white flex items-center justify-center';
    }
  });
}

function switchLevel(lvl) {
  if (![1, 2, 3, 4, 5].includes(lvl)) return;
  settings.level = lvl;
  pendingLevel = lvl;
  saveSettings();
  startGame();
}

function startGame() {
  clearPendingNextTimer();
  hideNextOverlay();

  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();

  currentRound = 0;
  reviewIndex = 0;
  stepResults = [];
  stepLogs = [];
  lastProblemKey = '';
  roundProblems = buildRoundProblems(settings.level, settings.borrowMode, settings.totalRounds);

  updateLevelButtonsUI();
  updateScoreboardUI();
  window._subtractionCloudTracker = window._subtractionCloudTracker || window.CloudSync?.createSessionTracker('subtraction') || null;
  window._subtractionCloudTracker?.startSession();
  loadNextRound();
}

function loadNextRound() {
  clearPendingNextTimer();
  hideNextOverlay();

  currentRound += 1;
  window._subtractionCloudTracker?.markRoundStart();
  const prob = roundProblems[currentRound - 1] || generateProblemForSubLevel(settings.level === 5 ? randomInt(1, 4) : settings.level, settings.borrowMode);
  currentA = prob.a;
  currentB = prob.b;
  currentDiff = prob.diff;
  phase = 'AWAITING_ANSWER';
  setEraserMode(false);

  renderProblem(currentA, currentB, true);
  clearAllCanvases();
  numberLineCtrl?.restoreForNextQuestion();
  updateScoreboardUI();
  updateControlsUI();

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => resizeAllCanvases());
  }
}

function renderProblem(a, b, animate = true) {
  const d1 = splitDigits(a);
  const d2 = splitDigits(b);

  PLACES.forEach((p) => {
    if (num1Els[p]) num1Els[p].textContent = d1[p];
    if (num2Els[p]) num2Els[p].textContent = d2[p];
  });

  if (subtractionBoardEl && animate) {
    subtractionBoardEl.classList.remove('card-enter');
    void subtractionBoardEl.offsetWidth;
    subtractionBoardEl.classList.add('card-enter');
  }

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `Round ${currentRound} of ${settings.totalRounds}`;
  }
}

function updateControlsUI() {
  const canWrite = phase === 'AWAITING_ANSWER';
  if (canvasSubmitBtnEl) canvasSubmitBtnEl.disabled = !canWrite;
  if (eraserBtnEl) eraserBtnEl.disabled = !canWrite;
  if (!canWrite && eraserMode) setEraserMode(false);
  if (answerAreaEl) {
    answerAreaEl.classList.toggle('answer-active', canWrite);
  }

  if (turnPromptEl && phase === 'AWAITING_ANSWER') {
    turnPromptEl.className = 'absolute inset-0 text-sm md:text-base font-extrabold text-indigo-200/90 text-center select-none flex items-center justify-center pointer-events-none';
    turnPromptEl.textContent = '';
  }
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  if (settings.totalRounds <= 15) {
    for (let i = 0; i < settings.totalRounds; i += 1) {
      const marker = document.createElement('span');
      if (i < stepResults.length) {
        marker.innerText = stepResults[i] ? '✅' : '❌';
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
            if (phase === 'REVIEW') renderReviewStep(i);
            else enterReviewMode(i);
          };
        }
      } else {
        marker.innerText = '⚪';
        marker.style.opacity = (i === stepResults.length && phase !== 'GAME_OVER' && phase !== 'REVIEW') ? '0.75' : '0.3';
      }
      scoreboardEl.appendChild(marker);
    }
  } else {
    const correctCount = stepResults.filter(Boolean).length;
    const wrongCount = stepResults.length - correctCount;
    scoreboardEl.innerHTML = `
      <span class="text-sm font-black text-indigo-200">Round: ${stepResults.length} / ${settings.totalRounds}</span>
      <span class="text-slate-500">•</span>
      <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
      <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
    `;
  }
}

function handleNextButtonTap() {
  if (phase !== 'AWAITING_NEXT') return;
  if (currentRound >= settings.totalRounds) {
    endGame();
  } else {
    loadNextRound();
  }
}

function handleScoreboardTap() {
  handleNextButtonTap();
}

// Validate Answer strictly by place value (T, O)
function checkPlaceValueAnswer(answerDigits, expectedDiff) {
  const [t, o] = answerDigits;
  const exp = splitDigits(expectedDiff); // { T: ''|'1'..'9', O: '0'..'9' }
  const expT = exp.T === '' ? 0 : Number(exp.T);
  const expO = Number(exp.O);

  const gotO = o === '' ? null : Number(o);
  const gotT = t === '' ? null : Number(t);

  const oOk = gotO !== null && gotO === expO;
  const tOk = exp.T === '' ? (gotT === null || gotT === 0) : (gotT !== null && gotT === expT);

  const isCorrect = oOk && tOk;

  const readStr = answerDigits.map((d) => (d === '' ? '' : d)).join('');
  const numericRead = Number(readStr);
  const placeAligned = isCorrect || (o !== '' && (exp.T === '' || t !== ''));
  const placeMismatch = !isCorrect && o === '' && t !== '';

  return {
    isCorrect,
    displayRead: placeAligned ? String(numericRead) : answerDigits.map((d) => d || '_').join(' '),
    placeMismatch
  };
}

function submitAnswer() {
  if (phase !== 'AWAITING_ANSWER') return;

  // Ensure any strokes that haven't been evaluated are read
  answerBoxes.forEach((box) => {
    if (box.recognizedDigit === '' && box.strokes.length > 0) {
      evaluateBox(box);
    }
  });

  const answerDigits = answerBoxes.map((b) => b.recognizedDigit);
  if (answerDigits.every((d) => d === '')) {
    nudgeAnswerRequired();
    return;
  }

  phase = 'TRANSITIONING';
  updateControlsUI();

  const check = checkPlaceValueAnswer(answerDigits, currentDiff);
  stepResults.push(check.isCorrect);
  window._subtractionCloudTracker?.recordRound({
    round: currentRound,
    a: currentA,
    b: currentB,
    expected: currentDiff,
    correct: check.isCorrect
  });
  stepLogs.push({
    round: currentRound,
    a: currentA,
    b: currentB,
    expected: currentDiff,
    entered: check.displayRead,
    isCorrect: check.isCorrect,
    placeMismatch: check.placeMismatch,
    answerDigits: answerBoxes.map((b) => b.recognizedDigit),
    answerStrokes: answerBoxes.map((b) => b.strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y })))),
    scratchStrokes: scratchBox ? scratchBox.strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y }))) : []
  });

  setAnswerFeedback(check.isCorrect ? 'canvas-success' : 'canvas-shake');
  numberLineCtrl?.hideForResult();

  if (turnPromptEl) {
    turnPromptEl.className = 'absolute inset-0 text-center select-none flex items-center justify-center pointer-events-none';
    if (check.isCorrect) {
      turnPromptEl.innerHTML = `<span class="feedback-pill feedback-pill--correct">✓ ${currentA} − ${currentB} = ${currentDiff}</span>`;
    } else if (check.placeMismatch) {
      turnPromptEl.innerHTML = `<span class="feedback-pill feedback-pill--wrong">✗ Align under O, T • Answer is ${currentDiff}</span>`;
    } else {
      turnPromptEl.innerHTML = `<span class="feedback-pill feedback-pill--wrong">✗ Read ${check.displayRead} • Answer is ${currentDiff}</span>`;
    }
  }

  showEmojiFeedback(check.isCorrect);
  updateScoreboardUI();

  clearPendingNextTimer();
  nextPromptTimer = setTimeout(() => {
    nextPromptTimer = null;
    showNextOverlay();
  }, 450);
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
  setTimeout(() => emoji.remove(), 2000);
}

// =========================================================
// Review Mode & Game Over Score Card
// =========================================================
function enterReviewMode(startIdx = 0) {
  if (!stepLogs.length) return;
  const modal = document.getElementById('game-over-modal');
  if (modal) modal.remove();
  phase = 'REVIEW';
  reviewIndex = Math.max(0, Math.min(startIdx, stepLogs.length - 1));
  updateControlsUI();
  renderReviewStep(reviewIndex);
}

function exitReviewMode() {
  const bar = document.getElementById('review-bar');
  if (bar) bar.remove();
  endGame();
}

function renderReviewStep(idx) {
  const entry = stepLogs[idx];
  if (!entry) return;
  reviewIndex = idx;
  currentRound = entry.round;

  renderProblem(entry.a, entry.b, false);
  setAnswerFeedback(entry.isCorrect ? 'canvas-success' : 'canvas-shake');
  resizeAllCanvases();

  // Restore unified scratch strokes
  if (scratchBox) {
    const strokesForBox = Array.isArray(entry.scratchStrokes) ? entry.scratchStrokes : [];
    scratchBox.strokes = strokesForBox.map((s) => s.map((p) => ({ x: p.x, y: p.y })));
    scratchBox.currentStroke = [];
    scratchBox.recognizedDigit = '';
    redrawBox(scratchBox);
  }

  // Restore answer row strokes
  answerBoxes.forEach((box, boxIdx) => {
    const strokesForBox = Array.isArray(entry.answerStrokes?.[boxIdx]) ? entry.answerStrokes[boxIdx] : [];
    box.strokes = strokesForBox.map((s) => s.map((p) => ({ x: p.x, y: p.y })));
    box.currentStroke = [];
    box.recognizedDigit = entry.answerDigits?.[boxIdx] || '';
    updateBoxReadUI(box);
    redrawBox(box);
  });

  updateControlsUI();
  numberLineCtrl?.hideForResult();

  if (turnPromptEl) {
    turnPromptEl.className = 'absolute inset-0 text-center select-none flex items-center justify-center pointer-events-none';
    turnPromptEl.innerHTML = entry.isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ ${entry.a} − ${entry.b} = ${entry.expected}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Read ${entry.entered} • Answer is ${entry.expected}</span>`;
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
    <button type="button" onclick="renderReviewStep(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
    <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
      <span class="text-indigo-300 font-black">Round ${entry.round}:</span>
      <span class="${ansColor}">You: <b>${entry.entered}</b></span>
      <span class="text-slate-400 mx-1">•</span>
      <span class="text-emerald-300">Answer: <b>${entry.expected}</b></span>
    </div>
    <button type="button" onclick="renderReviewStep(${idx + 1})" ${idx >= stepLogs.length - 1 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
    <button type="button" onclick="exitReviewMode()"
      class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
  `;

  updateScoreboardUI();
}

function closeScoreCardModal() {
  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();
}
window.closeScoreCardModal = closeScoreCardModal;

function endGame() {
  clearPendingNextTimer();
  hideNextOverlay();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();
  phase = 'GAME_OVER';
  numberLineCtrl?.hideForResult();
  updateControlsUI();
  updateScoreboardUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = stepResults.filter(Boolean).length;
  const total = settings.totalRounds;
  const title = score >= Math.ceil(total * 0.8) ? '🎉 Amazing Job!' : '🎉 Round Complete!';

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

  modal.innerHTML = `
    <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-80 md:w-96 animate-popIn">
      <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
        class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
      <div class="text-3xl md:text-4xl font-black text-white mb-2 pr-8">${title}</div>
      <div class="text-sm md:text-base text-indigo-200 font-bold mb-2">Level ${settings.level} Subtraction</div>
      <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-6">Score: ${score} / ${total}</div>
      <div class="flex flex-col gap-3">
        <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Review 🔍</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  if (window._subtractionCloudTracker && stepResults.length > 0) {
    const syncPromise = window._subtractionCloudTracker.finishSession({
      levelLabel: `Level ${settings.level} (${settings.borrowMode})`,
      modeKey: `L${settings.level}_${settings.borrowMode}_${settings.totalRounds}r`,
      config: { ...settings },
      score,
      totalRounds: total
    });
    window.CloudSync?.appendScoreCardStats(modal, syncPromise, 0);
  }
}

// =========================================================
// Settings Modal Handlers
// =========================================================
function openSettingsModal() {
  pendingLevel = settings.level;
  pendingBorrowMode = settings.borrowMode;
  pendingRounds = settings.totalRounds;
  if (roundsInputEl) roundsInputEl.value = String(pendingRounds);
  updateSettingsUI();
  if (settingsModalEl) settingsModalEl.classList.remove('hidden');
}

function closeSettingsModal() {
  if (settingsModalEl) settingsModalEl.classList.add('hidden');
}

function selectLevelSetting(lvl) {
  pendingLevel = lvl;
  updateSettingsUI();
}

function selectBorrowSetting(mode) {
  pendingBorrowMode = mode;
  updateSettingsUI();
}

function updateSettingsUI() {
  [1, 2, 3, 4, 5].forEach((lvl) => {
    const btn = document.getElementById(`opt-lvl-${lvl}`);
    if (btn) btn.classList.toggle('setting-pill-active', pendingLevel === lvl);
  });

  const supportsBorrowToggle = pendingLevel >= 3;
  const borrowGroupEl = document.getElementById('borrow-setting-group');
  if (borrowGroupEl) {
    borrowGroupEl.classList.toggle('opacity-40', !supportsBorrowToggle);
    borrowGroupEl.classList.toggle('pointer-events-none', !supportsBorrowToggle);
  }

  ['mixed', 'borrow', 'none'].forEach((mode) => {
    const btn = document.getElementById(`opt-borrow-${mode}`);
    if (btn) btn.classList.toggle('setting-pill-active', pendingBorrowMode === mode);
  });

  const parsedRounds = roundsInputEl ? parseInt(roundsInputEl.value, 10) : pendingRounds;
  const safeRounds = (!Number.isNaN(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 30) ? parsedRounds : 10;

  if (settingsHintEl) {
    const levelDescriptions = {
      1: 'Single-digit subtraction (e.g. 8 − 3)',
      2: '2-digit subtraction without borrowing (e.g. 68 − 25)',
      3: '2-digit minus 1-digit with or without borrowing (e.g. 42 − 7)',
      4: '2-digit minus 2-digit with or without borrowing (e.g. 52 − 27)',
      5: 'Random mix of Levels 1–4'
    };
    const lvlDesc = levelDescriptions[pendingLevel] || levelDescriptions[1];
    const borrowDesc = !supportsBorrowToggle
      ? 'No borrowing in this level. Includes at least 1 same-number or − 0 question.'
      : pendingBorrowMode === 'borrow'
        ? 'With borrowing on normal rounds, plus at least 1 same-number or − 0 question.'
        : pendingBorrowMode === 'none'
          ? 'No borrowing required. Includes at least 1 same-number or − 0 question.'
          : 'Mix of simple & borrowing subtractions, plus at least 1 same-number or − 0 question.';
    settingsHintEl.innerHTML = `➖ <b>Level ${pendingLevel}</b>: ${lvlDesc} • <b>${safeRounds}</b> rounds.<br>${borrowDesc}`;
  }
}

function saveAndApplySettings() {
  let rawRounds = roundsInputEl ? parseInt(roundsInputEl.value, 10) : 10;
  if (Number.isNaN(rawRounds) || rawRounds < 1) rawRounds = 10;
  if (rawRounds > 30) rawRounds = 30;

  settings.level = pendingLevel;
  settings.borrowMode = pendingBorrowMode;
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
    if (e.target === settingsModalEl) closeSettingsModal();
  });
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSettingsModal();
    return;
  }
  if (e.key === 'Enter') {
    if (phase === 'AWAITING_ANSWER') submitAnswer();
    else if (phase === 'AWAITING_NEXT') handleNextButtonTap();
  } else if (e.key === 'ArrowRight') {
    if (phase === 'AWAITING_NEXT') handleNextButtonTap();
  }
});

// Initialize on load
window.onload = () => {
  loadSettings();
  applyToGridUI();
  initNumberLine();
  initCanvases();
  mnistCNN.init();
  startGame();
  window.CloudSync?.loadSettings('subtraction', (remote) => {
    if (!remote || stepResults.length > 0 || phase === 'GAME_OVER') return;
    let changed = false;
    if ([1, 2, 3, 4, 5].includes(remote.level) && settings.level !== remote.level) { settings.level = remote.level; changed = true; }
    if (['mixed', 'borrow', 'none'].includes(remote.borrowMode) && settings.borrowMode !== remote.borrowMode) { settings.borrowMode = remote.borrowMode; changed = true; }
    if (remote.totalRounds >= 1 && remote.totalRounds <= 30 && settings.totalRounds !== remote.totalRounds) { settings.totalRounds = remote.totalRounds; changed = true; }
    if (typeof remote.showNumberLine === 'boolean') {
      settings.showNumberLine = remote.showNumberLine;
      numberLineCtrl?.setUserVisible(settings.showNumberLine);
    }
    if (typeof remote.showToGrid === 'boolean') {
      settings.showToGrid = remote.showToGrid;
      applyToGridUI();
    }
    pendingLevel = settings.level;
    pendingBorrowMode = settings.borrowMode;
    pendingRounds = settings.totalRounds;
    persistLocalSettings();
    if (changed) startGame();
  });
};
