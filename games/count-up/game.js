// Count Up Game — Counting 0 to 1000 with Handwriting Recognition
// Harmonized with Swap n Add & Greater or Lesser Design System

const settings = {
  mode: 'numbers',   // 'numbers': Count Up Numbers | 'names': Count Up Number Name (notebook + adult grade)
  digits: 1,         // 1 (0..10), 2 (0..100), 3 (0..1000)
  seriesLength: 10,  // Default 10
  difficulty: 'easy', // 'easy', 'medium', 'hard'
  showNumberName: true
};

let pendingMode = 'numbers';
let pendingDigits = 1;
let pendingSeriesLength = 10;
let pendingDifficulty = 'easy';
let pendingShowNumberName = true;

// Game Session State
let startNumber = 0;
let currentStep = 0;      // 0 = initial anchor number; 1..seriesLength = child answers
let phase = 'AWAITING_NEXT'; // 'AWAITING_NEXT' | 'AWAITING_ANSWER' | 'TRANSITIONING' | 'GAME_OVER'
let visibleIndices = new Set();
let stepResults = [];     // Array of true/false for steps 1..seriesLength
let stepLogs = [];        // Detailed logs for end-of-game review
let trailHistory = [];    // Past steps pushed upward as numbers advance
let recognizedAnswer = '';
let activeBoxCount = 2;
let nextPromptTimer = null;
let reviewIndex = 0;

// DOM Elements
const scoreboardEl = document.getElementById('scoreboard');
const stepBadgeEl = document.getElementById('step-badge');
const modePillEl = document.getElementById('mode-pill');
const historyTrailEl = document.getElementById('history-trail');
const activeCardEl = document.getElementById('active-card');
const activeDisplayEl = document.getElementById('active-number-display');
const numberNameBoxEl = document.getElementById('number-name-box');
const numberNameTextEl = document.getElementById('number-name-text');
const toggleNameBtnEl = document.getElementById('toggle-name-btn');
const peekBtnEl = document.getElementById('peek-btn');
const turnPromptEl = document.getElementById('turn-prompt');
const drawPanelEl = document.getElementById('drawPanel');
const gradePanelEl = document.getElementById('gradePanel');
const btnWrongEl = document.getElementById('btn-wrong');
const btnCorrectEl = document.getElementById('btn-correct');
const modeBtnNumbersEl = document.getElementById('mode-btn-numbers');
const modeBtnNamesEl = document.getElementById('mode-btn-names');
const digitBoxesGridEl = document.getElementById('digitBoxesGrid');
const canvasSubmitBtnEl = document.getElementById('canvasSubmitBtn');
const nextBtnEl = document.getElementById('next-btn');

const settingsModalEl = document.getElementById('settings-modal');
const settingsHintEl = document.getElementById('settings-hint');
const seriesLengthInputEl = document.getElementById('series-length-input');
const numberNameSettingGroupEl = document.getElementById('number-name-setting-group');

const NUMBER_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
];

const NUMBER_TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'
];

function numberToWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > 9999) {
    return String(n);
  }
  if (n < 20) return NUMBER_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o === 0 ? NUMBER_TENS[t] : `${NUMBER_TENS[t]} ${NUMBER_ONES[o]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return rem === 0
      ? `${NUMBER_ONES[h]} hundred`
      : `${NUMBER_ONES[h]} hundred and ${numberToWords(rem)}`;
  }
  const th = Math.floor(n / 1000);
  const rem = n % 1000;
  if (rem === 0) return `${NUMBER_ONES[th]} thousand`;
  return `${NUMBER_ONES[th]} thousand ${rem < 100 ? 'and ' : ''}${numberToWords(rem)}`;
}

function formatNumberName(n) {
  const words = numberToWords(n);
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : String(n);
}

// Range config per digit selection (2-digit and 3-digit ranges may start from lower-digit numbers)
function getRangeForDigits(digits) {
  if (digits === 1) return { min: 0, max: 10 };
  if (digits === 2) return { min: 0, max: 100 };
  return { min: 0, max: 1000 };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Persistent Settings
function loadSettings() {
  try {
    const savedMode = localStorage.getItem('count_up_mode');
    if (['numbers', 'names'].includes(savedMode)) settings.mode = savedMode;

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

    const savedShowName = localStorage.getItem('count_up_show_number_name');
    if (savedShowName === '0' || savedShowName === 'false') {
      settings.showNumberName = false;
    } else if (savedShowName === '1' || savedShowName === 'true') {
      settings.showNumberName = true;
    }
  } catch (e) {
    console.warn('Could not load Count Up settings', e);
  }
  pendingMode = settings.mode;
  pendingDigits = settings.digits;
  pendingSeriesLength = settings.seriesLength;
  pendingDifficulty = settings.difficulty;
  pendingShowNumberName = settings.showNumberName;
}

function persistLocalSettings() {
  try {
    localStorage.setItem('count_up_mode', settings.mode);
    localStorage.setItem('count_up_digits', String(settings.digits));
    localStorage.setItem('count_up_series_length', String(settings.seriesLength));
    localStorage.setItem('count_up_difficulty', settings.difficulty);
    localStorage.setItem('count_up_show_number_name', settings.showNumberName ? '1' : '0');
  } catch (e) {
    console.warn('Could not save Count Up settings', e);
  }
}

function saveSettings() {
  persistLocalSettings();
  window.CloudSync?.saveSettings('count-up', { ...settings });
}

// Build visibility schedule based on Easy / Medium / Hard
function generateVisibilitySet(length, difficulty) {
  const set = new Set([0]); // First number always shows up

  if (difficulty === 'easy') {
    for (let i = 2; i <= length; i += 2) {
      set.add(i);
    }
  } else if (difficulty === 'medium') {
    let idx = 0;
    while (idx <= length) {
      idx += randomInt(3, 5);
      if (idx <= length) set.add(idx);
    }
  } else {
    let idx = 0;
    while (idx <= length) {
      idx += randomInt(12, 15);
      if (idx <= length) set.add(idx);
    }
  }

  return set;
}

function pickStartNumber(digits) {
  const { min, max } = getRangeForDigits(digits);
  return randomInt(min, max);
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
// Handwriting Digit Recognition Engine ($P+ Point-Cloud Fallback)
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

    if (w < 12 && h < 12) return null;
    if (aspect > 1.6) return null;
    if (h >= 20 && aspect < 0.38) return 1;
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
      return len > 6;
    });
    if (validStrokes.length === 0) return null;
    const digit = recognizeSingleDigitFromStrokes(validStrokes);
    return digit !== null ? digit : null;
  }

  return { recognizeStrokes };
})();

// =========================================================
// Handwriting Canvas Setup & Pointer Interaction (Per-Digit)
// =========================================================
let digitBoxes = [];

function initCanvas() {
  window.addEventListener('resize', () => resizeAllDigitCanvases());
}

function createDigitBox(idx) {
  const slotEl = document.createElement('div');
  slotEl.className = 'digit-canvas-slot';

  const slotHeader = document.createElement('div');
  slotHeader.className = 'digit-slot-header select-none';

  const readPill = document.createElement('div');
  readPill.className = 'digit-read-pill flex items-center justify-center bg-slate-900/80 min-w-[28px] h-7 px-2 rounded-full border border-slate-600/80 shadow-sm backdrop-blur-sm';
  readPill.title = `Digit ${idx + 1} read`;

  const readEl = document.createElement('span');
  readEl.className = 'text-sm md:text-base font-black text-sky-400 leading-none';
  readEl.textContent = '—';
  readPill.appendChild(readEl);

  const clearBtnEl = document.createElement('button');
  clearBtnEl.type = 'button';
  clearBtnEl.className = 'digit-clear-btn min-w-[28px] h-7 px-2 bg-slate-900/85 hover:bg-slate-700 active:bg-slate-900 active:scale-95 text-indigo-200 hover:text-white text-xs md:text-sm font-extrabold rounded-full border border-indigo-400/50 shadow-sm transition-all flex items-center justify-center cursor-pointer select-none shrink-0 backdrop-blur-sm';
  clearBtnEl.setAttribute('aria-label', `Clear digit ${idx + 1}`);
  clearBtnEl.title = `Clear digit ${idx + 1}`;
  clearBtnEl.innerHTML = '<span>⌫</span>';
  clearBtnEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  clearBtnEl.onclick = () => clearDigitBox(idx);

  slotHeader.appendChild(readPill);
  slotHeader.appendChild(clearBtnEl);

  const canvasEl = document.createElement('canvas');
  canvasEl.className = 'write-canvas relative z-10 w-full h-full cursor-crosshair';

  slotEl.appendChild(slotHeader);
  slotEl.appendChild(canvasEl);

  const box = {
    idx,
    slotEl,
    slotHeader,
    canvasEl,
    ctx: canvasEl.getContext('2d'),
    readEl,
    clearBtnEl,
    strokes: [],
    currentStroke: [],
    isDrawing: false,
    activePenId: null,
    cssWidth: 216,
    cssHeight: 190,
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
    const rect = canvasEl.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
    box.currentStroke = [pt];

    if (box.ctx) {
      box.ctx.beginPath();
      box.ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      box.ctx.fillStyle = '#38bdf8';
      box.ctx.fill();
    }
  });

  canvasEl.addEventListener('pointermove', (e) => {
    if (!box.isDrawing) return;
    if (box.activePenId !== null && e.pointerType === 'touch') return;

    e.preventDefault();
    const rect = canvasEl.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
    box.currentStroke.push(pt);

    if (box.ctx && box.currentStroke.length >= 2) {
      const p1 = box.currentStroke[box.currentStroke.length - 2];
      const p2 = box.currentStroke[box.currentStroke.length - 1];

      box.ctx.beginPath();
      box.ctx.strokeStyle = '#38bdf8';
      box.ctx.lineWidth = 7.5;
      box.ctx.lineCap = 'round';
      box.ctx.lineJoin = 'round';
      box.ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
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

    if (box.currentStroke.length >= 2) {
      box.strokes.push(box.currentStroke);
      box.currentStroke = [];
      evaluateDigitBox(idx);
    } else {
      box.currentStroke = [];
    }
  };

  canvasEl.addEventListener('pointerup', finishStroke);
  canvasEl.addEventListener('pointercancel', finishStroke);

  return box;
}

function resizeDigitBoxCanvas(box) {
  if (!box || !box.canvasEl || !box.ctx) return;
  const rect = box.canvasEl.getBoundingClientRect();
  box.cssWidth = rect.width || 180;
  box.cssHeight = rect.height || 160;

  const dpr = window.devicePixelRatio || 1;
  box.canvasEl.width = box.cssWidth * dpr;
  box.canvasEl.height = box.cssHeight * dpr;

  box.ctx.setTransform(1, 0, 0, 1, 0, 0);
  box.ctx.scale(dpr, dpr);

  redrawDigitBox(box);
}

function resizeAllDigitCanvases() {
  digitBoxes.forEach((box) => resizeDigitBoxCanvas(box));
}

function redrawDigitBox(box) {
  if (!box || !box.ctx) return;
  box.ctx.clearRect(0, 0, box.cssWidth, box.cssHeight);
  if (box.strokes.length === 0) return;

  box.ctx.strokeStyle = '#38bdf8';
  box.ctx.lineWidth = 7.5;
  box.ctx.lineCap = 'round';
  box.ctx.lineJoin = 'round';
  box.ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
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

function clearUnifiedCanvasFeedback() {
  if (digitBoxesGridEl) {
    digitBoxesGridEl.classList.remove('canvas-success', 'canvas-shake');
  }
}

function setUnifiedCanvasFeedback(stateClass) {
  if (!digitBoxesGridEl) return;
  digitBoxesGridEl.classList.remove('canvas-success', 'canvas-shake');
  if (stateClass) {
    digitBoxesGridEl.classList.add(stateClass);
  }
}

function updateWritingBoxLayout(expectedNum) {
  const digitLen = String(expectedNum).length;
  activeBoxCount = digitLen <= 2 ? 2 : Math.min(4, digitLen);

  if (digitBoxesGridEl) {
    digitBoxesGridEl.classList.remove('max-w-[400px]', 'max-w-[441px]', 'max-w-[490px]', 'max-w-[528px]', 'max-w-[583px]', 'max-w-[640px]', 'max-w-[648px]', 'max-w-[706px]', 'max-w-[784px]');
    if (activeBoxCount === 2) digitBoxesGridEl.classList.add('max-w-[441px]');
    else if (activeBoxCount === 3) digitBoxesGridEl.classList.add('max-w-[583px]');
    else digitBoxesGridEl.classList.add('max-w-[706px]');

    digitBoxesGridEl.style.setProperty('--box-count', String(activeBoxCount));
    digitBoxesGridEl.innerHTML = '';
    clearUnifiedCanvasFeedback();
    digitBoxes = [];
    for (let i = 0; i < activeBoxCount; i += 1) {
      const box = createDigitBox(i);
      digitBoxes.push(box);
      digitBoxesGridEl.appendChild(box.slotEl);
    }
  }

  resizeAllDigitCanvases();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => resizeAllDigitCanvases());
  }
}

function recomputeRecognizedAnswer() {
  recognizedAnswer = digitBoxes.map((b) => b.recognizedDigit).join('');
}

function clearDigitBox(idx) {
  if (phase !== 'AWAITING_ANSWER') return;
  const box = digitBoxes[idx];
  if (!box) return;

  box.strokes = [];
  box.currentStroke = [];
  box.isDrawing = false;
  box.recognizedDigit = '';

  if (box.ctx) {
    box.ctx.clearRect(0, 0, box.cssWidth, box.cssHeight);
  }
  if (box.readEl) {
    box.readEl.textContent = '—';
  }
  clearUnifiedCanvasFeedback();

  recomputeRecognizedAnswer();
}

function clearWritingCanvas() {
  recognizedAnswer = '';
  clearUnifiedCanvasFeedback();
  digitBoxes.forEach((box) => {
    box.strokes = [];
    box.currentStroke = [];
    box.isDrawing = false;
    box.recognizedDigit = '';
    if (box.ctx) {
      box.ctx.clearRect(0, 0, box.cssWidth, box.cssHeight);
    }
    if (box.readEl) {
      box.readEl.textContent = '—';
    }
  });
}

function recognizeBoxStrokes(strokes) {
  if (!strokes || strokes.length === 0) return null;
  if (mnistCNN.isAvailable()) {
    const res = mnistCNN.predictDigit(strokes);
    if (res !== null) return res.digit;
  }
  return recognizer.recognizeStrokes(strokes);
}

function evaluateDigitBox(idx) {
  if (phase !== 'AWAITING_ANSWER') return;
  const box = digitBoxes[idx];
  if (!box) return;

  if (box.strokes.length === 0) {
    box.recognizedDigit = '';
    if (box.readEl) box.readEl.textContent = '—';
    recomputeRecognizedAnswer();
    return;
  }

  const digit = recognizeBoxStrokes(box.strokes);
  box.recognizedDigit = digit !== null ? String(digit) : '';
  if (box.readEl) {
    box.readEl.textContent = box.recognizedDigit !== '' ? box.recognizedDigit : '—';
  }
  recomputeRecognizedAnswer();
}

function evaluateHandwriting() {
  if (phase !== 'AWAITING_ANSWER') return;
  digitBoxes.forEach((_, idx) => evaluateDigitBox(idx));
}

function nudgeAnswerRequired() {
  if (!digitBoxesGridEl) return;
  digitBoxesGridEl.classList.remove('canvas-shake');
  void digitBoxesGridEl.offsetWidth;
  digitBoxesGridEl.classList.add('canvas-shake');
  setTimeout(() => {
    if (digitBoxesGridEl) digitBoxesGridEl.classList.remove('canvas-shake');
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
    nextBtnEl.textContent = (currentStep >= settings.seriesLength) ? 'See Results 🎉' : 'Next ➡️';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.add('scoreboard-active-tap');
  }
}

// Start / Reset Game
function startGame() {
  clearPendingNextTimer();
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();

  startNumber = pickStartNumber(settings.digits);
  currentStep = 0;
  reviewIndex = 0;
  phase = 'AWAITING_NEXT';
  stepResults = [];
  stepLogs = [];
  trailHistory = [];
  visibleIndices = generateVisibilitySet(settings.seriesLength, settings.difficulty);

  updateModeButtonsUI();
  updateInputPanelMode();
  if (settings.mode === 'numbers') {
    updateWritingBoxLayout(startNumber + 1);
    clearWritingCanvas();
  }
  updateModePill();
  updateNumberNameToggleUI();
  renderTrail();
  renderActiveCard(false);
  updateScoreboardUI();
  updateControlsUI();
  window._countUpCloudTracker = window._countUpCloudTracker || window.CloudSync?.createSessionTracker('count-up') || null;
  window._countUpCloudTracker?.startSession();
  showNextOverlay();
}

function updateModeButtonsUI() {
  const isNumbers = settings.mode !== 'names';
  if (modeBtnNumbersEl) {
    modeBtnNumbersEl.className = isNumbers
      ? 'px-2.5 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs font-extrabold transition-all cursor-pointer bg-indigo-600 text-white shadow-md flex items-center justify-center whitespace-nowrap'
      : 'px-2.5 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs font-extrabold transition-all cursor-pointer text-slate-300 hover:text-white flex items-center justify-center whitespace-nowrap';
  }
  if (modeBtnNamesEl) {
    modeBtnNamesEl.className = !isNumbers
      ? 'px-2.5 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs font-extrabold transition-all cursor-pointer bg-indigo-600 text-white shadow-md flex items-center justify-center whitespace-nowrap'
      : 'px-2.5 py-1 md:px-3 md:py-1.5 min-h-[34px] rounded-full text-xs font-extrabold transition-all cursor-pointer text-slate-300 hover:text-white flex items-center justify-center whitespace-nowrap';
  }
}

function updateInputPanelMode() {
  const isNamesMode = settings.mode === 'names';
  if (drawPanelEl) drawPanelEl.classList.toggle('hidden', isNamesMode);
  if (gradePanelEl) gradePanelEl.classList.toggle('hidden', !isNamesMode);
}

function switchGameMode(mode) {
  if (!['numbers', 'names'].includes(mode) || settings.mode === mode) return;
  settings.mode = mode;
  pendingMode = mode;
  saveSettings();
  startGame();
}
window.switchGameMode = switchGameMode;

function updateNumberNameToggleUI() {
  if (!toggleNameBtnEl) return;
  const isNamesMode = settings.mode === 'names';
  toggleNameBtnEl.classList.toggle('hidden', isNamesMode);
  const on = Boolean(settings.showNumberName);
  toggleNameBtnEl.textContent = on ? 'Name: On' : 'Name: Off';
  toggleNameBtnEl.classList.toggle('is-active', on);
  toggleNameBtnEl.setAttribute('aria-pressed', on ? 'true' : 'false');
  toggleNameBtnEl.title = on ? 'Number Name: On (tap to hide)' : 'Number Name: Off (tap to show)';
}

function toggleNumberName() {
  settings.showNumberName = !settings.showNumberName;
  pendingShowNumberName = settings.showNumberName;
  saveSettings();
  updateNumberNameToggleUI();
  renderTrail();
  renderActiveCard(false);
}
window.toggleNumberName = toggleNumberName;

function updateModePill() {
  if (!modePillEl) return;
  const digitLabel = settings.digits === 1 ? '1 Digit (0–10)' : settings.digits === 2 ? '2 Digits (0–100)' : '3 Digits (0–1000)';
  const diffLabel = settings.difficulty.charAt(0).toUpperCase() + settings.difficulty.slice(1);
  modePillEl.textContent = `${digitLabel} • ${diffLabel}`;
}

function renderActiveCard(animate = true, peekOverride = false) {
  const currentNum = startNumber + currentStep;
  const isVisible = visibleIndices.has(currentStep) || peekOverride;
  const isNamesMode = settings.mode === 'names';

  activeCardEl.classList.remove('box-correct', 'box-wrong', 'active-number-card--mystery', 'active-number-card--words', 'card-enter');
  activeDisplayEl.classList.remove('count-number-display--mystery', 'count-number-display--words');

  if (isNamesMode) {
    activeCardEl.classList.add('active-number-card--words');
  }

  if (animate) {
    void activeCardEl.offsetWidth;
    activeCardEl.classList.add('card-enter');
  }

  if (isVisible) {
    if (isNamesMode) {
      activeDisplayEl.textContent = formatNumberName(currentNum);
      activeDisplayEl.classList.add('count-number-display--words');
    } else {
      activeDisplayEl.textContent = String(currentNum);
    }
  } else {
    activeDisplayEl.textContent = '?';
    activeDisplayEl.classList.add('count-number-display--mystery');
    activeCardEl.classList.add('active-number-card--mystery');
  }

  if (numberNameBoxEl && numberNameTextEl) {
    const showName = !isNamesMode && settings.showNumberName && isVisible;
    numberNameBoxEl.classList.toggle('hidden', !showName);
    if (showName) {
      numberNameTextEl.textContent = formatNumberName(currentNum);
    }
  }

  if (peekBtnEl) {
    if (visibleIndices.has(currentStep) || peekOverride) {
      peekBtnEl.classList.add('hidden');
    } else {
      peekBtnEl.classList.remove('hidden');
    }
  }

  if (stepBadgeEl) {
    stepBadgeEl.textContent = currentStep === 0
      ? 'Start'
      : `Step ${currentStep} of ${settings.seriesLength}`;
  }
}

function renderTrail() {
  if (!historyTrailEl) return;
  historyTrailEl.innerHTML = '';

  const isNamesMode = settings.mode === 'names';
  const maxVisibleTrail = 5;
  const recent = trailHistory.slice(-maxVisibleTrail);
  const fadeOpacities = [0.68, 0.44, 0.25, 0.12, 0.04];
  const scales = [0.92, 0.84, 0.76, 0.68, 0.60];

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const item = recent[i];
    const age = recent.length - 1 - i;
    const row = document.createElement('div');
    row.className = 'trail-row';
    row.style.opacity = String(fadeOpacities[age] ?? 0.04);
    row.style.transform = `scale(${scales[age] ?? 0.6})`;

    const div = document.createElement('div');
    div.className = 'trail-item';
    if (isNamesMode && item.shown) div.classList.add('trail-item--words');
    if (!item.shown) div.classList.add('trail-item--hidden');
    if (item.result === true) div.classList.add('trail-item--correct');
    if (item.result === false) div.classList.add('trail-item--wrong');
    div.textContent = item.shown ? (isNamesMode ? formatNumberName(item.value) : String(item.value)) : '?';
    row.appendChild(div);

    if (!isNamesMode && settings.showNumberName && item.shown) {
      const nameDiv = document.createElement('div');
      nameDiv.className = 'trail-name-box';
      nameDiv.textContent = formatNumberName(item.value);
      row.appendChild(nameDiv);
    }

    historyTrailEl.appendChild(row);
  }
}

function updateControlsUI() {
  const isNamesMode = settings.mode === 'names';
  const canAnswer = phase === 'AWAITING_ANSWER';
  if (canvasSubmitBtnEl) canvasSubmitBtnEl.disabled = !canAnswer || isNamesMode;
  digitBoxes.forEach((box) => {
    if (box.clearBtnEl) box.clearBtnEl.disabled = !canAnswer || isNamesMode;
  });
  if (btnCorrectEl) btnCorrectEl.disabled = !canAnswer || !isNamesMode;
  if (btnWrongEl) btnWrongEl.disabled = !canAnswer || !isNamesMode;

  if (!turnPromptEl) return;
  if (phase === 'AWAITING_ANSWER') {
    turnPromptEl.className = 'text-sm md:text-base font-extrabold text-indigo-200/90 mt-2 mb-2 text-center select-none min-h-[28px] flex items-center justify-center';
    turnPromptEl.textContent = isNamesMode
      ? 'Write the next number name in your notebook — Adult: tap Correct or Wrong'
      : 'Write the number in the box, then tap Submit';
  } else if (phase === 'AWAITING_NEXT' && currentStep === 0) {
    turnPromptEl.className = 'text-sm md:text-base font-extrabold text-indigo-200/90 mt-2 mb-2 text-center select-none min-h-[28px] flex items-center justify-center';
    const anchorLabel = isNamesMode ? formatNumberName(startNumber) : String(startNumber);
    turnPromptEl.textContent = `Starting at ${anchorLabel} — tap Next to begin`;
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
        if (phase === 'GAME_OVER' || phase === 'REVIEW') {
          marker.style.cursor = 'pointer';
          marker.title = `Tap to inspect Step ${i + 1}`;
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
      <span class="text-sm font-black text-indigo-200">Progress: ${stepResults.length} / ${settings.seriesLength}</span>
      <span class="text-slate-500">•</span>
      <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
      <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
    `;
  }
}

