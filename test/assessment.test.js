/*
 * Headless tests for assessment.js (global TrussAssessment), Phase 2 milestone 2.4 (docs/education/educational-
 * architecture.md §2.5, §9, §12.1): the seeded generator, item generation, answer checking (numeric tolerance,
 * sign, units and unit slips, signatures, choice, multi-choice, order, diagram, model task, prediction, completion,
 * explain), sittings, evidence attribution (primary concepts, `uses`, signatures), one named check per row of the
 * evidence-source table (§9.4.4), the concept transitions with their thresholds (§9.5), review scheduling (§9.6),
 * unit status, test-out and skip (§9.7), the item lint over 50 seeds, serialisation, and the vertical-slice checks
 * VS5, VS6 and VS7 on the prototype items of O1, O2 and F1 (§12.4). Run from the project folder:
 *
 *   node test/assessment.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/assessment.test.js
 *
 * Determinism: every seed and every time is a fixed constant here; nothing reads the clock or Math.random. The
 * synthetic rule tests use a small stand-in curriculum (`world()`), because they need slot counts the shipped
 * content does not have (for example five slots on one concept, to sit exactly on the 80 % threshold); the
 * vertical-slice tests use the real, sealed registry. References: architecture §9.2 (tolerance max(rel·|c|,
 * absShare·ref), defaults 1 % and 0.1 %), §9.4–§9.6, DEC-10 (3 attempts, 80 %, level 3, 1/3/7/21 days), SI prefixes
 * (1 mm² = 10⁻⁶ m², 1 mm⁴ = 10⁻¹² m⁴, 1 kN = 10³ N). The process exits with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const CONTENT = ['orientation', 'physics-foundations', 'mechanics', 'structural-systems', 'hand-analysis', 'materials', 'computational-analysis', 'loads-design'];
if (!NODE) load('fea-core.js');
const TP = NODE ? require('../physics.js') : (load('physics.js'), globalThis.TrussPhysics);
const TC = NODE ? require('../curriculum.js') : (load('curriculum.js'), globalThis.TrussCurriculum);
CONTENT.forEach((f) => { if (NODE) require(`../content/${f}.js`); else load(`content/${f}.js`); });
const TG = NODE ? require('../glossary.js') : (load('glossary.js'), globalThis.TrussGlossary);
const TA = NODE ? require('../assessment.js') : (load('assessment.js'), globalThis.TrussAssessment);
const REPORT = TC.seal({ physics: TP });
const readText = (rel) => (NODE ? require('fs').readFileSync(require('path').join(__dirname, '..', rel), 'utf8') : readFile(rel));
const out = typeof console !== 'undefined' && console.log ? console.log.bind(console) : print;

let passed = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) passed++;
  else failures.push(detail ? `${name}: ${detail}` : name);
  out(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
function testCase(title, fn) {
  try { fn(); } catch (err) { failures.push(`${title}: threw ${err}`); out(`FAIL  ${title}: threw ${err}`); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const throws = (fn, Type) => { try { fn(); return false; } catch (e) { return !Type || e instanceof Type; } };
function deepFreeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => deepFreeze(o[k])); } return o; }

const DAY = 86400000;
const T0 = 1764547200000; // 2025-12-01T00:00:00Z: every time in this suite is T0 plus a fixed offset
const CTX = { TP };       // the content ctx of architecture §3.4, with the real TrussPhysics (no stub)
const st = (p, c) => (p.concepts[c] ? p.concepts[c].state : 'not-started');

/* ---------------------------------------------------------------------
 * A small stand-in curriculum for the rule tests (the queries TrussAssessment uses)
 *   A1 teaches alpha (objective level 3) and beta (level 1); its check has five alpha slots (q1 level 3, q2–q5
 *      level 2) and one beta slot (q6), its test-out four items; its ready extension teaches delta.
 *   A2 teaches zeta (four slots: two level 3, two level 2), with no test-out (falls back to the check).
 *   B1 teaches gamma and uses alpha: its items genuinely use alpha; q4 has a signature naming alpha, q5 an option
 *      tagged with alpha's misconception, q6 an option tagged with a misconception of nothing in the item.
 *   C1 teaches eps; its check has a model task with a phone alternative.
 *   L9 is a legacy unit with two quiz items tagged alpha.
 * --------------------------------------------------------------------- */
function choice(id, level, concepts, extra) {
  return Object.assign({ id, type: 'choice', level, concepts, prompt: [`Question ${id}`], options: [
    { id: 'a', text: 'right', correct: true }, { id: 'b', text: 'wrong 1', correct: false }, { id: 'c', text: 'wrong 2', correct: false }, { id: 'd', text: 'wrong 3', correct: false },
  ] }, extra || {});
}
function world() {
  const concepts = [
    { id: 'alpha', introducedIn: 'A1', misconceptions: ['mis.alpha'] }, { id: 'beta', introducedIn: 'A1' }, { id: 'delta', introducedIn: 'A1' },
    { id: 'zeta', introducedIn: 'A2' }, { id: 'gamma', introducedIn: 'B1' }, { id: 'eps', introducedIn: 'C1' },
  ];
  const misconceptions = [{ id: 'mis.alpha', concepts: ['alpha'] }, { id: 'mis.other', concepts: ['beta'] }, { id: 'mis.gamma', concepts: ['gamma'] }];
  const items = [
    choice('A1.q1', 3, ['alpha']), choice('A1.q2', 2, ['alpha']), choice('A1.q3', 2, ['alpha']), choice('A1.q4', 2, ['alpha']), choice('A1.q5', 2, ['alpha']),
    choice('A1.q6', 1, ['beta']),
    choice('A1.q7', 2, ['delta'], { part: 'extension' }), choice('A1.q8', 3, ['delta'], { part: 'extension' }),
    { id: 'A1.q10', type: 'prediction', level: 1, concepts: ['alpha'], prompt: ['Predict'], options: [{ id: 'x', text: 'x', misconception: 'mis.alpha' }, { id: 'y', text: 'y' }], outcome: () => 'y' },
    { id: 'A1.q11', type: 'explain', level: 2, concepts: ['alpha'], prompt: ['Explain'], expert: 'Because.' },
    choice('A1.q12', 2, ['alpha'], { hints: ['nudge', 'final'] }),
    choice('A1.q13', 2, ['alpha', 'beta']),
    choice('A1.q14', 2, ['alpha'], { prompt: ['This question mentions beta and gamma, but only tests alpha.'] }),
    choice('A2.q1', 3, ['zeta']), choice('A2.q2', 3, ['zeta']), choice('A2.q3', 2, ['zeta']), choice('A2.q4', 2, ['zeta']),
    choice('B1.q1', 3, ['gamma'], { uses: ['alpha'] }), choice('B1.q2', 3, ['gamma'], { uses: ['alpha'] }), choice('B1.q3', 3, ['gamma'], { uses: ['alpha'] }),
    { id: 'B1.q4', type: 'numeric', level: 3, concepts: ['gamma'], uses: ['alpha'], prompt: ['How big?'], sign: 'signed', unit: { kind: 'force', display: 'N' },
      answer: () => ({ value: 100, kind: 'force' }),
      signatures: [{ id: 'alpha-slip', concept: 'alpha', when: (p, a, ctx) => ctx.near(a, 50), feedback: 'Half: alpha applied wrongly.' },
        { id: 'gamma-slip', concept: 'gamma', when: (p, a, ctx) => ctx.near(a, 25), feedback: 'A quarter.' }] },
    choice('B1.q5', 3, ['gamma'], { uses: ['alpha'], options: [{ id: 'a', text: 'right', correct: true }, { id: 'b', text: 'alpha error', correct: false, misconception: 'mis.alpha' }, { id: 'c', text: 'other', correct: false }] }),
    choice('B1.q6', 3, ['gamma'], { uses: ['alpha'], options: [{ id: 'a', text: 'right', correct: true }, { id: 'b', text: 'gamma error', correct: false, misconception: 'mis.gamma' }] }),
    choice('B1.q7', 3, ['gamma'], { uses: ['alpha'], hints: ['final'] }),
    { id: 'C1.q1', type: 'model-task', level: 3, concepts: ['eps'], prompt: ['Make it stable'], experiment: 'C-X1', phoneAlternative: 'C1.q2',
      criteria: [{ id: 'stable', label: 'stable', test: (m, r) => !!(r && r.ok) }] },
    choice('C1.q2', 3, ['eps']), choice('C1.q3', 2, ['eps']), choice('C1.q4', 2, ['eps']), choice('C1.q5', 2, ['eps']),
    choice('L9.q1', 1, ['alpha']), choice('L9.q2', 1, ['alpha']),
  ];
  const units = [
    { id: 'A1', teaches: ['alpha', 'beta'], uses: [], objectives: [{ id: 'A1.o1', level: 3, concepts: ['alpha'] }, { id: 'A1.o2', level: 1, concepts: ['beta'] }, { id: 'A1.o3', level: 3, concepts: ['delta'], part: 'extension' }],
      check: { items: ['A1.q1', 'A1.q2', 'A1.q3', 'A1.q4', 'A1.q5', 'A1.q6'] }, testOut: { items: ['A1.q1', 'A1.q2', 'A1.q6', 'A1.q13'] },
      extension: { tier: 'Core', status: 'ready', teaches: ['delta'], check: { items: ['A1.q7', 'A1.q8'] } } },
    { id: 'A2', teaches: ['zeta'], uses: [], objectives: [{ id: 'A2.o1', level: 3, concepts: ['zeta'] }], check: { items: ['A2.q1', 'A2.q2', 'A2.q3', 'A2.q4'] } },
    { id: 'B1', teaches: ['gamma'], uses: ['alpha'], requires: ['A1'], objectives: [{ id: 'B1.o1', level: 3, concepts: ['gamma'] }],
      check: { items: ['B1.q1', 'B1.q2', 'B1.q3', 'B1.q4', 'B1.q5', 'B1.q6'] } },
    { id: 'C1', teaches: ['eps'], uses: [], objectives: [{ id: 'C1.o1', level: 3, concepts: ['eps'] }], check: { items: ['C1.q1', 'C1.q3', 'C1.q4', 'C1.q5'] } },
    { id: 'L9', teaches: [], legacy: { lessonId: 'test', covers: ['alpha'] }, check: { items: ['L9.q1', 'L9.q2'] } },
  ];
  const by = (list) => { const m = new Map(); list.forEach((r) => m.set(r.id, r)); return (id) => m.get(id) || null; };
  return {
    unit: by(units), item: by(items), concept: by(concepts), misconception: by(misconceptions),
    itemsFor: (q) => items.filter((it) => (!q.unit || it.id.split('.')[0] === q.unit) && (!q.concept || it.concepts.indexOf(q.concept) >= 0)),
    prerequisites: (id) => { const u = by(units)(id); return u && u.requires ? u.requires.slice() : []; },
    _items: items, _units: units,
  };
}
const W = world();

/** Answers every slot of an open sitting with the given verdicts (true/false), in slot order, one minute apart. */
function answerAll(p, sid, cur, oks, t, opts) {
  const s = p.sittings[sid];
  oks.forEach((ok, i) => {
    const sl = s.slots[i];
    const extra = (opts && opts[i]) || {};
    p = TA.recordAttempt(p, Object.assign({ item: extra.item || sl.item, sittingId: sid, seed: sl.seed, ok, hints: 0 }, extra.attempt || {}), cur, extra.config || null, t + i * 60000);
  });
  return p;
}
/** Starts, answers and closes one sitting; returns { progress, outcome, sittingId }. */
function sit(p, cur, unit, kind, oks, t, seed, cfg, opts) {
  const s = TA.startSitting(p, { unit, kind }, cur, cfg || null, t, seed === undefined ? 7 : seed);
  let q = answerAll(s.progress, s.sittingId, cur, oks, t + 1000, opts);
  const c = TA.closeSitting(q, s.sittingId, cur, cfg || null, t + 3600000);
  return { progress: c.progress, outcome: c.outcome, sittingId: s.sittingId };
}
/** A progress record in which alpha and beta were demonstrated by an A1 check closed at time t + 1 h. */
function demonstratedA1(t) { return sit(null, W, 'A1', 'check', [true, true, true, true, true, true], t, 7).progress; }
const ALPHA_AT = T0 + 3600000; // demonstratedAt of alpha in demonstratedA1(T0)
function practice(p, item, ok, t, extra, cur, cfg) {
  return TA.recordAttempt(p, Object.assign({ item, sittingId: null, seed: t % 1000000007, ok, hints: 0, via: 'practice' }, extra || {}), cur || W, cfg || null, t);
}
function review(p, item, ok, t, seed, extra) {
  return TA.recordAttempt(p, Object.assign({ item, sittingId: null, seed: seed === undefined ? Math.floor(t / 1000) : seed, ok, hints: 0, via: 'review' }, extra || {}), W, null, t);
}

/* =====================================================================
 * Module, configuration (DEC-10), determinism of the source
 * ===================================================================== */
