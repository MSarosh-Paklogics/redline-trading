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
