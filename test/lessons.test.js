/*
 * Headless tests for lessons.js (global TrussLessons), milestone 11: the lesson format, worked examples that
 * use the solver's numbers (closed forms where they exist), objective challenge criteria, the understanding
 * checks, and lesson progress in storage (failures simulated). Phase 2 milestone 2.5 adds version 2 progress
 * (architecture §10): normalisation, verified writes, numbered backups, newer-version refusal, the failure matrix,
 * the v1 merge (idempotence, rollback, precedence), presentation seeds (E2), stored run counters (E3), the size
 * budget, and VS9 headless. Run from the project folder:
 *
 *   node test/lessons.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/lessons.test.js
 *
 * The process exits with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const FEA = NODE ? require('../fea-core.js') : (load('fea-core.js'), globalThis.FEA);
const TM = NODE ? require('../model.js') : (load('model.js'), globalThis.TrussModel);
const TE = NODE ? require('../education.js') : (load('education.js'), globalThis.TrussEducation);
const TD = NODE ? require('../design.js') : (load('design.js'), globalThis.TrussDesign);
// Milestone 2.5: version 2 progress also needs the curriculum registry and TrussAssessment (index.html order).
const CONTENT = ['orientation', 'physics-foundations', 'mechanics', 'structural-systems', 'hand-analysis', 'materials', 'computational-analysis', 'loads-design'];
const TP = NODE ? require('../physics.js') : (load('physics.js'), globalThis.TrussPhysics);
const TC = NODE ? require('../curriculum.js') : (load('curriculum.js'), globalThis.TrussCurriculum);
CONTENT.forEach((f) => { if (NODE) require(`../content/${f}.js`); else load(`content/${f}.js`); });
const TA = NODE ? require('../assessment.js') : (load('assessment.js'), globalThis.TrussAssessment);
const TL = NODE ? require('../lessons.js') : (load('lessons.js'), globalThis.TrussLessons);
const SEAL = TC.seal({ physics: TP });
const out = typeof console !== 'undefined' && console.log ? console.log.bind(console) : print;

let passed = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) passed++;
  else failures.push(detail ? `${name}: ${detail}` : name);
  out(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
function near(name, got, want, tol) {
  const err = want === 0 ? Math.abs(got) : Math.abs(got / want - 1);
  check(name, err <= tol, `got ${got}, expected ${want}, error ${err.toExponential(2)} > ${tol}`);
}
function testCase(title, fn) {
  try { fn(); } catch (err) { failures.push(`${title}: threw ${err}`); out(`FAIL  ${title}: threw ${err}`); }
}
const analyse = (m) => FEA.analyze(TM.toAnalysisInput(m, { loadFactor: 1, targetSF: 1.5 }));
/** A storage stand-in whose methods can be made to fail or to corrupt what is written. */
function fakeStorage(init) {
  const data = new Map(Object.entries(init || {}));
  const s = { data, failGet: false, failSet: false, corrupt: false,
    getItem(k) { if (s.failGet) throw new Error('read refused'); return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { if (s.failSet) throw new Error('quota'); data.set(k, s.corrupt ? v.slice(0, 5) : String(v)); },
    removeItem(k) { data.delete(k); } };
  return s;
}

testCase('Loading and API', () => {
  check('TrussLessons is a frozen object, and loads with no DOM', typeof TL === 'object' && Object.isFrozen(TL) && typeof document === 'undefined');
});

testCase('Every lesson has every part of the lesson format', () => {
  check('six lessons, numbered 1 to 6, with the five required topics first', TL.LESSONS.length === 6 && TL.LESSONS.every((l, i) => l.number === i + 1) &&
    TL.LESSONS.slice(0, 5).map((l) => l.id).join() === 'trusses,axial,supports,stress,stability');
  for (const l of TL.LESSONS) {
    const parts = { title: typeof l.title === 'string', objectives: l.objectives.length >= 2, prerequisites: l.prerequisites.length >= 1, intro: l.intro.length > 40,
      explanation: l.explanation.length >= 3, equations: l.equations.length >= 1, variables: l.variables.length >= 1, worked: typeof l.worked === 'function',
      interactive: !!(l.interactive && l.interactive.activity), practice: typeof l.practice === 'string', check: l.check.length >= 2, summary: l.summary.length > 40, misconceptions: l.misconceptions.length >= 1 };
    const missing = Object.keys(parts).filter((k) => !parts[k]);
    check(`lesson ${l.number} (${l.title}): all thirteen parts`, missing.length === 0, missing.join(', '));
    check(`lesson ${l.number}: every check question has a valid answer and an explanation`, l.check.every((x) => x.answer >= 0 && x.answer < x.options.length && x.why.length > 10));
    check(`lesson ${l.number}: its model is an existing example`, TM.EXAMPLES.some(([k]) => k === l.model));
  }
});

testCase('Worked examples use the solver\'s numbers (closed forms where they exist)', () => {
  for (const l of TL.LESSONS) {
    const m = TM.buildExample(l.model), r = analyse(m), w = l.worked(m, r);
    check(`lesson ${l.number}: the worked example is built from the real model`, Array.isArray(w) && w.length >= 3 && w.every((x) => typeof x.text === 'string' && (!x.q || Number.isFinite(x.q.value))));
  }
  const L = (id) => TL.lesson(id);
  const wf = L('trusses').worked(TM.buildExample('warren'), analyse(TM.buildExample('warren')));
  check('lesson 1: the Warren truss is determinate, m + r − 2j = 0', wf.find((x) => x.q && x.q.sym === 'm + r − 2j').q.value === 0);
  const af = TM.buildExample('aframe'), ra = analyse(af);
  const w3 = L('supports').worked(af, ra);
  near('lesson 3: each pin carries R_y = +50 kN (closed form, by symmetry)', w3.find((x) => x.q && x.q.sym === 'R_y (N1)').q.value, 50000, 1e-12);
  check('lesson 3: the reactions balance the load to round-off', Math.abs(w3.find((x) => x.q && x.q.sym === 'ΣF_y total').q.value) < 1e-9 * 100000);
  const w4 = L('stress').worked(af, ra);
  near('lesson 4: the bar force is the closed form −62.5 kN', w4[1].q.value, -62500, 1e-12);
  check('lesson 4: δ, N, σ and ε are the solver\'s own values', w4[0].q.value === ra.members[0].elong && w4[2].q.value === ra.members[0].stress && w4[3].q.value === ra.members[0].strain);
  const w6 = L('dsm').worked(af, ra);
  near('lesson 6: K[3x, 3x] = 2·(E·A/L)·c² = 28 800 kN/m (closed form)', w6[1].q.value, 2 * (200e9 * 1000e-6 / 5) * 0.36, 1e-14);
  near('lesson 6: u3y = −1.953125 mm (closed form in the example\'s title)', w6[2].q.value, -1.953125e-3, 1e-12);
  const ho = TM.buildExample('howe'), rh = analyse(ho), w5 = L('stability').worked(ho, rh);
  const k = rh.members.findIndex((x) => x.Pcr === w5[0].q.value);
  near('lesson 5: P_cr = π²EI/L² of the member named', w5[0].q.value, Math.PI * Math.PI * rh.members[k].E * rh.members[k].I / (rh.members[k].L ** 2), 1e-14);
  // for an unstable model no worked example may show a solver result: at most counts (m, r, j), which exist for any model
  check('a worked example shows no solver result for an unstable model (only counts, which every model has)', TL.LESSONS.every((l) => { const w = l.worked(TM.buildExample('mechanism'), analyse(TM.buildExample('mechanism'))); return w === null || w.every((it) => !it.q || it.q.kind === 'count'); }));
});

testCase('Challenges are judged on objective criteria from the model and the solver', () => {
  const L = (id) => TL.lesson(id);
  // lesson 5: the unstable panel fails until one diagonal is added in its open panel
  const mech = TM.buildExample('mechanism');
  check('lesson 5: the unstable panel does not pass as it is', !TL.evaluateChallenge(L('stability'), mech, analyse(mech)).passed);
  const n = (x, y) => mech.nodes.find((p) => p.x === x && p.y === y);
  mech.members.push(TM.makeMember(n(3, 0), n(6, 3), mech.groups[0]));
  const ev5 = TL.evaluateChallenge(L('stability'), mech, analyse(mech));
  check('... one diagonal makes it stable, and the challenge passes', ev5.passed && ev5.criteria.every((c) => c.pass));
  // lesson 3: two pins (4 restraints); a roller instead of one pin makes the two-bar frame a mechanism (2 + 3 − 6 = −1)
  const af = TM.buildExample('aframe');
  check('lesson 3: two pins (4 restraints) do not meet "exactly 3"', !TL.evaluateChallenge(L('supports'), af, analyse(af)).passed);
  const feet = af.nodes.filter((p) => p.y === 0);
  TM.setSupport(feet.find((p) => p.x === 6), 'rollerX');
  check('... a pin and a roller alone: the bars spread, a mechanism, so it does not pass', !analyse(af).ok && !TL.evaluateChallenge(L('supports'), af, analyse(af)).passed);
  af.members.push(TM.makeMember(feet[0], feet[1], af.groups[0]));
  const ev3 = TL.evaluateChallenge(L('supports'), af, analyse(af));
  check('... adding the tie between the feet makes it stable with 3 restraints: it passes', ev3.passed && analyse(af).ok);
  near('... and the tie carries the closed-form +37.5 kN (62.5 kN × 0.6)', analyse(af).members[2].force, 37500, 1e-12);
  // lesson 4: |σ| = 62.5 kN / 1000 mm² = 62.5 MPa > 50; with A = 1300 mm², 48.1 MPa
  const a4 = TM.buildExample('aframe');
  check('lesson 4: 62.5 MPa in the bars does not meet "at most 50 MPa"', !TL.evaluateChallenge(L('stress'), a4, analyse(a4)).passed);
  a4.groups.forEach((g) => { g.A = 1300e-6; g.shape = { type: 'custom' }; });
  check('... with A = 1300 mm² (48.1 MPa) it passes', TL.evaluateChallenge(L('stress'), a4, analyse(a4)).passed);
  // lesson 1 and 2
  check('lesson 1: an empty model does not pass; the Warren truss does', !TL.evaluateChallenge(L('trusses'), TM.emptyModel(), null).passed && TL.evaluateChallenge(L('trusses'), TM.buildExample('warren'), analyse(TM.buildExample('warren'))).passed);
  const p = TL.emptyProgress();
  check('lesson 2: passes only once the Pratt prediction was all correct', !TL.evaluateChallenge(L('axial'), af, null, p).passed && TL.evaluateChallenge(L('axial'), af, null, Object.assign(p, { exercises: { 'predict:pratt': true } })).passed);
  check('lesson 6 has no challenge', TL.evaluateChallenge(L('dsm'), af, null) === null);
  const q = TL.checkAnswer(L('stress'), 0, 2);
  check('the understanding check marks an answer and explains it', q.correct && /equilibrium/.test(q.why) && !TL.checkAnswer(L('stress'), 0, 0).correct);
});

testCase('Phase 1 accuracy fixes in the lesson text (E2, E3, E6, E7)', () => {
  const L = (id) => TL.lesson(id);
  const all = (l) => [l.intro, ...l.explanation, l.summary, ...l.check.map((x) => `${x.q} ${x.options.join(' ')} ${x.why}`), ...l.misconceptions.flat()].join('\n');
  const s3 = all(L('supports'));
  // E2: a roller fixes the direction normal to its surface (rollerX fixes u_y, rollerY fixes u_x, inclined fixes y′)
  check('E2: lesson 3 no longer says a roller "can only push across that surface"', !/so it can only push across that surface/.test(s3));
  check('E2: the member sentence of lesson 2 stays ("can only push or pull along its own line")', /can only push or pull along its own line/.test(all(L('axial'))));
  check('E2: a roller fixes the direction normal to its surface and leaves it free along the surface', /normal \(perpendicular\) to the surface it rolls on/.test(s3) && /move freely along that surface/.test(s3));
  check('E2: horizontal, vertical-wall and inclined rollers are each described', /horizontal surface it fixes vertical movement/.test(s3) && /vertical wall it fixes horizontal movement/.test(s3) && /inclined roller fixes the movement normal to its incline/.test(s3));
  check('E2: restraints work both ways, and a real roller may lift off (check the sign)', /works both ways/.test(s3) && /lift off/.test(s3));
  // ... and the text agrees with the support model: the roller types fix the directions the text gives
  const sup = (type, angle) => { const n = TM.makeNode(0, 0); TM.setSupport(n, type, angle); return TM.supportRestraint(n.support); };
  const rx = sup('rollerX'), ry = sup('rollerY'), ri = sup('inclined', 30);
  check('E2: the model agrees: "roller u_y = 0" fixes y only, "roller u_x = 0" fixes x only, the inclined roller fixes only y′ of its rotated frame', rx.fixY && !rx.fixX && ry.fixX && !ry.fixY && ri.fixY && !ri.fixX && ri.angle === 30, JSON.stringify([rx, ry, ri]));
  // E3: three whole-truss equations give the reactions only with three independent restraints
  check('E3: lesson 3 no longer says the three equations "give the reactions of a determinate truss"', !/give the reactions of a determinate truss/.test(s3));
  check('E3: three equations suffice with exactly three restraints; the two-pin A-frame needs joint equations as well', /exactly three independent restraints/.test(s3) && /four restraints/.test(s3) && /equations of the joints/.test(s3));
  check('E3: indeterminacy is tied to compatibility and the stiffness solution', /compatibility/.test(s3) && /stiffness solution/.test(s3));
  // E7: doubling A leaves determinate forces unchanged only without self-weight
  const q4 = L('stress').check[0];
  check('E7: the lesson 4 question states its assumption (nodal loads only, no self-weight)', /no self-weight/.test(q4.q) && q4.answer === 2 && q4.options.length === 3);
  check('E7: the explanation names the self-weight exception', /self-weight grows with A/.test(q4.why));
  check('E7: the misconception text carries the same caveat', /Self-weight is an exception/.test(all(L('stress'))));
  // E6: zero-force rules with their assumptions, and symmetry is not a zero-force test
  const s2 = all(L('axial'));
  check('E6: both joint rules state "no load and no support", and that they fail at a loaded or supported joint', (s2.match(/no load and no support/g) || []).length >= 2 && /Neither rule applies at a joint that carries a load or a support reaction/.test(s2));
  check('E6: symmetry alone proves nothing; mirror members carry equal, mostly non-zero, forces', /Symmetry alone proves nothing/.test(s2) && /mirror members carry equal forces/.test(s2));
  check('E6: the Warren explanation combines symmetry with joint equilibrium', /Warren truss/.test(s2) && /vertical equilibrium/.test(s2));
  // stable ids are unchanged
  const ids = JSON.stringify(TL.LESSONS.map((l) => [l.id, l.challenge && l.challenge.id]));
  check('lesson ids and challenge ids are unchanged', ids === JSON.stringify([['trusses', 'stable-truss'], ['axial', 'predict-all'], ['supports', 'three-restraints'], ['stress', 'stress-limit'], ['stability', 'fix-mechanism'], ['dsm', null]]), ids);
});

testCase('Lesson progress in storage: safe under failures', () => {
  const key = TL.PROGRESS_KEYS.user;
  let s = fakeStorage();
  let r = TL.loadProgress(s, key);
  check('no stored progress: an empty record', r.ok && r.progress.completed.length === 0 && r.progress.current === null);
  const p = Object.assign(TL.emptyProgress(), { current: 'axial', completed: ['trusses', 'trusses', 'nope'], exercises: { 'quiz:axial:0': true, bad: 'x' } });
  check('saving writes a normalised record (duplicates and unknown lessons dropped) and reads it back', TL.saveProgress(s, key, p, {}).saved && JSON.parse(s.data.get(key)).completed.join() === 'trusses' && !('bad' in JSON.parse(s.data.get(key)).exercises));
  r = TL.loadProgress(s, key);
  check('reading it back gives the same progress', r.ok && r.progress.current === 'axial' && r.progress.exercises['quiz:axial:0'] === true);
  s = fakeStorage({ [key]: '{not json' });
  r = TL.loadProgress(s, key);
  check('unreadable stored text: empty progress, and the text is kept for a backup', r.ok && r.unreadable === '{not json' && r.progress.completed.length === 0);
  const st = { unreadable: r.unreadable };
  check('the first save copies the unreadable text to KEY.unreadable before replacing it', TL.saveProgress(s, key, TL.emptyProgress(), st).saved && s.data.get(`${key}.unreadable`) === '{not json');
  s.data.set(`${key}.unreadable`, 'older backup');
  TL.saveProgress(s, key, TL.emptyProgress(), { unreadable: 'newer junk' });
  check('an existing backup is never overwritten', s.data.get(`${key}.unreadable`) === 'older backup');
  s = fakeStorage({ [key]: JSON.stringify({ version: 1, completed: ['trusses'] }) });
  s.failGet = true;
  r = TL.loadProgress(s, key);
  check('a read that fails is not taken for "no progress"', !r.ok);
  s.failGet = false;
  check('... and nothing is written after it', !TL.saveProgress(s, key, TL.emptyProgress(), { readFailed: true }).saved && JSON.parse(s.data.get(key)).completed.join() === 'trusses');
  s.failSet = true;
  check('a write the browser refuses is reported as not saved', !TL.saveProgress(s, key, TL.emptyProgress(), {}).saved);
  s.failSet = false; s.corrupt = true;
  check('a write that does not read back is reported as not saved', !TL.saveProgress(s, key, TL.emptyProgress(), {}).saved);
  check('smoke mode has its own key, never the user\'s', TL.PROGRESS_KEYS.smoke !== TL.PROGRESS_KEYS.user && /smoke-test/.test(TL.PROGRESS_KEYS.smoke));
});

/* =====================================================================
 * Learning progress version 2 (Phase 2 milestone 2.5; architecture §9.4.2, §9.5, §10; roadmap 2.5)
 *
 * Every storage here is a stand-in (store2): nothing touches a browser. Each failure-matrix check is named
 * "[matrix] …" and asserts that the stored v1 text and the last good v2 text (or its numbered backup) still exist
 * byte-for-byte. Times are T0 plus fixed offsets; seeds are fixed constants.
 * ===================================================================== */
const DAY = 86400000;
const T0 = 1764547200000; // 2025-12-01T00:00:00Z
const K2 = TL.PROGRESS_V2_KEYS.user, B2 = TL.PROGRESS_V2_KEYS.backup, K1 = TL.PROGRESS_KEYS.user;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rankState = (st) => TA.STATES.indexOf(st);
const throws = (fn, Type) => { try { fn(); return false; } catch (e) { return !Type || e instanceof Type; } };
function deepFreeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => deepFreeze(o[k])); } return o; }
const V1TEXT = JSON.stringify({ version: 1, current: 'stress', completed: ['axial', 'stress'], exercises: { 'quiz:axial:0': true, 'predict:pratt': true, 'quiz:stress:0': true }, challenges: { 'stress-limit': true } });
const STORES = []; // every stand-in storage of these tests: checked at the end for writes to v1 keys

