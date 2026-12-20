// Compact 10s withering sunflower pace visual (pure inline SVG, zero external assets).
(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // [t, r, g, b] color stops (zero per-frame string parsing)
  const C_LEAF = [[0, 34, 197, 94], [0.45, 132, 204, 22], [0.78, 161, 98, 7], [1, 120, 53, 15]];
  const C_STEM = [[0, 22, 163, 74], [0.45, 101, 163, 13], [0.8, 133, 77, 14], [1, 107, 66, 38]];
  const C_PETAL = [[0, 250, 204, 21], [0.45, 234, 179, 8], [0.8, 180, 83, 9], [1, 120, 53, 15]];
  const C_BACK = [[0, 245, 158, 11], [0.45, 202, 138, 4], [0.8, 146, 64, 14], [1, 92, 45, 22]];
  const C_CENTER = [[0, 146, 64, 14], [1, 69, 26, 3]];
  const C_RIM = [[0, 69, 26, 3], [1, 39, 18, 4]];

  const PETAL_ORDER = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3];
  // [tOnStem, side, size, brownStart, brownEnd, dropStart, landX, landY]
  const LEAVES = [
    [0.24, -1, 1.12, 0.04, 0.20, 0.28, 88, 224],
    [0.38, 1, 1.08, 0.08, 0.23, 0.35, 192, 225],
    [0.56, -1, 1.00, 0.12, 0.26, 0.42, 108, 228],
    [0.70, 1, 0.94, 0.15, 0.28, 0.49, 172, 227]
  ];
  let uidCounter = 1;

  function ramp(stops, t) {
    const x = clamp(t);
    for (let i = 0; i < stops.length - 1; i += 1) {
      const a = stops[i];
      const b = stops[i + 1];
      if (x <= b[0]) {
        const k = (x - a[0]) / Math.max(1e-4, b[0] - a[0]);
        return `rgb(${(a[1] + (b[1] - a[1]) * k) | 0},${(a[2] + (b[2] - a[2]) * k) | 0},${(a[3] + (b[3] - a[3]) * k) | 0})`;
      }
    }
    const z = stops[stops.length - 1];
    return `rgb(${z[1]},${z[2]},${z[3]})`;
  }

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    if (attrs) {
      for (const k in attrs) n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  /**
   * Create a compact 10-second withering sunflower pace graphic inside `container`.
   * @param {HTMLElement} container
   * @param {{ durationSec?: number, width?: number|string, autoStart?: boolean }} [options]
   */
  function create(container, options = {}) {
    if (!container) return null;
    const durationSec = options.durationSec > 0 ? options.durationSec : 10;
    const widthVal = options.width !== undefined ? (typeof options.width === 'number' ? `${options.width}px` : String(options.width)) : '112px';
    const id = uidCounter++;

    const svg = el('svg', { viewBox: '46 22 204 224', role: 'img', 'aria-label': 'Sunflower pace indicator' });
    svg.style.cssText = `width:${widthVal};height:auto;display:block;overflow:visible;pointer-events:none;`;

    const defs = el('defs', null, svg);
    const sg = el('radialGradient', { id: `sf-s-${id}`, cx: '50%', cy: '35%', r: '65%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#7c4d2b' }, sg);
    el('stop', { offset: '65%', 'stop-color': '#4e2e18' }, sg);
    el('stop', { offset: '100%', 'stop-color': '#2c190c' }, sg);

    const cg = el('radialGradient', { id: `sf-c-${id}`, cx: '42%', cy: '38%', r: '62%' }, defs);
    const cs0 = el('stop', { offset: '0%', 'stop-color': '#92400e' }, cg);
    const cs1 = el('stop', { offset: '100%', 'stop-color': '#451a03' }, cg);

    // Soil mound (no pot)
    el('ellipse', { cx: 140, cy: 231, rx: 88, ry: 12, fill: 'rgba(0,0,0,0.22)' }, svg);
    el('path', { d: 'M52 228Q95 212 140 214Q185 212 228 228Q185 239 140 239Q95 239 52 228Z', fill: `url(#sf-s-${id})`, stroke: '#3b2313', 'stroke-width': 1.5 }, svg);
    [[96, 227, 2.2, '#3b2313'], [118, 231, 1.8, '#6b4423'], [164, 228, 2.4, '#3b2313'], [188, 226, 1.7, '#6b4423']].forEach(([cx, cy, r, fill]) => {
      el('circle', { cx, cy, r, fill, opacity: 0.72 }, svg);
    });

    const stem = el('path', { fill: 'none', stroke: '#16a34a', 'stroke-linecap': 'round' }, svg);
    const stemHi = el('path', { fill: 'none', stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    const leavesG = el('g', null, svg);
    const headG = el('g', null, svg);
    const backG = el('g', null, headG);
    const frontG = el('g', null, headG);
    const center = el('circle', { cx: 0, cy: 0, r: 21, fill: `url(#sf-c-${id})`, stroke: '#451a03', 'stroke-width': 2 }, headG);
    const seedsG = el('g', null, headG);
    const fallenG = el('g', null, svg);

    for (let i = 0; i < 24; i += 1) {
      const a = i * 2.39996;
      const r = Math.sqrt((i + 0.5) / 24) * 16.5;
      el('circle', { cx: (Math.cos(a) * r).toFixed(1), cy: (Math.sin(a) * r).toFixed(1), r: i < 8 ? 1.5 : 1.8, fill: 'rgba(253,224,71,0.38)' }, seedsG);
    }

    const petals = [];
    for (let i = 0; i < 16; i += 1) {
      const isBack = i % 2 === 1;
      const node = el('path', { d: 'M0-18C-7.5-27-8.5-42 0-48C8.5-42 7.5-27 0-18Z', stroke: 'rgba(120,53,15,0.35)', 'stroke-width': 0.9 }, isBack ? backG : frontG);
      const ord = PETAL_ORDER.indexOf(i);
      const dropStart = ord >= 0 ? 0.56 + ord * 0.019 : null;
      const fallen = dropStart !== null ? el('path', { d: 'M-6 0C-3.5-6.5 3.5-6.5 6 0C3.5 6.5-3.5 6.5-6 0Z', opacity: 0 }, fallenG) : null;
      petals.push({ i, ang: i * 22.5, isBack, node, fallen, dropStart, lx: 74 + ((i * 29) % 132), ly: 222 + ((i * 7) % 10), lr: ((i * 53) % 160) - 80 });
    }

    const leaves = LEAVES.map(([tStem, side, size, b0, b1, dropAt, lx, ly]) => {
      const g = el('g', null, leavesG);
      const path = el('path', { stroke: 'rgba(20,83,45,0.38)', 'stroke-width': 1.2 }, g);
      const vein = el('path', { fill: 'none', stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1.2, 'stroke-linecap': 'round' }, g);
      const fallen = el('path', { d: 'M0 0Q18-13 42 1Q18 14 0 0Z', stroke: 'rgba(69,26,3,0.42)', 'stroke-width': 1.1, opacity: 0 }, fallenG);
      return { tStem, side, size, b0, b1, dropAt, lx, ly, g, path, vein, fallen };
    });

    container.appendChild(svg);

    let elapsed = 0;
    let playing = false;
    let lastTs = null;
    let rafId = null;

    function render(sec) {
      elapsed = Math.max(0, Math.min(durationSec, sec));
      const p = elapsed / durationSec;
      const sway = Math.sin(elapsed * 2.2) * (1 - clamp(p * 1.35)) * 3;
      const bend = ease(clamp((p - 0.78) / 0.22));
      const stemAge = clamp((p - 0.30) / 0.65);

      const x1 = lerp(140, 186, bend) + sway * 0.4;
      const y1 = lerp(146, 128, bend);
      const x2 = lerp(140, 214, bend) + sway;
      const y2 = lerp(74, 206, bend);

      stem.setAttribute('d', `M140 218Q${x1.toFixed(1)} ${y1.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      stem.setAttribute('stroke', ramp(C_STEM, stemAge));
      stem.setAttribute('stroke-width', lerp(8.5, 6.5, stemAge).toFixed(1));
      stemHi.setAttribute('d', `M138 218Q${(x1 - 2).toFixed(1)} ${y1.toFixed(1)} ${(x2 - 2).toFixed(1)} ${y2.toFixed(1)}`);
      stemHi.setAttribute('opacity', (1 - stemAge * 0.85).toFixed(2));

      headG.setAttribute('transform', `translate(${x2.toFixed(1)},${y2.toFixed(1)}) rotate(${(lerp(0, 124, bend) + sway * 0.7).toFixed(1)}) scale(${lerp(1, 0.82, clamp((p - 0.55) / 0.45)).toFixed(3)})`);

      const dry = clamp((p - 0.45) / 0.55);
      center.setAttribute('r', lerp(21, 18, dry).toFixed(1));
      cs0.setAttribute('stop-color', ramp(C_CENTER, dry));
      cs1.setAttribute('stop-color', ramp(C_RIM, dry));
      seedsG.setAttribute('opacity', lerp(0.92, 0.35, dry).toFixed(2));

      for (const l of leaves) {
        const mt = 1 - l.tStem;
        const ax = mt * mt * 140 + 2 * mt * l.tStem * x1 + l.tStem * l.tStem * x2;
        const ay = mt * mt * 218 + 2 * mt * l.tStem * y1 + l.tStem * l.tStem * y2;
        const bp = clamp((p - l.b0) / (l.b1 - l.b0));
        const col = ramp(C_LEAF, bp);
        const tilt = lerp(-24, 34, ease(bp) * 0.45);
        const curl = lerp(0, 8, bp);
        const len = 46 * l.size * lerp(1, 0.86, bp);
        const th = 16.5 * l.size * lerp(1, 0.78, bp);

        l.path.setAttribute('d', `M0 0Q${(len * 0.45).toFixed(1)} ${(-th + curl * 0.35).toFixed(1)} ${len.toFixed(1)} ${curl.toFixed(1)}Q${(len * 0.45).toFixed(1)} ${(th + curl * 0.45).toFixed(1)} 0 0Z`);
        l.path.setAttribute('fill', col);
        l.vein.setAttribute('d', `M3 0Q${(len * 0.45).toFixed(1)} ${(curl * 0.4).toFixed(1)} ${(len * 0.85).toFixed(1)} ${(curl * 0.85).toFixed(1)}`);
        l.vein.setAttribute('opacity', (1 - bp * 0.65).toFixed(2));

        if (p >= l.dropAt) {
          const dp = clamp((p - l.dropAt) / 0.08);
          l.g.setAttribute('opacity', 0);
          const fx = lerp(ax + l.side * 10, l.lx, dp) + Math.sin(dp * Math.PI * 2) * 7 * (1 - dp);
          const fy = lerp(ay, l.ly, dp * dp);
          const ls = 0.78 * l.size;
          l.fallen.setAttribute('opacity', 0.96);
          l.fallen.setAttribute('fill', col);
          l.fallen.setAttribute('transform', `translate(${fx.toFixed(1)},${fy.toFixed(1)}) scale(${(l.side * ls).toFixed(2)},${ls.toFixed(2)}) rotate(${lerp(tilt, 8, dp).toFixed(1)})`);
        } else {
          l.g.setAttribute('opacity', 1);
          l.g.setAttribute('transform', `translate(${ax.toFixed(1)},${ay.toFixed(1)}) scale(${l.side},1) rotate(${tilt.toFixed(1)})`);
          l.fallen.setAttribute('opacity', 0);
        }
      }

      const pAge = clamp((p - 0.48) / 0.48);
      const curl = ease(clamp((p - 0.50) / 0.42));
      const sx = lerp(1, 0.72, curl);
      const sy = lerp(1, 0.68, curl);
      for (const pet of petals) {
        const col = ramp(pet.isBack ? C_BACK : C_PETAL, pAge);
        if (pet.dropStart !== null && p >= pet.dropStart) {
          const dp = clamp((p - pet.dropStart) / 0.11);
          pet.node.setAttribute('opacity', 0);
          const fx = lerp(x2 + Math.sin((pet.ang * Math.PI) / 180) * 20, pet.lx, dp) + Math.sin(dp * Math.PI * 2) * 8 * (1 - dp);
          const fy = lerp(y2 + 8, pet.ly, dp * dp);
          pet.fallen.setAttribute('opacity', 0.94);
          pet.fallen.setAttribute('fill', col);
          pet.fallen.setAttribute('transform', `translate(${fx.toFixed(1)},${fy.toFixed(1)}) rotate(${lerp(pet.ang, pet.lr, dp).toFixed(1)})`);
        } else {
          pet.node.setAttribute('opacity', 1);
          pet.node.setAttribute('fill', col);
          pet.node.setAttribute('transform', `rotate(${(pet.ang + Math.sin(pet.i) * curl * 8).toFixed(1)}) scale(${sx.toFixed(3)},${sy.toFixed(3)})`);
          if (pet.fallen) pet.fallen.setAttribute('opacity', 0);
        }
      }
    }

    function tick(ts) {
      if (!playing) { lastTs = null; rafId = null; return; }
      if (lastTs === null) lastTs = ts;
      const next = elapsed + Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      if (next >= durationSec) {
        render(durationSec);
        playing = false;
        lastTs = null;
        rafId = null;
        return;
      }
      render(next);
      rafId = requestAnimationFrame(tick);
    }

    function pause() {
      playing = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      lastTs = null;
    }

    function start() {
      elapsed = 0;
      playing = true;
      render(0);
      if (rafId !== null) cancelAnimationFrame(rafId);
      lastTs = null;
      rafId = requestAnimationFrame(tick);
    }

    function resume() {
      if (playing || elapsed >= durationSec) return;
      playing = true;
      lastTs = null;
      rafId = requestAnimationFrame(tick);
    }

    function reset() { pause(); render(0); }
    function setProgress(v) { pause(); render(clamp(v) * durationSec); }
    function destroy() { pause(); if (svg.parentNode) svg.parentNode.removeChild(svg); }

    render(0);
    if (options.autoStart) start();

    return { start, pause, resume, reset, setProgress, destroy, element: svg };
  }

  global.SunflowerPace = { create };
})(window);
