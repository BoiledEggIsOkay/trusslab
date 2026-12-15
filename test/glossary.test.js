/*
 * Headless tests for glossary.js (global TrussGlossary) and the glossary, equation-card and notation rules of the
 * curriculum registry, Phase 2 milestone 2.2 (docs/education/educational-architecture.md §2.3, §6, §12.1): markup
 * parsing, first-occurrence linking, the usage lint, search and filters, relations, equation cards resolved to
 * terms, units and quantity kinds, the dimension algebra, the notation registry and its disambiguation, and the
 * vertical-slice check VS3 (§12.4). Run from the project folder:
 *
 *   node test/glossary.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/glossary.test.js
 *
 * The process exits with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const CONTENT = ['orientation', 'physics-foundations', 'mechanics', 'structural-systems', 'hand-analysis', 'materials', 'computational-analysis', 'loads-design'];
const TC = NODE ? require('../curriculum.js') : (load('curriculum.js'), globalThis.TrussCurriculum);
const PACKS = [];
globalThis.TrussCurriculum = { register(p) { PACKS.push(p); return TC.register(p); } };
CONTENT.forEach((f) => { if (NODE) require(`../content/${f}.js`); else load(`content/${f}.js`); });
globalThis.TrussCurriculum = TC;
const G = NODE ? require('../glossary.js') : (load('glossary.js'), globalThis.TrussGlossary);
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
function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === 'object') return Object.keys(v).reduce((o, k) => { o[k] = clone(v[k]); return o; }, {});
  return v;
}
/** A fresh registry from copies of the shipped packs after mutate(packsByDomain), with a glossary bound to it. */
function fresh(mutate, opts) {
  const reg = TC.create();
  const by = {};
  const copies = PACKS.map(clone);
  copies.forEach((p) => { by[p.domain.id] = p; });
  if (mutate) mutate(by);
  copies.forEach((p) => reg.register(p));
  return { reg, g: G.bind(reg), report: reg.validate(opts && opts.ctx ? { ctx: opts.ctx } : undefined) };
}
const unitIn = (p, id) => p.units.find((u) => u.id === id);
const termIn = (p, id) => p.terms.find((t) => t.id === id);
const has = (report, code, id) => report.errors.some((e) => e.code === code && (id === undefined || e.id === id));
const codes = (report) => report.errors.map((e) => `${e.code}:${e.id}`).join(' | ') || 'no errors';
// The content-function ctx with the real TrussPhysics (milestone 2.3 replaced the stub of units.factor).
const TP = NODE ? require('../physics.js') : (load('fea-core.js'), load('physics.js'), globalThis.TrussPhysics);
// TM too (architecture §3.4): the structural experiment F-X9 (milestone 2.8) builds its model with ctx.TM.
const TM = NODE ? require('../model.js') : (load('model.js'), globalThis.TrussModel);
const physicsCtx = () => ({ TP, TM, near: (a, b) => Math.abs(a - b) <= 0.01 * Math.abs(b) });

const REPORT = TC.seal();
const SLICE = ['O1', 'O2', 'F1'];