testCase('Module and configuration', () => {
  const api = ['rng', 'generate', 'check', 'DEFAULT_CONFIG', 'recordIntroduced', 'startSitting', 'recordAttempt', 'closeSitting', 'abandonSitting', 'conceptState', 'unitStatus', 'dueReviews', 'reviewSet', 'skip'];
  check('TrussAssessment loads after curriculum.js and offers the API of architecture §2.5', api.every((k) => TA[k] !== undefined) && Object.isFrozen(TA), api.filter((k) => TA[k] === undefined).join(','));
  check('the seal report of the real registry has no errors (SR)', REPORT.errors.length === 0, REPORT.errors.slice(0, 3).map((e) => e.message).join(' / '));
  const D = TA.DEFAULT_CONFIG;
  check('DEFAULT_CONFIG holds the provisional DEC-10 values: 3 attempts, 80 %, level 3, 3 days, 1/3/7/21 days', D.practisedMinAttempts === 3 && D.demonstratedMinShare === 0.8 && D.demonstratedMinLevel === 3 && D.masteryMinDelayDays === 3 && same(D.reviewIntervalsDays, [1, 3, 7, 21]));
  check('... with the other parameters of architecture §9.5 and the profile id', D.reinforceAfterFailures === 2 && D.clearAfterCorrect === 2 && D.maxAttemptsKept === 8 && D.maxClosedSittingsKept === 1 && D.numericRel === 0.01 && D.numericAbsShare === 0.001 && D.profile === 'provisional-2026-11');
  check('DEFAULT_CONFIG and its interval list are frozen', Object.isFrozen(D) && Object.isFrozen(D.reviewIntervalsDays) && throws(() => { 'use strict'; D.demonstratedMinShare = 0.5; }));
  const c = TA.config({ demonstratedMinShare: 0.6, profile: 'pilot-a' });
  check('config(overrides) merges overrides with the defaults', c.demonstratedMinShare === 0.6 && c.profile === 'pilot-a' && c.practisedMinAttempts === 3 && TA.config() === D);
  check('an unknown config key is refused (a typo never silently keeps a default)', throws(() => TA.config({ demonstratedMinshare: 0.6 }), RangeError));
  check('invalid thresholds are refused: share 0 or above 1, level 5, empty intervals, attempts kept below a threshold', [{ demonstratedMinShare: 0 }, { demonstratedMinShare: 1.2 }, { demonstratedMinLevel: 5 }, { reviewIntervalsDays: [] }, { reviewIntervalsDays: [1, -3] }, { maxAttemptsKept: 2 }, { practisedMinAttempts: 0 }]
    .every((o) => throws(() => TA.config(o), RangeError)));
  const src = readText('assessment.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check('assessment.js uses no Math.random and no Date (determinism: seeds and times are parameters)', !/Math\.random|\bDate\b/.test(src));
  check('assessment.js is DOM-free and stores nothing (no document, window, storage, fetch, module syntax)', !/\b(document|window|localStorage|sessionStorage|navigator|location|fetch)\b/.test(src) && !/^\s*(import|export)\b/m.test(src));
});

/* =====================================================================
 * 1. rng (§9.3)
 * ===================================================================== */
testCase('Seeded generator rng(seed)', () => {
  const seq = (seed, n) => { const r = TA.rng(seed); return Array.from({ length: n }, () => r.next()); };
  check('the same seed gives the same sequence', same(seq(42, 20), seq(42, 20)));
  check('different seeds give different sequences', !same(seq(1, 5), seq(2, 5)) && !same(seq(0, 5), seq(1, 5)));
  // Pinned values: the generator is part of the stored-data contract, because a stored seed must regenerate the same
  // item instance in a later version. A change of algorithm must keep these values or migrate stored seeds.
  check('pinned values: mulberry32 with seed 1 starts 0.6270739405881613, 0.002735721180215478, 0.5274470399599522', same(seq(1, 3), [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]));
  check('seed 0 is valid', seq(0, 2)[0] === 0.26642920868471265);
  check('a seed is taken modulo 2³²: -1 equals 4294967295, and 2⁴⁰ + 5 equals 5 (clock seeds in ms are accepted)', same(seq(-1, 4), seq(4294967295, 4)) && same(seq(Math.pow(2, 40) + 5, 4), seq(5, 4)));
  check('invalid seeds throw a TypeError: NaN, 1.5, "7", null, undefined, Infinity, 2⁵³', [NaN, 1.5, '7', null, undefined, Infinity, Math.pow(2, 53)].every((s) => throws(() => TA.rng(s), TypeError)));
  const r = TA.rng(9);
  let lo = 1, hi = 0;
  for (let i = 0; i < 20000; i++) { const v = r.next(); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  check('next() stays in [0, 1)', lo >= 0 && hi < 1);
  const ints = new Set();
  let inRange = true;
  for (let i = 0; i < 2000; i++) { const v = r.int(-2, 3); ints.add(v); inRange = inRange && Number.isInteger(v) && v >= -2 && v <= 3; }
  check('int(a, b) returns integers in [a, b], both ends included', inRange && ints.size === 6 && ints.has(-2) && ints.has(3));
  check('int(3, 3) is 3; int(5, 2), int(1.5, 3) and a range over 2³² values throw', r.int(3, 3) === 3 && throws(() => r.int(5, 2), RangeError) && throws(() => r.int(1.5, 3), RangeError) && throws(() => r.int(0, Math.pow(2, 33)), RangeError));
  const picks = new Set();
  for (let i = 0; i < 500; i++) picks.add(r.pick(['a', 'b', 'c', 'd']));
  check('pick(array) returns elements of the array and reaches every one; an empty array throws', picks.size === 4 && throws(() => r.pick([]), RangeError));
  const arr = [1, 2, 3, 4, 5, 6, 7, 8];
  const sh = TA.rng(3).shuffle(arr);
  check('shuffle(array) returns a permutation, leaves the input unchanged, and repeats for the same seed', same(sh.slice().sort(), arr) && same(arr, [1, 2, 3, 4, 5, 6, 7, 8]) && same(sh, TA.rng(3).shuffle(arr)) && !same(sh, arr));
  // Independence: two generators share no state, so interleaving their calls changes neither sequence.
  const a = TA.rng(11), b = TA.rng(11), c2 = TA.rng(12);
  const ia = [], ib = [];
  for (let i = 0; i < 10; i++) { ia.push(a.next()); c2.next(); c2.next(); ib.push(b.next()); }
  check('generators are independent: interleaved calls on another generator change nothing', same(ia, ib) && same(ia, seq(11, 10)));
  // Distribution sanity (architecture §12.1), a smoke check only: determinism is shown above, not here.
  const bins = new Array(10).fill(0);
  const rr = TA.rng(2026);
  for (let i = 0; i < 20000; i++) bins[Math.floor(rr.next() * 10)]++;
  check('distribution sanity: each tenth of [0, 1) receives 2000 ± 250 of 20 000 draws', bins.every((n) => Math.abs(n - 2000) <= 250), bins.join(','));
});

/* =====================================================================
 * Item generation and presentation
 * ===================================================================== */
testCase('generate(item, seed), prompt and option order', () => {
  check('a fixed item has empty parameters', same(TA.generate(TC.item('F1.q4'), 5), {}) && same(TA.generate(TC.item('O2.q1')), {}));
  const q2 = TC.item('F1.q2');
  check('the same item and seed always give the same parameters', same(TA.generate(q2, 17), TA.generate(q2, 17)));
  const sets = { 'F1.q2': [150, 250, 400, 650, 1200, 3600], 'F1.q6': [2, 5, 12, 25, 40, 75], 'F1.q7': [2e6, 5e6, 8e6, 15e6, 40e6] };
  const field = { 'F1.q2': 'areaMm2', 'F1.q6': 'forceKN', 'F1.q7': 'valueMm4' };
  Object.keys(sets).forEach((id) => {
    const seen = new Set();
    let inSet = true;
    for (let s = 1; s <= 50; s++) { const v = TA.generate(TC.item(id), s)[field[id]]; seen.add(v); inSet = inSet && sets[id].indexOf(v) >= 0; }
    check(`${id}: over seeds 1–50 every value is in the authored set, and every authored value occurs`, inSet && seen.size === sets[id].length, Array.from(seen).join(','));
  });
  const bad = (gen) => ({ id: 'X1.q1', type: 'numeric', generate: gen });
  check('a generator that returns NaN, a function, or a non-object is refused', throws(() => TA.generate(bad(() => ({ v: NaN })), 1), TypeError) && throws(() => TA.generate(bad(() => ({ f: () => 1 })), 1), TypeError) && throws(() => TA.generate(bad(() => 3), 1), TypeError));
  check('a generated item needs a valid seed', throws(() => TA.generate(q2, 'x'), TypeError) && throws(() => TA.generate(q2), TypeError));
  check('prompt(item, params) renders a parametrised prompt from its parameters', /400 mm²/.test(TA.prompt(q2, { areaMm2: 400 })[0]) && TA.prompt(TC.item('F1.q4'), {})[0] === TC.item('F1.q4').prompt[0]);
  const it = W.item('A1.q1');
  const o1 = TA.optionOrder(it, 101);
  check('optionOrder: a permutation of the option ids, the same for the same seed, the authored order without a seed', same(o1.slice().sort(), ['a', 'b', 'c', 'd']) && same(o1, TA.optionOrder(it, 101)) && same(TA.optionOrder(it, null), ['a', 'b', 'c', 'd']));
  const orders = new Set();
  for (let s = 1; s <= 12; s++) orders.add(TA.optionOrder(it, s).join(''));
  check('optionOrder: different seeds present different orders', orders.size >= 4, Array.from(orders).join(' '));
  const ord = { id: 'X1.q2', type: 'order', steps: [{ id: 's1' }, { id: 's2' }, { id: 's3' }] };
  check('optionOrder shuffles the steps of an order item, and is null for a numeric item', same(TA.optionOrder(ord, 4).slice().sort(), ['s1', 's2', 's3']) && TA.optionOrder(q2, 4) === null);
});

/* =====================================================================
 * 2. Checking (§9.2)
 * ===================================================================== */
const NUM = (c, extra) => Object.assign({ id: 'X1.q1', type: 'numeric', level: 2, concepts: ['alpha'], prompt: ['?'], sign: 'signed', unit: { kind: 'force', display: 'N' },
  answer: () => ({ value: c, kind: 'force' }), ref: () => 1000 }, extra || {});

testCase('Numeric checking: tolerance boundaries, reference magnitude, sign', () => {
  // c = 200 N, ref = 1000 N: tolerance max(1 % · 200, 0.1 % · 1000) = 2 N.
  const it = NUM(200);
  const v = (a) => TA.check(it, {}, a, null, CTX);
  check('the exact answer is correct', v(200).ok && v(200).sizeOk && v(200).signOk);
  check('within the tolerance (201.999 N, 198.001 N) is correct', v(201.999).ok && v(198.001).ok);
  check('just outside the tolerance (202.001 N, 197.999 N) is wrong', !v(202.001).ok && !v(197.999).ok);
  check('the verdict reports the tolerance max(rel·|c|, absShare·ref) = 2 N', Math.abs(v(200).tolerance - 2) < 1e-12);
  // c = 0.5 N: 1 % is 0.005 N, but 0.1 % of ref is 1 N, which governs (checkJointAnswers' rule).
  const small = NUM(0.5);
  check('for a small answer the reference share governs: |a − c| ≤ 1 N, so 1.4 N is accepted and 1.6 N is not (c = 0.5 N, ref 1 kN)', TA.check(small, {}, 1.4, null, CTX).ok && !TA.check(small, {}, 1.6, null, CTX).ok && !TA.check(small, {}, -0.6, null, CTX).ok);
  check('inside the zero band the sign carries no meaning: signOk is null and sizeOk equals ok', TA.check(small, {}, -0.4, null, CTX).ok && TA.check(small, {}, -0.4, null, CTX).signOk === null && TA.check(small, {}, -0.6, null, CTX).sizeOk === false);
  // A zero answer (or solver noise) with ref: the learner's 0 is accepted.
  const zero = NUM(1e-12);
  check('a zero-force answer of 1e-12 N accepts the learner\'s 0 and anything within 1 N of zero, either sign', TA.check(zero, {}, 0, null, CTX).ok && TA.check(zero, {}, -0.9, null, CTX).ok && TA.check(zero, {}, 0.9, null, CTX).ok && !TA.check(zero, {}, 1.1, null, CTX).ok);
  const noRef = NUM(0, { ref: undefined });
  check('without ref, a zero answer has no tolerance (so the lint requires ref, see "Item lint")', TA.check(noRef, {}, 0, null, CTX).ok && !TA.check(noRef, {}, 1e-9, null, CTX).ok);
  const wrongSign = v(-200);
  check('signed: the right size with the wrong sign is wrong, with sizeOk true and signOk false', !wrongSign.ok && wrongSign.sizeOk && wrongSign.signOk === false);
  const neg = NUM(-200);
  check('signed: a negative answer (compression) accepts -200 N and rejects +200 N', TA.check(neg, {}, -200, null, CTX).ok && !TA.check(neg, {}, 200, null, CTX).ok);
  const mag = NUM(200, { sign: 'magnitude' });
  check('magnitude: only the size is judged (signOk null)', TA.check(mag, {}, 200, null, CTX).ok && TA.check(mag, {}, -200, null, CTX).ok && TA.check(mag, {}, 200, null, CTX).signOk === null && !TA.check(mag, {}, 210, null, CTX).ok);
  const tight = NUM(200, { tolerance: { rel: 0.05, absShare: 0 } });
  check('an item\'s own tolerance replaces the defaults (5 %: 209 N accepted, 211 N not)', TA.check(tight, {}, 209, null, CTX).ok && !TA.check(tight, {}, 211, null, CTX).ok);
  check('the config tolerance is used when the item has none (numericRel 0.1: 219 N accepted)', TA.check(NUM(200, { ref: undefined }), {}, 219, { numericRel: 0.1 }, CTX).ok && !TA.check(NUM(200, { ref: undefined }), {}, 219, null, CTX).ok);
  const frozen = deepFreeze(NUM(200));
  const params = deepFreeze({ x: 1 });
  check('check() changes neither the item nor the parameters (both frozen here)', TA.check(frozen, params, 200, null, CTX).ok);
});

testCase('Numeric checking: answers, units and invalid input', () => {
  const it = NUM(200);
  const v = (a) => TA.check(it, {}, a, null, CTX);
  check('a number written as text is read ("2.0e2", " 200 ")', v('2.0e2').ok && v(' 200 ').ok);
  check('an answer in another unit of the same kind is converted ({ value: 0.2, unit: "kN" } is 200 N)', v({ value: 0.2, unit: 'kN' }).ok && v({ value: 200 }).ok);
  check('a missing answer is invalid, not wrong (undefined, null, "", "  ")', [undefined, null, '', '  '].every((a) => v(a).valid === false && v(a).invalid === 'missing'));
  check('text that is not a plain decimal number is invalid ("200 N", "0x10", "1,5", "Infinity", "abc")', ['200 N', '0x10', '1,5', 'Infinity', 'abc'].every((a) => v(a).invalid === 'not-a-number'));
  check('NaN is not a number; ±Infinity is not finite; a boolean is not a number', v(NaN).invalid === 'not-a-number' && v(Infinity).invalid === 'not-finite' && v(-Infinity).invalid === 'not-finite' && v(true).invalid === 'not-a-number');
  check('a unit of another dimension or an unknown unit is invalid, never converted', v({ value: 200, unit: 'mm' }).invalid === 'unit' && v({ value: 1, unit: 'furlong' }).invalid === 'unit');
  check('an invalid verdict is marked valid: false and ok: false (it is not a submission)', v('abc').valid === false && v('abc').ok === false);
  const kN = NUM(2000, { unit: { kind: 'force', display: 'kN' } });
  check('an answer in a display unit other than SI is converted with TrussPhysics (2 kN = 2000 N)', TA.check(kN, {}, 2, null, CTX).ok && TA.check(kN, {}, 2, null, CTX).value === 2000);
  check('converting without TrussPhysics in ctx throws a clear error rather than guessing', throws(() => TA.check(kN, {}, 2, null, {}), Error));
  check('an answer function returning a different kind is a content error', throws(() => TA.check(NUM(1, { unit: { kind: 'area', display: 'm²' } }), {}, 1, null, CTX), Error));
});

testCase('Numeric checking: unit slips (§9.2) for k = ±3, ±6, ±9, ±12', () => {
  const it = NUM(200);
  const ks = [3, -3, 6, -6, 9, -9, 12, -12];
  const got = ks.map((k) => TA.check(it, {}, 200 * Math.pow(10, k), null, CTX).unitSuspect);
  check('an answer 10^k times the correct value is wrong and flagged unitSuspect: k, for every k', same(got, ks), got.join(','));
  check('a slip of 10^6 with a sign error is still recognised (the ratio is compared in magnitude)', TA.check(it, {}, -200e6, null, CTX).unitSuspect === 6);
  check('a slipped answer within the tolerance of the scaled value is recognised (200.5 kN read as N)', TA.check(it, {}, 200.5e3, null, CTX).unitSuspect === 3);
  check('an answer 5 % off the scaled value is not a unit slip', TA.check(it, {}, 210e3, null, CTX).unitSuspect === undefined);
  check('no unit suspicion inside the tolerance: a correct answer never carries unitSuspect', TA.check(it, {}, 201, null, CTX).ok && TA.check(it, {}, 201, null, CTX).unitSuspect === undefined);
  check('powers other than ±3, ±6, ±9, ±12 are not recognised (10² off)', TA.check(it, {}, 20000, null, CTX).unitSuspect === undefined);
  const small = NUM(0.5); // |c| = 0.5 ≤ absShare·ref = 1: no meaningful ratio
  check('skipped when |c| ≤ absShare·ref (no meaningful ratio)', !TA.check(small, {}, 500, null, CTX).ok && TA.check(small, {}, 500, null, CTX).unitSuspect === undefined);
  // Review E1: near the zero band the absolute floor absShare·ref governs the tolerance; scaled by 10^k it would make
  // almost any wrong answer of the size of ref look like a slip. The ratio is judged with the relative tolerance only.
  const edge = NUM(1.2); // c = 1.2 N, ref 1 kN: tolerance max(0.012, 1) = 1 N
  check('just above the zero band an ordinary wrong answer (500 N for 1.2 N, ref 1 kN) is not reported as a unit slip', !TA.check(edge, {}, 500, null, CTX).ok && TA.check(edge, {}, 500, null, CTX).unitSuspect === undefined);
  check('... while a true 10³ slip there (1200 N for 1.2 N) still is', TA.check(edge, {}, 1200, null, CTX).unitSuspect === 3);
  const q6 = TC.item('F1.q6');
  const v6 = TA.check(q6, { forceKN: 12 }, 12, null, CTX);
  check('the verdict names the likely unit: 12 for 12 kN written in N is read as kN', v6.unitSuspect === -3 && v6.likelyUnit === 'kN', JSON.stringify(v6));
});

testCase('Numeric checking: error signatures (§9.2)', () => {
  const sig = (id, value, extra) => Object.assign({ id, when: (p, a, ctx) => ctx.near(a, value), feedback: `fb ${id}` }, extra || {});
  const it = NUM(200, { signatures: [sig('half', 100, { concept: 'alpha' }), sig('half-again', 100), sig('double', 400, { misconception: 'mis.alpha' })] });
  const h = TA.check(it, {}, 100, null, CTX);
  check('a wrong answer matching a signature gets its id, concept and feedback', !h.ok && h.signature === 'half' && h.concept === 'alpha' && h.feedback === 'fb half');
  check('signatures are evaluated in order: the first match wins', h.signature !== 'half-again');
  const d = TA.check(it, {}, 400, null, CTX);
  check('a signature tagged with a misconception passes it on', d.signature === 'double' && d.misconception === 'mis.alpha');
  check('a signature matches within the item\'s tolerance (ctx.near): 101 N matches "half", 104 N matches nothing', TA.check(it, {}, 101, null, CTX).signature === 'half' && TA.check(it, {}, 104, null, CTX).signature === undefined);
  check('an unrecognised wrong answer has no signature', TA.check(it, {}, 300, null, CTX).signature === undefined && !TA.check(it, {}, 300, null, CTX).ok);
  const always = NUM(200, { signatures: [{ id: 'always', when: () => true, feedback: 'x' }], feedback: { correct: 'Right.', incorrect: 'Not quite.' } });
  check('a correct answer never matches a signature, even one whose condition holds', TA.check(always, {}, 200, null, CTX).ok && TA.check(always, {}, 200, null, CTX).signature === undefined && TA.check(always, {}, 200, null, CTX).feedback === 'Right.');
  check('general feedback is used when no signature matched', TA.check(NUM(200, { feedback: { correct: 'Right.', incorrect: 'Not quite.' } }), {}, 300, null, CTX).feedback === 'Not quite.');
});

testCase('Other item types: choice, multi-choice, order, diagram, model task, prediction, completion, explain', () => {
  const b5 = W.item('B1.q5');
  const c1 = TA.check(b5, {}, 'a', null, CTX), c2 = TA.check(b5, {}, 'b', null, CTX), c3 = TA.check(b5, {}, 'c', null, CTX);
  check('choice: the correct option is right; a wrong option is wrong and passes on its misconception tag', c1.ok && !c2.ok && c2.misconception === 'mis.alpha' && !c3.ok && c3.misconception === undefined);
  check('choice: no option or an unknown option is invalid', TA.check(b5, {}, undefined, null, CTX).invalid === 'missing' && TA.check(b5, {}, 'z', null, CTX).invalid === 'unknown-option');
  const mc = { id: 'X1.q3', type: 'multi-choice', level: 1, concepts: ['alpha'], options: [{ id: 'a', text: 'a', correct: true }, { id: 'b', text: 'b', correct: true }, { id: 'c', text: 'c', correct: false, misconception: 'mis.alpha', feedback: 'no c' }] };
  const m1 = TA.check(mc, {}, ['b', 'a'], null, CTX), m2 = TA.check(mc, {}, ['a', 'c'], null, CTX);
  check('multi-choice: exactly the correct set is right; a missing or extra option is wrong, with its tag', m1.ok && !m2.ok && same(m2.missing, ['b']) && same(m2.extra, ['c']) && m2.misconception === 'mis.alpha');
  check('multi-choice: an empty, duplicated or unknown selection is invalid', TA.check(mc, {}, [], null, CTX).valid === false && TA.check(mc, {}, ['a', 'a'], null, CTX).valid === false && TA.check(mc, {}, ['q'], null, CTX).valid === false);
  const ord = { id: 'X1.q4', type: 'order', level: 2, concepts: ['alpha'], steps: [{ id: 's1', text: '1' }, { id: 's2', text: '2' }, { id: 's3', text: '3' }] };
  const o2 = TA.check(ord, {}, ['s1', 's3', 's2'], null, CTX);
  check('order: only the exact sequence is right, and each position is reported', TA.check(ord, {}, ['s1', 's2', 's3'], null, CTX).ok && !o2.ok && same(o2.positions.map((x) => x.ok), [true, false, false]));
  check('order: an answer that is not a permutation of the steps is invalid', TA.check(ord, {}, ['s1', 's1', 's2'], null, CTX).valid === false && TA.check(ord, {}, ['s1', 's2'], null, CTX).valid === false);
  const dg = { id: 'X1.q5', type: 'diagram', level: 2, concepts: ['alpha'], diagram: [{ on: 'block', kind: 'weight', direction: 'down' }, { on: 'block', kind: 'normal', direction: 'up' }, { on: 'block', kind: 'tension', direction: 'any', at: 'A' }] };
  const good = [{ on: 'block', kind: 'normal', direction: 'up' }, { on: 'block', kind: 'weight', direction: 'down' }, { on: 'block', kind: 'tension', direction: 'left', at: 'A' }];
  const d2 = TA.check(dg, {}, [{ on: 'block', kind: 'weight', direction: 'up' }, { on: 'block', kind: 'friction', direction: 'left' }], null, CTX);
  check('diagram: the required set in any order is right ("any" leaves a direction open)', TA.check(dg, {}, good, null, CTX).ok);
  check('diagram: missing, extra and wrong-direction forces are each reported', !d2.ok && d2.missing.length === 2 && d2.extra.length === 1 && d2.wrongDirection.length === 1);
  check('diagram: a malformed force is invalid', TA.check(dg, {}, [{ on: 'block', kind: 'weight', direction: 'sideways' }], null, CTX).valid === false);
  const mt = W.item('C1.q1');
  check('model task: right only when every criterion passes on the visible model and result', TA.check(mt, {}, { model: {}, result: { ok: true } }, null, CTX).ok && !TA.check(mt, {}, { model: {}, result: { ok: false } }, null, CTX).ok);
  const throwing = Object.assign({}, mt, { criteria: [{ id: 'x', label: 'x', test: () => { throw new Error('mechanism'); } }] });
  check('model task: a criterion that throws counts as failed, and a missing model is invalid', !TA.check(throwing, {}, { model: {}, result: {} }, null, CTX).ok && TA.check(mt, {}, {}, null, CTX).valid === false);
  const q1 = TC.item('F1.q1');
  const p1 = TA.check(q1, {}, 'million', null, CTX), p2 = TA.check(q1, {}, 'thousand', null, CTX);
  check('prediction (F1.q1): compared with the outcome computed from TrussPhysics, and marked practice-only', p1.ok && p1.observed === 'million' && !p2.ok && p2.practiceOnly === true);
  const np = { id: 'X1.q6', type: 'prediction', level: 1, concepts: ['alpha'], outcome: { value: 9.81, kind: 'acceleration' } };
  check('a numeric prediction is compared with its { value, kind } outcome', TA.check(np, {}, 9.8, null, CTX).ok && !TA.check(np, {}, 12, null, CTX).ok);
  const cp = { id: 'X1.q7', type: 'completion', level: 3, concepts: ['alpha'], blanks: [
    { id: 'F', sign: 'signed', unit: { kind: 'force', display: 'kN' }, answer: (p) => ({ value: p.F, kind: 'force' }) },
    { id: 'A', sign: 'magnitude', unit: { kind: 'area', display: 'mm²' }, answer: () => ({ value: 4e-4, kind: 'area' }) }] };
  const k1 = TA.check(cp, { F: -5000 }, { F: -5, A: 400 }, null, CTX), k2 = TA.check(cp, { F: -5000 }, { F: 5, A: 400 }, null, CTX);
  check('completion: every blank is checked by the numeric rule in its own unit; one wrong blank makes the answer wrong', k1.ok && k1.blanks.F.ok && k1.blanks.A.ok && !k2.ok && k2.blanks.F.signOk === false);
  check('completion: an empty blank makes the answer invalid', TA.check(cp, { F: -5000 }, { F: -5 }, null, CTX).valid === false);
  const ex = TA.check(W.item('A1.q11'), {}, 'my explanation', null, CTX);
  check('explain: never scored (ok null, scored false), and the expert explanation is returned for comparison', ex.ok === null && ex.scored === false && ex.expert === 'Because.');
});

/* =====================================================================
 * Sittings (§9.4.1)
 * ===================================================================== */
testCase('Sittings: identity, slots and seeds', () => {
  let r = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 1234);
  check('the first check sitting of A1 is A1:check:1, open, with its start time and seed', r.sittingId === 'A1:check:1' && r.progress.sittings['A1:check:1'].status === 'open' && r.progress.sittings['A1:check:1'].startedAt === T0 && r.progress.sittings['A1:check:1'].seed === 1234);
  const s1 = r.progress.sittings['A1:check:1'];
  check('one slot per item of the check, in order, unanswered', same(s1.slots.map((s) => s.item), W.unit('A1').check.items) && s1.slots.every((s) => s.answered === null && s.ok === null));
  const r2 = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0 + 5, 1234);
  check('slot seeds are drawn in order from rng(seed): the same seed gives the same slot seeds, and they differ from one another', same(s1.slots.map((s) => s.seed), r2.progress.sittings['A1:check:1'].slots.map((s) => s.seed)) && new Set(s1.slots.map((s) => s.seed)).size === s1.slots.length);
  const r3 = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 1235);
  check('another sitting seed gives other slot seeds', !same(s1.slots.map((s) => s.seed), r3.progress.sittings['A1:check:1'].slots.map((s) => s.seed)));
  const first = r.progress;
  r = TA.startSitting(r.progress, { unit: 'A1', kind: 'test-out' }, W, null, T0 + 10, 1);
  r = TA.startSitting(r.progress, { unit: 'B1', kind: 'check' }, W, null, T0 + 20, 2);
  r = TA.startSitting(r.progress, { unit: 'A1', kind: 'check' }, W, null, T0 + 30, 3);
  const S = r.progress.sittings;
  check('a second check sitting of A1 is A1:check:2 (ids are deterministic: no clock, no randomness)', r.sittingId === 'A1:check:2');
  check('starting it abandons the open A1 check sitting only; the A1 test-out and the B1 check stay open', S['A1:check:1'].status === 'abandoned' && S['A1:check:1'].closedAt === T0 + 30 && S['A1:test-out:1'].status === 'open' && S['B1:check:1'].status === 'open');
  check('at most one open sitting per unit and kind', Object.keys(S).filter((id) => S[id].unit === 'A1' && S[id].kind === 'check' && S[id].status === 'open').length === 1);
  check('the counters record the last number used per unit and kind', same(r.progress.sittingCounters, { 'A1:check': 2, 'A1:test-out': 1, 'B1:check': 1 }));
  check('startSitting does not change the progress record it was given', first.sittings['A1:check:1'].status === 'open' && first.sittingCounters['A1:check'] === 1);
  // A damaged or dropped counter never reissues an id; neither does trimming.
  const dmg = JSON.parse(JSON.stringify(r.progress));
  dmg.sittingCounters['A1:check'] = 0;
  check('a damaged counter (0) never reissues an existing id: the next is A1:check:3', TA.startSitting(dmg, { unit: 'A1', kind: 'check' }, W, null, T0 + 40, 4).sittingId === 'A1:check:3');
  delete dmg.sittingCounters['A1:check'];
  check('a dropped counter never reissues an existing id either', TA.startSitting(dmg, { unit: 'A1', kind: 'check' }, W, null, T0 + 40, 4).sittingId === 'A1:check:3');
  const trimmed = JSON.parse(JSON.stringify(r.progress));
  delete trimmed.sittings['A1:check:1']; delete trimmed.sittings['A1:check:2'];
  check('after the sitting records are trimmed, the counter alone prevents reuse: A1:check:3', TA.startSitting(trimmed, { unit: 'A1', kind: 'check' }, W, null, T0 + 40, 4).sittingId === 'A1:check:3');
  check('invalid starts throw: unknown unit, unknown kind, no seed, no time, an extension that is not ready, a legacy unit\'s check', throws(() => TA.startSitting(null, { unit: 'Z9', kind: 'check' }, W, null, T0, 1), RangeError)
    && throws(() => TA.startSitting(null, { unit: 'A1', kind: 'quiz' }, W, null, T0, 1), TypeError) && throws(() => TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0), TypeError)
    && throws(() => TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, undefined, 1), TypeError) && throws(() => TA.startSitting(null, { unit: 'A2', kind: 'extension-check' }, W, null, T0, 1), RangeError)
    && throws(() => TA.startSitting(null, { unit: 'L9', kind: 'check' }, W, null, T0, 1), RangeError) && throws(() => TA.startSitting(null, { unit: 'A1', kind: 'legacy-check' }, W, null, T0, 1), RangeError));
  // Slots reproduce their items: the slot seed regenerates the same instance, also after a JSON round trip.
  const f = TA.startSitting(null, { unit: 'F1', kind: 'check' }, TC, null, T0, 99);
  const reread = JSON.parse(JSON.stringify(f.progress));
  const slots = f.progress.sittings[f.sittingId].slots;
  check('slot seeds regenerate the same item instances, also after the record is written and re-read', slots.every((sl, i) => same(TA.generate(TC.item(sl.item), sl.seed), TA.generate(TC.item(reread.sittings[f.sittingId].slots[i].item), reread.sittings[f.sittingId].slots[i].seed))));
  // Option order follows the slot seed, so a new sitting presents the options of a fixed item in a new order.
  const orderIn = (seed) => { const x = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, seed); return x.progress.sittings[x.sittingId].slots.map((sl) => TA.optionOrder(W.item(sl.item), sl.seed).join('')).join('|'); };
  check('option order follows the slot seed: the same sitting seed repeats it, another sitting seed changes it', orderIn(5) === orderIn(5) && orderIn(5) !== orderIn(6));
});