/**
 * A storage stand-in. Switches: failGet / failSet (sets of keys, '*' for every key), corrupt (keys whose writes are
 * truncated to 5 characters), rewrite (key → other text written instead), failGetAfterSet (keys whose reads throw
 * once they have been written), quota (total characters allowed), down (every call throws). `log` records every call.
 */
function store2(init) {
  const data = new Map(Object.entries(init || {}));
  const s = {
    data, log: [], failGet: new Set(), failSet: new Set(), corrupt: new Set(), rewrite: new Map(), failGetAfterSet: new Set(), written: new Set(), quota: Infinity, down: false,
    getItem(k) {
      s.log.push(['get', k]);
      if (s.down || s.failGet.has('*') || s.failGet.has(k) || (s.failGetAfterSet.has(k) && s.written.has(k))) throw new Error('read refused');
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      s.log.push(['set', k]);
      if (s.down || s.failSet.has('*') || s.failSet.has(k)) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }
      let text = String(v);
      let used = 0; data.forEach((x, key) => { if (key !== k) used += key.length + x.length; });
      if (used + k.length + text.length > s.quota) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }
      if (s.corrupt.has(k)) text = text.slice(0, 5); else if (s.rewrite.has(k)) text = s.rewrite.get(k);
      data.set(k, text); s.written.add(k);
    },
    removeItem(k) { s.log.push(['remove', k]); if (s.down) throw new Error('storage unavailable'); data.delete(k); },
  };
  STORES.push(s);
  return s;
}
const sets = (s) => s.log.filter((e) => e[0] !== 'get').map((e) => `${e[0]} ${e[1]}`);
const v1Kept = (s) => s.data.get(K1) === V1TEXT;

/** A stand-in curriculum holding legacy units, as milestone 2.6 will register them (SP3; architecture §4.2). The tags are test data, not the reviewed tags of 2.6. */
function legacyWorld(extra) {
  const units = [
    { id: 'L1', status: 'ready', legacy: { lessonId: 'trusses', covers: ['truss'], coversWith: [], aliases: ['quiz:trusses:0', 'quiz:trusses:1', 'challenge:stable-truss'], itemTags: { 'quiz:trusses:0': ['truss'], 'challenge:stable-truss': ['truss', 'stability'] } } },
    { id: 'L2', status: 'ready', legacy: { lessonId: 'axial', covers: ['axial-force', 'tension'], coversWith: [], aliases: ['quiz:axial:0', 'quiz:axial:1', 'predict:pratt', 'challenge:predict-all'], itemTags: { 'quiz:axial:0': ['axial-force'], 'quiz:axial:1': ['axial-force'], 'predict:pratt': ['tension'], 'challenge:predict-all': ['tension'] } } },
    { id: 'L4', status: 'ready', legacy: { lessonId: 'stress', covers: ['stress'], coversWith: [], aliases: ['quiz:stress:0', 'challenge:stress-limit'], itemTags: { 'quiz:stress:0': ['stress'], 'challenge:stress-limit': ['stress'] } } },
  ].concat(extra || []);
  const concepts = { truss: { id: 'truss', misconceptions: [] }, 'axial-force': { id: 'axial-force', misconceptions: [] }, tension: { id: 'tension', misconceptions: [] }, stress: { id: 'stress', misconceptions: ['mis.stress'] }, stability: { id: 'stability', misconceptions: [] } };
  return { units: () => units.slice(), unit: (id) => units.find((u) => u.id === id) || null, item: () => null, concept: (id) => concepts[id] || null, misconception: (id) => (id === 'mis.stress' ? { id, concepts: ['stress'] } : null) };
}
const LW = legacyWorld();
const v1Record = () => JSON.parse(V1TEXT);
const attempt = (over) => Object.assign({ item: 'X.q1', sittingId: null, at: T0, seed: 7, ok: true, first: true, hints: 0, finalHint: false, level: 2, via: 'practice' }, over || {});
/** A loaded status as after reading `text` (or nothing) from K2. */
const fresh = (s) => TL.loadProgressV2(s, K2, TC);

/** A v2 record built by TrussAssessment on the real registry (the F1 and O2 prototypes): a completed F1 check, a generated and a static practice answer, an open O2 test-out. */
function realRecord() {
  let p = TL.emptyProgressV2();
  const F1 = TC.unit('F1');
  p = TA.recordIntroduced(p, F1.teaches, T0);
  const s = TA.startSitting(p, { unit: 'F1', kind: 'check' }, TC, null, T0 + 60000, 20251201);
  p = s.progress;
  p.sittings[s.sittingId].slots.forEach((sl, i) => { p = TA.recordAttempt(p, { item: sl.item, sittingId: s.sittingId, seed: sl.seed, ok: true, hints: 0 }, TC, null, T0 + 120000 + i * 1000); });
  p = TA.closeSitting(p, s.sittingId, TC, null, T0 + 600000).progress;
  p = TA.recordAttempt(p, { item: 'F1.q2', sittingId: null, seed: 4242, ok: false, hints: 0, via: 'practice' }, TC, null, T0 + DAY);
  p = TA.recordAttempt(p, { item: 'F1.q3', sittingId: null, seed: null, ok: true, hints: 0, via: 'practice' }, TC, null, T0 + DAY + 1000);
  const o = TA.startSitting(p, { unit: 'O2', kind: 'test-out' }, TC, null, T0 + 2 * DAY, 99);
  p = o.progress;
  const sl0 = p.sittings[o.sittingId].slots[0];
  p = TA.recordAttempt(p, { item: sl0.item, sittingId: o.sittingId, seed: sl0.seed, ok: true, hints: 0 }, TC, null, T0 + 2 * DAY + 1000);
  return { progress: p, f1: s.sittingId, o2: o.sittingId };
}

testCase('Progress v2: keys, API and the empty record (architecture §2.7, §10.1, §10.2)', () => {
  check('the v2 keys of architecture §10.1, apart from every v1 key', K2 === 'trusslab.learn.v2' && TL.PROGRESS_V2_KEYS.smoke === 'trusslab.smoke-test.learn.v2' && B2 === 'trusslab.learn.v2.unreadable' && TL.PROGRESS_V2_KEYS.smokeBackup === 'trusslab.smoke-test.learn.v2.unreadable'
    && Object.values(TL.PROGRESS_V2_KEYS).every((k) => Object.values(TL.PROGRESS_KEYS).indexOf(k) < 0 && !/learn\.v1/.test(k)) && Object.isFrozen(TL.PROGRESS_V2_KEYS));
  const bk = TL.progressV2BackupKeys(K2);
  check('twenty numbered backups: .unreadable, .unreadable.2 … .unreadable.20', bk.length === 20 && bk[0] === B2 && bk[1] === `${B2}.2` && bk[19] === `${B2}.20`);
  check('the v1 API is kept unchanged (architecture §2.7)', ['LESSONS', 'lesson', 'evaluateChallenge', 'checkAnswer', 'PROGRESS_KEYS', 'emptyProgress', 'normaliseProgress', 'loadProgress', 'saveProgress'].every((k) => k in TL) && TL.PROGRESS_KEYS.user === 'trusslab.learn.v1');
  const s = store2({ [K1]: V1TEXT });
  check('the v2 functions refuse a v1 key, or any other key, before touching storage', [K1, TL.PROGRESS_KEYS.smoke, `${K1}.unreadable`, 'trusslab.session.v2', B2, undefined].every((k) =>
    throws(() => TL.loadProgressV2(s, k), TypeError) && throws(() => TL.saveProgressV2(s, k, TL.emptyProgressV2(), { readFailed: false }), TypeError) && throws(() => TL.openProgressV2(s, k, TC, T0), TypeError) && throws(() => TL.progressV2BackupKeys(k), TypeError))
    && s.log.length === 0);
  const e = TL.emptyProgressV2();
  check('the empty record has the §10.2 top-level fields, the current thresholds profile and no merged v1 facts',
    same(e, { format: 'trusslab-learn-progress', version: 2, thresholdsProfile: TA.DEFAULT_CONFIG.profile, units: {}, concepts: {}, sittings: {}, sittingCounters: {}, aliases: {}, legacy: { v1: { mergedAt: null, completed: [], exercises: [], challenges: [] } } }));
  check('emptyProgressV2 returns a new object each time', TL.emptyProgressV2() !== TL.emptyProgressV2());
});

