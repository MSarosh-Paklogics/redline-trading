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
