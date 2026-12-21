(() => {
  'use strict';

  const DEFAULT_ROUNDS = 10;
  const SWAP_DURATION_MS = 1480;
  const GAME_OVER_INPUT_GUARD_MS = 600;

  // DOM Elements
  const dom = {
    soundBtn: document.getElementById('soundBtn'),
    soundIconOn: document.getElementById('soundIconOn'),
    soundIconOff: document.getElementById('soundIconOff'),
    restartBtn: document.getElementById('restartBtn'),
    settingsBtn: document.getElementById('settingsBtn'),

    scoreboard: document.getElementById('scoreboard'),
    nextBtn: document.getElementById('next-btn'),

    leftCard: document.getElementById('leftCard'),
    leftDigit: document.getElementById('leftDigit'),
    plusSymbol: document.getElementById('plusSymbol'),
    rightCard: document.getElementById('rightCard'),
    rightDigit: document.getElementById('rightDigit'),
    feedbackBanner: document.getElementById('feedbackBanner'),

    // Handwriting Canvas
    drawPanel: document.getElementById('drawPanel'),
    canvasCard: document.getElementById('canvasCard'),
    writeCanvas: document.getElementById('writeCanvas'),
    canvasPlaceholder: document.getElementById('canvasPlaceholder'),
    clearCanvasBtn: document.getElementById('clearCanvasBtn'),
    recognizedValue: document.getElementById('recognizedValue'),
    canvasSubmitBtn: document.getElementById('canvasSubmitBtn'),

    summaryOverlay: document.getElementById('summaryOverlay'),
    closeSummaryBtn: document.getElementById('closeSummaryBtn'),
    summaryTitle: document.getElementById('summaryTitle'),
    summarySubtitle: document.getElementById('summarySubtitle'),
    summaryScoreNumber: document.getElementById('summaryScoreNumber'),
    summaryList: document.getElementById('summaryList'),
    reviewBtn: document.getElementById('reviewBtn'),

    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    roundsInput: document.getElementById('roundsInput'),
    settingsHint: document.getElementById('settingsHint'),
  };

  // Game State
  const state = {
    totalRounds: DEFAULT_ROUNDS,
    rounds: [],
    currentRoundIndex: 0,
    phase: 'AWAITING_FIRST_ANSWER',
    typedAnswer: '',
    isWaitingForNext: false,
    nextTimerId: null,
    gameOverEnteredAt: 0,
    activeAnimations: [],
    reviewIndex: 0,
  };

  function loadSettings() {
    try {
      const savedRounds = parseInt(localStorage.getItem('swap_n_add_total_rounds'), 10);
      if (!Number.isNaN(savedRounds) && savedRounds >= 1 && savedRounds <= 30) {
        state.totalRounds = savedRounds;
      }
    } catch (e) {
      console.warn('Could not load Swap n Add settings', e);
    }
  }

  function persistLocalSettings() {
    try {
      localStorage.setItem('swap_n_add_total_rounds', String(state.totalRounds));
    } catch (e) {
      console.warn('Could not save Swap n Add settings', e);
    }
  }

  function saveSettings() {
    persistLocalSettings();
    window.CloudSync?.saveSettings('swap-n-add', { totalRounds: state.totalRounds });
  }

  function updateSettingsUI() {
    const parsedRounds = dom.roundsInput ? parseInt(dom.roundsInput.value, 10) : state.totalRounds;
    const safeRounds = (!Number.isNaN(parsedRounds) && parsedRounds >= 1 && parsedRounds <= 30) ? parsedRounds : DEFAULT_ROUNDS;
    if (dom.settingsHint) {
      dom.settingsHint.innerHTML = `🔀 <b>Swap &amp; Add</b>: Practice <b>x + y = y + x</b> with single-digit pairs • <b>${safeRounds}</b> round${safeRounds !== 1 ? 's' : ''} per game.`;
    }
  }

  function openSettingsModal() {
    if (dom.roundsInput) dom.roundsInput.value = String(state.totalRounds);
    updateSettingsUI();
    if (dom.settingsModal) dom.settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    if (dom.settingsModal) dom.settingsModal.classList.add('hidden');
  }

  function saveAndApplySettings() {
    let rawRounds = dom.roundsInput ? parseInt(dom.roundsInput.value, 10) : DEFAULT_ROUNDS;
    if (Number.isNaN(rawRounds) || rawRounds < 1) rawRounds = DEFAULT_ROUNDS;
    if (rawRounds > 30) rawRounds = 30;

    state.totalRounds = rawRounds;
    saveSettings();
    closeSettingsModal();
    startNewGame();
  }

  // Audio State (Silent by default to match GreaterthanLesserthanGame; toggleable via top-right pill)
  let audioCtx = null;
  let isAudioUnlocked = false;
  let soundEnabled = false;

  try {
    const saved = localStorage.getItem('swap_n_add_sound');
    if (saved === 'true') {
      soundEnabled = true;
    }
  } catch {
    soundEnabled = false;
  }

  function updateSoundUI() {
    if (dom.soundIconOn && dom.soundIconOff) {
      dom.soundIconOn.classList.toggle('is-hidden', !soundEnabled);
      dom.soundIconOff.classList.toggle('is-hidden', soundEnabled);
      dom.soundBtn.setAttribute('aria-label', soundEnabled ? 'Mute Sound' : 'Unmute Sound');
      dom.soundBtn.setAttribute('title', soundEnabled ? 'Sound: On' : 'Sound: Off (Silent)');
    }
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    try {
      localStorage.setItem('swap_n_add_sound', String(soundEnabled));
    } catch {
      // Ignore
    }
    updateSoundUI();
    if (soundEnabled) {
      unlockAudio();
      playTone(659.25, 0.0, 0.12, 'sine', 0.12);
    }
  }

  function getAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function unlockAudio() {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!isAudioUnlocked) {
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
        isAudioUnlocked = true;
      } catch {
        // Ignore
      }
    }
  }

  function playTone(freq, startOffset, duration, type = 'sine', volume = 0.14) {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playCorrectSound() {
    playTone(523.25, 0.0, 0.16, 'sine', 0.14);
    playTone(659.25, 0.09, 0.18, 'sine', 0.14);
    playTone(783.99, 0.18, 0.28, 'sine', 0.16);
  }

  function playWrongSound() {
    playTone(330, 0.0, 0.18, 'triangle', 0.11);
    playTone(262, 0.12, 0.24, 'triangle', 0.11);
  }

  function playFanfareSound() {
    playTone(523.25, 0.0, 0.15, 'sine', 0.13);
    playTone(659.25, 0.11, 0.15, 'sine', 0.13);
    playTone(783.99, 0.22, 0.15, 'sine', 0.14);
    playTone(1046.5, 0.34, 0.4, 'sine', 0.16);
  }

  // --- Round Generation ---
  function generateRounds(count) {
    const pairs = [];
    for (let a = 1; a <= 9; a += 1) {
      for (let b = a + 1; b <= 9; b += 1) {
        pairs.push([a, b]);
      }
    }

    for (let i = pairs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }

    return pairs.slice(0, count).map(([a, b]) => {
      const flip = Math.random() < 0.5;
      const x = flip ? a : b;
      const y = flip ? b : a;
      return {
        x,
        y,
        sum: x + y,
        swapped: false,
        firstAnswer: null,
        secondAnswer: null,
        firstStrokes: null,
        secondStrokes: null,
        result: null,
      };
    });
  }

  // =========================================================
  // TensorFlow.js + MNIST CNN Digit Recognition Engine
  // =========================================================
  const mnistCNN = (() => {
    let model = null;
    let isReady = false;
    let isLoading = false;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = 28;
    offCanvas.height = 28;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

    async function init() {
      if (isReady || isLoading) return;
      isLoading = true;

      if (typeof tf === 'undefined') {
        console.warn('TensorFlow.js not available, using fallback recognizer');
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
                format: window.MNIST_MODEL_JSON.format || 'layers-model',
              }),
            };
            model = await tf.loadLayersModel(memoryHandler);
            isReady = true;
          } catch (memErr) {
            console.warn('Memory model load fallback:', memErr);
          }
        }

        if (!model) {
          model = await tf.loadLayersModel('./model/model.json');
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
      return isReady && model !== null;
    }

    function strokesTo28x28(strokes) {
      if (!strokes || strokes.length === 0) return null;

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

    return { init, isAvailable, predictDigit, strokesTo28x28 };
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
        w, h, aspect: w / h, minX, maxX, minY, maxY,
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
        resampleSingle(normalizePtsOnly(pts6_c), 36),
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
        for (let i = 0; i < stemLimit; i++) {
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
        topRightArc, topLeftStem, midLeftCross, botHalfLeft, hasTopBar, has6BottomLoop, isClosed,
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
        .map(([digit, score]) => ({ digit: Number(digit), score }))
        .sort((a, b) => a.score - b.score);

      const best = sortedScores[0];
      const second = sortedScores.length > 1 ? sortedScores[1] : { score: Infinity };

      if (best.score > 0.15) return null;
      if (best.score > 0.10 && (second.score - best.score) < 0.02) return null;
      return best.digit;
    }

    function clusterStrokes(strokes) {
      if (!strokes || strokes.length === 0) return [];
      if (strokes.length === 1) return [strokes];

      const strokeBoxes = strokes.map((s, idx) => {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        s.forEach((p) => {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });
        return { idx, stroke: s, minX, maxX, minY, maxY, cx: (minX + maxX) / 2, w: maxX - minX, h: maxY - minY };
      });

      const totalMinX = Math.min(...strokeBoxes.map((b) => b.minX));
      const totalMaxX = Math.max(...strokeBoxes.map((b) => b.maxX));
      const totalMinY = Math.min(...strokeBoxes.map((b) => b.minY));
      const totalMaxY = Math.max(...strokeBoxes.map((b) => b.maxY));
      const totalW = totalMaxX - totalMinX;
      const totalH = totalMaxY - totalMinY;

      if (totalW < 0.55 * totalH) return [strokes];

      strokeBoxes.sort((a, b) => a.cx - b.cx);

      let bestSplitIdx = -1;
      let maxScore = -Infinity;

      for (let i = 0; i < strokeBoxes.length - 1; i += 1) {
        const leftMaxX = Math.max(...strokeBoxes.slice(0, i + 1).map((b) => b.maxX));
        const rightMinX = Math.min(...strokeBoxes.slice(i + 1).map((b) => b.minX));
        const gap = rightMinX - leftMaxX;
        const leftCx = strokeBoxes.slice(0, i + 1).reduce((sum, b) => sum + b.cx, 0) / (i + 1);
        const rightCx = strokeBoxes.slice(i + 1).reduce((sum, b) => sum + b.cx, 0) / (strokeBoxes.length - i - 1);
        const centerDist = rightCx - leftCx;

        if (gap > 0 || (gap > -0.20 * totalW && centerDist > 0.35 * totalW)) {
          const score = gap + centerDist * 0.50;
          if (score > maxScore) {
            maxScore = score;
            bestSplitIdx = i;
          }
        }
      }

      if (bestSplitIdx !== -1 && maxScore > 0.05 * totalW) {
        return [
          strokeBoxes.slice(0, bestSplitIdx + 1).map((b) => b.stroke),
          strokeBoxes.slice(bestSplitIdx + 1).map((b) => b.stroke),
        ];
      }

      return [strokes];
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

      const clusters = clusterStrokes(validStrokes);
      if (clusters.length === 1) {
        const digit = recognizeSingleDigitFromStrokes(clusters[0]);
        return digit !== null ? String(digit) : null;
      }
      if (clusters.length >= 2) {
        const d1 = recognizeSingleDigitFromStrokes(clusters[0]);
        const d2 = recognizeSingleDigitFromStrokes(clusters[1]);
        if (d1 !== null && d2 !== null) return `${d1}${d2}`;
        return null;
      }
      return null;
    }

    return { recognizeStrokes };
  })();

  // =========================================================
  // Handwriting Canvas Setup & Pointer Interaction
  // =========================================================
  let canvasCtx = null;
  let canvasStrokes = [];
  let currentStroke = [];
  let isDrawing = false;
  let activePenId = null;
  let cssCanvasWidth = 320;
  let cssCanvasHeight = 180;

  function initCanvas() {
    const canvas = dom.writeCanvas;
    if (!canvas) return;

    canvasCtx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', () => resizeCanvas());

    canvas.addEventListener('pointerdown', (e) => {
      if (!isInputPhase()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      if (e.pointerType === 'pen') {
        activePenId = e.pointerId;
      } else if (activePenId !== null && e.pointerType === 'touch') {
        return;
      }

      e.preventDefault();
      unlockAudio();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Fallback
      }

      isDrawing = true;
      const rect = canvas.getBoundingClientRect();
      const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
      currentStroke = [pt];

      canvasCtx.beginPath();
      canvasCtx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      canvasCtx.fillStyle = '#38bdf8';
      canvasCtx.fill();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      if (activePenId !== null && e.pointerType === 'touch') return;

      e.preventDefault();

      const rect = canvas.getBoundingClientRect();
      const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() };
      currentStroke.push(pt);

      if (currentStroke.length >= 2) {
        const p1 = currentStroke[currentStroke.length - 2];
        const p2 = currentStroke[currentStroke.length - 1];

        canvasCtx.beginPath();
        canvasCtx.strokeStyle = '#38bdf8';
        canvasCtx.lineWidth = 7.5;
        canvasCtx.lineCap = 'round';
        canvasCtx.lineJoin = 'round';
        canvasCtx.shadowColor = 'rgba(56, 189, 248, 0.45)';
        canvasCtx.shadowBlur = 4;

        canvasCtx.moveTo(p1.x, p1.y);
        canvasCtx.lineTo(p2.x, p2.y);
        canvasCtx.stroke();
      }
    });

    const finishStroke = (e) => {
      if (!isDrawing) return;
      if (e.pointerId === activePenId) {
        activePenId = null;
      }

      isDrawing = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Fallback
      }

      if (currentStroke.length >= 2) {
        canvasStrokes.push(currentStroke);
        currentStroke = [];
        evaluateHandwriting();
      }
    };

    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
  }

  function resizeCanvas() {
    const canvas = dom.writeCanvas;
    if (!canvas || !canvasCtx) return;

    const rect = canvas.getBoundingClientRect();
    cssCanvasWidth = rect.width || 320;
    cssCanvasHeight = rect.height || 180;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = cssCanvasWidth * dpr;
    canvas.height = cssCanvasHeight * dpr;

    canvasCtx.setTransform(1, 0, 0, 1, 0, 0);
    canvasCtx.scale(dpr, dpr);

    redrawCanvas();
  }

  function redrawCanvas() {
    if (!canvasCtx) return;
    canvasCtx.clearRect(0, 0, cssCanvasWidth, cssCanvasHeight);
    if (canvasStrokes.length === 0) return;

    canvasCtx.strokeStyle = '#38bdf8';
    canvasCtx.lineWidth = 7.5;
    canvasCtx.lineCap = 'round';
    canvasCtx.lineJoin = 'round';
    canvasCtx.shadowColor = 'rgba(56, 189, 248, 0.45)';
    canvasCtx.shadowBlur = 4;

    canvasStrokes.forEach((stroke) => {
      if (stroke.length < 2) return;
      canvasCtx.beginPath();
      canvasCtx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i += 1) {
        canvasCtx.lineTo(stroke[i].x, stroke[i].y);
      }
      canvasCtx.stroke();
    });
  }

  function clearCanvas() {
    canvasStrokes = [];
    currentStroke = [];
    if (canvasCtx) {
      canvasCtx.clearRect(0, 0, cssCanvasWidth, cssCanvasHeight);
    }
    if (dom.canvasCard) {
      dom.canvasCard.classList.remove('canvas-success', 'canvas-shake');
    }
    dom.recognizedValue.textContent = '—';
    state.typedAnswer = '';
    renderStage();
  }

  function evaluateHandwriting() {
    if (!isInputPhase()) return;

    if (canvasStrokes.length === 0) {
      dom.recognizedValue.textContent = '—';
      state.typedAnswer = '';
      renderStage();
      return;
    }

    const midX = cssCanvasWidth / 2;
    const leftStrokes = [];
    const rightStrokes = [];

    for (const stroke of canvasStrokes) {
      if (!stroke || stroke.length === 0) continue;
      let sMinX = Infinity, sMaxX = -Infinity, sMinY = Infinity, sMaxY = -Infinity;
      for (const p of stroke) {
        if (p.x < sMinX) sMinX = p.x;
        if (p.x > sMaxX) sMaxX = p.x;
        if (p.y < sMinY) sMinY = p.y;
        if (p.y > sMaxY) sMaxY = p.y;
      }
      if (stroke.length < 2 && (sMaxX - sMinX) < 4 && (sMaxY - sMinY) < 4) continue;

      const strokeCenterX = (sMinX + sMaxX) / 2;
      if (strokeCenterX < midX) {
        leftStrokes.push(stroke);
      } else {
        rightStrokes.push(stroke);
      }
    }

    const leftHasStrokes = leftStrokes.length > 0;
    const rightHasStrokes = rightStrokes.length > 0;

    if (!leftHasStrokes && !rightHasStrokes) {
      dom.recognizedValue.textContent = '—';
      state.typedAnswer = '';
      renderStage();
      return;
    }

    function recognizeBox(strokes) {
      if (!strokes || strokes.length === 0) return null;
      if (mnistCNN.isAvailable()) {
        const res = mnistCNN.predictDigit(strokes);
        if (res !== null) return res.digit;
      }
      return recognizer.recognizeStrokes(strokes);
    }

    const leftDigit = leftHasStrokes ? recognizeBox(leftStrokes) : null;
    const rightDigit = rightHasStrokes ? recognizeBox(rightStrokes) : null;

    let finalAnswer = '';
    if (leftHasStrokes && !rightHasStrokes) {
      if (leftDigit !== null) finalAnswer = String(leftDigit);
    } else if (!leftHasStrokes && rightHasStrokes) {
      if (rightDigit !== null) finalAnswer = String(rightDigit);
    } else if (leftHasStrokes && rightHasStrokes) {
      if (leftDigit !== null && rightDigit !== null) {
        finalAnswer = `${leftDigit}${rightDigit}`;
      } else if (leftDigit !== null) {
        finalAnswer = String(leftDigit);
      } else if (rightDigit !== null) {
        finalAnswer = String(rightDigit);
      }
    }

    if (finalAnswer !== '') {
      dom.recognizedValue.textContent = finalAnswer;
      state.typedAnswer = finalAnswer;
    } else {
      dom.recognizedValue.textContent = '—';
      state.typedAnswer = '';
    }

    renderStage();
  }

  // --- Rendering Helpers (GreaterthanLesserthanGame Scoreboard & Emoji Feedback) ---
  function applyCardAppearance(cardEl, digitEl, value, theme) {
    digitEl.textContent = String(value);
    cardEl.classList.remove('number-card--blue', 'number-card--coral');
    cardEl.classList.add(theme === 'blue' ? 'number-card--blue' : 'number-card--coral');
  }

  function cloneStrokes(strokes) {
    return Array.isArray(strokes) ? strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y }))) : [];
  }

  function renderScoreboard() {
    if (!dom.scoreboard) return;
    dom.scoreboard.innerHTML = '';

    if (state.totalRounds <= 15) {
      for (let i = 0; i < state.totalRounds; i += 1) {
        const round = state.rounds[i];
        const marker = document.createElement('span');
        if (round && round.result === 'tick') {
          marker.innerText = '✅';
          if (state.phase === 'GAME_OVER' || state.phase === 'REVIEW') {
            marker.style.cursor = 'pointer';
            marker.title = `Tap to inspect Round ${i + 1}`;
            marker.className = 'inline-flex items-center justify-center rounded-full px-0.5 transition-all';
            if (state.phase === 'REVIEW' && i === state.reviewIndex) {
              marker.style.transform = 'scale(1.28)';
              marker.style.boxShadow = '0 0 0 2px #818cf8';
              marker.style.background = 'rgba(99, 102, 241, 0.35)';
            }
            marker.addEventListener('click', (e) => {
              e.stopPropagation();
              if (state.phase === 'REVIEW') renderReviewRound(i);
              else enterReviewMode(i);
            });
          }
        } else if (round && round.result === 'cross') {
          marker.innerText = '❌';
          if (state.phase === 'GAME_OVER' || state.phase === 'REVIEW') {
            marker.style.cursor = 'pointer';
            marker.title = `Tap to inspect Round ${i + 1}`;
            marker.className = 'inline-flex items-center justify-center rounded-full px-0.5 transition-all';
            if (state.phase === 'REVIEW' && i === state.reviewIndex) {
              marker.style.transform = 'scale(1.28)';
              marker.style.boxShadow = '0 0 0 2px #818cf8';
              marker.style.background = 'rgba(99, 102, 241, 0.35)';
            }
            marker.addEventListener('click', (e) => {
              e.stopPropagation();
              if (state.phase === 'REVIEW') renderReviewRound(i);
              else enterReviewMode(i);
            });
          }
        } else {
          marker.innerText = '⚪';
          marker.style.opacity = (i === state.currentRoundIndex && state.phase !== 'GAME_OVER' && state.phase !== 'REVIEW') ? '0.75' : '0.3';
        }
        dom.scoreboard.appendChild(marker);
      }
    } else {
      const completedCount = state.rounds.filter((r) => r.result !== null).length;
      const correctCount = state.rounds.filter((r) => r.result === 'tick').length;
      const wrongCount = completedCount - correctCount;
      dom.scoreboard.innerHTML = `
        <span class="text-sm font-black text-indigo-200">Round: ${completedCount} / ${state.totalRounds}</span>
        <span class="text-slate-500">•</span>
        <span class="text-sm font-black text-emerald-400">✅ ${correctCount}</span>
        <span class="text-sm font-black text-rose-400">❌ ${wrongCount}</span>
      `;
    }
  }

  function isInputPhase() {
    return state.phase === 'AWAITING_FIRST_ANSWER' || state.phase === 'AWAITING_SECOND_ANSWER';
  }

  function renderStage() {
    const round = state.rounds[state.currentRoundIndex];
    if (!round) return;

    const leftVal = round.swapped ? round.y : round.x;
    const leftTheme = round.swapped ? 'coral' : 'blue';
    const rightVal = round.swapped ? round.x : round.y;
    const rightTheme = round.swapped ? 'blue' : 'coral';

    applyCardAppearance(dom.leftCard, dom.leftDigit, leftVal, leftTheme);
    applyCardAppearance(dom.rightCard, dom.rightDigit, rightVal, rightTheme);

    const canType = isInputPhase();
    if (dom.canvasSubmitBtn) dom.canvasSubmitBtn.disabled = !canType;
    if (dom.clearCanvasBtn) dom.clearCanvasBtn.disabled = !canType;

    dom.feedbackBanner.classList.add('is-hidden');
    dom.feedbackBanner.classList.remove('feedback-banner--correct', 'feedback-banner--wrong');

    if (state.phase === 'ROUND_FEEDBACK') {
      dom.feedbackBanner.classList.remove('is-hidden');
      if (round.result === 'tick') {
        dom.feedbackBanner.classList.add('feedback-banner--correct');
        dom.feedbackBanner.textContent = `✓ ${round.x} + ${round.y} = ${round.y} + ${round.x} = ${round.sum}`;
      } else {
        dom.feedbackBanner.classList.add('feedback-banner--wrong');
        dom.feedbackBanner.textContent = `✗ ${round.x} + ${round.y} = ${round.y} + ${round.x} = ${round.sum}`;
      }
    }
  }

  function nudgeAnswerRequired() {
    const target = dom.canvasCard;
    if (!target) return;
    target.classList.remove('canvas-shake');
    void target.offsetWidth;
    target.classList.add('canvas-shake');
    setTimeout(() => {
      if (target) target.classList.remove('canvas-shake');
    }, 380);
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

  // --- Swap Animation ---
  async function runSwapAnimation() {
    if (state.phase !== 'AWAITING_FIRST_ANSWER') return;
    const round = state.rounds[state.currentRoundIndex];
    if (!round || round.swapped) return;

    state.phase = 'ANIMATING_SWAP';
    renderStage();

    const leftRect = dom.leftCard.getBoundingClientRect();
    const rightRect = dom.rightCard.getBoundingClientRect();
    const dx = rightRect.left - leftRect.left;
    const arcHeight = Math.min(68, Math.max(38, Math.abs(dx) * 0.22));

    dom.leftCard.style.zIndex = '5';
    dom.rightCard.style.zIndex = '2';
    dom.plusSymbol.classList.add('operator-symbol--pulse');

    const leftKeyframes = [
      { transform: 'translate(0px, 0px) scale(1)' },
      { transform: `translate(${dx * 0.25}px, ${-arcHeight * 0.72}px) scale(1.05)` },
      { transform: `translate(${dx * 0.5}px, ${-arcHeight}px) scale(1.08)` },
      { transform: `translate(${dx * 0.75}px, ${-arcHeight * 0.72}px) scale(1.05)` },
      { transform: `translate(${dx}px, 0px) scale(1)` },
    ];

    const rightKeyframes = [
      { transform: 'translate(0px, 0px) scale(1)' },
      { transform: `translate(${-dx * 0.25}px, ${arcHeight * 0.72}px) scale(0.96)` },
      { transform: `translate(${-dx * 0.5}px, ${arcHeight}px) scale(0.94)` },
      { transform: `translate(${-dx * 0.75}px, ${arcHeight * 0.72}px) scale(0.96)` },
      { transform: `translate(${-dx}px, 0px) scale(1)` },
    ];

    const timing = {
      duration: SWAP_DURATION_MS,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    };

    const animLeft = dom.leftCard.animate(leftKeyframes, timing);
    const animRight = dom.rightCard.animate(rightKeyframes, timing);
    state.activeAnimations = [animLeft, animRight];

    try {
      await Promise.all([animLeft.finished, animRight.finished]);
    } catch {
      return;
    }

    if (state.phase !== 'ANIMATING_SWAP') return;

    round.swapped = true;
    state.phase = 'AWAITING_SECOND_ANSWER';

    clearCanvas();
    renderStage();
    animLeft.cancel();
    animRight.cancel();
    state.activeAnimations = [];
    dom.leftCard.style.zIndex = '';
    dom.rightCard.style.zIndex = '';
    dom.plusSymbol.classList.remove('operator-symbol--pulse');
  }

  // --- Reflection Next Prompt (Matches GreaterthanLesserthanGame) ---
  function showNextPrompt() {
    state.isWaitingForNext = true;
    if (dom.nextBtn) {
      dom.nextBtn.style.display = 'inline-flex';
      dom.nextBtn.style.animation = 'overlayPopIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
      if (state.currentRoundIndex + 1 >= state.totalRounds) {
        dom.nextBtn.innerHTML = 'See Results 🎉';
      } else {
        dom.nextBtn.innerHTML = 'Next ➡️';
      }
    }
    if (dom.scoreboard) {
      dom.scoreboard.classList.add('scoreboard-active-tap');
    }
  }

  function goToNextRound() {
    if (!state.isWaitingForNext) return;
    state.isWaitingForNext = false;

    if (dom.nextBtn) dom.nextBtn.style.display = 'none';
    if (dom.scoreboard) dom.scoreboard.classList.remove('scoreboard-active-tap');

    if (state.currentRoundIndex + 1 < state.totalRounds) {
      state.currentRoundIndex += 1;
      state.typedAnswer = '';
      state.phase = 'AWAITING_FIRST_ANSWER';
      clearCanvas();
      renderScoreboard();
      renderStage();
    } else {
      showSummary();
    }
  }

  // --- Grading ---
  function gradeRound(isCorrect) {
    if (!isInputPhase()) return;
    const round = state.rounds[state.currentRoundIndex];
    if (!round) return;

    round.result = isCorrect ? 'tick' : 'cross';
    window._swapCloudTracker?.recordRound({
      round: state.currentRoundIndex + 1,
      x: round.x,
      y: round.y,
      sum: round.sum,
      correct: isCorrect
    });
    state.phase = 'ROUND_FEEDBACK';

    if (dom.canvasCard) {
      dom.canvasCard.classList.remove('canvas-success', 'canvas-shake');
      dom.canvasCard.classList.add(isCorrect ? 'canvas-success' : 'canvas-shake');
    }

    renderScoreboard();
    renderStage();
    showEmojiFeedback(isCorrect);

    if (isCorrect) {
      playCorrectSound();
    } else {
      playWrongSound();
    }

    clearTimeout(state.nextTimerId);
    state.nextTimerId = setTimeout(() => {
      if (state.phase === 'ROUND_FEEDBACK') {
        showNextPrompt();
      }
    }, 450);
  }

  function renderReviewRound(idx) {
    const round = state.rounds[idx];
    if (!round) return;
    state.reviewIndex = idx;
    state.currentRoundIndex = idx;

    const showSwapped = round.secondAnswer !== null;
    const leftVal = showSwapped ? round.y : round.x;
    const leftTheme = showSwapped ? 'coral' : 'blue';
    const rightVal = showSwapped ? round.x : round.y;
    const rightTheme = showSwapped ? 'blue' : 'coral';

    applyCardAppearance(dom.leftCard, dom.leftDigit, leftVal, leftTheme);
    applyCardAppearance(dom.rightCard, dom.rightDigit, rightVal, rightTheme);

    if (dom.canvasSubmitBtn) dom.canvasSubmitBtn.disabled = true;
    if (dom.clearCanvasBtn) dom.clearCanvasBtn.disabled = true;

    const reviewStrokes = showSwapped ? round.secondStrokes : round.firstStrokes;
    const shownAnswer = showSwapped ? round.secondAnswer : round.firstAnswer;
    canvasStrokes = cloneStrokes(reviewStrokes);
    currentStroke = [];
    redrawCanvas();
    if (dom.recognizedValue) {
      dom.recognizedValue.textContent = shownAnswer !== null ? String(shownAnswer) : '—';
    }

    const isTick = round.result === 'tick';
    if (dom.canvasCard) {
      dom.canvasCard.classList.remove('canvas-success', 'canvas-shake');
      dom.canvasCard.classList.add(isTick ? 'canvas-success' : 'canvas-shake');
    }

    if (dom.feedbackBanner) {
      dom.feedbackBanner.classList.remove('is-hidden', 'feedback-banner--correct', 'feedback-banner--wrong');
      dom.feedbackBanner.classList.add(isTick ? 'feedback-banner--correct' : 'feedback-banner--wrong');
      const firstStr = round.firstAnswer !== null ? round.firstAnswer : '—';
      const secondStr = round.secondAnswer !== null ? ` • 2nd: ${round.secondAnswer}` : '';
      dom.feedbackBanner.textContent = isTick
        ? `✓ ${round.x} + ${round.y} = ${round.y} + ${round.x} = ${round.sum}`
        : `✗ 1st: ${firstStr}${secondStr} • Answer: ${round.sum}`;
    }

    let reviewBar = document.getElementById('review-bar');
    if (!reviewBar) {
      reviewBar = document.createElement('div');
      reviewBar.id = 'review-bar';
      reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
      document.body.appendChild(reviewBar);
    }

    const prevBtnHtml = `<button type="button" id="revPrevBtn" ${idx <= 0 ? 'disabled' : ''} class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>`;
    const nextBtnHtml = `<button type="button" id="revNextBtn" ${idx >= state.totalRounds - 1 ? 'disabled' : ''} class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>`;
    const firstStr = round.firstAnswer !== null ? round.firstAnswer : '—';
    const secondPart = round.secondAnswer !== null ? ` / 2nd: <b>${round.secondAnswer}</b>` : '';

    reviewBar.innerHTML = `
      ${prevBtnHtml}
      <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
        <span class="text-indigo-300 font-black">R${idx + 1}:</span>
        <span class="${isTick ? 'text-emerald-300' : 'text-rose-300'}">You: <b>${firstStr}</b>${secondPart}</span>
        <span class="text-slate-400 mx-1">•</span>
        <span class="text-emerald-300">Answer: <b>${round.sum}</b></span>
      </div>
      ${nextBtnHtml}
      <button type="button" id="revBackBtn" class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
    `;

    const pBtn = document.getElementById('revPrevBtn');
    const nBtn = document.getElementById('revNextBtn');
    const bBtn = document.getElementById('revBackBtn');
    if (pBtn) pBtn.addEventListener('click', () => renderReviewRound(idx - 1));
    if (nBtn) nBtn.addEventListener('click', () => renderReviewRound(idx + 1));
    if (bBtn) bBtn.addEventListener('click', () => exitReviewMode());

    renderScoreboard();
  }

  function enterReviewMode(startIdx = 0) {
    if (!state.rounds.length) return;
    state.phase = 'REVIEW';
    state.reviewIndex = Math.max(0, Math.min(startIdx, state.rounds.length - 1));
    if (dom.summaryOverlay) dom.summaryOverlay.classList.add('is-hidden');
    if (dom.nextBtn) dom.nextBtn.style.display = 'none';
    if (dom.scoreboard) dom.scoreboard.classList.remove('scoreboard-active-tap');
    renderReviewRound(state.reviewIndex);
  }

  function exitReviewMode() {
    const bar = document.getElementById('review-bar');
    if (bar) bar.remove();
    showSummary();
  }

  function showSummary() {
    const bar = document.getElementById('review-bar');
    if (bar) bar.remove();
    state.phase = 'GAME_OVER';
    state.gameOverEnteredAt = performance.now();
    renderScoreboard();

    const ticks = state.rounds.filter((r) => r.result === 'tick').length;
    const total = state.totalRounds;
    dom.summaryScoreNumber.textContent = `Score: ${ticks} / ${total}`;

    if (ticks === total) {
      dom.summaryTitle.textContent = '🎉 Amazing Job!';
      dom.summarySubtitle.innerHTML = 'Perfect score! <strong>x + y = y + x</strong>';
    } else if (ticks >= Math.ceil(total * 0.7)) {
      dom.summaryTitle.textContent = '🎉 Awesome Job!';
      dom.summarySubtitle.innerHTML = 'You mastered swapping numbers: <strong>x + y = y + x</strong>';
    } else {
      dom.summaryTitle.textContent = '🎉 Great Effort!';
      dom.summarySubtitle.innerHTML = 'Order doesn\'t change the sum: <strong>x + y = y + x</strong>';
    }

    dom.summaryList.innerHTML = '';
    state.rounds.forEach((round, idx) => {
      const li = document.createElement('li');
      const isTick = round.result === 'tick';
      li.className = `summary-item ${isTick ? 'summary-item--tick' : 'summary-item--cross'} cursor-pointer`;
      li.innerHTML = `
        <span class="summary-item__round">#${idx + 1}</span>
        <span class="summary-item__eq">${round.x} + ${round.y} = ${round.y} + ${round.x} = ${round.sum}</span>
        <span aria-label="${isTick ? 'Correct' : 'Incorrect'}">${isTick ? '✅' : '❌'}</span>
      `;
      li.addEventListener('click', () => enterReviewMode(idx));
      dom.summaryList.appendChild(li);
    });

    dom.summaryOverlay.classList.remove('is-hidden');
    playFanfareSound();

    if (window._swapCloudTracker) {
      const completed = state.rounds.filter((r) => r.result !== null).length;
      if (completed > 0) {
        const syncPromise = window._swapCloudTracker.finishSession({
          levelLabel: 'Single-Digit Swap',
          modeKey: `swap_${total}r`,
          config: { totalRounds: total },
          score: ticks,
          totalRounds: total
        });
        window.CloudSync?.appendScoreCardStats(dom.summaryOverlay, syncPromise, 0);
      }
    }
  }

  function startNewGame() {
    const bar = document.getElementById('review-bar');
    if (bar) bar.remove();
    clearTimeout(state.nextTimerId);
    state.nextTimerId = null;
    state.isWaitingForNext = false;

    if (dom.nextBtn) dom.nextBtn.style.display = 'none';
    if (dom.scoreboard) dom.scoreboard.classList.remove('scoreboard-active-tap');

    state.activeAnimations.forEach((anim) => {
      try {
        anim.cancel();
      } catch {
        // Ignore
      }
    });
    state.activeAnimations = [];
    dom.leftCard.style.zIndex = '';
    dom.rightCard.style.zIndex = '';
    dom.plusSymbol.classList.remove('operator-symbol--pulse');

    state.rounds = generateRounds(state.totalRounds);
    state.currentRoundIndex = 0;
    state.typedAnswer = '';
    state.phase = 'AWAITING_FIRST_ANSWER';
    window._swapCloudTracker = window._swapCloudTracker || window.CloudSync?.createSessionTracker('swap-n-add') || null;
    window._swapCloudTracker?.startSession();

    clearCanvas();
    dom.summaryOverlay.classList.add('is-hidden');
    renderScoreboard();
    renderStage();
  }

  function handleSubmit() {
    if (state.isWaitingForNext) {
      goToNextRound();
      return;
    }

    if (state.phase === 'GAME_OVER') {
      if (performance.now() - state.gameOverEnteredAt >= GAME_OVER_INPUT_GUARD_MS) {
        startNewGame();
      }
      return;
    }

    if (!isInputPhase()) return;
    if (state.typedAnswer === '') {
      nudgeAnswerRequired();
      return;
    }

    const round = state.rounds[state.currentRoundIndex];
    if (!round) return;

    const entered = Number(state.typedAnswer);
    if (state.phase === 'AWAITING_FIRST_ANSWER') {
      round.firstAnswer = entered;
      round.firstStrokes = cloneStrokes(canvasStrokes);
      state.typedAnswer = '';
      if (entered === round.sum) {
        runSwapAnimation();
      } else {
        gradeRound(false);
      }
    } else if (state.phase === 'AWAITING_SECOND_ANSWER') {
      round.secondAnswer = entered;
      round.secondStrokes = cloneStrokes(canvasStrokes);
      state.typedAnswer = '';
      gradeRound(entered === round.sum);
    }
  }

  // --- Keyboard Input ---
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;

    if (dom.settingsModal && !dom.settingsModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeSettingsModal();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      unlockAudio();
      handleSubmit();
    } else if ((e.code === 'Space' || e.key === ' ') && state.phase === 'GAME_OVER') {
      e.preventDefault();
      unlockAudio();
      handleSubmit();
    }
  });

  // --- Button Listeners ---
  function bindCleanClick(btn, handler) {
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      unlockAudio();
      handler();
    });
  }

  function bindInstantTap(btn, handler) {
    if (!btn) return;

    btn.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (btn.disabled) return;
      unlockAudio();
      handler();
    });

    btn.addEventListener('click', (e) => {
      if (e.detail === 0 && !btn.disabled) {
        btn.blur();
        unlockAudio();
        handler();
      }
    });
  }

  bindInstantTap(dom.canvasSubmitBtn, () => handleSubmit());
  bindCleanClick(dom.clearCanvasBtn, () => clearCanvas());
  bindCleanClick(dom.nextBtn, () => goToNextRound());
  bindCleanClick(dom.scoreboard, () => goToNextRound());
  bindCleanClick(dom.soundBtn, () => toggleSound());
  bindCleanClick(dom.restartBtn, () => startNewGame());
  bindCleanClick(dom.settingsBtn, () => openSettingsModal());
  bindCleanClick(dom.closeSettingsBtn, () => closeSettingsModal());
  bindCleanClick(dom.cancelSettingsBtn, () => closeSettingsModal());
  bindCleanClick(dom.saveSettingsBtn, () => saveAndApplySettings());
  if (dom.roundsInput) {
    dom.roundsInput.addEventListener('input', updateSettingsUI);
  }
  if (dom.settingsModal) {
    dom.settingsModal.addEventListener('click', (e) => {
      if (e.target === dom.settingsModal) closeSettingsModal();
    });
  }
  bindCleanClick(dom.closeSummaryBtn, () => {
    if (dom.summaryOverlay) dom.summaryOverlay.classList.add('is-hidden');
  });
  bindCleanClick(dom.reviewBtn, () => enterReviewMode(0));

  // Initialize
  loadSettings();
  initCanvas();
  mnistCNN.init();
  updateSoundUI();
  startNewGame();
  window.CloudSync?.loadSettings('swap-n-add', (remote) => {
    if (!remote || state.rounds.some((r) => r.result !== null) || state.phase === 'GAME_OVER') return;
    if (remote.totalRounds >= 1 && remote.totalRounds <= 30 && state.totalRounds !== remote.totalRounds) {
      state.totalRounds = remote.totalRounds;
      if (dom.roundsInput) dom.roundsInput.value = String(state.totalRounds);
      persistLocalSettings();
      startNewGame();
    }
  });
})();