testCase('Progress v2: normalisation (architecture §10.3 step 5)', () => {
  const base = realRecord().progress;
  const n1 = TL.normaliseProgressV2(deepFreeze(JSON.parse(JSON.stringify(base))), TC);
  check('a record built by TrussAssessment normalises unchanged, with nothing dropped, and the frozen input is not changed', n1.dropped === 0 && same(n1.progress, base));
  check('normalisation is idempotent (normalising again changes nothing)', same(TL.normaliseProgressV2(n1.progress, TC).progress, n1.progress) && TL.normaliseProgressV2(n1.progress).dropped === 0);
  // Unknown fields at every level are kept, and unknown ids are kept (§10.3).
  const u = JSON.parse(JSON.stringify(base));
  u.future = { nested: [1, 'two'] };
  u.units.Z99 = { status: 'in-progress', since: T0, futureUnit: true };
  const c0 = Object.keys(u.concepts)[0];
  u.concepts[c0].futureConcept = 'x';
  u.concepts[c0].attempts[0].futureAttempt = 3;
  u.concepts[c0].runs.futureRuns = 1;
  u.concepts['unknown-concept'] = { state: 'introduced', reinforce: false, introducedAt: T0, demonstratedAt: null, masteredAt: null, attempts: [attempt({ item: 'Q9.q1' })], runs: { fail: 0, ok: 0 } };
  const sid = Object.keys(u.sittings)[0];
  u.sittings[sid].futureSitting = null;
  u.sittings[sid].slots[0].futureSlot = 'y';
  u.legacy.v1.futureLegacy = [];
  u.legacy.v2 = { later: true };
  const text = JSON.stringify(u);
  const s = store2({ [K2]: text });
  let r = fresh(s);
  check('a record with unknown fields at every level loads with nothing dropped, and keeps them', r.source === 'stored' && r.dropped === 0 && JSON.stringify(r.progress) === text);
  const w = TL.saveProgressV2(s, K2, r.progress, r.status);
  check('... and round-trips byte-equal through read and write (the §10.3 test; here no write was even needed)', w.saved && s.data.get(K2) === text);
  const s2 = store2();
  const st2 = fresh(s2).status;
  check('... written to an empty key, it reads back byte-equal', TL.saveProgressV2(s2, K2, u, st2).saved && s2.data.get(K2) === text && JSON.stringify(fresh(s2).progress) === text);
  // Malformed entries of known fields are dropped with a count; their neighbours are kept.
  const m = JSON.parse(JSON.stringify(base));
  m.units.BAD = { status: 'finished', since: T0 };
  m.units.BAD2 = { status: 'complete' };
  m.concepts.broken = { state: 'genius', reinforce: false, introducedAt: null, demonstratedAt: null, masteredAt: null, attempts: [] };
  m.concepts.half = { state: 'demonstrated', reinforce: false, introducedAt: T0, demonstratedAt: T0, masteredAt: null, attempts: [] }; // no demonstratedIn or review
  m.concepts[c0].attempts.push(attempt({ level: 7 }), attempt({ via: 'guess' }), attempt({ seed: 1.5 }), 'nope');
  m.sittings['F1:check:9'] = { unit: 'F2', kind: 'check', status: 'open', startedAt: T0, closedAt: null, seed: 1, slots: [{ item: 'F1.q4', alt: null, seed: 1, answered: null, ok: null, finalHint: null, level: null }] };
  m.sittingCounters['Z1:check'] = 0;
  m.aliases['predict:howe'] = 'yes';
  m.current = { unit: 'F1', section: -1 };
  m.legacy.v1.completed.push(3, 'axial', 'axial');
  const nm = TL.normaliseProgressV2(m, TC);
  check('malformed entries are dropped with a count: 2 units, 2 concepts, 4 attempts, 1 sitting, 1 counter, 1 alias, current, 2 legacy entries = 14', nm.dropped === 14, `dropped ${nm.dropped}`);
  check('... and only they: the valid neighbours are kept unchanged', !('BAD' in nm.progress.units) && !('broken' in nm.progress.concepts) && !('half' in nm.progress.concepts) && same(nm.progress.concepts[c0].attempts, base.concepts[c0].attempts)
    && !('F1:check:9' in nm.progress.sittings) && same(nm.progress.sittings, base.sittings) && !('current' in nm.progress) && same(nm.progress.legacy.v1.completed, ['axial']) && same(nm.progress.sittingCounters, base.sittingCounters));
  const t = TL.normaliseProgressV2({ format: 'trusslab-learn-progress', version: 2 });
  check('a v2 record missing its required collections is given them empty, each counted', t.dropped === 7 && same(Object.keys(t.progress), ['format', 'version', 'thresholdsProfile', 'units', 'concepts', 'sittings', 'sittingCounters', 'aliases', 'legacy']));
  check('not v2 progress: another format, version 1 or "2", an array → progress null with the reason', [{ format: 'other', version: 2 }, { format: 'trusslab-learn-progress', version: 1 }, { format: 'trusslab-learn-progress', version: '2' }, [], null, JSON.parse(V1TEXT)].every((x) => { const r2 = TL.normaliseProgressV2(x); return r2.progress === null && typeof r2.error === 'string'; }));
  check('a newer version (3) → progress null and newer: 3, never parsed as version 2', TL.normaliseProgressV2({ format: 'trusslab-learn-progress', version: 3, units: 'anything' }).newer === 3);
  check('a curriculum that is not a registry is refused', throws(() => TL.normaliseProgressV2(base, {}), TypeError));
});

testCase('Progress v2: reading and verified writing (architecture §10.3)', () => {
  let s = store2({ [K1]: V1TEXT });
  let r = TL.loadProgressV2(s, K2, TC);
  check('missing key: ok, source "missing", an empty record, and nothing written', r.ok && r.source === 'missing' && same(r.progress, TL.emptyProgressV2()) && sets(s).length === 0);
  const { progress } = realRecord();
  let w = TL.saveProgressV2(s, K2, progress, r.status);
  check('a save writes the normalised JSON text and reports its size', w.saved && s.data.get(K2) === JSON.stringify(progress) && w.bytes === s.data.get(K2).length);
  check('... the write was set, then read back (verified), and touched only the v2 key', same(sets(s), [`set ${K2}`]) && s.log.filter((e) => e[0] === 'get' && e[1] === K2).length >= 2);
  r = TL.loadProgressV2(s, K2, TC);
  check('VS9 (headless): the written record reads back and normalises to the same state', r.source === 'stored' && r.dropped === 0 && same(r.progress, progress));
  check('VS9: every concept state, the unit status and the sittings as the page would read them are unchanged',
    Object.keys(progress.concepts).every((c) => same(TA.conceptState(r.progress, c, null, T0 + 3 * DAY), TA.conceptState(progress, c, null, T0 + 3 * DAY)))
    && TA.unitStatus(r.progress, 'F1', TC) === 'complete' && Object.keys(progress.sittings).every((id) => same(TA.sittingView(r.progress, id), TA.sittingView(progress, id))));
  const n0 = s.log.length;
  w = TL.saveProgressV2(s, K2, r.progress, r.status);
  check('saving the same record again writes nothing (unchanged)', w.saved && w.unchanged === true && s.log.slice(n0).every((e) => e[0] === 'get'));
  check('the v1 text is never changed by reading or writing v2', v1Kept(s));
  check('a save without the status of a load is refused (nothing is written without a successful read first)', TL.saveProgressV2(s, K2, progress, undefined).stage === 'status' && TL.saveProgressV2(s, K2, progress, {}).stage === 'status');
  check('a v1 record given to saveProgressV2 is refused (stage normalise), and nothing is written', (() => { const before = s.data.get(K2); const x = TL.saveProgressV2(s, K2, v1Record(), r.status); return !x.saved && x.stage === 'normalise' && s.data.get(K2) === before; })());
  check('no storage: load reports it (not "missing") and save refuses', TL.loadProgressV2(null, K2).source === 'no-storage' && !TL.loadProgressV2(null, K2).ok && TL.saveProgressV2(null, K2, progress, { readFailed: false }).stage === 'storage');
  // An open sitting survives a write and a re-read, can be resumed, and the counters never decrease.
  const real = realRecord();
  s = store2();
  TL.saveProgressV2(s, K2, real.progress, fresh(s).status);
  r = fresh(s);
  const open = r.progress.sittings[real.o2];
  check('an open sitting survives a write and a re-read, with its slots, seeds and first answer', open.status === 'open' && same(open, real.progress.sittings[real.o2]) && open.slots[0].answered !== null && open.slots[1].answered === null);
  let p = r.progress;
  open.slots.slice(1).forEach((sl, i) => { p = TA.recordAttempt(p, { item: sl.item, sittingId: real.o2, seed: sl.seed, ok: true, hints: 0 }, TC, null, T0 + 3 * DAY + i); });
  const closed = TA.closeSitting(p, real.o2, TC, null, T0 + 3 * DAY + 100);
  check('... and it can be resumed after the re-read: answered and closed, the O2 test-out passes', closed.outcome && closed.outcome.passed === true && TA.unitStatus(closed.progress, 'O2', TC) === 'tested-out');
  const before = JSON.parse(JSON.stringify(r.progress.sittingCounters));
  TL.saveProgressV2(s, K2, closed.progress, r.status);
  const after = fresh(s).progress.sittingCounters;
  check('the sitting counters never decrease through writes and re-reads', Object.keys(before).every((k) => after[k] >= before[k]) && same(after, closed.progress.sittingCounters));
});

testCase('Progress v2: presentation seeds (review E2 of 2.4; architecture §9.4.2)', () => {
  const real = realRecord();
  const s = store2();
  TL.saveProgressV2(s, K2, real.progress, fresh(s).status);
  const p = fresh(s).progress;
  const gen = p.concepts['squared-unit-conversion'].attempts.find((a) => a.item === 'F1.q2');
  check('a generated item answered outside a sitting keeps its presentation seed through save and reload', gen && gen.seed === 4242 && gen.sittingId === null && gen.via === 'practice');
  const it = TC.item('F1.q2');
  check('... which regenerates exactly the instance the learner saw (item id + seed)', same(TA.generate(it, gen.seed), TA.generate(it, 4242)));
  check('... and the stored verdict and level are kept, never re-judged from a regenerated item', gen.ok === false && gen.level === it.level && gen.first === true);
  const stat = p.concepts['squared-unit-conversion'].attempts.find((a) => a.item === 'F1.q3');
  check('a static item needs no seed: null is stored and kept', stat && stat.seed === null && TC.item('F1.q3').generate === undefined);
  const sit = p.sittings[real.f1];
  const inSitting = Object.keys(p.concepts).map((c) => p.concepts[c].attempts.filter((a) => a.sittingId === real.f1)).reduce((a, b) => a.concat(b), []);
  check('attempts in a sitting (4 unit records, plus the dependent record of F1.q7 on scientific-notation) keep the slot seed of their slot, and the sitting keeps its own seed', inSitting.filter((a) => a.via === 'unit').length === 4 && inSitting.some((a) => a.via === 'dependent') && inSitting.every((a) => sit.slots.some((sl) => sl.item === a.item && sl.seed === a.seed)) && sit.seed === 20251201);
  const merged = TL.mergeV1(p, v1Record(), LW, T0 + 5 * DAY).progress;
  check('a merge leaves every existing seed unchanged; merged v1 facts carry seed null', same(merged.concepts['squared-unit-conversion'].attempts, p.concepts['squared-unit-conversion'].attempts)
    && Object.keys(merged.concepts).every((c) => merged.concepts[c].attempts.every((a) => a.via !== 'v1' || a.seed === null)));
});

