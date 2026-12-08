/*!
 * glossary.js - glossary terms and equation cards for learners (global TrussGlossary), Phase 2 milestone 2.2. DOM-free.
 *
 * Term and equation logic over the curriculum registry (docs/education/educational-architecture.md §2.3, §6):
 * parsing the explicit [[term]] and [[term|text]] markup (SP9: there is no automatic term detection), linking the
 * first occurrence of each term per unit, the lint view of a unit's term usage, search and filtering, typed
 * relations, equation cards with their variables resolved to terms, units and quantity kinds, and the notation
 * registry (symbols with more than one meaning).
 *
 * The records and their validation live in the registry (curriculum.js): TrussGlossary only reads them. The
 * markup parser is the registry's own (TrussCurriculum.parseMarkup), so the lint and the page read markup the same
 * way. Text is plain text: this module returns tokens, never HTML; the page escapes and renders them.
 *
 * Visibility (SP8): a term belongs to the unit that introduces it. search({ learnerVisible: true }) returns only
 * terms whose introducing unit learners may see, so the glossary never shows draft or planned prose to a learner.
 *
 * Runs in browsers (global TrussGlossary), Node.js and JavaScriptCore, after curriculum.js and the content files.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('./curriculum.js') : undefined);
  if (!TC) throw new Error('glossary.js needs curriculum.js: load it first.');
  const api = factory(TC);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrussGlossary = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (DEFAULT_TC) {
  'use strict';

  const asArr = (v) => (Array.isArray(v) ? v : []);
  /** Case- and accent-insensitive form of a name, for search. */
  const fold = (v) => String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  /** The seal-lint codes that concern how a unit uses glossary terms and equation cards. */
  const USAGE_CODES = ['unknown-term', 'premature-term', 'markup-malformed', 'term-not-marked', 'name-term-unit', 'term-self-link',
    'premature-equation', 'term-not-named'];

  /** A glossary bound to one registry. The module exports one bound to the global TrussCurriculum; tests bind their own. */
  function bind(TC) {
    /**
     * The words shown for [[id]] markup without display text: the term's name, with its first letter in lower
     * case unless the name starts with an abbreviation ("Quantity" → "quantity", "SI unit" stays "SI unit"). A name
     * that is a proper noun ("Young's modulus") must be written [[id|Young's modulus]] (2.2 review finding E4).
     */
    function inlineName(t) {
      const n = t.term;
      return /^\p{Lu}\p{Ll}/u.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
    }

    /**
     * Parses markup into tokens: { t: 'text', v } and { t: 'term', id, v }, where v is the text to show. A term
     * the registry does not know becomes a term token with `unknown: true` and its id as text (the lint reports it).
     * Malformed markup stays as written, in the text.
     */
    function parse(text) {
      return TC.parseMarkup(text).tokens.map((tk) => {
        if (tk.t === 'text') return { t: 'text', v: tk.v };
        const rec = TC.term(tk.id);
        if (!rec) return { t: 'term', id: tk.id, v: tk.v !== null ? tk.v : tk.id, unknown: true };
        return { t: 'term', id: tk.id, v: tk.v !== null ? tk.v : inlineName(rec) };
      });
    }

    /**
     * The text blocks of a unit in display order (Guided order: objectives, then each section; an explain section
     * shows plain before formal), each { path, text }. Items and checks are presented by the assessment code and
     * are not part of the unit's running text.
     */
    function unitBlocks(unitId) {
      const u = TC.unit(unitId);
      if (!u) return [];
      const out = [];
      const add = (path, text) => { if (typeof text === 'string' && text) out.push({ path, text }); };
      asArr(u.objectives).forEach((o, i) => add(`objectives[${i}].text`, o && o.text));
      asArr(u.sections).forEach((s, i) => {
        if (!s) return;
        const p = `sections[${i}]`;
        if (s.figure) add(`${p}.figure.alt`, s.figure.alt);
        switch (s.kind) {
          case 'situation': case 'connect': case 'apply': add(`${p}.text`, s.text); break;
          case 'predict': add(`${p}.prompt`, s.prompt); break;
          case 'explore': add(`${p}.task`, s.task); break;
          case 'explain': asArr(s.plain).forEach((x, j) => add(`${p}.plain[${j}]`, x)); asArr(s.formal).forEach((x, j) => add(`${p}.formal[${j}]`, x)); break;
          case 'worked':
            add(`${p}.problem`, s.problem);
            asArr(s.assumptions).forEach((x, j) => add(`${p}.assumptions[${j}]`, x));
            add(`${p}.interpretation`, s.interpretation); add(`${p}.reasonableness`, s.reasonableness);
            break;
          case 'misconception': {
            const m = TC.misconception(s.id);
            if (m) { add(`${p}.statement`, m.statement); add(`${p}.correction`, m.correction); }
            break;
          }
          default: break;
        }
      });
      return out;
    }

    /**
     * Marks the first occurrence of each term in a unit (architecture §6.4): later occurrences render as plain text.
     * `blocks` are the unit's texts in display order (strings, or { path, text }); without them, unitBlocks(unitId)
     * is used. opts.linked is a Set of term ids already linked in this unit (for text rendered in several passes);
     * it is updated. Returns one { path, tokens } per block, with `first: true` on first-occurrence term tokens.
     */
    function linkUnitText(unitId, blocks, opts) {
      const linked = (opts && opts.linked instanceof Set) ? opts.linked : new Set();
      const list = blocks === undefined ? unitBlocks(unitId) : asArr(blocks).map((b, i) => (typeof b === 'string' ? { path: `[${i}]`, text: b } : b));
      return list.map((b) => ({
        path: b.path,
        tokens: parse(b.text).map((tk) => {
          if (tk.t !== 'term' || tk.unknown) return tk;
          const first = !linked.has(tk.id);
          if (first) linked.add(tk.id);
          return Object.assign({}, tk, { first });
        }),
      }));
    }

    /**
     * The lint findings about a unit's use of terms and equation cards: the seal lint of the registry, filtered to
     * the unit, its items, the misconceptions it refutes, the terms it introduces, the cards its formalise sections
     * show and its experiments. An empty array means the unit's markup is clean.
     */
    function usageErrors(unitId) {
      const u = TC.unit(unitId);
      if (!u) return [{ code: 'unknown-ref', where: `unit ${unitId}`, field: null, id: unitId, message: `unit ${unitId}: no such unit.` }];
      const cards = [];
      asArr(u.sections).forEach((s) => { if (s && s.kind === 'formalise') asArr(s.equations).forEach((q) => cards.push(q)); });
      const mine = (w) => w === `unit ${unitId}` || w.indexOf(`item ${unitId}.`) === 0
        || asArr(u.misconceptions).some((m) => w === `misconception ${m}`) || TC.terms().some((t) => t.introducedIn === unitId && w === `term ${t.id}`)
        || cards.some((q) => w === `equation ${q}`) || asArr(u.experiments).some((x) => w === `experiment ${x}`)
        || TC.experiments().some((x) => asArr(x.units).indexOf(unitId) >= 0 && w === `experiment ${x.id}`);
      return TC.validate().errors.filter((e) => USAGE_CODES.indexOf(e.code) >= 0 && mine(e.where));
    }

    const term = (id) => TC.term(id);

    /**
     * Searches terms by name, alias and symbol, ignoring case and accents. Ranking: exact name, exact alias, exact
     * symbol, then name or alias prefix, then substring (ties in curriculum order of the introducing unit, then id).
     * Filters: domain (of the introducing unit); metIn (a Set of unit ids the learner has reached: only terms
     * introduced there); before (a unit id: only terms introduced in it or one of its prerequisites);
     * learnerVisible (only terms whose introducing unit learners may see, SP8). Returns term records.
     */
    function search(query, opts) {
      const o = opts || {};
      const q = fold(query || '');
      const order = new Map(TC.topoOrder().map((id, i) => [id, i]));
      const rank = (t) => {
        if (!q) return 5;
        const names = [fold(t.term)], aliases = asArr(t.aliases).map(fold), sym = t.symbol ? fold(t.symbol.text) : null;
        if (names[0] === q) return 0;
        if (aliases.indexOf(q) >= 0) return 1;
        if (sym === q || fold(t.abbreviation || '') === q) return 2;
        if (names.concat(aliases).some((n) => n.indexOf(q) === 0)) return 3;
        if (names.concat(aliases).some((n) => n.indexOf(q) >= 0) || fold(t.id).indexOf(q) >= 0) return 4;
        return -1;
      };
      return TC.terms().filter((t) => {
        const u = TC.unit(t.introducedIn);
        if (o.domain && (!u || u.domain !== o.domain)) return false;
        if (o.metIn instanceof Set && !o.metIn.has(t.introducedIn)) return false;
        if (o.before && !TC.isBefore(t.introducedIn, o.before)) return false;
        if (o.learnerVisible === true && !TC.isLearnerVisible(u)) return false;
        return rank(t) >= 0;
      }).map((t) => ({ t, r: rank(t) }))
        .sort((a, b) => (a.r - b.r) || ((order.get(a.t.introducedIn) || 0) - (order.get(b.t.introducedIn) || 0)) || (a.t.id < b.t.id ? -1 : 1))
        .map((x) => x.t);
    }

    const INVERSE = { 'is-a': 'has-kind', 'part-of': 'has-part', 'contrasts-with': 'contrasts-with', 'see-also': 'see-also' };
    /** Typed relations both ways: [{ id, relation, direction: 'out' | 'in' }]. An incoming is-a is reported as has-kind, part-of as has-part. */
    function related(id) {
      const t = TC.term(id);
      if (!t) return [];
      const out = asArr(t.related).map((r) => ({ id: r.id, relation: r.relation, direction: 'out' }));
      TC.terms().forEach((o) => asArr(o.related).forEach((r) => {
        if (r.id === id && o.id !== id) out.push({ id: o.id, relation: INVERSE[r.relation] || r.relation, direction: 'in' });
      }));
      return out;
    }

    /** The SI unit, dimension and display units of a quantity kind, or null for an unknown kind. */
    function describeUnit(kind) {
      const k = TC.QUANTITY_KINDS[kind];
      return k ? { kind, si: k.si, dimension: { M: k.dim[0], L: k.dim[1], T: k.dim[2] }, display: k.display.slice() } : null;
    }

    /**
     * An equation card with its variables resolved (a new plain object): each variable gets its term record, its
     * notation record (when named) and describeUnit(kind); `terms` lists the card's distinct variable terms, and
     * `dimensions` the result of the dimension algebra on the statement. Null for an unknown card.
     */
    function equationCard(id) {
      const c = TC.equation(id);
      if (!c) return null;
      const kinds = {};
      const variables = asArr(c.variables).map((v) => {
        kinds[v.symbol] = v.kind;
        return { symbol: v.symbol, notationId: v.notationId || null, note: v.note, kind: v.kind,
          term: TC.term(v.term), notation: v.notationId ? TC.symbols().find((s) => s.id === v.notationId) || null : null, unit: describeUnit(v.kind) };
      });
      const terms = [];
      variables.forEach((v) => { if (v.term && terms.indexOf(v.term) < 0) terms.push(v.term); });
      return Object.assign({}, c, { variables, terms, introducedUnit: TC.unit(c.introducedIn), dimensions: TC.checkDimensions(c.statement, kinds) });
    }

    /** The notation records written with a symbol (for example 'N': axial force and the newton). */
    const symbolMeanings = (symbol) => TC.symbols().filter((s) => s.text === symbol);

    /** The notation table: one row per symbol text, with its meanings; `ambiguous` when there is more than one. */
    function notationTable() {
      const rows = new Map();
      TC.symbols().forEach((s) => { if (!rows.has(s.text)) rows.set(s.text, []); rows.get(s.text).push(s); });
      return Array.from(rows.keys()).sort().map((text) => ({ text, meanings: rows.get(text), ambiguous: rows.get(text).length > 1 }));
    }

    return Object.freeze({
      bind, parse, unitBlocks, linkUnitText, usageErrors, term, search, related, equationCard, symbolMeanings, notationTable, describeUnit,
    });
  }

  return bind(DEFAULT_TC);
});
