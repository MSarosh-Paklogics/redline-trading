// Engine 22 card chain mirrored from Brian's Engine22MarketStructureCard.jsx. Run: npm test
// Synthetic fixtures only (no market data), shaped like the backend's currentWavelength objects.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../engine22-cards.js');

const v8 = d => ({ version: `engine22.ownerRecountNov23.v8.${d}`, noExecution: true });
const recount = { minor: v8('minor'), minute: v8('minute'), subminute: v8('subminute'), micro: { ...v8('micro'), candidateHigh: { price: 7313.25 } }, submicro: v8('submicro') };
const w1 = (lo, hi) => ({ low: { price: lo, dateAz: '2026-11-25', timeAz: '07:30' }, high: { price: hi, dateAz: '2026-11-27', timeAz: '01:50' }, length: hi - lo });

test('owner recount v8 clears Minor, Minute and Subminute and replaces Micro / Submicro (Brian v8 test)', () => {
  const cw = { ownerRecountV8: recount, degrees: {} };
  for (const d of ['minor', 'minute', 'subminute']) assert.equal(C.ownerState(cw, d).headline, `${d.toUpperCase()} — RECOUNT PENDING / NO ACTIVE WAVE SELECTED`);
  assert.equal(C.ownerState(cw, 'micro').headline, 'MICRO W1 UP — CANDIDATE / W2 DOWN POSSIBLE');
  assert.match(C.ownerState(cw, 'micro').rows[0].value, /7313\.25/);
  assert.equal(C.ownerState(cw, 'submicro').headline, 'SUBMICRO CONSOLIDATION — DIRECTION UNRESOLVED');
  assert.equal(C.ownerState({ degrees: {} }, 'micro'), null, 'without v8 the older cards are not replaced');
});

test('Nov 29 research outranks the v8 recount for Micro and Submicro, with Brian\'s wording and anchors', () => {
  const cw = { ownerRecountV8: recount, ownerNov29LowerDegree: { schema: 'engine22.ownerNov29LowerDegreeResearch.v1', noExecution: true,
    micro: { w1: w1(6982.75, 7340.5), levels: [{ label: '0.236', price: 7256 }], structuralReference: 6982.75, structuralReferenceLabel: 'Micro W1 origin' } }, degrees: {} };
  const s = C.ownerState(cw, 'micro');
  assert.equal(s.badge, 'W2 DOWN?');
  assert.equal(s.rows[0].value, 'MINOR W3 UP (FROM MINOR W2 LOW 6982.75)');
  assert.equal(s.rows[1].value, 'W1 6982.75 (11/25 07:30 AZ) → 7340.50 (11/27 01:50 AZ)');
  assert.equal(s.rows[2].value, 'RETRACE MICRO W1 (357.75 PTS); WICK EXTREMES');
  assert.equal(C.ownerState(cw, 'submicro').headline, 'SUBMICRO CONSOLIDATION — DIRECTION UNRESOLVED', 'no Nov 29 submicro → v8 card');
  const r = C.riskStrip({ currentWavelength: cw }, 'micro');
  assert.deepEqual([r.status, r.refText, r.refBasis], ['W2 DOWN DEVELOPING', '6982.75', 'Micro W1 origin']);
});

test('owner wave roadmap drives Primary and Intermediate', () => {
  const cw = { ownerWaveRoadmap: { schema: 'engine22.ownerWaveRoadmap.v1', noExecution: true,
    primary: { priorW3High: { price: 7885 }, ownerMarkedW4Low: { price: 6899 }, w1: { length: 2366 }, levels: [] },
    intermediate: { originLowCandidate: { price: 6899 }, levels: [] }, micro: { observedReferenceHigh: { price: 7313.25 } } }, degrees: {} };
  assert.match(C.ownerState(cw, 'primary').rows[1].value, /^6899\.00 — 2026-11-20 — OWNER-MARKED$/);
  assert.equal(C.ownerState(cw, 'intermediate').badge, 'W1 UP?');
  assert.equal(C.ownerState(cw, 'micro').headline, 'MICRO W1 UP CANDIDATE — W2 DOWN NOT YET IDENTIFIED');
});