testCase('Progress v2: stored run counters across reloads (review E3; architecture §9.5)', () => {
  const W = {
    unit: (id) => (id === 'U1' ? { id: 'U1', teaches: ['alpha'], objectives: [{ id: 'o', concepts: ['alpha'], level: 1 }], check: { items: ['U1.q1', 'U1.q2'] } } : null),
    item: (id) => ({ 'U1.q1': { id: 'U1.q1', type: 'choice', level: 1, concepts: ['alpha'] }, 'U1.q2': { id: 'U1.q2', type: 'choice', level: 1, concepts: ['alpha'] }, 'U1.q3': { id: 'U1.q3', type: 'choice', level: 1, concepts: ['alpha'] } })[id] || null,
    concept: (id) => (id === 'alpha' ? { id, misconceptions: ['mis.alpha'] } : null), misconception: (id) => (id === 'mis.alpha' ? { id, concepts: ['alpha'] } : null), units: () => [],
  };
  const rec = (p, item, ok, via, t, seed) => TA.recordAttempt(p, { item, sittingId: null, seed, ok, hints: 0, via }, W, null, t);
  // demonstrated at T0 + 1 h, then two failed reviews (flag set)
  let p = TL.emptyProgressV2();
  const s0 = TA.startSitting(p, { unit: 'U1', kind: 'check' }, W, null, T0, 5);
  p = s0.progress;
  p.sittings[s0.sittingId].slots.forEach((sl, i) => { p = TA.recordAttempt(p, { item: sl.item, sittingId: s0.sittingId, seed: sl.seed, ok: true }, W, null, T0 + i); });
  p = TA.closeSitting(p, s0.sittingId, W, null, T0 + 3600000).progress;
  p = rec(rec(p, 'U1.q1', false, 'review', T0 + DAY, 1), 'U1.q2', false, 'review', T0 + 2 * DAY, 2);
  check('setup: two failed reviews flag the concept, runs { fail: 2, ok: 0 }', p.concepts.alpha.reinforce === true && same(p.concepts.alpha.runs, { fail: 2, ok: 0 }));
  // The E3 case across a reload: one correct review, seven practice answers, save and reload, a second correct review.
  p = rec(p, 'U1.q3', true, 'review', T0 + 3 * DAY, 3);
  for (let i = 0; i < 7; i++) p = rec(p, 'U1.q1', true, 'practice', T0 + 3 * DAY + (i + 1) * 1000, 100 + i);
  let s = store2();
  TL.saveProgressV2(s, K2, p, fresh(s).status);
  let r = TL.loadProgressV2(s, K2, W);
  check('the run counters survive a save and a reload unchanged ({ fail: 0, ok: 1 })', same(r.progress.concepts.alpha.runs, { fail: 0, ok: 1 }) && same(r.progress.concepts.alpha.runs, p.concepts.alpha.runs));
  const q = rec(r.progress, 'U1.q2', true, 'review', T0 + 4 * DAY, 4);
  check('E3 after a reload: the second correct review clears the flag, although the first was trimmed from the kept attempts', q.concepts.alpha.reinforce === false && same(q.concepts.alpha.runs, { fail: 0, ok: 2 }) && !q.concepts.alpha.attempts.some((a) => a.item === 'U1.q3'));
  // Saving, reloading and merging never change the counters.
  let cur = r.progress;
  for (let i = 0; i < 3; i++) { TL.saveProgressV2(s, K2, cur, r.status); r = TL.loadProgressV2(s, K2, W); cur = TL.mergeV1(r.progress, v1Record(), legacyWorld(), T0 + 5 * DAY + i).progress; }
  check('three rounds of save, reload and merge (with v1 facts absorbed) leave the counters unchanged', same(cur.concepts.alpha.runs, { fail: 0, ok: 1 }));
  const n0 = s.log.filter((e) => e[0] === 'set').length;
  TL.saveProgressV2(s, K2, r.progress, r.status); TL.saveProgressV2(s, K2, r.progress, r.status);
  check('repeated saves of the same record write nothing and change no counter', s.log.filter((e) => e[0] === 'set').length === n0 && same(fresh(s).progress.concepts.alpha.runs, { fail: 0, ok: 1 }));
  // A record without counters (written before 2.5) is given them once.
  const old = JSON.parse(JSON.stringify(p));
  delete old.concepts.alpha.runs;
  s = store2({ [K2]: JSON.stringify(old) });
  r = TL.loadProgressV2(s, K2, W);
  check('a stored record without run counters is given them once, derived from its kept attempts as 2.4 read them ({ fail: 0, ok: 1 })', r.source === 'stored' && r.dropped === 0 && same(r.progress.concepts.alpha.runs, { fail: 0, ok: 1 }));
  check('... loading never writes (the derived counters are stored with the next save)', sets(s).length === 0);
  TL.saveProgressV2(s, K2, r.progress, r.status);
  const stored = JSON.parse(s.data.get(K2)).concepts.alpha.runs;
  const tweaked = JSON.parse(s.data.get(K2));
  tweaked.concepts.alpha.runs = { fail: 0, ok: 5 };
  s = store2({ [K2]: JSON.stringify(tweaked) });
  check('... once present they are stored, and a stored value is never re-derived on reload (5 stays 5)', same(stored, { fail: 0, ok: 1 }) && TL.loadProgressV2(s, K2, W).progress.concepts.alpha.runs.ok === 5);
  check('without a curriculum the counters are not invented: a record without them keeps none', !('runs' in TL.loadProgressV2(store2({ [K2]: JSON.stringify(old) }), K2).progress.concepts.alpha));
  const bad = JSON.parse(JSON.stringify(p));
  bad.concepts.alpha.runs = { fail: -1, ok: 0 };
  const nb = TL.normaliseProgressV2(bad, W);
  check('malformed counters are dropped (counted) and derived again', nb.dropped === 1 && same(nb.progress.concepts.alpha.runs, { fail: 0, ok: 1 }));
  check('the counters are internal: the concept state the page reads does not expose them', !('runs' in TA.conceptState(q, 'alpha', null, T0 + 5 * DAY)));
});

testCase('Progress v2: numbered backups (architecture §10.1, §10.3; TrussModel.backupUnreadable)', () => {
  let s = store2({ [K1]: V1TEXT, [K2]: '{"format":"trusslab-learn-progress","version":2,' });
  let r = TL.loadProgressV2(s, K2, TC);
  check('unreadable v2 text is backed up to .unreadable, byte-for-byte, and the start is empty', r.ok && r.source === 'unreadable' && same(r.progress, TL.emptyProgressV2()) && r.backup.ok && r.backup.key === B2 && s.data.get(B2) === '{"format":"trusslab-learn-progress","version":2,');
  check('... the stored text itself is not replaced by reading', s.data.get(K2) === '{"format":"trusslab-learn-progress","version":2,' && v1Kept(s));
  const w = TL.saveProgressV2(s, K2, realRecord().progress, r.status);
  check('... the first save then writes the new record; the backup stays', w.saved && s.data.get(B2) === '{"format":"trusslab-learn-progress","version":2,' && v1Kept(s));
  check('reading the same unreadable text again does not add a second backup', (() => { const x = store2({ [K2]: 'junk', [B2]: 'junk' }); TL.loadProgressV2(x, K2); return x.data.get(B2) === 'junk' && !x.data.has(`${B2}.2`); })());
  check('text of another format, or version 1 under the v2 key, is unreadable: backed up, never parsed as v2', ['{"format":"x","version":2}', V1TEXT, '{"format":"trusslab-learn-progress","version":"2"}'].every((t) => { const x = store2({ [K2]: t }); const y = TL.loadProgressV2(x, K2); return y.source === 'unreadable' && x.data.get(B2) === t; }));
  // Collisions up to 20.
  const full = {};
  TL.progressV2BackupKeys(K2).forEach((k, i) => { full[k] = `older backup ${i + 1}`; });
  const nineteen = Object.assign({}, full);
  delete nineteen[`${B2}.20`];
  s = store2(Object.assign({ [K2]: 'newest junk', [K1]: V1TEXT }, nineteen));
  r = TL.loadProgressV2(s, K2);
  check('backup collisions: with 19 different backups the new one goes to .unreadable.20, and none of the 19 is overwritten', r.backup.ok && r.backup.key === `${B2}.20` && s.data.get(`${B2}.20`) === 'newest junk' && Object.keys(nineteen).every((k) => s.data.get(k) === nineteen[k]));
  s = store2(Object.assign({ [K2]: 'newest junk', [K1]: V1TEXT }, full));
  r = TL.loadProgressV2(s, K2);
  check('[matrix] backup collisions at 20: the backup fails, the text is kept in status.corrupt', !r.backup.ok && r.status.corrupt === 'newest junk' && /20 backups/.test(r.backup.error));
  const x = TL.saveProgressV2(s, K2, TL.emptyProgressV2(), r.status);
  check('[matrix] ... and every write is refused (stage backup): the unreadable text, the 20 backups and v1 are byte-for-byte unchanged', !x.saved && x.stage === 'backup' && s.data.get(K2) === 'newest junk' && Object.keys(full).every((k) => s.data.get(k) === full[k]) && v1Kept(s));
  // Malformed entries dropped by normalisation: the original is backed up before it is replaced.
  const m = realRecord().progress;
  m.units.BAD = { status: 'finished', since: T0 };
  const mt = JSON.stringify(m);
  s = store2({ [K2]: mt });
  r = TL.loadProgressV2(s, K2, TC);
  check('a stored record with malformed entries loads without them (dropped 1), and its full text is backed up first', r.source === 'stored' && r.dropped === 1 && !('BAD' in r.progress.units) && s.data.get(B2) === mt);
  check('... so the save that replaces it loses nothing', TL.saveProgressV2(s, K2, r.progress, r.status).saved && s.data.get(B2) === mt);
});