testCase('The shipped glossary seals cleanly (SR)', () => {
  check('the seal report has 0 errors and 0 warnings with the glossary records registered', REPORT.errors.length === 0 && REPORT.warnings.length === 0, REPORT.errors.concat(REPORT.warnings).slice(0, 4).map((e) => e.message).join(' / '));
  check('23 terms, 1 equation card and 19 notation records are registered', REPORT.stats.terms === 23 && REPORT.stats.equations === 1 && REPORT.stats.symbols === 19, JSON.stringify(REPORT.stats));
  check('TrussGlossary is a frozen API with the functions of architecture §2.3', Object.isFrozen(G) && ['parse', 'linkUnitText', 'usageErrors', 'term', 'search', 'related', 'equationCard', 'symbolMeanings', 'describeUnit'].every((k) => typeof G[k] === 'function'));
  const src = readText('glossary.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check('glossary.js is DOM-free and deterministic', !/\b(document|window|localStorage|sessionStorage|location|navigator|Date\.now|new Date|Math\.random|fetch)\b/.test(src));
});

testCase('Markup parsing (SP9: explicit markup only)', () => {
  check('parse() splits text and term tokens, with the term\'s name as display text', same(G.parse('A [[quantity]] has a unit.'), [{ t: 'text', v: 'A ' }, { t: 'term', id: 'quantity', v: 'quantity' }, { t: 'text', v: ' has a unit.' }]));
  check('[[id|text]] shows the given text', same(G.parse('[[si-unit|SI units]]'), [{ t: 'term', id: 'si-unit', v: 'SI units' }]));
  check('a name that starts with an abbreviation keeps its capitals ("SI unit")', G.parse('[[si-unit]]')[0].v === 'SI unit');
  check('an unknown term is a term token marked unknown', same(G.parse('[[no-such]]'), [{ t: 'term', id: 'no-such', v: 'no-such', unknown: true }]));
  check('malformed markup stays as written, in the text', same(G.parse('a [[Bad Term]] b'), [{ t: 'text', v: 'a [[Bad Term]] b' }]) && TC.parseMarkup('[[x').malformed.length === 1);
  check('plain words are never detected as terms (no automatic linking)', G.parse('Every quantity has a unit and a prefix.').every((t) => t.t === 'text'));
});

testCase('VS3: glossary terms link correctly in the slice', () => {
  const unknown = [], perUnit = {};
  SLICE.forEach((u) => {
    const blocks = G.linkUnitText(u);
    const terms = [];
    blocks.forEach((b) => b.tokens.forEach((tk) => { if (tk.t === 'term') { terms.push(tk); if (tk.unknown) unknown.push(`${u}:${tk.id}`); } }));
    perUnit[u] = terms;
  });
  check('every [[term]] in O1, O2 and F1 resolves', unknown.length === 0, unknown.join(', '));
  check('the slice marks up terms (it is not trivially empty)', SLICE.every((u) => perUnit[u].length > 0));
  check('in each unit exactly the first occurrence of each term is marked first', SLICE.every((u) => {
    const seen = new Set();
    return perUnit[u].every((tk) => { const ok = tk.first === !seen.has(tk.id); seen.add(tk.id); return ok; });
  }));
  check('F1 marks [[prefix]] first in its objectives, and not again in its explanation', (() => {
    const b = G.linkUnitText('F1');
    const firsts = b.filter((x) => x.tokens.some((t) => t.id === 'prefix' && t.first));
    const later = b.filter((x) => x.tokens.some((t) => t.id === 'prefix' && t.first === false));
    return firsts.length === 1 && /^objectives/.test(firsts[0].path) && later.some((x) => /sections/.test(x.path));
  })());
  check('every term in a unit\'s name section is linked at least once', SLICE.every((u) => TC.unit(u).sections.filter((s) => s.kind === 'name').every((s) => s.terms.every((t) => perUnit[u].some((tk) => tk.id === t && tk.first)))));
  const linked = new Set();
  G.linkUnitText('F1', ['A [[quantity]].'], { linked });
  const second = G.linkUnitText('F1', ['Again a [[quantity]] and a [[prefix]].'], { linked });
  check('opts.linked carries first occurrences across separate calls in one unit', second[0].tokens.find((t) => t.id === 'quantity').first === false && second[0].tokens.find((t) => t.id === 'prefix').first === true && linked.has('prefix'));
  check('the unit\'s blocks come in display order: objectives, then sections in order', G.unitBlocks('F1')[0].path === 'objectives[0].text' && G.unitBlocks('F1').map((b) => b.path).indexOf('sections[0].text') > 3);
  check('usageErrors() is empty for each slice unit', SLICE.every((u) => G.usageErrors(u).length === 0), SLICE.map((u) => G.usageErrors(u).map((e) => e.message).join('; ')).join(' | '));
  // Negative test (§12.4): a test-only stub term introduced in F5 (a planned outline), linked from a copy of F1's text.
  const r = fresh((by) => {
    by.F.terms.push({ id: 'force-stub', term: 'Force (test stub)', introducedIn: 'F5', plain: 'stub', formal: 'stub', meaning: 'stub', example: 'stub', related: [], prerequisites: [] });
    unitIn(by.F, 'F1').sections.find((s) => s.kind === 'explain').plain[0] += ' A [[force-stub]] is not taught yet.';
  });
  check('a premature link (a term taught in F5, linked from F1) fails the lint', has(r.report, 'premature-term', 'force-stub'), codes(r.report));
  check('... and usageErrors(\'F1\') reports it with the unit, field and id', r.g.usageErrors('F1').some((e) => e.code === 'premature-term' && e.id === 'force-stub' && /explain|sections/.test(e.field) && /^unit F1:/.test(e.message)));
  check('... and the shipped content files were not changed by the test', !TC.term('force-stub'));
});

testCase('Term lookup, search and filters', () => {
  check('term() returns the record, or null', TC.term('quantity') === G.term('quantity') && G.term('quantity').introducedIn === 'F1' && G.term('nope') === null);
  check('an exact name ranks first, ignoring case and accents', G.search('QUANTITY')[0].id === 'quantity' && G.search('predict–observe–explain')[0].id === 'predict-observe-explain');
  check('a symbol finds its term (λ → load multiplier; F_N → normal force)', G.search('λ')[0].id === 'load-multiplier' && G.search('F_N')[0].id === 'normal-force');
  check('a prefix of a name finds it', G.search('si un')[0].id === 'si-unit' && G.search('order')[0].id === 'order-of-magnitude');
  const isPrefix = (t, q) => [t.term].concat(t.aliases || []).some((n) => n.toLowerCase().indexOf(q) === 0);
  const res = G.search('st');
  check('every prefix match ranks before every substring-only match ("st": stiffness, stiffness matrix, then restraint)', res.length === 3 && res.every((t, i) => !isPrefix(t, 'st') || res.slice(0, i).every((x) => isPrefix(x, 'st'))) && res.some((t) => !isPrefix(t, 'st')), ids(res).join(','));
  check('filter by domain', G.search('', { domain: 'O' }).every((t) => TC.unit(t.introducedIn).domain === 'O') && G.search('', { domain: 'O' }).length === 5);
  check('filter by the units a learner has met', same(ids(G.search('', { metIn: new Set(['F1']) })).sort(), ['prefix', 'quantity', 'si-unit']));
  check('filter by "introduced at or before" a unit (F1: its own terms and O2\'s, not O1\'s)', same(ids(G.search('', { before: 'F1' })).sort(), ['order-of-magnitude', 'prefix', 'quantity', 'ratio', 'scientific-notation', 'si-unit', 'significant-figures']));
  check('learnerVisible: no term of a draft or planned unit is offered to learners (SP8)', G.search('', { learnerVisible: true }).length === 0 && G.search('quantity', { learnerVisible: true }).length === 0);
  check('... while the unfiltered search (smoke mode, authors) reaches the draft terms', ids(G.search('quantity')).indexOf('quantity') === 0);
  const r = fresh((by) => { unitIn(by.F, 'F1').status = 'ready'; termIn(by.F, 'quantity').aliases = ['physical quantity', 'measurand']; });
  check('a term of a ready unit becomes learner-visible', ids(r.g.search('', { learnerVisible: true })).sort().join() === 'prefix,quantity,si-unit');
  check('an alias (synonym) finds its term, ranked after an exact name', r.g.search('measurand')[0].id === 'quantity' && r.g.search('physical quantity')[0].id === 'quantity');
  check('search is deterministic', same(ids(G.search('')), ids(G.search(''))) && G.search('').length === 23);
});

testCase('Relations and units', () => {
  check('related() reports relations both ways', same(G.related('si-unit'), [{ id: 'prefix', relation: 'see-also', direction: 'out' }, { id: 'prefix', relation: 'see-also', direction: 'in' }, { id: 'newton-unit', relation: 'has-kind', direction: 'in' }]), JSON.stringify(G.related('si-unit')));
  check('an incoming part-of is reported as has-part', G.related('member').some((r) => r.id === 'axial-force' && r.relation === 'has-part' && r.direction === 'in'));
  check('describeUnit: area is m² with dimension L², shown in mm² or m²', same(G.describeUnit('area'), { kind: 'area', si: 'm²', dimension: { M: 0, L: 2, T: 0 }, display: ['mm²', 'm²'] }));
  check('describeUnit: force is N, M·L·T⁻²; an unknown kind gives null', G.describeUnit('force').si === 'N' && same(G.describeUnit('force').dimension, { M: 1, L: 1, T: -2 }) && G.describeUnit('furlong') === null);
  const K = TC.QUANTITY_KINDS;
  check('QUANTITY_KINDS holds the existing page kinds and the curriculum kinds of §6.6', ['length', 'disp', 'force', 'stress', 'modulus', 'area', 'inertia', 'stiffness', 'ratio', 'strain', 'angle', 'mass', 'time', 'velocity', 'acceleration', 'moment', 'density', 'energy', 'count', 'dimensionless'].every((k) => K[k] && K[k].dim.length === 3) && Object.isFrozen(K.force));
});

testCase('Equation cards', () => {
  const c = G.equationCard('eq.area-unit-conversion');
  check('equationCard resolves every variable to its term, unit and kind', c.variables.length === 2 && c.variables.every((v) => v.term && v.unit && v.unit.kind === v.kind) && c.variables[1].term.id === 'si-unit');
  check('a symbol with several meanings resolves to its notation record (m → metre, not milli)', c.variables[1].notation.id === 'm.metre' && c.variables[1].notation.isUnit === true);
  check('the card lists its variable terms, its introducing unit, and passes the dimension algebra', same(ids(c.terms), ['prefix', 'si-unit']) && c.introducedUnit.id === 'F1' && c.dimensions.ok);
  check('the card keeps its assumptions, conditions of use and limitations', c.assumptions.length > 0 && c.validWhen.length > 0 && c.notValidWhen.length > 0 && typeof c.why.sketch === 'string' && typeof c.dimensionCheck === 'string');
  check('equationCard returns a new object and leaves the record unchanged', c !== TC.equation(c.id) && typeof TC.equation(c.id).variables[0].term === 'string');
  check('an unknown card gives null', G.equationCard('eq.nope') === null);
  let r = fresh((by) => { by.F.equations.push(clone(by.F.equations[0])); });
  check('a duplicate card id fails', has(r.report, 'duplicate-id', 'eq.area-unit-conversion'), codes(r.report));
  r = fresh((by) => { const q = by.F.equations[0]; delete q.plain; q.validWhen = 'always'; delete q.commonErrors; });
  check('missing or malformed card fields (plain, validWhen, commonErrors) fail on each', r.report.errors.filter((e) => e.where === 'equation eq.area-unit-conversion').length === 3, codes(r.report));
  r = fresh((by) => { by.F.equations[0].variables[0].term = 'no-such-term'; });
  check('a variable naming an unknown term fails', has(r.report, 'unknown-term', 'no-such-term'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].variables[0].kind = 'furlong'; });
  check('a variable with an unknown quantity kind fails', has(r.report, 'unknown-kind', 'furlong'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].variables.pop(); });
  check('a statement symbol missing from the variables fails', has(r.report, 'statement-symbol', 'm'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].statement = '1 mm² = (10⁻³ m)³'; });
  check('a dimensionally inconsistent statement fails (L² against L³)', has(r.report, 'dimension'), codes(r.report));
  r = fresh((by) => { delete by.F.equations[0].variables[1].notationId; });
  check('an ambiguous symbol without its notation id fails (m: metre or milli)', has(r.report, 'notation-required', 'm'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].variables[1].notationId = 'k.kilo'; });
  check('a notation id written with another symbol fails', has(r.report, 'notation-mismatch', 'k.kilo'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].variables[1].notationId = 'm.milli'; });
  check('a notation id that names the other meaning of the symbol fails (m as milli for the metre\'s term)', has(r.report, 'notation-mismatch', 'm.milli'), codes(r.report));
  r = fresh((by) => { delete by.F.equations[0].variables[0].notationId; });
  check('a variable whose term has no unit kind, and which is not a unit symbol, fails (§12.1)', has(r.report, 'variable-without-units', 'prefix'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].plain += ' See [[newton-unit]].'; });
  check('usageErrors(\'F1\') includes the lint of the cards F1 shows (a premature link in a card)', r.g.usageErrors('F1').some((e) => e.code === 'premature-term' && e.where === 'equation eq.area-unit-conversion'));
  r = fresh((by) => { by.F.equations[0].introducedIn = 'F99'; });
  check('a card introduced in an unknown unit fails (broken curriculum reference)', has(r.report, 'unknown-ref', 'F99'), codes(r.report));
  r = fresh((by) => { by.F.equations[0].introducedIn = 'F5'; });
  check('a card shown in F1 but introduced in F5 fails (premature card)', has(r.report, 'premature-equation', 'eq.area-unit-conversion'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').units = { kind: 'area' }; by.F.equations[0].variables.push({ symbol: 'A', term: 'quantity', kind: 'area', note: 'unused' }); });
  check('a variable that does not appear in the statement is a warning', r.report.errors.length === 0 && r.report.warnings.some((w) => w.code === 'unused-variable' && w.id === 'A'), codes(r.report));
});

