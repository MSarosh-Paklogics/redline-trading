'use strict';
/* Chart Indicators pull-down (client 2026-11-24, laid out like Brian's Full Chart "Indicators" menu).
   Sections in his order: Engine 22 wave nodes per degree · Engine 18 liquidity · EMA · Volume ·
   SMZ overlays · Engine 26 · Engine 25 · Engine 29 (Engine 17 removed 2026-12-01, as Brian did). Live now:
   - Institutional Zones (auto): /api/v1/es-smz-levels — the backend serves Brian's manual file
     services/core/data/es-smz-manual-zones.txt (institutional parents + NEG negotiated zones), so the
     chart follows that file whenever he edits it. ES charts only (the zones are ES prices).
   - Acc/Dist Shelves (auto): /api/v1/es-smz-shelves.
   - EMA 10 / 20 / 50 / 200 on the chart's own bars, Volume histogram (existing chart setting).
   - Engine 18 Liquidity Map (client 2026-12-01): Brian's live worker via the same-origin /engine18/live
     proxy — BUY/SELL liquidity lines, watched levels, session profile, current read.
   Items whose data feed is not wired yet are listed and marked NEXT (the client is sending them).
   Overlay only: drawn on .ci-layer inside .chart-frame, never touches the price svg; read-only GETs. */
