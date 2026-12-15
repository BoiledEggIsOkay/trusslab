/*
 * Headless tests for curriculum.js (global TrussCurriculum) and the eight domain content files (content/*.js),
 * Phase 2 milestone 2.1: registration, duplicates, sealing, every query, the prerequisite graph, visibility (SP8),
 * the content lint, the transcription of the 76 unit outlines from educational-blueprint.md, the classic-script
 * order in index.html, and the vertical-slice checks VS1, VS2 and the headless part of VS8
 * (docs/education/educational-architecture.md §12.4). Run from the project folder:
 *
 *   node test/curriculum.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/curriculum.test.js
 *
 * The process exits with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const CONTENT = ['orientation', 'physics-foundations', 'mechanics', 'structural-systems', 'hand-analysis', 'materials', 'computational-analysis', 'loads-design'];
const TC = NODE ? require('../curriculum.js') : (load('curriculum.js'), globalThis.TrussCurriculum);
// Load the content files as the page does (each registers itself), keeping a reference to every pack registered.
const PACKS = [];
globalThis.TrussCurriculum = { register(p) { PACKS.push(p); return TC.register(p); } };
CONTENT.forEach((f) => { if (NODE) require(`../content/${f}.js`); else load(`content/${f}.js`); });
globalThis.TrussCurriculum = TC;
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
const ids = (list) => list.map((r) => r.id);

/*
 * The ctx that content functions receive (architecture §3.4), with the real TrussPhysics (milestone 2.3 replaced the
 * labelled stub of units.factor used in 2.1 and 2.2). With `scale`, a TEST DOUBLE wraps the real factor and multiplies
 * it, only to show that an answer follows ctx rather than a typed number.
 */
const TP = NODE ? require('../physics.js') : (load('fea-core.js'), load('physics.js'), globalThis.TrussPhysics);
// TM too (architecture §3.4): the structural experiment F-X9 (milestone 2.8) builds its model with ctx.TM.
const TM = NODE ? require('../model.js') : (load('model.js'), globalThis.TrussModel);
function physicsCtx(scale) {
  const TPx = scale ? { units: { factor: (from, to) => TP.units.factor(from, to) * scale } } : TP;
  return { TP: TPx, TM, near: (a, b) => Math.abs(a - b) <= 0.01 * Math.abs(b) };
}

/** Deep copy of a pack that keeps its functions, so a test can change it without touching the shipped records. */
function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === 'object') return Object.keys(v).reduce((o, k) => { o[k] = clone(v[k]); return o; }, {});
  return v;
}
/** A fresh registry holding copies of the shipped packs, after `mutate(packs)` (packs keyed by domain id). */
function fresh(mutate, opts) {
  const reg = TC.create();
  const copies = PACKS.map(clone);
  const by = {};
  copies.forEach((p) => { by[p.domain.id] = p; });
  if (mutate) mutate(by, copies);
  (opts && opts.order === 'reverse' ? copies.slice().reverse() : copies).forEach((p) => { if (!p.__skip) reg.register(p); });
  return { reg, report: reg.validate(opts ? { ctx: opts.ctx, physics: opts.physics } : undefined) };
}
const unitIn = (p, id) => p.units.find((u) => u.id === id);
const itemIn = (p, id) => p.items.find((i) => i.id === id);
const has = (report, code, id) => report.errors.some((e) => e.code === code && (id === undefined || e.id === id));
const codes = (report) => report.errors.map((e) => `${e.code}:${e.id}`).join(' | ') || 'no errors';

/* ------------------------------------------------------------------ */
const REPORT = TC.seal({ physics: TP }); // as script.js seals it when physics.js is loaded

testCase('The shipped curriculum seals cleanly (VS2, SR)', () => {
  check('eight content packs were registered by the eight content files', PACKS.length === 8 && same(PACKS.map((p) => p.domain.file).sort(), CONTENT.map((f) => `content/${f}.js`).sort()));
  check('the seal report has 0 errors (VS2: the drafts register through the final schema)', REPORT.errors.length === 0, REPORT.errors.slice(0, 5).map((e) => e.message).join(' / '));
  check('the seal report has 0 warnings (no unknown field names)', REPORT.warnings.length === 0, REPORT.warnings.slice(0, 5).map((e) => e.message).join(' / '));
  check('the registry reports 76 units in 8 domains', REPORT.stats.units === 76 && REPORT.stats.domains === 8, JSON.stringify(REPORT.stats));
  check('tier counts are 37 MVP, 27 Core, 7 Adv, 5 Enr (blueprint §4.10b)', same(REPORT.stats.unitsByTier, { MVP: 37, Core: 27, Adv: 7, Enr: 5 }), JSON.stringify(REPORT.stats.unitsByTier));
  check('O1, O2 and F1 are draft; the other 73 units are planned outlines', same(ids(TC.units({ status: 'draft' })), ['O1', 'O2', 'F1']) && REPORT.stats.unitsByStatus.planned === 73 && REPORT.stats.unitsByStatus.ready === 0);
  check('the seal report and the registry are frozen; seal() again returns the same report', Object.isFrozen(REPORT) && TC.isSealed() && TC.seal() === REPORT && TC.report() === REPORT);
  check('records are frozen after sealing', Object.isFrozen(TC.unit('F1')) && Object.isFrozen(TC.unit('F1').requires) && Object.isFrozen(TC.item('F1.q2')));
  let threw = false;
  try { TC.register({ domain: { id: 'O' } }); } catch (e) { threw = /sealed/.test(e.message); }
  check('registering after sealing throws (misuse)', threw);
});