function handleNextButtonTap() {
  if (phase !== 'AWAITING_NEXT') return;
  if (currentStep >= settings.seriesLength) {
    endGame();
  } else {
    advanceStep();
  }
}

function handleScoreboardTap() {
  handleNextButtonTap();
}

// Child presses Next: current number moves up into fading trail, next number enters center
function advanceStep() {
  if (phase !== 'AWAITING_NEXT') return;
  if (currentStep >= settings.seriesLength) return;

  clearPendingNextTimer();
  hideNextOverlay();

  const prevResult = currentStep === 0 ? null : stepResults[currentStep - 1];
  const wasGraded = currentStep > 0 && stepResults.length >= currentStep;
  trailHistory.push({
    value: startNumber + currentStep,
    shown: visibleIndices.has(currentStep) || wasGraded,
    result: prevResult
  });

  currentStep += 1;
  phase = 'AWAITING_ANSWER';

  if (settings.mode === 'numbers') {
    updateWritingBoxLayout(startNumber + currentStep);
    clearWritingCanvas();
  }
  renderTrail();
  renderActiveCard(true);
  updateScoreboardUI();
  updateControlsUI();
}

// Adult taps Correct or Wrong in Count Up Number Name mode
function gradeNameAnswer(isCorrect) {
  if (phase !== 'AWAITING_ANSWER' || settings.mode !== 'names') return;

  phase = 'TRANSITIONING';
  updateControlsUI();

  const expectedNum = startNumber + currentStep;
  const expectedWords = formatNumberName(expectedNum);
  const gradedCorrect = Boolean(isCorrect);
  stepResults.push(gradedCorrect);
  window._countUpCloudTracker?.recordRound({
    step: currentStep,
    expected: expectedNum,
    entered: expectedWords,
    correct: gradedCorrect
  });
  stepLogs.push({
    step: currentStep,
    mode: 'names',
    expected: expectedNum,
    expectedWords,
    entered: gradedCorrect ? 'Correct' : 'Wrong',
    isCorrect: gradedCorrect,
    wasMystery: !visibleIndices.has(currentStep)
  });

  renderActiveCard(false, true);
  activeCardEl.classList.add(gradedCorrect ? 'box-correct' : 'box-wrong');

  if (turnPromptEl) {
    turnPromptEl.className = 'mt-2 mb-2 text-center select-none min-h-[28px] flex items-center justify-center';
    turnPromptEl.innerHTML = gradedCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ ${expectedWords}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Answer is ${expectedWords}</span>`;
  }

  showEmojiFeedback(gradedCorrect);
  updateScoreboardUI();

  clearPendingNextTimer();
  nextPromptTimer = setTimeout(() => {
    nextPromptTimer = null;
    showNextOverlay();
  }, 450);
}
window.gradeNameAnswer = gradeNameAnswer;

// Child writes number and taps Submit
function submitWritingAnswer() {
  if (phase !== 'AWAITING_ANSWER') return;

  const hasAnyStrokes = digitBoxes.some((b) => b.strokes.length > 0);
  if (recognizedAnswer === '' && hasAnyStrokes) {
    evaluateHandwriting();
  }

  if (recognizedAnswer === '') {
    nudgeAnswerRequired();
    return;
  }

  phase = 'TRANSITIONING';
  updateControlsUI();

  const expectedNum = startNumber + currentStep;
  const isCorrect = Number(recognizedAnswer) === expectedNum;
  stepResults.push(isCorrect);
  window._countUpCloudTracker?.recordRound({
    step: currentStep,
    expected: expectedNum,
    entered: recognizedAnswer,
    correct: isCorrect
  });
  stepLogs.push({
    step: currentStep,
    expected: expectedNum,
    entered: recognizedAnswer,
    isCorrect,
    wasMystery: !visibleIndices.has(currentStep),
    boxDigits: digitBoxes.map((b) => b.recognizedDigit),
    boxStrokes: digitBoxes.map((b) => b.strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y }))))
  });

  renderActiveCard(false, true);
  activeCardEl.classList.add(isCorrect ? 'box-correct' : 'box-wrong');

  setUnifiedCanvasFeedback(isCorrect ? 'canvas-success' : 'canvas-shake');

  if (turnPromptEl) {
    turnPromptEl.className = 'mt-2 mb-2 text-center select-none min-h-[28px] flex items-center justify-center';
    turnPromptEl.innerHTML = isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ ${expectedNum}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Read ${recognizedAnswer} • Answer is ${expectedNum}</span>`;
  }

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();

  clearPendingNextTimer();
  nextPromptTimer = setTimeout(() => {
    nextPromptTimer = null;
    showNextOverlay();
  }, 450);
}