testCase('Progress v2: the failure matrix (roadmap 2.5 tests and acceptance)', () => {
  const G = JSON.stringify(realRecord().progress); // the last good v2 text in every case below
  const newer = JSON.stringify({ format: 'trusslab-learn-progress', version: 3, units: { F1: { status: 'mastered-plus' } }, novel: true });
  const next = () => { const p = JSON.parse(G); p.units.O1 = { status: 'skipped', since: T0 + 9 * DAY }; return p; };
  const setup = () => store2({ [K1]: V1TEXT, [K2]: G });

  // 1. v2 read throws
  let s = setup();
  s.failGet.add(K2);
  let r = TL.loadProgressV2(s, K2, TC);
  check('[matrix] v2 read throws: ok false, readFailed, no progress (never taken for "missing")', !r.ok && r.source === 'read-failed' && r.status.readFailed === true && r.progress === null);
  s.failGet.clear();
  let w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] ... every write is refused until reload (stage read), even once storage works again; v1 and the v2 text unchanged', !w.saved && w.stage === 'read' && s.data.get(K2) === G && v1Kept(s) && sets(s).length === 0);
  s = setup(); s.failGet.add(K2);
  let o = TL.openProgressV2(s, K2, LW, T0);
  check('[matrix] ... at start-up: no merge, no write, no v1 read', o.progress === null && o.merge === null && o.save === null && sets(s).length === 0 && !s.log.some((e) => e[1] === K1) && s.data.get(K2) === G && v1Kept(s));

  // 2. v1 read throws, then a later successful read
  s = setup(); s.failGet.add(K1);
  o = TL.openProgressV2(s, K2, LW, T0 + DAY);
  check('[matrix] v1 read throws: the merge does nothing, records nothing as merged, writes nothing', o.v1.ok === false && o.merge === null && o.save === null && sets(s).length === 0 && s.data.get(K2) === G && v1Kept(s) && same(o.progress.legacy.v1, JSON.parse(G).legacy.v1));
  s.failGet.clear();
  o = TL.openProgressV2(s, K2, LW, T0 + 2 * DAY);
  check('[matrix] v1 readable after an earlier failure: everything is merged then, once', o.merge.changed && o.save.saved && same(JSON.parse(s.data.get(K2)).legacy.v1, { mergedAt: T0 + 2 * DAY, completed: ['axial', 'stress'], exercises: ['quiz:axial:0', 'predict:pratt', 'quiz:stress:0'], challenges: ['stress-limit'] }) && v1Kept(s));

  // 3. v1 unreadable
  s = store2({ [K1]: '{"version":7}', [K2]: G });
  o = TL.openProgressV2(s, K2, LW, T0);
  check('[matrix] v1 unreadable: left untouched (never backed up, rewritten or deleted), nothing merged, nothing written', o.v1.unreadable && o.merge === null && sets(s).length === 0 && s.data.get(K1) === '{"version":7}' && !s.data.has(`${K1}.unreadable`) && s.data.get(K2) === G);

  // 4. v2 unreadable and its backup write fails
  s = store2({ [K1]: V1TEXT, [K2]: '{oops' });
  s.failSet.add(B2);
  r = TL.loadProgressV2(s, K2, TC);
  check('[matrix] v2 unreadable and the backup write fails: corrupt kept, start empty', r.source === 'unreadable' && !r.backup.ok && r.status.corrupt === '{oops');
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] ... writes are refused until a backup succeeds (stage backup); the unreadable text and v1 unchanged', !w.saved && w.stage === 'backup' && s.data.get(K2) === '{oops' && v1Kept(s));
  s.failSet.clear();
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] ... retried once storage works: backed up byte-for-byte, then written', w.saved && s.data.get(B2) === '{oops' && s.data.get(K2) === JSON.stringify(next()) && r.status.corrupt === null && v1Kept(s));

  // 5. newer version
  s = store2({ [K1]: V1TEXT, [K2]: newer });
  r = TL.loadProgressV2(s, K2, TC);
  check('[matrix] newer version (3): source newer, version 3, no progress, nothing backed up', r.ok && r.source === 'newer' && r.version === 3 && r.progress === null && r.backup === null && sets(s).length === 0);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] ... never written over (stage newer); the newer text and v1 byte-for-byte unchanged', !w.saved && w.stage === 'newer' && s.data.get(K2) === newer && v1Kept(s) && sets(s).length === 0);
  o = TL.openProgressV2(s, K2, LW, T0);
  check('[matrix] ... start-up does not merge into it or write', o.progress === null && o.merge === null && o.save === null && s.data.get(K2) === newer && sets(s).length === 0);
  check('[matrix] ... mergeV1 refuses a newer record', throws(() => TL.mergeV1(JSON.parse(newer), v1Record(), LW, T0), TypeError));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.data.set(K2, newer); // a newer TrussLab in another tab wrote after this page started
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] newer version written after start-up (another tab): refused before writing, and later saves stay refused', !w.saved && w.stage === 'newer' && s.data.get(K2) === newer && r.status.newer === 3 && TL.saveProgressV2(s, K2, next(), r.status).stage === 'newer' && v1Kept(s));
  // Unreadable text written after start-up (another tab or copy): backed up before it is written over (§10.3, decision 2).
  const lateJunk = '{"format":"trusslab-learn-progress","version":2,"units":';
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.data.set(K2, lateJunk);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] unreadable text written after start-up: backed up to .unreadable byte-for-byte before the save writes over it', w.saved && s.data.get(B2) === lateJunk && s.data.get(K2) !== lateJunk && sets(s).indexOf(`set ${B2}`) >= 0 && sets(s).indexOf(`set ${B2}`) < sets(s).indexOf(`set ${K2}`) && v1Kept(s));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.data.set(K2, lateJunk);
  s.failSet.add(B2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] ... and when that backup fails, the save is refused (stage backup): the unreadable text and v1 byte-for-byte unchanged', !w.saved && w.stage === 'backup' && s.data.get(K2) === lateJunk && !s.data.has(B2) && sets(s).indexOf(`set ${K2}`) < 0 && v1Kept(s));
  // The approved limitation (§10.3, R6): a valid version 2 record from another tab is written over, without a backup.
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  const otherTab = (() => { const p = JSON.parse(G); p.units.O2 = { status: 'in-progress', since: T0 + 8 * DAY }; return JSON.stringify(p); })();
  s.data.set(K2, otherTab);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] a valid v2 record from another tab is written over (the later write wins; a known limitation), with no backup', w.saved && s.data.get(K2) !== otherTab && !s.data.has(B2) && v1Kept(s));

  // 6. the primary write throws (quota)
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.failSet.add(K2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] write throws (quota): not saved (stage write), the last good text is still in the key', !w.saved && w.stage === 'write' && /quota/i.test(w.error) && w.kept === 'primary' && s.data.get(K2) === G && v1Kept(s));
  s.failSet.clear();
  check('[matrix] ... a retry is safe and succeeds', TL.saveProgressV2(s, K2, next(), r.status).saved && s.data.get(K2) === JSON.stringify(next()) && v1Kept(s));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.quota = [...s.data].reduce((t, [k, v]) => t + k.length + v.length, 0) + 10; // full: the larger record does not fit
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] storage full (a quota on total size): not saved, the last good text kept byte-for-byte', !w.saved && w.stage === 'write' && w.kept === 'primary' && s.data.get(K2) === G && v1Kept(s));

  // 7. the write succeeds but does not verify
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.corrupt.add(K2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] corrupt read-back: not saved (stage verify); the restore also fails, so the last good text is in .unreadable byte-for-byte', !w.saved && w.stage === 'verify' && w.kept === 'backup' && w.backupKey === B2 && s.data.get(B2) === G && v1Kept(s));
  s.corrupt.clear();
  r = TL.loadProgressV2(s, K2, TC);
  check('[matrix] ... at the next start the damaged key is backed up as well (.unreadable.2) and nothing is lost', r.source === 'unreadable' && s.data.get(`${B2}.2`) === s.data.get(K2) && s.data.get(B2) === G);
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.rewrite.set(K2, JSON.stringify(TL.emptyProgressV2()));
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] rewrite (other valid text reads back): not saved (stage verify), the last good text kept in a backup', !w.saved && w.stage === 'verify' && w.kept === 'backup' && s.data.get(B2) === G && v1Kept(s));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.failGetAfterSet.add(K2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] the read-back throws: not saved (stage verify), the last good text copied to .unreadable', !w.saved && w.stage === 'verify' && w.kept === 'backup' && s.data.get(B2) === G && v1Kept(s));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  let calls = 0;
  const flaky = s.setItem;
  s.setItem = (k, v) => { calls++; return flaky(k, calls === 1 ? String(v).slice(0, 9) : v); }; // only the first write is damaged
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] a single damaged write: not saved, and the last good text is written back to the key and verified (kept primary)', !w.saved && w.stage === 'verify' && w.kept === 'primary' && s.data.get(K2) === G && !s.data.has(B2) && v1Kept(s));

  s = store2({ [K1]: V1TEXT });
  r = TL.loadProgressV2(s, K2, TC);
  s.corrupt.add(K2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  const damaged = s.data.get(K2);
  check('[matrix] a corrupt first-ever write (no earlier v2 record): not saved, nothing to keep, v1 unchanged', !w.saved && w.stage === 'verify' && w.kept === 'nothing-to-keep' && damaged.length === 5 && v1Kept(s));
  s.corrupt.clear();
  r = TL.loadProgressV2(s, K2, TC);
  check('[matrix] ... the next start backs up the damaged text, starts empty, and a retry then saves', r.source === 'unreadable' && s.data.get(B2) === damaged && TL.saveProgressV2(s, K2, next(), r.status).saved && s.data.get(B2) === damaged && v1Kept(s));

  // 8. a restore source that is corrupt: existing backups are never overwritten
  s = setup();
  s.data.set(B2, 'an older, corrupt backup');
  r = TL.loadProgressV2(s, K2, TC);
  s.corrupt.add(K2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] restore with a corrupt backup already in .unreadable: it is not overwritten; the last good text goes to .unreadable.2', w.kept === 'backup' && w.backupKey === `${B2}.2` && s.data.get(B2) === 'an older, corrupt backup' && s.data.get(`${B2}.2`) === G && v1Kept(s));
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.corrupt.add(K2); s.failSet.add(B2);
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] restore and backup both fail: reported as not kept in storage (the record is still in memory), and v1 unchanged', !w.saved && w.kept === 'not-kept' && v1Kept(s));

  // 9. storage becomes unavailable during a session
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  s.down = true;
  w = TL.saveProgressV2(s, K2, next(), r.status);
  check('[matrix] storage unavailable during a save: refused before writing (stage read)', !w.saved && w.stage === 'read' && !s.log.some((e) => e[0] === 'set'));
  s.down = false;
  check('[matrix] ... v1 and the last good v2 text unchanged, and the retry succeeds', s.data.get(K2) === G && v1Kept(s) && TL.saveProgressV2(s, K2, next(), r.status).saved);

  // 10. over the size budget
  s = setup();
  r = TL.loadProgressV2(s, K2, TC);
  const big = next();
  big.padding = 'x'.repeat(TL.PROGRESS_V2_MAX_BYTES);
  w = TL.saveProgressV2(s, K2, big, r.status);
  check('[matrix] above the size budget: refused before anything is written (stage size), nothing truncated, v1 and v2 unchanged', !w.saved && w.stage === 'size' && w.bytes > TL.PROGRESS_V2_MAX_BYTES && sets(s).length === 0 && s.data.get(K2) === G && v1Kept(s));

  // 11. failures during the start-up merge
  s = store2({ [K1]: V1TEXT, [K2]: G });
  s.failSet.add(K2);
  o = TL.openProgressV2(s, K2, LW, T0 + 3 * DAY);
  check('[matrix] the merge write fails: not saved, the last good v2 text and v1 unchanged', o.merge.changed && !o.save.saved && o.save.stage === 'write' && s.data.get(K2) === G && v1Kept(s));
  s.failSet.clear();
  o = TL.openProgressV2(s, K2, LW, T0 + 4 * DAY);
  const absorbedOnce = JSON.parse(s.data.get(K2));
  check('[matrix] ... retried at the next start-up: absorbed once, with no duplicate records', o.save.saved && absorbedOnce.legacy.v1.completed.join() === 'axial,stress' && absorbedOnce.concepts.stress.attempts.filter((a) => a.via === 'v1').length === 2);
  s = store2({ [K1]: V1TEXT, [K2]: G });
  s.corrupt.add(K2);
  o = TL.openProgressV2(s, K2, LW, T0 + 3 * DAY);
  check('[matrix] the merge write does not verify: not saved, the last good v2 text is in .unreadable byte-for-byte, v1 unchanged', !o.save.saved && o.save.stage === 'verify' && s.data.get(B2) === G && v1Kept(s));

  // Every storage of this suite: v2 code never wrote or removed a v1 key, and never removed anything.
  check('[matrix] across every case: no write or removal of any v1 key, and no removeItem by the v2 code', STORES.every((x) => !x.log.some((e) => e[0] !== 'get' && /learn\.v1/.test(e[1])) && !x.log.some((e) => e[0] === 'remove')));
});