testCase('Dimension algebra (checkDimensions)', () => {
  const C = TC.checkDimensions;
  const euler = { P_cr: 'force', E: 'modulus', I: 'inertia', K: 'dimensionless', L: 'length' };
  check('Euler: P_cr = π²·E·I/(K·L)² is consistent', C('P_cr = π²·E·I/(K·L)²', euler).ok);
  check('... and L instead of L² is caught', !C('P_cr = π²·E·I/(K·L)', euler).ok);
  check('σ = N/A and k = E·A/L are consistent', C('σ = N/A', { σ: 'stress', N: 'force', A: 'area' }).ok && C('k = E·A/L', { k: 'stiffness', E: 'modulus', A: 'area', L: 'length' }).ok);
  check('components, friction, equilibrium and roots are read correctly', C('F_x = F·cos θ', { F_x: 'force', F: 'force', θ: 'angle' }).ok && C('|F_s| ≤ μ_s·F_N', { F_s: 'force', μ_s: 'dimensionless', F_N: 'force' }).ok
    && C('ΣF_x = 0', { F_x: 'force' }).ok && C('r_g = √(I/A)', { r_g: 'length', I: 'inertia', A: 'area' }).ok);
  check('a sum of different dimensions is caught', !C('σ = N/A + L', { σ: 'stress', N: 'force', A: 'area', L: 'length' }).ok);
  check('a function of a dimensioned argument is caught', !C('F_x = F·cos L', { F_x: 'force', F: 'force', L: 'length' }).ok);
  const u = C('k = E·A/L', { k: 'stiffness', E: 'modulus', A: 'area' });
  check('an unlisted symbol is reported by name', !u.ok && same(u.unknown, ['L']));
  check('a statement without a relation, or with an unclosed bracket, is reported, not thrown', !C('E·A', { E: 'modulus', A: 'area' }).ok && !C('k = (E·A/L', { k: 'stiffness', E: 'modulus', A: 'area', L: 'length' }).ok);
});