testCase('Sittings: first submission per slot, no feedback before closing, phone alternatives', () => {
  let r = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 7);
  const sid = r.sittingId, seed0 = r.progress.sittings[sid].slots[0].seed;
  let p = TA.recordAttempt(r.progress, { item: 'A1.q1', sittingId: sid, seed: seed0, ok: false, hints: 0 }, W, null, T0 + 1000);
  p = TA.recordAttempt(p, { item: 'A1.q1', sittingId: sid, ok: true, hints: 0 }, W, null, T0 + 2000);
  const slot = p.sittings[sid].slots[0];
  const recs = p.concepts.alpha.attempts;
  check('only the first submission counts: the slot keeps the first verdict (wrong), and the later correct one changes nothing in it', slot.answered === 'A1.q1' && slot.ok === false && slot.level === 3);
  check('both submissions are recorded on the concept, the first with first: true, the later with first: false, both via unit', recs.length === 2 && recs[0].first === true && recs[1].first === false && recs.every((x) => x.via === 'unit' && x.sittingId === sid && x.seed === seed0));
  const view = TA.sittingView(p, sid);
  check('no correctness feedback before the sitting closes: the view of an open check shows which slots are answered, never whether they were right', view.status === 'open' && view.slots[0].answered === true && !('ok' in view.slots[0]) && !('signature' in view.slots[0]) && view.outcome === undefined);
  check('a different seed, another sitting\'s item, or a via other than the sitting\'s is refused', throws(() => TA.recordAttempt(p, { item: 'A1.q2', sittingId: sid, seed: 1, ok: true }, W, null, T0), RangeError)
    && throws(() => TA.recordAttempt(p, { item: 'B1.q1', sittingId: sid, ok: true }, W, null, T0), RangeError) && throws(() => TA.recordAttempt(p, { item: 'A1.q2', sittingId: sid, ok: true, via: 'practice' }, W, null, T0), RangeError));
  p = answerAll(p, sid, W, [false, true, true, true, true, true], T0 + 3000);
  const closed = TA.closeSitting(p, sid, W, null, T0 + 9000);
  const v2 = TA.sittingView(closed.progress, sid);
  check('after closing, the view shows each slot\'s first verdict and the outcome', v2.status === 'completed' && v2.slots[0].ok === false && v2.slots[1].ok === true && same(v2.outcome, closed.outcome));
  check('recording into a closed sitting is refused', throws(() => TA.recordAttempt(closed.progress, { item: 'A1.q2', sittingId: sid, ok: true }, W, null, T0 + 10000), RangeError));
  // A model task and its phone alternative fill one slot (SP7).
  r = TA.startSitting(null, { unit: 'C1', kind: 'check' }, W, null, T0, 8);
  const cs = r.progress.sittings[r.sittingId];
  check('a model task\'s slot names its phone alternative', cs.slots[0].item === 'C1.q1' && cs.slots[0].alt === 'C1.q2' && cs.slots[1].alt === null);
  p = TA.recordAttempt(r.progress, { item: 'C1.q2', sittingId: r.sittingId, ok: true }, W, null, T0 + 1);
  p = TA.recordAttempt(p, { item: 'C1.q1', sittingId: r.sittingId, ok: false }, W, null, T0 + 2);
  check('answering the phone alternative fills the slot; the model task answered afterwards is a later submission that changes nothing', p.sittings[r.sittingId].slots[0].answered === 'C1.q2' && p.sittings[r.sittingId].slots[0].ok === true && p.concepts.eps.attempts[1].first === false);
  p = answerAll(p, r.sittingId, W, [true, true, true, true], T0 + 10, [{ item: 'C1.q2' }]);
  check('either route completes the check: the phone route demonstrates eps', same(TA.closeSitting(p, r.sittingId, W, null, T0 + 100).outcome, { demonstrated: ['eps'], passed: true }));
});