test('level touch labels match Brian\'s target grid', () => {
  assert.deepEqual(C.touch({ status: 'TOUCHED', touchEvidenceType: 'OWNER_CHART_OBSERVATION' }).labels, ['TOUCHED · OWNER CHART']);
  assert.deepEqual(C.touch({ status: 'TOUCHED', touchEvidenceAvailable: true, touchEvidenceType: 'ES_CANDLE_LOW', touchEvidence: { verified: true } }).labels, ['TOUCHED · ES PRICE', 'TOUCHED · VERIFIED']);
  assert.deepEqual(C.touch({ status: 'TOUCHED', touchEvidenceAvailable: true, touchEvidenceType: 'ES_CURRENT_PRICE' }).labels, ['REACHED · ES SNAPSHOT']);
  assert.deepEqual(C.touch({ status: 'WATCH' }).labels, ['WATCH']);
});

test('higher-degree risk strip: 7200 early warning, completed-close evidence, deep risk 6800', () => {
  const ws = { currentWavelength: { degrees: {} }, higherDegreeBearishProtection: { degrees: { primary: { status: 'BULLISH_STRUCTURE_ABOVE_WARNING', structuralReference: 4807, structuralReferenceLabel: 'Primary W1 high (W4 overlap line)', sourceFresh: true, latestCompletedClose: 7388 } } } };
  const r = C.riskStrip(ws, 'primary');
  assert.deepEqual([r.status, r.statusTone, r.warnValue, r.warnDetail, r.refText, r.evidence],
    ['BULLISH STRUCTURE ABOVE WARNING', 'up', '7200.00', 'Daily close below', '4807.00', 'Daily close 7388.00 • 2 closes confirm • deep risk 6800']);
});

test('card order: Submicro first, then the backend\'s published order', () => {
  assert.deepEqual(C.degreeOrder({ engine22Display: { degreeOrder: ['micro', 'minute'] } }), ['submicro', 'micro', 'minute']);
});

// Owner recounts 12/07 – 12/08 (Brian #295, #297, #298). Synthetic numbers.
const N29 = 'engine22.ownerNov29LowerDegreeResearch.v1';
const pt = p => ({ price: p, dateAz: '2026-12-08', timeAz: '02:00' });
test('12/08: Minute (iii) up candidate, Submicro 2 down with owner invalidation, Micro (5) done', () => {
  const cw = { currentPrice: 7250, ownerNov29LowerDegree: { schema: N29, noExecution: true,
    minute: { degree: 'minute', noExecution: true, stage: 'W3_UP_CANDIDATE_AFTER_W2_C_END', headline: 'MINUTE (ii) C END CANDIDATE — MINUTE (iii) UP CANDIDATE',
      waves: [{ wave: 1, mark: '(i)' }, { wave: 2, mark: '(ii)' }], w1: { low: pt(6982.5), high: pt(7438.25), length: 455.75 }, w2CLow: pt(7209.5),
      levels: [{ ratio: 1.618, price: 7947 }, { ratio: 1, price: 7665.25 }], hurdles: [{ key: 'b', label: 'B high', price: 7433.5 }],
      mustHold: { price: 7190, ownerOverride: true, label: 'must hold 7190' }, confirmRule: { type: 'FIVE_WAVES_UP_AND_CLOSE_ABOVE', price: 7319.75 }, killRule: { price: 6982.5, alternate: 'count dead' } },
    micro: { stage: 'W5_COMPLETE_PARENT_W1_END', headline: 'MICRO (5) COMPLETE', parentLabel: 'Minute (i)', waves: [{ wave: 5, mark: '⑤', to: pt(7438.25) }] },
    submicro: { stage: 'W2_DOWN_AFTER_W1_UP_CANDIDATE', noExecution: true, headline: 'SUBMICRO 2 DOWN in motion', w1: { low: pt(7209.5), high: pt(7273.25), length: 63.75 },
      levels: [{ ratio: 0.382, price: 7249 }, { ratio: 0.618, price: 7233.75 }], hardLimit: { price: 7190, ownerOverride: true, ruleBasedLimit: { price: 7209.5 } },
      killRule: { price: 7190, alternate: 'owner to recount' }, next: { fromLow: 7212.75, mustExceed: { price: 7273.25 } } } } };
  const m = C.ownerState(cw, 'minute');
  assert.equal(m.badge, '(iii) UP — CANDIDATE');
  assert.deepEqual(m.fibGroups.map(g => g.key), ['iii', 'hurdles']);
  assert.equal(m.fibGroups[0].levels[0].price, 7665.25, 'targets sorted low to high');
  assert.equal(C.riskStrip({ currentWavelength: cw }, 'minute').boxes.length, 3);
  const s = C.ownerState(cw, 'submicro');
  assert.equal(s.badge, 'SUBMICRO 2 DOWN');
  assert.match(s.fibTitle, /OWNER INVALIDATION 7190\.00 \(C LOW 7209\.50\)/);
  assert.equal(s.fibGroups[0].levels.find(l => l.nearest).price, 7249, 'nearest level to the live price is marked');
  assert.equal(C.riskStrip({ currentWavelength: cw }, 'submicro').boxes[1].title, 'SUBMICRO 3 MUST EXCEED');
  assert.equal(C.ownerState(cw, 'micro').badge, '⑤ DONE');
});
test('a Micro/Submicro stage without a layout shows the backend headline, never the old W2 DOWN DEVELOPING card', () => {
  const cw = { ownerNov29LowerDegree: { schema: N29, noExecution: true, submicro: { stage: 'SOMETHING_NEW', headline: 'OWNER NEW STAGE', activeWave: '3', direction: 'UP', levels: [{ price: 7300 }] } } };
  const s = C.ownerState(cw, 'submicro');
  assert.equal(s.headline, 'OWNER NEW STAGE');
  assert.equal(s.badge, '3 (RESEARCH)');
  assert.equal(s.levels.length, 1);
});