testCase('Progress v2: merging version 1 (architecture §10.4)', () => {
  const now = T0 + 10 * DAY;
  const empty = deepFreeze(TL.emptyProgressV2());
  const v1 = deepFreeze(v1Record());
  const m = TL.mergeV1(empty, v1, LW, now);
  const p = m.progress;
  check('fresh migration: L2 and L4 become completed-v1 (self-declared), never complete', same(p.units.L2, { status: 'completed-v1', since: now }) && same(p.units.L4, { status: 'completed-v1', since: now }) && !('L1' in p.units));
  check('... the concepts they cover become introduced, and nothing more', ['axial-force', 'tension', 'stress'].every((c) => ['introduced', 'practised'].indexOf(p.concepts[c].state) >= 0 && p.concepts[c].introducedAt === now && p.concepts[c].demonstratedAt === null && p.concepts[c].masteredAt === null));
  check('... predict:pratt and challenge:stress-limit are kept in aliases; quiz exercises are not', same(p.aliases, { 'predict:pratt': true, 'challenge:stress-limit': true }));
  const v1recs = (c) => p.concepts[c].attempts.filter((a) => a.via === 'v1');
  check('... v1 practice evidence only on the tagged concepts: axial-force 1, tension 1 (predict:pratt), stress 2 (quiz and challenge)', v1recs('axial-force').length === 1 && v1recs('tension').length === 1 && v1recs('stress').length === 2 && v1recs('stress').map((a) => a.item).join() === 'quiz:stress:0,challenge:stress-limit');
  check('... each v1 record: level 1, first false, seed null, at = the merge time', Object.keys(p.concepts).every((c) => p.concepts[c].attempts.every((a) => a.via === 'v1' && a.level === 1 && a.first === false && a.seed === null && a.at === now && a.sittingId === null)));
  check('... the absorbed facts are listed in legacy.v1 with mergedAt', same(p.legacy.v1, { mergedAt: now, completed: ['axial', 'stress'], exercises: ['quiz:axial:0', 'predict:pratt', 'quiz:stress:0'], challenges: ['stress-limit'] }) && m.changed);
  check('... the inputs are not changed', same(empty, TL.emptyProgressV2()) && same(v1, v1Record()));
  const m2 = TL.mergeV1(p, v1Record(), LW, now + DAY);
  check('merge twice gives the same record: nothing changed, no duplicate attempt, mergedAt kept', !m2.changed && same(m2.progress, p));
  // v1 facts never establish demonstrated or mastered, however many (§9.4.4 row v1).
  let many = TL.emptyProgressV2();
  const v1many = { version: 1, current: null, completed: ['axial'], exercises: { 'quiz:axial:0': true, 'quiz:axial:1': true }, challenges: { 'predict-all': true } };
  many = TL.mergeV1(many, v1many, LW, now).progress;
  check('[v1] several v1 facts on one concept reach practised at most, never demonstrated or mastered', many.concepts['axial-force'].state === 'introduced' && many.concepts.tension.state === 'introduced' && TA.conceptState(many, 'axial-force', null, now).state !== 'demonstrated');
  const lw4 = legacyWorld([{ id: 'L5', status: 'ready', legacy: { lessonId: 'stability', covers: [], coversWith: [], aliases: ['quiz:stability:0', 'quiz:stability:1', 'quiz:stability:2'], itemTags: { 'quiz:stability:0': ['stability'], 'quiz:stability:1': ['stability'], 'quiz:stability:2': ['stability'] } } }]);
  const three = TL.mergeV1(TL.emptyProgressV2(), { version: 1, current: null, completed: [], exercises: { 'quiz:stability:0': true, 'quiz:stability:1': true, 'quiz:stability:2': true }, challenges: {} }, lw4, now).progress;
  check('[v1] three v1 records on a concept make it practised (practisedMinAttempts 3), and nothing more', three.concepts.stability.state === 'practised' && three.concepts.stability.demonstratedAt === null && three.concepts.stability.reinforce === false);
  // Precedence: an evidence-based status is never downgraded.
  const existing = TL.emptyProgressV2();
  existing.units.L2 = { status: 'in-progress', since: T0, note: 'kept' };
  existing.units.L4 = { status: 'complete', since: T0 };
  existing.units.L1 = { status: 'skipped', since: T0 };
  const v1all = { version: 1, current: null, completed: ['trusses', 'axial', 'stress'], exercises: {}, challenges: {} };
  const e = TL.mergeV1(existing, v1all, LW, now).progress;
  check('in-progress becomes completed-v1 (other fields of the entry kept)', same(e.units.L2, { status: 'completed-v1', since: now, note: 'kept' }));
  check('complete is never replaced by completed-v1, and its covers are introduced', same(e.units.L4, { status: 'complete', since: T0 }) && e.concepts.stress.state === 'introduced');
  check('skipped is never replaced, and covers nothing', same(e.units.L1, { status: 'skipped', since: T0 }) && !('truss' in e.concepts));
  ['tested-out', 'retired', 'completed-v1'].forEach((stt) => {
    const x = TL.emptyProgressV2(); x.units.L4 = { status: stt, since: T0 };
    check(`${stt} is never replaced by the merge`, same(TL.mergeV1(x, v1all, LW, now).progress.units.L4, { status: stt, since: T0 }));
  });
  // Existing v2 evidence is preserved.
  const real = realRecord().progress;
  const r2 = TL.mergeV1(real, v1Record(), LW, now).progress;
  check('existing v2 progress is preserved: every existing concept record, sitting, counter and unit kept', Object.keys(real.concepts).every((c) => same(r2.concepts[c], real.concepts[c])) && same(r2.sittings, real.sittings) && same(r2.sittingCounters, real.sittingCounters) && Object.keys(real.units).every((u) => same(r2.units[u], real.units[u])));
  // Rollback: an older copy adds v1 facts after a merge; only the new facts are added.
  const v1later = { version: 1, current: 'trusses', completed: ['axial', 'stress', 'trusses'], exercises: { 'quiz:axial:0': true, 'predict:pratt': true, 'quiz:stress:0': true, 'quiz:axial:1': true }, challenges: { 'stress-limit': true, 'stable-truss': true } };
  const rb = TL.mergeV1(p, v1later, LW, now + 2 * DAY);
  check('rollback (v1 changed after a merge): only the new facts are absorbed', same(rb.absorbed, { completed: ['trusses'], exercises: ['quiz:axial:1'], challenges: ['stable-truss'] }) && rb.progress.legacy.v1.mergedAt === now + 2 * DAY);
  check('... the earlier facts are not counted again', rb.progress.concepts.stress.attempts.filter((a) => a.via === 'v1').length === 2 && rb.progress.concepts['axial-force'].attempts.filter((a) => a.via === 'v1').length === 2 && rb.progress.units.L1.status === 'completed-v1' && rb.progress.aliases['challenge:stable-truss'] === true);
  check('... and merging the same v1 again adds nothing', !TL.mergeV1(rb.progress, v1later, LW, now + 3 * DAY).changed);
  // Facts without an owning legacy unit stay pending.
  const orphan = TL.mergeV1(TL.emptyProgressV2(), { version: 1, current: null, completed: ['dsm'], exercises: { 'quiz:dsm:0': true }, challenges: { 'fix-mechanism': true } }, LW, now);
  check('facts whose legacy unit is not in the curriculum stay pending: nothing applied, nothing recorded as merged', !orphan.changed && same(orphan.pending, { completed: ['dsm'], exercises: ['quiz:dsm:0'], challenges: ['fix-mechanism'] }) && same(orphan.progress, TL.emptyProgressV2()));
  const shipped = TL.mergeV1(TL.emptyProgressV2(), v1Record(), TC, now);
  // Milestone 2.6 replaces the temporary 2.5 characterisation test (every fact pending before L1–L6 existed): the
  // shipped curriculum now holds L1–L6, so every earlier v1 fact is absorbed at the next start-up, once.
  check('with the shipped curriculum (L1–L6 registered in 2.6) every v1 fact is absorbed: L2 and L4 completed-v1, nothing pending',
    TC.units().filter((u) => u.legacy).length === 6 && shipped.changed && SEAL.errors.length === 0 && same(shipped.pending, { completed: [], exercises: [], challenges: [] })
    && shipped.progress.units.L2.status === 'completed-v1' && shipped.progress.units.L4.status === 'completed-v1' && same(shipped.absorbed, { completed: ['axial', 'stress'], exercises: ['quiz:axial:0', 'predict:pratt', 'quiz:stress:0'], challenges: ['stress-limit'] }));
  check('... on the reviewed tags: quiz:axial:0 on compression, predict:pratt on tension and compression, quiz:stress:0 on static-determinacy, stress-limit on stress; v1 practice only',
    (() => { const c = shipped.progress.concepts, v1 = (k) => (c[k] ? c[k].attempts.filter((a) => a.via === 'v1').map((a) => a.item).join() : '');
      return v1('compression') === 'quiz:axial:0,predict:pratt' && v1('tension') === 'predict:pratt' && v1('static-determinacy') === 'quiz:stress:0' && v1('stress') === 'challenge:stress-limit'
        && Object.keys(c).every((k) => c[k].demonstratedAt === null && c[k].masteredAt === null && ['not-started', 'introduced', 'practised'].indexOf(c[k].state) >= 0) && c['static-determinacy'].state === 'not-started'; })());
  check('... covers concepts are only introduced (L2 and L4 covers), and merging again adds nothing', ['axial-force', 'zero-force-member', 'strain', 'hookes-law', 'axial-stiffness'].every((k) => shipped.progress.concepts[k].state === 'introduced' && shipped.progress.concepts[k].attempts.length === 0)
    && !TL.mergeV1(shipped.progress, v1Record(), TC, now + DAY).changed);
  // Inputs and errors.
  check('no v1 record (null) merges nothing; empty v1 merges nothing and leaves mergedAt null', !TL.mergeV1(p, null, LW, now).changed && (() => { const x = TL.mergeV1(TL.emptyProgressV2(), TL.emptyProgress(), LW, now); return !x.changed && x.progress.legacy.v1.mergedAt === null; })());
  check('malformed v1 input is refused, not taken for empty progress', [{ version: 2 }, 'text', [], { completed: ['axial'] }].every((x) => throws(() => TL.mergeV1(p, x, LW, now), TypeError)));
  check('now and the curriculum are required', throws(() => TL.mergeV1(p, v1Record(), LW), TypeError) && throws(() => TL.mergeV1(p, v1Record(), null, now), TypeError));
  check('a merged v1 fact never changes the run counters or the needs-reinforcement flag of a demonstrated concept', (() => {
    const d = TL.emptyProgressV2();
    d.concepts.stress = { state: 'demonstrated', reinforce: true, runs: { fail: 2, ok: 0 }, introducedAt: T0, demonstratedAt: T0, demonstratedIn: 'S1:check:1', masteredAt: null, review: { step: 0, lastReviewAt: T0, due: T0 + DAY }, attempts: [] };
    const y = TL.mergeV1(d, v1Record(), LW, now).progress.concepts.stress;
    return same(y.runs, { fail: 2, ok: 0 }) && y.reinforce === true && y.state === 'demonstrated' && same(y.review, d.concepts.stress.review) && y.attempts.length === 2;
  })());
});

testCase('Progress v2: start-up (openProgressV2) and smoke-mode isolation', () => {
  let s = store2({ [K1]: V1TEXT });
  let o = TL.openProgressV2(s, K2, LW, T0);
  check('first start with v1 progress and no v2: v1 merged and written to v2, v1 untouched', o.load.source === 'missing' && o.merge.changed && o.save.saved && same(JSON.parse(s.data.get(K2)), o.progress) && v1Kept(s) && same(sets(s), [`set ${K2}`]));
  o = TL.openProgressV2(s, K2, LW, T0 + DAY);
  check('second start: nothing new to merge, so nothing is written', !o.merge.changed && o.save === null && same(sets(s), [`set ${K2}`]));
  s = store2({ [K1]: V1TEXT });
  o = TL.openProgressV2(s, K2, TC, T0);
  check('with the shipped curriculum (L1–L6 since 2.6): the v1 facts are absorbed and written to v2 once, v1 untouched', o.merge.changed && o.save.saved && same(sets(s), [`set ${K2}`]) && v1Kept(s)
    && (() => { const again = TL.openProgressV2(s, K2, TC, T0 + DAY); return !again.merge.changed && again.save === null && same(sets(s), [`set ${K2}`]); })());
  s = store2({ [K1]: V1TEXT, [TL.PROGRESS_KEYS.smoke]: JSON.stringify({ version: 1, completed: ['trusses'], exercises: {}, challenges: {} }) });
  o = TL.openProgressV2(s, TL.PROGRESS_V2_KEYS.smoke, LW, T0);
  check('smoke mode reads only the smoke v1 key and writes only the smoke v2 key; the user keys are never touched', o.save.saved && same(o.progress.legacy.v1.completed, ['trusses']) && !s.log.some((e) => e[1] === K1 || e[1] === K2 || e[1] === B2) && v1Kept(s));
  check('the v1 functions, given the v1 key, never touch the v2 key', (() => { const x = store2({ [K1]: V1TEXT, [K2]: 'v2 text' }); TL.saveProgress(x, K1, TL.loadProgress(x, K1).progress, {}); return x.data.get(K2) === 'v2 text' && !x.log.some((e) => e[1] === K2); })());
});