testCase('Sittings: completion, abandonment, resumption and trimming', () => {
  let r = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 7);
  let p = answerAll(r.progress, r.sittingId, W, [true, true, true], T0 + 1000);
  let c = TA.closeSitting(p, r.sittingId, W, null, T0 + 5000);
  check('closing with unanswered slots abandons the sitting: outcome null, nothing demonstrated', c.outcome === null && c.progress.sittings[r.sittingId].status === 'abandoned' && st(c.progress, 'alpha') === 'practised');
  check('an abandoned sitting reveals no results, so leaving a check never shows its answers', !('ok' in TA.sittingView(c.progress, r.sittingId).slots[0]));
  check('the answers of an abandoned sitting stay as unit attempts on the primary concepts (practised)', c.progress.concepts.alpha.attempts.length === 3 && c.progress.concepts.alpha.attempts.every((x) => x.via === 'unit'));
  check('closing an abandoned sitting again changes nothing', same(TA.closeSitting(c.progress, r.sittingId, W, null, T0 + 6000).progress, c.progress));
  p = TA.abandonSitting(answerAll(TA.startSitting(null, { unit: 'B1', kind: 'check' }, W, null, T0, 3).progress, 'B1:check:1', W, [true, true, true, true, true, true], T0 + 1000), 'B1:check:1', T0 + 9000);
  check('abandonSitting ("Start again", "Leave the check"): abandoned even when every slot was answered, never evaluated, no dependent evidence', p.sittings['B1:check:1'].status === 'abandoned' && st(p, 'gamma') === 'practised' && !p.concepts.alpha && TA.closeSitting(p, 'B1:check:1', W, null, T0 + 9001).outcome === null);
  // Resumption: an open sitting written and re-read continues exactly as before.
  r = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 11);
  p = answerAll(r.progress, r.sittingId, W, [true, true, true], T0 + 1000);
  const resumed = JSON.parse(JSON.stringify(p));
  const finish = (q) => { const s = q.sittings[r.sittingId]; [3, 4, 5].forEach((i) => { q = TA.recordAttempt(q, { item: s.slots[i].item, sittingId: r.sittingId, ok: true }, W, null, T0 + 7000 + i); }); return TA.closeSitting(q, r.sittingId, W, null, T0 + 9000); };
  check('an open sitting resumes after a re-read from storage, with the same slots and seeds and the same result', same(finish(resumed), finish(p)) && finish(resumed).outcome.passed === true);
  c = TA.closeSitting(answerAll(r.progress, r.sittingId, W, [true, true, true, true, true, true], T0 + 1000), r.sittingId, W, null, T0 + 9000);
  const again = TA.closeSitting(c.progress, r.sittingId, W, null, T0 + 99999);
  check('a completed sitting is evaluated once: closing it again returns the stored outcome and changes nothing', same(again.outcome, c.outcome) && same(again.progress, c.progress));
  // Trimming: every open sitting kept, plus maxClosedSittingsKept closed per unit and kind.
  p = null;
  [1, 2, 3].forEach((k) => { p = sit(p, W, 'A1', 'check', [true, false, false, false, false, true], T0 + k * DAY, k).progress; });
  p = TA.startSitting(p, { unit: 'A1', kind: 'check' }, W, null, T0 + 4 * DAY, 4).progress;
  check('trimming keeps the open sitting and the most recent closed one (default 1)', same(Object.keys(p.sittings).sort(), ['A1:check:3', 'A1:check:4']) && p.sittings['A1:check:4'].status === 'open');
  let q = null;
  [1, 2, 3].forEach((k) => { q = sit(q, W, 'A1', 'check', [true, false, false, false, false, true], T0 + k * DAY, k, { maxClosedSittingsKept: 2 }).progress; });
  check('maxClosedSittingsKept 2 keeps the two most recent closed sittings', same(Object.keys(q.sittings).sort(), ['A1:check:2', 'A1:check:3']));
  // A sitting is evaluated from its slots even when the concept's attempt list has been trimmed by other evidence.
  r = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 21);
  p = answerAll(r.progress, r.sittingId, W, [true, true, true], T0 + 1000);
  for (let i = 0; i < 12; i++) p = practice(p, 'A1.q12', i % 2 === 0, T0 + 2000 + i);
  p = answerAll(p, r.sittingId, W, [true, true, true, true, true, true], T0 + 5000);
  check('more than maxAttemptsKept practice attempts while the sitting is open: the sitting is still evaluated from its slots', p.concepts.alpha.attempts.length === 8 && same(TA.closeSitting(p, r.sittingId, W, null, T0 + 9000).outcome.demonstrated, ['alpha', 'beta']));
});

/* =====================================================================
 * Demonstration (§9.4.1, §9.5)
 * ===================================================================== */
testCase('Demonstration: share, level, first submission, one sitting', () => {
  // A1's alpha has five slots: q1 (level 3) and q2–q5 (level 2); beta one slot q6 (level 1).
  let x = sit(null, W, 'A1', 'check', [true, true, true, true, false, true], T0, 7);
  check('exactly 80 % (4 of 5) with a correct level-3 slot demonstrates alpha', x.outcome.demonstrated.indexOf('alpha') >= 0 && st(x.progress, 'alpha') === 'demonstrated');
  check('... and sets demonstratedAt (the closing time), demonstratedIn (the sitting) and the review schedule', x.progress.concepts.alpha.demonstratedAt === T0 + 3600000 && x.progress.concepts.alpha.demonstratedIn === 'A1:check:1' && same(x.progress.concepts.alpha.review, { step: 0, lastReviewAt: T0 + 3600000, due: T0 + 3600000 + DAY }));
  x = sit(null, W, 'A1', 'check', [true, true, true, false, false, true], T0, 7);
  check('just below (3 of 5, 60 %) does not demonstrate alpha; beta, judged on its own slot, is demonstrated', x.outcome.demonstrated.indexOf('alpha') < 0 && st(x.progress, 'alpha') !== 'demonstrated' && x.outcome.demonstrated.indexOf('beta') >= 0 && x.outcome.passed === false);
  x = sit(null, W, 'A1', 'check', [false, true, true, true, true, true], T0, 7);
  check('4 of 5 correct without a correct level-3 slot does not demonstrate alpha (required level 3)', x.outcome.demonstrated.indexOf('alpha') < 0);
  const hint = sit(null, W, 'A1', 'check', [true, true, true, true, true, true], T0, 7, null, [null, null, null, null, null, null]);
  check('a fully correct sitting passes and demonstrates both concepts', same(hint.outcome, { demonstrated: ['alpha', 'beta'], passed: true }));
  // The final hint: A1's check has no hinted item, so a variant of A1 lists A1.q12 (two hints) in place of A1.q2.
  const Wh = Object.assign({}, W, { unit: (id) => (id === 'A1' ? Object.assign({}, W.unit('A1'), { check: { items: ['A1.q1', 'A1.q12', 'A1.q3', 'A1.q4', 'A1.q5', 'A1.q6'] } }) : W.unit(id)) });
  x = sit(null, Wh, 'A1', 'check', [true, true, true, true, false, true], T0, 7, null, [null, { attempt: { hints: 2 } }]);
  check('a correct answer given after the final hint is not counted correct: 3 of 5, not demonstrated', x.outcome.demonstrated.indexOf('alpha') < 0 && x.progress.sittings['A1:check:1'].slots[1].finalHint === true);
  x = sit(null, Wh, 'A1', 'check', [true, true, true, true, false, true], T0, 7, null, [null, { attempt: { hints: 1 } }]);
  check('an earlier hint does not make the answer ineligible: 4 of 5, demonstrated', x.outcome.demonstrated.indexOf('alpha') >= 0 && x.progress.sittings['A1:check:1'].slots[1].finalHint === false);
  check('finalHint is derived from the hints shown and cannot be claimed otherwise', throws(() => TA.recordAttempt(null, { item: 'A1.q12', sittingId: null, seed: 1, ok: true, hints: 2, finalHint: false, via: 'practice' }, W, null, T0), RangeError) && throws(() => TA.recordAttempt(null, { item: 'A1.q12', seed: 1, ok: true, hints: 3, via: 'practice' }, W, null, T0), RangeError));
  // Sittings are never combined.
  let p = sit(null, W, 'A2', 'check', [true, true, false, false], T0, 1).progress;
  p = sit(p, W, 'A2', 'check', [false, false, true, true], T0 + DAY, 2).progress;
  check('two sittings of 50 % each never demonstrate a concept, though together they answered every item correctly', st(p, 'zeta') !== 'demonstrated');
  // An abandoned sitting answered the level-3 slot correctly; a completed one reached 80 % without it.
  const ab = TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 5);
  p = TA.recordAttempt(ab.progress, { item: 'A1.q1', sittingId: ab.sittingId, ok: true }, W, null, T0 + 1);
  p = sit(p, W, 'A1', 'check', [false, true, true, true, true, true], T0 + 10, 6).progress;
  check('evidence from different sittings is never combined: a correct level-3 answer in an abandoned sitting does not complete a later sitting', st(p, 'alpha') !== 'demonstrated' && p.sittings['A1:check:1'] === undefined);
  // Different concepts of one unit may be demonstrated in different sittings.
  p = sit(null, W, 'A1', 'check', [false, false, false, false, false, true], T0, 1).progress;
  p = sit(p, W, 'A1', 'check', [true, true, true, true, true, false], T0 + DAY, 2).progress;
  check('different concepts of one unit demonstrated in different sittings: beta in the first, alpha in the second; the unit is complete', p.concepts.beta.demonstratedIn === 'A1:check:1' && p.concepts.alpha.demonstratedIn === 'A1:check:2' && TA.unitStatus(p, 'A1', W) === 'complete');
  check('a later sitting never moves an earlier demonstration (time and sitting kept)', p.concepts.beta.demonstratedAt === T0 + 3600000);
});

testCase('Demonstration: required level and configurable thresholds (DEC-10)', () => {
  check('requiredLevel = min(demonstratedMinLevel, highest objective level): alpha 3, beta 1 (recognition only)', TA.requiredLevel(W.unit('A1'), 'alpha') === 3 && TA.requiredLevel(W.unit('A1'), 'beta') === 1);
  check('requiredLevel: a concept without an objective needs demonstratedMinLevel; extension objectives count only for the extension check', TA.requiredLevel(W.unit('A1'), 'nothing') === 3 && TA.requiredLevel(W.unit('A1'), 'delta', null, { extension: true }) === 3 && TA.requiredLevel(W.unit('A1'), 'delta') === 3);
  let x = sit(null, W, 'A1', 'check', [true, true, true, false, false, true], T0, 7, { demonstratedMinShare: 0.6 });
  check('override demonstratedMinShare 0.6: 3 of 5 now demonstrates alpha', x.outcome.demonstrated.indexOf('alpha') >= 0);
  x = sit(null, W, 'A1', 'check', [false, true, true, true, true, true], T0, 7, { demonstratedMinLevel: 2 });
  check('override demonstratedMinLevel 2: 4 of 5 with only level-2 slots correct now demonstrates alpha', x.outcome.demonstrated.indexOf('alpha') >= 0 && TA.requiredLevel(W.unit('A1'), 'alpha', { demonstratedMinLevel: 2 }) === 2);
  x = sit(null, W, 'A1', 'check', [true, true, true, true, false, true], T0, 7, { demonstratedMinShare: 0.81 });
  check('override demonstratedMinShare 0.81: 4 of 5 no longer demonstrates alpha', x.outcome.demonstrated.indexOf('alpha') < 0);
});

testCase('Test-out, extension check and legacy check (§9.4.1)', () => {
  // A1's test-out: A1.q1 (alpha, 3), A1.q2 (alpha, 2), A1.q6 (beta, 1), A1.q13 (alpha and beta, 2).
  let x = sit(null, W, 'A1', 'test-out', [true, true, true, true], T0, 3);
  check('a test-out that demonstrates every concept gives the unit tested-out, with no prerequisite needed', x.outcome.passed && TA.unitStatus(x.progress, 'A1', W) === 'tested-out' && x.progress.units.A1.since === T0 + 3600000);
  check('... and its concepts are demonstrated by the test-out sitting, recorded via test-out', x.progress.concepts.alpha.demonstratedIn === 'A1:test-out:1' && x.progress.concepts.alpha.attempts.every((r) => r.via === 'test-out'));
  check('a slot whose item tests two concepts counts towards both (A1.q13: alpha and beta)', x.progress.concepts.beta.attempts.length === 2);
  x = sit(null, W, 'A1', 'test-out', [false, true, true, true], T0, 3);
  check('a partial test-out demonstrates only its passing concepts (beta), and leaves the unit status unchanged', same(x.outcome.demonstrated, ['beta']) && !x.outcome.passed && TA.unitStatus(x.progress, 'A1', W) === 'in-progress' && x.progress.units.A1 === undefined);
  x = sit(null, W, 'A1', 'test-out', [false, false, false, false], T0, 3);
  check('a failed test-out changes nothing else: no concept demonstrated, no status; the learner takes the unit normally', x.outcome.demonstrated.length === 0 && x.progress.units.A1 === undefined && sit(x.progress, W, 'A1', 'check', [true, true, true, true, true, true], T0 + DAY, 4).outcome.passed);
  x = sit(null, W, 'B1', 'test-out', [true, true, true, true, true, true], T0, 3);
  check('a unit without testOut tests out over its check items, and nothing is locked behind prerequisites', x.outcome.passed && TA.unitStatus(x.progress, 'B1', W) === 'tested-out' && TA.unitStatus(x.progress, 'A1', W) !== 'complete');
  let p = sit(null, W, 'A1', 'check', [true, true, true, true, true, true], T0, 1).progress;
  p = sit(p, W, 'A1', 'test-out', [true, true, true, true], T0 + DAY, 2).progress;
  check('a test-out after completion keeps the evidence-based status complete', TA.unitStatus(p, 'A1', W) === 'complete' && p.units.A1.status === 'complete');
  x = sit(null, W, 'A1', 'extension-check', [true, true], T0, 3);
  check('an extension-check demonstrates only the extension\'s concepts and never changes the unit status', same(x.outcome, { demonstrated: ['delta'], passed: true }) && x.progress.units.A1 === undefined && TA.unitStatus(x.progress, 'A1', W) === 'in-progress' && st(x.progress, 'alpha') === 'not-started');
  x = sit(null, W, 'A1', 'extension-check', [true, false], T0, 3);
  check('an extension check needs a correct item at the extension objective\'s level (3): A1.q8 wrong, delta not demonstrated', x.outcome.demonstrated.length === 0);
  x = sit(null, W, 'L9', 'legacy-check', [true, true], T0, 3);
  check('a legacy-check sitting passes when every slot is correct first time, and never demonstrates a concept', same(x.outcome, { demonstrated: [], passed: true }) && st(x.progress, 'alpha') !== 'demonstrated' && x.progress.concepts.alpha.attempts.every((r) => r.via === 'legacy'));
  check('a legacy-check sitting fails with one wrong slot', sit(null, W, 'L9', 'legacy-check', [true, false], T0, 3).outcome.passed === false);
  const lr = TA.startSitting(null, { unit: 'L9', kind: 'legacy-check' }, W, null, T0, 1);
  const lp = TA.recordAttempt(lr.progress, { item: 'L9.q1', sittingId: lr.sittingId, ok: false }, W, null, T0 + 1);
  check('a legacy-check sitting keeps the lessons\' immediate feedback: its view shows results while open', TA.sittingView(lp, lr.sittingId).slots[0].ok === false);
  // Changed on purpose in milestone 2.8, which applies the legacy rule of §9.7 (2.4 left the status unchanged).
  check('a passed legacy-check sitting makes the legacy unit complete (milestone 2.8; §9.7), and still demonstrates nothing', TA.unitStatus(x.progress, 'L9', W) === 'complete' && x.outcome.demonstrated.length === 0);
});