(() => {
  const doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const KEY = 'redline-indicators-v1';
  const DEF = { traderView: false, zones: true, zoneLabels: true, shelves: true, ema: true, ema10: false, ema20: true, ema50: true, ema200: false, e18: false, e18Profile: true, e18Watched: true };
  const read = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return { ...DEF }; } };
  const P = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* private window */ } };
  const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  // Host (web/ React app, 2026-12-01): on the Lightweight Chart the same menu, zones, shelves, EMAs, Engine 18 map
  // and Trader View are drawn through window.redlineDrawHost (pixel <-> bar/price mapping). In the React app
  // (window.redlineHosted) nothing runs unless that chart page is open.
  const host = () => window.redlineDrawHost || null;
  const onChart = () => (host() ? !!host().active() : !window.redlineHosted && typeof page !== 'undefined' && page === 'chart');
  const curSymbol = () => (host() ? host().symbol() : typeof symbol !== 'undefined' ? symbol : '');
  const EMA_COL = { 10: '#f59e0b', 20: '#c084fc', 50: '#38bdf8', 200: '#f43f5e' };
  const DEGREES = ['Primary', 'Intermediate', 'Minor', 'Minute', 'Subminute', 'Micro', 'Submicro'];

  // ---------------------------------------------------------------- data (read-only)
  const D = { zones: [], shelves: [], zonesAt: null, err: null, loading: false };
  async function load() {
    if (window.redlineHosted && !onChart()) return;
    const api = window.redlineApi; if (!api || D.loading) return;
    D.loading = true;
    try {
      const [lv, sh] = await Promise.allSettled([api.esSmzLevels(), api.esSmzShelves()]);
      if (lv.status === 'fulfilled' && lv.value?.data?.ok !== false) {
        const d = lv.value.data || {}, rows = Array.isArray(d.levels) && d.levels.length ? d.levels : Array.isArray(d.levels_debug) ? d.levels_debug : (d.structures_sticky || []);
        D.zones = rows.filter(z => String(z.status || 'active').toLowerCase() === 'active').map(z => {
          const r = z.displayPriceRange || z.priceRange || [], a = n(r[0]), b = n(r[1]);
          return a == null || b == null ? null : { hi: Math.max(a, b), lo: Math.min(a, b), neg: !!z.isNegotiated, strength: n(z.strength), note: /^manual es/i.test(z.details?.facts?.sticky?.notes || '') ? '' : (z.details?.facts?.sticky?.notes || '') };   // only notes Brian wrote in the file
        }).filter(Boolean);
        D.zonesAt = d.meta?.generated_at_utc || null; D.err = null;
      } else D.err = 'zones unavailable';
      if (sh.status === 'fulfilled' && sh.value?.data?.ok !== false) {
        D.shelves = (sh.value.data?.levels || []).map(z => { const r = z.priceRange || [], a = n(r[0]), b = n(r[1]); return a == null || b == null ? null : { hi: Math.max(a, b), lo: Math.min(a, b), type: String(z.type || '').toLowerCase(), strength: n(z.strength) }; }).filter(Boolean);
      }
    } finally { D.loading = false; schedule(); }
  }


  // ---------------------------------------------------------------- Engine 18 Liquidity Map (Brian, Nov 30)
  // Mirrors Frye src/pages/engine18/liquidity/liquidityIndicatorModel.js + Engine18LiquidityMapLiveOverlay.jsx:
  // draws exactly what the live worker's snapshot says (no re-picking or moving of lines). Confirmation only.
  const E18C = { BUY: 'rgb(0,200,120)', SELL: 'rgb(235,70,70)', LAST_SEEN: 'rgb(150,150,150)', WATCHED: 'rgb(192,132,252)' };
  const E18_STALE_MS = 180000;
  const E18_SRC = { PROVEN: 'proven', REFERENCE: 'ref', PROFILE: 'profile', OWNER_ZONE: 'your zone', BOOK: 'orders' };
  const E18_STATE = { SWEPT_AND_HELD: 'swept & held', DEFENDED: 'defended', FLIPPED: 'flipped', BROKEN_FLIP: 'broken earlier', BROKEN: 'broken', LAST_SEEN: 'last seen', STALE: 'last seen' };
  const E18_WATCHED = { ARMED: 'watching', PENDING_ARM: 'armed soon', APPROACHING: 'approaching', PENETRATED: 'price beyond', RECLAIM_PENDING: 'reclaim pending', SWEPT_AND_HELD: 'swept & held', BROKEN_FLIP: 'broken', ACCEPTED_BEYOND_THEN_BACK: 'accepted beyond, back', EXPIRED: 'expired' };
  const e18 = { status: 'OFF', snap: null, reason: null, ageMs: null, at: null, busy: false };
  const e18Human = st => E18_STATE[st] || String(st || '').toLowerCase();
  const fmtK = v => { const x = Number(v); if (!Number.isFinite(x)) return null; const a = Math.abs(x); return a >= 1000 ? `${(x / 1000).toFixed(a >= 100000 ? 0 : 1)}K` : String(Math.round(x)); };
  const fmtDelta = v => { const x = Number(v); return Number.isFinite(x) ? `Δ ${x > 0 ? '+' : x < 0 ? '−' : ''}${fmtK(Math.abs(x))}` : null; };
  function e18Style(state, side) {
    const base = side === 'SELL' ? E18C.SELL : E18C.BUY;
    switch (state) {
      case 'SWEPT_AND_HELD': case 'DEFENDED': return { color: base, dash: '', alpha: 1, hidden: false };
      case 'FLIPPED': return { color: base, dash: '8 6', alpha: 0.9, hidden: false };
      case 'BROKEN_FLIP': return { color: base, dash: '3 5', alpha: 0.45, hidden: false };
      case 'BROKEN': return { color: base, dash: '2 6', alpha: 0, hidden: true };
      case 'LAST_SEEN': case 'STALE': return { color: E18C.LAST_SEEN, dash: '2 4', alpha: 0.8, hidden: false };
      default: return { color: base, dash: '', alpha: 0.85, hidden: false };
    }
  }
  function e18LineNumbers(l) {
    const hist = Array.isArray(l?.defenseHistory) ? l.defenseHistory : [], parts = [];
    const touches = Math.max(0, ...hist.map(h => Number(h.touches)).filter(Number.isFinite));
    if (touches > 0) parts.push(`defended ${touches}×`);
    if (l?.sweepsCounted != null && Number.isFinite(Number(l.sweepsCounted))) {
      const sc = Number(l.sweepsCounted), pk = Number(l.pokes) || 0;
      if (sc > 0) parts.push(`swept ${sc}×${pk > 0 ? ` (+${pk} pokes)` : ''}`); else if (pk > 0) parts.push(`${pk} pokes`);
      return parts;
    }
    const sweeps = hist.filter(h => !h.poke && (/SWEEP/i.test(String(h.type || '')) || h.state === 'SWEPT_AND_HELD')).length;
    if (sweeps > 0) parts.push(`swept ${sweeps}×`);
    return parts;
  }
  function e18WatchedParts(w) {
    const sweeps = Array.isArray(w?.sweeps) ? w.sweeps : [], parts = [];
    const swept = w?.sweepCount == null ? NaN : Number(w.sweepCount), pokes = Number(w?.pokeCount) || 0;
    if (Number.isFinite(swept) && swept > 0) parts.push(`swept ${swept}×${pokes > 0 ? ` (+${pokes} pokes)` : ''}`); else if (pokes > 0) parts.push(`${pokes} pokes`);
    const ext = w?.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
    if (Number.isFinite(ext)) parts.push(`${w.side === 'SUPPORT' ? 'low' : 'high'} ${ext}`);
    const a = w?.actionSummary;
    if (a && a.volPerMin != null) {
      parts.push(`vol ${fmtK(a.volume)}`);
      parts.push(a.xNormal != null ? `${fmtK(a.volPerMin)}/min = ${a.xNormal}× normal${a.tier && a.tier !== 'NORMAL' ? ` ${a.tier}` : ''}` : `${fmtK(a.volPerMin)}/min`);
      if (a.dominant?.side) parts.push(`${a.dominant.side} ${a.dominant.pct}%${a.oneSided ? ' one-sided' : ''}`);
      if (a.delta != null) parts.push(fmtDelta(a.delta));
      if (a.absorbed) parts.push('absorbed');
    } else {
      const flows = sweeps.map(x => x?.flowWhileBeyond).filter(Boolean);
      const sum = k => { const vals = flows.map(f => (f[k] == null ? NaN : Number(f[k]))).filter(Number.isFinite); return vals.length ? vals.reduce((x, y) => x + y, 0) : null; };
      const vol = sum('volume'), buy = sum('buyAtAsk'), sell = sum('sellAtBid');
      let delta = sum('delta'); if (delta == null && buy != null && sell != null) delta = buy - sell;
      if (vol != null) parts.push(`vol ${fmtK(vol)}`);
      if (buy != null && sell != null) parts.push(`buy ${fmtK(buy)} / sell ${fmtK(sell)}`);
      if (delta != null) parts.push(fmtDelta(delta));
    }
    const dist = w?.distancePts == null ? NaN : Number(w.distancePts);
    if ((w?.state === 'APPROACHING' || w?.state === 'ARMED') && Number.isFinite(dist)) parts.push(`${dist} pts away`);
    return parts.filter(Boolean);
  }
  // Same rules as Brian's readLivePacket; the worker now sends engine18.live.v2 (same line/watched/profile fields).
  function e18Read(packet, now = Date.now()) {
    if (!packet || typeof packet !== 'object') return { status: 'DISCONNECTED', snap: null, reason: 'NO_DATA' };
    if (packet.status === 'WARMING_UP') return { status: 'WARMING_UP', snap: null, reason: 'WARMING_UP' };
    const s = packet.snapshot;
    if (packet.status !== 'LIVE' || !s || !/^engine18\.live\.v[12]$/.test(String(s.schema)) || !Array.isArray(s.lines)) return { status: 'DISCONNECTED', snap: null, reason: 'BAD_SCHEMA' };
    const ageMs = Number.isFinite(s.t) ? now - s.t * 1000 : Infinity, h = packet.health || {};
    if (ageMs > E18_STALE_MS || h.connected === false) return { status: 'STALE', snap: s, reason: h.phase || 'OLD_SNAPSHOT', ageMs };
    return { status: 'LIVE', snap: s, reason: null, ageMs };
  }
  async function e18Load() {
    if (!P.e18 || !onChart() || e18.busy || doc.hidden || !window.redlineApi?.engine18Live) return;
    e18.busy = true;
    try { const r = await window.redlineApi.engine18Live(); Object.assign(e18, e18Read(r.data), { at: Date.now() }); }
    catch { Object.assign(e18, { status: 'DISCONNECTED', snap: null, reason: 'UNREACHABLE', at: Date.now() }); }
    finally { e18.busy = false; schedule(); }
  }
  setInterval(e18Load, 5000);
  // SVG for the map: air pockets, session profile, liquidity lines (max 2 BUY + 2 SELL from the engine) and watched levels.
  function e18Svg(Y, x0, x1, yTop, yBot) {
    const s = e18.status === 'LIVE' ? e18.snap : null; if (!s) return '';
    const inY = y => Number.isFinite(y) && y >= yTop - 2 && y <= yBot + 2;
    let out = '';
    const seen = new Set();
    for (const l of s.lines || []) for (const a of l?.airPocketsBetween || []) {
      const lo = n(a?.lo), hi = n(a?.hi); if (lo == null || hi == null || hi <= lo || seen.has(`${lo}-${hi}`)) continue; seen.add(`${lo}-${hi}`);
      const ya = Math.max(yTop, Y(hi)), yb = Math.min(yBot, Y(lo)); if (yb > ya) out += `<rect class="ci-e18-air" x="${x0.toFixed(1)}" y="${ya.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(yb - ya).toFixed(1)}"/>`;
    }
    const pr = s.profile, bins = P.e18Profile && Array.isArray(pr?.bins) ? pr.bins.filter(b => n(b?.price) != null && Number(b?.volume) >= 0) : [];
    const maxVol = bins.length ? Math.max(...bins.map(b => Number(b.volume) || 0)) : 0;
    if (maxVol > 0) {
      const binPts = n(pr.binPts) > 0 ? n(pr.binPts) : 1, wMax = (x1 - x0) * 0.16, xr = x1;
      for (const b of bins) {
        const ya = Y(Number(b.price) + binPts), yb = Y(Number(b.price)); if (!inY(ya) && !inY(yb)) continue;
        const h = Math.max(1, Math.abs(yb - ya) - 0.6), y = Math.min(ya, yb), w = (Number(b.volume) || 0) / maxVol * wMax;
        const buy = Number(b.buyAtAsk) || 0, sell = Number(b.sellAtBid) || 0, tot = buy + sell, wb = tot > 0 ? w * buy / tot : w / 2;
        out += `<rect class="ci-e18-pb" x="${(xr - w).toFixed(1)}" y="${y.toFixed(1)}" width="${wb.toFixed(1)}" height="${h.toFixed(1)}"/><rect class="ci-e18-ps" x="${(xr - w + wb).toFixed(1)}" y="${y.toFixed(1)}" width="${(w - wb).toFixed(1)}" height="${h.toFixed(1)}"/>`;
      }
      for (const [k, lab] of [['poc', 'POC'], ['vah', 'VAH'], ['val', 'VAL']]) {
        const v = n(pr[k]); if (v == null || !inY(Y(v))) continue;
        const y = Y(v); out += `<g class="ci-e18-pv ${k}"><line x1="${(xr - wMax).toFixed(1)}" x2="${xr.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text x="${(xr - wMax - 4).toFixed(1)}" y="${(y + 3).toFixed(1)}">${lab} ${v}</text></g>`;
      }
    }
    const lineG = (price, color, dash, alpha, width, label, cls) => {
      const y = Y(price); if (!inY(y)) return '';
      return `<g class="${cls}" opacity="${alpha}"><line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/><text x="${(x0 + 8).toFixed(1)}" y="${(y - 5).toFixed(1)}" fill="${color}">${E(label)}</text></g>`;
    };
    for (const l of s.lines || []) {
      const price = n(l?.price); if (price == null || (l.side !== 'BUY' && l.side !== 'SELL')) continue;
      const st = e18Style(l.state, l.side); if (st.hidden) continue;
      const sources = Array.isArray(l.sources) ? l.sources : [], strength = Number(l.strength) || sources.length;
      const label = [`${l.side} ${price} · ${sources.map(x => E18_SRC[x] || String(x).toLowerCase()).join(' + ')}${l.state ? ` · ${e18Human(l.state)}` : ''}`, ...e18LineNumbers(l)].join(' · ');
      out += lineG(price, st.color, st.dash, st.alpha, Math.max(1, Math.min(5, 1 + (strength - 1) * 1.5)), label, 'ci-e18-line');
    }
    if (P.e18Watched) for (const w of Array.isArray(s.watchedLevels) ? s.watchedLevels : []) {
      const price = n(w?.price); if (price == null || w.state === 'EXPIRED') continue;
      const dash = w.state === 'BROKEN_FLIP' ? '3 5' : w.state === 'SWEPT_AND_HELD' ? '' : '6 4';
      const src = String(w.source || '').startsWith('E22') ? 'E22' : 'owner';
      const label = [`${w.label || w.id} ${price} · ${E18_WATCHED[w.state] || String(w.state || '').replace(/_/g, ' ').toLowerCase()} (${src})`, ...e18WatchedParts(w)].join(' · ') + (w.restingOrders?.hugeOrderLevel ? ' · HUGE ORDER LEVEL' : '');
      out += lineG(price, E18C.WATCHED, dash, w.state === 'BROKEN_FLIP' ? 0.5 : 1, w.state === 'SWEPT_AND_HELD' ? 2.5 : 1.5, label, 'ci-e18-line watched');
      const ext = w.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
      if (Number.isFinite(ext) && ext !== price && inY(Y(ext))) out += `<g class="ci-e18-mark"><circle cx="${(x1 - 14).toFixed(1)}" cy="${Y(ext).toFixed(1)}" r="3.5" fill="${E18C.WATCHED}"/><text x="${(x1 - 22).toFixed(1)}" y="${(Y(ext) + 3).toFixed(1)}" fill="${E18C.WATCHED}">sweep ${w.side === 'RESISTANCE' ? 'high' : 'low'} ${ext}</text></g>`;
    }
    return out;
  }
  // Status badge + Engine 18's own current read, top-left of the chart while the map is on.
  function e18Box(el, isES) {
    let box = $('.ci-e18', el);
    if (!box) { box = doc.createElement('div'); box.className = 'ci-e18'; el.appendChild(box); }
    if (!P.e18) { box.hidden = true; return; }
    box.hidden = false;
    const BADGE = { LIVE: ['Live', 'up'], STALE: ['Stale', 'warn'], WARMING_UP: ['Warming up', 'warn'], DISCONNECTED: ['Disconnected', 'down'], OFF: ['Connecting', 'warn'] };
    const [txt, tone] = BADGE[e18.status] || BADGE.OFF, s = e18.snap, r = s?.currentRead;
    const lines = (s?.lines || []).filter(l => l.side === 'BUY' || l.side === 'SELL');
    const nb = lines.filter(l => l.side === 'BUY').length, ns = lines.filter(l => l.side === 'SELL').length;
    const html = `<b>ENGINE 18 · LIQUIDITY MAP</b> <span class="${tone}">● ${txt}</span>${s?.time ? ` <small>${E(s.time)}</small>` : ''}${!isES ? '<p>ES liquidity — open ES to see the lines.</p>' : ''}`
      + (r?.line ? `<p class="${r.side === 'SELL_SIDE' ? 'down' : r.side === 'BUY_SIDE' ? 'up' : ''}">${E(r.line)}</p>` : '')
      + (s && !lines.length && s.noLineReason ? `<p>${E(String(s.noLineReason).replace(/_/g, ' ').toLowerCase())}</p>` : '')
      + (nb > 2 || ns > 2 ? `<p class="down">Snapshot has ${nb} BUY / ${ns} SELL lines (rule is max 2 + 2)</p>` : '')
      + `<small>Rithmic trades + best bid/ask${s?.orderBook && /NOT_CONNECTED/.test(s.orderBook) ? ' · order book not connected' : ''} · confirmation only, not a buy/sell instruction</small>`;
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  // ---------------------------------------------------------------- drawing
  const emaSeries = (vals, len) => { const k = 2 / (len + 1); let prev = null; return vals.map((v, i) => (prev = i === 0 ? v : v * k + prev * (1 - k))); };
  function layer(frame) {
    let el = frame.querySelector(':scope > .ci-layer');
    if (!el) { el = doc.createElement('div'); el.className = 'ci-layer'; el.innerHTML = '<svg class="ci-svg"></svg><div class="ci-zone-note"></div>'; frame.appendChild(el); }
    return el;
  }
  let raf = 0, to = 0;
  function schedule() { if (raf) return; const run = () => { if (!raf) return; cancelAnimationFrame(raf); clearTimeout(to); raf = 0; draw(); }; raf = requestAnimationFrame(run); to = setTimeout(run, 120); }
  // Pan / zoom (chart-interact.js) redraws in the same frame as the candles, so zones and EMAs never trail behind.
  addEventListener('redline:chart-drawn', () => { if (raf) { cancelAnimationFrame(raf); clearTimeout(to); raf = 0; } draw(); });
  function drawHosted(h) {
    const v = h.view(); if (!v) return;
    const frame = v.frame, el = layer(frame), W = v.W, H = v.H, svg = $('.ci-svg', el);
    const x0 = v.box.x0, x1 = v.box.x1, yTop = 0, yBot = v.box.y1;
    const max = h.yToP(yTop), min = h.yToP(yBot);
    const Y = p => h.pToY(p);
    const inView = (hi, lo) => Number.isFinite(min) && Number.isFinite(max) && hi >= Math.min(min, max) && lo <= Math.max(min, max);
    const band = (hi, lo, cls, label) => { const a = Math.max(yTop, Y(hi)), b = Math.min(yBot, Y(lo)); if (!(b > a)) return ''; const mid = (a + b) / 2; return `<g class="${cls}"><rect x="${x0.toFixed(1)}" y="${a.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${Math.max(1.5, b - a).toFixed(1)}"/><line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${a.toFixed(1)}" y2="${a.toFixed(1)}"/><line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${b.toFixed(1)}" y2="${b.toFixed(1)}"/>${P.zoneLabels && label ? `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${(mid + 4).toFixed(1)}">${E(label)}</text>` : ''}</g>`; };
    const isES = /^(ES|MES)/.test(String(curSymbol()).toUpperCase());
    let out = '';
    if (P.shelves && isES) out += D.shelves.filter(z => inView(z.hi, z.lo)).map(z => band(z.hi, z.lo, `ci-shelf ${z.type === 'distribution' ? 'dist' : 'acc'}`, `ES ${z.type === 'distribution' ? 'Distribution' : 'Accumulation'}${z.strength != null ? ` ${Math.round(z.strength)}` : ''}`)).join('');
    if (P.zones && isES) {
      const zs = D.zones.filter(z => inView(z.hi, z.lo)).sort((a, b) => a.neg - b.neg);
      out += zs.map(z => band(z.hi, z.lo, z.neg ? 'ci-zone neg' : 'ci-zone inst', z.neg ? `Negotiated ${z.lo.toFixed(2)}–${z.hi.toFixed(2)}` : `Institutional${z.strength != null ? ` ${Math.round(z.strength)}` : ''}${z.note ? ` · ${z.note}` : ''}`)).join('');
    }
    if (P.ema && v.all.length) {
      const closes = v.all.map(b => b.c), k0 = Math.max(0, Math.floor(h.xToK(x0)) - 1), k1 = Math.min(v.all.length - 1, Math.ceil(h.xToK(x1)) + 1);
      for (const len of [10, 20, 50, 200]) {
        if (!P[`ema${len}`]) continue;
        const e = emaSeries(closes, len), pts = [];
        for (let i = Math.max(k0, len - 1); i <= k1; i++) if (Number.isFinite(e[i])) pts.push(`${h.kToX(i).toFixed(1)},${Y(e[i]).toFixed(1)}`);
        if (pts.length > 1) out += `<polyline class="ci-ema" points="${pts.join(' ')}" stroke="${EMA_COL[len]}"/>`;
      }
    }
    if (P.e18 && isES) out += e18Svg(Y, x0, x1, yTop, yBot);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = `<defs><clipPath id="ciClip"><rect x="${x0.toFixed(1)}" y="0" width="${(x1 - x0).toFixed(1)}" height="${yBot.toFixed(1)}"/></clipPath></defs><g clip-path="url(#ciClip)">${out}</g>`;
    e18Box(el, isES); tvPlace();
    const note = $('.ci-zone-note', el);
    note.textContent = P.zones && !isES ? 'Institutional zones are ES prices — open ES to see them' : '';
    note.hidden = !note.textContent;
  }
  function draw() {
    if (host()) { if (onChart()) drawHosted(host()); return; }
    if (!onChart() || typeof chartGeometry !== 'function') return;
    const frame = $('.chart-frame'); if (!frame) return;
    let g; try { g = chartGeometry(); } catch { return; }
    if (!g?.data?.length || !(g.max > g.min)) return;
    const el = layer(frame), W = frame.clientWidth, H = frame.clientHeight, svg = $('.ci-svg', el);
    const X = vx => vx / 900 * W, Y = p => g.y(p) / 400 * H, x0 = X(8), x1 = X(830), yTop = 0, yBot = 375 / 400 * H;
    const inView = (hi, lo) => hi >= g.min && lo <= g.max;
    const band = (hi, lo, cls, label) => { const a = Math.max(yTop, Y(hi)), b = Math.min(yBot, Y(lo)); if (b <= a) return ''; const mid = (a + b) / 2; return `<g class="${cls}"><rect x="${x0.toFixed(1)}" y="${a.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${Math.max(1.5, b - a).toFixed(1)}"/><line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${a.toFixed(1)}" y2="${a.toFixed(1)}"/><line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${b.toFixed(1)}" y2="${b.toFixed(1)}"/>${P.zoneLabels && label ? `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${(mid + 4).toFixed(1)}">${E(label)}</text>` : ''}</g>`; };
    const isES = typeof symbol !== 'undefined' && /^(ES|MES)/.test(String(symbol).toUpperCase());
    let out = '';
    if (P.shelves && isES) out += D.shelves.filter(z => inView(z.hi, z.lo)).map(z => band(z.hi, z.lo, `ci-shelf ${z.type === 'distribution' ? 'dist' : 'acc'}`, `ES ${z.type === 'distribution' ? 'Distribution' : 'Accumulation'}${z.strength != null ? ` ${Math.round(z.strength)}` : ''}`)).join('');
    if (P.zones && isES) {
      // parents first so the negotiated (NEG) zones sit on top of them
      const zs = D.zones.filter(z => inView(z.hi, z.lo)).sort((a, b) => a.neg - b.neg);
      out += zs.map(z => band(z.hi, z.lo, z.neg ? 'ci-zone neg' : 'ci-zone inst', z.neg ? `Negotiated ${z.lo.toFixed(2)}–${z.hi.toFixed(2)}` : `Institutional${z.strength != null ? ` ${Math.round(z.strength)}` : ''}${z.note ? ` · ${z.note}` : ''}`)).join('');
    }
    if (P.ema) {
      const closes = g.s.all.map(b => b.c);
      for (const len of [10, 20, 50, 200]) {
        if (!P[`ema${len}`]) continue;
        const e = emaSeries(closes, len).slice(g.start, g.end), pts = [];
        e.forEach((v, i) => { if (g.start + i >= len - 1 && Number.isFinite(v)) pts.push(`${X(g.x(i)).toFixed(1)},${Y(v).toFixed(1)}`); });
        if (pts.length > 1) out += `<polyline class="ci-ema" points="${pts.join(' ')}" stroke="${EMA_COL[len]}"/>`;
      }
    }
    if (P.e18 && isES) out += e18Svg(Y, x0, x1, yTop, yBot);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = `<defs><clipPath id="ciClip"><rect x="${x0.toFixed(1)}" y="0" width="${(x1 - x0).toFixed(1)}" height="${yBot.toFixed(1)}"/></clipPath></defs><g clip-path="url(#ciClip)">${out}</g>`;
    e18Box(el, isES); tvPlace(); paintRange();
    const note = $('.ci-zone-note', el);
    note.textContent = P.zones && !isES ? 'Institutional zones are ES prices — open ES to see them' : '';
    note.hidden = !note.textContent;
  }


  // ---------------------------------------------------------------- Trader View (Brian 2026-11-24)
  // Mirrors Frye-Dashboard src/pages/traderView/TraderViewPage.jsx: one display-only route,
  // GET /api/v1/trader-view?symbol=ES (traderView.v1), polled every 15 s while open; the last good
  // reading stays on screen if a refresh fails. Card titles/questions are his design text; every value
  // comes from the response. Sits over the chart but outside .chart-frame, so scrolling the panel never
  // pans or zooms the chart.
  const TV_CARDS = [
    ['location', 'Engine 26 · Location', 'Where is the trade?'],
    ['reaction', 'Engine 3 · Price reaction', 'Are buyers or sellers in control at the zone?'],
    ['participation', 'Engine 4 · Volume', 'Is real money behind the move?'],
    ['permission', 'Engine 6 · Permission', 'Can the paper trade go?'],
    ['structure', 'Engine 22 · Micro wave count', 'Where are we on the Micro chart?'],
    ['marketContext', 'Market context · Engines 25 / 29 + ES Master', 'Is the bigger picture helping?']
  ];
  const PIPE_NAMES = { location: 'Location', reaction: 'Reaction', participation: 'Volume', permission: 'Permission' };
  const TF_ORDER = [['10m', '10m'], ['30m', '30m'], ['1h', '1H'], ['4h', '4H'], ['1d', 'Daily'], ['eod', 'EOD']];
  const STATUS = ['READY', 'WAITING', 'BLOCKED', 'INFO', 'UNAVAILABLE'];
  const TV = { data: null, err: null, loading: false, timer: 0, open: {}, all: false };
  const hum = v => {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v !== 'string') return String(v);
    const words = t => { const x = t.replace(/_/g, ' ').toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
    if (/^[A-Z0-9_]+$/.test(v)) return v.includes('_') ? words(v) : v;
    return v.replace(/\b[A-Z0-9]+(?:_[A-Z0-9]+)+\b/g, words);
  };
  const price = v => typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
  const azTime = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix' }) + ' AZ' : '—'; };
  const chipOf = (st, text) => { const up = String(st || '').toUpperCase(), cls = STATUS.includes(up) ? up : ['LIVE', 'STALE', 'SAMPLE'].includes(up) ? up : 'UNAVAILABLE'; return `<span class="tvp-chip tvp-${cls}">${E(text || cls)}</span>`; };
  const kvHtml = (label, value) => {
    const raw = String(label ?? ''), tag = /\(shadow\)/i.test(raw) ? '<span class="tvp-tag shadow">Shadow</span>' : /\(research\)/i.test(raw) ? '<span class="tvp-tag research">Research</span>' : /\(diagnostic\)/i.test(raw) ? '<span class="tvp-tag diag">Diagnostic</span>' : '';
    return `<div class="tvp-kv${/\(research\)/i.test(raw) ? ' research' : ''}"><small>${E(raw.replace(/\s*\((shadow|research|diagnostic)\)\s*/i, ' ').trim())}${tag}</small><b>${E(hum(value))}</b></div>`;
  };
  function rows(obj, skip = [], prefix = '', out = []) {
    if (!obj || typeof obj !== 'object' || out.length > 80) return out;
    for (const [k, v] of Object.entries(obj)) {
      if (skip.includes(k)) continue;
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) rows(v, [], key, out);
      else out.push(`<div class="tvp-drow"><span>${E(key)}</span><b>${E(Array.isArray(v) ? (v.length ? v.map(x => typeof x === 'object' ? JSON.stringify(x) : hum(String(x))).join(', ') : '—') : hum(v == null ? null : String(v)))}</b></div>`);
    }
    return out;
  }
  const tfTable = (title, src, data) => {
    if (!data || typeof data !== 'object') return '';
    const cols = TF_ORDER.filter(([k]) => data[k]);
    if (!cols.length) return '';
    return `<p class="tvp-sub" title="${E(src || '')}">${E(title)}</p><table class="tvp-table"><thead><tr>${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody><tr>${cols.map(([k]) => `<td>${typeof data[k].score === 'number' ? Math.round(data[k].score) : '—'} <span>${E(data[k].state || '')}</span></td>`).join('')}</tr></tbody></table>`;
  };
  function cardExtras(key, sec) {
    const d = sec?.details || {};
    if (key === 'reaction') {
      const tf = d.timeframes; if (!tf) return '';
      return `<p class="tvp-sub">Timeframe evidence only · Engine 3's official direction above decides</p><div class="tvp-facts">${[['1-min (forming)', tf.oneMinute?.state], ['5-min (last completed)', tf.fiveMinute?.completedState ?? tf.fiveMinute?.state], ['10-min (last completed)', tf.tenMinute?.completedState ?? tf.tenMinute?.state]].map(([l, v]) => kvHtml(l, v)).join('')}</div>`;
    }
    if (key === 'marketContext') return tfTable('ES price trend (ES Master lights)', d.esTrendSource, d.esTrendByTimeframe) + tfTable('Market breadth (whole-market internals)', d.marketBreadthSource, d.marketBreadthByTimeframe);
    const w = d.displayWarnings;
    return Array.isArray(w) && w.length ? w.map(x => `<p class="tvp-warn">⚠ ${E(x.meaning || x.code)}${Array.isArray(x.levels) && x.levels.length ? ` (${x.levels.map(price).join(', ')})` : ''}</p>`).join('') : '';
  }
  function cardDetails(key, sec) {
    const d = sec?.details || {};
    if (key === 'reaction') { const tf = d.timeframes || {}; return ['oneMinute', 'fiveMinute', 'tenMinute'].filter(k => tf[k]).map(k => `<div class="tvp-drow"><span>${k}</span><b>now ${E(hum(tf[k].state))} / ${E(hum(tf[k].direction))} / ${E(hum(tf[k].quality))} · last completed ${E(hum(tf[k].completedState))} / ${E(hum(tf[k].completedDirection))}</b></div>`).join('') + (sec.explain ? `<p class="tvp-sub">Why Engine 3 is waiting</p>${rows(sec.explain).join('')}` : ''); }
    if (key === 'participation') return `${d.shadow ? `<p class="tvp-sub">Engine 4 v2 <span class="tvp-tag shadow">Shadow</span></p>${rows(d.shadow).join('')}` : ''}${d.canonicalLegacyRatio ? `<p class="tvp-sub">Legacy bar-to-bar ratio (details only)</p>${rows(d.canonicalLegacyRatio).join('')}` : ''}${rows(d, ['shadow', 'canonicalLegacyRatio']).join('')}`;
    if (key === 'marketContext') return `${d.engine25 ? `<p class="tvp-sub">Engine 25 · market health</p>${rows(d.engine25).join('')}` : ''}${d.engine29 ? `<p class="tvp-sub">Engine 29</p>${rows(d.engine29).join('')}` : ''}${d.ema10m ? `<p class="tvp-sub">10-minute EMA (display heuristic)</p>${rows(d.ema10m).join('')}` : ''}`;
    return rows(d, ['displayWarnings']).join('');
  }
  function tvHtml() {
    const data = TV.data;
    const head = `<div class="tvp-bar"><b>Trader View</b><span>ES · Strategy 1 · display only</span><button type="button" class="tvp-x" data-tvp-close aria-label="Close Trader View">×</button></div>`;
    if (!data) return head + `<div class="tvp-body"><p class="tvp-banner ${TV.loading ? 'info' : ''}">${TV.loading ? 'Loading Trader View…' : `Trader View unavailable${TV.err ? `: ${E(TV.err)}` : '.'}`}</p></div>`;
    const sec = data.sections || {}, v = data.verdict || {}, md = data.marketDirection || {}, fr = data.freshness || {};
    const zone = (sec.location?.facts || []).find(f => String(f.label).toLowerCase() === 'zone')?.value;
    const mdText = md.state && md.state !== 'UNAVAILABLE' ? `${md.gear ? `${md.gear} · ` : ''}${md.gearLabel || hum(md.state)}${typeof md.masterScore === 'number' ? ` · ${md.masterScore}` : ''}` : 'Unavailable';
    const fresh = String(fr.status || 'UNKNOWN').toUpperCase();
    const freshTitle = [fr.snapshotAsOf ? `Snapshot ${azTime(fr.snapshotAsOf)}` : '', fr.meterAvailable === false ? 'ES Master meter unavailable' : '', ...(Array.isArray(fr.notes) ? fr.notes : []), TV.err ? `Last refresh failed: ${TV.err} (showing last good data)` : ''].filter(Boolean).join(' · ');
    const card = ([key, title, q]) => {
      const s2 = sec[key]; const open = TV.all || TV.open[key];
      if (!s2) return `<article class="tvp-card"><header><div><small>${title}</small><p>${q}</p></div>${chipOf('UNAVAILABLE')}</header><p class="tvp-muted">Not in this reading.</p></article>`;
      return `<article class="tvp-card"><header><div><small>${title}</small><p>${q}</p></div>${chipOf(s2.status)}</header>
        <h5>${E(s2.label || '—')}</h5><p class="tvp-text">${E(s2.plainEnglish || '')}</p>
        ${(s2.facts || []).length ? `<div class="tvp-facts">${s2.facts.map(f => kvHtml(f.label, f.value)).join('')}</div>` : ''}
        ${cardExtras(key, s2)}
        ${s2.waitingFor ? `<p class="tvp-wait"><b>Waiting for:</b> ${E(s2.waitingFor)}</p>` : ''}
        <button type="button" class="tvp-btn" data-tvp-card="${key}">${open ? 'Hide details' : 'Show details'}</button>
        ${open ? `<div class="tvp-details">${cardDetails(key, s2)}<p class="tvp-src">${E(s2.sourceEngine || '')} · ${E(s2.sourcePath || '')}${s2.sourceTimestamp ? ` · ${azTime(s2.sourceTimestamp)}` : ''}</p></div>` : ''}
      </article>`;
    };
    return head + `<div class="tvp-body">
      ${fresh === 'STALE' ? `<p class="tvp-banner" role="alert">STALE — the engine snapshot is old${fr.snapshotAsOf ? ` (as of ${azTime(fr.snapshotAsOf)})` : ''}. Don't act on this screen until it shows LIVE.</p>` : ''}
      ${TV.err ? `<p class="tvp-banner info">Last refresh failed (${E(TV.err)}). Showing the last good reading.</p>` : ''}
      <section class="tvp-top">
        <div><small>${E(data.symbol || 'ES')} futures · Strategy 1 · 10m</small><b class="tvp-price">${price(data.price)}</b></div>
        <div class="tvp-verdict ${v.state === 'PAPER_ALLOWED' ? 'ok' : v.state === 'NO_TRADE' ? 'no' : ''}"><span aria-hidden="true">${v.state === 'PAPER_ALLOWED' ? '✓' : '⊗'}</span><div><b>${E(v.label || 'VERDICT UNAVAILABLE')}</b><small>${E(v.plainEnglish || `Source: ${v.source || 'Engine 6'}`)}</small></div></div>
        <div><small>Market direction</small><b class="tvp-dir ${E(String(md.state || '').toLowerCase())}">${E(mdText)}</b></div>
        <div><small>Active zone</small><b class="tvp-mono">${E(zone ? hum(zone) : '—')}</b></div>
        <div class="tvp-upd"><span>Updated ${azTime(data.generatedAt)}</span><span title="${E(freshTitle)}">${chipOf(fresh)}</span>${TV.loading ? '<span class="tvp-muted">refreshing…</span>' : ''}<button type="button" class="tvp-btn" data-tvp-all>${TV.all ? 'Hide all details' : 'Show all details'}</button></div>
      </section>
      <div class="tvp-row2">
        <section class="tvp-box"><small>RIGHT NOW</small><p class="tvp-text big">${E(data.rightNow?.plainEnglish || 'No summary available.')}</p></section>
        <section class="tvp-box"><small>WHAT TURNS THIS INTO A TRADE</small><ol class="tvp-check">${(data.checklist || []).map(c => `<li class="${c.done ? 'done' : ''}"><i>${c.done ? '✓' : E(c.step)}</i><span>${E(c.label)}</span>${c.source ? `<em>${E(c.source)}</em>` : ''}</li>`).join('')}</ol></section>
      </div>
      <ol class="tvp-pipe">${(data.pipeline || []).map((pp, i) => `<li><i>${i + 1}</i><div><small>${E(pp.sourceEngine)}</small><b>${E(PIPE_NAMES[pp.key] || hum(pp.key))}</b></div>${chipOf(pp.status)}</li>`).join('')}</ol>
      <div class="tvp-cards">${TV_CARDS.map(card).join('')}</div>
      <footer class="tvp-foot"><div class="tvp-legend"><span>${chipOf('READY')} condition met</span><span>${chipOf('WAITING')} not yet, nothing wrong</span><span>${chipOf('BLOCKED')} a rule says no</span><span>${chipOf('INFO')} context only</span><span><span class="tvp-tag shadow">Shadow</span> experimental value, evidence only</span><span><span class="tvp-tag research">Research</span> owner research, not confirmed</span></div>
        <p>Paper trading only · no orders sent from this screen · final permission: ${E(data.authority?.finalPermission || 'Engine 6')}</p></footer>
    </div>`;
  }
  function tvEl() { let el = $('.tvp'); if (!el) { el = doc.createElement('div'); el.className = 'tvp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Trader View'); doc.body.appendChild(el); } return el; }
  function tvPlace() {
    const el = $('.tvp'); if (!el || el.hidden) return;
    const frame = host()?.frame() || $('.chart-frame'), r = frame ? frame.getBoundingClientRect() : { left: 0, top: 60, width: innerWidth, height: innerHeight - 60 };
    const w = Math.min(1000, Math.max(320, r.width - 32));
    el.style.width = `${w}px`; el.style.left = `${Math.round(r.left + (r.width - w) / 2)}px`;
    el.style.top = `${Math.round(r.top + 10)}px`; el.style.maxHeight = `${Math.round(Math.max(240, r.height - 20))}px`;
  }
  function tvPaint() {
    const show = P.traderView && onChart();
    let el = $('.tvp');
    if (!show) { if (el) el.hidden = true; return; }
    el = tvEl(); el.hidden = false;
    const body = el.querySelector('.tvp-body'), top = body ? body.scrollTop : 0;
    el.innerHTML = tvHtml();
    const nb = el.querySelector('.tvp-body'); if (nb) nb.scrollTop = top;
    tvPlace();
  }
  async function tvPull() {
    if (!P.traderView || !onChart() || doc.hidden || TV.loading || !window.redlineApi?.traderView) return;
    TV.loading = true; tvPaint();
    try {
      const r = await window.redlineApi.traderView('ES');
      if (r?.data?.schema !== 'traderView.v1') throw new Error('unexpected response');
      TV.data = r.data; TV.err = null;
    } catch (e) { TV.err = String(e?.message || e); }
    finally { TV.loading = false; tvPaint(); }
  }
  function tvSync() {
    clearInterval(TV.timer); TV.timer = 0;
    if (P.traderView && onChart()) { tvPull(); TV.timer = setInterval(tvPull, 15000); }
    tvPaint();
  }
  doc.addEventListener('click', e => {
    const t = e.target;
    if (t.closest?.('[data-tvp-close]')) { P.traderView = false; save(); tvSync(); paintMenu(); return; }
    if (t.closest?.('[data-tvp-all]')) { TV.all = !TV.all; if (!TV.all) TV.open = {}; tvPaint(); return; }
    const c = t.closest?.('[data-tvp-card]'); if (c) { const k = c.dataset.tvpCard; TV.open[k] = !(TV.all || TV.open[k]); if (TV.all && !TV.open[k]) { TV.all = false; TV_CARDS.forEach(([x]) => { TV.open[x] = x !== k; }); } tvPaint(); }
  });


  // ---------------------------------------------------------------- ES range buttons (client 2026-11-25, like Brian's chart)
  // All / 50 / 100 / 200 candles; Daily, 4H and 1H open on "All" (capped at 1,500 candles so the chart stays fast).
  const RANGE_CAP = 1500, RANGE = {}, RANGE_TOT = {};   // per symbol:tf → 'all' | number | 'custom'; bar total last seen
  const esChart = () => typeof chartIsES === 'function' && chartIsES() && !!window.redlineLiveBars?.[`${symbol}:${tf}`]?.length;
  function rangeKey() { return `${symbol}:${tf}`; }
  function applyRange(sel, redrawNow) {
    if (typeof barTotal !== 'function') return;
    const total = barTotal(), want = sel === 'all' ? Math.min(total, RANGE_CAP) : Math.min(total, sel);
    if (want < 2) return;
    const changed = barCount !== want || chartOffset !== 0;
    barCount = want; chartOffset = 0; RANGE.applied = want;
    if (changed && redrawNow) { const svg = $('.chart-frame > svg'); if (svg && typeof chartSVG === 'function') svg.outerHTML = chartSVG(); }
  }
  function paintRange() {
    if (host()) return;   // the React chart has its own range buttons
    const bar = $('.pro-chart-toolbar-right'); if (!bar) return;
    let el = bar.querySelector('.es-range');
    if (!esChart()) {
      el?.remove();
      // leaving an ES "All" view: other symbols get the normal 100-candle view back
      if (RANGE.applied && barCount === RANGE.applied && typeof barTotal === 'function') { barCount = Math.min(100, barTotal()); chartOffset = 0; RANGE.applied = 0; const svg = $('.chart-frame > svg'); if (svg && typeof chartSVG === 'function') svg.outerHTML = chartSVG(); }
      return;
    }
    const k = rangeKey();
    if (RANGE[k] === undefined) { RANGE[k] = ['1D', '4h', '1h'].includes(tf) ? 'all' : 100; applyRange(RANGE[k], true); }
    else if (RANGE[k] === 'all' && RANGE_TOT[k] !== barTotal()) applyRange('all', true);   // more history arrived (Engine 11)
    else if (RANGE[k] !== 'custom' && barCount !== (RANGE[k] === 'all' ? Math.min(barTotal(), RANGE_CAP) : Math.min(barTotal(), RANGE[k]))) RANGE[k] = 'custom';   // zoomed by hand
    RANGE_TOT[k] = barTotal();
    if (!el) { el = doc.createElement('div'); el.className = 'es-range'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Visible range'); bar.prepend(el); }
    const sel = RANGE[k], html = `<span>Range</span>${['all', 50, 100, 200].map(v => `<button type="button" data-es-range="${v}" class="${String(sel) === String(v) ? 'on' : ''}" aria-pressed="${String(sel) === String(v)}">${v === 'all' ? 'All' : v}</button>`).join('')}`;
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  doc.addEventListener('click', e => {
    const b = e.target.closest?.('[data-es-range]'); if (!b) return;
    e.preventDefault();
    const v = b.dataset.esRange === 'all' ? 'all' : Number(b.dataset.esRange);
    RANGE[rangeKey()] = v; applyRange(v, false);
    if (typeof render === 'function') render();
  });
  // zooming or panning by hand clears the highlighted range button
  addEventListener('wheel', e => { if (e.target.closest?.('.chart-frame') && esChart()) { RANGE[rangeKey()] = 'custom'; setTimeout(paintRange, 50); } }, true);

  // ---------------------------------------------------------------- the pull-down
  const row = (key, label, opts = {}) => {
    const on = !!P[key], dis = opts.next || (opts.parent && !P[opts.parent]);
    return `<label class="ci-row${opts.sub ? ' sub' : ''}${dis ? ' off' : ''}"><input type="checkbox" data-ci="${key}" ${on && !opts.next ? 'checked' : ''} ${opts.next ? 'disabled' : ''}>${opts.dot ? `<i style="background:${opts.dot}"></i>` : ''}<span>${label}</span>${opts.next ? '<em>NEXT</em>' : ''}</label>`;
  };
  function menuHtml() {
    const vol = host() ? !!host().volume?.() : typeof chartPrefs !== 'undefined' && !!chartPrefs.volume;
    return `<div class="ci-head"><b>Indicators</b><button type="button" class="ci-x" data-ci-close aria-label="Close indicators">×</button></div>
    <div class="ci-body">
      <section><h4>Trader View</h4>${row('traderView', 'Trader View panel (ES · Strategy 1)')}<p class="ci-note">Brian's plain-English read of Engine 26 → 3 → 4 → 6 plus Engine 22 and market context. Display only · refreshes every 15 s.</p></section>
      <section><h4>Engine 22 — Elliott Wave Nodes</h4><p class="ci-note">Wave nodes and Engine 22 Fibonacci extensions, on/off per degree. Waiting for the node feed — coming next.</p>
        ${DEGREES.map(d => `<div class="ci-deg off"><span>${d}</span><em>NEXT</em><small>Fib extensions (Engine 22)</small></div>`).join('')}</section>
      <section><h4>Engine 18 — Liquidity Map</h4>${row('e18', 'Liquidity Map (Rithmic · live)', { dot: E18C.BUY })}${row('e18Profile', 'Session volume profile (POC / VAH / VAL)', { sub: true, parent: 'e18' })}${row('e18Watched', 'Engine 22 / owner watched levels', { sub: true, parent: 'e18', dot: E18C.WATCHED })}
        <p class="ci-note">Brian's Engine 18 live worker: max 2 BUY + 2 SELL liquidity lines from trades + best bid/ask, with sweep and defense counts.${P.e18 ? ` Status: ${e18.status === 'OFF' ? 'connecting' : e18.status.replace('_', ' ').toLowerCase()}.` : ''} ES charts only · confirmation, never a buy/sell instruction.</p></section>
      <section><h4>EMA</h4>${row('ema', 'Enable EMA')}${[10, 20, 50, 200].map(l => row(`ema${l}`, `EMA ${l}`, { sub: true, parent: 'ema', dot: EMA_COL[l] })).join('')}</section>
      <section><h4>Volume</h4><label class="ci-row"><input type="checkbox" data-ci-volume ${vol ? 'checked' : ''}><span>Show Volume Histogram</span></label></section>
      <section><h4>SMZ Overlays</h4>${row('zones', 'Institutional Zones (auto)', { dot: 'rgb(0,200,120)' })}${row('zoneLabels', 'Zone labels', { sub: true, parent: 'zones' })}${row('shelves', 'Acc/Dist Shelves (auto)', { dot: '#3b82f6' })}
        <p class="ci-note">${D.zones.length ? `${D.zones.filter(z => !z.neg).length} institutional + ${D.zones.filter(z => z.neg).length} negotiated zones from the ES manual zone file${D.zonesAt ? ` · ${new Date(D.zonesAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Phoenix' })} AZ` : ''}` : D.err ? 'Zones unavailable right now.' : 'Loading zones…'} · ES charts only.</p></section>
      <section><h4>Engine 26 — Trade Geometry</h4>${row('x', 'Trade Geometry Tool', { next: true })}</section>
      <section><h4>Engine 25 — Market Health</h4>${row('x', 'Composite Overlay', { next: true })}${row('x', 'Market Health Timeline', { next: true })}</section>
      <section><h4>Engine 29 — Cross-Market Stress</h4>${row('x', 'Cross-Market Stress Window', { next: true })}</section>
      <div class="ci-foot">${host() ? '' : '<button type="button" class="btn small" data-ci-studies>Classic studies (SMA, BB, RSI, MACD…)</button>'}<button type="button" class="btn small" data-ci-reset>Reset to defaults</button></div>
    </div>`;
  }
  let open = false;
  function paintMenu() {
    let m = $('.ci-menu');
    if (!open) { m?.remove(); return; }
    if (!m) { m = doc.createElement('div'); m.className = 'ci-menu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Chart indicators'); doc.body.appendChild(m); }
    const top = m.querySelector('.ci-body')?.scrollTop || 0;
    m.innerHTML = menuHtml();
    m.querySelector('.ci-body').scrollTop = top;
    const btn = $('.pro-chart-toolbar [data-action="chart-indicators"]');
    const r = btn ? btn.getBoundingClientRect() : { left: 80, bottom: 60 };
    m.style.left = `${Math.max(8, Math.min(innerWidth - 348, r.left))}px`;
    m.style.top = `${Math.round(r.bottom + 6)}px`;
    m.style.maxHeight = `${Math.round(innerHeight - r.bottom - 16)}px`;
  }
  function setOpen(v) { open = v; paintMenu(); $('.pro-chart-toolbar [data-action="chart-indicators"]')?.classList.toggle('active', v); }

  doc.addEventListener('change', e => {
    const t = e.target;
    if (t.matches?.('[data-ci]')) { P[t.dataset.ci] = t.checked; save(); paintMenu(); schedule(); if (t.dataset.ci === 'traderView') tvSync(); if (t.dataset.ci === 'e18' && t.checked) e18Load(); }
    else if (t.matches?.('[data-ci-volume]') && host()?.setVolume) host().setVolume(t.checked);
    else if (t.matches?.('[data-ci-volume]') && typeof chartPrefs !== 'undefined') { chartPrefs.volume = t.checked; if (typeof saveChart === 'function') saveChart(); if (typeof render === 'function') render(); }
  });
  doc.addEventListener('click', e => {
    const t = e.target;
    if (t.closest?.('[data-ci-close]')) { setOpen(false); return; }
    if (t.closest?.('[data-ci-reset]')) { Object.assign(P, DEF); save(); paintMenu(); schedule(); tvSync(); return; }
    if (t.closest?.('[data-ci-studies]')) { setOpen(false); if (typeof indicatorModal === 'function') indicatorModal(); return; }
    if (open && !t.closest?.('.ci-menu,[data-action="chart-indicators"]')) setOpen(false);
  }, true);
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { setOpen(false); e.stopPropagation(); } }, true);
  addEventListener('resize', () => { if (open) paintMenu(); schedule(); tvPlace(); });

  // The toolbar's Indicators button opens the pull-down; the old studies dialog stays one click away.
  if (typeof action === 'function') {
    const before = action;
    action = function (value) {
      if (value === 'chart-indicators') { setOpen(!open); return; }
      return before.apply(this, arguments);
    };
  }

  // Full-screen chart: the side panel starts closed (Watchlist button opens it again).
  if (typeof terminalInspector !== 'undefined' && !sessionStorage.getItem('redline-chart-inspector-seen')) { terminalInspector = false; try { sessionStorage.setItem('redline-chart-inspector-seen', '1'); } catch { /* ignore */ } }

  // Redraw whenever the page or the price svg is rebuilt (render(), pan/zoom, live ticks) and when E17 loads.
  const app = doc.getElementById('app');
  if (app) new MutationObserver(recs => { for (const r of recs) { const t = r.target; if (t.closest?.('.ci-layer,.rd-layer,.ci-menu')) continue; if (t.id === 'app' || t.classList?.contains('chart-frame')) { schedule(); return; } } }).observe(app, { childList: true, subtree: true });
  addEventListener('hashchange', () => { if (!onChart()) setOpen(false); schedule(); tvSync(); });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) tvPull(); });
  setInterval(() => { if (onChart() && !doc.hidden) schedule(); }, 5000);   // keeps overlays in step with live ticks
  load(); setInterval(load, 120000);
  setTimeout(tvSync, 300);
  window.redlineIndicators = { prefs: P, data: D, redraw: schedule, open: () => setOpen(true), toggle: () => setOpen(!open), traderView: TV, tvSync };
})();