testCase('Outlines match the blueprint (§4.3–§4.10 headings, §5.3 table, §4.10b tiers)', () => {
  const src = readText('docs/education/educational-blueprint.md');
  const heads = {};
  src.replace(/^\*\*([OFMSABKD]\d+) (.+?)\*\* · (.+?) · (T\d) · Requires: (.+)$/gm, (m, id, title, tier, arch) => { heads[id] = { title, tier, arch }; return m; });
  const table = {};
  const sec = src.slice(src.indexOf('### 5.3 Unit prerequisites'), src.indexOf('### 5.4'));
  const list = (s) => (s.trim() === '—' ? [] : s.split(',').map((x) => x.trim()));
  sec.replace(/^\| ([OFMSABKD]\d+) \| (.+?) \| (.+?) \|$/gm, (m, id, h, s) => { table[id] = { requires: list(h), recommends: list(s) }; return m; });
  check('the blueprint lists 76 unit headings and 76 rows in §5.3', Object.keys(heads).length === 76 && Object.keys(table).length === 76);
  const bad = [];
  Object.keys(table).forEach((id) => {
    const u = TC.unit(id), h = heads[id], t = table[id];
    if (!u) { bad.push(`${id} missing`); return; }
    if (u.title !== h.title) bad.push(`${id} title`);
    if (u.tier !== h.tier.split(' ')[0]) bad.push(`${id} tier`);
    if (u.archetype !== h.arch) bad.push(`${id} archetype`);
    if (!same(u.requires, t.requires)) bad.push(`${id} requires ${u.requires} vs ${t.requires}`);
    if (!same(u.recommends, t.recommends)) bad.push(`${id} recommends ${u.recommends} vs ${t.recommends}`);
    if (u.domain !== id.charAt(0) || u.order !== Number(id.slice(1))) bad.push(`${id} domain/order`);
  });
  check('every unit\'s title, tier, archetype, hard and soft prerequisites, domain and order equal the blueprint', bad.length === 0, bad.slice(0, 6).join('; '));
  const split = ['F8', 'A3', 'B7', 'B9', 'D2', 'D10'];
  check('the six split-tier units carry the blueprint\'s tier text as tierNote (§4.10b)', split.every((id) => TC.unit(id).tierNote === heads[id].tier) && TC.units().filter((u) => u.tierNote).length === 6);
  const mvp = src.slice(src.indexOf('### 4.10b'), src.indexOf('### 4.11')).split('\n').find((l) => l.startsWith('| MVP |'));
  const expand = (s) => s.split(/, /).map((x) => x.replace(/ \(.*\)$/, '').trim()).reduce((a, x) => { const m = /^([A-Z])(\d+)–[A-Z](\d+)$/.exec(x); if (m) { for (let i = +m[2]; i <= +m[3]; i++) a.push(m[1] + i); } else a.push(x); return a; }, []);
  const mvpIds = expand(mvp.split('|')[2].replace(/: \*\*\d+\*\*/, '').trim());
  check('the MVP units are exactly the 37 of blueprint §4.10b', mvpIds.length === 37 && same(mvpIds.slice().sort(), ids(TC.units({ tier: 'MVP' })).sort()), mvpIds.join(','));
});

testCase('Prerequisite graph: acyclic, closed, consistent with the order', () => {
  check('no prerequisite cycle is reported', !REPORT.errors.some((e) => e.code === 'prerequisite-cycle'));
  check('every MVP unit\'s hard prerequisites are MVP units (MVP closure)', TC.units({ tier: 'MVP' }).every((u) => u.requires.every((p) => TC.unit(p).tier === 'MVP')));
  const pos = new Map(TC.topoOrder().map((id, i) => [id, i]));
  check('topoOrder lists all 76 units once', TC.topoOrder().length === 76 && pos.size === 76);
  check('topoOrder puts every hard and soft prerequisite before its unit', TC.units().every((u) => u.requires.concat(u.recommends).every((p) => pos.get(p) < pos.get(u.id))));
  check('within a domain, a prerequisite has a lower order', TC.units().every((u) => u.requires.concat(u.recommends).every((p) => TC.unit(p).domain !== u.domain || TC.unit(p).order < u.order)));
});

testCase('VS1: the registry loads the slice\'s units and prerequisites', () => {
  check('prerequisites(\'F1\') is [\'O2\']', same(TC.prerequisites('F1'), ['O2']), JSON.stringify(TC.prerequisites('F1')));
  check('O1 and O2 have no prerequisites', TC.prerequisites('O1').length === 0 && TC.prerequisites('O2').length === 0);
  const order = TC.topoOrder();
  check('topoOrder puts O2 before F1', order.indexOf('O2') < order.indexOf('F1') && order.indexOf('O2') >= 0);
  const done = new Set();
  const isComplete = (id) => done.has(id);
  const seq = [];
  for (let i = 0; i < 4; i++) { const n = TC.recommendNext(isComplete, { statuses: ['ready', 'draft'] }); seq.push(n); if (n) done.add(n); }
  check('recommendNext with drafts admitted returns O1, then O2, then F1 as each is completed, then nothing', same(seq, ['O1', 'O2', 'F1', null]), JSON.stringify(seq));
  check('recommendNext by default (ready units only) recommends no draft', TC.recommendNext(() => false) === null);
  const r1 = fresh((by) => { ['F2', 'F3'].forEach((id) => { unitIn(by.F, id).status = 'ready'; }); });
  check('recommendNext follows the critical path: after F1, the MVP unit F3 comes before the Core unit F2', r1.reg.recommendNext((id) => ['O1', 'O2', 'F1'].indexOf(id) >= 0, { statuses: ['ready', 'draft'] }) === 'F3');
  check('... and the Core unit F2 once F3 is complete', r1.reg.recommendNext((id) => ['O1', 'O2', 'F1', 'F3'].indexOf(id) >= 0, { statuses: ['ready', 'draft'] }) === 'F2');
  check('recommendNext does not recommend F1 while O2 is incomplete', TC.recommendNext((id) => id === 'O1', { statuses: ['draft'] }) === 'O2');
});

testCase('Visibility (SP8; the headless part of VS8)', () => {
  const visible = ids(TC.units({ learnerVisible: true }));
  check('units({ learnerVisible: true }) excludes the drafts O1, O2 and F1', !visible.some((id) => ['O1', 'O2', 'F1'].indexOf(id) >= 0));
  check('... and every planned outline (no unit is ready yet, so it is empty)', visible.length === 0, visible.join(','));
  check('a status filter cannot widen learnerVisible: drafts stay hidden', TC.units({ statuses: ['draft', 'planned'], learnerVisible: true }).length === 0);
  check('the drafts are reachable through the explicit draft query that smoke mode uses', same(ids(TC.units({ statuses: ['draft'] })), ['O1', 'O2', 'F1']));
  check('a ready unit is learner-visible', TC.isLearnerVisible({ id: 'X1', status: 'ready' }));
  check('draft, planned and retired units are not', !TC.isLearnerVisible({ status: 'draft' }) && !TC.isLearnerVisible({ status: 'planned' }) && !TC.isLearnerVisible({ status: 'retired' }));
  check('an active legacy unit is learner-visible, a retired one is not', TC.isLearnerVisible({ id: 'L1', legacy: { lessonId: 'trusses' }, status: 'ready' }) && !TC.isLearnerVisible({ id: 'L1', legacy: { lessonId: 'trusses' }, status: 'retired' }));
  const r = fresh((by) => { unitIn(by.F, 'F3').status = 'ready'; });
  check('a unit set to ready becomes learner-visible in a registry (and its draft prerequisite is reported)', same(ids(r.reg.units({ learnerVisible: true })), ['F3']) && has(r.report, 'prerequisite-not-ready', 'F1'), codes(r.report));
});

/*
 * Legacy units and reserved concept ids (milestone 2.6; maintainer decision 2026-12-13). A small hand-written legacy
 * pack, independent of lessons.js, exercises each lint rule against copies of the shipped packs.
 */