/* =====================================================================
 * Attribution (§9.4.3)
 * ===================================================================== */
testCase('Attribution: primary concepts, uses and signatures', () => {
  let p = practice(null, 'B1.q1', true, T0);
  check('a practice answer is recorded on the item\'s primary concepts only (gamma), never on a uses concept (alpha)', Object.keys(p.concepts).join() === 'gamma' && p.concepts.gamma.attempts[0].via === 'practice');
  p = practice(null, 'A1.q13', true, T0);
  check('an item with two primary concepts gives each a record', same(Object.keys(p.concepts).sort(), ['alpha', 'beta']));
  p = practice(null, 'A1.q14', true, T0);
  check('a concept only mentioned in the prompt text (beta, gamma) receives nothing', same(Object.keys(p.concepts), ['alpha']));
  check('the record follows architecture §9.4.2: item, sittingId, at, seed, ok, first, hints, finalHint, level (copied from the item), via', same(Object.keys(p.concepts.alpha.attempts[0]), ['item', 'sittingId', 'at', 'seed', 'ok', 'first', 'hints', 'finalHint', 'level', 'via']) && p.concepts.alpha.attempts[0].level === 2 && p.concepts.alpha.attempts[0].at === T0);
  // B1's check: q1–q3 and q7 correct-or-not use alpha; q4 numeric with signatures; q5 option tagged with mis.alpha.
  const base = demonstratedA1(T0); // alpha demonstrated at T0 + 1 h
  const t = T0 + 5 * DAY;
  let x = sit(base, W, 'B1', 'check', [true, true, false, true, true, true], t, 3);
  const dep = x.progress.concepts.alpha.attempts.filter((r) => r.via === 'dependent');
  check('a completed later-unit sitting gives a uses concept one dependent record per correct slot whose item uses it', dep.length === 5 && dep.every((r) => r.ok && r.first && r.sittingId === 'B1:check:1' && r.at === t + 3600000));
  check('a wrong answer with no identified cause gives the uses concept nothing (B1.q3 wrong, no signature or tag)', !dep.some((r) => r.item === 'B1.q3'));
  x = sit(base, W, 'B1', 'check', [true, true, true, false, false, false], t, 3, null, [null, null, null, { attempt: { signature: 'alpha-slip' } }, { attempt: { misconception: 'mis.alpha' } }, { attempt: { misconception: 'mis.gamma' } }]);
  const dep2 = x.progress.concepts.alpha.attempts.filter((r) => r.via === 'dependent');
  check('a wrong answer whose signature names the uses concept gives it a failed dependent record with the signature', dep2.some((r) => r.item === 'B1.q4' && r.ok === false && r.signature === 'alpha-slip'));
  check('a wrong option tagged with a misconception of the uses concept gives it a failed dependent record with the misconception', dep2.some((r) => r.item === 'B1.q5' && r.ok === false && r.misconception === 'mis.alpha'));
  check('a wrong option tagged with a misconception of another concept gives the uses concept nothing', !dep2.some((r) => r.item === 'B1.q6'));
  const g4 = x.progress.concepts.gamma.attempts.find((r) => r.item === 'B1.q4');
  check('the primary record of a signature that names a uses concept does not carry it (it belongs to alpha)', g4.signature === undefined && g4.ok === false);
  x = sit(base, W, 'B1', 'check', [true, true, true, false, true, true], t, 3, null, [null, null, null, { attempt: { signature: 'gamma-slip' } }]);
  check('a signature naming the primary concept is added to the primary record, and gives the uses concept nothing', x.progress.concepts.gamma.attempts.find((r) => r.item === 'B1.q4').signature === 'gamma-slip' && !x.progress.concepts.alpha.attempts.some((r) => r.item === 'B1.q4'));
  // The final hint, later submissions, abandoned sittings and practice give uses concepts nothing.
  const Wq7 = Object.assign({}, W, { unit: (id) => (id === 'B1' ? Object.assign({}, W.unit('B1'), { check: { items: ['B1.q7', 'B1.q2', 'B1.q3', 'B1.q4', 'B1.q5', 'B1.q6'] } }) : W.unit(id)) });
  x = sit(base, Wq7, 'B1', 'check', [true, false, false, false, false, false], t, 3, null, [{ attempt: { hints: 1 } }]);
  check('a correct first submission after the final hint gives the uses concept nothing', !x.progress.concepts.alpha.attempts.some((r) => r.via === 'dependent'));
  let s = TA.startSitting(base, { unit: 'B1', kind: 'check' }, W, null, t, 3);
  let q = TA.recordAttempt(s.progress, { item: 'B1.q1', sittingId: s.sittingId, ok: false }, W, null, t + 1);
  q = TA.recordAttempt(q, { item: 'B1.q1', sittingId: s.sittingId, ok: true }, W, null, t + 2);
  q = answerAll(q, s.sittingId, W, [false, false, false, false, false, false], t + 3);
  q = TA.closeSitting(q, s.sittingId, W, null, t + 9).progress;
  check('a later correct submission in the sitting gives the uses concept nothing (only the slot\'s first counts)', !q.concepts.alpha.attempts.some((r) => r.via === 'dependent'));
  s = TA.startSitting(base, { unit: 'B1', kind: 'check' }, W, null, t, 3);
  q = TA.abandonSitting(answerAll(s.progress, s.sittingId, W, [true, true, true, true, true, true], t + 1), s.sittingId, t + 9);
  check('an abandoned sitting gives the uses concept nothing', !q.concepts.alpha.attempts.some((r) => r.via === 'dependent'));
  q = practice(base, 'B1.q1', true, t);
  check('a practice answer gives the uses concept nothing', !q.concepts.alpha.attempts.some((r) => r.via !== 'unit'));
  check('a correct answer never carries a signature or misconception', throws(() => practice(null, 'B1.q4', true, T0, { signature: 'alpha-slip' }), RangeError) && throws(() => practice(null, 'B1.q5', true, T0, { misconception: 'mis.alpha' }), RangeError));
  check('a signature the item does not have is refused', throws(() => practice(null, 'B1.q4', false, T0, { signature: 'nope' }), RangeError));
});

/* =====================================================================
 * The evidence-source table (§9.4.4): one named check per row
 * ===================================================================== */
testCase('Evidence-source table (§9.4.4)', () => {
  const late = ALPHA_AT + 10 * DAY;
  // unit
  let p = demonstratedA1(T0);
  check('[unit] a completed check sitting of the teaching unit establishes demonstrated', st(p, 'alpha') === 'demonstrated');
  p = sit(p, W, 'A1', 'check', [true, true, true, true, true, true], late, 9).progress;
  check('[unit] cannot establish mastered: a later check sitting of the same unit, past the delay, leaves alpha demonstrated', st(p, 'alpha') === 'demonstrated');
  const tagged = TA.startSitting(demonstratedA1(T0), { unit: 'A1', kind: 'check' }, W, null, late, 2);
  p = TA.recordAttempt(tagged.progress, { item: 'A1.q1', sittingId: tagged.sittingId, ok: false, misconception: 'mis.alpha' }, W, null, late + 1);
  check('[unit] can set needs reinforcement: a wrong unit answer tagged with alpha\'s misconception flags the demonstrated concept', p.concepts.alpha.reinforce === true);
  // test-out
  p = sit(null, W, 'A1', 'test-out', [true, true, true, true], T0, 3).progress;
  check('[test-out] a completed test-out sitting establishes demonstrated', st(p, 'alpha') === 'demonstrated');
  p = sit(p, W, 'A1', 'test-out', [true, true, true, true], T0 + 10 * DAY, 4).progress;
  check('[test-out] cannot establish mastered: a later test-out past the delay leaves alpha demonstrated', st(p, 'alpha') === 'demonstrated');
  // review
  p = null;
  for (let i = 0; i < 10; i++) p = review(p, 'A1.q12', true, T0 + i * DAY);
  check('[review] counts towards practised but can never establish demonstrated: 10 correct reviews on an undemonstrated concept', st(p, 'alpha') === 'practised');
  p = review(demonstratedA1(T0), 'A1.q12', true, ALPHA_AT + 3 * DAY);
  check('[review] can establish mastered: a correct review at least 3 days after demonstration', st(p, 'alpha') === 'mastered');
  p = review(review(demonstratedA1(T0), 'A1.q12', false, ALPHA_AT + DAY), 'A1.q12', false, ALPHA_AT + 2 * DAY);
  check('[review] can set needs reinforcement: two failed reviews in a row', p.concepts.alpha.reinforce === true);
  // dependent
  p = null;
  for (let i = 0; i < 6; i++) p = sit(p, W, 'B1', 'check', [true, true, true, true, true, true], T0 + i * DAY, i + 1).progress;
  check('[dependent] counts towards practised but never establishes demonstrated, however many there are (six sittings)', st(p, 'alpha') === 'practised' && p.concepts.alpha.attempts.filter((r) => r.via === 'dependent').length === 8);
  p = sit(demonstratedA1(T0), W, 'B1', 'check', [true, true, true, true, true, true], ALPHA_AT + 3 * DAY - 3600000, 1).progress;
  check('[dependent] can establish mastered: correct dependent evidence at least 3 days after demonstration', st(p, 'alpha') === 'mastered');
  p = sit(demonstratedA1(T0), W, 'B1', 'check', [true, true, true, false, false, true], ALPHA_AT + DAY, 1, null, [null, null, null, { attempt: { signature: 'alpha-slip' } }, { attempt: {} }]).progress;
  check('[dependent] sets needs reinforcement only through failures attributed by a signature or tag: one attributed failure is not two in a row', p.concepts.alpha.reinforce === false);
  p = sit(demonstratedA1(T0), W, 'B1', 'check', [false, false, false, false, false, false], ALPHA_AT + DAY, 1, null, [null, null, null, { attempt: { signature: 'alpha-slip' } }, { attempt: { misconception: 'mis.alpha' } }]).progress;
  check('[dependent] two attributed failures in a row set needs reinforcement; the unattributed wrong answers gave nothing', p.concepts.alpha.reinforce === true && p.concepts.alpha.attempts.filter((r) => r.via === 'dependent').length === 2);
  // practice
  p = null;
  for (let i = 0; i < 20; i++) p = practice(p, 'A1.q12', true, T0 + i * DAY);
  check('[practice] counts towards practised but never establishes demonstrated (20 correct)', st(p, 'alpha') === 'practised');
  p = demonstratedA1(T0);
  for (let i = 0; i < 5; i++) p = practice(p, 'A1.q12', true, ALPHA_AT + (5 + i) * DAY);
  check('[practice] never establishes mastered: five correct practice answers after the delay', st(p, 'alpha') === 'demonstrated');
  p = practice(demonstratedA1(T0), 'A1.q2', false, ALPHA_AT + DAY);
  check('[practice] an untagged wrong practice answer does not set needs reinforcement', p.concepts.alpha.reinforce === false);
  p = practice(demonstratedA1(T0), 'A1.q2', false, ALPHA_AT + DAY, { misconception: 'mis.alpha' });
  check('[practice] a wrong practice answer tagged with the concept\'s misconception sets needs reinforcement', p.concepts.alpha.reinforce === true);
  // prediction
  p = demonstratedA1(T0);
  for (let i = 0; i < 6; i++) p = TA.recordAttempt(p, { item: 'A1.q10', sittingId: null, seed: i, ok: false, via: 'prediction', misconception: 'mis.alpha' }, W, null, ALPHA_AT + (4 + i) * DAY);
  check('[prediction] never establishes mastered and never sets needs reinforcement, even with a tagged wrong option', st(p, 'alpha') === 'demonstrated' && p.concepts.alpha.reinforce === false);
  p = null;
  for (let i = 0; i < 6; i++) p = TA.recordAttempt(p, { item: 'A1.q10', sittingId: null, seed: i, ok: true, via: 'prediction' }, W, null, T0 + i);
  check('[prediction] counts towards practised but never establishes demonstrated', st(p, 'alpha') === 'practised');
  check('[prediction] a prediction item is recorded only as a prediction, and only a prediction item is', throws(() => practice(null, 'A1.q10', true, T0), RangeError) && throws(() => TA.recordAttempt(null, { item: 'A1.q2', seed: 1, ok: true, via: 'prediction' }, W, null, T0), RangeError));
  // legacy
  p = null;
  for (let i = 0; i < 4; i++) p = sit(p, W, 'L9', 'legacy-check', [true, true], T0 + i * DAY, i + 1).progress;
  check('[legacy] counts towards practised on the tagged concepts but never establishes demonstrated', st(p, 'alpha') === 'practised');
  p = demonstratedA1(T0);
  p = sit(p, W, 'L9', 'legacy-check', [true, true], ALPHA_AT + 5 * DAY, 1).progress;
  p = TA.recordAttempt(p, { item: 'L9.q1', sittingId: null, seed: 61, ok: false, via: 'legacy', misconception: 'mis.alpha' }, W, null, ALPHA_AT + 6 * DAY);
  check('[legacy] never establishes mastered and never sets needs reinforcement', st(p, 'alpha') === 'demonstrated' && p.concepts.alpha.reinforce === false);
  // v1
  check('[v1] v1 facts are never recorded through recordAttempt (only the progress merge of milestone 2.5 writes them); unit, test-out and dependent records need their sitting', ['v1', 'unit', 'test-out', 'dependent', 'nonsense'].every((via) => throws(() => TA.recordAttempt(null, { item: 'A1.q2', seed: 1, ok: true, via }, W, null, T0), RangeError)));
  p = demonstratedA1(T0);
  p.concepts.alpha.attempts.push({ item: 'L4.q1', sittingId: null, at: ALPHA_AT + 4 * DAY, seed: null, ok: true, first: false, hints: 0, finalHint: false, level: 1, via: 'v1' });
  p.concepts.alpha.attempts.push({ item: 'L4.q2', sittingId: null, at: ALPHA_AT + 4 * DAY, seed: null, ok: true, first: true, hints: 0, finalHint: false, level: 4, via: 'v1' });
  p = practice(p, 'A1.q2', true, ALPHA_AT + 5 * DAY);
  check('[v1] merged v1 records in a progress record never establish mastered or reinforcement effects', st(p, 'alpha') === 'demonstrated' && p.concepts.alpha.reinforce === false);
  let v = { concepts: { alpha: { state: 'introduced', reinforce: false, introducedAt: T0, demonstratedAt: null, masteredAt: null, attempts: [1, 2, 3, 4, 5].map((i) => ({ item: 'L4.q1', sittingId: null, at: T0, seed: null, ok: true, first: false, hints: 0, finalHint: false, level: 1, via: 'v1' })) } } };
  v = sit(v, W, 'L9', 'legacy-check', [true, true], T0 + DAY, 1).progress;
  check('[v1] a concept with any number of v1 records is not demonstrated by them', st(v, 'alpha') === 'practised');
});

/* =====================================================================
 * Concept transitions (§9.5)
 * ===================================================================== */