/* Milestone 2.6: the six lessons as legacy units L1–L6 (SP3; architecture §4.2, §9.4, §9.7; blueprint §11.7). */
const TAGS_REVIEWED = {
  L1: { 'quiz:trusses:0': ['triangulation'], 'quiz:trusses:1': ['ideal-truss-assumptions'], 'quiz:trusses:2': ['static-determinacy'], 'challenge:stable-truss': ['geometric-stability'] },
  L2: { 'quiz:axial:0': ['compression'], 'quiz:axial:1': ['zero-force-member'], 'quiz:axial:2': ['zero-force-member'], 'predict:pratt': ['tension', 'compression'], 'challenge:predict-all': ['tension', 'compression'] },
  L3: { 'quiz:supports:0': ['support-restraint'], 'quiz:supports:1': ['support-reaction'], 'quiz:supports:2': ['support-restraint', 'geometric-stability'], 'challenge:three-restraints': ['support-restraint', 'geometric-stability', 'triangulation'] },
  L4: { 'quiz:stress:0': ['static-determinacy'], 'quiz:stress:1': ['strain'], 'quiz:stress:2': ['hookes-law'], 'challenge:stress-limit': ['stress'] },
  L5: { 'quiz:stability:0': ['buckling'], 'quiz:stability:1': ['geometric-stability'], 'quiz:stability:2': ['buckling'], 'challenge:fix-mechanism': ['geometric-stability', 'triangulation'] },
  L6: { 'quiz:dsm:0': ['boundary-conditions'], 'quiz:dsm:1': ['stiffness-assembly'] },
};
testCase('Legacy units L1–L6: registration, ids, aliases and reviewed tags (milestone 2.6)', () => {
  const legacy = TC.units().filter((u) => u.legacy);
  check('six legacy units L1–L6 are registered, one per lesson in order, and TrussLessons.LESSONS still has the six lessons', same(legacy.map((u) => u.id), ['L1', 'L2', 'L3', 'L4', 'L5', 'L6']) && same(legacy.map((u) => u.legacy.lessonId), TL.LESSONS.map((l) => l.id)) && TL.LESSONS.length === 6);
  check('the shipped registry seals with 0 errors; the only warnings are pending reserved ids', SEAL.errors.length === 0 && SEAL.warnings.every((w) => w.code === 'legacy-concept-pending') && SEAL.stats.legacyUnits === 6 && SEAL.stats.reservedConcepts === 17);
  check('legacy units are active (ready), learner-visible, teach nothing, and are not retired early', legacy.every((u) => u.status === 'ready' && TC.isLearnerVisible(u) && u.teaches.length === 0 && !u.supersededBy));
  check('coversWith is the "retired when" column of blueprint §11.7', same(legacy.map((u) => u.legacy.coversWith), [['S6', 'S7', 'A3'], ['S4', 'A5'], ['S3', 'A2'], ['B2', 'B3', 'B4', 'B5'], ['S6', 'B9'], ['K2', 'K3', 'K4', 'K5', 'K6']]));
  check('covers lists each lesson\'s concepts, each reserved for a unit of its coversWith', legacy.every((u) => u.legacy.covers.length && u.legacy.covers.every((c) => { const r = TC.reservedConcept(c); return r && u.legacy.coversWith.indexOf(r.firstTaughtIn) >= 0; })));
  check('aliases keep every v1 id: each quiz:<lesson>:<k>, predict:pratt and the five challenges', same(legacy.map((u) => u.legacy.aliases.filter((a) => /^quiz:/.test(a)).length), TL.LESSONS.map((l) => l.check.length))
    && legacy[1].legacy.aliases.indexOf('predict:pratt') >= 0 && same(legacy.map((u) => u.legacy.aliases.filter((a) => /^challenge:/.test(a)).map((a) => a.slice(10))).flat().sort(), TL.LESSONS.filter((l) => l.challenge).map((l) => l.challenge.id).sort()));
  check('the reviewed tags are exactly these (each item tagged only with what it tests; changed only with a review)', legacy.every((u) => same(u.legacy.itemTags, TAGS_REVIEWED[u.id])), JSON.stringify(legacy.map((u) => u.legacy.itemTags)));
  check('every tag and covers id is a reserved concept id, unique within its list', legacy.every((u) => Object.keys(u.legacy.itemTags).every((a) => { const t = u.legacy.itemTags[a]; return t.length && new Set(t).size === t.length && t.every((c) => !!TC.reservedConcept(c)); })));
  check('the 17 reserved ids each name the curriculum unit that will first teach them, and none is registered yet (ids only, no records)', TL.RESERVED_CONCEPTS.length === 17 && TC.reservedConcepts().every((r) => r.status === 'pending' && !r.registered && TC.unit(r.firstTaughtIn) && !TC.unit(r.firstTaughtIn).legacy && !TC.concept(r.id)));
  const items = TL.LESSONS.map((l) => l.check.map((q, k) => TC.item(TL.legacyItemId(l.id, k)))).flat();
  check('each quiz question is the choice item L<n>.q<k+1>, with the lesson\'s own text and answer (17 items)', items.length === 17 && TL.LESSONS.every((l, n) => l.check.every((q, k) => { const it = TC.item(`L${n + 1}.q${k + 1}`);
    return it && it.type === 'choice' && it.prompt[0] === q.q && it.options.length === q.options.length && it.options.findIndex((o) => o.correct) === q.answer && same(it.concepts, TAGS_REVIEWED[`L${n + 1}`][`quiz:${l.id}:${k}`]); })));
  check('each legacy unit\'s check is all of its quiz items, in order', legacy.every((u, n) => same(u.check.items, TL.LESSONS[n].check.map((q, k) => `${u.id}.q${k + 1}`))));
  check('the legacy item ids keep the v1 question order: legacyItemId(axial, 0) is L2.q1; legacyOptionId(1) is b', TL.legacyItemId('axial', 0) === 'L2.q1' && TL.legacyOptionId(1) === 'b' && TL.legacyUnitOf(TC, 'stress').id === 'L4');
  check('TrussAssessment.check judges a legacy question exactly as the lesson does', TL.LESSONS.every((l) => l.check.every((q, k) => q.options.every((o, j) => TA.check(TC.item(TL.legacyItemId(l.id, k)), null, TL.legacyOptionId(j)).ok === TL.checkAnswer(l, k, j).correct))));
});

testCase('Legacy evidence: legacy-check sittings, predictions and challenges are practice only (milestone 2.6)', () => {
  const now = T0 + 20 * DAY;
  let p = TL.emptyProgressV2();
  let st = TA.startSitting(p, { unit: 'L2', kind: 'legacy-check' }, TC, null, now, 77);
  p = st.progress;
  check('opening a lesson\'s check starts a legacy-check sitting with one slot per quiz question', st.sittingId === 'L2:legacy-check:1' && same(p.sittings[st.sittingId].slots.map((s) => s.item), ['L2.q1', 'L2.q2', 'L2.q3']));
  const answer = (pr, sid, k, j) => { const it = TC.item(`L2.q${k + 1}`); const v = TA.check(it, null, TL.legacyOptionId(j)); return TA.recordAttempt(pr, { item: it.id, sittingId: sid, ok: v.ok }, TC, null, now); };
  p = answer(p, st.sittingId, 0, 0); // wrong first (answer is option 1)
  p = answer(p, st.sittingId, 0, 1); // then right: a later submission
  const slot0 = p.sittings[st.sittingId].slots[0];
  check('the first submission of a slot is kept (wrong), a retry after the immediate feedback is recorded with first: false', slot0.ok === false && slot0.answered === 'L2.q1'
    && same(p.concepts.compression.attempts.map((a) => [a.ok, a.first, a.via, a.sittingId, a.item]), [[false, true, 'legacy', 'L2:legacy-check:1', 'L2.q1'], [true, false, 'legacy', 'L2:legacy-check:1', 'L2.q1']]));
  check('a legacy answer is recorded on the item\'s tags only (compression), never on covers concepts', !p.concepts.tension && !p.concepts['axial-force']);
  p = answer(p, st.sittingId, 1, 1); p = answer(p, st.sittingId, 2, 1);
  let cl = TA.closeSitting(p, st.sittingId, TC, null, now);
  check('the completed sitting is judged by the legacy rule (every first submission correct): failed here, demonstrates nothing', cl.outcome.passed === false && cl.outcome.demonstrated.length === 0);
  p = cl.progress;
  for (let n = 0; n < 6; n++) { // six perfect sittings on L2
    st = TA.startSitting(p, { unit: 'L2', kind: 'legacy-check' }, TC, null, now + n, 100 + n);
    p = st.progress;
    [1, 1, 1].forEach((j, k) => { p = answer(p, st.sittingId, k, j); });
    cl = TA.closeSitting(p, st.sittingId, TC, null, now + n);
    p = cl.progress;
  }
  check('any number of perfect legacy sittings never demonstrates or masters a concept (practised at most)', cl.outcome.passed === true && cl.outcome.demonstrated.length === 0
    && Object.keys(p.concepts).every((c) => p.concepts[c].demonstratedAt === null && p.concepts[c].masteredAt === null && rankState(p.concepts[c].state) <= rankState('practised')) && p.concepts['zero-force-member'].state === 'practised');
  // Milestone 2.8 applies the legacy rule (architecture §9.7): a completed legacy-check sitting with every first answer correct.
  check('a passed legacy check makes the legacy unit complete (evidence-based, milestone 2.8) and introduces its covers, while demonstrating nothing', p.units.L2.status === 'complete'
    && ['axial-force', 'tension', 'compression', 'zero-force-member'].every((c) => p.concepts[c] && p.concepts[c].state !== 'not-started' && p.concepts[c].demonstratedAt === null));
  check('sitting ids are never reused, and only the last closed sitting is kept', p.sittingCounters['L2:legacy-check'] === 7 && same(Object.keys(p.sittings), ['L2:legacy-check:7']));
  // The legacy completion rule (milestone 2.8): only a passed sitting completes the unit; it upgrades completed-v1 and skipped.
  const legacyPass = (pr, unit, oks) => { let x = TA.startSitting(pr, { unit, kind: 'legacy-check' }, TC, null, now, 9); const sid = x.sittingId; let y = x.progress;
    y.sittings[sid].slots.forEach((sl, k) => { y = TA.recordAttempt(y, { item: sl.item, sittingId: sid, ok: oks[k] }, TC, null, now); }); return TA.closeSitting(y, sid, TC, null, now).progress; };
  check('a failed legacy check leaves the unit status as it was', legacyPass(TL.emptyProgressV2(), 'L6', [true, false]).units.L6 === undefined);
  check('a passed legacy check upgrades self-declared completed-v1 to complete', legacyPass(TL.recordCompletedV1(TL.emptyProgressV2(), 'L6', TC, now), 'L6', [true, true]).units.L6.status === 'complete');
  check('... and a skipped legacy unit too (taking the unit undoes a skip)', legacyPass(TA.skip(TL.emptyProgressV2(), 'L6', now), 'L6', [true, true]).units.L6.status === 'complete');
  // Retirement lives on the curriculum unit (review E2 of 2.8): a retired L6 whose progress says completed-v1 keeps it.
  check('a retired legacy unit keeps its stored status', (() => { const retired = Object.assign({}, TC, { unit: (id) => (id === 'L6' ? Object.assign({}, TC.unit('L6'), { status: 'retired', supersededBy: ['K5'] }) : TC.unit(id)) });
    const r0 = TL.recordCompletedV1(TL.emptyProgressV2(), 'L6', TC, now); let x = TA.startSitting(r0, { unit: 'L6', kind: 'legacy-check' }, retired, null, now, 9); let y = x.progress;
    y.sittings[x.sittingId].slots.forEach((sl) => { y = TA.recordAttempt(y, { item: sl.item, sittingId: x.sittingId, ok: true }, retired, null, now); });
    return TA.closeSitting(y, x.sittingId, retired, null, now).progress.units.L6.status === 'completed-v1'; })());
  // Predictions and challenges.
  let q = TL.emptyProgressV2();
  let r = TL.recordLegacyAlias(q, 'challenge:stress-limit', TC, now);
  check('a passed challenge: the alias is kept and one legacy practice record is written on its tags (stress)', r.recorded && r.progress.aliases['challenge:stress-limit'] === true && same(r.progress.concepts.stress.attempts.map((a) => [a.via, a.item, a.ok, a.first, a.level, a.seed]), [['legacy', 'challenge:stress-limit', true, true, 1, null]]));
  const again = TL.recordLegacyAlias(r.progress, 'challenge:stress-limit', TC, now + 1);
  check('... met again, nothing more is recorded (a repeated check cannot inflate practice)', !again.recorded && same(again.progress, r.progress));
  r = TL.recordLegacyAlias(r.progress, 'predict:pratt', TC, now);
  check('predict:pratt (lesson 2) records on tension and compression and is kept in aliases', r.recorded && r.progress.aliases['predict:pratt'] && r.progress.concepts.tension.attempts.length === 1 && r.progress.concepts.compression.attempts.length === 1);
  check('an alias no legacy unit owns (predict:warren) records nothing', !TL.recordLegacyAlias(r.progress, 'predict:warren', TC, now).recorded);
  check('quiz answers are not recorded this way (they need their sitting)', throws(() => TL.recordLegacyAlias(r.progress, 'quiz:axial:0', TC, now), RangeError));
  check('recordLegacyFact accepts only prediction and challenge aliases with tags', throws(() => TA.recordLegacyFact(q, { item: 'L2.q1', concepts: ['tension'] }, TC, null, now), TypeError) && throws(() => TA.recordLegacyFact(q, { item: 'challenge:x', concepts: [] }, TC, null, now), TypeError));
  // A demonstrated concept: legacy evidence changes nothing of its reinforcement state.
  const d = TL.emptyProgressV2();
  d.concepts.stress = { state: 'demonstrated', reinforce: true, runs: { fail: 2, ok: 0 }, introducedAt: T0, demonstratedAt: T0, demonstratedIn: 'B2:check:1', masteredAt: null, review: { step: 0, lastReviewAt: T0, due: T0 + DAY }, attempts: [] };
  const y = TL.recordLegacyAlias(d, 'challenge:stress-limit', TC, T0 + 10 * DAY).progress.concepts.stress;
  check('legacy evidence on a demonstrated concept never masters it, clears the flag or changes the run counters', y.state === 'demonstrated' && y.reinforce === true && same(y.runs, { fail: 2, ok: 0 }) && same(y.review, d.concepts.stress.review));
});

testCase('A legacy quiz item is legacy evidence only, by any route (review E1 of 2.6; architecture §9.4.4 row legacy)', () => {
  const now = T0 + 50 * DAY;
  // A registry in which a later batch has registered "strain" (taught in B3), and a learner who has demonstrated it.
  const later = Object.assign({}, TC, { concept: (id) => (id === 'strain' ? { id: 'strain', title: 'Strain', introducedIn: 'B3', terms: ['strain'], misconceptions: [] } : TC.concept(id)),
    itemsFor: (q) => TC.itemsFor(q).concat(q && q.concept === 'strain' ? [{ id: 'B3.q1', type: 'choice', level: 2, concepts: ['strain'], prompt: ['x'], options: [{ id: 'a', text: 'a', correct: true }, { id: 'b', text: 'b', correct: false }] }] : []) });
  const p = TL.emptyProgressV2();
  p.concepts.strain = { state: 'demonstrated', reinforce: true, runs: { fail: 2, ok: 0 }, introducedAt: T0, demonstratedAt: T0, demonstratedIn: 'B3:check:1', masteredAt: null, review: { step: 0, lastReviewAt: T0, due: T0 + DAY }, attempts: [] };
  check('a legacy quiz item answered as a review is refused, so it can never master or clear needs reinforcement', throws(() => TA.recordAttempt(p, { item: 'L4.q2', sittingId: null, ok: true, via: 'review' }, later, null, now), RangeError));
  check('... and as practice outside its legacy-check sitting (only via legacy)', throws(() => TA.recordAttempt(p, { item: 'L4.q2', sittingId: null, ok: true, via: 'practice' }, later, null, now), RangeError));
  check('... a legacy answer outside a sitting is accepted, as legacy practice that changes no reinforcement state', (() => { const y = TA.recordAttempt(p, { item: 'L4.q2', sittingId: null, ok: true, via: 'legacy' }, later, null, now).concepts.strain; return y.state === 'demonstrated' && y.reinforce === true && same(y.runs, { fail: 2, ok: 0 }); })());
  // B3.q1 was answered in the check, L4.q2 never: least-recently attempted first would pick the legacy item without the rule
  const pr = JSON.parse(JSON.stringify(p));
  pr.concepts.strain.attempts = [{ item: 'B3.q1', sittingId: 'B3:check:1', at: T0, seed: null, ok: true, first: true, hints: 0, finalHint: false, level: 2, via: 'unit' }];
  const rs = TA.reviewSet(pr, later, now, null, { size: 3 });
  check('a review set never serves a legacy quiz item (only the curriculum item of the concept)', rs.length > 0 && rs.every((x) => !/^L\d+\./.test(x.item)) && rs.some((x) => x.item === 'B3.q1'), JSON.stringify(rs));
});