function legacyPackFor(over) {
  const pk = {
    file: 'test-legacy.js',
    units: [{ id: 'L1', order: 1, title: 'A lesson', status: 'ready', requires: [], recommends: [], teaches: [], uses: [], check: { items: ['L1.q1'] },
      legacy: { lessonId: 'trusses', covers: ['tension'], coversWith: ['S4'], aliases: ['quiz:trusses:0', 'challenge:demo'], itemTags: { 'quiz:trusses:0': ['tension'], 'challenge:demo': ['tension'] } } }],
    items: [{ id: 'L1.q1', type: 'choice', level: 1, concepts: ['tension'], prompt: ['A question?'], options: [{ id: 'a', text: 'Yes', correct: true }, { id: 'b', text: 'No', correct: false }] }],
    reservedConcepts: [{ id: 'tension', firstTaughtIn: 'S4', status: 'pending' }],
  };
  if (over) over(pk, pk.units[0], pk.items[0]);
  return pk;
}
function freshLegacy(mutatePacks, overLegacy) {
  const reg = TC.create();
  const copies = PACKS.map(clone), by = {};
  copies.forEach((p) => { by[p.domain.id] = p; });
  if (mutatePacks) mutatePacks(by);
  copies.forEach((p) => reg.register(p));
  const accepted = reg.registerLegacy(legacyPackFor(overLegacy));
  return { reg, accepted, report: reg.validate() };
}
/** Registers a concept record for `id`, taught by unit `teacher`, named by an existing glossary term (ids only; test data). */
function teachConcept(by, id, teacher) {
  const p = by[teacher.charAt(0)];
  unitIn(p, teacher).teaches = [id];
  p.concepts.push({ id, title: id, introducedIn: teacher, terms: ['quantity'] });
}
const warns = (report, code, id) => report.warnings.filter((w) => w.code === code && (id === undefined || w.id === id));

testCase('Legacy units and reserved concept ids (milestone 2.6)', () => {
  let r = freshLegacy();
  check('a legacy pack with reserved ids registers: the legacy unit, its item and the reserved id', r.accepted.accepted && r.reg.unit('L1').legacy.lessonId === 'trusses' && !!r.reg.item('L1.q1') && r.reg.reservedConcept('tension').firstTaughtIn === 'S4' && r.reg.reservedConcept('tension').registered === false);
  check('a reserved id not yet created, referenced by an active legacy unit, is a pending warning, never an error', r.report.errors.length === 0 && warns(r.report, 'legacy-concept-pending', 'tension').length === 4, codes(r.report));
  check('... each warning names the concept and the unit that will first teach it', warns(r.report, 'legacy-concept-pending', 'tension').every((w) => /pending: not yet taught/.test(w.message) && /S4/.test(w.message)));
  check('... stats count the legacy unit, the reserved id and the pending one', r.report.stats.legacyUnits === 1 && r.report.stats.reservedConcepts === 1 && r.report.stats.pendingConcepts === 1);
  check('the legacy unit is learner-visible while active (SP8), and teaches nothing', same(ids(r.reg.units({ learnerVisible: true })), ['L1']) && r.reg.unit('L1').teaches.length === 0);
  r = freshLegacy(null, (pk, u) => { u.legacy.covers = ['tension', 'not-a-concept']; });
  check('an unknown, unreserved concept id in a legacy reference is an error', has(r.report, 'unknown-ref', 'not-a-concept'), codes(r.report));
  r = freshLegacy(null, (pk, u, it) => { u.legacy.itemTags['challenge:demo'] = ['made-up']; });
  check('... in itemTags as well', has(r.report, 'unknown-ref', 'made-up'), codes(r.report));
  r = freshLegacy((by) => { itemIn(by.F, 'F1.q2').concepts = ['tension']; });
  check('ordinary content may not use a reserved id before its record exists: an F1 item tagged with it is an error', has(r.report, 'unknown-ref', 'tension'), codes(r.report));
  r = freshLegacy((by) => { teachConcept(by, 'tension', 'S4'); });
  check('once the batch registers the record under the same id in its designated unit, the references resolve: no pending warning, no error', r.report.errors.length === 0 && warns(r.report, 'legacy-concept-pending').length === 0 && r.reg.reservedConcept('tension').registered === true && r.report.stats.pendingConcepts === 0, codes(r.report));
  r = freshLegacy((by) => { teachConcept(by, 'tension', 'S5'); });
  check('a record introduced in another unit than the reserved one is an error (reserved-concept-teacher)', has(r.report, 'reserved-concept-teacher', 'tension'), codes(r.report));
  r = freshLegacy(null, (pk) => { pk.reservedConcepts[0].firstTaughtIn = 'L1'; });
  check('a reserved id must name a curriculum unit (not a legacy one) as firstTaughtIn', has(r.report, 'unknown-ref', 'L1'), codes(r.report));
  // The retirement gate.
  r = freshLegacy(null, (pk, u) => { u.status = 'retired'; u.supersededBy = ['S4']; });
  check('retirement gate: a retired legacy unit with a pending concept is an error (legacy-retire-unresolved)', has(r.report, 'legacy-retire-unresolved', 'tension') && warns(r.report, 'legacy-concept-pending').length === 0, codes(r.report));
  r = freshLegacy((by) => { teachConcept(by, 'tension', 'S4'); }, (pk, u) => { u.status = 'retired'; u.supersededBy = ['S4']; });
  check('... with every concept registered but its coversWith unit S4 not ready, still an error', has(r.report, 'legacy-retire-unresolved', 'S4') && !has(r.report, 'legacy-retire-unresolved', 'tension'), codes(r.report));
  r = freshLegacy((by) => { teachConcept(by, 'tension', 'S4'); unitIn(by.S, 'S4').status = 'ready'; }, (pk, u) => { u.status = 'retired'; u.supersededBy = ['S4']; });
  check('... and with the concept registered and S4 ready, the gate passes (other errors of an unfinished S4 aside)', !has(r.report, 'legacy-retire-unresolved'), codes(r.report));
  // Structure of the legacy record and items.
  r = freshLegacy(null, (pk, u) => { u.legacy.aliases.push('challenge:untagged'); });
  check('every alias is tagged (legacy-untagged)', has(r.report, 'legacy-untagged', 'challenge:untagged'), codes(r.report));
  r = freshLegacy(null, (pk, u) => { u.legacy.aliases.push('not an alias'); u.legacy.itemTags['not an alias'] = ['tension']; });
  check('an alias has the form quiz:<lesson>:<k>, predict:<example> or challenge:<id>', has(r.report, 'invalid-id', 'not an alias'), codes(r.report));
  r = freshLegacy(null, (pk, u, it) => { it.concepts = ['tension', 'tension2']; pk.reservedConcepts.push({ id: 'tension2', firstTaughtIn: 'S4', status: 'pending' }); });
  check('a legacy item\'s concepts must equal the tags of its alias (legacy-item-tags)', has(r.report, 'legacy-item-tags', 'L1.q1'), codes(r.report));
  r = freshLegacy(null, (pk, u) => { u.teaches = ['tension']; });
  check('a legacy unit teaches nothing', has(r.report, 'invalid-value', 'L1'), codes(r.report));
  r = freshLegacy(null, (pk, u, it) => { it.options[1].correct = true; });
  check('a legacy choice item has exactly one correct option', has(r.report, 'choice-correct', 'L1.q1'), codes(r.report));
  r = freshLegacy(null, (pk) => { pk.units.push({ id: 'S99', title: 'not legacy' }); });
  check('registerLegacy registers legacy units only', has(r.report, 'legacy-pack', 'S99') && !r.reg.unit('S99'), codes(r.report));
  r = freshLegacy(null, (pk) => { pk.units.push(Object.assign(clone(pk.units[0]), { id: 'L2', order: 2, legacy: Object.assign(clone(pk.units[0].legacy), { lessonId: 'axial' }), check: undefined })); });
  check('an alias owned by two legacy units is an error', has(r.report, 'duplicate-ref', 'quiz:trusses:0'), codes(r.report));
  const sealedReg = TC.create();
  sealedReg.seal();
  let threw = false;
  try { sealedReg.registerLegacy(legacyPackFor()); } catch (e) { threw = /sealed/.test(e.message); }
  check('registerLegacy after sealing throws (misuse)', threw);
});