// Emoji Feedback Animation (Matches Greater or Lesser & Swap n Add)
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
  currentStep = entry.step;

  const savedTrail = trailHistory;
  const reviewTrail = [{ value: startNumber, shown: true, result: null }];
  for (let i = 0; i < idx; i += 1) {
    const prev = stepLogs[i];
    reviewTrail.push({ value: prev.expected, shown: true, result: prev.isCorrect });
  }
  trailHistory = reviewTrail;
  renderTrail();
  trailHistory = savedTrail;

  renderActiveCard(false, true);
  activeCardEl.classList.remove('box-correct', 'box-wrong');
  activeCardEl.classList.add(entry.isCorrect ? 'box-correct' : 'box-wrong');
  if (peekBtnEl) peekBtnEl.classList.add('hidden');

  const isNamesEntry = entry.mode === 'names' || settings.mode === 'names';
  if (!isNamesEntry) {
    updateWritingBoxLayout(entry.expected);
    const savedBoxes = Array.isArray(entry.boxStrokes) ? entry.boxStrokes : [];
    const savedDigits = Array.isArray(entry.boxDigits) ? entry.boxDigits : [];
    setUnifiedCanvasFeedback(entry.isCorrect ? 'canvas-success' : 'canvas-shake');
    digitBoxes.forEach((box, boxIdx) => {
      const strokesForBox = Array.isArray(savedBoxes[boxIdx]) ? savedBoxes[boxIdx] : [];
      box.strokes = strokesForBox.map((s) => s.map((p) => ({ x: p.x, y: p.y })));
      box.currentStroke = [];
      box.recognizedDigit = savedDigits[boxIdx] || '';
      if (box.readEl) {
        box.readEl.textContent = box.recognizedDigit !== '' ? box.recognizedDigit : '—';
      }
      redrawDigitBox(box);
    });
  }
  updateControlsUI();

  const expectedLabel = isNamesEntry ? (entry.expectedWords || formatNumberName(entry.expected)) : String(entry.expected);

  if (turnPromptEl) {
    turnPromptEl.className = 'mt-2 mb-2 text-center select-none min-h-[28px] flex items-center justify-center';
    turnPromptEl.innerHTML = entry.isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ ${expectedLabel}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ ${isNamesEntry ? 'Answer is' : `Read ${entry.entered} • Answer is`} ${expectedLabel}</span>`;
  }

  let reviewBar = document.getElementById('review-bar');
  if (!reviewBar) {
    reviewBar = document.createElement('div');
    reviewBar.id = 'review-bar';
    reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
    document.body.appendChild(reviewBar);
  }

  const ansColor = entry.isCorrect ? 'text-emerald-300' : 'text-rose-300';
  const entrySummary = isNamesEntry
    ? `<span class="${ansColor}"><b>${entry.isCorrect ? '✅ Correct' : '❌ Wrong'}</b></span>`
    : `<span class="${ansColor}">You: <b>${entry.entered}</b></span>`;
  reviewBar.innerHTML = `
    <button type="button" onclick="renderReviewStep(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
    <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
      <span class="text-indigo-300 font-black">Step ${entry.step}:</span>
      ${entrySummary}
      <span class="text-slate-400 mx-1">•</span>
      <span class="text-emerald-300">Answer: <b>${expectedLabel}</b></span>
    </div>
    <button type="button" onclick="renderReviewStep(${idx + 1})" ${idx >= stepLogs.length - 1 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
    <button type="button" onclick="exitReviewMode()"
      class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
  `;

  updateScoreboardUI();
}

// Game Over Modal (Centered on screen)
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
  updateControlsUI();
  updateScoreboardUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = stepResults.filter(Boolean).length;
  const total = settings.seriesLength;
  const endNum = startNumber + total;
  const isNamesMode = settings.mode === 'names';
  const rangeSummary = isNamesMode
    ? `Counted ${formatNumberName(startNumber)} → ${formatNumberName(endNum)}`
    : `Counted ${startNumber} → ${endNum}`;

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

  const title = score >= Math.ceil(total * 0.8) ? '🎉 Amazing Job!' : '🎉 Series Complete!';

  modal.innerHTML = `
    <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-80 md:w-96 animate-popIn">
      <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
        class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
      <div class="text-3xl md:text-4xl font-black text-white mb-2 pr-8">${title}</div>
      <div class="text-sm md:text-base text-indigo-200 font-bold mb-2">${rangeSummary}</div>
      <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-6">Score: ${score} / ${total}</div>
      <div class="flex flex-col gap-3">
        <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Review 🔍</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  if (window._countUpCloudTracker && stepResults.length > 0) {
    const modePrefix = isNamesMode ? 'Names_' : '';
    const labelPrefix = isNamesMode ? 'Number Name • ' : '';
    const syncPromise = window._countUpCloudTracker.finishSession({
      levelLabel: `${labelPrefix}${settings.digits}D ${settings.difficulty} (len ${settings.seriesLength})`,
      modeKey: `${modePrefix}D${settings.digits}_${settings.difficulty}_${settings.seriesLength}r`,
      config: { ...settings, startNumber },
      score,
      totalRounds: total
    });
    window.CloudSync?.appendScoreCardStats(modal, syncPromise, 0);
  }
}

// Settings Modal Handlers
function openSettingsModal() {
  pendingMode = settings.mode;
  pendingDigits = settings.digits;
  pendingSeriesLength = settings.seriesLength;
  pendingDifficulty = settings.difficulty;
  pendingShowNumberName = settings.showNumberName;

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

function selectModeSetting(mode) {
  if (!['numbers', 'names'].includes(mode)) return;
  pendingMode = mode;
  updateSettingsUI();
}
window.selectModeSetting = selectModeSetting;

function selectDigitSetting(d) {
  pendingDigits = d;
  updateSettingsUI();
}

function selectDifficultySetting(diff) {
  pendingDifficulty = diff;
  updateSettingsUI();
}

function selectNumberNameSetting(show) {
  pendingShowNumberName = Boolean(show);
  updateSettingsUI();
}
window.selectNumberNameSetting = selectNumberNameSetting;

function getSettingsHintText(mode, digits, difficulty, len, showName) {
  const modeStr = mode === 'names' ? 'Count Up Number Name' : 'Count Up Numbers';
  const rangeStr = digits === 1 ? '0 to 10 (10 included)' : digits === 2 ? '0 to 100 (100 included)' : '0 to 1000 (1000 included)';
  let diffStr = '';
  if (difficulty === 'easy') {
    diffStr = mode === 'names' ? 'First and every alternate number name shows up.' : 'First and every alternate number shows up.';
  } else if (difficulty === 'medium') {
    diffStr = mode === 'names' ? 'First and every 3rd to 5th number name shows up randomly.' : 'First and every 3rd to 5th number shows up randomly.';
  } else {
    diffStr = mode === 'names' ? 'First and every 12th to 15th number name shows up randomly.' : 'First and every 12th to 15th number shows up randomly.';
  }
  const extraStr = mode === 'names'
    ? 'Child writes next number name on notebook; adult taps Correct or Wrong.'
    : (showName ? 'Number name shown next to box.' : 'Number name hidden.');
  return `🎯 <b>${modeStr}</b> • <b>${digits} Digit${digits > 1 ? 's' : ''}</b> (${rangeStr}) • Series of <b>${len}</b>.<br>${diffStr} ${extraStr}`;
}

function updateSettingsUI() {
  const optNumbers = document.getElementById('opt-mode-numbers');
  const optNames = document.getElementById('opt-mode-names');
  if (optNumbers) optNumbers.classList.toggle('setting-pill-active', pendingMode !== 'names');
  if (optNames) optNames.classList.toggle('setting-pill-active', pendingMode === 'names');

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

  if (numberNameSettingGroupEl) {
    numberNameSettingGroupEl.classList.toggle('hidden', pendingMode === 'names');
  }

  const nameOnBtn = document.getElementById('opt-name-on');
  const nameOffBtn = document.getElementById('opt-name-off');
  if (nameOnBtn) nameOnBtn.classList.toggle('setting-pill-active', pendingShowNumberName);
  if (nameOffBtn) nameOffBtn.classList.toggle('setting-pill-active', !pendingShowNumberName);

  const parsedLen = seriesLengthInputEl ? parseInt(seriesLengthInputEl.value, 10) : pendingSeriesLength;
  const safeLen = (!Number.isNaN(parsedLen) && parsedLen >= 1 && parsedLen <= 100) ? parsedLen : 10;

  if (settingsHintEl) {
    settingsHintEl.innerHTML = getSettingsHintText(pendingMode, pendingDigits, pendingDifficulty, safeLen, pendingShowNumberName);
  }
}

function saveAndApplySettings() {
  let rawLen = seriesLengthInputEl ? parseInt(seriesLengthInputEl.value, 10) : 10;
  if (Number.isNaN(rawLen) || rawLen < 1) rawLen = 10;
  if (rawLen > 100) rawLen = 100;

  const seriesSettingsChanged = settings.mode !== pendingMode
    || settings.digits !== pendingDigits
    || settings.seriesLength !== rawLen
    || settings.difficulty !== pendingDifficulty;

  settings.mode = pendingMode;
  settings.digits = pendingDigits;
  settings.seriesLength = rawLen;
  settings.difficulty = pendingDifficulty;
  settings.showNumberName = pendingShowNumberName;

  saveSettings();
  closeSettingsModal();
  if (seriesSettingsChanged) {
    startGame();
  } else {
    const isPostAnswer = phase === 'TRANSITIONING'
      || (phase === 'AWAITING_NEXT' && currentStep > 0 && stepResults.length >= currentStep);
    const wasCorrect = isPostAnswer ? stepResults[currentStep - 1] : null;
    renderActiveCard(false, phase === 'REVIEW' || isPostAnswer);
    if (phase === 'REVIEW' && stepLogs[reviewIndex]) {
      activeCardEl.classList.add(stepLogs[reviewIndex].isCorrect ? 'box-correct' : 'box-wrong');
    } else if (wasCorrect !== null && wasCorrect !== undefined) {
      activeCardEl.classList.add(wasCorrect ? 'box-correct' : 'box-wrong');
    }
  }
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
    if (phase !== 'AWAITING_ANSWER') return;
    e.preventDefault();
    e.stopPropagation();
    renderActiveCard(false, true);
  };
  const endPeek = (e) => {
    if (phase !== 'AWAITING_ANSWER') return;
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
  if (settingsModalEl && !settingsModalEl.classList.contains('hidden')) {
    if (e.key === 'Escape') closeSettingsModal();
    return;
  }
  if (e.key === 'Enter') {
    if (phase === 'AWAITING_ANSWER' && settings.mode === 'numbers') submitWritingAnswer();
    else if (phase === 'AWAITING_NEXT') handleNextButtonTap();
  } else if (e.key === 'ArrowRight') {
    if (phase === 'AWAITING_NEXT') handleNextButtonTap();
  }
});

// Initialize on load
window.onload = () => {
  loadSettings();
  initCanvas();
  mnistCNN.init();
  startGame();
  window.CloudSync?.loadSettings('count-up', (remote) => {
    if (!remote || stepResults.length > 0 || phase === 'GAME_OVER') return;
    let changed = false;
    if (['numbers', 'names'].includes(remote.mode) && settings.mode !== remote.mode) { settings.mode = remote.mode; changed = true; }
    if ([1, 2, 3].includes(remote.digits) && settings.digits !== remote.digits) { settings.digits = remote.digits; changed = true; }
    if (remote.seriesLength >= 1 && remote.seriesLength <= 100 && settings.seriesLength !== remote.seriesLength) { settings.seriesLength = remote.seriesLength; changed = true; }
    if (['easy', 'medium', 'hard'].includes(remote.difficulty) && settings.difficulty !== remote.difficulty) { settings.difficulty = remote.difficulty; changed = true; }
    if (typeof remote.showNumberName === 'boolean') settings.showNumberName = remote.showNumberName;
    pendingMode = settings.mode;
    pendingDigits = settings.digits;
    pendingSeriesLength = settings.seriesLength;
    pendingDifficulty = settings.difficulty;
    pendingShowNumberName = settings.showNumberName;
    persistLocalSettings();
    updateModeButtonsUI();
    updateInputPanelMode();
    updateNumberNameToggleUI();
    renderTrail();
    renderActiveCard(false);
    if (changed) startGame();
    else renderActiveCard(false);
  });
};