testCase('Mark as complete records completed-v1 only (milestone 2.6; architecture §9.7)', () => {
  const now = T0 + 30 * DAY;
  let p = TL.recordCompletedV1(TL.emptyProgressV2(), 'L3', TC, now);
  check('the unit becomes completed-v1 (self-declared), never complete', same(p.units.L3, { status: 'completed-v1', since: now }));
  check('its covers concepts become introduced, with no attempt and no other state', ['support-restraint', 'support-reaction'].every((c) => p.concepts[c].state === 'introduced' && p.concepts[c].attempts.length === 0 && p.concepts[c].demonstratedAt === null) && Object.keys(p.concepts).length === 2);
  check('marking again changes nothing (since kept)', same(TL.recordCompletedV1(p, 'L3', TC, now + DAY).units.L3, { status: 'completed-v1', since: now }));
  ['complete', 'tested-out', 'skipped', 'retired'].forEach((stt) => {
    const x = TL.emptyProgressV2(); x.units.L3 = { status: stt, since: T0 };
    check(`${stt} is never replaced by Mark as complete`, same(TL.recordCompletedV1(x, 'L3', TC, now).units.L3, { status: stt, since: T0 }));
  });
  check('in-progress becomes completed-v1', TL.recordCompletedV1((() => { const x = TL.emptyProgressV2(); x.units.L3 = { status: 'in-progress', since: T0 }; return x; })(), 'L3', TC, now).units.L3.status === 'completed-v1');
  check('only a registered legacy unit can be marked complete', throws(() => TL.recordCompletedV1(TL.emptyProgressV2(), 'F1', TC, now), RangeError) && throws(() => TL.recordCompletedV1(TL.emptyProgressV2(), 'L9', TC, now), RangeError));
  check('the input record is not changed', (() => { const x = deepFreeze(TL.emptyProgressV2()); TL.recordCompletedV1(x, 'L1', TC, now); return same(x, TL.emptyProgressV2()); })());
});

testCase('Legacy evidence is stored, survives reload, and resolves when the concept records arrive (milestone 2.6)', () => {
  const now = T0 + 40 * DAY;
  const s = store2({ [K1]: V1TEXT });
  let o = TL.openProgressV2(s, K2, TC, now);
  let p = o.progress;
  let st = TA.startSitting(p, { unit: 'L4', kind: 'legacy-check' }, TC, null, now, 5);
  p = st.progress;
  TL.LESSONS[3].check.forEach((q, k) => { p = TA.recordAttempt(p, { item: `L4.q${k + 1}`, sittingId: st.sittingId, ok: true }, TC, null, now); });
  p = TA.closeSitting(p, st.sittingId, TC, null, now).progress;
  p = TL.recordLegacyAlias(p, 'challenge:stress-limit', TC, now).progress;
  p = TL.recordCompletedV1(p, 'L4', TC, now);
  const w = TL.saveProgressV2(s, K2, p, o.status);
  check('legacy sittings, challenge evidence and completed-v1 are written to v2 only; v1 is never written', w.saved && v1Kept(s) && !s.log.some((e) => e[0] !== 'get' && /learn\.v1/.test(e[1])));
  const back = TL.loadProgressV2(s, K2, TC);
  check('they read back unchanged after a reload (VS9 headless)', back.source === 'stored' && same(back.progress, JSON.parse(s.data.get(K2))) && same(JSON.parse(JSON.stringify(back.progress)), JSON.parse(JSON.stringify(TL.normaliseProgressV2(p, TC).progress))));
  // The pending → registered transition: a registry in which a later content batch has added the record for "strain".
  const later = { units: TC.units, unit: TC.unit, item: TC.item, misconception: TC.misconception, concept: (id) => (id === 'strain' ? { id: 'strain', title: 'Strain', introducedIn: 'B3', terms: ['strain'] } : TC.concept(id)) };
  const n = TL.normaliseProgressV2(back.progress, later);
  check('once the concept record exists, the stored evidence resolves under the same id: no rename, no migration, nothing dropped', n.dropped === 0 && same(n.progress.concepts.strain, back.progress.concepts.strain) && n.progress.concepts.strain.attempts.length === 1 && n.progress.concepts.strain.attempts[0].item === 'L4.q2');
  check('... and the assessment rules read it as before (practice only)', TA.conceptState(n.progress, 'strain', null, now).state === back.progress.concepts.strain.state && back.progress.concepts.strain.demonstratedAt === null);
});

testCase('Storage spy: since milestone 2.6 no page path writes a v1 key, and no v1 function is given a v2 key', () => {
  const src = NODE ? require('fs').readFileSync(require('path').join(__dirname, '..', 'script.js'), 'utf8') : readFile('script.js');
  check('script.js calls no v1 writer (TLS.saveProgress) and has no saveLearnProgress any more', !/\bTLS\.saveProgress\s*\(/.test(src) && !/\bsaveLearnProgress\s*\(/.test(src));
  check('script.js gives the v1 reader only the v1 key, and the v2 functions only the v2 key', !/TLS\.loadProgress\s*\([^)]*PROGRESS_V2_KEY/.test(src) && !/TLS\.(load|save|open)ProgressV2\s*\([^)]*PROGRESS_KEY\b/.test(src));
  check('the only setItem/removeItem on a learning-progress key in script.js are the smoke-mode clears and the smoke restore', (src.match(/STORE\.(setItem|removeItem)\(PROGRESS_(V2_)?KEY/g) || []).length === 3 && (src.match(/STORE\.removeItem\(PROGRESS_KEY\)/g) || []).length === 1);
  const spy = store2({ [K1]: V1TEXT });
  const o = TL.openProgressV2(spy, K2, TC, T0);
  let p = TL.recordCompletedV1(o.progress, 'L1', TC, T0 + 1);
  p = TL.recordLegacyAlias(p, 'challenge:stable-truss', TC, T0 + 2).progress;
  TL.saveProgressV2(spy, K2, p, o.status);
  check('a v2-era session (merge, Mark as complete, a challenge, saves) writes only the v2 key', spy.log.filter((e) => e[0] !== 'get').every((e) => e[1] === K2) && v1Kept(spy));
  check('openProgressV2 reads version 1 through the v1 key only, never a v2 key', spy.log.filter((e) => e[0] === 'get' && /learn\.v1/.test(e[1])).every((e) => e[1] === K1));
});

testCase('Progress v2: size budget (architecture §10.2: at most 512 KB at full synthetic use)', () => {
  // Full use: 150 concepts × 8 attempts with signature and misconception, every concept mastered with its review and
  // counters; 100 closed sittings × 6 answered slots with every field; 76 units; counters, aliases, merged v1 facts and
  // the position. Ids and times are realistic in length.
  const p = TL.emptyProgressV2();
  const units = [];
  ['O', 'F', 'M', 'S', 'A', 'B', 'K', 'D'].forEach((d) => { for (let i = 1; i <= 10; i++) units.push(`${d}${i}`); });
  units.slice(0, 76).forEach((u, i) => { p.units[u] = { status: ['complete', 'tested-out', 'in-progress', 'completed-v1', 'skipped'][i % 5], since: T0 + i * DAY }; });
  for (let c = 0; c < 150; c++) {
    const id = `concept-name-number-${String(c).padStart(3, '0')}`;
    const atts = [];
    for (let a = 0; a < 8; a++) {
      atts.push({ item: `${units[c % 76]}.q${a + 10}`, sittingId: `${units[c % 76]}:check:${a + 10}`, at: T0 + c * DAY + a * 3600000, seed: 4000000000 + a, ok: false, first: true, hints: 3,
        finalHint: true, level: 4, via: 'dependent', signature: 'prefix-squared-slip', misconception: 'mis.squared-prefix-applied-once' });
    }
    p.concepts[id] = { state: 'mastered', reinforce: true, runs: { fail: 12, ok: 0 }, introducedAt: T0 + c, demonstratedAt: T0 + c + 1, demonstratedIn: `${units[c % 76]}:test-out:12`, masteredAt: T0 + c + 2,
      review: { step: 3, lastReviewAt: T0 + c + 3, due: T0 + c + 4 }, attempts: atts };
  }
  for (let k = 0; k < 100; k++) {
    const u = units[k % 76], kind = ['check', 'test-out', 'extension-check', 'legacy-check'][k % 4];
    const slots = [];
    for (let j = 0; j < 6; j++) slots.push({ item: `${u}.q${j + 10}`, alt: `${u}.q${j + 20}`, seed: 4000000000 + j, answered: `${u}.q${j + 20}`, ok: false, finalHint: true, level: 4, hints: 3, signature: 'prefix-squared-slip', misconception: 'mis.squared-prefix-applied-once' });
    p.sittings[`${u}:${kind}:${100 + k}`] = { unit: u, kind, status: 'completed', startedAt: T0 + k * DAY, closedAt: T0 + k * DAY + 3600000, seed: 4000000000 + k, slots, outcome: { demonstrated: ['concept-name-number-001', 'concept-name-number-002'], passed: false } };
    p.sittingCounters[`${u}:${kind}`] = 100 + k;
  }
  p.current = { unit: 'F12', section: 11 };
  ['predict:pratt', 'predict:howe', 'predict:warren', 'challenge:stable-truss', 'challenge:predict-all', 'challenge:three-restraints', 'challenge:stress-limit', 'challenge:fix-mechanism'].forEach((a) => { p.aliases[a] = true; });
  p.legacy.v1 = { mergedAt: T0, completed: ['trusses', 'axial', 'supports', 'stress', 'stability', 'dsm'], exercises: Array.from({ length: 20 }, (_, i) => `quiz:lesson${i % 6}:${i}`).concat(['predict:pratt']), challenges: ['stable-truss', 'predict-all', 'three-restraints', 'stress-limit', 'fix-mechanism'] };
  const n = TL.normaliseProgressV2(p);
  check('the synthetic full-use record is a valid v2 record (nothing dropped)', n.dropped === 0);
  const text = JSON.stringify(n.progress);
  const kb = (text.length / 1024).toFixed(1);
  check(`the full-use record with every optional field is ${kb} KiB, within the 512 KiB budget`, text.length <= TL.PROGRESS_V2_MAX_BYTES, `${text.length} bytes`);
  const s = store2({ [K1]: V1TEXT });
  const w = TL.saveProgressV2(s, K2, p, fresh(s).status);
  check('... and it saves, verified', w.saved && w.bytes === text.length && s.data.get(K2) === text);
  out(`      (size budget: full synthetic use ${text.length} bytes = ${kb} KiB; limit ${TL.PROGRESS_V2_MAX_BYTES} bytes)`);
  // Boundaries: just below, at and just above the limit (ASCII padding in an unknown field, which is preserved).
  const padded = (extra) => { const x = TL.emptyProgressV2(); x.pad = ''; const b0 = JSON.stringify(x).length; x.pad = 'x'.repeat(TL.PROGRESS_V2_MAX_BYTES - b0 + extra); return x; };
  const at = (extra) => { const t = store2(); return TL.saveProgressV2(t, K2, padded(extra), fresh(t).status); };
  const below = at(-1), exact = at(0), above = at(1);
  check('one byte below the limit: saved', below.saved && below.bytes === TL.PROGRESS_V2_MAX_BYTES - 1);
  check('exactly at the limit: saved', exact.saved && exact.bytes === TL.PROGRESS_V2_MAX_BYTES);
  check('one byte above the limit: refused (stage size), nothing written', !above.saved && above.stage === 'size' && above.bytes === TL.PROGRESS_V2_MAX_BYTES + 1);
  const multi = TL.emptyProgressV2(); multi.pad = ''; const m0 = JSON.stringify(multi).length;
  multi.pad = 'é'.repeat(Math.ceil((TL.PROGRESS_V2_MAX_BYTES - m0) / 2) + 1);
  const t2 = store2();
  check('the limit counts UTF-8 bytes: a record under the limit in characters but over it in bytes is refused', JSON.stringify(multi).length < TL.PROGRESS_V2_MAX_BYTES && TL.saveProgressV2(t2, K2, multi, fresh(t2).status).stage === 'size');
});

out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