testCase('Concept transitions: introduced, practised, demonstrated, mastered', () => {
  let p = TA.recordIntroduced(null, ['alpha', 'beta'], T0);
  check('not started → introduced when the teaching section is opened (recordIntroduced), with introducedAt', st(p, 'alpha') === 'introduced' && p.concepts.alpha.introducedAt === T0 && st(p, 'gamma') === 'not-started');
  p = TA.recordIntroduced(p, ['alpha'], T0 + DAY);
  check('opening it again keeps the first introduction time', p.concepts.alpha.introducedAt === T0);
  p = practice(practice(p, 'A1.q2', false, T0 + 1), 'A1.q3', true, T0 + 2);
  check('introduced → practised needs practisedMinAttempts (3) scored records: two are not enough', st(p, 'alpha') === 'introduced');
  p = practice(p, 'A1.q4', false, T0 + 3);
  check('... the third makes alpha practised, whatever the results', st(p, 'alpha') === 'practised');
  check('override practisedMinAttempts 2: two records make it practised', st(practice(practice(null, 'A1.q2', false, T0, null, W, { practisedMinAttempts: 2 }), 'A1.q3', false, T0 + 1, null, W, { practisedMinAttempts: 2 }), 'alpha') === 'practised');
  const d = sit(null, W, 'A1', 'check', [true, true, true, true, true, true], T0, 7).progress;
  check('practised is not required before demonstration: a first check sitting demonstrates from not started', st(d, 'alpha') === 'demonstrated' && d.concepts.alpha.introducedAt === null);
  const at = ALPHA_AT + 3 * DAY;
  check('demonstrated → mastered: a correct review 1 ms before the 3-day delay does not master', st(review(demonstratedA1(T0), 'A1.q12', true, at - 1), 'alpha') === 'demonstrated');
  p = review(demonstratedA1(T0), 'A1.q12', true, at);
  check('... at exactly 3 days it does, and sets masteredAt', st(p, 'alpha') === 'mastered' && p.concepts.alpha.masteredAt === at);
  const cfg1 = { masteryMinDelayDays: 1 };
  check('override masteryMinDelayDays 1: a correct review after 1 day masters', st(TA.recordAttempt(demonstratedA1(T0), { item: 'A1.q12', sittingId: null, seed: 5, ok: true, hints: 0, via: 'review' }, W, cfg1, ALPHA_AT + DAY), 'alpha') === 'mastered');
  p = review(demonstratedA1(T0), 'A1.q12', false, at - DAY, 77);
  p = review(p, 'A1.q12', true, at + DAY, 77);
  check('mastery needs a first submission: the same review instance (item and seed) answered again does not master', st(p, 'alpha') === 'demonstrated' && p.concepts.alpha.attempts[p.concepts.alpha.attempts.length - 1].first === false);
  // Review E2, maintainer decision (2026-12-07): a generated item answered outside a sitting keeps the presentation
  // seed of the instance the learner saw; a static item needs no seed. A static review without a seed is a first
  // submission when the concept's review is due, or when the item was not reviewed since the last review.
  p = TA.recordAttempt(demonstratedA1(T0), { item: 'A1.q6', sittingId: null, seed: null, ok: true, via: 'practice' }, W, null, ALPHA_AT + DAY);
  p = TA.recordAttempt(p, { item: 'A1.q6', sittingId: null, seed: null, ok: true, via: 'review' }, W, null, ALPHA_AT + 4 * DAY);
  check('a static item needs no seed: practised earlier, reviewed later when due, the review is a first submission and masters', st(p, 'beta') === 'mastered' && p.concepts.beta.review.step === 1 && p.concepts.beta.attempts.slice(-1)[0].seed === null);
  let rr = TA.recordAttempt(demonstratedA1(T0), { item: 'A1.q6', sittingId: null, ok: false, via: 'review' }, W, null, ALPHA_AT + DAY);
  rr = TA.recordAttempt(rr, { item: 'A1.q6', sittingId: null, ok: true, via: 'review' }, W, null, ALPHA_AT + DAY + 60000);
  check('a static review retried at once (not due again, same item since the last review) is a repeat: first false, nothing moves', rr.concepts.beta.attempts.slice(-1)[0].first === false && rr.concepts.beta.review.step === 0 && rr.concepts.beta.review.lastReviewAt === ALPHA_AT + DAY);
  rr = TA.recordAttempt(rr, { item: 'A1.q6', sittingId: null, ok: true, via: 'review' }, W, null, ALPHA_AT + 2 * DAY);
  check('... and the same static item in the next review round (due again) is a first submission', rr.concepts.beta.attempts.slice(-1)[0].first === true && rr.concepts.beta.review.step === 1);
  check('a generated item answered outside a sitting without its presentation seed is refused', throws(() => TA.recordAttempt(null, { item: 'F1.q2', sittingId: null, seed: null, ok: true, via: 'practice' }, TC, null, T0), TypeError) && throws(() => TA.recordAttempt(null, { item: 'F1.q2', ok: true, via: 'review' }, TC, null, T0), TypeError));
  const g1 = TA.recordAttempt(null, { item: 'F1.q2', sittingId: null, seed: 41, ok: false, via: 'practice' }, TC, null, T0);
  const g2 = TA.recordAttempt(g1, { item: 'F1.q2', sittingId: null, seed: 41, ok: true, via: 'practice' }, TC, null, T0 + 1);
  const g3 = TA.recordAttempt(g2, { item: 'F1.q2', sittingId: null, seed: 42, ok: true, via: 'practice' }, TC, null, T0 + 2);
  check('a generated instance is identified by its seed: the same seed again is a repeat, a new seed a new instance, and the seed is recorded', same(g3.concepts['squared-unit-conversion'].attempts.map((r) => [r.seed, r.first]), [[41, true], [41, false], [42, true]]));
  check('mastery needs no final hint', st(review(demonstratedA1(T0), 'A1.q12', true, at, 5, { hints: 2 }), 'alpha') === 'demonstrated');
  p = review(demonstratedA1(T0), 'A1.q12', true, at);
  p = review(review(p, 'A1.q12', false, at + DAY), 'A1.q12', false, at + 2 * DAY);
  check('states never move backwards: failures after mastery keep it mastered, with the reinforcement flag on top', st(p, 'alpha') === 'mastered' && p.concepts.alpha.reinforce === true && p.concepts.alpha.masteredAt === at);
});

testCase('Needs reinforcement: set, clear, and history kept (§9.5)', () => {
  const t = ALPHA_AT + DAY;
  let p = review(demonstratedA1(T0), 'A1.q12', false, t);
  check('one failed review is not enough (reinforceAfterFailures 2)', p.concepts.alpha.reinforce === false);
  p = review(p, 'A1.q2', false, t + DAY);
  check('two failed reviews in a row set the flag', p.concepts.alpha.reinforce === true);
  p = review(review(review(demonstratedA1(T0), 'A1.q12', false, t), 'A1.q2', true, t + DAY), 'A1.q3', false, t + 2 * DAY);
  check('failures that are not in a row do not set it', p.concepts.alpha.reinforce === false);
  check('override reinforceAfterFailures 3: two failures do not set it', TA.recordAttempt(TA.recordAttempt(demonstratedA1(T0), { item: 'A1.q12', seed: 1, ok: false, via: 'review' }, W, { reinforceAfterFailures: 3 }, t), { item: 'A1.q2', seed: 2, ok: false, via: 'review' }, W, { reinforceAfterFailures: 3 }, t + 1).concepts.alpha.reinforce === false);
  const once = review(demonstratedA1(T0), 'A1.q12', false, t);
  p = review(once, 'A1.q2', false, t + DAY);
  check('the flag erases nothing: state, demonstration, review schedule and every attempt are kept', p.concepts.alpha.state === 'demonstrated' && p.concepts.alpha.demonstratedAt === ALPHA_AT
    && p.concepts.alpha.attempts.length === once.concepts.alpha.attempts.length + 1 && same(p.concepts.alpha.attempts.slice(0, -1), once.concepts.alpha.attempts) && p.concepts.alpha.review.lastReviewAt === t + DAY);
  p = review(p, 'A1.q3', true, t + 2 * DAY);
  check('one correct review does not clear it (clearAfterCorrect 2)', p.concepts.alpha.reinforce === true);
  p = review(p, 'A1.q4', true, t + 3 * DAY);
  check('two consecutive correct reviews clear it (restoration after successful review)', p.concepts.alpha.reinforce === false);
  check('override clearAfterCorrect 1: one correct review clears it', TA.recordAttempt(review(review(demonstratedA1(T0), 'A1.q12', false, t), 'A1.q2', false, t + DAY), { item: 'A1.q3', seed: 3, ok: true, via: 'review' }, W, { clearAfterCorrect: 1 }, t + 2 * DAY).concepts.alpha.reinforce === false);
  p = review(review(demonstratedA1(T0), 'A1.q12', true, t), 'A1.q2', true, t + DAY);
  p = practice(p, 'A1.q3', false, t + 2 * DAY, { misconception: 'mis.alpha' });
  p = review(p, 'A1.q4', true, t + 3 * DAY);
  check('correct reviews before the flag was set do not count towards clearing it', p.concepts.alpha.reinforce === true);
  p = sit(review(review(demonstratedA1(T0), 'A1.q12', false, t), 'A1.q2', false, t + DAY), W, 'B1', 'check', [true, true, true, true, true, true], t + 2 * DAY, 1).progress;
  check('correct dependent evidence clears the flag as well (several dependent records in one sitting)', p.concepts.alpha.reinforce === false);
  p = practice(sit(null, W, 'A2', 'check', [false, false, false, false], T0, 1).progress, 'A1.q2', false, T0 + DAY, { misconception: 'mis.alpha' });
  check('a misconception tag on a concept that is not yet demonstrated does not flag it (the flag sits on demonstrated or mastered concepts)', p.concepts.alpha.reinforce === false);
});

/* =====================================================================
 * Stored run counters ConceptProgress.runs (maintainer decision on review E3 of 2.4, 2026-12-07; architecture §9.5;
 * milestone 2.5). The rule of §9.5 is unchanged; only where the two runs are kept changed: from the trimmed
 * attempts (8 kept, shared by every source) to two stored counters updated once per record.
 * ===================================================================== */
testCase('Stored run counters (review E3, §9.5)', () => {
  const t = ALPHA_AT + DAY;
  const runs = (p) => p.concepts.alpha.runs;
  const flagged = () => review(review(demonstratedA1(T0), 'A1.q12', false, t), 'A1.q2', false, t + DAY);
  let p = demonstratedA1(T0);
  check('a demonstrated concept starts with runs { fail: 0, ok: 0 }', same(runs(p), { fail: 0, ok: 0 }));
  p = flagged();
  check('two failed reviews: runs.fail = 2, ok = 0, and the flag is set', same(runs(p), { fail: 2, ok: 0 }) && p.concepts.alpha.reinforce === true);
  // The case of review E3: one correct review, seven practice answers, a second correct review.
  p = review(p, 'A1.q3', true, t + 2 * DAY);
  check('one correct review: ok = 1, fail reset to 0, the flag stays (clearAfterCorrect 2)', same(runs(p), { fail: 0, ok: 1 }) && p.concepts.alpha.reinforce === true);
  for (let i = 0; i < 7; i++) p = practice(p, i % 2 ? 'A1.q4' : 'A1.q5', i % 3 === 0, t + 2 * DAY + (i + 1) * 60000);
  check('seven practice answers (right and wrong, untagged) neither count nor reset the runs', same(runs(p), { fail: 0, ok: 1 }));
  p = review(p, 'A1.q14', true, t + 3 * DAY);
  check('E3: the first correct review has been trimmed from the 8 kept attempts ...', p.concepts.alpha.attempts.length === 8 && !p.concepts.alpha.attempts.some((r) => r.via === 'review' && r.item === 'A1.q3'));
  check('E3: ... and the second correct review still clears the flag (ok = 2 from the stored counter)', same(runs(p), { fail: 0, ok: 2 }) && p.concepts.alpha.reinforce === false);
  check('E3: the 2.4 reading of the kept attempts would have found only one correct review here', TA.deriveRuns(p.concepts.alpha, 'alpha', W).ok === 1);
  // The same trimming case for failures: the fail run survives eight practice records in between.
  p = review(demonstratedA1(T0), 'A1.q12', false, t);
  for (let i = 0; i < 8; i++) p = practice(p, 'A1.q4', true, t + (i + 1) * 60000);
  p = review(p, 'A1.q2', false, t + DAY);
  check('a failed review, eight practice answers, a failed review: fail = 2 and the flag is set (reinforceAfterFailures 2)', same(runs(p), { fail: 2, ok: 0 }) && p.concepts.alpha.reinforce === true);
  // Boundaries, with overrides to show the thresholds are read from the config.
  const cfg3 = { clearAfterCorrect: 3 };
  let q = flagged();
  q = TA.recordAttempt(q, { item: 'A1.q3', seed: 31, ok: true, via: 'review' }, W, cfg3, t + 2 * DAY);
  for (let i = 0; i < 7; i++) q = TA.recordAttempt(q, { item: 'A1.q4', seed: 40 + i, ok: true, via: 'practice' }, W, cfg3, t + 2 * DAY + (i + 1) * 60000);
  q = TA.recordAttempt(q, { item: 'A1.q5', seed: 32, ok: true, via: 'review' }, W, cfg3, t + 3 * DAY);
  check('clearAfterCorrect 3: two correct reviews (ok = 2, one below the threshold) do not clear the flag', q.concepts.alpha.runs.ok === 2 && q.concepts.alpha.reinforce === true);
  q = TA.recordAttempt(q, { item: 'A1.q14', seed: 33, ok: true, via: 'review' }, W, cfg3, t + 4 * DAY);
  check('clearAfterCorrect 3: the third (ok = 3, at the threshold) clears it', q.concepts.alpha.runs.ok === 3 && q.concepts.alpha.reinforce === false);
  const cfgF = { reinforceAfterFailures: 3 };
  q = demonstratedA1(T0);
  [0, 1].forEach((i) => { q = TA.recordAttempt(q, { item: 'A1.q2', seed: 50 + i, ok: false, via: 'review' }, W, cfgF, t + i * DAY); });
  check('reinforceAfterFailures 3: two failures (fail = 2) do not set the flag', q.concepts.alpha.runs.fail === 2 && q.concepts.alpha.reinforce === false);
  q = TA.recordAttempt(q, { item: 'A1.q3', seed: 52, ok: false, via: 'review' }, W, cfgF, t + 2 * DAY);
  check('reinforceAfterFailures 3: the third failure (fail = 3) sets it', q.concepts.alpha.runs.fail === 3 && q.concepts.alpha.reinforce === true);
  // What resets which run.
  p = review(review(flagged(), 'A1.q3', true, t + 2 * DAY), 'A1.q12', true, t + 3 * DAY, undefined, { hints: 2 });
  check('a correct review with the final hint resets both runs (and does not clear the flag)', same(runs(p), { fail: 0, ok: 0 }) && p.concepts.alpha.reinforce === true);
  p = practice(review(flagged(), 'A1.q3', true, t + 2 * DAY), 'A1.q4', false, t + 2 * DAY + 60000, { misconception: 'mis.alpha' });
  check('a practice answer tagged with the concept\'s misconception resets ok (and keeps the flag set)', same(runs(p), { fail: 0, ok: 0 }) && p.concepts.alpha.reinforce === true);
  p = review(p, 'A1.q5', true, t + 3 * DAY);
  check('... so the next correct review is the first of a new run and does not clear the flag', runs(p).ok === 1 && p.concepts.alpha.reinforce === true);
  p = TA.recordAttempt(review(flagged(), 'A1.q3', true, t + 2 * DAY), { item: 'A1.q10', seed: null, ok: false, via: 'prediction', misconception: 'mis.alpha' }, W, null, t + 2 * DAY + 60000);
  check('a prediction tagged with the misconception does not reset ok (a prediction never sets the flag, §9.4.4)', same(runs(p), { fail: 0, ok: 1 }));
  p = review(review(flagged(), 'A1.q3', true, t + 2 * DAY), 'A1.q3', false, t + 2 * DAY + 1);
  check('a repeat submission of the same review instance (first: false) neither counts nor resets', p.concepts.alpha.attempts[p.concepts.alpha.attempts.length - 1].first === false && same(runs(p), { fail: 0, ok: 1 }));
  p = sit(sit(null, W, 'A2', 'check', [false, false, false, false], T0, 1).progress, W, 'B1', 'check', [true, true, true, true, true, true], T0 + DAY, 3).progress;
  check('dependent records on a concept that is not yet demonstrated never count (runs stay 0)', st(p, 'alpha') !== 'demonstrated' && p.concepts.alpha.attempts.some((r) => r.via === 'dependent') && same(runs(p), { fail: 0, ok: 0 }));
  // A record without counters (written before milestone 2.5) is given them once, from its kept attempts.
  const old = JSON.parse(JSON.stringify(review(flagged(), 'A1.q3', true, t + 2 * DAY)));
  delete old.concepts.alpha.runs;
  check('deriveRuns on a record without counters reads its kept attempts as 2.4 did: { fail: 0, ok: 1 }', same(TA.deriveRuns(old.concepts.alpha, 'alpha', W), { fail: 0, ok: 1 }));
  check('deriveRuns of a concept that is not demonstrated is { fail: 0, ok: 0 }', same(TA.deriveRuns({ state: 'practised', attempts: old.concepts.alpha.attempts, demonstratedAt: null }, 'alpha', W), { fail: 0, ok: 0 }));
  p = review(deepFreeze(old), 'A1.q4', true, t + 3 * DAY);
  check('the next record on it derives the counters once and then adds itself: ok = 2 clears the flag', same(runs(p), { fail: 0, ok: 2 }) && p.concepts.alpha.reinforce === false);
  check('the counters are internal: conceptState (what the page reads) does not expose them', !('runs' in TA.conceptState(p, 'alpha', null, t + 3 * DAY)));
});

