'use strict';
/* Detail sections of the first page, in the same order as the client's Frye Market X-Ray
   (Engine25MarketXrayPreview + Engine29FullDashboard), drawn with Redline's own components
   (panel(), stat(), .kv rows, tables). Reads window.redlineXray.model only; called from
   corsa.js raceLiveOverview(). Missing values render as — / UNAVAILABLE. */
(() => {
  const n = v => { const x = Number(v); return v == null || v === '' || !Number.isFinite(x) ? null : x; };
  const L = v => v == null || v === '' ? 'UNAVAILABLE' : String(v).replace(/_/g, ' ').toUpperCase();
  const f = (v, d = 0) => n(v) == null ? '—' : n(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 0) => n(v) == null ? '—' : `${n(v).toFixed(d)}%`;
  const signed = (v, d = 1, unit = '') => n(v) == null ? '—' : `${n(v) > 0 ? '+' : ''}${n(v).toFixed(d)}${unit}`;
  const tone = v => /RECOVER|IMPROV/i.test(v || '') && !/NO.RECOVER|FAIL/i.test(v || '') ? 'up' : /BEAR|RISK.?OFF|WEAK|DETERIORATION|NEGATIVE|DEFENSIVE|EXTREME|SEVERE|STRESS|DANGER|HIGH|SELLING|DOWN|STALE|UNAVAILABLE/i.test(v || '') ? 'down' : /BULL|RISK.?ON|STRONG|POSITIVE|LIVE|FRESH|EASING|UP\b/i.test(v || '') ? 'up' : 'yellow';
  const toneNum = v => n(v) == null ? '' : n(v) >= 55 ? 'up' : n(v) <= 45 ? 'down' : 'yellow';
  const E = v => esc(L(v));
  const kv = (k, v, t = '') => `<div class="kv"><span>${esc(k)}</span><strong class="${t}">${esc(v)}</strong></div>`;
  const body = html => `<div class="panel-body">${html}</div>`;
  const note = text => text ? `<p class="metric-description">${esc(text)}</p>` : '';
  const when = t => { const d = Date.parse(t || ''); return Number.isFinite(d) ? new Date(d).toLocaleString('en-US', { timeZone: 'America/Phoenix', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ' : '—'; };
  const ui = { brief: 'current', sector: '1H' };
  const tabs = (group, current, items) => `<div class="segmented xr-tabs">${items.map(([k, label]) => `<button type="button" class="${k === current ? 'active' : ''}" data-xr-tab="${group}:${k}">${esc(label)}</button>`).join('')}</div>`;

  function meterStrip(title, lights, master, keys) {
    if (!lights) return `<div class="xr-strip"><span class="xr-strip-title">${esc(title)}</span><span class="xr-muted">UNAVAILABLE</span></div>`;
    return `<div class="xr-strip"><span class="xr-strip-title">${esc(title)}</span>${keys.map(([k, lab]) => { const d = lights[k] || {}; return `<span class="xr-light-cell"><i class="xr-dot ${toneNum(d.score)}"></i><b>${pct(d.score, 1)}</b><small>${lab}</small></span>`; }).join('')}<span class="xr-light-cell xr-master"><i class="xr-dot ${toneNum(master)}"></i><b>${pct(master, 1)}</b><small>MASTER</small></span></div>`;
  }

  function changeSentence(row) {
    const v = n(row?.oneDayChange); if (v == null) return null;
    const dir = v > 0 ? 'higher' : v < 0 ? 'lower' : 'unchanged';
    if (row.label === 'Breadth') return v > 0 ? 'Broader participation improved from yesterday.' : v < 0 ? 'Broader participation weakened from yesterday.' : 'Broader participation was unchanged from yesterday.';
    if (row.label === 'Distribution') return v > 0 ? 'Selling / distribution pressure increased from yesterday.' : v < 0 ? 'Selling / distribution pressure eased from yesterday.' : 'Selling / distribution pressure was unchanged from yesterday.';
    if (row.label === 'Credit Fragility') return `Credit fragility score moved ${dir} from yesterday (${v > 0 ? '+' : ''}${v}).`;
    if (row.label === 'Macro Aware') return `Macro condition score moved ${dir} from yesterday (${v > 0 ? '+' : ''}${v}).`;
    return `${L(row.label)} changed ${v > 0 ? '+' : ''}${v} from yesterday.`;
  }

  // Distribution frame read, MIRRORED from Frye distributionStateText (Engine25MarketXrayPreview.jsx).
  const DIST_STATE = { BUYING_RECOVERY_CONFIRMED: 'BUYING RECOVERY', BUYING_RECOVERY_PENDING: 'BUYING RECOVERY — PENDING', SELLING_PRESSURE_CONFIRMED: 'SELLING PRESSURE', SELLING_PRESSURE_PENDING: 'SELLING PRESSURE — PENDING', FAST_BUYING_RECOVERY_CONFIRMED: 'FAST IMPROVEMENT', FAST_BUYING_RECOVERY_PENDING: 'FAST IMPROVEMENT — PENDING', FAST_SELLING_ACCELERATION_CONFIRMED: 'FAST SELLING', FAST_SELLING_ACCELERATION_PENDING: 'FAST SELLING — PENDING', NO_MATERIAL_CHANGE: 'NO MATERIAL CHANGE', NONE: 'NO MATERIAL CHANGE' };
  const distRead = fr => {
    const lastValid = fr.display?.lastValidEquityRead?.pressure ?? fr.display?.pressure;
    if (!fr.available) return n(lastValid) != null ? 'LAST VALID EQUITY READ' : 'UNAVAILABLE';
    const s = String(fr.state || '').toUpperCase();
    return s ? DIST_STATE[s] || L(s) : L(fr.label);
  };

  function trendChart(rows) {
    if (rows.length < 2) return '<p class="xr-muted">Historical trend unavailable.</p>';
    const W = 600, H = 150, xs = i => i / (rows.length - 1) * W, ys = v => H - v / 100 * H;
    const line = rows.map((r, i) => `${xs(i).toFixed(1)},${ys(r.score).toFixed(1)}`).join(' ');
    const guide = v => `<line x1="0" x2="${W}" y1="${ys(v)}" y2="${ys(v)}" class="xr-guide"/><text x="4" y="${ys(v) - 3}" class="xr-guide-label">${v}</text>`;
    return `<svg class="xr-trend" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Engine 25 composite score, last ${rows.length} sessions">${[40, 55, 75].map(guide).join('')}<polyline points="${line}" class="xr-trend-line"/></svg><div class="xr-trend-axis"><span>${esc(rows[0].date)}</span><span>Latest ${f(rows.at(-1).score)} · ${esc(rows.at(-1).date)}</span></div>`;
  }

  // opt.skip: panel keys left out (the dashboard drops the ones the command screen already shows).
  function engine25(x, opt = {}) {
    if (!x) return ''; // model not loaded yet: callers show their own loading state
    const skip = new Set(opt.skip || []);
    const h = x.headline || {}, hb = x.hourly || {}, sec = x.sectors || {}, dd = x.distributionDetail || {}, comp = dd.components || {}, sd = x.sourceDiagnostics || {}, blend = x.blended || {};
    const master = x.meter?.master, broader = x.broader, diff = master == null || broader == null ? null : master - broader;
    // MIRRORED from Frye distributionComparison(): the last two history rows with a pressure AND a source
    // timestamp; "PRIOR a → CURRENT b · ±d MORE/LESS SELLING PRESSURE" (UNCHANGED under 0.05).
    const HKEY = { structural4h: '4h', tactical1h: '1h', confirmation30m: '30m', acceleration10m: '10m' };
    const tf1 = v => (n(v) == null ? '—' : n(v).toFixed(1));   // Frye fmt() uses toFixed (29.95 → 29.9)
    const compare = (key, current, available) => {
      const valid = (dd.history?.[HKEY[key]] || []).filter(r => n(r?.pressure) != null && r?.sourceTimestamp).slice(-2);
      if (!available) { const last = valid.at(-1); return last ? `LAST VALID RUN: ${tf1(last.pressure)} / 100` : 'NO PRIOR VALID RUN'; }
      if (current == null || valid.length < 2) return 'PRIOR COMPARISON: BUILDING HISTORY';
      const prev = n(valid[0].pressure), latest = n(valid[1].pressure);
      if (prev == null || latest == null) return 'PRIOR COMPARISON: UNAVAILABLE';
      const delta = latest - prev;
      const dir = Math.abs(delta) < 0.05 ? 'UNCHANGED' : delta > 0 ? `+${tf1(delta)} MORE SELLING PRESSURE` : `${tf1(delta)} LESS SELLING PRESSURE`;
      return `PRIOR ${tf1(prev)} → CURRENT ${tf1(latest)} · ${dir}`;
    };
    const prior = key => { const rows = (dd.history?.[{ structural4h: '4h', tactical1h: '1h', confirmation30m: '30m', acceleration10m: '10m' }[key]] || []).filter(r => n(r?.pressure) != null); return rows.length >= 2 ? n(rows.at(-2).pressure) : null; };
    const frameName = { structural4h: ['4H', 'Structure', 'Structural selling pressure'], tactical1h: ['1H', 'Trend', 'Direction of selling pressure'], confirmation30m: ['30m', 'Confirmation', 'Confirms whether the transition is holding'], acceleration10m: ['10m', 'Acceleration', 'Fast acceleration or recovery signal'] };
    const imbalance = hb.buyVolume == null ? null : Math.abs(100 - 2 * hb.buyVolume);
    const rawGroups = x.sectorGroups?.[ui.sector];
    // Frye shows groups only when the backend marks them available and complete.
    const groups = rawGroups && rawGroups.available === true && rawGroups.complete === true ? rawGroups : null;
    const sectorCards = x.sectorCards?.[ui.sector] || [];
    // Mixed (neutral) sectors first, then strong, then weak (client request 2026-11-12).
    const rank = c => !groups ? 1 : groups.neutral?.includes(c.sector) ? 0 : groups.strong?.includes(c.sector) ? 1 : groups.weak?.includes(c.sector) ? 2 : 3;
    const sectorBars = sectorCards.length ? `<div class="xr-sbars">${sectorCards.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([c]) => {
      const tone = !groups ? 'blue' : groups.strong?.includes(c.sector) ? 'up' : groups.weak?.includes(c.sector) ? 'down' : groups.neutral?.includes(c.sector) ? 'yellow' : 'blue';
      const h = c.breadth == null ? 0 : Math.max(8, Math.min(100, c.breadth));
      return `<div class="xr-sbar ${tone}" title="${esc(c.sector)} · breadth ${c.breadth == null ? 'unavailable' : c.breadth.toFixed(1) + '%'}"><div class="xr-sbar-track"><em>${c.breadth == null ? '—' : Math.round(c.breadth) + '%'}</em><i style="height:${h}%"></i></div><small>${esc(c.sector)}</small></div>`;
    }).join('')}</div>` : '';
    const sectorList = names => names?.length ? names.map(s => `<span class="xr-chip">${esc(s)}</span>`).join('') : '<span class="xr-muted">None</span>';
    const mt = x.macroTrends || {};
    const macroRow = (label, t, unit) => { const c = unit === 'bp' ? t?.changesBps || {} : t?.changesPct || {}; const cur = n(t?.current); return `<tr><td>${esc(label)}</td><td class="number">${cur == null ? '—' : unit === 'bp' ? cur.toFixed(2) + '%' : cur.toFixed(2)}</td>${['2h', 'session', '1d', '2d', '5d'].map(k => `<td class="number ${n(c[k]) == null ? '' : n(c[k]) > 0 ? 'down' : 'up'}">${unit === 'bp' ? signed(c[k], 1, ' bp') : signed(c[k], 2, '%')}</td>`).join('')}</tr>`; };
    const briefParas = x.briefs?.[ui.brief] || [];
    // One bar split green | red with both counts (advancing vs declining, buying vs selling).
    const splitBar = (label, a, b, la, lb) => {
      const A = n(a), B = n(b), T = A != null && B != null ? A + B : null;
      if (!T) return `<div class="xr-split na"><div class="xr-split-top"><span>${label}</span><b>—</b></div></div>`;
      const pa = A / T * 100;
      return `<div class="xr-split"><div class="xr-split-top"><span>${label}</span><b class="up">${pa.toFixed(0)}% ${la}</b><b class="down">${(100 - pa).toFixed(0)}% ${lb}</b></div><div class="xr-split-bar"><i class="up" style="width:${pa}%"></i><i class="down" style="width:${100 - pa}%"></i></div></div>`;
    };

    const partHtml = `      <div class="xr-pc">
        <div class="xr-pc-top">
          <div><small>BLENDED PARTICIPATION</small><b class="${tone(blend.state)}">${blend.state === 'INSUFFICIENT_DATA' ? 'INSUFFICIENT DATA' : E(blend.state)}</b></div>
          <p>Blends the latest valid 10m, 1H, 4H and EOD participation readings. Fast participation below stays the raw 10-minute evidence.</p>
          <div class="xr-pc-surv"><small>SURVIVING EVIDENCE</small><b>${pct(n(blend.usableEffectiveWeight) == null ? null : n(blend.usableEffectiveWeight) * 100, 1)}</b></div>
        </div>
        ${blend.state === 'INSUFFICIENT_DATA' ? '<div class="xr-pc-warn">Not enough fresh multi-timeframe evidence for a blended read. The 10m fast condition is not used as the headline.</div>' : ''}
        <div class="xr-pc-tiles">${[['10m', '10m'], ['1h', '1H'], ['4h', '4H'], ['eod', 'EOD']].map(([k, lab]) => {
          const d = sd[k] || {}, fr = L(d.freshnessState || 'UNAVAILABLE'), frT = /FRESH/.test(fr) ? 'up' : /DECAY/.test(fr) ? 'orange' : 'yellow';
          const sess = k === 'eod' && /FRESH/.test(fr) && /^\d{4}-\d{2}-\d{2}$/.test(String(d.sourceSessionDate || '')) ? d.sourceSessionDate : null;
          return `<div class="xr-pc-tile"><div class="xr-pc-tile-h"><b>${lab}</b><span class="xr-pc-pill ${frT}"><i></i>${esc(fr)}</span></div><div class="xr-pc-state ${tone(d.timeframeState)}">${E(d.timeframeState || 'UNAVAILABLE')}</div><small>${d.completeCanonicalSet === false ? 'Canonical 11-sector set incomplete' : d.sectorCount == null ? 'Sector count unavailable' : `${d.sectorCount} sectors · weight ${pct(n(d.effectiveWeight) == null ? null : n(d.effectiveWeight) * 100, 1)}`}</small><em class="${frT}">${sess ? `SESSION ${esc(sess)}` : `PUBLISHED ${esc(when(d.sourceTimestamp))}`}</em></div>`;
        }).join('')}</div>
        <div class="xr-pc-fast"><div><small>FAST PARTICIPATION / 10m</small><b class="${tone(x.fastParticipation?.state || sd['10m']?.timeframeState)}">${E(x.fastParticipation?.state || sd['10m']?.timeframeState)}</b></div><span class="xr-pc-pill ${/FRESH/.test(L(sd['10m']?.freshnessState)) ? 'up' : /DECAY/.test(L(sd['10m']?.freshnessState)) ? 'orange' : 'yellow'}"><i></i>${E(sd['10m']?.freshnessState || 'UNAVAILABLE')}</span></div>
        <h5 class="xr-part-h">MAIN 1H MARKET EVIDENCE</h5>
        <div class="xr-pc-grid">
          <section class="xr-pc-box blue"><h6>MARKET COVERAGE — 1H</h6>
            <div class="xr-pc-dig"><b>${f(hb.scanned, 0)}</b><small>STOCKS SCANNED</small></div>
            ${kv('Stocks with volume', f(hb.withVol, 0))}${kv('Volume coverage', pct(hb.coverage, 1), hb.fresh ? 'up' : 'yellow')}
          </section>
          <section class="xr-pc-box green"><h6>BREADTH — 1H</h6>
            ${splitBar('Advancing vs declining', hb.up, hb.down, 'adv', 'dec')}
            ${kv('Advancing', hb.up == null ? '—' : `${f(hb.up, 0)} (${pct(hb.buyBreadth, 0)})`, 'up')}${kv('Declining', hb.down == null ? '—' : `${f(hb.down, 0)} (${pct(100 - hb.buyBreadth, 0)})`, 'down')}
            ${kv('New highs', f(x.hourlyNhNl?.nh, 0), 'up')}${kv('New lows', f(x.hourlyNhNl?.nl, 0), 'down')}
            ${kv('Sector participation', sec.strong == null ? 'UNAVAILABLE' : `${sec.strong} bullish · ${sec.neutral} neutral · ${sec.weak} bearish`)}
          </section>
          <section class="xr-pc-box red"><h6>STOCK VOLUME — 1H</h6>
            ${splitBar('Buying vs selling', hb.advVol, hb.decVol, 'buy', 'sell')}
            ${kv('Advancing volume', hb.advVol == null ? 'UNAVAILABLE' : `${f(hb.advVol, 0)} (${pct(hb.buyVolume, 1)})`, 'up')}${kv('Declining volume', hb.decVol == null ? 'UNAVAILABLE' : `${f(hb.decVol, 0)} (${pct(100 - hb.buyVolume, 1)})`, 'down')}
            ${(() => { const A = n(hb.advVol), D = n(hb.decVol), T = A != null && D != null ? A + D : null, im = T ? (D - A) / T * 100 : null, t = im == null ? 'na' : im > 0 ? 'down' : 'up';
              return `<div class="xr-pc-imb ${t}"><small>DIRECTIONAL IMBALANCE</small><b>${im == null ? '—' : Math.abs(im).toFixed(1) + '%'}</b><span>${im == null ? 'NO CURRENT VOLUME READ' : im > 0 ? 'TOWARD SELLING' : im < 0 ? 'TOWARD BUYING' : 'BALANCED'}</span></div>`; })()}
          </section>
          <section class="xr-pc-box gold"><h6>DISTRIBUTION</h6>
            ${[['Breadth pressure — 4H', comp.breadthPressure], ['Volume pressure — 4H', comp.volumePressure], ['NH/NL pressure — 4H', comp.highLowPressure], ['Sector pressure — 4H', comp.sectorPressure]].map(([k, v]) => kv(k, n(v) == null ? 'UNAVAILABLE' : `${f(v, 0)} / 100`, n(v) == null ? '' : n(v) >= 70 ? 'down' : n(v) >= 50 ? 'yellow' : 'up')).join('')}
            ${[['1H trend', 'tactical1h'], ['30m confirmation', 'confirmation30m'], ['10m acceleration', 'acceleration10m']].map(([k, key]) => { const fr = (dd.frames || []).find(z => z.key === key); return kv(k, fr ? distRead(fr) : 'UNAVAILABLE', fr ? tone(distRead(fr)) : ''); }).join('')}
            ${kv('Distribution pressure', x.distribution?.raw == null ? '—' : `${f(x.distribution.raw, 0)} / 100 · ${L(x.distribution.label)}`, tone(x.distribution?.label))}
          </section>
        </div>
        <h5 class="xr-part-h">11-SECTOR PARTICIPATION</h5>
        <div class="xr-pc-sectors">${tabs('sector', ui.sector, [['1H', '1H'], ['4H', '4H'], ['EOD', 'EOD']])}${sectorBars}${groups ? `<div class="xr-groups"><div><b class="yellow">MIXED (${groups.neutral?.length || 0})</b>${sectorList(groups.neutral)}</div><div><b class="up">STRONG (${groups.strong?.length || 0})</b>${sectorList(groups.strong)}</div><div><b class="down">WEAK (${groups.weak?.length || 0})</b>${sectorList(groups.weak)}</div></div>` : (sectorCards.length ? '<p class="xr-muted">Strong / neutral / weak grouping unavailable for this timeframe.</p>' : '<p class="xr-muted">Sector participation unavailable.</p>')}</div>
      </div>`;
    if (opt.only === 'participation') return partHtml;
    // Brian's "Selling / Distribution Pressure" card: one row per frame with the pressure score, a status
    // pill and prior -> current (or the last valid equity read when the frame is not live).
    const distHtml = `<div class="xr-dc"><p class="xr-dc-note">4H owns the structural pressure score. 1H shows direction, 30m confirms transitions, and 10m flags acceleration.</p><div class="xr-dc-rows">${['structural4h', 'tactical1h', 'confirmation30m', 'acceleration10m'].map(key => {
      const fr = (dd.frames || []).find(z => z.key === key) || {}, [tf, role, desc] = frameName[key], p = prior(key), lv = fr.display?.lastValidEquityRead || {};
      const score = fr.available === false ? n(lv.pressure ?? fr.display?.pressure) : n(fr.pressure), read = fr.key ? distRead(fr) : 'UNAVAILABLE';
      const sc = score == null ? 'na' : score >= 70 ? 'down' : score >= 40 ? 'yellow' : 'up';
      const pill = fr.available === false ? 'LAST VALID EQUITY READ' : String(fr.state || fr.label || read).replace(/_/g, ' ').toUpperCase();
      const pc = fr.available === false ? 'yellow' : /EXTREME|HIGH|SELL/.test(pill) ? 'down' : /RECOVER|LOW|BUY/.test(pill) ? 'up' : 'yellow';
      // Prior -> current MIRRORED from Frye distributionComparison: the last two history runs with a
      // source timestamp (not the live value), unchanged under 0.05.
      const hv = (dd.history?.[{ structural4h: '4h', tactical1h: '1h', confirmation30m: '30m', acceleration10m: '10m' }[key]] || []).filter(r => n(r?.pressure) != null && r?.sourceTimestamp).slice(-2);
      const lvTs = lv.sourceTimestamp || fr.display?.sourceTimestamp;
      const sub = fr.available === false ? `Last valid read · ${esc(L(lv.label || fr.display?.label))}${lvTs ? ' · ' + esc(when(lvTs)) : ''}`
        : hv.length < 2 ? 'PRIOR COMPARISON: BUILDING HISTORY'
        : (() => { const pv = n(hv[0].pressure), lt = n(hv[1].pressure), dl = lt - pv; return `PRIOR ${tf1(pv)} → CURRENT ${tf1(lt)} · ${Math.abs(dl) < 0.05 ? 'UNCHANGED' : dl > 0 ? `+${tf1(dl)} MORE SELLING PRESSURE` : `${tf1(dl)} LESS SELLING PRESSURE`}`; })();
      return `<div class="xr-dc-row"><div class="xr-dc-name"><b>${tf}</b><span>${role}</span><small>${esc(desc)}</small></div><div class="xr-dc-score ${sc}"><b>${score == null ? '—' : f(score, 1)}</b><small>PRESSURE SCORE</small></div><div class="xr-dc-read"><span class="xr-dc-pill ${pc}">${esc(pill)}</span><small>${sub}</small></div></div>`;
    }).join('')}</div></div>`;
    if (opt.only === 'distribution') return distHtml;
    // Brian's "Market Leadership — New Highs vs New Lows" card (1H totals; net = intraday net highs/lows).
    const nhv = x.hourlyNhNl?.nh, nlv = x.hourlyNhNl?.nl, net = x.nhnl?.intradayNetHighsLows;
    const leadHtml = `<div class="xr-lc"><p class="xr-dc-note">Shows whether more stocks are breaking to new highs or falling to new lows.</p><div class="xr-lc-pair"><div><b class="up">${nhv == null ? '—' : f(nhv, 0)}</b><small>New Highs</small></div><div><b class="down">${nlv == null ? '—' : f(nlv, 0)}</b><small>New Lows</small></div></div>${splitBar('New highs vs new lows', nhv, nlv, 'highs', 'lows')}${kv('Net New Highs / Lows', n(net) == null ? 'UNAVAILABLE' : signed(net, 0), n(net) == null ? '' : n(net) < 0 ? 'down' : 'up')}</div>`;
    if (opt.only === 'leaders') return leadHtml;
    if (opt.only === 'trend') return `<div class="race-section-label"><span>MARKET HEALTH TREND — 6 MONTHS</span><small>ENGINE 25 COMPOSITE · LIVE BACKEND</small></div>${panel('Market health trend — 6 months', body(trendChart(x.trend || [])))}`;

    return `
    <div class="race-section-label"><span>MARKET METERS</span><small>ES FUTURES · SPY · LIVE BACKEND</small></div>
    <div class="xr-strips">${meterStrip('ES FUTURES METER', x.meter?.lights && { '10m': x.meter.lights['10m'], '30m': x.meter.lights['30m'], '1h': x.meter.lights['1h'], '4h': x.meter.lights['4h'], eod: x.meter.lights['1d'] }, master, [['10m', '10m'], ['30m', '30m'], ['1h', '1h'], ['4h', '4h'], ['eod', 'EOD']])}${meterStrip('SPY MARKET METER', x.spy?.lights, x.spy?.master, [['10m', '10m'], ['30m', '30m'], ['1h', '1h'], ['4h', '4h'], ['eod', 'EOD']])}</div>

    ${skip.has('participation') ? '' : panel(`Market participation — ${hb.scanned == null ? 'UNAVAILABLE' : f(hb.scanned)} stocks`, body(`
${partHtml}`), btn('Open all 11 sectors', 'sectors', false, 'arrow'))}

    <div class="grid cols-2">
      ${skip.has('distribution') ? '' : panel('Selling / distribution pressure', body(`
        ${note('4H owns the structural pressure score. 1H shows direction, 30m confirms transitions and 10m flags acceleration.')}
        ${kv('Breadth pressure — 4H', comp.breadthPressure == null ? '—' : `${f(comp.breadthPressure)} / 100`)}${kv('Volume pressure — 4H', comp.volumePressure == null ? '—' : `${f(comp.volumePressure)} / 100`)}${kv('NH/NL pressure — 4H', comp.highLowPressure == null ? '—' : `${f(comp.highLowPressure)} / 100`)}${kv('Sector pressure — 4H', comp.sectorPressure == null ? '—' : `${f(comp.sectorPressure)} / 100`)}
        <div class="table-wrap"><table><thead><tr><th>Frame</th><th>Role</th><th>Pressure</th><th>Read</th><th>Prior → current</th></tr></thead><tbody>${(dd.frames || []).map(fr => { const [tf, role, desc] = frameName[fr.key]; const p = prior(fr.key); const lv = String(fr.display?.state || '').toUpperCase() === 'LAST_VALID_EQUITY_READ' ? fr.display : null; void p; return `<tr><td>${tf}</td><td title="${esc(desc)}">${role}</td><td class="number">${lv ? f(lv.pressure, 1) : fr.available && fr.pressure != null ? f(fr.pressure, 1) : '—'}</td><td class="${tone(distRead(fr))}">${esc(distRead(fr))}</td><td>${lv ? `Last valid read · ${esc(L(lv.label))} · ${esc(when(lv.sourceTimestamp))}` : esc(compare(fr.key, fr.pressure, fr.available !== false))}</td></tr>`; }).join('')}</tbody></table></div>
        ${kv('Distribution pressure', x.distribution?.raw == null ? '—' : `${f(x.distribution.raw)} / 100 · ${L(x.distribution.label)}`, tone(x.distribution?.label))}
      `))}
      ${skip.has('index') ? '' : panel('Index vs broader market', body(`
        ${note('Is ES stronger or weaker than the stocks underneath it?')}
        ${kv('ES strength', f(master, 1))}${kv('Broader market strength', f(broader))}${kv('ES price', f(h.esClose, 2))}${kv('Participation', L(x.breadthLabel), tone(x.breadthLabel))}
        ${kv('Index / market difference', diff == null ? '—' : `${signed(diff)} pts`, diff == null ? '' : diff > 0 ? 'yellow' : 'up')}
        <div class="notice">${diff == null ? 'Index / market comparison unavailable.' : diff > 0 ? 'ES is holding up better than the broader market. The ES strength score is above the broader-market participation score.' : 'The broader market is stronger than ES.'}</div>
      `), btn('Open market meter', 'meters', false, 'arrow'))}
    </div>

    ${skip.has('brief') ? '' : panel('Redline market briefing', body(`${tabs('brief', ui.brief, [['current', 'Current market'], ['intraday', 'Intraday']])}${briefParas.length ? briefParas.map(p => `<p class="xr-para">${esc(p)}</p>`).join('') : '<p class="xr-muted">Briefing unavailable.</p>'}`), '', 'Full plain-English read of current market conditions from canonical Redline evidence')}

    <div class="grid cols-2">
      ${skip.has('stress') ? '' : panel('Financial stress', body(`${note('Credit, banks, bonds and liquidity')}${kv('Credit fragility', f(x.credit?.scores?.creditFragility))}${kv('Macro credit', f(x.credit?.scores?.creditStress))}${kv('Bond market', f(x.credit?.scores?.bondMarket))}${kv('Liquidity', f(x.credit?.scores?.liquidity))}<div class="notice">${esc(L(x.credit?.label))}</div>`))}
    </div>

    ${skip.has('macro') ? '' : panel('Macro pressure — rates, dollar, oil', body(`${note('Red = increasing pressure on equities. Green = easing pressure.')}<div class="table-wrap"><table><thead><tr><th>Instrument</th><th>Current</th><th>2H</th><th>Session</th><th>1D</th><th>2D</th><th>5D</th></tr></thead><tbody>${macroRow('U.S. 10Y yield', mt.tenYearYield, 'bp')}${macroRow('U.S. 30Y yield', mt.thirtyYearYield, 'bp')}${macroRow('U.S. Dollar (UUP)', mt.dollarUup, 'pct')}${macroRow('WTI oil', mt.wti, 'pct')}${macroRow('Brent oil', mt.brent, 'pct')}</tbody></table></div>${kv('Macro pressure', `${f(x.macro?.score)} · ${L(x.macro?.label)}`, tone(x.macro?.label))}${x.macroFresh ? '' : '<div class="notice">Intraday macro data is not fresh.</div>'}`))}

    <div class="grid cols-3">
      ${panel('Active event risk', body(`${note('Only material events that can meaningfully affect market risk belong here.')}${(() => {
        // Same as Frye: the first active material Engine 25 event.
        const ev = x.newsEvents[0];
        if (!ev) return `<p class="xr-muted">${x.newsOk ? 'No active material Engine 25 event found.' : 'News feed unavailable.'}</p>`;
        return `<div class="xr-event-type">${E(ev.eventType || ev.headlineSummary)}</div><p class="xr-para">${esc(ev.headlineSummary || 'Material event active.')}</p><div class="xr-event-tags"><span class="pill red">${E(ev.severity)}</span><span class="pill gold">${ev.material ? 'MATERIAL' : 'CONTEXT'}</span>${ev.primaryEntity ? `<span class="pill neutral">${E(ev.primaryEntity)}</span>` : ''}</div>`;
      })()}`))}
      ${panel('Price support / selling pressure', body(`${note('Connects market health to the ES price area currently being tested.')}<p class="xr-para">${esc(x.zonePriority || x.zonePlain || 'Price / zone context unavailable.')}</p>${kv('Zone state', L(x.zoneState), tone(x.zoneState))}${kv('Nearest zone', x.nearestZone || '—')}${kv('Buying support', L(x.zoneAccumulation), 'yellow')}${kv('Distribution in zone', L(x.zoneDistribution), 'down')}`), btn('Open price context on chart', 'workspace', false, 'arrow'))}
    </div>

    <div class="grid cols-main">
      ${panel('Market health trend — 6 months', body(trendChart(x.trend || [])))}
      ${panel('What changed since yesterday?', body(`${['Breadth', 'Distribution', 'Credit Fragility', 'Macro Aware'].map(k => (x.changes || []).find(r => r.label === k)).filter(Boolean).map(changeSentence).filter(Boolean).map(s => `<div class="kv"><span>${esc(s)}</span></div>`).join('') || '<p class="xr-muted">Comparison unavailable.</p>'}${note(x.changeInterpretation || 'No comparison interpretation available.')}`))}
    </div>

    ${panel('Data confidence & Engine 25 detail', body(`${kv('Scanner status', x.dataStatus, tone(x.dataStatus))}${kv('Volume coverage', pct(hb.coverage, 1))}${kv('Source time', x.freshness?.intraday?.sourceTimestamp || '—')}${note(x.deskNote)}`))}`;
  }

  /* Engine 29 presentation dictionary, MIRRORED from Frye Engine29FullDashboard.jsx
     (plainGroupState, plainBiggerPictureCharacter, plainOverallMarketHealth, plainDistribution,
     stateColor). Raw backend states are unchanged; only the display text and tone are mapped. */
  const GROUP_LABEL = (group, state) => {
    const s = String(state || '').toUpperCase();
    if (!s) return null;
    if (s === 'HEALTHY' || s === 'RECOVERING') return s;
    if (s === 'SEVERE') return 'SEVERE STRESS';
    if (s === 'FORMING') return { ratesDuration: 'PRESSURE BUILDING', energyInflation: 'STRESS BUILDING', volatility: 'VOLATILITY RISING' }[group] || 'WEAKENING';
    if (s === 'CONFIRMED') return ['breadth', 'leadership', 'headlineIndex'].includes(group) ? 'BREAKING' : group === 'volatility' ? 'VOLATILITY CONFIRMED' : 'STRESS CONFIRMED';
    return L(s);
  };
  const BIGGER_PICTURE = { SUPPORTIVE: 'HEALTHY', NARROWING: 'WAIT — MIXED MARKET', DISTRIBUTION_PRESSURE: 'DOWNWARD PRESSURE', BROAD_DETERIORATION: 'STRONG DOWNWARD PRESSURE', STRUCTURE_ONLY: 'WAIT — MIXED MARKET', MIXED: 'WAIT — MIXED MARKET' };
  const OVERALL_HEALTH = { NORMAL: 'HEALTHY', EARLY_WARNING: 'SOME WEAKNESS SHOWING', BROAD_DETERIORATION: 'BROAD WEAKNESS', RISK_OFF_CONFIRMED: 'DOWNWARD PRESSURE', SYSTEMIC_STRESS: 'STRONG DOWNWARD PRESSURE' };
  const PRICE_BREADTH = { HEALTHY: 'BROAD PARTICIPATION', RECOVERING: 'IMPROVING PARTICIPATION', FORMING: 'MIXED PARTICIPATION', CONFIRMED: 'WEAK PARTICIPATION', SEVERE: 'WEAK PARTICIPATION' };
  // EXTREME is checked before HIGH (Frye's full page checks HIGH first, so EXTREME_HIGH would read HIGH there).
  const DISTRIBUTION = v => { const s = String(v || '').toUpperCase(); return !s ? 'UNAVAILABLE' : s.includes('EXTREME') ? 'VERY HIGH' : s.includes('HIGH') ? 'HIGH' : /WATCH|ELEVATED/.test(s) ? 'BUILDING' : s.includes('LOW') ? 'LOW' : L(s); };
  const TREND = v => { const s = String(v || '').toUpperCase(); return s.startsWith('WAIT_') ? `WAIT — ${s.slice(5).replace(/_/g, ' ')}` : L(s); };
  const tone29 = v => { const s = String(v || '').toUpperCase().replace(/_/g, ' '); return /FAILED|SYSTEMIC|RISK OFF|BREAKING|CONFIRMED BREAK|SELLOFF|NEGATIVE|OPPOSES/.test(s) ? 'down' : /BROAD DETERIORATION|STRESS CONFIRMED|STRESS BUILDING|WEAKENING|FADING|COUNTERTREND|TRAP WATCH|SEVERE|STRONG DOWNWARD|VERY HIGH/.test(s) ? 'orange' : /CAUTION|FORMING|WARNING|STABILIZING|MIXED|WAIT|MISSING|PARTIAL|NARROW|BUILDING|RISING/.test(s) ? 'yellow' : /HEALTHY|RECOVER|IMPROV|BUYING|POSITIVE|ACCELERATING|HOLDING|SUPPORTS|CONFIRMED/.test(s) ? 'up' : /SWEEP|RECLAIM/.test(s) ? 'cyan' : ''; };

  // Engine 29 move / trap wording, MIRRORED from Frye Engine29FullDashboard.jsx (plainContext,
  // plainSqueezeCampaign, plainTrapNeed) and engine29MoveV2ViewModel.js (parent move state).
  const CONTEXT = { COUNTERTREND_TO_PARENT: 'COUNTERTREND TO 30M PARENT', ALIGNED_WITH_PARENT: 'ALIGNED WITH 30M PARENT', NO_ACTIVE_PARENT: 'NO ACTIVE 30M PARENT', COUNTERTREND_TO_30M: 'COUNTERTREND TO 30M', ALIGNED_WITH_30M: 'ALIGNED WITH 30M', FAST_NEUTRAL: '30M NEUTRAL', NO_LIVE_DIRECTION: 'NO LIVE DIRECTION' };
  const TRAP_NEED = { COMPLETED_30M_FAILED_ACCEPTANCE_NOT_CONFIRMED: 'Completed 30m failed acceptance', '30M_1H_MOMENTUM_REPAIR_NOT_CONFIRMED': '30m / 1H momentum repair', MACRO_LOCATION_NOT_HIGH_QUALITY: 'Higher-quality macro location', ENGINE25_PRIMARY_PARTICIPATION_UNAVAILABLE: 'Engine25 participation data', ENGINE25_PRIMARY_PARTICIPATION_OPPOSES_TRAP: 'Engine25 participation must stop opposing the trap', ENGINE25_PRIMARY_PARTICIPATION_NOT_CONFIRMED: 'Engine25 breadth + volume confirmation', ENGINE29_SECONDARY_CONFIRMATION_OPPOSES_TRAP: 'Engine29 secondary evidence must stop opposing the trap', ENGINE29_SECONDARY_CONFIRMATION_NOT_CONFIRMED: 'Engine29 leadership / credit / financial confirmation' };
  const squeezeText = c => { const s = String(c?.state || 'NO_ACTIVE_SQUEEZE').toUpperCase(); if (s === 'NO_ACTIVE_SQUEEZE') return 'NO ACTIVE SQUEEZE'; const d = String(c?.direction || '').toUpperCase(); return `${d === 'UP' || d === 'DOWN' ? d + ' — ' : ''}${L(s)}`; };
  const parentMove = p => !p ? 'NO ACTIVE MOVE' : p.active === true && p.direction === 'UP' ? 'UPSIDE MOVE ACTIVE' : p.active === true && p.direction === 'DOWN' ? 'DOWNSIDE MOVE ACTIVE' : 'NO ACTIVE MOVE';
  const pctMove = v => n(v) == null ? '—' : `${n(v) > 0 ? '+' : n(v) < 0 ? '-' : ''}${Math.abs(n(v)).toFixed(2)}%`;

  // Engine 29 colours follow market direction (client 2026-11-18): up / buying / healthy = green,
  // down / selling / breaking = red, mixed / caution / watch = yellow, nothing active = grey.
  const dir29 = v => {
    const s = String(v ?? '').toUpperCase().replace(/_/g, ' ').trim();
    if (/^[-+]?[\d,.]+( PTS)?$/.test(s)) return 'num'; // plain prices / sizes have no direction
    if (/^[A-Z0-9]+(\.[A-Z0-9]+)+$/.test(s)) return 'grey'; // source field names
    if (!s || s === '—' || /^(NONE|NO|FLAT|UNAVAILABLE|NOT APPLICABLE|NEUTRAL)$|^NO ACTIVE|^NO LIQUIDITY|^NO LIVE|DIAGNOSTIC|LEGACY|SOURCE/.test(s)) return 'grey';
    if (/NOT CONFIRMED|UNCONFIRMED|PENDING/.test(s)) return 'yellow';
    if (/SELL|BEAR|DOWN|NEGATIVE|BREAK|WEAK|DETERIOR|STRESS|RISK OFF|FAIL|OPPOSE|VERY HIGH|DANGER|SEVERE|DEFENSIVE|SELLOFF|EXTREME/.test(s)) return 'down';
    if (/BUY|BULL|\bUP\b|UPSIDE|POSITIVE|HEALTHY|RECOVER|IMPROV|STRONG|SUPPORT|ACCELERAT|HOLDING|CONFIRMED|RISK ON|YES/.test(s)) return 'up';
    return 'yellow';
  };
  function engine29(x, opt = {}) {
    const e = x?.e29; if (!e) return '';
    const d = e.display || {}, w = d.oneWeek || {}, ep = w.esPriceAction || {}, sp = w.structuralParticipation || {}, lm = d.liveMonitor || {}, lmFull = e.liveMonitor || {}, mc = d.marketCharacter || {}, mv = mc.move || {}, liq = mc.liquidity || {}, trap = mc.trap || {}, uth = d.underTheHood || {};
    const moves = Object.entries(lmFull.symbolMoves || {}).filter(([, v]) => v?.available);
    // Frye reads the top-level marketCharacter / trapDetection first, then the display copy.
    const mcTop = e.marketCharacter || mc, mvTop = mcTop.move || mv, liqTop = mcTop.liquidity || liq, trapTop = mcTop.trap || trap;
    const live = mvTop.liveCondition || lm, metrics = live.metrics || lmFull.metrics || {}, squeeze = mcTop.squeezeCampaign || {};
    const td = e.trapDetection || {}, auction = td.auctionEvent || {}, prim = td.participation?.primary || {}, secd = td.participation?.secondary || {};
    const primaryRead = prim.primaryParticipationSupportsTrap ? 'SUPPORTS' : prim.primaryParticipationOpposesTrap ? 'OPPOSES' : prim.available ? 'NEUTRAL' : 'UNAVAILABLE';
    const secondaryRead = secd.secondarySupportsTrap ? 'SUPPORTS' : secd.secondaryOpposesTrap ? 'OPPOSES' : 'NEUTRAL';
    const liqState = String(liqTop.state || 'NO_LIQUIDITY_EVENT');
    const liqNext = liqState === 'NO_LIQUIDITY_EVENT' ? 'Waiting for meaningful liquidity interaction' : liqState.startsWith('TEST_') ? 'Watch for a meaningful sweep or rejection' : liqState.startsWith('SWEEP_') ? 'Watch for reclaim / failed acceptance' : 'Watch whether the auction holds or fails';
    const needs = (trapTop.confirmationBlockedBy || []).map(c => TRAP_NEED[String(c).toUpperCase()] || L(c));
    const metricItems = [['Headline 10m', metrics.headline?.move10], ['Headline 20m', metrics.headline?.move20], ['Breadth 10m', metrics.breadth?.move10], ['Breadth 20m', metrics.breadth?.move20], ['Leadership 10m', metrics.leadership?.move10], ['Credit 10m', metrics.credit?.move10], ['Financials 10m', metrics.financials?.move10], ['VIX 10m', metrics.vix?.move10]];
    const groupRows = [['headlineIndex', 'Indexes', 'largeIndexes'], ['breadth', 'Breadth', 'breadth'], ['leadership', 'Leadership', 'techLeadership'], ['credit', 'Credit', 'credit'], ['ratesDuration', 'Rates', 'ratesBonds'], ['energyInflation', 'Energy', 'oil'], ['volatility', 'Volatility', 'volatility'], ['financialConditions', 'Financials', 'financialConditions']];
    // Client layout (Brian Engine 29 card) everywhere: dashboard tab, Market X-Ray and the command screen.
    // The older stat-card layout below is kept only behind opt.legacy.
    if (!opt.legacy) {
      const bp = BIGGER_PICTURE[String(w.character?.state || w.state || '').toUpperCase()] || L(w.character?.state || w.state);
      const oh = OVERALL_HEALTH[String(e.overallState || d.overall || '').toUpperCase()] || L(e.overallState || d.overall);
      const pb = PRICE_BREADTH[String(w.priceBreadth?.state || '').toUpperCase()] || L(w.priceBreadth?.state);
      const sell = DISTRIBUTION(sp.distributionLabel), part = String(sp.breadth?.label || '').toUpperCase().replace(/^BREADTH_PARTICIPATION_/, '').replace(/_/g, ' ');
      // A card whose state is neutral ("NO ACTIVE MOVE") takes its colour from the backend's own summary
      // lean (e.g. "internals are leaning negative", "possible down squeeze"); display only.
      const lean = t => { const s = String(t || '').toUpperCase(); const dn = /LEANING NEGATIVE|LEAN(S|ING)? BEARISH|DOWN SQUEEZE|DOWNSIDE|SELLING PRESSURE/.test(s), up = /LEANING POSITIVE|LEAN(S|ING)? BULLISH|UP SQUEEZE|UPSIDE|BUYING PRESSURE/.test(s); return dn && !up ? 'down' : up && !dn ? 'up' : dn && up ? 'yellow' : 'grey'; };
      const top = (title, state, text, extra = '', cls = '') => `<section class="x29-card ${dir29(state) === 'grey' ? lean(text) : dir29(state)}${cls}"><small>${title}</small><b>${esc(state || 'UNAVAILABLE')}</b>${text ? `<p>${esc(text)}</p>` : ''}${extra}</section>`;
      const r = (k, v) => `<div class="x29-kv"><span>${k}</span><b class="${dir29(v)}">${esc(v || '—')}</b></div>`;
      return `<div class="x29">
        <header class="x29-head"><div><b>ENGINE 29 — MARKET CHARACTER</b><small>What kind of move is happening right now?</small></div><div class="x29-pills"><span>Data ${esc(when(e.timestamp))}</span>${e.dataDegraded ? '<span class="warn">DATA DEGRADED</span>' : ''}<span>ES ${esc(e.esResolvedSymbol || '—')}</span></div></header>
        <!-- client 2026-11-24: ES Parent MOVE first and prominent (Engine 29's primary directional authority) -->
        <div class="x29-top">
          ${top('ES PARENT MOVE', L(d.thirtyMinute?.status || parentMove(mvTop.parent)), d.thirtyMinute?.summary, '<p class="x29-auth">PRIMARY DIRECTIONAL AUTHORITY · ENGINE 29</p>', ' x29-primary')}
          ${top('1W BIGGER PICTURE', bp, '', `${r('ES Daily Trend', TREND(ep.daily?.state))}${r('ES Weekly Trend', TREND(ep.weekly?.state))}${r('Overall Market Health', oh)}${r('How Much of the Market is Participating', pb)}${r('Selling Pressure', sell)}${r('Stocks Participating', part || null)}<p class="x29-fine">Weekly ES read uses recent current-contract candles only; it is not long-term continuous-contract authority.</p>`)}
          ${top('1H CURRENT PRESSURE', L(d.oneHour?.state), d.oneHour?.summary)}
          ${top('30M FAST SHIFT', L(d.thirtyMinute?.state), d.thirtyMinute?.summary)}
        </div>
        <section class="x29-live ${dir29(live.state)}"><small>10M LIVE CONDITION — 20M DIAGNOSTIC</small>
          <div class="x29-live-grid"><div><b class="x29-state ${dir29(live.state || lm.state)}">${E(live.state || lm.state)}</b>${r('Squeeze v2', squeezeText(squeeze), '')}${r('Participation', L(live.participation || lm.participation), '')}${r('10m/20m vs Parent', CONTEXT[String(live.contextVsParent || lm.contextVsParent || '').toUpperCase()] || L(live.contextVsParent || lm.contextVsParent), '')}${r('30m Parent MOVE', parentMove(mvTop.parent), tone(parentMove(mvTop.parent)) || 'yellow')}${r('Authority', 'DIAGNOSTIC ONLY', 'cyan')}</div>
          <div class="x29-metrics">${metricItems.map(([k, v]) => `<div><small>${esc(k)}</small><b class="${n(v) == null ? '' : n(v) < 0 ? 'down' : n(v) > 0 ? 'up' : ''}">${pctMove(v)}</b></div>`).join('')}</div>
          <div class="x29-why"><small>WHY THIS STATE?</small>${(lm.why || []).length ? `<ul>${lm.why.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>No explanation published.</p>'}</div></div>
        </section>
        <div class="x29-three">
          <section class="x29-card ${dir29(liqState)}"><small>LIQUIDITY</small><b class="${dir29(liqState)}">${E(liqState)}</b>${r('Level', n(liqTop.level?.boundary) == null ? '—' : f(liqTop.level.boundary, 2), '')}${r('Type', L(liqTop.level?.type), '')}${r('Significance', L(liqTop.level?.significance), '')}${r('Auction', L(liqTop.auctionResult), 'yellow')}${r('Sweep amount', n(liqTop.sweep?.excursionPoints) == null ? '—' : `${f(liqTop.sweep.excursionPoints, 2)} pts`, '')}${r('Reclaim', liqTop.reclaimObserved ? 'YES' : 'NO', liqTop.reclaimObserved ? 'up' : '')}<p class="x29-fine"><b>Next:</b> ${esc(liqNext)}</p></section>
          <section class="x29-card ${dir29(parentMove(mvTop.parent))}"><small>MOVE AUTHORITY — DETAILS</small><b class="${dir29(parentMove(mvTop.parent))}">${esc(parentMove(mvTop.parent))}</b>${r('Parent direction', L(mvTop.parent?.direction), '')}${r('Parent source', mvTop.parent ? 'marketCharacter.move.parent' : 'legacy fallback', 'cyan')}${r('Move character', L(mvTop.character?.type || 'NONE'), '')}${r('Squeeze v2 campaign', squeezeText(squeeze), 'yellow')}${r('Legacy squeeze character', mvTop.character?.squeeze?.active ? `${L(mvTop.character.squeeze.direction)} POSSIBLE SQUEEZE` : 'NO ACTIVE SQUEEZE', 'yellow')}${r('Broad confirmation', L(mvTop.character?.broadConfirmation?.state), '')}${r('Broad target direction', L(mvTop.character?.broadConfirmation?.targetDirection), '')}${r('Live condition', L(live.state))}${r('30m fast pressure', L(d.thirtyMinute?.state))}${r('Underlying pressure', L(e.moveCharacter?.underlyingPressure?.state || uth.pressure?.state))}</section>
          <section class="x29-card ${dir29(trapTop.state)}"><small>TRAP DETECTION</small><b class="${dir29(trapTop.state)}">${E(trapTop.state || 'NO_ACTIVE_TRAP')} <span class="x29-side">${E(trapTop.side || 'NONE')}</span></b>${r('Swept level', n(auction.liquidityLevel?.boundary) == null ? '—' : f(auction.liquidityLevel.boundary, 2), '')}${r('Failed acceptance', auction.failedAcceptance ? 'YES' : 'NO', '')}${r('Reclaim / rejection', auction.reclaimObserved ? 'SEEN' : 'NOT CONFIRMED', auction.reclaimObserved ? 'up' : 'yellow')}${r('30m failed hold', auction.acceptance30m?.failedHold ? 'YES' : 'NO', '')}${r('Momentum repair', L(td.momentumRepair?.state), '')}${r('Engine25 participation', primaryRead)}${r('Engine29 secondary', secondaryRead, '')}<p class="x29-fine"><b>Still needs:</b> ${esc(needs.length ? needs.join(' · ') : trapTop.state === 'TRAP_CONFIRMED' ? 'Nothing — confirmed' : 'No active trap requirements')}</p></section>
        </div>
        <section class="x29-card na x29-map"><small>MARKET INTERNALS MAP</small><div class="table-wrap"><table><thead><tr><th>Internal</th><th>State</th><th>1W</th><th>1H</th><th>30m</th><th>Now</th></tr></thead><tbody>${groupRows.map(([g, label, now]) => { const gr = e.groups?.[g] || {}; const cell = v => `<td class="${dir29(v)}">${esc(v || '—')}</td>`; const w1 = GROUP_LABEL(g, gr.structural?.state); return `<tr><td>${label}</td>${cell(w1 || uth[now])}${cell(w1)}${cell(GROUP_LABEL(g, gr.tactical?.state))}${cell(GROUP_LABEL(g, gr.fastTactical?.state))}${cell(uth[now])}</tr>`; }).join('')}</tbody></table></div></section>
        <section class="x29-card na x29-moves"><small>LIVE MOVES — 10M / 20M</small>${moves.length ? `<div class="x29-move-grid">${moves.map(([sym, v]) => `<div class="x29-move ${n(v.move10) == null ? '' : n(v.move10) < 0 ? 'down' : 'up'}"><b>${esc(sym)}</b><span class="${n(v.move10) < 0 ? 'down' : 'up'}">${signed(v.move10, 2, '%')}<small>10m</small></span><span class="${n(v.move20) < 0 ? 'down' : 'up'}">${signed(v.move20, 2, '%')}<small>20m</small></span><em>${f(v.latestClose, 2)}</em></div>`).join('')}</div>` : '<p class="x29-fine">Live moves unavailable.</p>'}</section>
      </div>`;
    }
    return `
    <div class="race-section-label"><span>ENGINE 29 · MARKET CHARACTER</span><small>WHAT KIND OF MOVE IS HAPPENING RIGHT NOW? · ${esc(when(e.timestamp))}${e.dataDegraded ? ' · DATA DEGRADED' : ''} · ES ${esc(e.esResolvedSymbol || '')}</small></div>
    <div class="stats">${(() => { const bp = BIGGER_PICTURE[String(w.character?.state || w.state || '').toUpperCase()] || L(w.character?.state || w.state); const oh = OVERALL_HEALTH[String(e.overallState || d.overall || '').toUpperCase()] || L(e.overallState || d.overall); return stat('1W bigger picture', esc(bp), esc(w.summary || ''), 'structural', 'scan', tone29(bp)) + stat('ES daily trend', esc(TREND(ep.daily?.state)), E(ep.daily?.color), 'current contract', 'chart', tone29(ep.daily?.state)) + stat('ES weekly trend', esc(TREND(ep.weekly?.state)), E(ep.weekly?.color), 'recent candles only', 'chart', tone29(ep.weekly?.state)) + stat('Overall market health', esc(oh), esc(d.overallSummary || ''), 'Engine 29', 'shield', tone29(oh)); })()}</div>
    <div class="stats">${(() => { const pb = PRICE_BREADTH[String(w.priceBreadth?.state || '').toUpperCase()] || L(w.priceBreadth?.state); const sell = DISTRIBUTION(sp.distributionLabel); const part = String(sp.breadth?.label || '').toUpperCase().replace(/^BREADTH_PARTICIPATION_/, ''); return stat('How much of the market is participating', esc(pb), E(w.character?.participationDiagnostic?.state), 'participation diagnostic', 'sectors', tone29(pb)) + stat('Selling pressure', esc(sell), sp.distributionPressure == null ? '—' : `${f(sp.distributionPressure, 1)} / 100`, 'structural participation', 'target', tone29(sell)) + stat('Stocks participating', E(part || null), sp.breadth?.score == null ? '—' : `score ${sp.breadth.score}`, 'Engine 25 read-only', 'spark', tone29(part)) + stat('1H current pressure', E(d.oneHour?.state), esc(d.oneHour?.summary || ''), 'tactical', 'spark', tone29(d.oneHour?.state)); })()}</div>
    <div class="notice">Weekly ES read uses recent current-contract candles only; it is not long-term continuous-contract authority.</div>
    <div class="grid cols-2">
      ${panel('30m fast shift · ES parent move', body(`${kv('30m fast shift', L(d.thirtyMinute?.state), tone(d.thirtyMinute?.state))}${kv('ES parent move', L(d.thirtyMinute?.status))}${note(d.thirtyMinute?.summary)}`))}
      ${panel('10m live condition — 20m diagnostic', body(`<div class="xr-live-state ${tone29(live.state)}">${E(live.state || lm.state)}</div>${kv('Squeeze v2', squeezeText(squeeze))}${kv('Participation', L(live.participation || lm.participation))}${kv('10m/20m vs parent', CONTEXT[String(live.contextVsParent || lm.contextVsParent || '').toUpperCase()] || L(live.contextVsParent || lm.contextVsParent))}${kv('30m parent move', parentMove(mvTop.parent), tone(parentMove(mvTop.parent)))}${kv('Authority', 'DIAGNOSTIC ONLY')}<div class="xr-metrics">${metricItems.map(([k, v]) => `<div><small>${esc(k)}</small><b class="${n(v) == null ? '' : n(v) < 0 ? 'down' : n(v) > 0 ? 'up' : ''}">${pctMove(v)}</b></div>`).join('')}</div>`))}
    </div>
    <div class="grid cols-2">
      ${panel('Live moves — 10m / 20m', body(moves.length ? `<div class="table-wrap"><table><thead><tr><th>Symbol</th><th>10m</th><th>20m</th><th>Last</th></tr></thead><tbody>${moves.map(([s, v]) => `<tr><td>${esc(s)}</td><td class="number ${n(v.move10) < 0 ? 'down' : 'up'}">${signed(v.move10, 2, '%')}</td><td class="number ${n(v.move20) < 0 ? 'down' : 'up'}">${signed(v.move20, 2, '%')}</td><td class="number">${f(v.latestClose, 2)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="xr-muted">Live moves unavailable.</p>'))}
      ${panel('Why this state?', body((lm.why || []).length ? `<ul class="xr-why">${lm.why.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '<p class="xr-muted">No explanation published.</p>'))}
    </div>
    <div class="grid cols-3">
      ${panel('Liquidity', body(`<div class="xr-live-state ${tone29(liqState)}">${E(liqState)}</div>${kv('Level', n(liqTop.level?.boundary) == null ? '—' : f(liqTop.level.boundary, 2))}${kv('Type', L(liqTop.level?.type))}${kv('Significance', L(liqTop.level?.significance))}${kv('Auction', L(liqTop.auctionResult))}${kv('Sweep amount', n(liqTop.sweep?.excursionPoints) == null ? '—' : `${f(liqTop.sweep.excursionPoints, 2)} pts`)}${kv('Reclaim', liqTop.reclaimObserved ? 'YES' : 'NO', liqTop.reclaimObserved ? 'up' : '')}${note(`Next: ${liqNext}`)}`))}
      ${panel('Move authority', body(`<div class="xr-live-state ${tone(parentMove(mvTop.parent))}">${esc(parentMove(mvTop.parent))}</div>${kv('Parent direction', L(mvTop.parent?.direction))}${kv('Parent source', mvTop.parent ? 'marketCharacter.move.parent' : 'legacy fallback')}${kv('Move character', L(mvTop.character?.type || 'NONE'))}${kv('Squeeze v2 campaign', squeezeText(squeeze))}${kv('Legacy squeeze character', mvTop.character?.squeeze?.active ? `${L(mvTop.character.squeeze.direction)} POSSIBLE SQUEEZE` : 'NO ACTIVE SQUEEZE')}${kv('Broad confirmation', L(mvTop.character?.broadConfirmation?.state))}${kv('Broad target direction', L(mvTop.character?.broadConfirmation?.targetDirection))}${kv('Live condition', L(live.state))}${kv('30m fast pressure', L(d.thirtyMinute?.state))}${kv('Underlying pressure', L(e.moveCharacter?.underlyingPressure?.state || uth.pressure?.state), tone(uth.pressure?.state))}`))}
      ${panel('Trap detection', body(`<div class="xr-live-state ${tone29(trapTop.state)}">${E(trapTop.state || 'NO_ACTIVE_TRAP')} <span class="pill ${trapTop.side === 'BEAR' ? 'green' : trapTop.side === 'BULL' ? 'red' : 'neutral'}">${E(trapTop.side || 'NONE')}</span></div>${kv('Swept level', n(auction.liquidityLevel?.boundary) == null ? '—' : f(auction.liquidityLevel.boundary, 2))}${kv('Failed acceptance', auction.failedAcceptance ? 'YES' : 'NO', auction.failedAcceptance ? 'up' : '')}${kv('Reclaim / rejection', auction.reclaimObserved ? 'SEEN' : 'NOT CONFIRMED')}${kv('30m failed hold', auction.acceptance30m?.failedHold ? 'YES' : 'NO')}${kv('Momentum repair', L(td.momentumRepair?.state))}${kv('Engine25 participation', primaryRead, tone29(primaryRead))}${kv('Engine29 secondary', secondaryRead, tone29(secondaryRead))}${note(`Still needs: ${needs.length ? needs.join(' · ') : trapTop.state === 'TRAP_CONFIRMED' ? 'Nothing — confirmed' : 'No active trap requirements'}`)}`))}
    </div>
    ${panel('Market internals map', body(`<div class="table-wrap"><table><thead><tr><th>Internal</th><th>State</th><th>1W</th><th>1H</th><th>30m</th><th>Now</th></tr></thead><tbody>${groupRows.map(([g, label, now]) => { const gr = e.groups?.[g] || {}; const cell = v => `<td class="${tone29(v)}">${esc(v || '—')}</td>`; const w1 = GROUP_LABEL(g, gr.structural?.state); return `<tr><td>${label}</td>${cell(w1 || uth[now])}${cell(w1)}${cell(GROUP_LABEL(g, gr.tactical?.state))}${cell(GROUP_LABEL(g, gr.fastTactical?.state))}${cell(uth[now])}</tr>`; }).join('')}</tbody></table></div>`), btn('Open strategies / Engine 26 planner', 'strategies', false, 'arrow'))}`;
  }

  window.redlineXraySections = x => engine25(x) + engine29(x);
  window.redlineXraySections.e25 = engine25;
  window.redlineXraySections.e29 = engine29;
  // Headline Engine 29 read for the dashboard signal board (same label maps as the full section).
  window.redlineXraySections.signal29 = x => {
    const e = x?.e29; if (!e) return null;
    const d = e.display || {}, lm = d.liveMonitor || {};
    const health = OVERALL_HEALTH[String(e.overallState || d.overall || '').toUpperCase()] || L(e.overallState || d.overall);
    return { value: health, sub: `10m ${L(lm.state)} · ${L(lm.direction)}`, tone: tone29(health), at: e.timestamp };
  };

  document.addEventListener('click', ev => {
    const b = ev.target.closest?.('[data-xr-tab]'); if (!b) return;
    const [group, key] = b.dataset.xrTab.split(':');
    ui[group] = key;
    if (typeof render === 'function') render();
  });
})();

/* #/xray: the live Market X-Ray page (Engine 25 + Engine 29), replacing the old illustrative demo.
   Same sections as the dashboard's Engine tabs, with the trade-permission strip on top. */
(() => {
  const page = () => {
    const x = window.redlineXray?.model;
    const top = head('MARKET X-RAY', 'See what is happening underneath the market: participation, pressure, stress and risk in one view. Engine 25 market evidence and Engine 29 market character, live.', btn('Open chart cockpit', 'workspace', true, 'chart'), 'REDLINE / ENGINE 25 · ENGINE 29');
    if (!x) {
      if (!window.redlineXray?.loading) window.redlineXray?.load?.();
      return top + '<div class="ce-empty">Loading the live Engine 25 Market X-Ray… Nothing is shown rather than demo data.</div>';
    }
    const live = `<div class="sl-status"><span class="pill green">LIVE BACKEND</span><span>Data <b>${esc(x.dataStatus || '—')}</b></span><span>Engine 25 <b>${esc(String(x.headline?.label || '—').toUpperCase())}</b></span><span>Generated <b>${esc(x.generatedAt ? String(x.generatedAt).replace('T', ' ').slice(0, 16) + ' UTC' : '—')}</b></span></div>`;
    // ES Master as a gear (R / N / 1-4 / TURBO) plus digital readouts, instead of analog meters.
    const ck = window.redlineCockpit;
    const gear = ck ? `<div class="race-section-label"><span>ES MASTER · GEAR & DIGITAL READOUTS</span><small>R &lt;50 · N 50–62 · 1–4 · TURBO 90+ · LIVE BACKEND</small></div><div class="xr-gearbox">${ck.gate(x)}${ck.digitalStrip(x)}</div>` : '';
    return top + live + gear + (typeof raceLiveOverview === 'function' ? raceLiveOverview(x, { meters: !ck }) : '') + window.redlineXraySections(x);
  };
  window.fryePages = { ...(window.fryePages || {}), xray: page };
})();