// Brian #301 (owner 12/08 15:03 AZ): Subminute A-B-C card, neutral Subminute, superseded Submicro, card missing.
test('#301: Subminute A-B-C card with must-hold, kill and P14 confirm; Submicro superseded is neutral', () => {
  const cw = { currentPrice: 7100, ownerNov29LowerDegree: { schema: N29, noExecution: true,
    subminute: { degree: 'subminute', noExecution: true, stage: 'W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE', headline: 'SUBMINUTE (2) DOWN in motion',
      waves: [{ wave: 1, mark: '(1)' }, { wave: 2, mark: '(2)' }], w1: { low: pt(6990.5), high: pt(7140), length: 149.5 },
      levels: [{ ratio: 0.5, price: 7065.25 }, { ratio: 0.618, price: 7047.75 }], hardLimit: { price: 6990.5 },
      abc: { a: pt(6990.5), b: pt(7083.25), c: pt(7001), status: 'CANDIDATE', confirm: { price: 7083.25 }, patternDies: { price: 6982.5 } },
      w1MustHold: { price: 7001, label: '10m close below 7001 = count void' }, killRule: { price: 6982.5, ownerOverride: true, alternate: 'owner recounts' } },
    submicro: { stage: 'SUPERSEDED_BY_SUBMINUTE_ABC', headline: 'SUBMICRO — SUPERSEDED', supersededBy: { label: 'Superseded by the Subminute A-B-C' } } } };
  const s = C.ownerState(cw, 'subminute');
  assert.equal(s.badge, '(2) DOWN — CANDIDATE');
  assert.equal(s.fibGroups[0].levels.find(l => l.nearest).price, 7065.25);
  assert.match(s.rows.find(r => r.label === 'Kill').value, /OWNER INVALIDATION/);
  const risk = C.riskStrip({ currentWavelength: cw }, 'subminute');
  assert.deepEqual(risk.boxes.map(b => b.title.split(' —')[0]), ['MUST HOLD (C)', 'KILL', 'CONFIRM (P14)']);
  assert.match(risk.evidence, /Pattern dies on a 10m close below 6982\.50/);
  const m = C.ownerState(cw, 'submicro');
  assert.equal(m.badge, 'SUPERSEDED');
  assert.equal(m.levels.length, 0);
  assert.equal(C.riskStrip({ currentWavelength: cw }, 'submicro').boxes.length, 0);
});
test('#301: other Subminute stages are neutral; an expected but missing Subminute card says the gate is UNKNOWN', () => {
  const neutral = C.ownerState({ ownerNov29LowerDegree: { schema: N29, noExecution: true, subminute: { degree: 'subminute', noExecution: true, stage: 'NO_OWNER_COUNT', headline: 'Subminute (0)' } } }, 'subminute');
  assert.equal(neutral.badge, 'NO LIVE LEVELS');
  assert.equal(neutral.active, false);
  const missing = C.ownerState({ ownerNov29LowerDegree: { schema: N29, noExecution: true, subminuteExpected: true } }, 'subminute');
  assert.equal(missing.badge, 'CARD MISSING');
  assert.match(missing.headline, /COUNT GATE UNKNOWN/);
});

