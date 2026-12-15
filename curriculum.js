/*!
 * curriculum.js - the TrussLab curriculum registry (global TrussCurriculum), Phase 2 milestone 2.1. DOM-free.
 *
 * The single registry of curriculum data and its validation (docs/education/educational-architecture.md §2.1,
 * §4). The eight domain content files (content/*.js) each call register(pack) with one domain content pack;
 * script.js init() calls seal(), which validates everything once and freezes the records. Queries answer from
 * the registered records: domains, units, concepts, misconceptions, experiments, items, glossary terms,
 * equation cards and symbols, and the prerequisite graph (hard `requires`, soft `recommends`).
 *
 * register() never throws on content errors: it records them, so that one faulty content file cannot stop the
 * page, and seal() reports them. It throws only on misuse (registering after sealing).
 *
 * Visibility (SP8): learners see only `ready` units and active (not retired) legacy units. units({ learnerVisible:
 * true }) applies that rule and cannot be widened by any other filter; `planned` and `draft` units are reachable
 * only through the explicit registry queries that tests and smoke mode use.
 *
 * Concept ids (maintainer decision E4, milestone 2.1). A concept gets its stable, globally unique id (kebab-case,
 * §4.1) when it is first taught: the content batch that first teaches it adds its concept record, and later units
 * reference that id in `uses` instead of creating another. The 76 unit outlines therefore start with `teaches: []`,
 * and nothing requires a future concept to exist before its batch. The lint checks uniqueness and every reference.
 *
 * Legacy units and reserved concept ids (milestone 2.6; maintainer decision 2026-12-13, a narrow exception to E4).
 * lessons.js registers the six existing lessons as legacy units L1–L6 with registerLegacy(): their legacy records,
 * their quiz items L<n>.q<k>, and the reserved concept ids their tags use, each naming the unit that will first teach
 * it. Ids only: no concept record, term or text is written early. A reserved id whose record does not exist yet is
 * accepted in legacy references only (covers, itemTags, legacy items), with a `legacy-concept-pending` warning; an
 * unknown, unreserved id is an error, and ordinary content must reference registered concepts as before. A retired
 * legacy unit must have every referenced concept registered and every coversWith unit ready (the retirement gate).
 * When the batch adds the record under the same id, it resolves the tags and every stored attempt with no migration.
 *
 * Archetypes (maintainer decision, milestone 2.1). Every unit declares exactly one primary `archetype` (T1–T8) and,
 * optionally, `secondaryArchetypes`. The primary archetype guides the teaching approach; it is not a template. The
 * lint asks only for the minimum section kinds of the primary archetype (ARCHETYPES[].requiredSections), in any
 * order; it never restricts extra sections, experiments or item types.
 *
 * Glossary support (milestone 2.2). The registry also owns what the seal lint needs from the glossary system: the
 * canonical [[term]] markup parser (parseMarkup, used by TrussGlossary), QUANTITY_KINDS (§6.6), the dimension
 * algebra on equation cards (checkDimensions) and the notation rules (§6.5). TrussGlossary (glossary.js) builds the
 * reading functions on top: linking, search, card resolution. The registry cannot depend on glossary.js, which
 * loads after it. Running item generators and answer functions over seeds needs TrussAssessment.rng (milestone
 * 2.4); validate({ ctx }) runs the worked-example and structural build functions when the caller supplies a ctx.
 *
 * Deterministic: no clock, no randomness. Runs in browsers (global TrussCurriculum), Node.js and JavaScriptCore,
 * and depends on no other TrussLab file.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrussCurriculum = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCHEMA_VERSION = 1;

  /** The fixed set of domains, their teaching order and content files (architecture §2.2, §4.2; SP1). */
  const DOMAIN_IDS = ['O', 'F', 'M', 'S', 'A', 'B', 'K', 'D'];
  const DOMAIN_FILES = Object.freeze({
    O: 'content/orientation.js', F: 'content/physics-foundations.js', M: 'content/mechanics.js',
    S: 'content/structural-systems.js', A: 'content/hand-analysis.js', B: 'content/materials.js',
    K: 'content/computational-analysis.js', D: 'content/loads-design.js',
  });

  const SECTION_KINDS = ['situation', 'predict', 'explore', 'explain', 'name', 'formalise', 'worked', 'practice', 'apply', 'check', 'connect', 'misconception'];

  /**
   * Lesson archetypes T1–T8 (blueprint §6.3). `sections` is the default order of section kinds and
   * `requiredSections` the kinds a draft or ready unit of the archetype must contain. Both follow the stage order
   * per archetype in content-authoring-standard.md §B. A stage is required as a section kind only where that kind is
   * the stage's one representation: stage 5 (mathematics) may be a `formalise` section or an explain section's
   * formal text, and stage 9 may be `apply` or `connect`, so `formalise` and `apply` are never required; every unit
   * ends stage 9 with `connect` (§B, "Connect"). Where an archetype's order includes stage 5 (MATH_STAGE), the lint
   * requires a `formalise` section or an `explain` section (whose formal text carries the mathematics). The other
   * stages that an archetype omits or treats as minor are a reviewer's check (§K), not a lint rule.
   */
  const ARCHETYPES = deepFreeze([
    { id: 'T1', name: 'Phenomenon / conceptual',
      sections: ['situation', 'predict', 'explore', 'explain', 'name', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'predict', 'explore', 'explain', 'name', 'connect', 'check'] },
    { id: 'T2', name: 'Quantity-building',
      sections: ['situation', 'predict', 'name', 'explain', 'formalise', 'worked', 'explore', 'practice', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'predict', 'name', 'explain', 'worked', 'practice', 'connect', 'check'] },
    { id: 'T3', name: 'Mathematical tool',
      sections: ['situation', 'predict', 'name', 'formalise', 'worked', 'practice', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'name', 'worked', 'practice', 'connect', 'check'] },
    { id: 'T4', name: 'Procedural method',
      sections: ['situation', 'explain', 'name', 'formalise', 'worked', 'practice', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'explain', 'name', 'worked', 'practice', 'connect', 'check'] },
    { id: 'T5', name: 'Predict–observe–explain',
      sections: ['situation', 'predict', 'explore', 'explain', 'name', 'formalise', 'worked', 'practice', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'predict', 'explore', 'explain', 'name', 'worked', 'practice', 'connect', 'check'] },
    { id: 'T6', name: 'Computational glass-box',
      sections: ['situation', 'worked', 'explore', 'explain', 'formalise', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'worked', 'explore', 'explain', 'connect', 'check'] },
    { id: 'T7', name: 'Design studio',
      sections: ['situation', 'name', 'explore', 'explain', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'name', 'explore', 'explain', 'connect', 'check'] },
    { id: 'T8', name: 'Synthesis / review',
      sections: ['situation', 'practice', 'explain', 'misconception', 'apply', 'connect', 'check'],
      requiredSections: ['situation', 'practice', 'explain', 'connect', 'check'] },
  ]);
  /** Archetypes whose stage order (content-authoring-standard §B) includes stage 5, the mathematics. */
  const MATH_STAGE = Object.freeze(['T2', 'T3', 'T4', 'T5', 'T6']);
  const LEVELS = deepFreeze([
    { level: 1, name: 'recognition' }, { level: 2, name: 'single-step' }, { level: 3, name: 'multi-step' }, { level: 4, name: 'transfer' },
  ]);
  const TIERS = Object.freeze(['MVP', 'Core', 'Adv', 'Enr']);
  const STATUSES = Object.freeze(['planned', 'draft', 'ready', 'retired']);
  /**
   * Quantity kinds (architecture §6.6): the existing kinds of script.js (SI_UNIT, qShow) plus those the curriculum
   * needs. Each has its SI unit, its dimension as exponents of [M, L, T] (for the dimension algebra on equation
   * cards), and the display units the page offers. Angles are in degrees, as everywhere in TrussLab.
   */
  const QUANTITY_KINDS = deepFreeze({
    length: { si: 'm', dim: [0, 1, 0], display: ['mm', 'm'] },
    disp: { si: 'm', dim: [0, 1, 0], display: ['µm', 'mm', 'm'] },
    force: { si: 'N', dim: [1, 1, -2], display: ['N', 'kN', 'MN'] },
    stress: { si: 'Pa', dim: [1, -1, -2], display: ['Pa', 'kPa', 'MPa', 'GPa'] },
    modulus: { si: 'Pa', dim: [1, -1, -2], display: ['MPa', 'GPa'] },
    area: { si: 'm²', dim: [0, 2, 0], display: ['mm²', 'm²'] },
    inertia: { si: 'm⁴', dim: [0, 4, 0], display: ['mm⁴', 'm⁴'] },
    stiffness: { si: 'N/m', dim: [1, 0, -2], display: ['N/m', 'kN/m', 'MN/m'] },
    ratio: { si: '', dim: [0, 0, 0], display: [''] },
    strain: { si: '', dim: [0, 0, 0], display: [''] },
    angle: { si: '°', dim: [0, 0, 0], display: ['°'] },
    mass: { si: 'kg', dim: [1, 0, 0], display: ['g', 'kg', 't'] },
    time: { si: 's', dim: [0, 0, 1], display: ['s'] },
    velocity: { si: 'm/s', dim: [0, 1, -1], display: ['m/s'] },
    acceleration: { si: 'm/s²', dim: [0, 1, -2], display: ['m/s²'] },
    moment: { si: 'N·m', dim: [1, 2, -2], display: ['N·m', 'kN·m'] },
    density: { si: 'kg/m³', dim: [1, -3, 0], display: ['kg/m³'] },
    energy: { si: 'J', dim: [1, 2, -2], display: ['J', 'kJ'] },
    count: { si: '', dim: [0, 0, 0], display: [''] },
    dimensionless: { si: '', dim: [0, 0, 0], display: [''] },
  });
  const isKind = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(QUANTITY_KINDS, k);

  const ITEM_TYPES = ['choice', 'multi-choice', 'numeric', 'order', 'diagram', 'prediction', 'model-task', 'completion', 'explain'];
  const EXPERIMENT_BASES = ['E', 'E+', 'N-sim', 'N-ui', 'N-logic'];
  const EXPERIMENT_KINDS = ['physics', 'structural', 'comparison'];
  const EXPERIMENT_PHONE = ['full', 'view', 'unavailable'];
  const SOURCE_KINDS = ['measured', 'nominal', 'approximate', 'estimated', 'illustrative', 'definition', 'code-provision'];
  const TERM_RELATIONS = ['is-a', 'part-of', 'contrasts-with', 'see-also'];
  const SYMBOL_STYLES = ['italic', 'bold', 'upright'];
  /** Identifiers a content function must never reference: it receives everything through ctx (§3.4). */
  // Matched as identifier use (a name followed by `.`, `[` or `(`), so ordinary words in content prose ("document the
  // design") are not mistaken for globals.
  const FORBIDDEN_GLOBALS = /\b(TrussEducation|TrussPhysics|TrussModel|TrussDesign|TrussLessons|TrussCurriculum|FEA|document|window|fetch)\s*[.[(]/;

  /** Known field names per record; an unknown name is a seal warning (a typo guard), not an error (§4.2). */
  const FIELDS = {
    pack: ['domain', 'concepts', 'misconceptions', 'units', 'experiments', 'items', 'terms', 'equations', 'symbols'],
    domain: ['id', 'order', 'title', 'purpose', 'file'],
    unit: ['id', 'domain', 'order', 'title', 'tier', 'tierNote', 'extension', 'archetype', 'secondaryArchetypes', 'status', 'supersededBy', 'requires', 'recommends',
      'teaches', 'uses', 'objectives', 'misconceptions', 'experiments', 'sections', 'check', 'testOut', 'revisitedIn', 'sources', 'phone',
      'phoneNote', 'review', 'legacy'],
    objective: ['id', 'text', 'concepts', 'level', 'part'],
    // Legacy units L1–L6 (milestone 2.6, SP3; architecture §4.2): registered by lessons.js through registerLegacy().
    legacyPack: ['file', 'units', 'items', 'reservedConcepts'],
    legacy: ['lessonId', 'covers', 'coversWith', 'aliases', 'itemTags'],
    reservedConcept: ['id', 'firstTaughtIn', 'status', 'note'],
    concept: ['id', 'title', 'introducedIn', 'terms', 'essential', 'misconceptions', 'deepenedIn'],
    misconception: ['id', 'statement', 'correction', 'concepts', 'refutedIn', 'diagnosticItems', 'sources'],
    experiment: ['id', 'title', 'units', 'concepts', 'basis', 'priority', 'kind', 'objective', 'observe', 'conclusion', 'physics', 'build',
      'params', 'variants', 'editable', 'predict', 'phone', 'sources'],
    item: ['id', 'type', 'level', 'concepts', 'uses', 'part', 'generate', 'prompt', 'options', 'outcome', 'answer', 'ref', 'tolerance', 'sign',
      'unit', 'steps', 'blanks', 'diagram', 'criteria', 'experiment', 'phoneAlternative', 'expert', 'signatures', 'hints', 'feedback', 'sources'],
    term: ['id', 'term', 'aliases', 'abbreviation', 'symbol', 'plain', 'formal', 'units', 'equations', 'meaning', 'example', 'related',
      'misconceptions', 'prerequisites', 'introducedIn', 'inTrussLab', 'scope', 'sources'],
    equation: ['id', 'statement', 'variables', 'plain', 'why', 'assumptions', 'validWhen', 'notValidWhen', 'dimensionCheck', 'commonErrors',
      'solverLink', 'physicsLink', 'introducedIn', 'sources'],
    symbol: ['id', 'text', 'style', 'meaning', 'term', 'isUnit'],
    section: {
      situation: ['text'], predict: ['prompt', 'item', 'revealAfter'], explore: ['experiment', 'task'], explain: ['plain', 'formal'],
      name: ['terms'], formalise: ['equations'],
      worked: ['title', 'problem', 'figure', 'model', 'assumptions', 'compute', 'interpretation', 'reasonableness'],
      practice: ['items'], apply: ['text', 'items', 'experiment'], check: ['items'], connect: ['text'], misconception: ['id'],
    },
  };

  /* ---------------------------------------------------------------------
   * Small helpers
   * --------------------------------------------------------------------- */
  function deepFreeze(o) {
    if (o && (typeof o === 'object' || typeof o === 'function') && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.getOwnPropertyNames(o).forEach((k) => {
        const v = o[k];
        if (v && typeof v === 'object') deepFreeze(v);
      });
    }
    return o;
  }
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = (v) => typeof v === 'string' && v.trim() !== '';
  const isFn = (v) => typeof v === 'function';
  const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
  const isStrArray = (v) => Array.isArray(v) && v.every(isStr);
  const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const RE = {
    unit: /^[OFMSABKD][1-9]\d*$/, legacyUnit: /^L[1-9]\d*$/, concept: KEBAB, misconception: /^mis\.[a-z0-9]+(?:-[a-z0-9]+)*$/,
    experiment: /^[OFMSABKD]-X[1-9]\d*$/, item: /^([OFMSABKD][1-9]\d*|L[1-9]\d*)\.q[1-9]\d*$/, term: KEBAB, equation: /^eq\.[a-z0-9]+(?:-[a-z0-9]+)*$/,
    objective: /^([OFMSABKD][1-9]\d*|L[1-9]\d*)\.o[1-9]\d*$/, date: /^\d{4}-\d{2}-\d{2}$/,
  };
  const unitOfItem = (id) => String(id).split('.')[0];

  /**
   * The canonical parser of glossary markup (SP9: explicit markup only, never automatic detection): [[term-id]] or
   * [[term-id|display text]]. Returns { tokens, malformed }: tokens are { t: 'text', v } and { t: 'term', id, v },
   * where v is the display text, or null when the markup gives none. Malformed markup stays in the text tokens, as
   * written, and is listed in `malformed`. TrussGlossary.parse builds on this; the seal lint uses it too.
   */
  function parseMarkup(text) {
    const tokens = [], malformed = [];
    const s = String(text);
    let i = 0, buf = '';
    const flush = () => { if (buf) { tokens.push({ t: 'text', v: buf }); buf = ''; } };
    while (i < s.length) {
      const a = s.indexOf('[[', i);
      if (a < 0) { buf += s.slice(i); break; }
      buf += s.slice(i, a);
      const b = s.indexOf(']]', a + 2);
      if (b < 0) { malformed.push(s.slice(a, a + 30)); buf += s.slice(a); break; }
      const inner = s.slice(a + 2, b), parts = inner.split('|'), id = parts[0];
      if (inner.indexOf('[[') >= 0 || !KEBAB.test(id) || parts.length > 2 || (parts.length === 2 && parts[1].trim() === '')) { malformed.push(`[[${inner}]]`); buf += s.slice(a, b + 2); }
      else { flush(); tokens.push({ t: 'term', id, v: parts.length === 2 ? parts[1] : null }); }
      i = b + 2;
    }
    flush();
    if (malformed.length === 0 && tokens.some((tk) => tk.t === 'text' && tk.v.indexOf(']]') >= 0)) malformed.push(']] without [[');
    return { tokens, malformed };
  }
  /** The term ids that a text marks up, and its malformed markup. */
  function termRefs(text) {
    const r = parseMarkup(text);
    return { refs: r.tokens.filter((tk) => tk.t === 'term').map((tk) => tk.id), malformed: r.malformed };
  }

  /**
   * Dimension algebra on an equation-card statement (architecture §6.2, §12.1). `kinds` maps each symbol of the
   * statement to its QUANTITY_KINDS key. The statement is plain-text mathematics: symbols (letters, optionally with
   * an _subscript), numbers, π, the operators + − · × * / and =, ≤, ≥, <, >, ≈, superscript powers (², ⁻³) or ^n,
   * parentheses, |…|, √, Σ and the functions sin, cos, tan and sqrt. Juxtaposition multiplies (10⁻⁶ m²). A literal 0
   * matches any dimension. Returns { ok, errors: [string], unknown: [symbols not in kinds] }.
   */
  function checkDimensions(statement, kinds) {
    const errors = [], unknown = [];
    const SUPERS = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
    const FUNCS = ['sin', 'cos', 'tan', 'sqrt'];
    const src = String(statement);
    const toks = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = /^\d+(?:\.\d+)?/.exec(src.slice(i)))) { toks.push({ k: 'num', v: Number(m[0]) }); i += m[0].length; continue; }
      if (c === '⁻' || c in SUPERS) {
        let j = i, sign = 1, digits = '';
        if (src[j] === '⁻') { sign = -1; j++; }
        while (j < src.length && src[j] in SUPERS) digits += SUPERS[src[j++]];
        if (!digits) { errors.push(`a superscript minus without digits at "${src.slice(i, i + 6)}"`); i = j; continue; }
        toks.push({ k: 'pow', v: sign * Number(digits) }); i = j; continue;
      }
      if (c === '^') {
        if ((m = /^\^\s*([-−]?\d+(?:\.\d+)?)/.exec(src.slice(i)))) { toks.push({ k: 'pow', v: Number(m[1].replace('−', '-')) }); i += m[0].length; continue; }
        if ((m = /^\^\s*([A-Za-z\u0370-\u03A2\u03A4-\u03FF]+(?:_[A-Za-z0-9′]+)?)/.exec(src.slice(i)))) { toks.push({ k: 'powsym', v: m[1] }); i += m[0].length; continue; }
        errors.push(`cannot read the exponent at "${src.slice(i, i + 6)}"`); i++; continue;
      }
      if (c === 'π') { toks.push({ k: 'num', v: Math.PI }); i++; continue; }
      if (c === 'Σ') { toks.push({ k: 'sum' }); i++; continue; }
      if (c === '√') { toks.push({ k: 'func', v: 'sqrt' }); i++; continue; }
      if ((m = /^[A-Za-z\u0370-\u03A2\u03A4-\u03FF]+(?:_[A-Za-z0-9′]+)?/.exec(src.slice(i)))) {
        toks.push(FUNCS.indexOf(m[0]) >= 0 && !(m[0] in kinds) ? { k: 'func', v: m[0] } : { k: 'id', v: m[0] }); i += m[0].length; continue;
      }
      if ('=≤≥<>≈'.indexOf(c) >= 0) { toks.push({ k: 'rel', v: c }); i++; continue; }
      if ('+-−'.indexOf(c) >= 0) { toks.push({ k: 'add', v: c }); i++; continue; }
      if ('·*×/'.indexOf(c) >= 0) { toks.push({ k: 'mul', v: c === '/' ? '/' : '*' }); i++; continue; }
      if ('()|'.indexOf(c) >= 0) { toks.push({ k: c }); i++; continue; }
      errors.push(`unexpected character "${c}"`); i++;
    }
    if (errors.length) return { ok: false, errors, unknown };
    const ZERO = [0, 0, 0];
    const D = (d, any) => ({ d, any: !!any });
    const same = (a, b) => a.any || b.any || (a.d[0] === b.d[0] && a.d[1] === b.d[1] && a.d[2] === b.d[2]);
    const show = (x) => (x.any ? 'any' : `M^${x.d[0]} L^${x.d[1]} T^${x.d[2]}`);
    let pos = 0, abs = 0;
    const peek = () => toks[pos];
    const fail = (msg) => { throw new Error(msg); };
    function primary() {
      const t = toks[pos++];
      if (!t) fail('the statement ends too early');
      if (t.k === 'num') return D(ZERO, t.v === 0);
      if (t.k === 'id') {
        if (!(t.v in kinds)) { if (unknown.indexOf(t.v) < 0) unknown.push(t.v); return D(ZERO, true); }
        const q = QUANTITY_KINDS[kinds[t.v]];
        return q ? D(q.dim.slice()) : D(ZERO, true);
      }
      if (t.k === '(') { const x = expr(); if (!peek() || peek().k !== ')') fail('a "(" is not closed'); pos++; return x; }
      if (t.k === '|') { abs++; const x = expr(); abs--; if (!peek() || peek().k !== '|') fail('a "|" is not closed'); pos++; return x; }
      if (t.k === 'sum') return factor();
      if (t.k === 'func') {
        const x = factor();
        if (t.v === 'sqrt') return D(x.d.map((e) => e / 2), x.any);
        if (!same(x, D(ZERO))) fail(`${t.v}() needs a dimensionless argument, not ${show(x)}`);
        return D(ZERO);
      }
      if (t.k === 'add' && t.v !== '+') { return primary(); }
      return fail(`unexpected "${t.v || t.k}"`);
    }
    function factor() {
      let x = primary();
      while (peek() && (peek().k === 'pow' || peek().k === 'powsym')) {
        const p = toks[pos++];
        if (p.k === 'pow') x = D(x.d.map((e) => e * p.v), x.any);
        else {
          if (!same(x, D(ZERO))) fail(`a power with a symbolic exponent (^${p.v}) needs a dimensionless base, not ${show(x)}`);
          if (!(p.v in kinds) && unknown.indexOf(p.v) < 0) unknown.push(p.v);
          x = D(ZERO);
        }
      }
      return x;
    }
    const startsFactor = (t) => t && (t.k === 'num' || t.k === 'id' || t.k === '(' || t.k === 'func' || t.k === 'sum' || (t.k === '|' && abs === 0));
    function term() {
      let x = factor();
      for (;;) {
        const t = peek();
        if (t && t.k === 'mul') { pos++; const y = factor(); x = D(x.d.map((e, j) => e + (t.v === '/' ? -y.d[j] : y.d[j])), x.any || y.any); }
        else if (startsFactor(t)) { const y = factor(); x = D(x.d.map((e, j) => e + y.d[j]), x.any || y.any); }
        else return x;
      }
    }
    function expr() {
      let x = term();
      while (peek() && peek().k === 'add') {
        pos++;
        const y = term();
        if (!same(x, y)) fail(`a sum or difference adds ${show(x)} to ${show(y)}`);
        x = x.any ? y : x;
      }
      return x;
    }
    try {
      const sides = [expr()];
      while (peek() && peek().k === 'rel') { pos++; sides.push(expr()); }
      if (pos < toks.length) fail(`unexpected "${toks[pos].v || toks[pos].k}" after the end of an expression`);
      if (sides.length < 2) fail('the statement has no =, ≤, ≥, <, > or ≈');
      for (let j = 1; j < sides.length; j++) if (!same(sides[0], sides[j])) errors.push(`side ${j + 1} has dimension ${show(sides[j])}, but side 1 has ${show(sides[0])}`);
    } catch (e) { errors.push(e.message); }
    return { ok: errors.length === 0 && unknown.length === 0, errors, unknown };
  }

  /**
   * The significant figures of each number typed in a text (content-authoring-standard §F: a number with more than
   * three significant figures in a text field is a lint error, because computed numbers are never typed).
   * Thousands separators are allowed (1,000,000 has one significant figure).
   */
  function longNumbers(text) {
    const found = [];
    const re = /(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?/g;
    let m;
    while ((m = re.exec(String(text))) !== null) {
      const intPart = m[1].replace(/,/g, ''), frac = m[2] ? m[2].slice(1) : '';
      let sig;
      if (frac) sig = (intPart + frac).replace(/^0+/, '').length;
      else sig = intPart.replace(/^0+/, '').replace(/0+$/, '').length;
      if (sig > 3) found.push(m[0]);
    }
    return found;
  }

  /* ---------------------------------------------------------------------
   * The registry
   * --------------------------------------------------------------------- */
  function createRegistry() {
    const KINDS = ['domain', 'unit', 'concept', 'misconception', 'experiment', 'item', 'term', 'equation', 'symbol'];
    const store = {}; // kind -> Map(id -> record), in registration order
    const owner = {}; // kind -> Map(id -> pack file)
    KINDS.forEach((k) => { store[k] = new Map(); owner[k] = new Map(); });
    const packs = [];
    const legacyPacks = [];
    // Reserved concept ids (maintainer decision, milestone 2.6; architecture §4.2 "Reserved concept ids"): ids fixed
    // before their concept record exists, for the legacy tags only. id -> { id, firstTaughtIn, status, note }.
    const reserved = new Map();
    const registerErrors = [];
    let sealed = false, sealReport = null, cache = null;

    const err = (list, code, where, field, id, message) => list.push({ code, where, field: field || null, id: id === undefined ? null : id, message: `${where}: ${message}` });

    /* ---- registration ---- */
    function register(pack) {
      if (sealed) throw new Error('TrussCurriculum.register: the registry is sealed; content files must load before script.js seals it.');
      cache = null;
      const errors = [];
      if (!isObj(pack)) {
        err(errors, 'pack-invalid', 'content pack', null, null, 'register() was given something that is not a content pack object.');
        registerErrors.push(...errors);
        return { accepted: false, errors: errors.slice() };
      }
      const d = pack.domain;
      const file = isObj(d) && isStr(d.file) ? d.file : '(unknown file)';
      const where = `pack ${file}`;
      if (!isObj(d) || DOMAIN_IDS.indexOf(d.id) < 0) {
        err(errors, 'pack-domain', where, 'domain', isObj(d) ? d.id : null, `domain must be a domain record whose id is one of ${DOMAIN_IDS.join(', ')}.`);
        registerErrors.push(...errors);
        return { accepted: false, errors: errors.slice() };
      }
      if (store.domain.has(d.id)) {
        err(errors, 'duplicate-id', where, 'domain.id', d.id, `domain ${d.id} is already registered by ${owner.domain.get(d.id)}; exactly one pack per domain, so this pack is ignored.`);
        registerErrors.push(...errors);
        return { accepted: false, errors: errors.slice() };
      }
      packs.push(pack);
      store.domain.set(d.id, d);
      owner.domain.set(d.id, file);
      const lists = [['concepts', 'concept'], ['misconceptions', 'misconception'], ['units', 'unit'], ['experiments', 'experiment'],
        ['items', 'item'], ['terms', 'term'], ['equations', 'equation'], ['symbols', 'symbol']];
      lists.forEach(([field, kind]) => {
        const arr = pack[field];
        if (!Array.isArray(arr)) { err(errors, 'missing-field', where, field, null, `${field} must be an array (it may be empty).`); return; }
        arr.forEach((rec, i) => {
          if (!isObj(rec) || !isStr(rec.id)) { err(errors, 'missing-field', where, `${field}[${i}].id`, null, `${field}[${i}] has no string id.`); return; }
          if (store[kind].has(rec.id)) {
            err(errors, 'duplicate-id', where, `${field}[${i}].id`, rec.id, `${kind} id ${rec.id} is already registered by ${owner[kind].get(rec.id)}; the first registration wins.`);
            return;
          }
          store[kind].set(rec.id, rec);
          owner[kind].set(rec.id, file);
        });
      });
      Object.keys(pack).forEach((k) => { if (FIELDS.pack.indexOf(k) < 0) registerErrors.push({ warning: true, code: 'unknown-field', where, field: k, id: null, message: `${where}: unknown field "${k}" (ignored).` }); });
      registerErrors.push(...errors);
      return { accepted: true, errors: errors.slice() };
    }

    /**
     * Registers the legacy units L1–L6 (milestone 2.6, SP3), their quiz items (`L<n>.q<k>`) and the reserved concept
     * ids their tags use. Called once by lessons.js at load, before sealing. A legacy unit has no domain, so it is not
     * a content pack; everything else (duplicates recorded, never thrown; validation at seal) is as for register().
     */
    function registerLegacy(pack) {
      if (sealed) throw new Error('TrussCurriculum.registerLegacy: the registry is sealed; lessons.js must load before script.js seals it.');
      cache = null;
      const errors = [];
      const file = isObj(pack) && isStr(pack.file) ? pack.file : '(unknown file)';
      const where = `legacy pack ${file}`;
      if (!isObj(pack)) {
        err(errors, 'pack-invalid', 'legacy pack', null, null, 'registerLegacy() was given something that is not a legacy pack object.');
        registerErrors.push(...errors);
        return { accepted: false, errors: errors.slice() };
      }
      legacyPacks.push(pack);
      [['units', 'unit'], ['items', 'item']].forEach(([field, kind]) => {
        const arr = pack[field];
        if (!Array.isArray(arr)) { err(errors, 'missing-field', where, field, null, `${field} must be an array.`); return; }
        arr.forEach((rec, i) => {
          if (!isObj(rec) || !isStr(rec.id)) { err(errors, 'missing-field', where, `${field}[${i}].id`, null, `${field}[${i}] has no string id.`); return; }
          if (kind === 'unit' && !isObj(rec.legacy)) { err(errors, 'legacy-pack', where, `${field}[${i}].legacy`, rec.id, `unit ${rec.id} has no legacy record; only legacy units are registered here.`); return; }
          if (store[kind].has(rec.id)) { err(errors, 'duplicate-id', where, `${field}[${i}].id`, rec.id, `${kind} id ${rec.id} is already registered by ${owner[kind].get(rec.id)}; the first registration wins.`); return; }
          store[kind].set(rec.id, rec);
          owner[kind].set(rec.id, file);
        });
      });
      asArr(pack.reservedConcepts).forEach((r, i) => {
        if (!isObj(r) || !isStr(r.id)) { err(errors, 'missing-field', where, `reservedConcepts[${i}].id`, null, `reservedConcepts[${i}] has no string id.`); return; }
        if (reserved.has(r.id)) { err(errors, 'duplicate-id', where, `reservedConcepts[${i}].id`, r.id, `reserved concept id ${r.id} is listed twice.`); return; }
        reserved.set(r.id, r);
      });
      if (pack.reservedConcepts !== undefined && !Array.isArray(pack.reservedConcepts)) err(errors, 'invalid-type', where, 'reservedConcepts', null, 'reservedConcepts must be an array.');
      Object.keys(pack).forEach((k) => { if (FIELDS.legacyPack.indexOf(k) < 0) registerErrors.push({ warning: true, code: 'unknown-field', where, field: k, id: null, message: `${where}: unknown field "${k}" (ignored).` }); });
      registerErrors.push(...errors);
      return { accepted: true, errors: errors.slice() };
    }

    /* ---- graph ---- */
    const domainRank = (u) => (u.legacy ? 99 : Math.max(0, DOMAIN_IDS.indexOf(u.domain)));
    const unitKey = (a, b) => (domainRank(a) - domainRank(b)) || ((a.order || 0) - (b.order || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const asArr = (v) => (Array.isArray(v) ? v : []);
    function graph() {
      if (cache) return cache;
      const units = Array.from(store.unit.values()).sort(unitKey);
      const has = (id) => store.unit.has(id);
      const edges = (u, kind) => (kind === 'hard' ? asArr(u.requires) : kind === 'soft' ? asArr(u.recommends) : asArr(u.requires).concat(asArr(u.recommends))).filter(has);
      // Kahn's algorithm over the combined graph; ties broken by domain order, then unit order (deterministic).
      const indeg = new Map(units.map((u) => [u.id, 0]));
      const children = new Map(units.map((u) => [u.id, []]));
      units.forEach((u) => { const ps = Array.from(new Set(edges(u, 'all'))); ps.forEach((p) => { if (p !== u.id) { indeg.set(u.id, indeg.get(u.id) + 1); children.get(p).push(u.id); } }); });
      const ready = units.filter((u) => indeg.get(u.id) === 0);
      const order = [];
      while (ready.length) {
        ready.sort(unitKey);
        const u = ready.shift();
        order.push(u.id);
        children.get(u.id).forEach((c) => { indeg.set(c, indeg.get(c) - 1); if (indeg.get(c) === 0) ready.push(store.unit.get(c)); });
      }
      const inOrder = new Set(order);
      units.forEach((u) => { if (!inOrder.has(u.id)) order.push(u.id); }); // units on a cycle: appended; validate() reports the cycle
      const index = new Map(order.map((id, i) => [id, i]));
      const ancestors = new Map();
      function anc(id, kind, seen) {
        const key = `${kind}:${id}`;
        if (ancestors.has(key)) return ancestors.get(key);
        const u = store.unit.get(id), out = new Set();
        if (!u) return out;
        seen = seen || new Set();
        if (seen.has(id)) return out;
        seen.add(id);
        edges(u, kind).forEach((p) => { if (p !== id) { out.add(p); anc(p, kind, seen).forEach((x) => out.add(x)); } });
        seen.delete(id);
        ancestors.set(key, out);
        return out;
      }
      cache = { units, order, index, edges, anc };
      return cache;
    }
    const byTopo = (ids) => { const g = graph(); return ids.slice().sort((a, b) => g.index.get(a) - g.index.get(b)); };
    function prerequisites(unitId, opts) {
      const kind = (opts && opts.kind) || 'all', transitive = !!(opts && opts.transitive);
      const u = store.unit.get(unitId);
      if (!u || ['hard', 'soft', 'all'].indexOf(kind) < 0) return [];
      const g = graph();
      if (!transitive) return Array.from(new Set(g.edges(u, kind).filter((p) => p !== unitId)));
      return byTopo(Array.from(g.anc(unitId, kind)));
    }
    function dependents(unitId) {
      if (!store.unit.has(unitId)) return [];
      const g = graph();
      return g.order.filter((id) => id !== unitId && g.edges(store.unit.get(id), 'all').indexOf(unitId) >= 0);
    }
    function isBefore(a, b) {
      if (!store.unit.has(a) || !store.unit.has(b)) return false;
      return a === b || graph().anc(b, 'all').has(a);
    }
    const topoOrder = () => graph().order.slice();

    /* ---- visibility (SP8) ---- */
    /** Learners see only ready units and active (not retired) legacy units. Drafts and planned units never. */
    function isLearnerVisible(unit) {
      if (!isObj(unit)) return false;
      if (unit.legacy) return unit.status !== 'retired';
      return unit.status === 'ready';
    }
    function units(filter) {
      const f = filter || {};
      let list = graph().units.slice();
      if (f.domain) list = list.filter((u) => u.domain === f.domain);
      if (f.tier) list = list.filter((u) => u.tier === f.tier);
      if (f.status) list = list.filter((u) => u.status === f.status);
      if (Array.isArray(f.statuses)) list = list.filter((u) => f.statuses.indexOf(u.status) >= 0);
      if (f.learnerVisible === true) list = list.filter(isLearnerVisible); // applied last: no other filter can widen it
      return list;
    }
    /**
     * The first unit, in critical-path order, whose status is in `statuses` (default ['ready']), that is not complete
     * and whose hard prerequisites all satisfy isComplete. Critical-path order (blueprint §5.2, §10.6): MVP units
     * first, then Core, Adv and Enr, each tier in topological order.
     */
    function recommendNext(isComplete, opts) {
      const statuses = (opts && Array.isArray(opts.statuses)) ? opts.statuses : ['ready'];
      const done = typeof isComplete === 'function' ? isComplete : () => false;
      const g = graph();
      const tierRank = (id) => { const u = store.unit.get(id), t = TIERS.indexOf(u.tier); return u.legacy ? -1 : (t < 0 ? TIERS.length : t); };
      const path = g.order.slice().sort((a, b) => (tierRank(a) - tierRank(b)) || (g.index.get(a) - g.index.get(b)));
      for (const id of path) {
        const u = store.unit.get(id);
        if (statuses.indexOf(u.status) < 0 || done(id)) continue;
        if (asArr(u.requires).every((p) => done(p))) return id;
      }
      return null;
    }
    function resolve(id, seen) {
      const u = store.unit.get(id);
      if (u && u.status === 'retired' && Array.isArray(u.supersededBy) && u.supersededBy.length) {
        seen = seen || new Set([id]);
        const out = [];
        u.supersededBy.forEach((s) => { if (!seen.has(s)) { seen.add(s); resolve(s, seen).forEach((x) => { if (out.indexOf(x) < 0) out.push(x); }); } });
        return out;
      }
      return KINDS.some((k) => store[k].has(id)) ? [id] : [];
    }

    /* ---- validation ---- */
    function validate(options) {
      const ctx = options && options.ctx;
      const errors = [], warnings = [];
      registerErrors.forEach((e) => (e.warning ? warnings : errors).push(e));
      const E = (code, where, field, id, message) => err(errors, code, where, field, id, message);
      const W = (code, where, field, id, message) => err(warnings, code, where, field, id, message);
      const unit = (id) => store.unit.get(id), concept = (id) => store.concept.get(id), item = (id) => store.item.get(id);
      const term = (id) => store.term.get(id), equation = (id) => store.equation.get(id), experiment = (id) => store.experiment.get(id);
      const mis = (id) => store.misconception.get(id);
      const unknownFields = (rec, kind, where) => Object.keys(rec).forEach((k) => { if (FIELDS[kind].indexOf(k) < 0) W('unknown-field', where, k, rec.id, `unknown field "${k}" (ignored; check its spelling).`); });
      const g = graph();

      // Domains: all eight present, records complete and consistent with the fixed set.
      DOMAIN_IDS.forEach((d, i) => {
        const rec = store.domain.get(d);
        if (!rec) { E('domain-missing', `domain ${d}`, null, d, `no content pack registered: ${DOMAIN_FILES[d]} did not load or did not register. Units that depend on it are unavailable.`); return; }
        const where = `domain ${d}`;
        if (rec.order !== i + 1) E('invalid-value', where, 'order', d, `order must be ${i + 1} (blueprint §4.1), not ${JSON.stringify(rec.order)}.`);
        if (!isStr(rec.title)) E('missing-field', where, 'title', d, 'title is required.');
        if (typeof rec.purpose !== 'string') E('missing-field', where, 'purpose', d, 'purpose is required (Text).');
        if (rec.file !== DOMAIN_FILES[d]) E('invalid-value', where, 'file', d, `file must be ${DOMAIN_FILES[d]}, not ${JSON.stringify(rec.file)}.`);
        unknownFields(rec, 'domain', where);
      });

      // Pack membership rules (§4.2, domain content pack).
      packs.forEach((p) => {
        const d = p.domain.id, where = `pack ${p.domain.file}`;
        const own = new Set(asArr(p.units).map((u) => u && u.id));
        asArr(p.units).forEach((u) => { if (isObj(u) && !u.legacy && u.domain !== d) E('pack-membership', where, 'units', u.id, `unit ${u.id} has domain ${JSON.stringify(u.domain)} but is registered by the ${d} pack.`); });
        asArr(p.concepts).forEach((c) => { if (isObj(c) && !own.has(c.introducedIn)) E('pack-membership', where, 'concepts', c.id, `concept ${c.id} is introduced in ${c.introducedIn}, which is not a unit of this pack.`); });
        asArr(p.terms).forEach((t) => { if (isObj(t) && !own.has(t.introducedIn)) E('pack-membership', where, 'terms', t.id, `term ${t.id} is introduced in ${t.introducedIn}, which is not a unit of this pack.`); });
        asArr(p.equations).forEach((q) => { if (isObj(q) && !own.has(q.introducedIn)) E('pack-membership', where, 'equations', q.id, `equation card ${q.id} is introduced in ${q.introducedIn}, which is not a unit of this pack.`); });
        asArr(p.experiments).forEach((x) => { if (isObj(x) && String(x.id).charAt(0) !== d) E('pack-membership', where, 'experiments', x.id, `experiment ${x.id} does not start with the domain id ${d}.`); });
        asArr(p.items).forEach((it) => { if (isObj(it) && !own.has(unitOfItem(it.id))) E('pack-membership', where, 'items', it.id, `item ${it.id} does not start with the id of a unit of this pack.`); });
        // Content functions receive everything through ctx and never reference globals (§3.4).
        (function scan(v, path, seen) {
          if (isFn(v)) { const m = FORBIDDEN_GLOBALS.exec(String(v).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')); if (m) E('global-in-content', where, path, null, `the function at ${path} references the global ${m[1]}; content functions must use ctx (architecture §3.4).`); return; }
          if (!v || typeof v !== 'object' || seen.has(v)) return;
          seen.add(v);
          Object.keys(v).forEach((k) => scan(v[k], `${path}.${k}`, seen));
        })(p, 'pack', new Set());
      });

      // Text checks shared by every record: markup resolves, no premature term, no HTML, no long typed numbers.
      function text(value, where, field, atUnits, opts) {
        if (typeof value !== 'string') return;
        if (/<\/?[a-zA-Z!][^>]*>/.test(value)) E('html-in-text', where, field, null, 'content text contains HTML; use [[term]] markup and _ subscripts only.');
        const long = longNumbers(value);
        if (long.length && !(opts && opts.allowNumbers)) E('typed-number', where, field, long[0], `the number ${long[0]} has more than three significant figures; computed numbers are never typed into text (content-authoring-standard §F).`);
        const r = termRefs(value);
        r.malformed.forEach((m) => E('markup-malformed', where, field, m, `malformed glossary markup ${m}; use [[term-id]] or [[term-id|text]].`));
        r.refs.forEach((id) => {
          const t = term(id);
          if (!t) { E('unknown-term', where, field, id, `[[${id}]] names no registered glossary term.`); return; }
          if (opts && opts.self === id) E('term-self-link', where, field, id, `a term's text must not link to the term itself ([[${id}]]).`);
          (atUnits || []).forEach((uid) => {
            if (!unit(uid) || !unit(t.introducedIn)) return;
            if (!isBefore(t.introducedIn, uid)) E('premature-term', where, field, id, `[[${id}]] is introduced in ${t.introducedIn}, which is not ${uid} or one of its prerequisites (hard or soft); a unit may only link terms already introduced.`);
          });
        });
        return r.refs;
      }
      const texts = (arr, where, field, atUnits, opts) => asArr(arr).forEach((s, i) => text(s, where, `${field}[${i}]`, atUnits, opts));
      const requireText = (rec, field, where, atUnits) => { if (!isStr(rec[field])) E('missing-field', where, field, rec.id, `${field} is required (Text).`); else text(rec[field], where, field, atUnits); };
      const requireTextArray = (rec, field, where, atUnits, nonEmpty) => {
        if (!Array.isArray(rec[field]) || !rec[field].every((s) => typeof s === 'string') || (nonEmpty && rec[field].length === 0)) E('missing-field', where, field, rec.id, `${field} must be an array of Text${nonEmpty ? ' with at least one entry' : ''}.`);
        else texts(rec[field], where, field, atUnits);
      };
      function sources(list, where) {
        if (list === undefined) return;
        if (!Array.isArray(list)) { E('invalid-type', where, 'sources', null, 'sources must be an array of Source records.'); return; }
        list.forEach((s, i) => {
          const f = `sources[${i}]`;
          if (!isObj(s)) { E('invalid-type', where, f, null, 'a source must be an object.'); return; }
          ['citation', 'date', 'claim'].forEach((k) => { if (!isStr(s[k])) E('missing-field', where, `${f}.${k}`, null, `${k} is required.`); });
          if (SOURCE_KINDS.indexOf(s.kind) < 0) E('invalid-value', where, `${f}.kind`, s.kind, `kind must be one of ${SOURCE_KINDS.join(', ')}.`);
        });
      }
      const quantity = (q, where, field) => {
        if (!isObj(q) || !isStr(q.sym) || !isStr(q.name) || typeof q.value !== 'number' || !isFinite(q.value) || !isStr(q.kind)) {
          E('invalid-quantity', where, field, null, `${field} must be a Quantity { sym, name, value (finite, SI), kind }; got ${safeJson(q)}.`); return false;
        }
        if (!isKind(q.kind)) { E('unknown-kind', where, `${field}.kind`, q.kind, `kind ${q.kind} is not a QUANTITY_KINDS key (§6.6).`); return false; }
        return true;
      };

      /* Units */
      const teacher = new Map(); // concept -> [unit ids that teach it]
      g.units.forEach((u) => {
        asArr(u.teaches).concat(isObj(u.extension) ? asArr(u.extension.teaches) : []).forEach((c) => {
          if (u.legacy) return;
          if (!teacher.has(c)) teacher.set(c, []);
          teacher.get(c).push(u.id);
        });
      });
      /** The highest objective level of concept c in the unit's base part, or in its extension part when `extension` is true. */
      const objectiveLevel = (u, c, extension) => asArr(u.objectives).filter((o) => isObj(o) && asArr(o.concepts).indexOf(c) >= 0 && (o.part === 'extension') === !!extension).reduce((m, o) => Math.max(m, isInt(o.level) ? o.level : 0), 0);

      /*
       * Legacy units L1–L6 (milestone 2.6; architecture §4.2, §9.7). They point at the lessons in TrussLessons.LESSONS
       * and teach nothing, so the curriculum-unit rules (sections, objectives, review dates, check size, taught
       * concepts) do not apply; these do. Concept references of a legacy unit (covers, itemTags, its items' concepts)
       * may name a reserved concept id whose record does not exist yet: a warning while the unit is active, an error
       * once it is retired (the retirement gate). Any other unresolved concept id is an error, as everywhere.
       */
      const legacyConceptRef = (c, u, where, field) => {
        if (!isStr(c)) { E('invalid-type', where, field, null, 'a concept reference is a concept id.'); return; }
        if (concept(c)) return;
        const r = reserved.get(c);
        if (!r) { E('unknown-ref', where, field, c, `unknown concept ${c}: it is neither registered nor a reserved concept id.`); return; }
        if (u && u.status === 'retired') E('legacy-retire-unresolved', where, field, c, `retired legacy unit ${u.id} references concept ${c}, which has no concept record yet (reserved for ${r.firstTaughtIn}); a legacy unit retires only when every concept it references is registered and taught by its designated unit.`);
        else W('legacy-concept-pending', where, field, c, `reserved concept ${c} is pending: not yet taught (its record is added by the content batch of ${r.firstTaughtIn}).`);
      };
      const ALIAS = /^(quiz:[a-z0-9-]+:\d+|predict:[a-z0-9-]+|challenge:[a-z0-9-]+)$/;
      const aliasOwner = new Map(), lessonOwner = new Map();
      g.units.filter((u) => u.legacy).forEach((u) => {
        const where = `legacy unit ${u.id}`, L = u.legacy;
        unknownFields(u, 'unit', where);
        if (!RE.legacyUnit.test(u.id)) E('invalid-id', where, 'id', u.id, 'a legacy unit id is L + number (§4.1).');
        if (!isStr(u.title)) E('missing-field', where, 'title', u.id, 'title is required.');
        if (!isInt(u.order) || u.order < 1) E('invalid-type', where, 'order', u.order, 'order must be a positive integer.');
        if (u.status !== 'ready' && u.status !== 'retired') E('invalid-value', where, 'status', u.status, "a legacy unit is 'ready' (active) or 'retired'.");
        if (!Array.isArray(u.teaches) || u.teaches.length) E('invalid-value', where, 'teaches', u.id, 'a legacy unit teaches no concepts: teaches is [] (its legacy.covers lists them).');
        ['requires', 'recommends'].forEach((f) => {
          if (!Array.isArray(u[f])) E('missing-field', where, f, u.id, `${f} must be an array (it may be empty).`);
          asArr(u[f]).forEach((p) => { if (!unit(p)) E('unknown-ref', where, f, p, `${f} names unknown unit ${p}.`); });
        });
        if (u.status === 'retired' && !(isStrArray(u.supersededBy) && u.supersededBy.length)) E('missing-field', where, 'supersededBy', u.id, 'a retired unit names the units that replace it in supersededBy.');
        asArr(u.supersededBy).forEach((s) => { if (!unit(s)) E('unknown-ref', where, 'supersededBy', s, `supersededBy names unknown unit ${s}.`); });
        Object.keys(L).forEach((k) => { if (FIELDS.legacy.indexOf(k) < 0) W('unknown-field', where, `legacy.${k}`, u.id, `unknown field "${k}" (ignored; check its spelling).`); });
        if (!isStr(L.lessonId)) E('missing-field', where, 'legacy.lessonId', u.id, 'legacy.lessonId names the lesson in TrussLessons.LESSONS.');
        else if (lessonOwner.has(L.lessonId)) E('duplicate-ref', where, 'legacy.lessonId', L.lessonId, `lesson ${L.lessonId} is already the lesson of ${lessonOwner.get(L.lessonId)}.`);
        else lessonOwner.set(L.lessonId, u.id);
        if (!(isStrArray(L.covers) && L.covers.length)) E('missing-field', where, 'legacy.covers', u.id, 'legacy.covers lists the concepts of the lesson (at least one).');
        asArr(L.covers).forEach((c) => legacyConceptRef(c, u, where, 'legacy.covers'));
        if (!(isStrArray(L.coversWith) && L.coversWith.length)) E('missing-field', where, 'legacy.coversWith', u.id, 'legacy.coversWith names the curriculum units that replace the lesson.');
        asArr(L.coversWith).forEach((x) => {
          const cu = unit(x);
          if (!cu || cu.legacy) E('unknown-ref', where, 'legacy.coversWith', x, `coversWith names ${x}, which is not a registered curriculum unit.`);
          else if (u.status === 'retired' && cu.status !== 'ready') E('legacy-retire-unresolved', where, 'legacy.coversWith', x, `legacy unit ${u.id} is retired, but ${x} is ${cu.status}; it retires only when every coversWith unit is ready.`);
        });
        if (!isStrArray(L.aliases)) E('missing-field', where, 'legacy.aliases', u.id, 'legacy.aliases lists the v1 exercise and challenge ids the lesson owns.');
        asArr(L.aliases).forEach((a, j) => {
          if (!ALIAS.test(a)) E('invalid-id', where, `legacy.aliases[${j}]`, a, 'an alias is quiz:<lesson>:<k>, predict:<example> or challenge:<id>.');
          if (aliasOwner.has(a)) E('duplicate-ref', where, `legacy.aliases[${j}]`, a, `alias ${a} is already owned by ${aliasOwner.get(a)}.`);
          else aliasOwner.set(a, u.id);
          if (!isObj(L.itemTags) || !isStrArray(L.itemTags[a]) || !L.itemTags[a].length) E('legacy-untagged', where, `legacy.itemTags`, a, `alias ${a} has no concept tags: every legacy quiz item, prediction and challenge is tagged with the concepts it tests.`);
        });
        if (!isObj(L.itemTags)) E('missing-field', where, 'legacy.itemTags', u.id, 'legacy.itemTags maps each alias to the concepts it tests.');
        else Object.keys(L.itemTags).forEach((a) => {
          if (asArr(L.aliases).indexOf(a) < 0) E('unknown-ref', where, 'legacy.itemTags', a, `itemTags names ${a}, which is not one of the unit's aliases.`);
          const tags = asArr(L.itemTags[a]);
          if (new Set(tags).size !== tags.length) E('duplicate-ref', where, `legacy.itemTags.${a}`, a, 'a concept is tagged twice.');
          tags.forEach((c) => legacyConceptRef(c, u, where, `legacy.itemTags.${a}`));
        });
        if (u.check !== undefined) {
          const ids = isObj(u.check) ? u.check.items : null;
          if (!(isStrArray(ids) && ids.length >= 1 && ids.length <= 6)) E('check-size', where, 'check.items', u.id, 'a legacy check lists 1–6 of its quiz items.');
          else {
            if (new Set(ids).size !== ids.length) E('duplicate-ref', where, 'check.items', u.id, 'the check lists an item twice.');
            ids.forEach((id) => { if (!item(id) || unitOfItem(id) !== u.id) E('check-item-unit', where, 'check.items', id, `the check names ${id}, which is not a registered item of ${u.id}.`); });
          }
        }
      });

      g.units.forEach((u) => {
        if (u.legacy) return; // validated above
        const where = `unit ${u.id}`, at = [u.id];
        const active = u.status === 'draft' || u.status === 'ready';
        unknownFields(u, 'unit', where);
        if (!(u.legacy ? RE.legacyUnit : RE.unit).test(u.id)) E('invalid-id', where, 'id', u.id, `unit id ${u.id} does not follow the format of §4.1 (domain letter + number).`);
        if (!u.legacy) {
          if (DOMAIN_IDS.indexOf(u.domain) < 0) E('unknown-domain', where, 'domain', u.domain, `domain ${JSON.stringify(u.domain)} is not one of ${DOMAIN_IDS.join(', ')}.`);
          else if (u.id.charAt(0) !== u.domain) E('invalid-value', where, 'domain', u.domain, `domain must equal the first letter of the id (${u.id.charAt(0)}).`);
        }
        if (!isInt(u.order) || u.order < 1) E('invalid-type', where, 'order', u.order, 'order must be a positive integer.');
        if (!isStr(u.title)) E('missing-field', where, 'title', u.id, 'title is required.');
        if (TIERS.indexOf(u.tier) < 0) E('invalid-value', where, 'tier', u.tier, `tier must be one of ${TIERS.join(', ')}.`);
        if (!ARCHETYPES.some((a) => a.id === u.archetype)) E('invalid-value', where, 'archetype', u.archetype, 'archetype (exactly one primary archetype) must be one of T1 … T8.');
        if (u.secondaryArchetypes !== undefined) {
          if (!isStrArray(u.secondaryArchetypes)) E('invalid-type', where, 'secondaryArchetypes', u.id, 'secondaryArchetypes is an optional array of archetype ids.');
          else u.secondaryArchetypes.forEach((a, j) => {
            if (!ARCHETYPES.some((x) => x.id === a)) E('invalid-value', where, `secondaryArchetypes[${j}]`, a, 'a secondary archetype must be one of T1 … T8.');
            else if (a === u.archetype || u.secondaryArchetypes.indexOf(a) !== j) E('duplicate-ref', where, `secondaryArchetypes[${j}]`, a, `secondary archetype ${a} repeats the primary archetype or another secondary one.`);
          });
        }
        if (STATUSES.indexOf(u.status) < 0) E('invalid-value', where, 'status', u.status, `status must be one of ${STATUSES.join(', ')}.`);
        if (u.status === 'retired' && !(isStrArray(u.supersededBy) && u.supersededBy.length)) E('missing-field', where, 'supersededBy', u.id, 'a retired unit names the units that replace it in supersededBy.');
        asArr(u.supersededBy).forEach((s) => { if (!unit(s)) E('unknown-ref', where, 'supersededBy', s, `supersededBy names unknown unit ${s}.`); });
        // Prerequisites: present, resolving, never the unit itself; ready units need ready (or legacy-covered) hard prerequisites.
        ['requires', 'recommends'].forEach((f) => {
          if (!Array.isArray(u[f])) { E('missing-field', where, f, u.id, `${f} must be an array of unit ids (it may be empty).`); return; }
          const seen = new Set();
          u[f].forEach((p) => {
            if (p === u.id) E('self-prerequisite', where, f, p, `${u.id} lists itself in ${f}.`);
            else if (!unit(p)) E('unknown-ref', where, f, p, `${f} names unknown unit ${p}.`);
            if (seen.has(p)) E('duplicate-ref', where, f, p, `${p} is listed twice in ${f}.`);
            seen.add(p);
          });
        });
        asArr(u.requires).forEach((p) => { if (asArr(u.recommends).indexOf(p) >= 0) E('duplicate-ref', where, 'recommends', p, `${p} is both a hard and a soft prerequisite.`); });
        if (u.tier === 'MVP') asArr(u.requires).forEach((p) => { const pu = unit(p); if (pu && !pu.legacy && pu.tier !== 'MVP') E('mvp-closure', where, 'requires', p, `an MVP unit's hard prerequisite must be MVP; ${p} is ${pu.tier}.`); });
        if (u.status === 'ready') asArr(u.requires).forEach((p) => {
          const pu = unit(p);
          const covered = g.units.some((l) => l.legacy && l.status !== 'retired' && isObj(l.legacy) && asArr(l.legacy.coversWith).indexOf(p) >= 0);
          if (pu && pu.status !== 'ready' && !covered) E('prerequisite-not-ready', where, 'requires', p, `a ready unit's hard prerequisite must be ready or covered by an active legacy unit (roadmap gate 4); ${p} is ${pu.status}.`);
        });
        asArr(u.requires).concat(asArr(u.recommends)).forEach((p) => {
          const pu = unit(p);
          if (pu && !u.legacy && !pu.legacy && pu.domain === u.domain && pu.order >= u.order) E('order-inconsistent', where, 'order', p, `prerequisite ${p} (order ${pu.order}) must come before ${u.id} (order ${u.order}) within domain ${u.domain}.`);
        });
        // Concepts.
        if (!Array.isArray(u.teaches)) E('missing-field', where, 'teaches', u.id, 'teaches must be an array of concept ids.');
        else {
          if (u.legacy && u.teaches.length) E('invalid-value', where, 'teaches', u.id, 'a legacy unit teaches no concepts (its legacy.covers lists them).');
          if (u.status === 'ready' && !u.legacy && u.teaches.length === 0) E('missing-field', where, 'teaches', u.id, 'a ready unit teaches at least one concept.');
          u.teaches.forEach((c) => { if (!concept(c)) E('unknown-ref', where, 'teaches', c, `teaches names unknown concept ${c}.`); });
        }
        if (active && !Array.isArray(u.uses)) E('missing-field', where, 'uses', u.id, 'uses must be an array of concept ids (it may be empty).');
        asArr(u.uses).forEach((c) => {
          if (!concept(c)) { E('unknown-ref', where, 'uses', c, `uses names unknown concept ${c}.`); return; }
          const by = teacher.get(c) || [];
          if (!by.some((t) => t !== u.id && isBefore(t, u.id))) E('uses-not-ancestor', where, 'uses', c, `concept ${c} is taught by ${by.join(', ') || 'no unit'}, which is not a prerequisite (hard or soft, transitively) of ${u.id}.`);
        });
        // Objectives.
        if (active && !(Array.isArray(u.objectives) && u.objectives.length)) E('missing-field', where, 'objectives', u.id, 'a draft or ready unit has at least one objective.');
        const objIds = new Set();
        asArr(u.objectives).forEach((o, i) => {
          const f = `objectives[${i}]`;
          if (!isObj(o)) { E('invalid-type', where, f, null, 'an objective is an object.'); return; }
          Object.keys(o).forEach((k) => { if (FIELDS.objective.indexOf(k) < 0) W('unknown-field', where, `${f}.${k}`, o.id, `unknown field "${k}".`); });
          if (!RE.objective.test(o.id) || unitOfItem(o.id) !== u.id) E('invalid-id', where, `${f}.id`, o.id, `objective id must be ${u.id}.o<n>.`);
          if (objIds.has(o.id)) E('duplicate-id', where, `${f}.id`, o.id, `objective id ${o.id} is used twice.`);
          objIds.add(o.id);
          if (!isStr(o.text)) E('missing-field', where, `${f}.text`, o.id, 'text is required.'); else text(o.text, where, `${f}.text`, at);
          if (!isInt(o.level) || o.level < 1 || o.level > 4) E('invalid-value', where, `${f}.level`, o.level, 'level must be an integer 1–4.');
          if (!(isStrArray(o.concepts) && o.concepts.length)) E('missing-field', where, `${f}.concepts`, o.id, 'concepts must list at least one concept.');
          const allowed = asArr(u.teaches).concat(isObj(u.extension) ? asArr(u.extension.teaches) : [], asArr(u.uses));
          asArr(o.concepts).forEach((c) => { if (allowed.indexOf(c) < 0) E('objective-concept', where, `${f}.concepts`, c, `objective concept ${c} is not in the unit's teaches, extension.teaches or uses.`); });
        });
        if (active) asArr(u.teaches).forEach((c) => { if (!asArr(u.objectives).some((o) => isObj(o) && asArr(o.concepts).indexOf(c) >= 0)) E('concept-without-objective', where, 'objectives', c, `taught concept ${c} appears in no objective.`); });
        // Misconceptions, experiments, revisits.
        if (active && !Array.isArray(u.misconceptions)) E('missing-field', where, 'misconceptions', u.id, 'misconceptions must be an array (it may be empty).');
        asArr(u.misconceptions).forEach((m) => {
          const r = mis(m);
          if (!r) E('unknown-ref', where, 'misconceptions', m, `misconceptions names unknown misconception ${m}.`);
          else if (r.refutedIn !== u.id) E('misconception-unit', where, 'misconceptions', m, `misconception ${m} is refuted in ${r.refutedIn}, not ${u.id}.`);
        });
        asArr(u.experiments).forEach((x) => {
          const r = experiment(x);
          if (!r) E('unknown-ref', where, 'experiments', x, `experiments names unknown experiment ${x}.`);
          else if (asArr(r.units).indexOf(u.id) < 0) E('experiment-unit', where, 'experiments', x, `experiment ${x} does not list ${u.id} in its units.`);
        });
        asArr(u.revisitedIn).forEach((x) => { if (!unit(x)) E('unknown-ref', where, 'revisitedIn', x, `revisitedIn names unknown unit ${x}.`); });
        sources(u.sources, where);
        if (u.phone !== undefined && ['full', 'partial'].indexOf(u.phone) < 0) E('invalid-value', where, 'phone', u.phone, "phone must be 'full' or 'partial'.");
        if (u.phone === 'partial' && !isStr(u.phoneNote)) E('missing-field', where, 'phoneNote', u.id, "phoneNote is required when phone is 'partial'.");
        if (u.status === 'ready') {
          if (!isObj(u.review) || !RE.date.test(u.review.engineering) || !RE.date.test(u.review.maintainer)) E('missing-field', where, 'review', u.id, 'a ready unit records review.engineering and review.maintainer dates (YYYY-MM-DD).');
          if (!isObj(u.check)) E('missing-field', where, 'check', u.id, 'a ready unit has a unit check.');
        }
        // Split-tier extension.
        if (u.extension !== undefined) {
          const x = u.extension, f = 'extension';
          if (!isStr(u.tierNote)) E('missing-field', where, 'tierNote', u.id, 'tierNote is required when extension is present.');
          if (!isObj(x)) E('invalid-type', where, f, null, 'extension must be { tier, teaches, status, check }.');
          else {
            if (TIERS.indexOf(x.tier) <= TIERS.indexOf(u.tier)) E('invalid-value', where, `${f}.tier`, x.tier, `the extension tier must be later than the unit's tier ${u.tier}.`);
            if (STATUSES.indexOf(x.status) < 0) E('invalid-value', where, `${f}.status`, x.status, `status must be one of ${STATUSES.join(', ')}.`);
            asArr(x.teaches).forEach((c) => { if (!concept(c)) E('unknown-ref', where, `${f}.teaches`, c, `unknown concept ${c}.`); });
            if (x.status === 'ready' && !isObj(x.check)) E('missing-field', where, `${f}.check`, u.id, 'a ready extension has its own check.');
            if (isObj(x.check)) checkSet(u, x.check, where, `${f}.check`, true);
          }
        }
        if (isObj(u.check)) checkSet(u, u.check, where, 'check', false);
        else if (u.check !== undefined) E('invalid-type', where, 'check', null, 'check must be { items: [...] }.');
        if (isObj(u.testOut)) checkSet(u, u.testOut, where, 'testOut', false);
        else if (u.testOut !== undefined) E('invalid-type', where, 'testOut', null, 'testOut must be { items: [...] }.');
        // Sections.
        if (active && !Array.isArray(u.sections)) E('missing-field', where, 'sections', u.id, 'a draft or ready unit has sections.');
        if (Array.isArray(u.sections)) sectionsOf(u, where);
      });

      /** A unit check, test-out set or extension check (§4.2, §9.5; content-authoring-standard §G). */
      function checkSet(u, set, where, field, extension) {
        const ids = set.items;
        if (!(isStrArray(ids))) { E('missing-field', where, `${field}.items`, u.id, `${field}.items must be an array of item ids.`); return; }
        const min = extension ? 2 : 4;
        if (ids.length < min || ids.length > 6) E('check-size', where, `${field}.items`, u.id, `${field} has ${ids.length} slots; it needs ${min}–6.`);
        if (new Set(ids).size !== ids.length) E('duplicate-ref', where, `${field}.items`, u.id, `${field} lists an item twice.`);
        const taught = extension ? asArr(u.extension && u.extension.teaches) : asArr(u.teaches);
        ids.forEach((id) => {
          const it = item(id);
          if (!it) { E('unknown-ref', where, `${field}.items`, id, `${field} names unknown item ${id}.`); return; }
          if (unitOfItem(id) !== u.id) E('check-item-unit', where, `${field}.items`, id, `item ${id} belongs to another unit.`);
          if (it.type === 'prediction' || it.type === 'explain') E('check-item-type', where, `${field}.items`, id, `a ${it.type} item never appears in a check (it is not scored towards demonstration).`);
          if (extension ? it.part !== 'extension' : it.part === 'extension') E('check-item-part', where, `${field}.items`, id, extension ? 'extension check items carry part: \'extension\'.' : 'extension items never appear in the base check or test-out.');
          asArr(it.concepts).forEach((c) => { if (taught.indexOf(c) < 0) E('check-item-concept', where, `${field}.items`, id, `item ${id} tests concept ${c}, which ${u.id} does not teach${extension ? ' in its extension' : ''}.`); });
          if (it.type === 'model-task') {
            const alt = item(it.phoneAlternative);
            if (!alt) E('phone-route', where, `${field}.items`, id, `model task ${id} in a check needs a phoneAlternative (SP7).`);
          }
        });
        // Every taught concept has an item at its required level: 3, or the concept's highest objective level if lower (§9.5).
        taught.forEach((c) => {
          const lvl = Math.min(3, objectiveLevel(u, c, extension) || 3);
          if (!ids.some((id) => { const it = item(id); return it && asArr(it.concepts).indexOf(c) >= 0 && isInt(it.level) && it.level >= lvl && it.type !== 'model-task'; })) {
            E('check-coverage', where, `${field}.items`, c, `${field} has no phone-completable item on concept ${c} at its required level ${lvl}.`);
          }
        });
      }

      function sectionsOf(u, where) {
        const at = [u.id];
        const kinds = u.sections.map((s) => (isObj(s) ? s.kind : null));
        const arch = ARCHETYPES.find((a) => a.id === u.archetype);
        if (arch) arch.requiredSections.forEach((k) => { if (kinds.indexOf(k) < 0) E('missing-section', where, 'sections', k, `archetype ${arch.id} (${arch.name}) requires a '${k}' section.`); });
        if (arch && MATH_STAGE.indexOf(arch.id) >= 0 && kinds.indexOf('formalise') < 0 && kinds.indexOf('explain') < 0) E('missing-section', where, 'sections', 'formalise|explain', `archetype ${arch.id} (${arch.name}) develops mathematics (stage 5): it needs a 'formalise' section or an 'explain' section.`);
        const marked = new Set();
        u.sections.forEach((s, i) => {
          const f = `sections[${i}]`;
          if (!isObj(s) || SECTION_KINDS.indexOf(s.kind) < 0) { E('invalid-value', where, `${f}.kind`, isObj(s) ? s.kind : null, `section kind must be one of ${SECTION_KINDS.join(', ')}.`); return; }
          Object.keys(s).forEach((k) => { if (['kind', 'part', 'figure'].concat(FIELDS.section[s.kind]).indexOf(k) < 0) W('unknown-field', where, `${f}.${k}`, null, `unknown field "${k}" in a ${s.kind} section.`); });
          const mark = (refs) => asArr(refs).forEach((r) => marked.add(r));
          const T = (field) => { if (!isStr(s[field])) E('missing-field', where, `${f}.${field}`, null, `a ${s.kind} section needs ${field} (Text).`); else mark(text(s[field], where, `${f}.${field}`, at)); };
          if (s.figure !== undefined) {
            if (!isObj(s.figure) || !isStr(s.figure.alt)) E('missing-field', where, `${f}.figure.alt`, null, 'every figure has an alt text (content-authoring-standard §I).');
            else mark(text(s.figure.alt, where, `${f}.figure.alt`, at));
            if (isObj(s.figure) && s.figure.experiment !== undefined && !experiment(s.figure.experiment)) E('unknown-ref', where, `${f}.figure.experiment`, s.figure.experiment, `unknown experiment ${s.figure.experiment}.`);
          }
          switch (s.kind) {
            case 'situation': case 'connect': T('text'); break;
            case 'predict': {
              T('prompt');
              const it = item(s.item);
              if (!it) E('unknown-ref', where, `${f}.item`, s.item, `predict section names unknown item ${s.item}.`);
              else if (it.type !== 'prediction') E('predict-item-type', where, `${f}.item`, s.item, `predict section item ${s.item} must have type 'prediction', not '${it.type}'.`);
              if (!isInt(s.revealAfter) || s.revealAfter <= i || s.revealAfter >= u.sections.length) E('invalid-value', where, `${f}.revealAfter`, s.revealAfter, `revealAfter must be the index of a later section (${i + 1}–${u.sections.length - 1}).`);
              break;
            }
            case 'explore':
              if (!experiment(s.experiment)) E('unknown-ref', where, `${f}.experiment`, s.experiment, `explore section names unknown experiment ${s.experiment}.`);
              T('task');
              break;
            case 'explain':
              ['plain', 'formal'].forEach((k) => {
                if (!(Array.isArray(s[k]) && s[k].length && s[k].every((x) => typeof x === 'string'))) E('missing-field', where, `${f}.${k}`, null, `an explain section has both plain and formal text (DEC-14); ${k} is missing or empty.`);
                else s[k].forEach((x, j) => mark(text(x, where, `${f}.${k}[${j}]`, at)));
              });
              break;
            case 'name':
              if (!(isStrArray(s.terms) && s.terms.length)) E('missing-field', where, `${f}.terms`, null, 'a name section lists at least one term.');
              asArr(s.terms).forEach((t) => {
                const r = term(t);
                if (!r) E('unknown-term', where, `${f}.terms`, t, `name section lists unknown term ${t}.`);
                else if (r.introducedIn !== u.id) E('name-term-unit', where, `${f}.terms`, t, `term ${t} is introduced in ${r.introducedIn}; a name section lists only terms introduced in its own unit.`);
              });
              break;
            case 'formalise':
              if (!(isStrArray(s.equations) && s.equations.length)) E('missing-field', where, `${f}.equations`, null, 'a formalise section lists at least one equation card.');
              asArr(s.equations).forEach((q) => {
                const c = equation(q);
                if (!c) E('unknown-ref', where, `${f}.equations`, q, `formalise section names unknown equation card ${q}.`);
                else if (unit(c.introducedIn) && !isBefore(c.introducedIn, u.id)) E('premature-equation', where, `${f}.equations`, q, `equation card ${q} is introduced in ${c.introducedIn}, which is not ${u.id} or one of its prerequisites.`);
              });
              break;
            case 'worked': worked(u, s, where, f, mark); break;
            case 'practice': case 'check':
              if (!(isStrArray(s.items) && s.items.length)) E('missing-field', where, `${f}.items`, null, `a ${s.kind} section lists at least one item.`);
              asArr(s.items).forEach((id) => { if (!item(id)) E('unknown-ref', where, `${f}.items`, id, `${s.kind} section names unknown item ${id}.`); });
              if (s.kind === 'practice') asArr(s.items).forEach((id) => { const it = item(id); if (it) asArr(it.concepts).forEach((c) => { const ok = asArr(u.teaches).concat(isObj(u.extension) ? asArr(u.extension.teaches) : []).indexOf(c) >= 0; if (!ok) E('practice-item-concept', where, `${f}.items`, id, `practice item ${id} tests ${c}, which ${u.id} does not teach.`); }); });
              if (s.kind === 'check') {
                const want = isObj(u.check) ? asArr(u.check.items) : null;
                if (!want || want.length !== asArr(s.items).length || want.some((x, j) => x !== s.items[j])) E('check-section', where, `${f}.items`, null, 'the check section lists exactly unit.check.items, in the same order.');
              }
              break;
            case 'apply':
              T('text');
              asArr(s.items).forEach((id) => { if (!item(id)) E('unknown-ref', where, `${f}.items`, id, `unknown item ${id}.`); });
              if (s.experiment !== undefined && !experiment(s.experiment)) E('unknown-ref', where, `${f}.experiment`, s.experiment, `unknown experiment ${s.experiment}.`);
              break;
            case 'misconception': {
              const m = mis(s.id);
              if (!m) E('unknown-ref', where, `${f}.id`, s.id, `misconception section names unknown misconception ${s.id}.`);
              else if (m.refutedIn !== u.id) E('misconception-unit', where, `${f}.id`, s.id, `misconception ${s.id} is refuted in ${m.refutedIn}, not ${u.id}.`);
              break;
            }
            default: break;
          }
        });
        // Every term the unit names is marked up somewhere in the unit (content-authoring-standard §D, †).
        u.sections.forEach((s, i) => { if (isObj(s) && s.kind === 'name') asArr(s.terms).forEach((t) => { if (term(t) && !marked.has(t)) E('term-not-marked', where, `sections[${i}].terms`, t, `term ${t} is named but never marked up as [[${t}]] in the unit's text.`); }); });
      }

      function worked(u, s, where, f, mark) {
        const at = [u.id];
        ['problem', 'interpretation', 'reasonableness'].forEach((k) => { if (!isStr(s[k])) E('missing-field', where, `${f}.${k}`, null, `a worked example needs ${k} (Text).`); else mark(text(s[k], where, `${f}.${k}`, at)); });
        if (!(Array.isArray(s.assumptions) && s.assumptions.length && s.assumptions.every((x) => typeof x === 'string'))) E('missing-field', where, `${f}.assumptions`, null, 'a worked example states its assumptions (Text[]).');
        else s.assumptions.forEach((x, j) => mark(text(x, where, `${f}.assumptions[${j}]`, at)));
        if (s.model !== undefined && !experiment(s.model)) E('unknown-ref', where, `${f}.model`, s.model, `the worked example's model names unknown experiment ${s.model}.`);
        if (!isFn(s.compute)) { E('missing-field', where, `${f}.compute`, null, 'a worked example has a compute(ctx) function: its numbers are computed, never typed.'); return; }
        if (!ctx) return; // the functions run only when the caller supplies a ctx (headless lint)
        let r;
        try {
          const x = s.model !== undefined && experiment(s.model);
          const local = Object.assign({}, ctx);
          if (x && isFn(x.build)) { local.model = x.build(ctx, defaultsOf(x.params)); local.result = isFn(ctx.analyse) ? ctx.analyse(local.model) : undefined; }
          r = s.compute(local);
        } catch (e) { E('compute-threw', where, `${f}.compute`, null, `compute(ctx) threw: ${e && e.message ? e.message : e}`); return; }
        if (!isObj(r) || !Array.isArray(r.givens) || !Array.isArray(r.unknowns) || !Array.isArray(r.steps) || !Array.isArray(r.results) || r.results.length === 0) {
          E('compute-shape', where, `${f}.compute`, null, 'compute(ctx) must return { givens: Quantity[], unknowns: [{ sym, name, kind }], steps: [{ text, eq?, q? }], results: Quantity[] (at least one) }.'); return;
        }
        r.givens.forEach((q, j) => quantity(q, where, `${f}.compute().givens[${j}]`));
        r.results.forEach((q, j) => quantity(q, where, `${f}.compute().results[${j}]`));
        r.unknowns.forEach((q, j) => { if (!isObj(q) || !isStr(q.sym) || !isStr(q.name) || !isStr(q.kind)) E('compute-shape', where, `${f}.compute().unknowns[${j}]`, null, 'an unknown is { sym, name, kind }.'); else if (!isKind(q.kind)) E('unknown-kind', where, `${f}.compute().unknowns[${j}].kind`, q.kind, `kind ${q.kind} is not a QUANTITY_KINDS key.`); });
        r.steps.forEach((st, j) => {
          const p = `${f}.compute().steps[${j}]`;
          if (!isObj(st) || !isStr(st.text)) { E('compute-shape', where, p, null, 'a step is { text, eq?, q? }.'); return; }
          text(st.text, where, `${p}.text`, at);
          if (st.eq !== undefined && !equation(st.eq)) E('unknown-ref', where, `${p}.eq`, st.eq, `unknown equation card ${st.eq}.`);
          if (st.q !== undefined) quantity(st.q, where, `${p}.q`);
        });
      }
      const defaultsOf = (params) => asArr(params).reduce((o, p) => { if (isObj(p) && isStr(p.name)) o[p.name] = p.default; return o; }, {});

      /* Concepts: introduced by exactly one non-legacy unit, which teaches it. */
      store.concept.forEach((c) => {
        const where = `concept ${c.id}`;
        unknownFields(c, 'concept', where);
        if (!RE.concept.test(c.id)) E('invalid-id', where, 'id', c.id, 'a concept id is kebab-case.');
        if (!isStr(c.title)) E('missing-field', where, 'title', c.id, 'title is required.');
        if (!unit(c.introducedIn)) E('unknown-ref', where, 'introducedIn', c.introducedIn, `introducedIn names unknown unit ${c.introducedIn}.`);
        const by = teacher.get(c.id) || [];
        if (by.length !== 1 || by[0] !== c.introducedIn) E('concept-teacher', where, 'introducedIn', c.id, `exactly one non-legacy unit must teach ${c.id}, and it must be introducedIn (${c.introducedIn}); taught by: ${by.join(', ') || 'none'}.`);
        if (!(isStrArray(c.terms) && c.terms.length)) E('missing-field', where, 'terms', c.id, 'a concept is named by at least one glossary term.');
        asArr(c.terms).forEach((t) => { if (!term(t)) E('unknown-term', where, 'terms', t, `unknown glossary term ${t}.`); });
        asArr(c.misconceptions).forEach((m) => { if (!mis(m)) E('unknown-ref', where, 'misconceptions', m, `unknown misconception ${m}.`); });
        asArr(c.deepenedIn).forEach((x) => { if (!unit(x)) E('unknown-ref', where, 'deepenedIn', x, `unknown unit ${x}.`); });
        if (c.essential !== undefined && typeof c.essential !== 'boolean') E('invalid-type', where, 'essential', c.essential, 'essential is a boolean.');
      });

      /* Misconceptions. */
      store.misconception.forEach((m) => {
        const where = `misconception ${m.id}`;
        unknownFields(m, 'misconception', where);
        if (!RE.misconception.test(m.id)) E('invalid-id', where, 'id', m.id, "a misconception id is 'mis.' + kebab-case.");
        const ru = unit(m.refutedIn);
        if (!ru) E('unknown-ref', where, 'refutedIn', m.refutedIn, `refutedIn names unknown unit ${m.refutedIn}.`);
        const at = ru ? [ru.id] : [];
        requireText(m, 'statement', where, at);
        requireText(m, 'correction', where, at);
        if (!(isStrArray(m.concepts) && m.concepts.length)) E('missing-field', where, 'concepts', m.id, 'concepts must list at least one concept.');
        asArr(m.concepts).forEach((c) => { if (!concept(c)) E('unknown-ref', where, 'concepts', c, `unknown concept ${c}.`); });
        if (ru && (ru.status === 'draft' || ru.status === 'ready') && !asArr(ru.sections).some((s) => isObj(s) && s.kind === 'misconception' && s.id === m.id)) E('misconception-section', where, 'refutedIn', ru.id, `unit ${ru.id} has no misconception section refuting ${m.id}.`);
        if (ru && ru.status === 'ready' && !(isStrArray(m.diagnosticItems) && m.diagnosticItems.length)) E('missing-field', where, 'diagnosticItems', m.id, 'a misconception of a ready unit has at least one diagnostic item.');
        asArr(m.diagnosticItems).forEach((id) => {
          const it = item(id);
          if (!it) { E('unknown-ref', where, 'diagnosticItems', id, `unknown item ${id}.`); return; }
          const tagged = asArr(it.options).some((o) => isObj(o) && o.misconception === m.id) || asArr(it.signatures).some((sg) => isObj(sg) && sg.misconception === m.id);
          if (!tagged) E('diagnostic-untagged', where, 'diagnosticItems', id, `item ${id} has no option or signature tagged with ${m.id}.`);
        });
        sources(m.sources, where);
      });

      /* Experiments. */
      store.experiment.forEach((x) => {
        const where = `experiment ${x.id}`;
        unknownFields(x, 'experiment', where);
        if (!RE.experiment.test(x.id)) E('invalid-id', where, 'id', x.id, 'an experiment id is the domain letter + -X + number.');
        if (!isStr(x.title)) E('missing-field', where, 'title', x.id, 'title is required.');
        if (!(isStrArray(x.units) && x.units.length)) E('missing-field', where, 'units', x.id, 'units must list at least one unit.');
        asArr(x.units).forEach((uid) => { if (!unit(uid)) E('unknown-ref', where, 'units', uid, `unknown unit ${uid}.`); });
        const at = asArr(x.units).filter((uid) => unit(uid));
        if (!Array.isArray(x.concepts)) E('missing-field', where, 'concepts', x.id, 'concepts must be an array of concept ids.');
        asArr(x.concepts).forEach((c) => {
          if (!concept(c)) { E('unknown-ref', where, 'concepts', c, `unknown concept ${c}.`); return; }
          if (!at.some((uid) => asArr(unit(uid).teaches).concat(isObj(unit(uid).extension) ? asArr(unit(uid).extension.teaches) : []).indexOf(c) >= 0)) E('experiment-concept', where, 'concepts', c, `concept ${c} is not taught by any of the experiment's units (${at.join(', ')}).`);
        });
        if (EXPERIMENT_BASES.indexOf(x.basis) < 0) E('invalid-value', where, 'basis', x.basis, `basis must be one of ${EXPERIMENT_BASES.join(', ')}.`);
        if (!isInt(x.priority) || x.priority < 1 || x.priority > 3) E('invalid-value', where, 'priority', x.priority, 'priority is an integer 1–3 (the catalogue stars).');
        if (EXPERIMENT_KINDS.indexOf(x.kind) < 0) E('invalid-value', where, 'kind', x.kind, `kind must be one of ${EXPERIMENT_KINDS.join(', ')}.`);
        ['objective', 'observe', 'conclusion'].forEach((k) => requireText(x, k, where, at));
        if (EXPERIMENT_PHONE.indexOf(x.phone) < 0) E('invalid-value', where, 'phone', x.phone, `phone must be one of ${EXPERIMENT_PHONE.join(', ')}.`);
        if (x.kind === 'physics') {
          const p = x.physics;
          if (!isObj(p) || !isStr(p.fn) || !isStr(p.scene) || !Array.isArray(p.inputs)) E('missing-field', where, 'physics', x.id, 'a physics experiment declares physics: { fn, inputs, scene }.');
          else {
            // §4.2: fn and scene resolve at seal time when physics.js is loaded (validate({ physics: TrussPhysics })).
            const TPh = options && options.physics;
            if (TPh) {
              const fnRef = p.fn.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), TPh);
              if (typeof fnRef !== 'function') E('unknown-physics', where, 'physics.fn', p.fn, `TrussPhysics has no function ${p.fn}.`);
              if (!TPh.scenes || typeof TPh.scenes[p.scene] !== 'function') E('unknown-physics', where, 'physics.scene', p.scene, `TrussPhysics.scenes has no scene builder ${p.scene}.`);
            }
            // DEC-01: motion (kinematics) only to explain statics, in experiments attached to F4 and F7 (§7.2).
            if (/^kinematics\./.test(p.fn) && asArr(x.units).some((uid) => uid !== 'F4' && uid !== 'F7')) E('motion-scope', where, 'physics.fn', p.fn, 'kinematics functions are used only by experiments attached to F4 and F7 (DEC-01: motion only to explain statics).');
          }
          if (isObj(p) && Array.isArray(p.inputs)) p.inputs.forEach((inp, i) => {
            const f = `physics.inputs[${i}]`;
            if (!isObj(inp) || !isStr(inp.name) || !isStr(inp.label) || !isStr(inp.kind)) { E('missing-field', where, f, null, 'an input is { name, label, kind, min, max, step, default }.'); return; }
            if (!isKind(inp.kind)) E('unknown-kind', where, `${f}.kind`, inp.kind, `kind ${inp.kind} is not a QUANTITY_KINDS key.`);
            const nums = ['min', 'max', 'step', 'default'].every((k) => typeof inp[k] === 'number' && isFinite(inp[k]));
            if (!nums || !(inp.min < inp.max) || !(inp.step > 0) || inp.default < inp.min || inp.default > inp.max) E('unbounded-input', where, f, inp.name, 'an input has finite min < max, a positive step and a default within the range (bounded controls).');
          });
        }
        if (x.kind === 'structural' && !isFn(x.build)) E('missing-field', where, 'build', x.id, 'a structural experiment has build(ctx, params) returning a fresh model.');
        if (x.kind === 'comparison') {
          if (!(Array.isArray(x.variants) && x.variants.length)) E('missing-field', where, 'variants', x.id, 'a comparison experiment lists its variants.');
          const vids = new Set();
          asArr(x.variants).forEach((v, i) => {
            if (!isObj(v) || !isStr(v.id) || !isStr(v.label) || !isFn(v.build)) E('missing-field', where, `variants[${i}]`, null, 'a variant is { id, label, build }.');
            else { if (vids.has(v.id)) E('duplicate-id', where, `variants[${i}].id`, v.id, `variant id ${v.id} is used twice.`); vids.add(v.id); }
          });
        }
        if (x.params !== undefined) asArr(x.params).forEach((p, i) => { if (!isObj(p) || !isStr(p.name) || !isStr(p.label) || p.default === undefined) E('missing-field', where, `params[${i}]`, null, 'a parameter control has name, label, kind and default, with options or a bounded range (SP11).'); });
        if (x.predict !== undefined) { const it = item(x.predict); if (!it || it.type !== 'prediction') E('unknown-ref', where, 'predict', x.predict, `predict must name a prediction item; ${x.predict} is ${it ? it.type : 'unknown'}.`); }
        sources(x.sources, where);
        if (ctx && x.kind === 'structural' && isFn(x.build)) {
          try {
            const a = x.build(ctx, defaultsOf(x.params)), b = x.build(ctx, defaultsOf(x.params));
            if (sharesReference(a, b)) E('build-shared', where, 'build', x.id, 'two calls of build() return objects that share a reference; build must create a fresh model every time (I4).');
          } catch (e) { E('build-threw', where, 'build', x.id, `build(ctx) threw: ${e && e.message ? e.message : e}`); }
        }
      });

      /* Items (§9.1). The structure is checked here; generators and answers run with TrussAssessment from milestone 2.4. */
      store.item.forEach((it) => {
        const where = `item ${it.id}`;
        unknownFields(it, 'item', where);
        const owner = unit(unitOfItem(it.id));
        if (owner && owner.legacy) {
          // A legacy quiz item (milestone 2.6): L<n>.q<k+1> is the v1 exercise quiz:<lessonId>:<k>, whose question stays
          // in TrussLessons.LESSONS. Its concepts are exactly the reviewed tags of that alias (itemTags), so evidence
          // is attributed only to what the question tests; reserved ids are allowed as for the unit (pending warning).
          const m = /\.q([1-9]\d*)$/.exec(it.id);
          const alias = m && isObj(owner.legacy) ? `quiz:${owner.legacy.lessonId}:${Number(m[1]) - 1}` : null;
          if (!RE.item.test(it.id)) E('invalid-id', where, 'id', it.id, 'an item id is the unit id + .q + number.');
          if (it.type !== 'choice') E('invalid-value', where, 'type', it.type, "a legacy quiz item is a 'choice' item.");
          if (!isInt(it.level) || it.level < 1 || it.level > 4) E('invalid-value', where, 'level', it.level, 'level (difficulty) must be an integer 1–4.');
          if (!(isStrArray(it.concepts) && it.concepts.length)) E('missing-field', where, 'concepts', it.id, 'concepts must list at least one primary concept.');
          asArr(it.concepts).forEach((c) => legacyConceptRef(c, owner, where, 'concepts'));
          if (it.uses !== undefined && asArr(it.uses).length) E('invalid-value', where, 'uses', it.id, 'a legacy quiz item has no uses concepts (legacy evidence is practice on its tags only).');
          if (!alias || asArr(owner.legacy.aliases).indexOf(alias) < 0) E('unknown-ref', where, 'id', it.id, `item ${it.id} corresponds to ${alias}, which is not an alias of ${owner.id}.`);
          else {
            const tags = isObj(owner.legacy.itemTags) ? asArr(owner.legacy.itemTags[alias]) : [];
            const cs = asArr(it.concepts);
            if (tags.length !== cs.length || tags.some((c) => cs.indexOf(c) < 0)) E('legacy-item-tags', where, 'concepts', it.id, `the concepts of ${it.id} must equal the tags of ${alias} (${tags.join(', ') || 'none'}).`);
          }
          if (!Array.isArray(it.prompt) || !it.prompt.length || !it.prompt.every((t) => typeof t === 'string')) E('missing-field', where, 'prompt', it.id, 'a legacy item prompt is an array of strings.');
          const opts = asArr(it.options);
          if (opts.length < 2) E('missing-field', where, 'options', it.id, 'a choice item has at least two options.');
          if (opts.filter((o) => isObj(o) && o.correct === true).length !== 1) E('choice-correct', where, 'options', it.id, 'a choice item has exactly one correct option.');
          const oids = opts.map((o) => (isObj(o) ? o.id : null));
          if (!oids.every(isStr) || new Set(oids).size !== oids.length) E('duplicate-id', where, 'options', it.id, 'option ids are unique strings.');
          if (!opts.every((o) => isObj(o) && typeof o.text === 'string')) E('missing-field', where, 'options', it.id, 'every option has a text.');
          return;
        }
        if (!RE.item.test(it.id)) E('invalid-id', where, 'id', it.id, 'an item id is the unit id + .q + number.');
        if (!owner) E('unknown-ref', where, 'id', unitOfItem(it.id), `the item's unit ${unitOfItem(it.id)} is not registered.`);
        const at = owner ? [owner.id] : [];
        if (ITEM_TYPES.indexOf(it.type) < 0) E('invalid-value', where, 'type', it.type, `type must be one of ${ITEM_TYPES.join(', ')}.`);
        if (!isInt(it.level) || it.level < 1 || it.level > 4) E('invalid-value', where, 'level', it.level, 'level (difficulty) must be an integer 1–4.');
        if (!(isStrArray(it.concepts) && it.concepts.length)) E('missing-field', where, 'concepts', it.id, 'concepts must list at least one primary concept.');
        asArr(it.concepts).forEach((c) => { if (!concept(c)) E('unknown-ref', where, 'concepts', c, `unknown concept ${c}.`); });
        asArr(it.uses).forEach((c) => {
          if (!concept(c)) { E('unknown-ref', where, 'uses', c, `unknown concept ${c}.`); return; }
          if (owner && asArr(owner.uses).indexOf(c) < 0) E('item-uses', where, 'uses', c, `uses concept ${c} is not in ${owner.id}'s uses.`);
        });
        if (it.part !== undefined && it.part !== 'extension') E('invalid-value', where, 'part', it.part, "part is 'extension' or absent.");
        if (it.generate !== undefined && !isFn(it.generate)) E('invalid-type', where, 'generate', null, 'generate is a function (rng) => params.');
        if (!isFn(it.prompt) && !Array.isArray(it.prompt)) E('missing-field', where, 'prompt', it.id, 'prompt is a function (params) => tokens, or a token array.');
        if (Array.isArray(it.prompt)) it.prompt.forEach((t, j) => { if (typeof t === 'string') text(t, where, `prompt[${j}]`, at); else if (!(isObj(t) && quantity(t.q, where, `prompt[${j}].q`))) E('invalid-type', where, `prompt[${j}]`, null, 'a prompt token is Text or { q: Quantity }.'); });
        const allowed = asArr(it.concepts).concat(asArr(it.uses));
        // Options.
        const needsOptions = it.type === 'choice' || it.type === 'multi-choice';
        if (needsOptions && !(Array.isArray(it.options) && it.options.length >= 2)) E('missing-field', where, 'options', it.id, `a ${it.type} item has at least two options.`);
        if (it.options !== undefined) {
          const oids = new Set();
          asArr(it.options).forEach((o, j) => {
            const f = `options[${j}]`;
            if (!isObj(o) || !isStr(o.id) || !isStr(o.text)) { E('missing-field', where, f, null, 'an option is { id, text, correct, misconception?, feedback? }.'); return; }
            if (oids.has(o.id)) E('duplicate-id', where, `${f}.id`, o.id, `option id ${o.id} is used twice.`);
            oids.add(o.id);
            text(o.text, where, `${f}.text`, at);
            if (o.feedback !== undefined) text(o.feedback, where, `${f}.feedback`, at);
            if (o.misconception !== undefined && !mis(o.misconception)) E('unknown-ref', where, `${f}.misconception`, o.misconception, `unknown misconception ${o.misconception}.`);
            if (it.type === 'prediction' && o.correct !== undefined) E('invalid-answer-key', where, `${f}.correct`, o.id, 'a prediction option has no correct flag: the observed outcome decides.');
            if ((it.type === 'choice' || it.type === 'multi-choice') && typeof o.correct !== 'boolean') E('invalid-answer-key', where, `${f}.correct`, o.id, 'every option of a choice item states correct: true or false.');
          });
          const nCorrect = asArr(it.options).filter((o) => isObj(o) && o.correct === true).length;
          if (it.type === 'choice' && nCorrect !== 1) E('invalid-answer-key', where, 'options', it.id, `a choice item has exactly one correct option; it has ${nCorrect}.`);
          if (it.type === 'multi-choice' && nCorrect < 1) E('invalid-answer-key', where, 'options', it.id, 'a multi-choice item has at least one correct option.');
        }
        if (it.type === 'prediction') {
          if (!isFn(it.outcome) && !(isObj(it.outcome) && typeof it.outcome.value === 'number' && isStr(it.outcome.kind))) E('missing-field', where, 'outcome', it.id, 'a prediction item has outcome: (params, ctx) => optionId, or { value, kind }.');
          if (it.experiment !== undefined && !experiment(it.experiment)) E('unknown-ref', where, 'experiment', it.experiment, `unknown experiment ${it.experiment}.`);
        }
        if (it.type === 'numeric') numericKey(it, where, '');
        if (it.type === 'completion') {
          if (!(Array.isArray(it.blanks) && it.blanks.length)) E('missing-field', where, 'blanks', it.id, 'a completion item has blanks.');
          asArr(it.blanks).forEach((b, j) => { if (!isObj(b) || !isStr(b.id)) E('missing-field', where, `blanks[${j}]`, null, 'a blank is { id, answer, ref?, sign, unit }.'); else numericKey(b, where, `blanks[${j}].`); });
        }
        if (it.type === 'order' && !(Array.isArray(it.steps) && it.steps.length >= 2 && it.steps.every((st) => isObj(st) && isStr(st.id) && isStr(st.text)))) E('missing-field', where, 'steps', it.id, 'an order item lists at least two steps { id, text } in the correct order.');
        if (it.type === 'diagram' && it.diagram === undefined) E('missing-field', where, 'diagram', it.id, 'a diagram item has its expected structured answer.');
        if (it.type === 'model-task') {
          if (!(Array.isArray(it.criteria) && it.criteria.length && it.criteria.every((c) => isObj(c) && isStr(c.id) && isStr(c.label) && isFn(c.test)))) E('missing-field', where, 'criteria', it.id, 'a model task has criteria [{ id, label, test(model, result) }].');
          if (!experiment(it.experiment)) E('unknown-ref', where, 'experiment', it.experiment, `a model task names its experiment; ${it.experiment} is unknown.`);
        }
        if (it.phoneAlternative !== undefined) {
          const alt = item(it.phoneAlternative);
          if (!alt) E('unknown-ref', where, 'phoneAlternative', it.phoneAlternative, `unknown item ${it.phoneAlternative}.`);
          else if (alt.type === 'model-task' || alt.level !== it.level || asArr(alt.concepts).slice().sort().join() !== asArr(it.concepts).slice().sort().join()) E('phone-route', where, 'phoneAlternative', it.phoneAlternative, 'the phone alternative is a non-editing item with the same concepts and the same level (SP7).');
        }
        if (it.type === 'explain' && !isStr(it.expert)) E('missing-field', where, 'expert', it.id, 'an explain item has the expert explanation.');
        if (it.expert !== undefined) text(it.expert, where, 'expert', at);
        asArr(it.signatures).forEach((sg, j) => {
          const f = `signatures[${j}]`;
          if (!isObj(sg) || !isStr(sg.id) || !isFn(sg.when) || !isStr(sg.feedback)) { E('missing-field', where, f, null, 'a signature is { id, when(params, answer, ctx), concept?, misconception?, feedback }.'); return; }
          text(sg.feedback, where, `${f}.feedback`, at);
          if (sg.concept !== undefined && sg.concept !== null && allowed.indexOf(sg.concept) < 0) E('signature-concept', where, `${f}.concept`, sg.concept, `a signature names only a concept in the item's concepts or uses; ${sg.concept} is neither.`);
          if (sg.misconception !== undefined && sg.misconception !== null && !mis(sg.misconception)) E('unknown-ref', where, `${f}.misconception`, sg.misconception, `unknown misconception ${sg.misconception}.`);
        });
        if (it.signatures !== undefined && !Array.isArray(it.signatures)) E('invalid-type', where, 'signatures', null, 'signatures is an array.');
        if (it.hints !== undefined) {
          if (!Array.isArray(it.hints) || it.hints.length > 3) E('invalid-type', where, 'hints', null, 'hints is an array of at most three entries.');
          asArr(it.hints).forEach((h, j) => {
            if (typeof h === 'string') text(h, where, `hints[${j}]`, at);
            else if (isObj(h) && h.equation !== undefined) { if (!equation(h.equation)) E('unknown-ref', where, `hints[${j}].equation`, h.equation, `unknown equation card ${h.equation}.`); }
            else if (isObj(h) && isStr(h.step)) text(h.step, where, `hints[${j}].step`, at);
            else E('invalid-type', where, `hints[${j}]`, null, 'a hint is Text, { equation } or { step }.');
          });
        }
        if (it.feedback !== undefined) { if (!isObj(it.feedback)) E('invalid-type', where, 'feedback', null, 'feedback is { correct, incorrect }.'); else ['correct', 'incorrect'].forEach((k) => { if (it.feedback[k] !== undefined) text(it.feedback[k], where, `feedback.${k}`, at); }); }
        if (it.experiment !== undefined && it.type !== 'model-task' && it.type !== 'prediction' && !experiment(it.experiment)) E('unknown-ref', where, 'experiment', it.experiment, `unknown experiment ${it.experiment}.`);
        sources(it.sources, where);
      });
      function numericKey(k, where, prefix) {
        if (!isFn(k.answer)) E('invalid-answer-key', where, `${prefix}answer`, k.id, 'a numeric answer is a function (params, ctx) => { value, kind }, computed, never typed (DEC-02).');
        if (k.ref !== undefined && !isFn(k.ref)) E('invalid-type', where, `${prefix}ref`, k.id, 'ref is a function (params, ctx) => number.');
        if (['signed', 'magnitude'].indexOf(k.sign) < 0) E('invalid-answer-key', where, `${prefix}sign`, k.sign, "sign must be 'signed' or 'magnitude'.");
        if (!isObj(k.unit) || !isStr(k.unit.kind) || !isStr(k.unit.display)) E('invalid-answer-key', where, `${prefix}unit`, k.id, 'unit is { kind, display }: the display unit the learner answers in.');
        else if (!isKind(k.unit.kind)) E('unknown-kind', where, `${prefix}unit.kind`, k.unit.kind, `kind ${k.unit.kind} is not a QUANTITY_KINDS key.`);
        else if (QUANTITY_KINDS[k.unit.kind].display.indexOf(k.unit.display) < 0) E('invalid-answer-key', where, `${prefix}unit.display`, k.unit.display, `display unit ${k.unit.display} is not offered for kind ${k.unit.kind} (${QUANTITY_KINDS[k.unit.kind].display.join(', ')}).`);
        if (k.tolerance !== undefined && !(isObj(k.tolerance) && typeof k.tolerance.rel === 'number' && typeof k.tolerance.absShare === 'number')) E('invalid-type', where, `${prefix}tolerance`, k.id, 'tolerance is { rel, absShare }.');
      }

      /* Glossary terms (§6.1): stored and cross-checked here; the glossary logic is milestone 2.2. */
      store.term.forEach((t) => {
        const where = `term ${t.id}`;
        unknownFields(t, 'term', where);
        if (!RE.term.test(t.id)) E('invalid-id', where, 'id', t.id, 'a term id is kebab-case.');
        if (!isStr(t.term)) E('missing-field', where, 'term', t.id, 'term (the display name) is required.');
        const iu = unit(t.introducedIn);
        if (!iu) E('unknown-ref', where, 'introducedIn', t.introducedIn, `introducedIn names unknown unit ${t.introducedIn}.`);
        const at = iu ? [iu.id] : [];
        ['plain', 'formal', 'meaning', 'example'].forEach((k) => { if (!isStr(t[k])) E('missing-field', where, k, t.id, `${k} is required (Text).`); else text(t[k], where, k, at, { self: t.id }); });
        if (t.units !== undefined && !(isObj(t.units) && isKind(t.units.kind))) E('unknown-kind', where, 'units', isObj(t.units) ? t.units.kind : null, 'units is { kind } with a QUANTITY_KINDS key, for a physical quantity.');
        if (t.aliases !== undefined && !isStrArray(t.aliases)) E('invalid-type', where, 'aliases', t.id, 'aliases is an array of strings.');
        asArr(t.aliases).forEach((al, j) => {
          const clash = Array.from(store.term.values()).find((o) => o.id !== t.id && isStr(o.term) && fold(o.term) === fold(al));
          if (clash) E('alias-collision', where, `aliases[${j}]`, al, `alias "${al}" is the name of another term (${clash.id}); an alias must not be another term's name.`);
        });
        if (t.abbreviation !== undefined && !isStr(t.abbreviation)) E('invalid-type', where, 'abbreviation', t.id, 'abbreviation is a string.');
        if (t.symbol !== undefined) {
          const sy = t.symbol;
          if (!isObj(sy) || !isStr(sy.text) || SYMBOL_STYLES.indexOf(sy.style) < 0) E('invalid-type', where, 'symbol', t.id, `symbol is { text, style (${SYMBOL_STYLES.join(', ')}), notationId }.`);
          else if (sy.notationId !== undefined) {
            const n = store.symbol.get(sy.notationId);
            if (!n) E('unknown-ref', where, 'symbol.notationId', sy.notationId, `unknown notation id ${sy.notationId}.`);
            else if (n.term !== t.id || n.text !== sy.text) E('notation-mismatch', where, 'symbol.notationId', sy.notationId, `notation ${sy.notationId} is "${n.text}" for term ${n.term}, not "${sy.text}" for ${t.id}.`);
          }
        }
        if (!Array.isArray(t.related)) E('missing-field', where, 'related', t.id, 'related is an array (it may be empty).');
        asArr(t.related).forEach((r, j) => {
          if (!isObj(r) || !term(r.id)) E('unknown-term', where, `related[${j}]`, isObj(r) ? r.id : null, `related names unknown term ${isObj(r) ? r.id : r}.`);
          if (isObj(r) && TERM_RELATIONS.indexOf(r.relation) < 0) E('invalid-value', where, `related[${j}].relation`, r.relation, `relation must be one of ${TERM_RELATIONS.join(', ')}.`);
        });
        if (!Array.isArray(t.prerequisites)) E('missing-field', where, 'prerequisites', t.id, 'prerequisites is an array of term or concept ids (it may be empty).');
        asArr(t.prerequisites).forEach((p) => { if (!term(p) && !concept(p)) E('unknown-ref', where, 'prerequisites', p, `unknown term or concept ${p}.`); if (p === t.id) E('term-self-link', where, 'prerequisites', p, 'a term is not its own prerequisite.'); });
        asArr(t.equations).forEach((q) => { if (!equation(q)) E('unknown-ref', where, 'equations', q, `unknown equation card ${q}.`); });
        asArr(t.misconceptions).forEach((m) => { if (!mis(m)) E('unknown-ref', where, 'misconceptions', m, `unknown misconception ${m}.`); });
        if (iu && (iu.status === 'draft' || iu.status === 'ready') && !asArr(iu.sections).some((s) => isObj(s) && s.kind === 'name' && asArr(s.terms).indexOf(t.id) >= 0)) E('term-not-named', where, 'introducedIn', iu.id, `unit ${iu.id} has no name section listing ${t.id}.`);
        sources(t.sources, where);
      });

      /* Term prerequisites form no cycle (no circular definitions; content-authoring-standard §D). */
      termCycles().forEach((c) => E('term-prerequisite-cycle', `term ${c[0]}`, 'prerequisites', c[0], `circular term prerequisites: ${c.concat(c[0]).join(' → ')}.`));

      /* Equation cards (§6.2). */
      store.equation.forEach((q) => {
        const where = `equation ${q.id}`;
        unknownFields(q, 'equation', where);
        if (!RE.equation.test(q.id)) E('invalid-id', where, 'id', q.id, "an equation card id is 'eq.' + kebab-case.");
        const iu = unit(q.introducedIn);
        if (!iu) E('unknown-ref', where, 'introducedIn', q.introducedIn, `introducedIn names unknown unit ${q.introducedIn}.`);
        const at = iu ? [iu.id] : [];
        if (!isStr(q.statement)) E('missing-field', where, 'statement', q.id, 'statement is required.');
        requireText(q, 'plain', where, at);
        if (!isObj(q.why) || !isStr(q.why.sketch)) E('missing-field', where, 'why.sketch', q.id, 'why.sketch is required (Text).');
        else { text(q.why.sketch, where, 'why.sketch', at); if (q.why.derivation !== undefined) text(q.why.derivation, where, 'why.derivation', at); }
        ['assumptions', 'validWhen', 'notValidWhen'].forEach((k) => requireTextArray(q, k, where, at, false));
        if (!isStr(q.dimensionCheck)) E('missing-field', where, 'dimensionCheck', q.id, 'dimensionCheck is required.');
        if (!Array.isArray(q.commonErrors) || !q.commonErrors.every((c) => isObj(c) && isStr(c.text))) E('missing-field', where, 'commonErrors', q.id, 'commonErrors is an array of { text, signature? }.');
        else q.commonErrors.forEach((c, j) => text(c.text, where, `commonErrors[${j}].text`, at));
        if (!(Array.isArray(q.variables) && q.variables.length)) E('missing-field', where, 'variables', q.id, 'variables lists every symbol in the statement.');
        const kinds = {};
        let varsOk = Array.isArray(q.variables) && q.variables.length > 0;
        asArr(q.variables).forEach((v, j) => {
          const f = `variables[${j}]`;
          if (!isObj(v) || !isStr(v.symbol) || !isStr(v.kind) || !isStr(v.note)) { varsOk = false; E('missing-field', where, f, null, 'a variable is { symbol, notationId?, term, kind, note }.'); return; }
          if (v.symbol in kinds) { varsOk = false; E('duplicate-ref', where, `${f}.symbol`, v.symbol, `symbol ${v.symbol} is listed twice.`); }
          if (!isKind(v.kind)) { varsOk = false; E('unknown-kind', where, `${f}.kind`, v.kind, `kind ${v.kind} is not a QUANTITY_KINDS key (§6.6).`); }
          kinds[v.symbol] = v.kind;
          const meanings = Array.from(store.symbol.values()).filter((n) => n.text === v.symbol);
          if (meanings.length > 1 && v.notationId === undefined) E('notation-required', where, `${f}.notationId`, v.symbol, `symbol ${v.symbol} has ${meanings.length} meanings in the notation registry (${meanings.map((n) => n.id).join(', ')}); name its notationId (§6.5).`);
          if (v.notationId !== undefined && store.symbol.has(v.notationId) && store.symbol.get(v.notationId).text !== v.symbol) E('notation-mismatch', where, `${f}.notationId`, v.notationId, `notation ${v.notationId} is written "${store.symbol.get(v.notationId).text}", not "${v.symbol}".`);
          const t = term(v.term);
          if (!t) { E('unknown-term', where, `${f}.term`, v.term, `variable ${v.symbol} names no registered glossary term (${v.term}).`); return; }
          if (isObj(t.units) && t.units.kind !== v.kind) E('variable-kind', where, `${f}.kind`, v.kind, `variable ${v.symbol} has kind ${v.kind}, but its term ${t.id} has unit kind ${t.units.kind}.`);
          // Every variable resolves to a term with a unit kind (§12.1). The one exception is a unit symbol (m, mm in a
          // unit identity such as 1 mm² = 10⁻⁶ m²), named by a notation record with isUnit: true; its kind is the
          // quantity the unit measures.
          const nrec = v.notationId !== undefined ? store.symbol.get(v.notationId) : null;
          if (!isObj(t.units) && !(nrec && nrec.isUnit === true)) E('variable-without-units', where, `${f}.term`, t.id, `variable ${v.symbol}'s term ${t.id} has no unit kind; a card variable names a quantity term with units, or a unit symbol through a notation record with isUnit: true.`);
          if (nrec && nrec.term !== t.id) E('notation-mismatch', where, `${f}.notationId`, v.notationId, `notation ${v.notationId} means "${nrec.meaning}" (term ${nrec.term}), not the variable's term ${t.id}.`);
          if (iu && unit(t.introducedIn) && !isBefore(t.introducedIn, iu.id)) E('premature-term', where, `${f}.term`, t.id, `variable ${v.symbol}'s term ${t.id} is introduced in ${t.introducedIn}, after the card (${iu.id}); a card is shown only once its variables' terms are met.`);
          if (v.notationId !== undefined && !store.symbol.has(v.notationId)) E('unknown-ref', where, `${f}.notationId`, v.notationId, `unknown notation id ${v.notationId}.`);
        });
        if (varsOk && isStr(q.statement)) {
          const d = checkDimensions(q.statement, kinds);
          d.unknown.forEach((sym) => E('statement-symbol', where, 'statement', sym, `symbol ${sym} appears in the statement but is not listed in variables.`));
          d.errors.forEach((msg) => E('dimension', where, 'statement', q.id, `the statement is not dimensionally consistent: ${msg}.`));
          Object.keys(kinds).forEach((sym) => { if (!symbolInStatement(q.statement, sym)) W('unused-variable', where, 'variables', sym, `variable ${sym} does not appear in the statement.`); });
        }
        sources(q.sources, where);
      });

      /* Symbols (§6.5): the notation registry itself is seeded in milestone 2.2. */
      store.symbol.forEach((s) => {
        const where = `symbol ${s.id}`;
        unknownFields(s, 'symbol', where);
        if (!/^[^\s.]+\.[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.id)) E('invalid-id', where, 'id', s.id, "a notation id is the symbol + '.' + kebab-case (for example N.axial).");
        if (!isStr(s.text) || !isStr(s.meaning)) E('missing-field', where, 'text', s.id, 'a symbol has text and meaning.');
        if (s.isUnit !== undefined && typeof s.isUnit !== 'boolean') E('invalid-type', where, 'isUnit', s.id, 'isUnit is a boolean.');
        const twin = Array.from(store.symbol.values()).find((o) => o !== s && o.text === s.text && fold(o.meaning) === fold(s.meaning));
        if (twin && twin.id < s.id) E('duplicate-meaning', where, 'meaning', s.id, `symbol ${s.text} with meaning "${s.meaning}" is already registered as ${twin.id}; each meaning has one notation id.`);
        if (SYMBOL_STYLES.indexOf(s.style) < 0) E('invalid-value', where, 'style', s.style, `style must be one of ${SYMBOL_STYLES.join(', ')}.`);
        if (!term(s.term)) E('unknown-term', where, 'term', s.term, `unknown glossary term ${s.term}.`);
      });

      /*
       * Reserved concept ids (milestone 2.6). Each names the curriculum unit that will first teach it. Once a content
       * batch adds the concept record, the id must be introduced in that unit (the record then resolves every legacy
       * tag and every stored attempt under the same id, with no migration). Ordinary content never gains anything
       * from a reservation: only legacy references accept a pending id.
       */
      reserved.forEach((r) => {
        const where = `reserved concept ${r.id}`;
        Object.keys(r).forEach((k) => { if (FIELDS.reservedConcept.indexOf(k) < 0) W('unknown-field', where, k, r.id, `unknown field "${k}" (ignored; check its spelling).`); });
        if (!RE.concept.test(r.id)) E('invalid-id', where, 'id', r.id, 'a concept id is kebab-case (§4.1).');
        const fu = unit(r.firstTaughtIn);
        if (!fu || fu.legacy) E('unknown-ref', where, 'firstTaughtIn', r.firstTaughtIn, `firstTaughtIn must name a registered curriculum unit, not ${JSON.stringify(r.firstTaughtIn)}.`);
        if (r.status !== 'pending') E('invalid-value', where, 'status', r.status, "a reserved concept's status is 'pending' (it stays listed after its record exists).");
        const c = concept(r.id);
        if (c && c.introducedIn !== r.firstTaughtIn) E('reserved-concept-teacher', where, 'firstTaughtIn', r.id, `concept ${r.id} is reserved for ${r.firstTaughtIn} but its record is introduced in ${c.introducedIn}.`);
      });

      /* The prerequisite graph is acyclic: hard, soft and combined (§4.2). */
      cycles().forEach((c) => E('prerequisite-cycle', `unit ${c.ids[0]}`, 'requires/recommends', c.ids[0], `prerequisite cycle: ${c.text} (the graph over requires and recommends must be acyclic).`));

      const byStatus = {}, byTier = {};
      STATUSES.forEach((s) => { byStatus[s] = 0; });
      TIERS.forEach((t) => { byTier[t] = 0; });
      g.units.forEach((u) => { if (u.status in byStatus) byStatus[u.status]++; if (!u.legacy && u.tier in byTier) byTier[u.tier]++; });
      const stats = {
        domains: store.domain.size, units: store.unit.size, unitsByStatus: byStatus, unitsByTier: byTier,
        concepts: store.concept.size, misconceptions: store.misconception.size, experiments: store.experiment.size, items: store.item.size,
        terms: store.term.size, equations: store.equation.size, symbols: store.symbol.size, functionsRun: !!ctx, physicsChecked: !!(options && options.physics),
        legacyUnits: g.units.filter((u) => u.legacy).length, reservedConcepts: reserved.size,
        pendingConcepts: Array.from(reserved.keys()).filter((id) => !store.concept.has(id)).length,
      };
      return { errors, warnings, stats };
    }

    /** Every elementary cycle found by depth-first search over the combined graph, each reported once. */
    function cycles() {
      const g = graph(), found = [], keys = new Set();
      const colour = new Map();
      const stack = [];
      function visit(id) {
        colour.set(id, 1);
        stack.push(id);
        const u = store.unit.get(id);
        const out = asArr(u.requires).map((p) => [p, 'requires']).concat(asArr(u.recommends).map((p) => [p, 'recommends']));
        out.forEach(([p, kind]) => {
          if (!store.unit.has(p) || p === id) return;
          if (colour.get(p) === 1) {
            const ids = stack.slice(stack.indexOf(p));
            const key = ids.slice().sort().join(',');
            if (!keys.has(key)) {
              keys.add(key);
              const hops = ids.map((x, i) => { const next = ids[(i + 1) % ids.length], ux = store.unit.get(x); return `${x} ${asArr(ux.requires).indexOf(next) >= 0 ? 'requires' : 'recommends'} ${next}`; });
              found.push({ ids, text: hops.join(', ') });
            }
          } else if (!colour.get(p)) visit(p);
        });
        stack.pop();
        colour.set(id, 2);
      }
      g.units.forEach((u) => { if (!colour.get(u.id)) visit(u.id); });
      return found;
    }

    /** Cycles in the graph of term prerequisites (term ids only; concept prerequisites end a path). */
    function termCycles() {
      const found = [], keys = new Set(), colour = new Map(), stack = [];
      function visit(id) {
        colour.set(id, 1); stack.push(id);
        asArr(store.term.get(id).prerequisites).forEach((p) => {
          if (!store.term.has(p) || p === id) return;
          if (colour.get(p) === 1) { const c = stack.slice(stack.indexOf(p)), k = c.slice().sort().join(','); if (!keys.has(k)) { keys.add(k); found.push(c); } }
          else if (!colour.get(p)) visit(p);
        });
        stack.pop(); colour.set(id, 2);
      }
      Array.from(store.term.keys()).sort().forEach((id) => { if (!colour.get(id)) visit(id); });
      return found;
    }

    function seal(options) {
      if (sealed) return sealReport;
      const r = validate(options);
      packs.forEach(deepFreeze);
      legacyPacks.forEach(deepFreeze);
      reserved.forEach(deepFreeze);
      store.domain.forEach(deepFreeze);
      sealed = true;
      sealReport = deepFreeze({ errors: r.errors, warnings: r.warnings, stats: r.stats, sealed: true });
      return sealReport;
    }

    const get = (kind) => (id) => store[kind].get(id) || null;
    const all = (kind) => () => Array.from(store[kind].values());
    return Object.freeze({
      SCHEMA_VERSION, ARCHETYPES, LEVELS, TIERS, STATUSES, QUANTITY_KINDS, DOMAIN_IDS: Object.freeze(DOMAIN_IDS.slice()), DOMAIN_FILES,
      create: createRegistry,
      register, registerLegacy, seal, validate,
      /** The reserved concept ids of the legacy tags (milestone 2.6): copies of { id, firstTaughtIn, status, note }, with registered: whether the concept record exists yet. */
      reservedConcepts: () => Array.from(reserved.values()).map((r) => Object.assign({}, r, { registered: store.concept.has(r.id) })),
      reservedConcept: (id) => { const r = reserved.get(id); return r ? Object.assign({}, r, { registered: store.concept.has(r.id) }) : null; },
      isSealed: () => sealed,
      report: () => sealReport,
      domain: get('domain'),
      domains: () => DOMAIN_IDS.map((d) => store.domain.get(d)).filter(Boolean),
      unit: get('unit'), units,
      concept: get('concept'), conceptsTaughtBy: (unitId) => { const u = store.unit.get(unitId); return u ? asArr(u.teaches).concat(isObj(u.extension) ? asArr(u.extension.teaches) : []).map((c) => store.concept.get(c)).filter(Boolean) : []; },
      misconception: get('misconception'), experiment: get('experiment'), experiments: all('experiment'),
      item: get('item'),
      itemsFor(q) {
        const f = q || {};
        return Array.from(store.item.values()).filter((it) => (!f.unit || unitOfItem(it.id) === f.unit) && (!f.concept || asArr(it.concepts).indexOf(f.concept) >= 0));
      },
      term: get('term'), terms: all('term'), equation: get('equation'), symbols: all('symbol'),
      prerequisites, dependents, isBefore, topoOrder, resolve: (id) => resolve(id), recommendNext, isLearnerVisible,
      /** Text helpers shared with the lint tests: explicit [[term]] references, and numbers typed with more than three significant figures. */
      termRefs, longNumbers,
      /** The canonical [[term]] parser and the dimension algebra on equation statements (milestone 2.2; TrussGlossary uses them). */
      parseMarkup, checkDimensions,
    });
  }

  /** Case- and accent-insensitive form of a name, for comparisons and search. */
  function fold(v) { return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  /** Whether `sym` occurs in a statement as a whole symbol (not inside a longer one). */
  function symbolInStatement(statement, sym) {
    const esc = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^A-Za-z0-9_\u0370-\u03FF])${esc}(?![A-Za-z0-9_])`).test(statement);
  }
  function safeJson(v) { try { return JSON.stringify(v); } catch (e) { return String(v); } }
  function sharesReference(a, b) {
    const seen = new Set();
    (function walk(v) { if (v && typeof v === 'object' && !seen.has(v)) { seen.add(v); Object.keys(v).forEach((k) => walk(v[k])); } })(a);
    let shared = false;
    const seenB = new Set();
    (function walk(v) { if (shared || !v || typeof v !== 'object' || seenB.has(v)) return; if (seen.has(v)) { shared = true; return; } seenB.add(v); Object.keys(v).forEach((k) => walk(v[k])); })(b);
    return shared;
  }

  return createRegistry();
});