testCase('Queries', () => {
  check('domains() lists O F M S A B K D in teaching order', same(ids(TC.domains()), ['O', 'F', 'M', 'S', 'A', 'B', 'K', 'D']));
  check('domain(\'F\') names its file', TC.domain('F').file === 'content/physics-foundations.js' && TC.domain('X') === null);
  check('unit() returns the record, or null for an unknown id', TC.unit('F1').title === 'Physical quantities, SI units and prefixes' && TC.unit('Z9') === null);
  check('units({ domain }) lists a domain in order', same(ids(TC.units({ domain: 'O' })), ['O1', 'O2']) && TC.units({ domain: 'D' }).length === 14);
  check('concept() and conceptsTaughtBy()', TC.concept('squared-unit-conversion').introducedIn === 'F1' && same(ids(TC.conceptsTaughtBy('F1')), ['quantity', 'si-units', 'unit-prefixes', 'squared-unit-conversion']));
  check('misconception(), experiment(), experiments()', TC.misconception('mis.square-unit-linear-factor').refutedIn === 'F1' && TC.experiment('F-X8').kind === 'physics' && same(ids(TC.experiments()), ['F-X8', 'F-X9']) && TC.experiment('F-X9').kind === 'structural');
  check('item() and itemsFor({ unit })', TC.item('F1.q2').type === 'numeric' && same(ids(TC.itemsFor({ unit: 'F1' })), ['F1.q1', 'F1.q2', 'F1.q3', 'F1.q4', 'F1.q5', 'F1.q6', 'F1.q7']));
  check('itemsFor({ unit, concept }) filters by primary concept', same(ids(TC.itemsFor({ unit: 'F1', concept: 'squared-unit-conversion' })), ['F1.q1', 'F1.q2', 'F1.q3', 'F1.q7']));
  check('term(), terms(), equation(), symbols()', TC.term('prefix').introducedIn === 'F1' && TC.terms().length === 23 && TC.equation('eq.area-unit-conversion').introducedIn === 'F1' && TC.symbols().length === 19);
  check('dependents(\'F1\') lists the units that name F1 directly, in topological order', same(TC.dependents('F1'), ['F2', 'F3', 'F6', 'B2']), JSON.stringify(TC.dependents('F1')));
  check('isBefore: O2 is an ancestor of B2 (B2 → F1 → O2); F1 is not before O2; a unit is before itself', TC.isBefore('O2', 'B2') && !TC.isBefore('F1', 'O2') && TC.isBefore('F1', 'F1') && !TC.isBefore('F1', 'nope'));
  const f7 = TC.prerequisites('F7', { transitive: true });
  check('transitive prerequisites of F7 (all) include the soft F4, in topological order', same(f7, ['O2', 'F1', 'F3', 'F4', 'F5', 'F6']), JSON.stringify(f7));
  check('transitive hard prerequisites of F7 leave out the soft-only F4', same(TC.prerequisites('F7', { kind: 'hard', transitive: true }), ['O2', 'F1', 'F3', 'F5', 'F6']));
  check('prerequisites by kind: S3 hard and soft', same(TC.prerequisites('S3', { kind: 'hard' }), ['S2', 'F8', 'M1']) && same(TC.prerequisites('S3', { kind: 'soft' }), ['M9']));
  check('resolve(): a registered id resolves to itself, an unknown id to nothing', same(TC.resolve('F1'), ['F1']) && same(TC.resolve('F1.q2'), ['F1.q2']) && same(TC.resolve('nope'), []));
  const r = fresh((by) => { unitIn(by.F, 'F2').status = 'retired'; unitIn(by.F, 'F2').supersededBy = ['F3']; });
  check('resolve(): a retired unit resolves to the units in its supersededBy', same(r.reg.resolve('F2'), ['F3']));
  check('the constants: statuses, tiers, eight archetypes, four levels, schema version', same(TC.STATUSES, ['planned', 'draft', 'ready', 'retired']) && same(TC.TIERS, ['MVP', 'Core', 'Adv', 'Enr'])
    && TC.ARCHETYPES.length === 8 && TC.LEVELS.length === 4 && TC.SCHEMA_VERSION === 1 && Object.isFrozen(TC.ARCHETYPES[0].requiredSections));
});

testCase('Determinism', () => {
  const a = fresh(), b = fresh(), c = fresh(null, { order: 'reverse' });
  check('two registries built from the same packs give the same order and report', same(a.reg.topoOrder(), b.reg.topoOrder()) && same(a.report, b.report));
  check('registration order does not change the topological order or the report', same(a.reg.topoOrder(), c.reg.topoOrder()) && same(a.report.errors, c.report.errors) && same(a.reg.topoOrder(), TC.topoOrder()));
  check('a fresh copy of the shipped packs validates with 0 errors', a.report.errors.length === 0, codes(a.report));
});