testCase('Merged v1 facts: recordV1Fact (architecture §10.4, §9.4.4)', () => {
  const t = ALPHA_AT + DAY;
  const base = deepFreeze(review(review(demonstratedA1(T0), 'A1.q12', false, t), 'A1.q2', false, t + DAY));
  const p = TA.recordV1Fact(base, { item: 'quiz:axial:0', concepts: ['alpha', 'beta', 'alpha'] }, W, null, t + 2 * DAY);
  const rec = p.concepts.alpha.attempts[p.concepts.alpha.attempts.length - 1];
  check('one v1 record per tagged concept (duplicates ignored), with the fixed v1 shape', same(rec, { item: 'quiz:axial:0', sittingId: null, at: t + 2 * DAY, seed: null, ok: true, first: false, hints: 0, finalHint: false, level: 1, via: 'v1' })
    && p.concepts.alpha.attempts.filter((r) => r.via === 'v1').length === 1 && p.concepts.beta.attempts.some((r) => r.via === 'v1'));
  check('a v1 record never changes the run counters, the flag, the review schedule or the state', same(p.concepts.alpha.runs, base.concepts.alpha.runs) && p.concepts.alpha.reinforce === true && same(p.concepts.alpha.review, base.concepts.alpha.review) && p.concepts.alpha.state === 'demonstrated');
  let q = null;
  for (let i = 0; i < 5; i++) q = TA.recordV1Fact(q, { item: `quiz:axial:${i}`, concepts: ['gamma'] }, W, null, T0 + i);
  check('v1 records count towards practised (3 records) and never demonstrate', st(q, 'gamma') === 'practised' && q.concepts.gamma.demonstratedAt === null);
  check('the fact must name an item and concept ids', throws(() => TA.recordV1Fact(null, { item: '', concepts: ['a'] }, W, null, T0), TypeError) && throws(() => TA.recordV1Fact(null, { item: 'x', concepts: 'a' }, W, null, T0), TypeError));
});

/* =====================================================================
 * Review scheduling (§9.6), with fixed timestamps only
 * ===================================================================== */
testCase('Review scheduling', () => {
  let p = demonstratedA1(T0);
  const D0 = ALPHA_AT;
  const dueAt = (q, c) => q.concepts[c].review.due;
  check('after demonstration: step 0, due 1 day later (lastReviewAt = demonstratedAt)', dueAt(p, 'alpha') === D0 + DAY && p.concepts.alpha.review.step === 0);
  check('not due 1 ms before; due at exactly 1 day (time boundary)', !TA.dueReviews(p, D0 + DAY - 1).some((d) => d.concept === 'alpha') && TA.dueReviews(p, D0 + DAY).some((d) => d.concept === 'alpha' && d.reason === 'scheduled' && d.overdueMs === 0));
  const t1 = D0 + DAY;
  p = review(p, 'A1.q12', true, t1);
  check('a correct review moves to step 1: due 3 days after that review', p.concepts.alpha.review.step === 1 && dueAt(p, 'alpha') === t1 + 3 * DAY && p.concepts.alpha.review.lastReviewAt === t1);
  const t2 = t1 + 3 * DAY;
  p = review(p, 'A1.q2', true, t2);
  check('step 2: due 7 days later', p.concepts.alpha.review.step === 2 && dueAt(p, 'alpha') === t2 + 7 * DAY);
  const t3 = t2 + 7 * DAY;
  p = review(p, 'A1.q3', true, t3);
  check('step 3: due 21 days later', p.concepts.alpha.review.step === 3 && dueAt(p, 'alpha') === t3 + 21 * DAY);
  const t4 = t3 + 21 * DAY;
  p = review(p, 'A1.q4', true, t4);
  check('after the last step the concept is no longer scheduled (due null) and never listed unless flagged', p.concepts.alpha.review.step === 4 && dueAt(p, 'alpha') === null && !TA.dueReviews(p, t4 + 1000 * DAY).some((d) => d.concept === 'alpha'));
  p = review(review(p, 'A1.q5', false, t4 + DAY), 'A1.q2', false, t4 + 2 * DAY);
  check('a flagged concept is listed after the last step, reason reinforce, before scheduled ones', TA.dueReviews(p, t4 + 2 * DAY)[0].concept === 'alpha' && TA.dueReviews(p, t4 + 2 * DAY)[0].reason === 'reinforce');
  // A late review: intervals grow from the review's own time.
  let q = review(demonstratedA1(T0), 'A1.q12', true, D0 + 10 * DAY);
  check('a late review (day 10 instead of day 1) is due 3 days after itself, not after the demonstration', dueAt(q, 'alpha') === D0 + 13 * DAY);
  check('overdue time is reported (9 days overdue before the late review)', TA.dueReviews(demonstratedA1(T0), D0 + 10 * DAY).find((d) => d.concept === 'alpha').overdueMs === 9 * DAY);
  q = review(review(review(demonstratedA1(T0), 'A1.q12', true, D0 + DAY), 'A1.q2', true, D0 + 4 * DAY), 'A1.q3', false, D0 + 11 * DAY);
  check('a wrong review moves back one step (2 → 1): due 3 days after it', q.concepts.alpha.review.step === 1 && dueAt(q, 'alpha') === D0 + 14 * DAY);
  q = review(demonstratedA1(T0), 'A1.q12', false, D0 + DAY);
  check('a wrong review at step 0 stays at step 0: due 1 day after it', q.concepts.alpha.review.step === 0 && dueAt(q, 'alpha') === D0 + 2 * DAY);
  q = review(q, 'A1.q2', true, D0 + 2 * DAY);
  check('repeated review: the next correct one moves on from there (step 1, 3 days)', q.concepts.alpha.review.step === 1 && dueAt(q, 'alpha') === D0 + 5 * DAY);
  q = sit(demonstratedA1(T0), W, 'B1', 'check', [true, true, true, true, true, true], D0 + DAY, 1).progress;
  check('correct dependent evidence does not move the review step', q.concepts.alpha.review.step === 0 && dueAt(q, 'alpha') === D0 + DAY);
  const custom = sit(null, W, 'A1', 'check', [true, true, true, true, true, true], T0, 7, { reviewIntervalsDays: [2, 5] }).progress;
  check('override reviewIntervalsDays [2, 5]: due 2 days after demonstration', dueAt(custom, 'alpha') === D0 + 2 * DAY);
  const c2 = TA.recordAttempt(custom, { item: 'A1.q12', seed: 1, ok: true, via: 'review' }, W, { reviewIntervalsDays: [2, 5] }, D0 + 2 * DAY);
  const c3 = TA.recordAttempt(c2, { item: 'A1.q2', seed: 2, ok: true, via: 'review' }, W, { reviewIntervalsDays: [2, 5] }, D0 + 7 * DAY);
  check('... then 5 days, then no longer scheduled', dueAt(c2, 'alpha') === D0 + 7 * DAY && dueAt(c3, 'alpha') === null);
  check('dueReviews lists only demonstrated or mastered concepts', TA.dueReviews(practice(null, 'A1.q2', true, T0), T0 + 100 * DAY).length === 0);
  const cs = TA.conceptState(demonstratedA1(T0), 'alpha', null, D0 + DAY);
  check('conceptState reports the state, the review and whether it is due at the given time', cs.state === 'demonstrated' && cs.reviewDue === true && cs.masteryEligibleFrom === D0 + 3 * DAY && TA.conceptState(demonstratedA1(T0), 'alpha', null, D0).reviewDue === false && TA.conceptState(null, 'zzz', null, T0).state === 'not-started');
});

testCase('Review sets (§9.6)', () => {
  check('nothing due and no focus unit: no review is offered', TA.reviewSet(demonstratedA1(T0), W, ALPHA_AT, null, {}).length === 0);
  let p = sit(demonstratedA1(T0), W, 'A2', 'check', [true, true, true, true], T0, 2).progress;
  p = sit(p, W, 'C1', 'check', [true, true, true, true], T0, 3, null, [{ item: 'C1.q2' }]).progress;
  const now = ALPHA_AT + 2 * DAY;
  const set = TA.reviewSet(p, W, now, null, { size: 6 });
  check('due concepts are reviewed, one item each, from phone-completable scored items', set.length === 4 && same(set.map((x) => x.concept).sort(), ['alpha', 'beta', 'eps', 'zeta']) && set.every((x) => ['prediction', 'explain', 'model-task'].indexOf(W.item(x.item).type) < 0));
  check('no two items of the same unit are adjacent when that can be avoided (interleaving)', set.every((x, i) => i === 0 || x.unit !== set[i - 1].unit || set.filter((y) => y.unit === x.unit).length > set.length / 2), set.map((x) => x.unit).join(','));
  check('the set is deterministic', same(TA.reviewSet(p, W, now, null, { size: 6 }), set));
  check('the size is kept within 3–6 (size 2 gives at most 3 items; size 10 at most 6)', TA.reviewSet(p, W, now, null, { size: 2 }).length === 3 && TA.reviewSet(p, W, now, null, { size: 10 }).length <= 6);
  const focus = TA.reviewSet(sit(demonstratedA1(T0), W, 'A2', 'check', [true, true, true, true], T0, 2).progress, W, ALPHA_AT + 2 * DAY, null, { size: 3, focusUnit: 'B1' });
  check('with a focus unit, one item comes from a concept taught by its prerequisite (B1 requires A1)', focus.some((x) => x.unit === 'A1') && focus.length === 3);
  const notDue = TA.reviewSet(demonstratedA1(T0), W, ALPHA_AT + 1, null, { focusUnit: 'B1' });
  check('with nothing due, the prerequisite item is still offered, filled up to three with other demonstrated concepts', notDue.length === 2 && notDue[0].reason === 'prerequisite' && notDue.some((x) => x.reason === 'extra'));
});

/* =====================================================================
 * Unit status, skip (§9.7)
 * ===================================================================== */
testCase('Unit status and skip (§9.7)', () => {
  check('not-started with no evidence', TA.unitStatus(null, 'A1', W) === 'not-started');
  check('in-progress once a taught concept is introduced, or a sitting of the unit is open', TA.unitStatus(TA.recordIntroduced(null, ['beta'], T0), 'A1', W) === 'in-progress' && TA.unitStatus(TA.startSitting(null, { unit: 'A1', kind: 'check' }, W, null, T0, 1).progress, 'A1', W) === 'in-progress');
  const done = demonstratedA1(T0);
  check('complete when every taught concept is demonstrated; mastery is not required', TA.unitStatus(done, 'A1', W) === 'complete' && st(done, 'alpha') === 'demonstrated' && done.units.A1.status === 'complete');
  check('the extension never affects completion: A1 is complete while its extension concept delta is not demonstrated', st(done, 'delta') === 'not-started');
  let p = TA.skip(null, 'A1', T0);
  check('skip records skipped, never complete', TA.unitStatus(p, 'A1', W) === 'skipped' && same(p.units.A1, { status: 'skipped', since: T0 }));
  check('starting the unit (a sitting) undoes the skip', TA.unitStatus(TA.startSitting(p, { unit: 'A1', kind: 'check' }, W, null, T0 + 1, 1).progress, 'A1', W) === 'in-progress');
  check('skip never replaces complete or tested-out', TA.unitStatus(TA.skip(done, 'A1', T0 + DAY), 'A1', W) === 'complete' && TA.unitStatus(TA.skip(sit(null, W, 'A1', 'test-out', [true, true, true, true], T0, 1).progress, 'A1', T0 + DAY), 'A1', W) === 'tested-out');
  p = { units: { A1: { status: 'completed-v1', since: T0 } } };
  check('completed-v1 (self-declared) is reported as such, never as complete; evidence-based completion replaces it', TA.unitStatus(p, 'A1', W) === 'completed-v1' && TA.unitStatus(sit(p, W, 'A1', 'check', [true, true, true, true, true, true], T0, 1).progress, 'A1', W) === 'complete');
  check('an unknown unit is an error', throws(() => TA.unitStatus(null, 'Z9', W), RangeError));
});

/* =====================================================================
 * Serialisation: persistence-ready records (architecture §10.2)
 * ===================================================================== */
testCase('Serialisation and immutability', () => {
  let p = sit(demonstratedA1(T0), W, 'B1', 'check', [true, true, true, false, true, true], T0 + 4 * DAY, 3, null, [null, null, null, { attempt: { signature: 'alpha-slip' } }]).progress;
  p = TA.startSitting(p, { unit: 'A2', kind: 'check' }, W, null, T0 + 5 * DAY, 9).progress;
  const text = JSON.stringify(p);
  check('a progress record is plain JSON: written and re-read it is identical', JSON.stringify(JSON.parse(text)) === text && same(JSON.parse(text), p));
  check('top-level collections and the thresholds profile of architecture §10.2', ['units', 'concepts', 'sittings', 'sittingCounters', 'thresholdsProfile'].every((k) => k in p) && p.thresholdsProfile === 'provisional-2026-11');
  // Milestone 2.5 adds the stored run counters `runs` (review E3, architecture §9.5) to every ConceptProgress record.
  check('ConceptProgress fields (§10.2) on a demonstrated concept, with the run counters of milestone 2.5', same(Object.keys(p.concepts.alpha).sort(), ['attempts', 'demonstratedAt', 'demonstratedIn', 'introducedAt', 'masteredAt', 'reinforce', 'review', 'runs', 'state']) && same(Object.keys(p.concepts.alpha.review).sort(), ['due', 'lastReviewAt', 'step']) && same(Object.keys(p.concepts.alpha.runs).sort(), ['fail', 'ok']));
  const pz = TA.recordIntroduced(p, ['zeta-new'], T0);
  check('ConceptProgress before demonstration has no demonstratedIn or review yet', same(Object.keys(pz.concepts['zeta-new']).sort(), ['attempts', 'demonstratedAt', 'introducedAt', 'masteredAt', 'reinforce', 'runs', 'state']) && same(pz.concepts['zeta-new'].runs, { fail: 0, ok: 0 }));
  const s = p.sittings['B1:check:1'];
  check('the sitting record of §9.4.1 (its id is the key), with the outcome once completed', same(Object.keys(s).sort(), ['closedAt', 'kind', 'outcome', 'seed', 'slots', 'startedAt', 'status', 'unit']) && same(Object.keys(s.outcome).sort(), ['demonstrated', 'passed']));
  check('slots carry the fields of §9.4.1 plus hints, signature and misconception (needed for dependent evidence, revision 7)', same(Object.keys(s.slots[0]), ['item', 'alt', 'seed', 'answered', 'ok', 'finalHint', 'level', 'hints', 'signature', 'misconception']) && s.slots[3].signature === 'alpha-slip');
  check('the attempts kept per concept are the most recent maxAttemptsKept (8), oldest first', p.concepts.alpha.attempts.length === 8 && p.concepts.alpha.attempts.every((r, i, a) => i === 0 || a[i - 1].at <= r.at));
  const frozen = deepFreeze(JSON.parse(text));
  let ok = true;
  try {
    let q = TA.recordIntroduced(frozen, ['eps'], T0 + 6 * DAY);
    q = TA.recordAttempt(frozen, { item: 'A2.q1', sittingId: 'A2:check:1', ok: true }, W, null, T0 + 6 * DAY);
    q = TA.closeSitting(frozen, 'A2:check:1', W, null, T0 + 6 * DAY);
    q = TA.abandonSitting(frozen, 'A2:check:1', T0 + 6 * DAY);
    q = TA.skip(frozen, 'C1', T0);
    q = TA.startSitting(frozen, { unit: 'A1', kind: 'check' }, W, null, T0 + 6 * DAY, 1);
  } catch (e) { ok = false; }
  check('no function changes the progress record it is given (every call on a deep-frozen record succeeds, and it stays equal)', ok && JSON.stringify(frozen) === text);
  const extra = JSON.parse(text);
  extra.future = { kept: true };
  extra.concepts.alpha.futureField = 1;
  extra.aliases = { 'predict:pratt': true };
  extra.current = { unit: 'B1', section: 2 };
  const q = TA.recordAttempt(extra, { item: 'A1.q2', seed: 2, ok: true, via: 'practice' }, W, null, T0 + 7 * DAY);
  check('unknown fields, aliases and the learner\'s position are kept unchanged', same(q.future, { kept: true }) && q.concepts.alpha.futureField === 1 && same(q.aliases, extra.aliases) && same(q.current, extra.current));
  check('the thresholds profile of the config that produced the states is recorded', TA.recordAttempt(null, { item: 'A1.q2', seed: 3, ok: true, via: 'practice' }, W, { profile: 'pilot-2027' }, T0).thresholdsProfile === 'pilot-2027');
  check('progress may start empty (null) and grows only the collections it needs', same(Object.keys(TA.recordIntroduced(null, ['alpha'], T0)).sort(), ['concepts', 'sittingCounters', 'sittings', 'units']));
  check('a malformed collection is refused rather than silently replaced (normalisation is milestone 2.5)', throws(() => TA.recordIntroduced({ concepts: [] }, ['alpha'], T0), TypeError));
});