test('#323 roll display: translated cards show displayPrice, scalars and shifted text; untranslated cards unchanged', () => {
  const roll = { status: 'TRANSLATED', coefficient: 63.75, toContract: 'ESH7', label: '+63.75 roll', displayScalars: { structuralReference: 7038.75 } };
  const cw = { ownerNov29LowerDegree: { schema: N29, noExecution: true,
    micro: { stage: 'X', headline: 'MICRO (B) END 6975.00', structuralReference: 6975, contractRoll: roll, levels: [{ label: '0.618', price: 7099.5, displayPrice: 7163.25 }] },
    submicro: { stage: 'Y', headline: 'SUBMICRO 6975.00', levels: [{ price: 7000 }] } } };
  const out = C.rollDisplay(cw).ownerNov29LowerDegree;
  assert.equal(out.micro.levels[0].price, 7163.25);
  assert.equal(out.micro.levels[0].sourcePrice, 7099.5);
  assert.equal(out.micro.structuralReference, 7038.75);
  assert.equal(out.micro.headline, 'MICRO (B) END 7038.75 · ESH7 prices (+63.75 roll)');
  assert.equal(out.submicro, cw.ownerNov29LowerDegree.submicro);
  assert.equal(cw.ownerNov29LowerDegree.micro.levels[0].price, 7099.5);
  assert.equal(C.rollDisplay(null), null);
});

test('#326/#328/#330: protection tag, hard-limit text, NEXT boxes and Stop line row', () => {
  assert.equal(C.protectionTag({ activeWave: 'B', direction: 'DOWN' }), '(B) DOWN DEVELOPING');
  assert.equal(C.protectionTag({ degree: 'submicro', activeWave: 'C', direction: 'DOWN' }), 'c DOWN DEVELOPING');
  assert.equal(C.protectionTag({}), 'W2 DOWN DEVELOPING');
  const next = { rows: [{ label: 'Micro (C) up next', mark: '(C)', numbersPublished: true, levels: [{ label: '0.618', price: 7126.25, status: 'NOT_STARTED' }, { label: 'x', price: null }] }] };
  assert.deepEqual(C.nextRowLevels({ next }).map(l => [l.price, l.status]), [[7126.25, 'NOT STARTED']]);
  assert.deepEqual(C.nextRowLevels({ next: { rows: [{ ...next.rows[0], numbersPublished: false }] } }), []);
  const cw = { ownerNov29LowerDegree: { schema: N29, noExecution: true,
    micro: { stage: 'MICRO_B_DOWN_AFTER_A_1214', headline: 'MICRO (B)', activeWave: 'B', direction: 'DOWN', structuralReference: 6975, structuralReferenceLabel: 'sweep low',
      hardLimit: { price: 6975, label: 'MUST HOLD 6975.00' }, stopLineOff: { removedLabel: 'removed by owner 12/14' }, next, levels: [{ label: '0.5', price: 7050 }] } } };
  const st = C.ownerState(cw, 'micro');
  assert.ok(st.rows.some(r => r.label === 'Stop line' && r.value === 'REMOVED BY OWNER 12/14'));
  assert.deepEqual(st.fibGroups.map(g => g.key), ['current', 'next']);
  const risk = C.riskStrip({ currentWavelength: cw }, 'micro');
  assert.equal(risk.status, '(B) DOWN DEVELOPING');
  assert.equal(risk.evidence, 'MUST HOLD 6975.00 • review only, not a trade stop');
});