testCase('Notation registry and symbol disambiguation (§6.5)', () => {
  const table = G.notationTable();
  const amb = table.filter((r) => r.ambiguous).map((r) => r.text);
  check('the notation registry seeds the symbols of §6.5: N, M, K, k, R, r, δ, λ, γ', ['N', 'M', 'K', 'k', 'R', 'r', 'δ', 'λ', 'γ'].every((s) => table.some((r) => r.text === s)));
  check('N, M, K, k, δ (and m) each have more than one meaning', same(amb.slice().sort(), ['K', 'M', 'N', 'k', 'm', 'δ'].sort()), amb.join(','));
  check('every symbol with more than one meaning has distinct notation ids and distinct meanings', table.filter((r) => r.ambiguous).every((r) => new Set(r.meanings.map((m) => m.id)).size === r.meanings.length && new Set(r.meanings.map((m) => m.meaning)).size === r.meanings.length));
  check('N: axial force (italic) and the newton (upright, a unit)', same(G.symbolMeanings('N').map((s) => `${s.id}:${s.style}:${!!s.isUnit}`).sort(), ['N.axial:italic:false', 'N.unit:upright:true']));
  check('K: stiffness matrix (bold) and effective-length factor; λ is the load multiplier only (DEC-09)', same(G.symbolMeanings('K').map((s) => s.style).sort(), ['bold', 'italic']) && G.symbolMeanings('λ').length === 1 && G.symbolMeanings('λ')[0].term === 'load-multiplier');
  check('the weight is F_g and W is never used for it: no notation record writes W', G.symbolMeanings('W').length === 0);
  let r = fresh((by) => { by.S.symbols.push({ id: 'N.axial-2', text: 'N', style: 'italic', meaning: 'axial force', term: 'axial-force' }); });
  check('a second notation id for the same symbol and meaning fails', has(r.report, 'duplicate-meaning', 'N.axial-2'), codes(r.report));
  r = fresh((by) => { by.S.symbols.push(clone(by.S.symbols[0])); });
  check('a duplicate notation id fails', has(r.report, 'duplicate-id', 'N.axial'), codes(r.report));
  r = fresh((by) => { by.S.symbols[0].term = 'nope'; by.S.symbols[1].style = 'fancy'; by.S.symbols[2].id = 'R reaction'; });
  check('a notation record with an unknown term, style or malformed id fails', has(r.report, 'unknown-term', 'nope') && has(r.report, 'invalid-value', 'fancy') && has(r.report, 'invalid-id', 'R reaction'), codes(r.report));
  r = fresh((by) => { termIn(by.S, 'axial-force').symbol.notationId = 'N.unit'; });
  check('a term whose symbol names another term\'s notation fails', has(r.report, 'notation-mismatch', 'N.unit'), codes(r.report));
});