/* =====================================================================
 * Item lint over 50 seeds (§9.1, §9.3)
 * ===================================================================== */
testCase('Item lint: every generator over 50 seeds', () => {
  const r = TA.lintItems(TC, CTX);
  const items = TC.itemsFor({});
  const generated = items.filter((it) => it.generate !== undefined).length;
  check('every shipped item passes over 50 seeds (generated items) or once (fixed items): 0 errors', r.errors.length === 0, JSON.stringify(r.errors.slice(0, 3)));
  check('the lint ran every item: 50 runs per generator, one per fixed item', r.stats.items === items.length && r.stats.runs === generated * 50 + (items.length - generated) && generated === 3);
  const q2 = TC.item('F1.q2');
  const variant = (over) => Object.assign({}, q2, { id: 'F1.q90' }, over);
  const lint = (it) => TA.lintItems(Object.assign({}, TC, { itemsFor: () => [it] }), CTX).errors.map((e) => e.code);
  check('a generator that sometimes returns NaN fails (generate-failed)', lint(variant({ generate: (rng) => ({ areaMm2: rng.pick([150, NaN]) }) })).indexOf('generate-failed') >= 0);
  let calls = 0;
  check('a generator that does not repeat for its seed fails (nondeterministic)', lint(variant({ generate: (rng) => ({ areaMm2: rng.pick([150, 250]) + (calls++ % 2) }) })).indexOf('nondeterministic') >= 0);
  check('a signature equal to the correct answer fails (signature-matches-answer)', lint(variant({ signatures: [{ id: 'same', when: (p, a, ctx) => ctx.near(a, p.areaMm2 * 1e-6), feedback: 'x' }] })).indexOf('signature-matches-answer') >= 0);
  check('an answer that can be zero without ref fails (zero-without-ref)', lint(variant({ generate: (rng) => ({ areaMm2: rng.pick([0, 150]) }) })).indexOf('zero-without-ref') >= 0);
  check('an answer of the wrong quantity kind fails', lint(variant({ answer: (p) => ({ value: p.areaMm2, kind: 'force' }) })).indexOf('answer-kind') >= 0);
  check('a prediction outcome that is not one of its options fails', lint(Object.assign({}, TC.item('F1.q1'), { outcome: () => 'billion' })).indexOf('invalid-outcome') >= 0);
  check('a prompt that renders nothing fails', lint(variant({ prompt: () => [] })).indexOf('invalid-prompt') >= 0);
  check('a choice item whose correct option is not accepted fails', lint(Object.assign({}, TC.item('F1.q4'), { options: [{ id: 'a', text: 'x', correct: false }, { id: 'b', text: 'y', correct: false }] })).indexOf('answer-rejected') >= 0);
});

/* =====================================================================
 * Vertical slice (architecture §12.4): VS5, VS6, VS7 on the prototype items of O1, O2 and F1
 * ===================================================================== */
/** The correct answer to a real item instance, in the form check() takes (computed through the item's own key). */
function rightAnswer(it, params) {
  if (it.type === 'choice') return it.options.find((o) => o.correct).id;
  if (it.type === 'numeric') return it.answer(params, CTX).value / TP.units.factor(it.unit.display, TC.QUANTITY_KINDS[it.unit.kind].si);
  throw new Error(`no right answer for ${it.type}`);
}
/** Takes a real sitting: each slot's instance is generated from its seed and answered with `answerFor(item, params, i)`, checked by check(). */
function takeSitting(p, unit, kind, t, seed, answerFor) {
  const s = TA.startSitting(p, { unit, kind }, TC, null, t, seed);
  let q = s.progress;
  s.progress.sittings[s.sittingId].slots.forEach((sl, i) => {
    const it = TC.item(sl.item), params = TA.generate(it, sl.seed);
    const v = TA.check(it, params, answerFor(it, params, i), null, CTX);
    q = TA.recordAttempt(q, { item: it.id, sittingId: s.sittingId, seed: sl.seed, ok: v.ok, hints: 0, signature: v.signature, misconception: v.misconception }, TC, null, t + (i + 1) * 60000);
  });
  const c = TA.closeSitting(q, s.sittingId, TC, null, t + 3600000);
  return { progress: c.progress, outcome: c.outcome, sittingId: s.sittingId };
}

testCase('VS5: an objective assessment evaluates real learner responses', () => {
  check('F-X8 stage 1: the units functions give exact factors (1 mm² = 10⁻⁶ m², 1 mm⁴ = 10⁻¹² m⁴, 1 kN = 10³ N)', TP.units.factor('mm^2', 'm^2') === 1e-6 && TP.units.factor('mm^4', 'm^4') === 1e-12 && TP.units.factor('kN', 'N') === 1000);
  const q2 = TC.item('F1.q2');
  let right = true, slip = true, wrong = true;
  for (let seed = 1; seed <= 50; seed++) {
    const p = TA.generate(q2, seed);
    const correct = p.areaMm2 * 1e-6; // by definition of the millimetre: 1 mm² = 10⁻⁶ m²
    const a = TA.check(q2, p, correct, null, CTX);
    const b = TA.check(q2, p, p.areaMm2 * 1e-3, null, CTX); // the length factor used once: 10³ too large
    const c = TA.check(q2, p, correct * 2, null, CTX);
    right = right && a.ok && a.valid;
    slip = slip && !b.ok && b.unitSuspect === 3 && b.signature === 'linear-factor' && b.misconception === 'mis.square-unit-linear-factor' && b.concept === 'squared-unit-conversion';
    wrong = wrong && !c.ok && c.signature === undefined && c.unitSuspect === undefined;
  }
  check('F1.q2, seeds 1–50: the right answer in m² is accepted', right);
  check('F1.q2, seeds 1–50: an answer off by 10³ is flagged unitSuspect 3 with the 10³-vs-10⁶ signature and its misconception', slip);
  check('F1.q2, seeds 1–50: a wrong answer (twice the area) is rejected with no signature and no unit suspicion', wrong);
  const q7 = TC.item('F1.q7'), p7 = TA.generate(q7, 4);
  const v7 = TA.check(q7, p7, p7.valueMm4 * 1e-6, null, CTX);
  check('F1.q7: the area factor used for a fourth power is flagged unitSuspect 6 with its signature', !v7.ok && v7.unitSuspect === 6 && v7.signature === 'squared-factor-for-fourth-power');
  check('F1.q6: a correct number of newtons is accepted; text input works too', TA.check(TC.item('F1.q6'), { forceKN: 25 }, '25000', null, CTX).ok);
  const x = takeSitting(null, 'O2', 'test-out', T0, 31, (it) => rightAnswer(it));
  check('an O2 test-out sitting over its four real items is evaluated: every concept demonstrated, passed', x.outcome.passed && same(x.outcome.demonstrated, TC.unit('O2').teaches));
  const y = takeSitting(null, 'O2', 'test-out', T0, 32, (it, p, i) => (i === 1 ? 'b' : rightAnswer(it)));
  check('an O2 test-out with one wrong answer demonstrates the other three concepts and does not pass', !y.outcome.passed && y.outcome.demonstrated.length === 3 && y.outcome.demonstrated.indexOf('scientific-notation') < 0);
});

testCase('VS6: evidence updates per-concept progress', () => {
  const q2 = TC.item('F1.q2'), p = TA.generate(q2, 8);
  const v = TA.check(q2, p, rightAnswer(q2, p), null, CTX);
  const r = TA.recordAttempt(null, { item: 'F1.q2', sittingId: null, seed: 8, ok: v.ok, hints: 0, via: 'practice' }, TC, null, T0);
  check('recordAttempt adds a practice answer to F1.q2\'s concept only (squared-unit-conversion)', same(Object.keys(r.concepts), ['squared-unit-conversion']) && r.concepts['squared-unit-conversion'].attempts[0].ok === true);
  check('... not to the concept it uses (scientific-notation, taught by O2), outside a sitting', !r.concepts['scientific-notation']);
  check('every F1 item records only on concepts F1 teaches', TC.itemsFor({ unit: 'F1' }).every((it) => it.concepts.every((c) => TC.unit('F1').teaches.indexOf(c) >= 0)));
  const x = takeSitting(null, 'F1', 'check', T0, 5, (it, params) => rightAnswer(it, params));
  const dep = (x.progress.concepts['scientific-notation'] || { attempts: [] }).attempts;
  check('a completed F1 check gives dependent evidence to scientific-notation through F1.q7, which genuinely uses it', dep.length === 1 && dep[0].via === 'dependent' && dep[0].item === 'F1.q7' && dep[0].ok === true);
  check('... and that dependent record does not demonstrate scientific-notation (only O2\'s sittings can)', st(x.progress, 'scientific-notation') === 'not-started');
  check('each F1 concept holds exactly the attempts of its own check slots', TC.unit('F1').teaches.every((c) => x.progress.concepts[c].attempts.length === 1 && x.progress.concepts[c].attempts[0].via === 'unit'));
});

testCase('VS7: mastery follows the defined rules', () => {
  const allRight = takeSitting(null, 'F1', 'check', T0, 5, (it, params) => rightAnswer(it, params));
  const D = T0 + 3600000;
  check('an F1 check sitting with every slot right, including the level-3 F1.q7, demonstrates all four F1 concepts and completes F1', same(allRight.outcome, { demonstrated: TC.unit('F1').teaches, passed: true }) && TA.unitStatus(allRight.progress, 'F1', TC) === 'complete');
  check('the level-3 requirement applies on F1: squared-unit-conversion needs level 3 (objective F1.o4), recognition concepts level 1', TA.requiredLevel(TC.unit('F1'), 'squared-unit-conversion') === 3 && TA.requiredLevel(TC.unit('F1'), 'quantity') === 1 && TC.item('F1.q7').level === 3);
  const slip = takeSitting(null, 'F1', 'check', T0, 5, (it, params) => (it.id === 'F1.q7' ? params.valueMm4 * 1e-6 : rightAnswer(it, params)));
  check('with F1.q7 answered with the area factor (share 0 of 1, below 80 %), squared-unit-conversion is not demonstrated; the other three are', slip.outcome.demonstrated.length === 3 && slip.outcome.demonstrated.indexOf('squared-unit-conversion') < 0 && TA.unitStatus(slip.progress, 'F1', TC) === 'in-progress');
  // The prototype F1 check has one slot per concept, so its shares are 0 or 1. The exact 80 % boundary is shown on
  // F1 itself with a TEST-ONLY check of five squared-unit-conversion slots: variants of the real F1.q7 (level 3) and
  // F1.q2 (level 2) with test ids; the unit record, its objectives and every rule are the real ones.
  const variant = (id, base) => Object.assign({}, TC.item(base), { id });
  const extra = { 'F1.q91': variant('F1.q91', 'F1.q7'), 'F1.q92': variant('F1.q92', 'F1.q2'), 'F1.q93': variant('F1.q93', 'F1.q2'), 'F1.q94': variant('F1.q94', 'F1.q2'), 'F1.q95': variant('F1.q95', 'F1.q2') };
  const F1x = Object.assign({}, TC.unit('F1'), { check: { items: Object.keys(extra) } });
  const cur = Object.assign({}, TC, { unit: (id) => (id === 'F1' ? F1x : TC.unit(id)), item: (id) => extra[id] || TC.item(id) });
  const run = (oks) => {
    const s = TA.startSitting(null, { unit: 'F1', kind: 'check' }, cur, null, T0, 77);
    let q = s.progress;
    s.progress.sittings[s.sittingId].slots.forEach((sl, i) => {
      const it = cur.item(sl.item), params = TA.generate(it, sl.seed);
      const v = TA.check(it, params, oks[i] ? rightAnswer(it, params) : rightAnswer(it, params) * 1e3, null, CTX);
      q = TA.recordAttempt(q, { item: it.id, sittingId: s.sittingId, ok: v.ok, signature: v.signature, misconception: v.misconception }, cur, null, T0 + i + 1);
    });
    return TA.closeSitting(q, s.sittingId, cur, null, T0 + 3600000);
  };
  check('F1 at exactly 80 % (4 of 5 squared-unit-conversion slots, the level-3 one right) demonstrates the concept', run([true, true, true, true, false]).outcome.demonstrated.indexOf('squared-unit-conversion') >= 0);
  check('F1 just below (3 of 5, 60 %) does not', run([true, true, true, false, false]).outcome.demonstrated.indexOf('squared-unit-conversion') < 0);
  check('F1 at 80 % without the level-3 slot right does not', run([false, true, true, true, true]).outcome.demonstrated.indexOf('squared-unit-conversion') < 0);
  check('review is due 1 day after the F1 demonstration, not 1 ms earlier', TA.dueReviews(allRight.progress, D + DAY - 1).length === 0 && same(TA.dueReviews(allRight.progress, D + DAY).map((d) => d.concept).sort(), TC.unit('F1').teaches.slice().sort()));
  const to = takeSitting(null, 'O2', 'test-out', T0, 31, (it) => rightAnswer(it));
  check('an O2 test-out records the unit as tested-out, its concepts demonstrated in O2:test-out:1', TA.unitStatus(to.progress, 'O2', TC) === 'tested-out' && TC.unit('O2').teaches.every((c) => to.progress.concepts[c].demonstratedIn === 'O2:test-out:1'));
  let p = null;
  const q1 = TC.item('F1.q1');
  for (let i = 0; i < 20; i++) {
    const v = TA.check(q1, {}, 'million', null, CTX);
    p = TA.recordAttempt(p, { item: 'F1.q1', sittingId: null, seed: i, ok: v.ok, hints: 0, via: 'prediction' }, TC, null, T0 + i * DAY);
  }
  check('a prediction alone never demonstrates: twenty correct F1.q1 predictions leave the concept practised and F1 not complete', st(p, 'squared-unit-conversion') === 'practised' && TA.unitStatus(p, 'F1', TC) === 'in-progress');
  check('the F1 prediction item can never be put into a sitting', throws(() => TA.startSitting(null, { unit: 'F1', kind: 'check' }, Object.assign({}, TC, { unit: () => Object.assign({}, TC.unit('F1'), { check: { items: ['F1.q1', 'F1.q4', 'F1.q5', 'F1.q6'] } }) }), null, T0, 1), RangeError));
  const m = TA.recordAttempt(allRight.progress, { item: 'F1.q2', sittingId: null, seed: 3, ok: true, hints: 0, via: 'review' }, TC, null, D + 3 * DAY);
  check('a correct F1 review 3 days after demonstration masters squared-unit-conversion', st(m, 'squared-unit-conversion') === 'mastered');
});

testCase('Slice references: glossary, equation cards and misconceptions used by the items resolve', () => {
  const hint = TC.item('F1.q2').hints.find((h) => h && h.equation);
  check('F1.q2\'s equation hint resolves to the area-conversion card through TrussGlossary', !!hint && TG.equationCard(hint.equation) !== null && TG.equationCard(hint.equation).id === 'eq.area-unit-conversion');
  const tags = [];
  ['O1', 'O2', 'F1'].forEach((u) => TC.itemsFor({ unit: u }).forEach((it) => { (it.signatures || []).forEach((s) => s.misconception && tags.push(s.misconception)); (it.options || []).forEach((o) => o.misconception && tags.push(o.misconception)); }));
  check('every misconception named by a slice item resolves, and belongs to the concept it is attributed to', tags.length > 0 && tags.every((m) => TC.misconception(m) && TC.misconception(m).concepts.indexOf('squared-unit-conversion') >= 0));
});

out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