testCase('Registration: duplicates, unknown domains, missing files, malformed packs', () => {
  let r = fresh((by) => { by.M.units.push(clone(unitIn(by.F, 'F3'))); });
  check('a duplicate unit id is an error that names the id and the first owner; the first registration wins', has(r.report, 'duplicate-id', 'F3')
    && /content\/physics-foundations\.js/.test(r.report.errors.find((e) => e.code === 'duplicate-id').message) && r.reg.unit('F3').domain === 'F', codes(r.report));
  r = fresh((by) => { by.F.concepts.push(clone(by.O.concepts[1])); });
  check('a duplicate concept id is an error', has(r.report, 'duplicate-id', 'ratios-and-percentages'), codes(r.report));
  r = fresh((by) => { by.F.items.push(clone(itemIn(by.F, 'F1.q4'))); });
  check('a duplicate item id is an error', has(r.report, 'duplicate-id', 'F1.q4'), codes(r.report));
  r = fresh((by, list) => { list.push(clone(by.O)); });
  check('a second pack for the same domain is an error and is ignored', has(r.report, 'duplicate-id', 'O') && r.reg.units({ domain: 'O' }).length === 2, codes(r.report));
  r = fresh((by) => { by.D.domain.id = 'X'; });
  check('a pack with an unknown domain is an error; the domain is then reported missing', has(r.report, 'pack-domain', 'X') && has(r.report, 'domain-missing', 'D'), codes(r.report));
  r = fresh((by) => { by.K.__skip = true; });
  const miss = r.report.errors.find((e) => e.code === 'domain-missing');
  check('a content file that did not load is reported by its domain and file name', miss && miss.id === 'K' && /content\/computational-analysis\.js/.test(miss.message), codes(r.report));
  check('... and the units that depend on it have unresolved prerequisites', has(r.report, 'unknown-ref', 'K1') && has(r.report, 'unknown-ref', 'K10'));
  const reg = TC.create();
  let threw = false, res;
  try { res = reg.register(null); reg.register({ domain: { id: 'O', file: 'x.js' } }); } catch (e) { threw = true; }
  const rep = reg.validate();
  check('register() never throws on content errors: a non-pack and a pack without arrays are recorded', !threw && res.accepted === false && rep.errors.some((e) => e.code === 'pack-invalid') && rep.errors.some((e) => e.code === 'missing-field' && e.field === 'units'));
  r = fresh((by) => { by.O.extra = 1; unitIn(by.F, 'F2').titel = 'typo'; });
  check('an unknown field name is a warning (typo guard), not an error', r.report.errors.length === 0 && r.report.warnings.some((w) => w.field === 'extra') && r.report.warnings.some((w) => w.field === 'titel'), codes(r.report));
});