testCase('Glossary term records', () => {
  let r = fresh((by) => { by.S.terms.push(clone(termIn(by.F, 'quantity'))); });
  check('a duplicate term id fails', has(r.report, 'duplicate-id', 'quantity'), codes(r.report));
  r = fresh((by) => { const t = termIn(by.F, 'quantity'); delete t.plain; delete t.meaning; delete t.related; });
  check('missing required term fields fail, each named', r.report.errors.filter((e) => e.where === 'term quantity').length === 3, codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').units = { kind: 'furlong' }; });
  check('a term with an unknown unit kind fails', has(r.report, 'unknown-kind', 'furlong'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'prefix').aliases = ['Quantity']; });
  check('an alias that is another term\'s name fails', has(r.report, 'alias-collision', 'Quantity'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').prerequisites = ['prefix']; });
  check('circular term prerequisites fail (quantity → prefix → si-unit → quantity)', has(r.report, 'term-prerequisite-cycle'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'si-unit').plain += ' Compare [[force-x]].'; });
  check('a term text linking an unknown term fails', has(r.report, 'unknown-term', 'force-x'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').plain += ' See the [[newton-unit]].'; });
  check('a term text linking a term introduced later fails (newton in F5, from a term of F1)', has(r.report, 'premature-term', 'newton-unit'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').related = [{ id: 'prefix', relation: 'cousin-of' }]; });
  check('an unknown relation type fails', has(r.report, 'invalid-value', 'cousin-of'), codes(r.report));
  r = fresh((by) => { termIn(by.F, 'quantity').introducedIn = 'F3'; });
  check('a term introduced in a unit other than the one that names it fails on both sides', has(r.report, 'name-term-unit', 'quantity'), codes(r.report));
});

testCase('Quantity kinds across content (items, worked examples, experiments)', () => {
  let r = fresh((by) => { by.F.items.find((i) => i.id === 'F1.q2').unit = { kind: 'area', display: 'cm²' }; });
  check('a numeric item answered in a display unit the page does not offer fails', has(r.report, 'invalid-answer-key', 'cm²'), codes(r.report));
  r = fresh((by) => { by.F.experiments[0].physics.inputs[0].kind = 'furlong'; });
  check('an experiment input with an unknown kind fails', has(r.report, 'unknown-kind', 'furlong'), codes(r.report));
  r = fresh((by) => { unitIn(by.F, 'F1').sections.find((s) => s.kind === 'worked').compute = () => ({ givens: [], unknowns: [], steps: [], results: [{ sym: 'A', name: 'a', value: 1, kind: 'furlong' }] }); }, { ctx: physicsCtx() });
  check('a worked-example quantity with an unknown kind fails', has(r.report, 'unknown-kind', 'furlong'), codes(r.report));
  r = fresh(null, { ctx: physicsCtx() });
  check('the shipped worked examples return quantities of known kinds (0 errors with the functions run)', r.report.errors.length === 0, codes(r.report));
});

out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
