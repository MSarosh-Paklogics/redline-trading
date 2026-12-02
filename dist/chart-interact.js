'use strict';
/* TradingView-style chart controls for the Redline chart terminal:
   - drag the chart: pan through time (left/right) with a glide after a flick; a clear up/down drag
     unlocks the price scale and the chart then follows the pointer anywhere
   - drag the time axis (bottom): zoom in/out on time
   - drag the price axis (right edge): stretch or squeeze the price scale
   - double-click the price axis or press Home / the reset button: back to auto scale
   - mouse wheel / trackpad pinch: zoom on time around the pointer, proportional to the scroll;
     Shift+wheel or trackpad sideways: scroll through time
   - keyboard on the focused chart: ←/→ pan, ↑/↓ move price, +/- zoom, Home reset
   Listens in the capture phase so a drag isn't also applied by the terminal's
   release-to-jump handler. Drawing mode and editable levels keep their own handlers.
   Vertical state lives in window.redlineChartView and is read by chartGeometry(). */
(() => {
  const view = window.redlineChartView = { yZoom: 1, yShift: 0, manual: false };
  const AXIS_FRACTION = 830 / 900;           // price labels sit right of x=830 in the 900-wide viewBox
  const TIME_AXIS = 375 / 400;               // time labels sit below y=375 in the 400-high viewBox
  const PLOT_W = 822 / 900, PLOT_H = 290 / 400;
  const MIN_BARS = 3, MAX_BARS = 5000;       // zoom as far as you like (client 2026-12-01); 5000 keeps redraws fast
  let drag = null, frameKey = null, raf = 0, zoomF = null, panAcc = 0, glide = 0;

  const frameOf = t => t?.closest?.('.chart-frame');
  const total = () => (typeof barTotal === 'function' ? barTotal() : 180);
  // Negative offset = empty space after the newest candle (drag forward, like TradingView); at least
  // 40 % of the window always keeps candles in it.
  const futureMax = () => Math.floor(barCount * 0.6);
  const clampOffset = v => Math.max(-futureMax(), Math.min(Math.max(0, total() - barCount), v));
  const resetView = () => { view.yZoom = 1; view.yShift = 0; view.manual = false; };
  // Swap the price svg, then tell the overlays (zones, EMAs, drawings) to redraw in this same frame.
  const paint = () => {
    const svg = document.querySelector('.chart-frame > svg');
    if (svg && typeof chartSVG === 'function') { svg.outerHTML = chartSVG(); dispatchEvent(new Event('redline:chart-drawn')); }
  };
  const redraw = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  const stopGlide = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
  const onAxis = (frame, clientX) => { const r = frame.getBoundingClientRect(); return clientX - r.left > r.width * AXIS_FRACTION; };
  const onTimeAxis = (frame, clientY) => { const r = frame.getBoundingClientRect(); return clientY - r.top > r.height * TIME_AXIS; };
  // Where the pointer sits across the plot (0 = left edge, 1 = right edge).
  const plotFrac = (frame, clientX) => { const r = frame.getBoundingClientRect(); return Math.max(0, Math.min(1, ((clientX - r.left) / r.width * 900 - 10) / 817)); };
  const barsPerPx = frame => barCount / (frame.getBoundingClientRect().width * PLOT_W);

  // Zoom to n visible bars, keeping the bar under the pointer (frac) where it is, like TradingView.
  function zoomTo(n, frac = 1) {
    const tot = total(), lo = Math.min(MIN_BARS, tot), hi = Math.max(lo, Math.min(MAX_BARS, tot));
    zoomF = Math.max(lo, Math.min(hi, n));
    const count = Math.round(zoomF);
    if (count === barCount) return false;
    const end = tot - chartOffset, anchor = end - barCount + frac * barCount;
    barCount = count;
    const prev = chartOffset;
    chartOffset = clampOffset(Math.round(tot - (anchor - frac * count + count)));
    // zooming never adds empty space after the newest candle; only dragging forward does
    chartOffset = Math.max(chartOffset, Math.min(0, prev));
    return true;
  }
  const zoomBase = () => (zoomF != null && Math.round(zoomF) === barCount ? zoomF : barCount);
  // Pan by a (fractional) number of bars; the remainder is kept so slow trackpad scrolls still move.
  function panBars(d) {
    panAcc += d;
    const step = Math.trunc(panAcc);
    if (!step) return false;
    panAcc -= step;
    const before = chartOffset;
    chartOffset = clampOffset(chartOffset + step);
    return chartOffset !== before;
  }

  // New symbol or timeframe starts from the auto price scale.
  setInterval(() => {
    const key = typeof symbol !== 'undefined' ? `${symbol}:${tf}` : null;
    if (key !== frameKey) { frameKey = key; resetView(); zoomF = null; panAcc = 0; }
  }, 400);

  document.addEventListener('pointerdown', e => {
    const frame = frameOf(e.target);
    stopGlide();
    if (!frame || e.button !== 0 || (typeof drawMode !== 'undefined' && drawMode) || e.target.closest('[data-edit-level]')) return;
    const g = typeof chartGeometry === 'function' ? chartGeometry() : null;
    const r = frame.getBoundingClientRect();
    drag = { frame, x: e.clientX, y: e.clientY, moved: false, axis: onAxis(frame, e.clientX), timeAxis: onTimeAxis(frame, e.clientY), offset: chartOffset, count: barCount,
      yShift: view.yShift, yZoom: view.yZoom, barsPerPx: barCount / (r.width * PLOT_W), pricePerPx: g ? (g.max - g.min) / (r.height * PLOT_H) : 0,
      samples: [{ t: e.timeStamp, x: e.clientX }] };
  }, true);

  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.frame.classList.add('is-dragging');
    if (drag.axis) {
      // price axis: stretch / squeeze the price scale (switches to a manual price scale)
      view.yZoom = Math.max(0.01, Math.min(100, drag.yZoom * Math.exp(dy * 0.006)));
      view.manual = true;
    } else if (drag.timeAxis) {
      // time axis: drag right to zoom in, left to zoom out (anchored at the newest bar)
      zoomF = drag.count; zoomTo(drag.count * Math.exp(-dx * 0.005), 1);
    } else {
      chartOffset = clampOffset(drag.offset + Math.round(dx * drag.barsPerPx));
      // free movement (client 2026-12-01): a clear up/down drag (12 px+) unlocks the price scale and the
      // chart then follows the pointer anywhere; small wobble during a sideways pan never moves price.
      // Double-click the price axis, Home or Reset view goes back to the auto scale.
      if (!view.manual && Math.abs(dy) > 12) view.manual = true;
      if (view.manual) view.yShift = drag.yShift + dy * drag.pricePerPx;
      drag.samples.push({ t: e.timeStamp, x: e.clientX });
      if (drag.samples.length > 6) drag.samples.shift();
    }
    redraw();
  }, true);

  // After a flick the chart keeps gliding and slows down.
  function startGlide(frame, samples) {
    const a = samples[0], b = samples[samples.length - 1], dt = b.t - a.t;
    if (dt <= 0 || dt > 120) return;
    let v = (b.x - a.x) / dt;                       // px per ms; right = older bars
    if (Math.abs(v) < 0.35) return;
    let last = performance.now();
    const step = now => {
      const ms = Math.min(40, now - last); last = now;
      const moved = panBars(v * ms * barsPerPx(frame));
      if (moved) paint();
      v *= Math.pow(0.94, ms / 16);
      const atEdge = chartOffset === -futureMax() || chartOffset === Math.max(0, total() - barCount);
      glide = Math.abs(v) > 0.03 && !(atEdge && !moved) ? requestAnimationFrame(step) : 0;
    };
    panAcc = 0;
    glide = requestAnimationFrame(step);
  }

  const endDrag = e => {
    if (!drag) return;
    const d = drag, wasDrag = d.moved;
    d.frame.classList.remove('is-dragging');
    drag = null;
    if (wasDrag) {
      e.stopPropagation(); e.preventDefault?.();
      if (!d.axis && !d.timeAxis && e.type === 'pointerup') startGlide(d.frame, d.samples.filter(s => e.timeStamp - s.t < 100).concat({ t: e.timeStamp, x: e.clientX }));
    }
  };
  document.addEventListener('pointerup', endDrag, true);
  document.addEventListener('pointercancel', endDrag, true);

  document.addEventListener('wheel', e => {
    const frame = frameOf(e.target);
    if (!frame) return;
    e.preventDefault(); e.stopPropagation(); stopGlide();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const sideways = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
    let changed;
    if (sideways) {
      const d = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit;
      changed = panBars(-d * barsPerPx(frame));
    } else {
      // proportional to how far the wheel / trackpad moved: one mouse notch is about 15 %, trackpads glide
      const d = Math.max(-120, Math.min(120, e.deltaY * unit));
      changed = zoomTo(zoomBase() * Math.exp(d * (e.ctrlKey ? 0.01 : 0.0014)), plotFrac(frame, e.clientX));
    }
    if (changed) redraw();
  }, { capture: true, passive: false });

  document.addEventListener('dblclick', e => {
    const frame = frameOf(e.target);
    if (!frame || !onAxis(frame, e.clientX)) return;
    e.stopPropagation(); resetView(); redraw();
  }, true);

  document.addEventListener('keydown', e => {
    if (!frameOf(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 20 : 5, g = typeof chartGeometry === 'function' ? chartGeometry() : null, pStep = g ? (g.max - g.min) * 0.05 : 0;
    const keys = {
      ArrowLeft: () => { chartOffset = clampOffset(chartOffset + step); },
      ArrowRight: () => { chartOffset = clampOffset(chartOffset - step); },
      ArrowUp: () => { view.yShift += pStep; view.manual = true; },
      ArrowDown: () => { view.yShift -= pStep; view.manual = true; },
      '+': () => { zoomTo(zoomBase() * 0.85, 1); },
      '=': () => { zoomTo(zoomBase() * 0.85, 1); },
      '-': () => { zoomTo(zoomBase() * 1.15, 1); },
      Home: () => { chartOffset = 0; resetView(); }
    };
    if (!keys[e.key]) return;
    e.preventDefault(); e.stopPropagation(); stopGlide(); keys[e.key](); redraw();
  }, true);

  // Crisp text (client 2026-11-30): the chart is drawn in a 900x400 box stretched to the frame
  // (preserveAspectRatio="none"), which squashed or widened every label. Each time a chart svg is
  // inserted, every <text> gets the inverse scale around its own anchor point, so letters keep their shape
  // and their font size is real screen pixels whatever the chart's width or height (a tall chart made
  // the axis labels twice as big before).
  function fitText(svg) {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const vb = (svg.getAttribute('viewBox') || '0 0 900 400').split(/[\s,]+/).map(Number);
    const a = vb[2] / r.width, d = vb[3] / r.height;
    if (!Number.isFinite(a) || !Number.isFinite(d)) return;
    for (const t of svg.querySelectorAll('text')) {
      if (t.hasAttribute('transform')) continue;
      const x = parseFloat(t.getAttribute('x')) || 0, y = parseFloat(t.getAttribute('y')) || 0;
      t.setAttribute('transform', `matrix(${a.toFixed(4)} 0 0 ${d.toFixed(4)} ${(x * (1 - a)).toFixed(2)} ${(y * (1 - d)).toFixed(2)})`);
    }
    // price tags on the axis (current price etc.): keep the box about 20 px tall around its label
    for (const b of svg.querySelectorAll('rect')) {
      if (b.hasAttribute('transform') || !(parseFloat(b.getAttribute('x')) >= 830)) continue;
      const y = parseFloat(b.getAttribute('y')) || 0, h = parseFloat(b.getAttribute('height')) || 0, px = h / d;
      if (!(px > 22)) continue;
      // the label drawn inside this box: centre the box on its letters (about 4.5 px above the baseline)
      const label = [...svg.querySelectorAll('text')].find(t => { const ty = parseFloat(t.getAttribute('y')); return ty >= y && ty <= y + h && parseFloat(t.getAttribute('x')) >= 830; });
      const target = label ? parseFloat(label.getAttribute('y')) - 4.5 * d : y + h / 2;
      const s = 20 / px;
      b.setAttribute('transform', `matrix(1 0 0 ${s.toFixed(4)} 0 ${(target - s * (y + h / 2)).toFixed(2)})`);
    }
  }
  const STRETCHED = '.chart-frame > svg[preserveAspectRatio="none"], .oscillator-pane svg[preserveAspectRatio="none"]';
  const fitAll = () => document.querySelectorAll(STRETCHED).forEach(fitText);
  new MutationObserver(recs => {
    for (const r of recs) for (const n of r.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches(STRETCHED)) fitText(n); else if (n.querySelector?.('svg')) n.querySelectorAll(STRETCHED).forEach(fitText);
    }
  }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  fitAll();

  // TradingView crosshair (client 2026-12-01): vertical line snapped to the candle, horizontal line at the
  // pointer, the price in a tag on the price axis and the candle time in a tag on the time axis.
  const xhFmt = (t, frame) => {
    const d = new Date(t > 1e12 ? t : t * 1000), o = { timeZone: 'America/Phoenix' };
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { ...o, weekday: 'short', day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
    const daily = typeof tf !== 'undefined' && tf === '1D';
    return `${p.weekday} ${p.day} ${p.month} '${p.year}${daily ? '' : `  ${p.hour}:${p.minute}`}`;
  };
  function crosshair(e) {
    const frame = frameOf(e.target);
    let xh = document.querySelector('.chart-frame > .tv-xh');
    if (!frame || drag?.moved || typeof chartGeometry !== 'function') { if (xh) xh.hidden = true; return; }
    if (!xh) { xh = document.createElement('div'); xh.className = 'tv-xh'; xh.innerHTML = '<i class="v"></i><i class="h"></i><b class="p"></b><b class="t"></b>'; frame.appendChild(xh); }
    let g; try { g = chartGeometry(); } catch { return; }
    if (!g?.data?.length) { xh.hidden = true; return; }
    const r = frame.getBoundingClientRect(), W = r.width, H = r.height, vx = (e.clientX - r.left) / W * 900, vy = (e.clientY - r.top) / H * 400;
    if (vx < 8 || vx > 830 || vy > 375) { xh.hidden = true; return; }
    xh.hidden = false;
    const slot = Math.max(0, Math.floor((vx - 10) / g.dx)), cx = (10 + slot * g.dx + g.dx / 2) / 900 * W;
    const last = g.data.length - 1, step = last > 0 ? g.data[last].t - g.data[last - 1].t : 0;
    const t = slot <= last ? g.data[slot]?.t : (step > 0 ? g.data[last].t + (slot - last) * step : null);
    const price = g.max - (vy - 20) / 290 * (g.max - g.min);
    const [v, h, pt, tt] = xh.children;
    v.style.left = `${cx}px`; h.style.top = `${e.clientY - r.top}px`;
    pt.style.top = `${e.clientY - r.top}px`; pt.style.left = `${830 / 900 * W}px`; pt.textContent = price.toFixed(2);
    tt.style.left = `${cx}px`; tt.style.top = `${375 / 400 * H}px`; tt.textContent = Number.isFinite(t) && t > 0 ? xhFmt(t) : '';
    tt.hidden = !tt.textContent;
  }
  document.addEventListener('pointermove', crosshair, true);
  document.addEventListener('pointerleave', () => { const xh = document.querySelector('.chart-frame > .tv-xh'); if (xh) xh.hidden = true; }, true);
  document.addEventListener('pointerout', e => { if (frameOf(e.target) && !frameOf(e.relatedTarget)) { const xh = document.querySelector('.chart-frame > .tv-xh'); if (xh) xh.hidden = true; } }, true);

  // Redraw on resize so the text is re-fitted to the new frame shape.
  let rsz = 0;
  addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(redraw, 120); });
  if (window.ResizeObserver) {   // the side panel opening / closing also changes the frame shape
    const ro = new ResizeObserver(() => { clearTimeout(rsz); rsz = setTimeout(redraw, 120); });
    setInterval(() => { const f = document.querySelector('.chart-frame'); if (f && !f.dataset.fitRo) { f.dataset.fitRo = '1'; ro.observe(f); } }, 1000);
  }

  // Live data refreshes call render(), which rebuilds the page; keep the scroll position of the
  // scrollable panels and the page so a refresh doesn't jump the user back to the top.
  const SCROLLERS = ['.terminal-inspector-content', '.terminal-drawer-content', '.terminal-drawer', '.workspace'];
  if (typeof render === 'function') {
    const baseRender = render;
    render = function () {
      const hash = location.hash, pageY = window.scrollY;
      const saved = SCROLLERS.map(sel => [sel, document.querySelector(sel)?.scrollTop || 0]);
      const out = baseRender.apply(this, arguments);
      if (location.hash === hash) {
        saved.forEach(([sel, top]) => { const el = document.querySelector(sel); if (el && top) el.scrollTop = top; });
        if (pageY) window.scrollTo(0, pageY);
      }
      return out;
    };
  }

  // The terminal's reset button also restores the auto price scale.
  document.addEventListener('click', e => { if (e.target.closest?.('[data-action="reset-chart"]')) resetView(); }, true);
})();
