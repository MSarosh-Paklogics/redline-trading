'use strict';
/* Engine 22 seven-degree cards for the Strategies page, MIRRORED from Brian's Frye-Dashboard
   src/pages/rows/RowChart/overlays/Engine22MarketStructureCard.jsx (pulled 2026-12-01, frye commit 6b6c77fe).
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

  function nov29State(nov29, degree, parentText) {
    const w = nov29?.[degree]; if (!w) return null;
    const label = cap(degree);
    const at = p => wavePrice(p?.price) + ' (' + String(p?.dateAz || '').slice(5).replace('-', '/') + (p?.timeAz ? ' ' + p.timeAz : '') + ' AZ)';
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
        { label: 'Next', value: 'CONFIRM W2 LOW BEFORE ANY W3 PROJECTION' },
        { label: 'Authority', value: 'NO TRADING SIGNAL / NO ENGINE6 PERMISSION' }
      ],
      levels: w.levels || [], rules: ['Potential support only; completed ' + label + ' W2 low is unknown.']
    };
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
  function ownerState(cw, degree) {
    const { recount, nov29, roadmap, nov23 } = layers(cw);
    if (['minor', 'minute', 'subminute'].includes(degree) && recount?.[degree]) return cleared(degree);
    if (degree === 'micro' && nov29?.micro) return nov29State(nov29, 'micro', 'MINOR W3 UP (FROM MINOR W2 LOW 6982.75)');
    if (degree === 'submicro' && nov29?.submicro) return nov29State(nov29, 'submicro', 'MICRO W2 DOWN');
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
  function riskStrip(ws, degree) {
    const wavelength = ws?.currentWavelength, protection = ws?.higherDegreeBearishProtection, invalidations = ws?.sevenDegreeInvalidations;
    const nov29 = (degree === 'micro' || degree === 'submicro') && wavelength?.ownerNov29LowerDegree?.schema === 'engine22.ownerNov29LowerDegreeResearch.v1' ? wavelength.ownerNov29LowerDegree[degree] : null;
    if (nov29 && fin(nov29.structuralReference)) {
      return { status: 'W2 DOWN DEVELOPING', statusTone: 'muted', warnValue: 'NOT SET', warnDetail: 'No early-warning rule approved', refTitle: 'STRUCTURAL REFERENCE',
        refText: wavePrice(nov29.structuralReference), refBasis: nov29.structuralReferenceLabel || 'W1 origin', evidence: 'Below W1 origin breaks the W2 count • review only, not a trade stop' };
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

  return { degreeOrder, ownerState, v3For, legacyFib, touch, riskStrip, toneFor, showRules, wavePrice };
});
