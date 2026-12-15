'use strict';
/* Engine 22 seven-degree cards for the Strategies page, MIRRORED from Brian's Frye-Dashboard
   src/pages/rows/RowChart/overlays/Engine22MarketStructureCard.jsx (re-synced 2026-12-15 to frye commit b4e17e15:
   owner recounts 12/03, 12/06, 12/07 and 12/08 for Minor, Minute, Micro and Submicro, the 12/08 risk-strip boxes, #301:
   Subminute A-B-C card, neutral Subminute / superseded Submicro, "Subminute card missing"; #323 ESH7 roll display
   (engine22RollDisplay.js), #326 protection box wave + hard-limit text, #328/#330 NEXT boxes + "Stop line" removed row).
   Brian builds these cards in his frontend from backend research objects (each gated by its version /
   schema). This file copies his CURRENT priority chain and wording so Redline shows exactly what his
   Strategies page shows; when he adds a newer layer, add it here at the top of `ownerState()`.

   Pure data in, view models out (no DOM, no fetch), shared by strategies-live.js and the React app.
   Display only: nothing here creates permission, sizing, geometry or execution. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.redlineEngine22Cards = api;
})(typeof window !== 'undefined' ? window : null, function () {
  const DEFAULT_ORDER = ['submicro', 'micro', 'subminute', 'minute', 'minor', 'intermediate', 'primary'];
  const wavePrice = v => { const n = Number(v); return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n.toFixed(2) : '—'; };
  const fin = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const cap = d => d.charAt(0).toUpperCase() + d.slice(1);

  // ---------------------------------------------------------------- ES roll ESZ6 -> ESH7 (Brian engine22RollDisplay.js, #323)
  // Display only, owner approved 2026-12-13. The backend keeps owner prices in the source contract and, for each card it
  // translated (contractRoll.status === "TRANSLATED"), publishes displayPrice and displayScalars with the coefficient.
  // Mirrored as Brian wrote it: price -> displayPrice (source kept as sourcePrice), published scalars, ES prices in the
  // card text shifted by the backend's coefficient, and a "· ESH7 prices (…)" headline tag. Untranslated cards unchanged.
  const PRICE_IN_TEXT = /\b([67]\d{3}\.\d{2})\b/g;
  const tick4 = x => Math.round(x * 4) / 4;
  function rollMap(node, k, scalars, path) {
    if (Array.isArray(node)) return node.map((x, i) => rollMap(x, k, scalars, `${path}[${i}]`));
    if (typeof node === 'string') return node.replace(PRICE_IN_TEXT, m => tick4(Number(m) + k).toFixed(2));
    if (!node || typeof node !== 'object') return node;
    const out = {};
    for (const [key, v] of Object.entries(node)) {
      const p = path ? `${path}.${key}` : key;
      if (key === 'contractRoll' || key === 'contractGuard') { out[key] = v; continue; }
      if (typeof v === 'number' && Object.prototype.hasOwnProperty.call(scalars, p)) { out[key] = scalars[p]; continue; }
      out[key] = rollMap(v, k, scalars, p);
    }
    if (typeof node.price === 'number' && typeof node.displayPrice === 'number') { out.sourcePrice = node.price; out.price = node.displayPrice; }
    return out;
  }
  function rollDisplay(cw) {
    const root = cw?.ownerNov29LowerDegree;
    if (!root || typeof root !== 'object') return cw;
    let changed = false;
    const next = { ...root };
    for (const [degree, card] of Object.entries(root)) {
      const roll = card?.contractRoll, k = Number(roll?.coefficient);
      if (!card || typeof card !== 'object' || roll?.status !== 'TRANSLATED' || !Number.isFinite(k)) continue;
      const scalars = roll.displayScalars && typeof roll.displayScalars === 'object' ? roll.displayScalars : {};
      const shown = rollMap(card, k, scalars, '');
      const tag = `${roll.toContract || 'ESH7'} prices (${roll.label || `translated by ${k}`})`;
      if (typeof shown.headline === 'string') shown.headline = `${shown.headline} · ${tag}`;
      shown.rollDisplay = { applied: true, label: tag, coefficient: k };
      next[degree] = shown;
      changed = true;
    }
    return changed ? { ...cw, ownerNov29LowerDegree: next } : cw;
  }

  // Owner 12/14 (Brian #326/#328/#330): a NEXT row published with numbers is drawn as boxes (display only); the protection
  // box names the card's own active wave; cards without them keep the old W2 wording.
  function nextRowLevels(card) {
    const row = Array.isArray(card?.next?.rows) ? card.next.rows[0] : null;
    if (!row || row.numbersPublished !== true || !Array.isArray(row.levels)) return [];
    return row.levels.filter(l => typeof l?.price === 'number' && Number.isFinite(l.price)).map(l => ({ ...l, status: l.status === 'NOT_STARTED' ? 'NOT STARTED' : l.status }));
  }
  function protectionTag(card) {
    const w = card?.activeWave, d = card?.direction;
    if (!w || (d !== 'UP' && d !== 'DOWN')) return 'W2 DOWN DEVELOPING';
    const mark = w === 'A' || w === 'B' || w === 'C' ? '(' + w + ')' : String(w);
    return (card?.degree === 'submicro' && w === 'C' ? 'c' : mark) + ' ' + d + ' DEVELOPING';
  }
  const stopLineRow = w => w?.stopLineOff?.removedLabel ? [{ label: 'Stop line', value: String(w.stopLineOff.removedLabel).toUpperCase() }] : [];

  // Card order: SUBMICRO first, then the backend's published order (Brian: engine22Display.degreeOrder).
  function degreeOrder(ws) {
    const pub = Array.isArray(ws?.engine22Display?.degreeOrder) && ws.engine22Display.degreeOrder.length ? ws.engine22Display.degreeOrder : DEFAULT_ORDER;
    return ['submicro', ...pub.filter(d => d !== 'submicro')];
  }

  // ---------------------------------------------------------------- owner research layers (newest first)
  function layers(cw) {
    const recount = cw?.ownerRecountV8?.micro?.version === 'engine22.ownerRecountNov23.v8.micro' && cw.ownerRecountV8.micro.noExecution === true ? cw.ownerRecountV8 : null;
    const nov29 = cw?.ownerNov29LowerDegree?.schema === 'engine22.ownerNov29LowerDegreeResearch.v1' && cw.ownerNov29LowerDegree.noExecution === true ? cw.ownerNov29LowerDegree : null;
    const roadmap = cw?.ownerWaveRoadmap?.schema === 'engine22.ownerWaveRoadmap.v1' && cw.ownerWaveRoadmap.noExecution === true ? cw.ownerWaveRoadmap : null;
    const nov23 = cw?.ownerResearchContext?.schema === 'engine22.ownerNov23ResearchContext.v1' && cw.ownerResearchContext.noExecution === true &&
      cw.ownerResearchContext.pointInTimeAsOfAvailable === false ? cw.ownerResearchContext : null;
    return { recount, nov29, roadmap, nov23 };
  }

  const cleared = degree => ({
    degree, label: cap(degree), active: false, badge: 'RECOUNT', direction: 'NEUTRAL',
    subtitle: 'Current count cleared — earlier owner models retained in history',
    headline: `${degree.toUpperCase()} — RECOUNT PENDING / NO ACTIVE WAVE SELECTED`,
    rows: [
      { label: 'Current', value: 'RECOUNT PENDING — PREVIOUS NOVEMBER COUNT NO LONGER CURRENT' },
      { label: 'History', value: 'ALL OLDER WAVE ANCHORS AND FIBONACCI TOUCHES PRESERVED' },
      { label: 'Targets', value: 'NONE PUBLISHED UNTIL A NEW OWNER-VALIDATED COUNT' },
      { label: 'Engine6', value: 'ENGINE22 RESEARCH ONLY — EXECUTION AUTHORITY UNCHANGED' }
    ],
    levels: [], rules: ['No new Elliott Wave decision, target or trade permission until owner-authorized recount.']
  });

  // ---------------------------------------------------------------- owner recounts 12/03 – 12/08 (Brian #271–#298)
  const MARK_SERIES = [['(1)', '(2)', '(3)', '(4)', '(5)'], ['①', '②', '③', '④', '⑤'], ['(i)', '(ii)', '(iii)', '(iv)', '(v)'], ['1', '2', '3', '4', '5']];
  // The degree's own wave notation ("(ii)", "③", "2"), taken from the backend's wave list (Brian engine22WaveMark).
  function waveMark(waves, n) {
    const list = Array.isArray(waves) ? waves : [];
    const own = list.find(x => x?.wave === n)?.mark;
    if (own) return String(own);
    const ref = list.find(x => x && x.mark);
    const series = ref ? MARK_SERIES.find(sr => sr[ref.wave - 1] === String(ref.mark)) : null;
    return series ? series[n - 1] : 'W' + n;
  }
  // "12/08 07:10 AZ" from a UTC time (Arizona = UTC-7, no DST); '' when missing.
  function azShort(iso) {
    const ms = Date.parse(String(iso || '')); if (!Number.isFinite(ms)) return '';
    const d = new Date(ms - 7 * 3600000), p = n => String(n).padStart(2, '0');
    return p(d.getUTCMonth() + 1) + '/' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ' AZ';
  }
  const pos = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
  const r3 = x => Number.isFinite(Number(x)) ? Number(x).toFixed(3) : '';
  const U = v => String(v || '').toUpperCase();
  const livePriceOf = cw => pos(cw?.currentPrice) ? cw.currentPrice : null;
  const markNearest = (lv, price) => {
    if (price === null || !lv.length) return lv;
    const n = lv.reduce((x, y) => Math.abs(y.price - price) < Math.abs(x.price - price) ? y : x);
    return lv.map(l => l === n ? { ...l, nearest: true } : l);
  };
  const atOf = p => !p || !Number.isFinite(p.price) ? 'N/A' : wavePrice(p.price) + (p.dateAz ? ' (' + String(p.dateAz).slice(5).replace('-', '/') + (p.timeAz ? ' ' + p.timeAz + ' AZ' : ' TIME UNKNOWN') + ')' : '');
  const AUTH = { label: 'Authority', value: 'NO TRADING SIGNAL / NO ENGINE6 PERMISSION' };

  /** Minor / Minute owner recount cards (Brian recountDegreeState): 12/03 generic, 12/06 (iv), 12/07 (ii), 12/08 (iii). */
  function recountDegreeState(cw, nov29, degree) {
    const w = nov29?.[degree];
    if (!w || w.degree !== degree || w.noExecution !== true || typeof w.headline !== 'string') return null;
    const label = cap(degree), at = atOf;
    const waves = Array.isArray(w.waves) ? w.waves : [];
    const mk = n => waveMark(waves, n);
    const done = waves.filter(x => x?.to && Number.isFinite(x.to.price)).map(x => String(x.mark) + ' ' + at(x.to) + (Number.isFinite(x.length) ? ' (' + wavePrice(x.length) + ' PTS)' : ''));
    const price = livePriceOf(cw);
    const w1 = w.w1 && typeof w.w1 === 'object' ? w.w1 : null;
    const countRow = extra => ({ label: 'Count', value: mk(1) + ' ' + at(w1?.low) + ' → ' + at(w1?.high) + (pos(w1?.length) ? ' (' + wavePrice(w1.length) + ' PTS)' : '') + (extra || '') });
    const fiveUp = w.confirmRule?.type === 'FIVE_WAVES_UP_AND_CLOSE_ABOVE';
    const killRow = { label: 'Kill', value: w.killRule && pos(w.killRule.price) ? '10M CLOSE BELOW ' + wavePrice(w.killRule.price) + ' → ' + U(w.killRule.alternate || 'OWNER RECOUNTS') : 'NOT SET' };

    if (w.stage === 'W2_DOWN_CANDIDATE') {
      const rLv = markNearest([...(Array.isArray(w.levels) ? w.levels : [])].filter(l => pos(l?.price) && l?.levelType !== 'MINUTE_W2_C_TARGET_FROM_B_HIGH')
        .sort((a, b) => b.price - a.price).map(l => ({ ...l, label: Number.isFinite(Number(l?.ratio)) ? r3(l.ratio) : String(l?.label || '') })), price);
      const lim = pos(w.hardLimit?.price) ? w.hardLimit.price : null;
      const title = mk(2) + ' RETRACE OF ' + mk(1) + ' ' + wavePrice(w1?.low?.price) + ' → ' + wavePrice(w1?.high?.price) + ' — ONE LIST' + (lim !== null ? ' · HARD LIMIT ' + wavePrice(lim) : '');
      const g = w.abc && typeof w.abc === 'object' ? w.abc : {};
      const legs = [pos(g.a?.end) ? 'A ' + wavePrice(g.a.end) : null, pos(g.b?.price) ? 'B ' + wavePrice(g.b.price) + (Number.isFinite(g.b?.percentOfA) ? ' (' + g.b.percentOfA + '% OF A)' : '') : null,
        g.c?.status === 'IN_PROGRESS' ? 'C DOWN' + (pos(g.c?.lowSoFar) ? ' (LOW SO FAR ' + wavePrice(g.c.lowSoFar) + ')' : '') : null].filter(Boolean);
      return {
        degree, label, active: true, direction: 'DOWN', badge: mk(2) + ' DOWN — CANDIDATE', hideLegacyFib: true, hideV3Shadow: true,
        subtitle: 'Owner recount 12/07 — ' + mk(2) + ' down in motion, research only',
        headline: w.headline || `${degree.toUpperCase()} ${mk(2)} DOWN — CANDIDATE`,
        fibTitle: title, fibGroups: [{ key: 'r', title, levels: rLv, note: U(w.waveEnd?.label) || null }],
        rows: [
          { label: 'Parent', value: U(w.parentLabel) || 'N/A' }, countRow(),
          ...(legs.length ? [{ label: mk(2) + ' legs', value: legs.join(' · ') }] : []),
          { label: 'Status', value: U(w.waveEnd?.label || 'DEVELOPING') },
          { label: 'Confirm', value: w.confirmRule && pos(w.confirmRule.price) ? (fiveUp ? '5 WAVES UP + ' : '') + '10M CLOSE ABOVE ' + wavePrice(w.confirmRule.price) : 'NOT SET' },
          killRow,
          { label: 'Hard limit', value: lim !== null ? wavePrice(lim) + ' — ' + U(w.hardLimit?.label) : 'NOT SET' },
          { label: 'Next', value: U(w.next?.label) || 'N/A' }, AUTH
        ], levels: rLv,
        rules: [String(w.completionRule || (mk(2) + " is complete only when C's inner a-b-c is done (owner confirms)."))]
      };
    }
    if (w.stage === 'W3_UP_CANDIDATE_AFTER_W2_C_END') {
      const tLv = [...(Array.isArray(w.levels) ? w.levels : [])].filter(l => pos(l?.price)).sort((a, b) => a.price - b.price).map(l => ({ ...l, label: mk(3) + ' ' + r3(l.ratio) }));
      const hLv = (Array.isArray(w.hurdles) ? w.hurdles : []).filter(h => pos(h?.price)).sort((a, b) => a.price - b.price)
        .map(h => ({ key: 'h-' + String(h.key), label: U(String(h.label || '').replace(/^[0-9.]+:\s*/, '')), price: h.price, status: 'WATCH' }));
      const bk = w.w2Backstop && Array.isArray(w.w2Backstop.levels) ? w.w2Backstop : null;
      const c = w.w2CLow && pos(w.w2CLow.price) ? w.w2CLow : null;
      const mh = w.mustHold && typeof w.mustHold === 'object' ? w.mustHold : null, cBroken = mh?.status === 'BROKEN';
      const flagTxt = (Array.isArray(w.flags) ? w.flags : []).map(x => U(x?.label || x?.type)).filter(Boolean);
      const groups = [
        { key: 'iii', title: U(w.levelsLabel || (mk(3) + ' TARGETS')) + (cBroken ? '' : ' (CANDIDATE)'), levels: tLv },
        ...(hLv.length ? [{ key: 'hurdles', title: 'HURDLES ON THE WAY UP', levels: hLv }] : [])];
      const mustHold = !mh || !pos(mh.price) ? 'NOT SET' : cBroken
        ? 'BROKEN ' + azShort(mh.brokenAtUtc) + ' — 10M CLOSE ' + wavePrice(mh.brokenBar?.close) + ' BELOW ' + (mh.ownerOverride ? 'OWNER INVALIDATION ' : '') + wavePrice(mh.price) + ' → ' + (mh.ownerOverride ? U(mh.result) : mk(2) + ' C NOT DONE')
        : U(String(mh.label || ('10M CLOSE BELOW ' + wavePrice(mh.price))).replace(/->/g, '→')) + (mh.status === 'BREACHED_BY_WICK' ? ' · WICK BELOW ' + azShort(mh.wickBreach?.closeUtc) + ' (LOW ' + wavePrice(mh.wickBreach?.low) + ', CLOSE HELD)' : '');
      return {
        degree, label, active: true, direction: cBroken ? 'DOWN' : 'UP', badge: cBroken ? mk(2) + ' C NOT DONE' : mk(3) + ' UP — CANDIDATE', hideLegacyFib: true, hideV3Shadow: true,
        subtitle: 'Owner 12/08 06:12 AZ — ' + mk(2) + ' C end candidate, ' + mk(3) + ' up candidate, research only',
        headline: w.headline || `MINUTE ${mk(3)} UP — CANDIDATE`,
        fibTitle: groups[0].title, fibGroups: groups,
        rows: [
          { label: 'Parent', value: U(w.parentLabel) || 'N/A' }, countRow(c ? ' · ' + mk(2) + ' C END CANDIDATE ' + at(c) : ''),
          { label: 'Must hold', value: mustHold },
          ...(flagTxt.length ? [{ label: 'Flag', value: flagTxt.join(' · ') }] : []),
          ...(cBroken ? [{ label: mk(3) + ' targets', value: U(w.levelsLabel || 'NOT VALID UNTIL A NEW C LOW') }] : []),
          { label: 'Confirm', value: w.confirmRule && pos(w.confirmRule.price) ? (fiveUp ? '5 WAVES UP + ' : '') + '10M CLOSE ABOVE ' + wavePrice(w.confirmRule.price) + ' = ' + mk(2) + ' DONE' : 'NOT SET' },
          killRow,
          ...(bk ? [{ label: mk(2) + ' backstop', value: bk.levels.filter(l => pos(l?.price)).map(l => r3(l.ratio) + ' ' + wavePrice(l.price)).join(' · ') + (pos(bk.hardLimit) ? ' · HARD LIMIT ' + wavePrice(bk.hardLimit) : '') }] : []),
          { label: 'Status', value: cBroken ? U(w.waveEnd?.label || (mk(2) + ' C NOT DONE')) : String(w.status || 'CANDIDATE').replace(/_/g, ' ') + ' — OWNER CONFIRMS' },
          AUTH
        ], levels: tLv,
        rules: [String(w.completionRule || (mk(2) + ' is done only on 5 waves up + a 10m close above the confirm line (owner confirms).'))]
      };
    }
    if (w.stage === 'W4_DOWN_END_CANDIDATE') {
      const desc = ls => [...(ls || [])].filter(l => pos(l?.price)).sort((a, b) => b.price - a.price);
      const rLv = markNearest(desc(w.levels).map(l => ({ ...l, label: Number.isFinite(Number(l?.ratio)) ? r3(l.ratio) : String(l?.label || ''), ...(l.cConfirms?.label ? { priority: U(l.cConfirms.label) } : {}) })), price);
      const vLv = desc(w.next?.levels).map(l => ({ ...l, label: String(l.basisLabel || '') + ' × ' + r3(l.ratio) }));
      const w3 = waves.find(x => x?.wave === 3), lim = pos(w.hardLimit?.price) ? w.hardLimit.price : null;
      const flo = w.floor && pos(w.floor.price) ? w.floor : null, top = w.w1TopLimit && pos(w.w1TopLimit.price) ? w.w1TopLimit : null;
      const groups = [
        { key: 'r', title: mk(4) + ' RETRACE OF ' + mk(3) + ' ' + wavePrice(w3?.from?.price) + ' → ' + wavePrice(w3?.to?.price) + ' — ONE LIST' + (flo ? ' · FLOOR ' + wavePrice(flo.price) + ' (COUNT DEAD BELOW)' : lim !== null ? ' · HARD LIMIT ' + wavePrice(lim) : ''),
          levels: rLv, note: U(w.waveEnd?.label) || null },
        ...(vLv.length ? [{ key: 'v', title: 'NEXT IF ' + mk(4) + ' HOLDS: ' + mk(5) + ' UP — TARGETS FROM THE ' + mk(4) + ' LOW ' + wavePrice(w.next?.cLow) + ' (PROVISIONAL)', levels: vLv }] : [])];
      const g = w.abc || {};
      return {
        degree, label, active: true, direction: 'DOWN', badge: mk(4) + ' DOWN — CANDIDATE', hideLegacyFib: true,
        subtitle: 'Owner recount 12/06 — ' + mk(4) + ' ' + String(w.patternLabel || 'ABC').toLowerCase() + ', might be done (CANDIDATE), research only',
        headline: w.headline, fibTitle: groups[0].title, fibGroups: groups,
        rows: [
          { label: 'Parent', value: U(w.parentLabel) },
          ...(done.length ? [{ label: 'Waves', value: done.join(' · ') }] : []),
          { label: 'A', value: pos(g.a?.end) ? wavePrice(g.a.start) + ' → ' + at(w.w4ALow) + ' (' + wavePrice(g.a.length) + ' PTS)' : 'N/A' },
          { label: 'B', value: w.w4BHigh ? at(w.w4BHigh) + (Number.isFinite(g.b?.percentOfA) ? ' (' + g.b.percentOfA + '% OF A)' : '') + (w.w4Pattern ? ' · ' + (String(w.w4Pattern) === 'FLAT' ? 'REGULAR FLAT' : String(w.w4Pattern).replace(/_/g, ' ')) : '') : 'N/A' },
          { label: 'C', value: w.w4CLow ? at(w.w4CLow) + (pos(g.c?.length) ? ' (' + wavePrice(g.c.length) + ' PTS = ' + Number(g.c.ratioOfA).toFixed(2) + ' × A)' : '') + ' — END CANDIDATE' : 'N/A' },
          { label: 'Status', value: U(w.waveEnd?.label || 'CANDIDATE') },
          { label: 'Confirm', value: w.confirmRule ? '10M CLOSE ABOVE ' + wavePrice(w.confirmRule.price) : 'NOT SET' },
          { label: 'Kill', value: w.killRule ? '10M CLOSE BELOW ' + wavePrice(w.killRule.price) + ' → ' + U(w.killRule.alternate) : 'NOT SET' },
          ...(flo ? [{ label: 'Hard limit', value: top ? U(top.label) : '(I) TOP' }, { label: 'Floor', value: wavePrice(flo.price) + ' — 10M CLOSE BELOW = COUNT DEAD, OWNER RECOUNTS' }]
            : [{ label: 'Hard limit', value: lim !== null ? wavePrice(lim) + ' — ' + U(w.hardLimit?.label) : 'NOT SET' }]),
          { label: 'Next', value: U(w.next?.label) }, AUTH
        ], levels: rLv,
        rules: ['Owner recount 12/06: ' + mk(4) + ' end is a CANDIDATE until a 10m close above B; nothing auto-confirms.']
      };
    }
    // Owner 12/08 15:03 AZ (WAVE_RULES P14, Brian #301): Subminute A-B-C after the Minute (ii) low, (1) up from (C), (2) down in motion.
    // Only the (2) fibs (retrace of (1) + hard limit), the NEXT (3) row, the P5 completion levels and the A-B-C list.
    if (degree === 'subminute' && w.stage === 'W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE') {
      const lv = markNearest([...(Array.isArray(w.levels) ? w.levels : [])].filter(l => pos(l?.price)).sort((a, b) => b.price - a.price).map(l => ({ ...l, label: r3(l.ratio) })), price);
      const lim = pos(w.hardLimit?.price) ? w.hardLimit.price : null;
      const g = w.abc && typeof w.abc === 'object' ? w.abc : {};
      const nx = w.next && typeof w.next === 'object' ? w.next : {};
      const nLv = (Array.isArray(nx.levels) ? nx.levels : []).filter(l => pos(l?.price)).map(l => r3(l.ratio) + ' ' + wavePrice(l.price));
      const lo = w.w2LowRunning && pos(w.w2LowRunning.price) ? w.w2LowRunning.price : pos(w.w2LowSoFar?.price) ? w.w2LowSoFar.price : null;
      // Owner 12/08 16:43 AZ: the (C) must hold is display / P5 only (w1MustHold); a 10m close below = count void, not a kill.
      const mh = w.w1MustHold && typeof w.w1MustHold === 'object' ? w.w1MustHold : w.mustHold && typeof w.mustHold === 'object' ? w.mustHold : null, mhBroken = mh?.status === 'BROKEN';
      const cv = w.countVoid && typeof w.countVoid === 'object' ? w.countVoid : null;
      const kr = w.killRule && typeof w.killRule === 'object' ? w.killRule : null, killed = Boolean(kr?.firedAtUtc);
      const cl = w.completionLevels && typeof w.completionLevels === 'object' ? w.completionLevels : null;
      const od = w.ownerDrawn && typeof w.ownerDrawn === 'object' ? w.ownerDrawn : null;
      const flagTxt = (Array.isArray(w.flags) ? w.flags : []).map(x => U(x?.label || x?.type)).filter(Boolean);
      const title = U(String(w.levelsLabel || (mk(2) + ' RETRACE OF ' + mk(1) + (lim !== null ? ' · HARD LIMIT ' + wavePrice(lim) : ''))).replace(/->/g, '→'));
      const abcTxt = ['a', 'b', 'c'].map(k => g[k] && pos(g[k].price) ? '(' + k.toUpperCase() + ') ' + at(g[k]) : null).filter(Boolean).join(' · ');
      return {
        degree, label, active: true, direction: 'DOWN', hideLegacyFib: true, hideV3Shadow: true,
        badge: killed ? 'OWNER INVALIDATION BROKEN' : cv || mhBroken ? 'SUBMINUTE COUNT VOID — C EXTENDING' : mh?.status === 'BREACHED_BY_WICK' ? 'MUST HOLD — WICK BELOW' : mk(2) + ' DOWN — CANDIDATE',
        subtitle: 'Owner 12/08 15:03 AZ — Subminute A-B-C, ' + mk(1) + ' up, ' + mk(2) + ' down in motion, research only',
        headline: w.headline || `SUBMINUTE ${mk(2)} DOWN IN MOTION`,
        fibTitle: title, fibGroups: [{ key: 'sm2', title, levels: lv, note: od?.w2?.label ? U(od.w2.label) : null }],
        rows: [
          { label: 'Parent', value: U(w.parentLabel) || 'N/A' },
          { label: 'A-B-C', value: (abcTxt || 'N/A') + (g.status === 'DEAD' ? ' — PATTERN DEAD' : ' — ' + U(g.status || 'CANDIDATE')) },
          { label: 'Subminute ' + mk(1), value: at(w.w1?.low) + ' → ' + at(w.w1?.high) + (pos(w.w1?.length) ? ' (' + wavePrice(w.w1.length) + ' PTS) — CANDIDATE' : '') },
          { label: 'Subminute ' + mk(2), value: cv ? 'VOID — ' + U(cv.label) : 'DOWN IN MOTION' + (lo !== null ? ' — LOW SO FAR ' + wavePrice(lo) : '') },
          ...(od?.w2?.label ? [{ label: 'Owner drawn', value: U(od.w2.label) }] : []),
          { label: 'Must hold (C)', value: mh && pos(mh.price) ? (mhBroken ? 'BROKEN ' + azShort(mh.brokenAtUtc) + ' — 10M CLOSE ' + wavePrice(mh.brokenBar?.close) + ' BELOW ' + wavePrice(mh.price) + ' → ' + U(mh.result)
            : U(mh.label || ('10M CLOSE BELOW ' + wavePrice(mh.price))) + (mh.status === 'BREACHED_BY_WICK' ? ' · WICK BELOW ' + azShort(mh.wickBreach?.closeUtc) + ' (LOW ' + wavePrice(mh.wickBreach?.low) + ', CLOSE HELD)' : '')) : 'NOT SET' },
          ...(g.patternDies && pos(g.patternDies.price) ? [{ label: 'Pattern dies', value: g.patternDead ? U(g.patternDead.label) : '10M CLOSE BELOW ' + wavePrice(g.patternDies.price) + (g.patternDies.ownerQuote ? ' (OWNER: "' + U(g.patternDies.ownerQuote) + '")' : '') }] : []),
          { label: 'Kill', value: kr && pos(kr.price) ? (killed ? 'FIRED ' + azShort(kr.firedAtUtc) + ' — ' : '') + '10M CLOSE BELOW ' + wavePrice(kr.price) + (kr.ownerOverride ? ' (OWNER INVALIDATION — THE ONLY LINE THAT STOPS NEW TRADES)' : '') + ' → ' + U(kr.alternate || 'OWNER RECOUNTS') : 'NOT SET' },
          ...(cl ? [{ label: 'Completion (P5)', value: 'MUST HOLD ' + wavePrice(cl.mustHold?.price) + ' · BEST ZONE ' + wavePrice(cl.bestZone?.high) + '–' + wavePrice(cl.bestZone?.low) +
            ' · DEEPEST ' + wavePrice(cl.deepest?.price) + ' · BREAK ' + wavePrice(cl.break?.price) + ' · ' + String(cl.status || 'WATCH').replace(/_/g, ' ') }] : []),
          { label: 'Confirm (P14)', value: g.confirm && pos(g.confirm.price) ? (g.confirm.status === 'CLOSE_ABOVE_B_SEEN' ? U(g.confirm.label) : '5 WAVES UP FROM (C) + 10M CLOSE ABOVE (B) ' + wavePrice(g.confirm.price) + ' — OWNER CONFIRMS') : 'NOT SET' },
          ...(flagTxt.length ? [{ label: 'Flag', value: flagTxt.join(' · ') }] : []),
          { label: 'Next', value: nx.notValid ? U(nx.notValidLabel || 'NO ' + mk(3) + ' TARGETS') : mk(3) + ' UP FROM ' + (pos(nx.fromLow) ? wavePrice(nx.fromLow) : 'THE ' + mk(2) + ' LOW') + (nLv.length ? ': ' + nLv.join(' · ') : '') + (pos(nx.mustExceed?.price) ? ' — MUST EXCEED ' + wavePrice(nx.mustExceed.price) : '') },
          ...(nx.note ? [{ label: 'Note', value: U(nx.note) }] : []),
          AUTH
        ], levels: lv,
        rules: [String(w.completionRule || ('Subminute ' + mk(2) + ' is done only when the owner confirms its low.'))]
      };
    }
    // Any other Subminute stage: neutral (no levels), never the generic UP card (Brian #301).
    if (degree === 'subminute') {
      return {
        degree, label, active: false, direction: 'NEUTRAL', badge: 'NO LIVE LEVELS', hideLegacyFib: true, hideV3Shadow: true,
        subtitle: 'Subminute — stage not shown on this card, research only', headline: String(w.headline || 'SUBMINUTE'),
        rows: [{ label: 'Stage', value: String(w.stage || 'UNKNOWN').replace(/_/g, ' ') }, AUTH],
        levels: [], rules: ['Stage not recognised by this card: no levels shown.']
      };
    }
    return {
      degree, label, active: true, direction: 'UP', badge: degree === 'minor' ? '1 UP' : String(waves.find(x => x?.status === 'IN_PROGRESS')?.mark || '') + ' UP', hideLegacyFib: true,
      subtitle: 'Owner degree recount 12/03 — research only',
      headline: w.headline,
      rows: [
        { label: 'Parent', value: U(w.parentLabel) },
        ...(w.start ? [{ label: 'Start', value: at(w.start) }] : []),
        ...(done.length ? [{ label: 'Waves', value: done.join(' · ') }] : []),
        ...(w.innerDegree?.label ? [{ label: 'Inside', value: U(w.innerDegree.label) }] : []),
        ...(w.endNote ? [{ label: 'Ends', value: U(w.endNote) }] : []),
        ...(w.note ? [{ label: 'Next', value: U(w.note) }] : []),
        ...stopLineRow(w),
        { label: 'Targets', value: nextRowLevels(w).length ? String(w.next?.rows?.[0]?.mark || 'NEXT') + ' — NOT STARTED (OWNER CONFIRMS; DISPLAY ONLY)' : 'NONE PUBLISHED (OWNER GAVE NO LEVELS FOR THIS DEGREE)' }, AUTH
      ], levels: nextRowLevels(w),
      ...(nextRowLevels(w).length ? { fibTitle: String(w.next?.rows?.[0]?.label || w.next?.label || 'NEXT').toUpperCase() } : {}),
      rules: ['Owner degree recount 12/03: Primary > Intermediate > Minor > Minute > Micro > Submicro; five waves make one wave of the next degree.']
    };
  }

  /** Micro / Submicro owner cards (Brian nov29State): stages with a published layout, else the backend's own headline and levels. */
  function nov29State(cw, nov29, degree, parentText) {
    const w = nov29?.[degree]; if (!w) return null;
    const label = cap(degree), at = atOf, price = livePriceOf(cw);
    const parentOf = fallback => typeof w.parentLabel === 'string' && w.parentLabel ? w.parentLabel.toUpperCase() : fallback;

    // Owner 12/08 15:03 AZ (Brian #301): the Submicro 1 / 2 count is superseded by the Subminute A-B-C. Neutral: no levels, no kill line.
    if (w.stage === 'SUPERSEDED_BY_SUBMINUTE_ABC') {
      return {
        degree, label, active: false, direction: 'NEUTRAL', badge: 'SUPERSEDED', hideLegacyFib: true, hideV3Shadow: true,
        subtitle: 'Owner 12/08 15:03 AZ — Submicro count superseded by the Subminute A-B-C, research only',
        headline: typeof w.headline === 'string' && w.headline ? w.headline : 'SUBMICRO — SUPERSEDED BY SUBMINUTE A-B-C',
        fibTitle: U(w.levelsLabel || 'NO SUBMICRO LEVELS'),
        rows: [
          { label: 'Parent', value: U(w.parentLabel) || 'N/A' },
          { label: 'Status', value: U(w.supersededBy?.label || 'SUPERSEDED') },
          ...(w.supersededBy?.missingLabel ? [{ label: 'Flag', value: U(w.supersededBy.missingLabel) }] : []),
          { label: 'Levels', value: 'NONE — SEE THE SUBMINUTE CARD' },
          ...(w.waveEnd?.label ? [{ label: '(ii) C end', value: U(w.waveEnd.label) }] : []),
          AUTH
        ], levels: [],
        rules: [String(w.completionRule || 'Submicro waves inside Subminute (2) not labelled by the owner.')]
      };
    }

    if ((w.stage === 'W5_COMPLETE_PARENT_W3_END' || w.stage === 'W5_COMPLETE_PARENT_W1_END') && Array.isArray(w.waves)) {
      const mk = n => waveMark(w.waves, n);
      const w1End = w.stage === 'W5_COMPLETE_PARENT_W1_END';
      const wRow = n => { const x = w.waves.find(y => y?.wave === n); return x && x.to && Number.isFinite(x.to.price) ? mk(n) + ' ' + at(x.to) + (Number.isFinite(x.length) ? ' (' + wavePrice(x.length) + ' PTS)' : '') : mk(n) + ' N/A'; };
      return {
        degree, label, active: true, direction: 'NEUTRAL', badge: mk(5) + ' DONE', hideLegacyFib: true,
        subtitle: 'Owner recount ' + (w1End ? '12/07' : '12/06') + ' — red count = what happened, research only',
        headline: typeof w.headline === 'string' ? w.headline : `${degree.toUpperCase()} ${mk(5)} COMPLETE`,
        fibTitle: 'NO MICRO LEVELS — THE COUNT IS COMPLETE',
        rows: [
          { label: 'Parent', value: parentOf(w1End ? 'MINUTE (I)' : 'MINUTE (III)') },
          { label: 'Waves', value: [1, 2, 3, 4, 5].map(wRow).join(' · ') },
          { label: 'Rules', value: U(w.ruleNote) },
          { label: 'Status', value: U(w.waveEnd?.label) },
          { label: 'Next', value: U(w.next?.label) }, AUTH
        ], levels: [],
        rules: [w1End ? 'Owner recount 12/07: Micro ①-⑤ = ' + String(w.parentLabel || 'Minute (i)') + '.' : 'Owner recount 12/06: Micro ①-⑤ = Minute (iii). The black ⑤ from 7318 is retired.']
      };
    }
    if (w.stage === 'W2_DOWN_AFTER_W1_UP_CANDIDATE') {
      const lv = markNearest([...(Array.isArray(w.levels) ? w.levels : [])].filter(l => pos(l?.price)).sort((a, b) => b.price - a.price).map(l => ({ ...l, label: r3(l.ratio) })), price);
      const lim = pos(w.hardLimit?.price) ? w.hardLimit.price : null;
      const nx = w.next && typeof w.next === 'object' ? w.next : {};
      const nLv = (Array.isArray(nx.levels) ? nx.levels : []).filter(l => pos(l?.price)).map(l => r3(l.ratio) + ' ' + wavePrice(l.price));
      const lo = w.w2LowRunning && pos(w.w2LowRunning.price) ? w.w2LowRunning.price : pos(w.w2LowSoFar?.price) ? w.w2LowSoFar.price : null;
      const ovr = w.hardLimit?.ownerOverride ? w.hardLimit : null, rb = ovr && pos(ovr.ruleBasedLimit?.price) ? ovr.ruleBasedLimit.price : null;
      const title = 'SUBMICRO 2 RETRACE OF 1 ' + wavePrice(w.w1?.low?.price) + ' → ' + wavePrice(w.w1?.high?.price) + (lim !== null ? (ovr ? ' · OWNER INVALIDATION ' + wavePrice(lim) + (rb !== null ? ' (C LOW ' + wavePrice(rb) + ')' : '') : ' · HARD LIMIT ' + wavePrice(lim)) : '');
      const fired = w.killRule?.firedAtUtc;
      return {
        degree, label, active: true, direction: 'DOWN',
        badge: fired ? (ovr ? 'OWNER INVALIDATION BROKEN' : 'SUBMICRO 1 BROKEN') : w.countVoid ? 'SUBMICRO COUNT VOID — C EXTENDING' : w.cExtending ? 'C EXTENDING — OWNER TO CONFIRM' : w.status === 'HARD_LIMIT_BREACHED_BY_WICK' ? 'SUBMICRO 2 — WICK BELOW LIMIT' : 'SUBMICRO 2 DOWN',
        hideLegacyFib: true,
        subtitle: 'Owner 12/08 06:12 AZ — Submicro 1 up (candidate), Submicro 2 down in motion, research only',
        headline: w.headline || `${degree.toUpperCase()} 2 DOWN IN MOTION`,
        fibTitle: title, fibGroups: [{ key: 's2', title, levels: lv }],
        rows: [
          { label: 'Parent', value: U(w.parentLabel) || 'N/A' },
          { label: 'Submicro 1', value: at(w.w1?.low) + ' → ' + at(w.w1?.high) + (pos(w.w1?.length) ? ' (' + wavePrice(w.w1.length) + ' PTS) — CANDIDATE' : '') },
          { label: 'Submicro 2', value: w.countVoid ? 'VOID — ' + U(w.countVoid.label) : 'DOWN IN MOTION' + (lo !== null ? ' — LOW SO FAR ' + wavePrice(lo) : '') },
          { label: 'Status', value: String(w.status || 'W2_IN_PROGRESS').replace(/_/g, ' ') + (fired ? ' — FIRED ' + azShort(fired) + ' (10M CLOSE ' + wavePrice(w.killRule.firedBar?.close) + ')' : '') },
          ...((Array.isArray(w.flags) ? w.flags : []).length ? [{ label: 'Flag', value: w.flags.map(x => U(x?.label || x?.type)).join(' · ') }] : []),
          { label: ovr ? 'Owner invalidation' : 'Hard limit', value: lim !== null ? (fired ? 'FIRED ' + azShort(fired) + ' — ' : '') + '10M CLOSE BELOW ' + wavePrice(lim) + (ovr ? ' → ' + U(w.killRule?.alternate) : ' → SUBMICRO 1 BROKEN: ' + U(String(w.killRule?.alternate || '').replace(/->/g, '→'))) : 'NOT SET' },
          ...(ovr && rb !== null ? [{ label: 'C low', value: U(ovr.ruleBasedLimit.label || (wavePrice(rb) + ' = RULE-BASED WAVE-2 LIMIT')) }] : []),
          ...(w.submicroRestart?.label ? [{ label: 'C extending', value: U(w.submicroRestart.label) }] : []),
          { label: 'Next', value: nx.notValid ? U(nx.notValidLabel || 'NO SUBMICRO 3 TARGETS') : 'SUBMICRO 3 UP FROM ' + (pos(nx.fromLow) ? wavePrice(nx.fromLow) : 'THE 2 LOW') + (nLv.length ? ': ' + nLv.join(' · ') : '') + (pos(nx.mustExceed?.price) ? ' — MUST EXCEED ' + wavePrice(nx.mustExceed.price) : '') },
          ...(nx.note ? [{ label: 'Note', value: U(nx.note) }] : []),
          ...(w.waveEnd?.label ? [{ label: '(ii) C end', value: U(w.waveEnd.label) }] : []),
          AUTH
        ], levels: lv,
        rules: [w.countVoid ? String(w.countVoid.label || 'Submicro count void: owner to set the new Submicro 1 start.') : String(w.completionRule || 'Submicro 2 is done only when the owner confirms its low.')]
      };
    }
    if ((w.stage === 'PARENT_W4_C_TARGETS' || w.stage === 'PARENT_W2_C_TARGETS') && w.parentLegs && typeof w.parentLegs === 'object') {
      const p2 = w.stage === 'PARENT_W2_C_TARGETS', pm = p2 ? '(II)' : '(IV)';
      const all = [...(w.levels || []), ...(Array.isArray(w.belowFloorLevels) ? w.belowFloorLevels : [])].filter(l => pos(l?.price)).sort((a, b) => b.price - a.price)
        .map(l => ({ ...l, label: 'C ' + (Number.isFinite(Number(l?.ratio)) ? r3(l.ratio) : String(l?.label || '')), ...(l.hit === true ? { priority: U(l.hitLabel || 'HIT') } : {}) }));
      const live = all.filter(l => l.belowFloor !== true);
      const near = price !== null && live.length ? live.reduce((x, y) => Math.abs(y.price - price) < Math.abs(x.price - price) ? y : x) : null;
      const lv = all.map(l => l === near ? { ...l, nearest: true } : l);
      const flo = w.floor && pos(w.floor.price) ? w.floor : null;
      const L = w.parentLegs, g = w.abc || {}, pl = U(w.parentLabel || ('MINUTE ' + pm + ' C'));
      const cSoFar = !L.cLow && L.cLowSoFar && pos(L.cLowSoFar.price) ? L.cLowSoFar : null;
      const fiveUp = w.confirmRule?.type === 'FIVE_WAVES_UP_AND_CLOSE_ABOVE';
      const own = { key: 'c', title: 'C TARGETS — ' + U(w.levelsLabel), levels: lv, note: U(w.waveEnd?.label) || null };
      return {
        degree, label, active: true, direction: 'DOWN', badge: pm + ' C TARGETS', hideLegacyFib: true,
        subtitle: p2 ? "Owner 12/07 08:34 AZ — Submicro card = all the C fibs of Minute (ii)'s C leg, research only" : "Owner 12/06 14:01 AZ — Submicro card = the C targets of Minute (iv)'s C leg, research only",
        headline: typeof w.headline === 'string' ? w.headline : `${degree.toUpperCase()} — ${pl} TARGETS`,
        fibTitle: own.title, fibGroups: [own],
        rows: [
          { label: 'Parent', value: pl },
          { label: 'A', value: pos(g.a?.start) ? wavePrice(g.a.start) + ' → ' + at(L.aLow) + ' (' + wavePrice(g.a.length) + ' PTS)' : 'N/A' },
          { label: 'B', value: at(L.bHigh) + (Number.isFinite(g.b?.percentOfA) ? ' (' + g.b.percentOfA + '% OF A)' : '') + (w.parentPattern === 'FLAT' ? ' · REGULAR FLAT' : '') },
          { label: 'C', value: cSoFar ? 'DOWN IN PROGRESS — LOW SO FAR ' + at(cSoFar) : at(L.cLow) + (pos(g.c?.length) ? ' (' + wavePrice(g.c.length) + ' PTS = ' + Number(g.c.ratioOfA).toFixed(2) + ' × A)' : '') + ' — END CANDIDATE' },
          { label: 'Confirm', value: w.confirmRule ? (fiveUp ? '5 WAVES UP + ' : '') + '10M CLOSE ABOVE ' + wavePrice(w.confirmRule.price) : 'NOT SET' },
          { label: 'Kill', value: w.killRule ? '10M CLOSE BELOW ' + wavePrice(w.killRule.price) + ' → ' + U(w.killRule.alternate) : 'NOT SET' },
          ...(flo ? [{ label: 'Floor', value: wavePrice(flo.price) + ' — 10M CLOSE BELOW = COUNT DEAD, OWNER RECOUNTS' }, ...(w.w1TopLimit?.label ? [{ label: 'Hard limit', value: U(w.w1TopLimit.label) }] : [])]
            : [{ label: 'Hard limit', value: w.hardLimit ? wavePrice(w.hardLimit.price) + ' — ' + U(w.hardLimit.label) : 'NOT SET' }]),
          { label: 'Next', value: U(w.next?.label) }, AUTH
        ], levels: lv,
        rules: [p2 ? "Owner 12/07: this card shows all the C fibs of Minute (ii)'s C leg (B − A × ratio); no C end until C's inner a-b-c completes." :
          "Owner 12/06: Submicro (1)/(2) retired; this card shows the C targets of Minute (iv)'s C leg (B − A × ratio)."]
      };
    }
    // Brian 12/07: a stage without a published layout here (or a packet without W1) never falls into the old Nov 29
    // "W2 DOWN DEVELOPING" layout — the backend's headline and owner levels are shown as sent.
    const knownGeneric = !w.stage || w.stage === 'W2_DOWN_DEVELOPING' || w.stage === 'W2_DOWN_DEVELOPING_NOT_COMPLETE';
    if (!knownGeneric || !w.w1 || typeof w.w1 !== 'object') {
      const lv = (Array.isArray(w.levels) ? w.levels : []).filter(l => pos(l?.price));
      return {
        degree, label, active: true, direction: w.direction === 'UP' ? 'UP' : w.direction === 'DOWN' ? 'DOWN' : 'NEUTRAL', badge: String(w.activeWave || 'OWNER') + ' (RESEARCH)', hideLegacyFib: true,
        subtitle: 'Owner research — card layout not published for this stage, research only',
        headline: typeof w.headline === 'string' && w.headline ? w.headline : `${degree.toUpperCase()} — OWNER COUNT (STAGE ${String(w.stage || 'UNKNOWN').replace(/_/g, ' ')})`,
        fibTitle: U(w.levelsLabel || (degree.toUpperCase() + ' OWNER LEVELS')),
        rows: [
          { label: 'Parent', value: parentOf(parentText) },
          ...(w.w1 && typeof w.w1 === 'object' ? [{ label: 'Origin', value: 'W1 ' + at(w.w1.low) + ' → ' + at(w.w1.high) }] : []),
          ...(w.waveEnd?.label ? [{ label: 'Status', value: U(w.waveEnd.label) }] : []),
          ...(w.next?.label ? [{ label: 'Next', value: U(w.next.label) }] : []),
          ...stopLineRow(w),
          AUTH
        ], levels: lv,
        ...(nextRowLevels(w).length ? { fibGroups: [...(lv.length ? [{ key: 'current', title: U(w.levelsLabel || (degree.toUpperCase() + ' OWNER LEVELS')), levels: lv }] : []),
          { key: 'next', title: String(w.next?.rows?.[0]?.label || 'NEXT').toUpperCase(), levels: nextRowLevels(w) }] } : {}),
        rules: ['Owner count shown as sent by the backend; nothing auto-confirms.']
      };
    }
    return {
      degree, label, active: true, direction: 'DOWN', badge: 'W2 DOWN?', hideLegacyFib: true,
      subtitle: 'Owner Nov 29 research — W2 pullback developing, research only',
      headline: `${degree.toUpperCase()} W2 DOWN DEVELOPING — W2 LOW NOT ESTABLISHED`,
      fibTitle: `${degree.toUpperCase()} W2 DOWN — RETRACEMENT SUPPORT (NOT W2 END)`,
      rows: [
        { label: 'Parent', value: parentText },
        { label: 'Origin', value: 'W1 ' + at(w.w1?.low) + ' → ' + at(w.w1?.high) },
        { label: 'Method', value: 'RETRACE ' + label.toUpperCase() + ' W1 (' + wavePrice(w.w1?.length) + ' PTS); WICK EXTREMES' },
        { label: 'Current', value: 'W2 DOWN DEVELOPING — NOT COMPLETE (OWNER 11/29)' },
        { label: 'Next', value: 'CONFIRM W2 LOW BEFORE ANY W3 PROJECTION' }, AUTH
      ],
      levels: w.levels || [], rules: ['Potential support only; completed ' + label + ' W2 low is unknown.']
    };
  }

  /** Brian's 12/06–12/08 multi-box invalidation strips (Minute (ii)/(iii)/(iv), Submicro 2 / C targets, Minor/Minute reference, Micro done). */
  function recountRisk(ws, degree) {
    const wl = ws?.currentWavelength;
    const root = wl?.ownerNov29LowerDegree?.schema === 'engine22.ownerNov29LowerDegreeResearch.v1' && wl.ownerNov29LowerDegree.noExecution === true ? wl.ownerNov29LowerDegree : null;
    if (!root) return null;
    const boxOf = (title, price, text, red) => ({ title, price: fin(price) ? wavePrice(price) : 'NOT SET', text, red });
    const sbm = degree === 'subminute' && root.subminute?.stage === 'W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE' && root.subminute.noExecution === true ? root.subminute : null;
    const smN = degree === 'submicro' && root.submicro?.stage === 'SUPERSEDED_BY_SUBMINUTE_ABC' ? root.submicro : null;
    if (sbm) {
      const mh = sbm.w1MustHold ?? sbm.mustHold, kr = sbm.killRule, cf = sbm.abc?.confirm, dies = sbm.abc?.patternDies;
      return {
        status: 'SUBMINUTE (2) DOWN — OWNER 12/08 15:03', statusTone: 'muted', warnValue: '', warnDetail: '', refTitle: '', refText: '', refBasis: '',
        evidence: fin(dies?.price) ? 'Pattern dies on a 10m close below ' + wavePrice(dies.price) + ' (owner line) • only this line stops new trades' : '',
        tag: 'SUBMINUTE (2) DOWN — OWNER 12/08 15:03',
        boxes: [
          boxOf('MUST HOLD (C) — DISPLAY' + (mh?.status === 'BROKEN' ? ' — COUNT VOID ' + azShort(mh.brokenAtUtc) : mh?.status === 'BREACHED_BY_WICK' ? ' — WICK BELOW ' + azShort(mh.wickBreach?.closeUtc) : ''),
            mh?.price, '10m close below: C extending, count void (not a kill)', false),
          boxOf((kr?.ownerOverride ? 'KILL — OWNER INVALIDATION' : 'KILL') + (kr?.firedAtUtc ? ' — FIRED ' + azShort(kr.firedAtUtc) : ''), kr?.price, '10m close below: ' + String(kr?.alternate || 'owner recounts'), true),
          boxOf('CONFIRM (P14)', cf?.price, cf?.status === 'CLOSE_ABOVE_B_SEEN' ? '10m close above (B) seen — 5 up + owner confirm still needed' : '5 waves up from (C) + 10m close above (B)', false)]
      };
    }
    if (smN) return { status: 'SUBMICRO SUPERSEDED — OWNER 12/08 15:03', statusTone: 'muted', warnValue: '', warnDetail: '', refTitle: '', refText: '', refBasis: '',
      evidence: 'No Submicro lines — the live count is on the Subminute card', tag: 'SUBMICRO SUPERSEDED — OWNER 12/08 15:03', boxes: [] };
    const rc = (degree === 'minor' || degree === 'minute') && root[degree]?.degree === degree && root[degree].noExecution === true ? root[degree] : null;
    const sub = degree === 'submicro' && root.submicro?.noExecution === true ? root.submicro : null;
    const box = (title, price, text, red) => ({ title, price: fin(price) ? wavePrice(price) : 'NOT SET', text, red });
    const out = (tag, boxes) => ({ status: tag, statusTone: 'muted', warnValue: '', warnDetail: '', refTitle: '', refText: '', refBasis: '', evidence: '', tag, boxes });
    const m3 = degree === 'minute' && rc?.stage === 'W3_UP_CANDIDATE_AFTER_W2_C_END' ? rc : null;
    const s2 = sub?.stage === 'W2_DOWN_AFTER_W1_UP_CANDIDATE' ? sub : null;
    if (m3) {
      const mh = m3.mustHold || {};
      return out('MINUTE (III) UP CANDIDATE — OWNER 12/08', [
        box('CONFIRM (II) DONE', m3.confirmRule?.price, String(m3.confirmRule?.rule || '5 waves up + 10m close above'), false),
        box((mh.ownerOverride ? 'MUST HOLD — OWNER INVALIDATION' : 'MUST HOLD') + (mh.status === 'BROKEN' ? ' — BROKEN ' + azShort(mh.brokenAtUtc) : mh.status === 'BREACHED_BY_WICK' ? ' — WICK BELOW ' + azShort(mh.wickBreach?.closeUtc) : ''),
          mh.price, '10m close below: ' + String(mh.result || 'C not done').replace(/->/g, '→'), true),
        box('KILL — COUNT DEAD', m3.killRule?.price, '10m close below: ' + String(m3.killRule?.alternate || 'count dead: owner to recount'), true)]);
    }
    if (s2) {
      const ovr = s2.hardLimit?.ownerOverride;
      return out('SUBMICRO 2 DOWN — OWNER 12/08', [
        box((ovr ? 'OWNER INVALIDATION' : 'HARD LIMIT') + (s2.killRule?.firedAtUtc ? ' — FIRED ' + azShort(s2.killRule.firedAtUtc) : s2.status === 'HARD_LIMIT_BREACHED_BY_WICK' ? ' — BREACHED BY WICK' : ''),
          s2.killRule?.price ?? s2.hardLimit?.price,
          ovr ? '10m close below: ' + String(s2.killRule?.alternate || '') + (fin(s2.hardLimit?.ruleBasedLimit?.price) ? ' · C low ' + wavePrice(s2.hardLimit.ruleBasedLimit.price) + ' = rule-based limit' : '')
            : '10m close below: Submicro 1 broken, ' + String(s2.killRule?.alternate || '').replace(/->/g, '→'), true),
        s2.countVoid ? box('SUBMICRO COUNT VOID', s2.countVoid.cLowSoFar, String(s2.countVoid.label || 'owner to set the new Submicro 1 start'), false)
          : box('SUBMICRO 3 MUST EXCEED', s2.next?.mustExceed?.price, String(s2.next?.mustExceed?.label || 'Submicro 1 high'), false)]);
    }
    const w2c = degree === 'minute' && rc?.stage === 'W2_DOWN_CANDIDATE' ? rc : sub?.stage === 'PARENT_W2_C_TARGETS' ? sub : null;
    const w4c = w2c || (degree === 'minute' && rc?.stage === 'W4_DOWN_END_CANDIDATE' ? rc : sub?.stage === 'PARENT_W4_C_TARGETS' ? sub : null);
    if (w4c) {
      return out(w2c ? 'MINUTE (II) DOWN — OWNER 12/07' : 'MINUTE (IV) END CANDIDATE — OWNER 12/06', [
        box('CONFIRM (ABOVE)', w4c.confirmRule?.price, String(w4c.confirmRule?.label || '10m close above B'), false),
        w2c ? box('KILL — COUNT DEAD', w4c.killRule?.price, '10m close below: ' + String(w4c.killRule?.alternate || 'count dead: owner to recount'), true)
          : w4c.floor ? box('FLOOR — COUNT DEAD BELOW', w4c.floor.price, '10m close below: ' + String(w4c.killRule?.alternate || 'count dead: owner to recount'), true)
            : box('KILL — (IV) DONE', w4c.killRule?.price, '10m close below: ' + String(w4c.killRule?.alternate || 'C extending'), true),
        w4c.w1TopLimit ? box('(I) TOP — PASSED', w4c.w1TopLimit.price, String(w4c.w1TopLimit.label || ''), false) : box('HARD LIMIT', w4c.hardLimit?.price, String(w4c.hardLimit?.label || ''), true)]);
    }
    if (rc && fin(rc.structuralReference)) {
      const w2m = Array.isArray(rc.waves) ? rc.waves.find(x => x?.wave === 2)?.mark : null;
      return out('OWNER RECOUNT 12/03', [box('STRUCTURAL REFERENCE', rc.structuralReference,
        w2m ? w2m + ' must hold above ' + wavePrice(rc.structuralReference) : String(rc.structuralReferenceLabel || 'Start ' + wavePrice(rc.structuralReference)), true)]);
    }
    const mic = degree === 'micro' ? root.micro : null;
    if (mic && (mic.stage === 'W5_COMPLETE_PARENT_W3_END' || mic.stage === 'W5_COMPLETE_PARENT_W1_END')) return { ...out('', []), evidence: String(mic.structuralReferenceLabel || 'Micro count complete') };
    return null;
  }

  const recountedMicro = r => ({
    degree: 'micro', label: 'Micro', active: true, badge: 'W1 UP?', direction: 'UP',
    subtitle: 'Owner research — new upward impulse candidate, not confirmed',
    headline: 'MICRO W1 UP — CANDIDATE / W2 DOWN POSSIBLE',
    rows: [
      { label: 'W1 high', value: wavePrice(r.micro.candidateHigh?.price) + ' — NOV 23 CHART REFERENCE' },
      { label: 'W1 low', value: 'NOT VERIFIED ON MATCHING MICRO PRICE BASIS' },
      { label: 'Current', value: 'W1 COMPLETION UNCONFIRMED — MAY BE AN INTERNAL CORRECTION' },
      { label: 'Next', value: 'WATCH FOR VALIDATED MICRO W1 HIGH / NEXT PULLBACK' },
      { label: 'W2 Fibonacci', value: 'WITHHELD UNTIL OWNER-CONFIRMED W1 LOW AND HIGH' },
      { label: 'Engine6', value: 'RESEARCH ADVISORY — NO LONG PERMISSION CREATED' }
    ],
    levels: [], rules: ['Research candidate, not an authorized Engine 6 directional trade signal.']
  });
  const recountedSubmicro = () => ({
    degree: 'submicro', label: 'Submicro', active: false, badge: 'UNRESOLVED', direction: 'NEUTRAL',
    subtitle: 'Owner research — no verified current subdivision',
    headline: 'SUBMICRO CONSOLIDATION — DIRECTION UNRESOLVED',
    rows: [
      { label: 'Scenario A', value: 'POSSIBLE INTERNAL W4 BEFORE UPWARD CONTINUATION' },
      { label: 'Scenario B', value: 'POSSIBLE MICRO W2 DOWN CORRECTION' },
      { label: 'Current', value: 'NO CONFIRMED ENDING PIVOT OR WAVE LABEL' },
      { label: 'Fibonacci', value: 'NO NEW LEVELS PUBLISHED' },
      { label: 'Engine6', value: 'NEUTRAL RESEARCH CONTEXT — DO NOT FORCE A DIRECTION' }
    ],
    levels: [], rules: ['Wait for smaller-wave evidence; trade-zone rules remain with Engines 3, 4 and 6.']
  });

  const primaryRoadmap = rm => ({
    degree: 'primary', label: 'Primary', active: true, direction: 'UP', badge: 'W5 UP?',
    subtitle: 'Owner-approved W4 ending / W5 working research — source clock and basis unverified',
    headline: 'PRIMARY W4 COMPLETE (OWNER MARK) → W5 UP PROPOSED / UNCONFIRMED',
    fibTitle: 'PRIMARY W5 UP — W4 LOW + ORIGINAL W1 LENGTH (RESEARCH WATCH)',
    rows: [
      { label: 'W3 high', value: wavePrice(rm.primary?.priorW3High?.price) + ' — 2026-10-07 — AZ TIME PENDING' },
      { label: 'W4 low', value: wavePrice(rm.primary?.ownerMarkedW4Low?.price) + ' — 2026-11-20 — OWNER-MARKED' },
      { label: 'W1 length', value: wavePrice(rm.primary?.w1?.length) + ' ES POINTS' },
      { label: 'Current', value: 'W5 UP OWNER WORKING COUNT; INTERNAL UP IMPULSE NOT CONFIRMED' },
      { label: 'History', value: 'OLDER PRIMARY W3 6157 / W4 4825 PRESERVED' },
      { label: 'Authority', value: 'OWNER RESEARCH; NO ENGINE6 EXECUTION PERMISSION' }
    ],
    levels: rm.primary?.levels || [],
    rules: ['W5 levels are mathematical projections, not guaranteed ends. Tick rounding 0.25; do not backfill green touch states.']
  });
  const intermediateRoadmap = rm => ({
    degree: 'intermediate', label: 'Intermediate', active: true, direction: 'UP', badge: 'W1 UP?',
    subtitle: 'First upward wave inside proposed Primary W5 — research only',
    headline: 'INTERMEDIATE W1 UP DEVELOPING — ENDING HIGH NOT ESTABLISHED',
    fibTitle: 'FIRST INTERMEDIATE W1 UP — RETRACEMENT RESISTANCE (NOT W1 END)',
    rows: [
      { label: 'Parent', value: 'PRIMARY W5 UP WORKING RESEARCH' },
      { label: 'Origin', value: wavePrice(rm.intermediate?.originLowCandidate?.price) + ' — OWNER RESEARCH 2026-11-20' },
      { label: 'Method', value: 'RETRACE PRIOR 7885→6899 CORRECTION; NOT A HISTORICAL W1 EXTENSION' },
      { label: 'Current', value: 'UPWARD SWING DEVELOPING — END HIGH UNCONFIRMED' },
      { label: 'Next', value: 'VERIFY FIVE SMALLER SUBDIVISIONS AND CONFIRM ENDING PIVOT' },
      { label: 'Authority', value: 'NO TRADING SIGNAL / NO ENGINE6 PERMISSION' }
    ],
    levels: rm.intermediate?.levels || [],
    rules: ['Potential resistance only; completed Intermediate W1 ending price is unknown.']
  });
  const microRoadmap = rm => ({
    degree: 'micro', label: 'Micro', active: true, direction: 'UP', badge: 'W1 UP?',
    subtitle: 'Owner working 10m/30m structure — as-of research, not live',
    headline: 'MICRO W1 UP CANDIDATE — W2 DOWN NOT YET IDENTIFIED',
    rows: [
      { label: 'Parent', value: 'LOWER DEGREE IMPULSE / RECOUNT PENDING' },
      { label: 'High reference', value: wavePrice(rm.micro?.observedReferenceHigh?.price) + ' — NOV 23 SCREENSHOT ONLY' },
      { label: 'W1 origin', value: 'NOT VERIFIED FOR THIS MICRO DEGREE' },
      { label: 'W1 completion', value: 'NOT CONFIRMED / ALTERNATIVE UP CONTINUATION' },
      { label: 'W2 Fib', value: 'NOT CALCULATED UNTIL BOTH SAME-BASIS W1 ANCHORS VERIFIED' },
      { label: 'Authority', value: 'ENGINE6 MICRO ADVISORY ONLY; NO ENTRY AUTHORIZATION' }
    ],
    levels: [], rules: ['Unconfirmed Micro W1 candidate; never force a W2 retracement from the Primary W4 low.']
  });
  const nov23Micro = r => ({
    degree: 'micro', label: 'Micro', active: true, badge: 'W1 UP?', direction: 'UP',
    subtitle: 'Nov 23 owner research — chart snapshot, not live / no trade permission',
    headline: 'MICRO W1 UP CANDIDATE — HIGH UNCONFIRMED / POSSIBLE W2 DOWN',
    rows: [
      { label: 'Parent', value: 'SUBMINUTE / MINUTE RECOUNT PENDING' },
      { label: 'High reference', value: wavePrice(r.micro?.referenceHigh?.price) + ' — NOV 23 CHART ONLY' },
      { label: 'Current', value: 'UP RALLY OBSERVED; CONSOLIDATION / MICRO W2 ALTERNATIVE' },
      { label: 'Evidence', value: 'FIVE SUBMICRO SUBDIVISIONS NOT VERIFIED' },
      { label: 'Next', value: 'CONFIRM SAME-BASIS MICRO W1 LOW/HIGH BEFORE W2 RETRACEMENTS' },
      { label: 'Authority', value: 'RESEARCH ONLY — ENGINE 6 AUTHORIZED MICRO SELECTION UNCHANGED' }
    ],
    levels: [], rules: ['Snapshot context only; no entry, no Fib touch claims and no new wave-completion permission.']
  });
  const nov23Submicro = () => ({
    degree: 'submicro', label: 'Submicro', active: true, badge: 'UNRESOLVED', direction: 'NEUTRAL',
    subtitle: 'Nov 23 owner research — sideways range, not a confirmed child wave',
    headline: 'SUBMICRO CONSOLIDATION — INTERNAL W4 OR MICRO W2 DOWN START',
    rows: [
      { label: 'Range', value: '~7250–7300 — OWNER CHART, NOT AUTHORIZED TRADE ZONE' },
      { label: 'Up reference', value: '7313.25 — PRIOR RALLY HIGH (UNVERIFIED PIVOT)' },
      { label: 'Down reference', value: '~7240 — RANGE SUPPORT (NOT WAVE INVALIDATION)' },
      { label: 'Current', value: 'DIRECTION UNRESOLVED; DO NOT FORCE A COUNT' },
      { label: 'Next', value: 'VERIFY 5M/10M SWINGS AND COMPLETED SUBDIVISIONS' },
      { label: 'Authority', value: 'RESEARCH ONLY — ENGINE 6 AUTHORIZED SUBMICRO SELECTION UNCHANGED' }
    ],
    levels: [], rules: ['No entry signal; wait for zone reaction and Engine 6 approved confirmation.']
  });

  /** The newest owner layer for this degree, in Brian's order; null = use the older card logic. */
  function ownerState(cwIn, degree) {
    const cw = rollDisplay(cwIn);
    const { recount, nov29, roadmap, nov23 } = layers(cw);
    if (degree === 'minor' || degree === 'minute' || degree === 'subminute') { const r = recountDegreeState(cw, nov29, degree); if (r) return r; }
    // Backend says a Subminute count is in force but its card could not be built: the count gate reads UNKNOWN (Brian #301, Sentinel #701).
    if (degree === 'subminute' && nov29?.subminuteExpected === true && !nov29.subminute) return {
      degree: 'subminute', label: 'Subminute', active: false, direction: 'NEUTRAL', badge: 'CARD MISSING', hideLegacyFib: true, hideV3Shadow: true,
      subtitle: 'Owner Subminute count in force — card not built, research only',
      headline: 'SUBMINUTE CARD MISSING — COUNT GATE UNKNOWN (NO NEW TRADES)',
      rows: [{ label: 'Status', value: 'SUBMINUTE CARD MISSING — GATE UNKNOWN' }, { label: 'Levels', value: 'NONE' }, AUTH],
      levels: [], rules: ['Subminute card missing: the count gate reads UNKNOWN until the owner points are fixed.']
    };
    if (['minor', 'minute', 'subminute'].includes(degree) && recount?.[degree]) return cleared(degree);
    if (degree === 'micro' && nov29?.micro) return nov29State(cw, nov29, 'micro', 'MINOR W3 UP (FROM MINOR W2 LOW 6982.75)');
    if (degree === 'submicro' && nov29?.submicro) return nov29State(cw, nov29, 'submicro', 'MICRO W2 DOWN');
    if (degree === 'micro' && recount?.micro) return recountedMicro(recount);
    if (degree === 'submicro' && recount?.submicro) return recountedSubmicro();
    if (degree === 'primary' && roadmap) return primaryRoadmap(roadmap);
    if (degree === 'intermediate' && roadmap) return intermediateRoadmap(roadmap);
    if (degree === 'micro' && roadmap) return microRoadmap(roadmap);
    if (degree === 'micro' && nov23) return nov23Micro(nov23);
    if (degree === 'submicro' && nov23) return nov23Submicro();
    return null;
  }

  // ---------------------------------------------------------------- older research objects still published
  const isRes = (o, ver) => o?.version === ver && o.selectionStatus === 'RESEARCH_ONLY';
  function older(cw) {
    const d = cw?.degrees || {};
    return {
      submicroW3InternalNov9: isRes(d.submicro?.ownerSubmicroW3Nov9InternalResearch, 'engine22.ownerSubmicroW3Nov9InternalResearch.v1'),
      microAbcNov16: isRes(d.micro?.ownerMicroAbcDownNov16Research, 'engine22.ownerMicroAbcDownNov16Research.v1'),
      microW3ReclassifiedNov9: isRes(d.micro?.ownerMicroW3Nov9ReclassifiedResearch, 'engine22.ownerMicroW3Nov9ReclassifiedResearch.v1'),
      submicroAbcNov6: isRes(d.submicro?.ownerSubmicroNov6AbcResearch, 'engine22.submicroNov6AbcResearch.v1'),
      microW2Nov6: isRes(d.micro?.ownerMicroW2Nov6Research, 'engine22.microW2Nov6Research.v1'),
      subminuteAbcNov16: isRes(d.subminute?.ownerSubminuteAbcDownNov16Research, 'engine22.ownerSubminuteAbcDownNov16Research.v1'),
      subminuteW1Nov9: isRes(d.subminute?.ownerSubminuteW1FormingNov9Research, 'engine22.subminuteW1FormingNov9Research.v1'),
      minuteW1Nov9: isRes(d.minute?.ownerMinuteW1FormingNov9Research, 'engine22.minuteW1FormingNov9Research.v1'),
      subNov5: isRes(d.subminute?.ownerSubminuteNov5AbcResearch, 'engine22.subminuteNov5AbcResearch.v1'),
      minuteABC: isRes(d.minute?.ownerMinuteAbcResearch, 'engine22.minuteAbcDownNov5Research.v1'),
      minuteW2Watch: d.minute?.ownerMinuteW2Retracement?.version === 'engine22.minuteW2RetracementOwner.v1' ||
        d.minute?.ownerMinuteW2Hypothesis?.version === 'engine22.minuteW2ComplexCorrectionWatch.v1',
      minorW3Nov9: isRes(d.minor?.ownerMinorW3Nov9Research, 'engine22.minorW3Nov9Research.v1'),
      minorW2: isRes(d.minor?.ownerMinorW2Research, 'engine22.minorW2ResearchCardNov5.v1'),
      microW3Levels: d.micro?.ownerMicroW3?.version === 'engine22.microW3OwnerProjection.v1' && Array.isArray(d.micro.ownerMicroW3.levels) && d.micro.ownerMicroW3.levels.length > 0,
      subminuteW3Levels: d.subminute?.fibAnchorStatus === 'OWNER_COORDINATES_CONFIRMED_PRICE_BASIS_PENDING' && Array.isArray(d.subminute?.levels) && d.subminute.levels.length > 0
    };
  }

  /** V3 live-shadow box for a card (Brian's v3Shadow prop), shown only when shadowOnly is true. */
  function v3For(ws, degree) {
    const p = ws?.engine22V3Projection;
    const v3 = p?.available === true && p?.shadowOnly === true && p?.v3LiveShadow?.shadowOnly === true ? p.v3LiveShadow.degrees || null : null;
    const o = older(ws?.currentWavelength);
    const ownerSubmicro = v3?.intraday_submicro;
    const submicroABC = ownerSubmicro?.ownerCorrectionState === 'SUBMICRO_ABC_INSIDE_MICRO_W2';
    const pick = degree === 'submicro' && o.submicroW3InternalNov9 ? null
      : degree === 'micro' && o.microAbcNov16 ? null
      : degree === 'micro' && o.microW3ReclassifiedNov9 ? null
      : degree === 'submicro' && o.submicroAbcNov6 ? null
      : degree === 'micro' && o.microW2Nov6 ? null
      : degree === 'submicro' && submicroABC ? null
      : degree === 'micro' && o.microW3Levels ? null
      : degree === 'subminute' && o.subminuteAbcNov16 ? null
      : degree === 'subminute' && o.subminuteW1Nov9 ? null
      : degree === 'minute' && o.minuteW1Nov9 ? null
      : degree === 'subminute' && o.subminuteW3Levels ? null
      : degree === 'minute' && (o.minuteABC || o.minuteW2Watch) ? null
      : degree === 'minor' && (o.minorW3Nov9 || o.minorW2) ? null
      : degree === 'submicro' ? ownerSubmicro
      : degree === 'micro' ? v3?.micro
      : degree === 'subminute' && o.subNov5 ? null
      : degree === 'subminute' ? v3?.subminute
      : v3?.[degree] || null;
    return pick?.shadowOnly === true ? pick : null;
  }

  /** Brian's "FIB EXTENSIONS — W…" box from currentWavelength.degrees[degree] (legacy working fibs). */
  function legacyFib(ws, degree, state) {
    const cw = ws?.currentWavelength, o = older(cw);
    const override = ['submicro', 'micro', 'subminute'].includes(degree) ||
      (degree === 'minute' && (o.minuteW1Nov9 || o.minuteABC || o.minuteW2Watch)) || (degree === 'minor' && (o.minorW3Nov9 || o.minorW2));
    const wd = override ? null : cw?.degrees?.[degree] || null;
    if (!wd || degree === 'minor' || state?.hideLegacyFib) return null;
    return {
      title: `FIB EXTENSIONS — ${wd.activeWave || '—'}`,
      rows: [
        { label: 'State', value: wd.state }, { label: 'Confirm', value: wd.confirmationStatus },
        ...(Array.isArray(wd.levels) ? wd.levels : []).map(f => ({ label: f.label, value: `${f.price == null ? 'ANCHOR PENDING' : Number(f.price).toFixed(2)} — ${f.status}`, touched: f.status === 'TOUCHED' })),
        ...(wd.fibAnchorStatus ? [{ label: 'Anchor', value: 'W1 MARKS PENDING' }] : []),
        ...(wd.nextLevel ? [{ label: 'Next', value: `${wd.nextLevel.label} @ ${wd.nextLevel.price}` }] : [])
      ]
    };
  }

  /** Level touch wording and colour, exactly as Brian's Engine22TargetGrid. */
  function touch(level) {
    const ownerObserved = (level.status === 'OWNER_OBSERVED_TOUCH' || level.status === 'TOUCHED') && level.touchEvidenceType === 'OWNER_CHART_OBSERVATION';
    const observedTouch = !ownerObserved && level.status === 'TOUCHED' && level.touchEvidenceAvailable === true && typeof level.touchEvidenceType === 'string';
    const verified = level.status === 'TOUCHED' && level.touchEvidence?.verified === true;
    const labels = [];
    if (!ownerObserved && !observedTouch && !verified) labels.push('WATCH');
    if (ownerObserved) labels.push('TOUCHED · OWNER CHART');
    if (observedTouch) labels.push(level.touchEvidenceType === 'ES_CURRENT_SNAPSHOT_AT_OR_ABOVE_LEVEL' || level.touchEvidenceType === 'ES_CURRENT_PRICE' ? 'REACHED · ES SNAPSHOT' : 'TOUCHED · ES PRICE');
    if (verified) labels.push('TOUCHED · VERIFIED');
    return { labels, hit: ownerObserved || observedTouch || verified };
  }

  /** Invalidation strip, exactly as Brian's Engine22WaveRiskStrip (all branches and wording). */
  function riskStrip(wsIn, degree) {
    const ws = wsIn?.currentWavelength ? { ...wsIn, currentWavelength: rollDisplay(wsIn.currentWavelength) } : wsIn;
    const recounted = recountRisk(ws, degree);
    if (recounted) return recounted;
    const wavelength = ws?.currentWavelength, protection = ws?.higherDegreeBearishProtection, invalidations = ws?.sevenDegreeInvalidations;
    const nov29 = (degree === 'micro' || degree === 'submicro') && wavelength?.ownerNov29LowerDegree?.schema === 'engine22.ownerNov29LowerDegreeResearch.v1' ? wavelength.ownerNov29LowerDegree[degree] : null;
    if (nov29 && fin(nov29.structuralReference)) {
      return { status: protectionTag(nov29), statusTone: 'muted', warnValue: 'NOT SET', warnDetail: 'No early-warning rule approved', refTitle: 'STRUCTURAL REFERENCE',
        refText: wavePrice(nov29.structuralReference), refBasis: nov29.structuralReferenceLabel || 'W1 origin',
        evidence: typeof nov29.hardLimit?.label === 'string' && nov29.hardLimit.label ? nov29.hardLimit.label + ' • review only, not a trade stop' : 'Below W1 origin breaks the W2 count • review only, not a trade stop' };
    }
    if ((degree === 'micro' && wavelength?.degrees?.micro?.ownerMicroW4Down) || (degree === 'submicro' && wavelength?.degrees?.submicro?.ownerSubmicroADownInsideMicroW4)) {
      const z = invalidations?.degrees?.[degree]?.invalidationReadiness?.candidateZone;
      const reference = z?.reviewOnly === true && fin(z.low) ? wavePrice(z.low) : 'NOT SET';
      return { status: '', statusTone: 'muted', warnValue: 'NOT SET', warnDetail: 'No warning rule approved', refTitle: 'WORKING WAVE REVIEW', refText: reference,
        refBasis: 'Start-high recount review only', evidence: 'Above owner 7820.00 start high requires wave review; not an approved invalidation' };
    }
    const d = wavelength?.degrees || {};
    const higher = degree === 'intermediate' || degree === 'primary', minute = degree === 'minute', minor = degree === 'minor';
    const V = (o, ver) => o?.version === ver ? o : null;
    const minuteW1Owner = V(d.minute?.ownerMinuteW1FormingNov9Research, 'engine22.minuteW1FormingNov9Research.v1');
    const subminuteW1Owner = V(d.subminute?.ownerSubminuteW1FormingNov9Research, 'engine22.subminuteW1FormingNov9Research.v1');
    const ownerMinute = V(d.minute?.ownerMinuteW2Retracement, 'engine22.minuteW2RetracementOwner.v1');
    const minuteABC = V(d.minute?.ownerMinuteAbcResearch, 'engine22.minuteAbcDownNov5Research.v1');
    const subNov5 = V(d.subminute?.ownerSubminuteNov5AbcResearch, 'engine22.subminuteNov5AbcResearch.v1');
    const microNov9 = V(d.micro?.ownerMicroW3Nov9ReclassifiedResearch, 'engine22.ownerMicroW3Nov9ReclassifiedResearch.v1');
    const submicroInternalNov9 = V(d.submicro?.ownerSubmicroW3Nov9InternalResearch, 'engine22.ownerSubmicroW3Nov9InternalResearch.v1');
    const microNov6 = V(d.micro?.ownerMicroW2Nov6Research, 'engine22.microW2Nov6Research.v1');
    const submicroNov6 = V(d.submicro?.ownerSubmicroNov6AbcResearch, 'engine22.submicroNov6AbcResearch.v1');
    const submicroW3Nov9 = V(d.submicro?.ownerSubmicroW3Nov9Research, 'engine22.submicroW3Nov9Research.v1');
    const minorResearch = V(d.minor?.ownerMinorW2Research, 'engine22.minorW2ResearchCardNov5.v1');
    const minorW3Owner = V(d.minor?.ownerMinorW3Nov9Research, 'engine22.minorW3Nov9Research.v1');
    const ownerMinor = V(d.minor?.ownerW5StructuralReference, 'engine22.minorW5StructuralReference.v1');
    const higherRead = protection?.degrees?.[degree] || null;
    const readiness = invalidations?.degrees?.[degree]?.invalidationReadiness || null;
    const ownerBoundary = degree === 'minute' && minuteW1Owner ? minuteW1Owner.reviewReference
      : degree === 'subminute' && subminuteW1Owner ? subminuteW1Owner.reviewReference
      : degree === 'micro' && microNov9 ? microNov9.structuralReference
      : degree === 'submicro' && submicroInternalNov9 ? submicroInternalNov9.structuralReference
      : degree === 'micro' && microNov6 ? microNov6.structuralReference
      : degree === 'submicro' && submicroW3Nov9 ? submicroW3Nov9.structuralReference
      : degree === 'submicro' && submicroNov6 ? submicroNov6.reviewReference
      : degree === 'subminute' && subNov5 ? subNov5.reviewReference
      : minute && minuteABC ? minuteABC.reviewReference
      : minute && ownerMinute ? ownerMinute.structuralReference
      : minor && minorW3Owner ? minorW3Owner.structuralReference
      : minor && minorResearch ? minorResearch.reviewReference
      : minor && ownerMinor ? ownerMinor.price : null;
    const higherBoundary = higherRead?.structuralReference;
    const structural = fin(ownerBoundary) && Number(ownerBoundary) > 0 ? Number(ownerBoundary) : higher && fin(higherBoundary) && Number(higherBoundary) > 0 ? Number(higherBoundary) : null;
    const review = readiness?.candidateZone;
    const reviewPrice = review && fin(review.low) && fin(review.high) ? (review.low === review.high ? wavePrice(review.low) : wavePrice(review.low) + '–' + wavePrice(review.high)) : null;
    const subminuteD = degree === 'subminute' && d.subminute?.ownerCurrentDUp?.version === 'engine22.subminuteDUpOwnerWorking.v1';
    const microW3 = degree === 'micro' && d.micro?.ownerMicroW3Up?.version === 'engine22.microW3UpOct27Owner.v1';
    const submicroFiveUp = degree === 'submicro' && d.submicro?.ownerSubmicroFiveUp?.version === 'engine22.submicroFiveUpOct27OwnerWatch.v1';
    const workingUp = submicroFiveUp || microW3 || subminuteD;
    const workingReview = workingUp && review?.reviewOnly === true && fin(review.low) && review.low > 0 && review.low === review.high;
    const lowerC = (degree === 'submicro' && !submicroFiveUp) || (degree === 'micro' && !microW3) || (degree === 'subminute' && !subminuteD);
    const lowerB = lowerC && review && fin(review.low) && review.low > 0 && review.low === review.high ? review.low : null;
    const research = (degree === 'minute' && minuteW1Owner) || (degree === 'subminute' && subminuteW1Owner) || (degree === 'micro' && microNov9) ||
      (degree === 'submicro' && submicroInternalNov9) || (degree === 'micro' && microNov6) || (degree === 'submicro' && submicroW3Nov9) || (degree === 'submicro' && submicroNov6) ||
      (degree === 'subminute' && subNov5) || (minute && minuteABC) || (minor && minorResearch);
    const status = research ? 'RESEARCH_ONLY' : higher ? (higherRead?.status || 'UNCONFIRMED')
      : structural ? 'OWNER REFERENCE' : workingReview ? 'OWNER REVIEW ONLY' : lowerB !== null ? 'C DOWN RECOUNT' : 'UNCONFIRMED';
    const statusTone = ['HIGH_BEARISH_RISK', 'MAJOR_BEARISH_RISK'].includes(status) ? 'down' : ['WARNING', 'BEARISH_RISK_CONFIRMED'].includes(status) ? 'warn'
      : status === 'BULLISH_STRUCTURE_ABOVE_WARNING' ? 'up' : 'muted';
    const primary = degree === 'primary';
    const refText = structural !== null ? wavePrice(structural) : lowerB !== null ? wavePrice(lowerB) : workingReview ? wavePrice(review.low) : 'NOT PUBLISHED';
    const refBasis = degree === 'micro' && microNov6 ? 'W1 origin • W2 research review'
      : degree === 'submicro' && submicroW3Nov9 ? 'W1 origin • W3-up research review'
      : degree === 'submicro' && submicroNov6 ? 'B high • C-down research review'
      : degree === 'subminute' && subNov5 ? 'B high • Subminute C research review' : minute && minuteABC ? 'B high • C-down recount review' : minute ? 'W1 origin • W2 count'
      : minor && minorW3Owner ? 'W2 low • W3 UP owner-count review' : minor && minorResearch ? 'W1 origin • W2 research review' : minor ? 'W4 origin • W5 review'
      : higher ? (higherRead?.structuralReferenceLabel || (primary ? 'Primary W4 low' : 'Intermediate W2 low'))
      : submicroFiveUp ? 'W5 UP • W4 low review' : microW3 ? 'W3 UP • W2 low review' : subminuteD ? 'D UP • C low review' : lowerB !== null ? 'C down • B-high recount' : 'No approved hard invalidation';
    const last = higherRead?.latestCompletedClose;
    const evidence = higher
      ? (higherRead?.sourceFresh && fin(last) ? (primary ? 'Daily' : '4H') + ' close ' + wavePrice(last) + ' • 2 closes confirm • deep risk 6800' : 'Completed-candle evidence unavailable • deep risk 6800')
      : degree === 'micro' && microNov6 ? 'Below W1 origin invalidates conventional Micro W2 count; review-only, not a trade stop'
      : degree === 'submicro' && submicroW3Nov9 ? 'Below W1 origin requires a Submicro recount review; W3 not confirmed started; not a trade stop'
      : degree === 'submicro' && submicroNov6 ? 'Above B high requires Submicro C-down recount review; not an approved hard invalidation'
      : degree === 'subminute' && subNov5 ? 'Above B high requires Subminute C recount review; not confirmed invalidation or broker stop'
      : minute && minuteABC ? 'Above B high requires Minute C-down recount review • not a broker stop'
      : minute ? 'Below W1 origin breaches current Minute W2 count'
      : minor && minorW3Owner ? 'Below owner W2 ending low requires Minor W3 recount review; not a broker stop'
      : minor && minorResearch ? 'Below W1 origin requires W2 recount review • not a broker stop'
      : minor ? 'Below W4 origin requires W5 recount review'
      : submicroFiveUp ? 'Below owner W4 low requires Submicro W5 review • no approved invalidation'
      : microW3 ? 'Below owner W2 low requires W3 UP review • no approved invalidation'
      : subminuteD ? 'Below owner C low requires D UP review • no approved invalidation'
      : lowerB !== null ? 'Above B high requires current C-down recount • not parent invalidation'
      : reviewPrice ? 'Recount review ' + reviewPrice + ' • not a hard invalidation'
      : 'No current structural rule approved';
    return {
      status: status.replace(/_/g, ' '), statusTone,
      warnValue: higher ? '7200.00' : 'NOT SET', warnDetail: higher ? (primary ? 'Daily close below' : '4H close below') : 'No early-warning rule approved',
      refTitle: workingReview ? 'WORKING WAVE REVIEW' : lowerB !== null ? 'C-DOWN INVALIDATION REVIEW' : 'STRUCTURAL REFERENCE', refText, refBasis, evidence
    };
  }

  /** Tone of a card (Brian's toneForDegree): 'short' | 'long' | 'watch' | 'wait'. */
  function toneFor(degree, state) {
    const direction = String(state?.direction || '').toUpperCase(), badge = String(state?.badge || '').toUpperCase();
    if (degree === 'micro') return 'watch';
    if (direction === 'DOWN') return 'short';
    if (direction === 'UP') return 'long';
    if (badge.includes('W5') || badge.includes('W3')) return 'long';
    return state?.active === true ? 'watch' : 'wait';
  }
  // Rules are shown on every card except Minute and Minor (as on Brian's page).
  const showRules = degree => degree !== 'minute' && degree !== 'minor';

  return { degreeOrder, ownerState, v3For, legacyFib, touch, riskStrip, toneFor, showRules, wavePrice, rollDisplay, nextRowLevels, protectionTag };
});