testCase('Lint: prerequisite graph (roadmap 2.1 acceptance)', () => {
  let r = fresh((by) => { unitIn(by.O, 'O2').requires = ['F1']; });
  check('an injected hard cycle (O2 requires F1, F1 requires O2) fails', has(r.report, 'prerequisite-cycle'), codes(r.report));
  check('... and the message names the cycle', /O2 requires F1/.test(r.report.errors.find((e) => e.code === 'prerequisite-cycle').message) && /F1 requires O2/.test(r.report.errors.find((e) => e.code === 'prerequisite-cycle').message));
  r = fresh((by) => { unitIn(by.F, 'F1').recommends = ['F5']; });
  check('a cycle closed by a soft prerequisite (F1 recommends F5, F5 → F3 → F1) fails', has(r.report, 'prerequisite-cycle'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F3').requires = ['F2']; });
  check('an MVP unit with a Core hard prerequisite (F3 requires F2) fails MVP closure', has(r.report, 'mvp-closure', 'F2'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F5').requires = ['F3', 'F99']; });
  check('an unknown prerequisite fails, naming the field and the id', has(r.report, 'unknown-ref', 'F99') && r.report.errors.find((e) => e.id === 'F99').field === 'requires', codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F5').recommends = ['F5']; });
  check('a unit that depends on itself fails', has(r.report, 'self-prerequisite', 'F5'), codes(r.report));
  r = fresh((by) => { unitIn(by.M, 'M1').order = 20; });
  check('a prerequisite ordered after its unit in the same domain fails', has(r.report, 'order-inconsistent', 'M1'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F6').recommends = ['F1', 'F5']; });
  check('a unit listed as both hard and soft prerequisite fails', has(r.report, 'duplicate-ref', 'F5'), codes(r.report));
});

testCase('Lint: unit records and status rules', () => {
  let r = fresh((by) => { delete unitIn(by.F, 'F1').objectives; });
  check('a draft unit without objectives fails (VS2: required draft fields)', has(r.report, 'missing-field', 'F1') && r.report.errors.some((e) => e.field === 'objectives'), codes(r.report));
  r = fresh((by) => { const u = unitIn(by.F, 'F1'); u.sections = u.sections.filter((s) => s.kind !== 'worked'); });
  check('a draft unit missing a section its archetype requires fails (VS2: required sections)', has(r.report, 'missing-section', 'worked'), codes(r.report));
  r = fresh((by) => { delete unitIn(by.D, 'D9').title; unitIn(by.D, 'D9').tier = 'Basic'; unitIn(by.D, 'D9').status = 'done'; unitIn(by.D, 'D9').archetype = 'T9'; });
  check('an outline with a missing title, unknown tier, status and archetype fails on each', ['missing-field', 'invalid-value'].every((c) => has(r.report, c)) && r.report.errors.filter((e) => e.where === 'unit D9').length === 4, codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').secondaryArchetypes = ['T5']; });
  check('a unit may name optional secondary archetypes (maintainer decision)', r.report.errors.length === 0 && r.report.warnings.length === 0, codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').secondaryArchetypes = ['T2', 'T9', 'T5', 'T5']; });
  check('a secondary archetype that repeats the primary or another, or is unknown, fails', has(r.report, 'duplicate-ref', 'T2') && has(r.report, 'invalid-value', 'T9') && has(r.report, 'duplicate-ref', 'T5'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.push({ kind: 'apply', text: 'An extra application step.' }, { kind: 'explore', experiment: 'F-X8', task: 'Again.' }); });
  check('the archetype is guidance, not a template: extra sections, in any order, are allowed', r.report.errors.length === 0, codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F2').domain = 'M'; });
  check('a unit whose domain does not match its id and pack fails', has(r.report, 'invalid-value', 'M') && has(r.report, 'pack-membership', 'F2'), codes(r.report));
  r = fresh((by) => { unitIn(by.O, 'O1').status = 'ready'; });
  check('a ready unit without review dates fails', r.report.errors.some((e) => e.where === 'unit O1' && e.field === 'review'), codes(r.report));
  r = fresh((by) => { unitIn(by.O, 'O2').teaches.push('quantity'); });
  check('a concept taught by two units fails', has(r.report, 'concept-teacher', 'quantity'), codes(r.report));
  r = fresh((by) => { unitIn(by.O, 'O2').uses = ['quantity']; });
  check('a used concept that no ancestor teaches fails', has(r.report, 'uses-not-ancestor', 'quantity'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').teaches.push('no-such-concept'); });
  check('an unknown taught concept fails', has(r.report, 'unknown-ref', 'no-such-concept'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').objectives[3].concepts = ['quantity']; });
  check('a taught concept with no objective fails', has(r.report, 'concept-without-objective', 'squared-unit-conversion'), codes(r.report));
  r = fresh((by) => { const u = unitIn(by.F, 'F1'); u.sections = u.sections.filter((s) => s.kind !== 'misconception'); });
  check('a misconception without its refutation section fails', has(r.report, 'misconception-section', 'F1'), codes(r.report));
  r = fresh((by) => { const u = unitIn(by.O, 'O2'); u.sections = u.sections.filter((s) => s.kind !== 'explain'); });
  check('a mathematical-tool (T3) unit with neither a formalise nor an explain section fails (stage 5)', has(r.report, 'missing-section', 'formalise|explain'), codes(r.report));
  check('T5 (predict–observe–explain) requires a worked example', TC.ARCHETYPES.find((a) => a.id === 'T5').requiredSections.indexOf('worked') >= 0);
  const ext = (lvl) => fresh((by) => {
    const u = unitIn(by.F, 'F1');
    by.F.concepts.push({ id: 'unit-uncertainty', title: 'Measurement uncertainty (test extension)', introducedIn: 'F1', terms: ['quantity'] });
    u.tierNote = 'MVP (units), Core (uncertainty)';
    u.extension = { tier: 'Core', teaches: ['unit-uncertainty'], status: 'draft', check: { items: ['F1.q8', 'F1.q9'] } };
    u.objectives.push({ id: 'F1.o5', level: 2, concepts: ['unit-uncertainty'], text: 'Recognise measurement uncertainty.', part: 'extension' });
    ['F1.q8', 'F1.q9'].forEach((id) => by.F.items.push({ id, type: 'choice', level: lvl, part: 'extension', concepts: ['unit-uncertainty'], prompt: ['?'], options: [{ id: 'a', text: 'a', correct: true }, { id: 'b', text: 'b', correct: false }] }));
  });
  r = ext(2);
  check('an extension check is covered at the extension objective\'s own level (2 here), not always 3', !has(r.report, 'check-coverage') && r.report.errors.length === 0, codes(r.report));
  r = ext(1);
  check('... and an extension check below that level fails', has(r.report, 'check-coverage', 'unit-uncertainty'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections[1].revealAfter = 0; });
  check('a prediction revealed before it is made fails', has(r.report, 'invalid-value', 0), codes(r.report));
});

testCase('Lint: glossary references (SP9 explicit markup)', () => {
  let r = fresh((by) => { unitIn(by.F, 'F1').objectives[0].text += ' See [[no-such-term]].'; });
  check('an unknown [[term]] fails, naming the unit, field and id', has(r.report, 'unknown-term', 'no-such-term') && r.report.errors.find((e) => e.id === 'no-such-term').field === 'objectives[0].text', codes(r.report));
  // VS3 preview (the full check is milestone 2.2): a test-only stub term introduced in F5, linked from F1's text.
  const stubTerm = { id: 'force-stub', term: 'Force (test stub)', introducedIn: 'F5', plain: 'stub', formal: 'stub', meaning: 'stub', example: 'stub', related: [], prerequisites: [] };
  r = fresh((by) => { by.F.terms.push(clone(stubTerm)); unitIn(by.F, 'F1').sections[0].text += ' A [[force-stub]] acts.'; });
  check('a term introduced too late (in F5, linked from F1) fails', has(r.report, 'premature-term', 'force-stub'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections[0].text += ' [[Bad Term]] and [[prefix|]]'; });
  check('malformed markup fails', r.report.errors.filter((e) => e.code === 'markup-malformed').length === 2, codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').objectives[1].text = 'Name the SI units used in TrussLab.'; unitIn(by.F, 'F1').sections[3].formal[0] = 'No markup here.'; });
  check('a term listed in a name section but never marked up fails', has(r.report, 'term-not-marked', 'si-unit'), codes(r.report));
  r = fresh((by) => { by.F.terms.find((t) => t.id === 'prefix').plain += ' [[prefix]]'; });
  check('a term whose text links to itself fails', has(r.report, 'term-self-link', 'prefix'), codes(r.report));
  r = fresh((by) => { unitIn(by.O, 'O1').sections.find((s) => s.kind === 'name').terms.push('prefix'); });
  check('a name section listing a term of another unit fails', has(r.report, 'name-term-unit', 'prefix'), codes(r.report));
  check('termRefs reads [[id]] and [[id|text]]', same(TC.termRefs('a [[x-y]] b [[z|Zed]]').refs, ['x-y', 'z']) && TC.termRefs('[[x').malformed.length === 1);
});

testCase('Lint: equation cards', () => {
  let r = fresh((by) => { by.F.equations[0].variables[0].term = 'no-such-term'; });
  check('a card variable without a glossary entry fails', has(r.report, 'unknown-term', 'no-such-term'), codes(r.report));
  r = fresh((by) => { by.F.terms.find((t) => t.id === 'si-unit').units = { kind: 'area' }; });
  check('a variable whose kind differs from its term\'s unit kind fails', has(r.report, 'variable-kind', 'length'), codes(r.report));
  r = fresh((by) => { delete by.F.equations[0].variables[1].kind; });
  check('a variable without its unit kind fails', r.report.errors.some((e) => e.code === 'missing-field' && e.field === 'variables[1]'), codes(r.report));
  r = fresh((by) => { by.F.terms.push({ id: 'force-stub', term: 'Force (stub)', introducedIn: 'F5', plain: 's', formal: 's', meaning: 's', example: 's', related: [], prerequisites: [] }); by.F.equations[0].variables[0].term = 'force-stub'; });
  check('a variable whose term is introduced after the card fails', has(r.report, 'premature-term', 'force-stub'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'formalise').equations = ['eq.missing']; });
  check('a formalise section naming an unknown card fails', has(r.report, 'unknown-ref', 'eq.missing'), codes(r.report));
  r = fresh((by) => { delete by.F.equations[0].dimensionCheck; delete by.F.equations[0].why; });
  check('a card missing its dimension check and why fails on both', r.report.errors.filter((e) => e.where === 'equation eq.area-unit-conversion').length === 2, codes(r.report));
});

testCase('Lint: assessment items', () => {
  let r = fresh((by) => { itemIn(by.F, 'F1.q4').options[0].correct = true; });
  check('a choice item with two correct options fails', has(r.report, 'invalid-answer-key', 'F1.q4'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q5').options[1].correct = false; });
  check('a choice item with no correct option fails', has(r.report, 'invalid-answer-key', 'F1.q5'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q2').answer = 0.0004; delete itemIn(by.F, 'F1.q6').sign; delete itemIn(by.F, 'F1.q7').unit; });
  check('a typed numeric answer, a missing sign rule and a missing answer unit fail', r.report.errors.filter((e) => e.code === 'invalid-answer-key').length === 3, codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q1').options[0].correct = true; });
  check('a prediction option with a correct flag fails (the outcome decides)', has(r.report, 'invalid-answer-key', 'thousand'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q3').concepts = ['no-such-concept']; });
  check('an unknown concept tag fails', has(r.report, 'unknown-ref', 'no-such-concept'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q4').concepts = ['scientific-notation']; });
  check('a check item tagged with a concept the unit does not teach fails', has(r.report, 'check-item-concept', 'F1.q4'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q6').signatures[0].concept = 'quantity'; });
  check('a signature naming a concept outside the item\'s concepts and uses fails', has(r.report, 'signature-concept', 'quantity'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q4').level = 5; itemIn(by.F, 'F1.q5').type = 'essay'; });
  check('an invalid difficulty level and an invalid item type fail', has(r.report, 'invalid-value', 5) && has(r.report, 'invalid-value', 'essay'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q2').uses = ['quantity']; });
  check('an item using a concept outside its unit\'s uses fails', has(r.report, 'item-uses', 'quantity'), codes(r.report));
  r = fresh((by) => { const u = unitIn(by.F, 'F1'); u.check.items = ['F1.q1', 'F1.q4', 'F1.q5', 'F1.q6', 'F1.q7']; u.sections.find((s) => s.kind === 'check').items = u.check.items.slice(); });
  check('a prediction item in a unit check fails', has(r.report, 'check-item-type', 'F1.q1'), codes(r.report));
  r = fresh((by) => { const u = unitIn(by.F, 'F1'); u.check.items = ['F1.q4', 'F1.q5', 'F1.q6']; u.sections.find((s) => s.kind === 'check').items = u.check.items.slice(); });
  check('a check with three slots fails, and the uncovered concept is named', has(r.report, 'check-size', 'F1') && has(r.report, 'check-coverage', 'squared-unit-conversion'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q7').level = 2; });
  check('a check without an item at the required level 3 for a level-3 concept fails', has(r.report, 'check-coverage', 'squared-unit-conversion'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'check').items = ['F1.q4']; });
  check('a check section that differs from unit.check fails', has(r.report, 'check-section'), codes(r.report));
  r = fresh((by) => { by.F.misconceptions[0].diagnosticItems = ['F1.q4']; });
  check('a diagnostic item without an option or signature tagged with the misconception fails', has(r.report, 'diagnostic-untagged', 'F1.q4'), codes(r.report));
});

testCase('Lint: experiments', () => {
  let r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'explore').experiment = 'F-X99'; });
  check('an explore section naming an unknown experiment fails', has(r.report, 'unknown-ref', 'F-X99'), codes(r.report));
  r = fresh((by) => { by.F.experiments = []; });
  check('removing F-X8 breaks every reference to it (unit, explore section, prediction item)', r.report.errors.filter((e) => e.id === 'F-X8').length >= 3, codes(r.report));
  r = fresh((by) => { by.F.experiments.push(clone(by.F.experiments[0])); });
  check('a duplicate experiment id fails', has(r.report, 'duplicate-id', 'F-X8'), codes(r.report));
  r = fresh((by) => { const x = by.F.experiments[0]; x.kind = 'video'; x.basis = 'X'; x.priority = 4; x.phone = 'maybe'; });
  check('invalid kind, basis, priority and phone values fail', r.report.errors.filter((e) => e.where === 'experiment F-X8' && e.code === 'invalid-value').length === 4, codes(r.report));
  r = fresh((by) => { by.F.experiments[0].physics.inputs[0].min = 2; });
  check('an unbounded or inverted input range fails (bounded controls)', has(r.report, 'unbounded-input', 'side'), codes(r.report));
  r = fresh((by) => { by.F.experiments[0].units = ['F1', 'B99']; });
  check('an experiment naming an unknown unit fails', has(r.report, 'unknown-ref', 'B99'), codes(r.report));
  r = fresh((by) => { by.F.experiments[0].concepts = ['quantity', 'scientific-notation']; });
  check('an experiment concept that none of its units teaches fails', has(r.report, 'experiment-concept', 'scientific-notation') && !has(r.report, 'experiment-concept', 'quantity'), codes(r.report));
  const shared = { nodes: [] };
  const structural = (build) => ({ id: 'F-X90', title: 'test only', units: ['F1'], concepts: ['quantity'], basis: 'E', priority: 1, kind: 'structural', phone: 'view', objective: 'o', observe: 'o', conclusion: 'c', build });
  r = fresh((by) => { by.F.experiments.push(structural(() => ({ title: 't', parts: shared }))); }, { ctx: physicsCtx() });
  check('a structural build() that returns shared objects fails (fresh model on every call)', has(r.report, 'build-shared', 'F-X90'), codes(r.report));
  r = fresh((by) => { by.F.experiments.push(structural(() => ({ title: 't', parts: { nodes: [] } }))); }, { ctx: physicsCtx() });
  check('... and one that builds fresh objects passes', !has(r.report, 'build-shared') && r.report.errors.length === 0, codes(r.report));
  r = fresh((by) => { const x = structural(undefined); delete x.build; by.F.experiments.push(x); });
  check('a structural experiment without build() fails', r.report.errors.some((e) => e.id === 'F-X90' && e.field === 'build'), codes(r.report));
  r = fresh(null, { physics: TP });
  check('with TrussPhysics given, F-X8\'s function units.areaScale and scene areaScalingScene resolve (§4.2)', r.report.errors.length === 0 && r.report.stats.physicsChecked && REPORT.stats.physicsChecked, codes(r.report));
  r = fresh((by) => { by.F.experiments[0].physics.fn = 'units.nope'; by.F.experiments[0].physics.scene = 'noScene'; }, { physics: TP });
  check('an experiment naming a missing TrussPhysics function or scene fails', has(r.report, 'unknown-physics', 'units.nope') && has(r.report, 'unknown-physics', 'noScene'), codes(r.report));
  r = fresh((by) => { by.F.experiments[0].physics.fn = 'kinematics.constantAcceleration'; });
  check('DEC-01: a kinematics function in an experiment not attached to F4 or F7 fails', has(r.report, 'motion-scope', 'kinematics.constantAcceleration'), codes(r.report));
});

testCase('Lint: worked examples (functions run with a ctx)', () => {
  let r = fresh(null, { ctx: physicsCtx() });
  check('the prototype worked examples run on the real TrussPhysics ctx and return finite quantities: 0 errors', r.report.errors.length === 0 && r.report.stats.functionsRun, codes(r.report));
  check('without a ctx the functions are not run, and the report says so', REPORT.stats.functionsRun === false);
  r = fresh((by) => { delete unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').compute; });
  check('a worked example without compute() fails', r.report.errors.some((e) => e.code === 'missing-field' && /compute/.test(e.field)), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').compute = (ctx) => ctx.TP.units.factor('ft', 'm'); }, { ctx: physicsCtx() });
  check('a compute() that throws fails with its message', has(r.report, 'compute-threw') && /unknown unit "ft"/.test(r.report.errors.find((e) => e.code === 'compute-threw').message), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').compute = () => ({ givens: [], unknowns: [], steps: [] }); }, { ctx: physicsCtx() });
  check('a compute() with the wrong result shape fails', has(r.report, 'compute-shape'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').compute = () => ({ givens: [], unknowns: [], steps: [], results: [{ sym: 'A', name: 'a', value: NaN, kind: 'area' }] }); }, { ctx: physicsCtx() });
  check('a compute() returning a non-finite value fails', has(r.report, 'invalid-quantity'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').model = 'F-X77'; });
  check('a worked example whose model names an unknown experiment fails', has(r.report, 'unknown-ref', 'F-X77'), codes(r.report));
});

testCase('Lint: text and content-function rules', () => {
  let r = fresh((by) => { unitIn(by.F, 'F1').sections[0].text += ' <b>bold</b>'; });
  check('HTML in content text fails', has(r.report, 'html-in-text'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections[0].text += ' The area is 0.0004001 m².'; });
  check('a typed number with more than three significant figures fails', has(r.report, 'typed-number', '0.0004001'), codes(r.report));
  check('significant figures: 1,000,000 and 0.001 are fine; 9.807 and 1024 are not', TC.longNumbers('1,000,000 and 0.001 and 9.81 and 400').length === 0 && same(TC.longNumbers('9.807 and 1024'), ['9.807', '1024']));
  r = fresh((by) => { itemIn(by.F, 'F1.q2').answer = function (p) { return { value: p.areaMm2 * TrussPhysics.units.factor('mm^2', 'm^2'), kind: 'area' }; }; });
  check('a content function that references a global (TrussPhysics) instead of ctx fails', has(r.report, 'global-in-content'), codes(r.report));
  r = fresh((by) => { itemIn(by.F, 'F1.q2').prompt = (p) => [`Document the window size of ${p.areaMm2} mm², then fetch a ruler.`]; });
  check('ordinary words in content text ("document", "window", "fetch") are not taken for globals', !has(r.report, 'global-in-content'), codes(r.report));
  const bad = [];
  CONTENT.forEach((f) => {
    const src = readText(`content/${f}.js`).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const body = src.slice(src.indexOf('function () {'));
    if (/\b(TrussEducation|TrussPhysics|TrussModel|TrussDesign|TrussLessons|TrussCurriculum|FEA|document|window|fetch|localStorage)\s*[.[(]/.test(body)) bad.push(`${f}: global`);
    if (/^\s*(import|export)\b/m.test(src)) bad.push(`${f}: module syntax`);
  });
  check('no content file references a global, fetch() or module syntax outside comments (architecture §3.4)', bad.length === 0, bad.join('; '));
  // The FORBIDDEN_GLOBALS line is the lint's own list of the names content must not use, so it is left out of the scan.
  const cur = readText('curriculum.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').split('\n').filter((l) => !/const FORBIDDEN_GLOBALS =/.test(l)).join('\n');
  check('curriculum.js is DOM-free and deterministic (no document, window, storage, clock or randomness)', !/\b(document|window|localStorage|sessionStorage|location|navigator|Date\.now|new Date|Math\.random|fetch)\b/.test(cur));
});

testCase('Answer and outcome functions of the prototype items are computed from ctx, never typed', () => {
  const ctx = physicsCtx();
  const q2 = TC.item('F1.q2'), q6 = TC.item('F1.q6'), q7 = TC.item('F1.q7'), q1 = TC.item('F1.q1');
  const a2 = q2.answer({ areaMm2: 400 }, ctx);
  check('F1.q2: 400 mm² is 4 × 10⁻⁴ m² (1 mm² = 10⁻⁶ m²)', Math.abs(a2.value - 4e-4) <= 1e-18 && a2.kind === 'area');
  check('F1.q2: its answer follows ctx (a different factor gives a different answer)', Math.abs(q2.answer({ areaMm2: 400 }, physicsCtx(2)).value - 8e-4) <= 1e-18);
  check('F1.q2: the linear-factor signature matches 0.4 m² and not the correct answer', q2.signatures[0].when({ areaMm2: 400 }, 0.4, ctx) && !q2.signatures[0].when({ areaMm2: 400 }, a2.value, ctx));
  const a6 = q6.answer({ forceKN: 12 }, ctx);
  check('F1.q6: 12 kN is 12 000 N, and the prefix-dropped signature matches 12', a6.value === 12000 && a6.kind === 'force' && q6.signatures[0].when({ forceKN: 12 }, 12, ctx) && !q6.signatures[0].when({ forceKN: 12 }, 12000, ctx));
  const a7 = q7.answer({ valueMm4: 8e6 }, ctx);
  check('F1.q7: 8 × 10⁶ mm⁴ is 8 × 10⁻⁶ m⁴ (1 mm⁴ = 10⁻¹² m⁴); the area-factor signature matches 8 m⁴ only', Math.abs(a7.value - 8e-6) <= 1e-20 && q7.signatures[0].when({ valueMm4: 8e6 }, 8, ctx) && !q7.signatures[0].when({ valueMm4: 8e6 }, a7.value, ctx));
  check('F1.q1: the observed outcome of the prediction is "million"', q1.outcome({}, ctx) === 'million');
  // Every value each generator can draw (each draws one value with rng.pick), and the answer for each.
  const variants = (it) => { const sets = []; it.generate({ pick: (arr) => { sets.push(arr); return arr[0]; } }); return sets[0].map((v) => it.generate({ pick: () => v })); };
  const gens = ['F1.q2', 'F1.q6', 'F1.q7'].map((id) => ({ it: TC.item(id), ps: variants(TC.item(id)) }));
  check('the generators draw from fixed sets of positive, finite values', gens.every((g) => g.ps.length >= 5 && g.ps.every((p) => Object.keys(p).every((k) => isFinite(p[k]) && p[k] > 0))));
  check('no signature matches the correct answer for any value a generator can draw (§9.2)', gens.every((g) => g.ps.every((p) => {
    const c = g.it.answer(p, ctx).value;
    return isFinite(c) && g.it.signatures.every((sg) => !sg.when(p, c, ctx));
  })));
});

testCase('Classic-script order in index.html (file://, no modules)', () => {
  const html = readText('index.html');
  const srcs = [];
  html.replace(/<script\b([^>]*)><\/script>/g, (m, attrs) => { const s = /src="([^"]+)"/.exec(attrs); if (s) srcs.push(s[1]); return m; });
  const want = ['fea-core.js', 'model.js', 'education.js', 'design.js', 'physics.js', 'curriculum.js'].concat(CONTENT.map((f) => `content/${f}.js`), ['glossary.js', 'assessment.js', 'lessons.js', 'script.js']);
  check('index.html loads the scripts in the order of architecture §3.1 (physics.js, curriculum.js, the eight content files, glossary.js, assessment.js (milestone 2.4), then lessons.js and script.js)', same(srcs, want), srcs.join(', '));
  check('no script is a module, and nothing is fetched', !/type="module"/.test(html) && !/\bfetch\(/.test(readText('curriculum.js')));
});

out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
