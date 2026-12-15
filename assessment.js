/*!
 * assessment.js - assessment, evidence and mastery rules (global TrussAssessment), Phase 2 milestone 2.4. DOM-free.
 *
 * Objective answer checking, deterministic item generation, assessment sittings, the attribution of evidence to
 * concepts, the concept-state and unit-status rules, and review scheduling (docs/education/educational-
 * architecture.md §2.5, §9). The decisions behind them: evidence-based completion and mastery (DEC-08), with
 * provisional, configurable thresholds (DEC-10, DEFAULT_CONFIG below); mastery rules here, storage in lessons.js
 * (SP2, milestone 2.5); a phone route for every check slot (SP7, `phoneAlternative`).
 *
 * What this module is not:
 *   - It stores nothing. Every function takes a progress record (the version 2 shape of architecture §10.2) and
 *     returns a NEW record; the input is never mutated. lessons.js reads and writes it (milestone 2.5).
 *   - It has no clock and no randomness of its own: `now` (epoch ms) and every seed are parameters, chosen by the
 *     page. There is no Math.random, no Date and no shared mutable state anywhere in this file.
 *   - It never touches the DOM, and never decides how a result is shown.
 *
 * Additions to the architecture's API, all documented in architecture §9 (revision 7):
 *   - check(item, params, answer, config, ctx): the optional fifth argument is the content ctx of §3.4 (at least
 *     { TP } for items whose answers come from TrussPhysics); check adds `params` and `near` to it.
 *   - sitting slots also keep the first submission's `hints`, `signature` and `misconception`, because the
 *     dependent evidence of §9.4.3 is evaluated from the slots when the sitting closes;
 *   - helpers: config(overrides), requiredLevel(unit, concept, config, { extension }), optionOrder(item, seed),
 *     prompt(item, params), sittingView(progress, sittingId) and lintItems(curriculum, ctx, options).
 *
 * Runs in browsers (global TrussAssessment), Node.js and JavaScriptCore, after curriculum.js.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('./curriculum.js') : undefined);
  if (!TC || !TC.QUANTITY_KINDS) throw new Error('assessment.js needs curriculum.js: load it first.');
  const api = factory(TC);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrussAssessment = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (TC) {
  'use strict';

  const QUANTITY_KINDS = TC.QUANTITY_KINDS;
  const DAY_MS = 86400000;

  /** Concept states, in order: a state never moves backwards (§9.5). */
  const STATES = Object.freeze(['not-started', 'introduced', 'practised', 'demonstrated', 'mastered']);
  const UNIT_STATUSES = Object.freeze(['not-started', 'in-progress', 'complete', 'completed-v1', 'tested-out', 'skipped']);
  /** Sitting kinds (§9.4.1) and the evidence source (`via`) of the answers given in each. */
  const KINDS = Object.freeze(['check', 'test-out', 'extension-check', 'legacy-check']);
  const VIA_OF_KIND = Object.freeze({ check: 'unit', 'test-out': 'test-out', 'extension-check': 'unit', 'legacy-check': 'legacy' });
  /** Evidence sources (§9.4.4). */
  const VIA = Object.freeze(['unit', 'test-out', 'review', 'dependent', 'practice', 'prediction', 'legacy', 'v1']);
  /** The sources an answer outside a sitting may have. `dependent` records come only from closeSitting; `v1` facts only from the progress merge (milestone 2.5). */
  const OUTSIDE_VIA = Object.freeze(['practice', 'review', 'prediction', 'legacy']);
  /** The sources whose misconception tag may set the needs-reinforcement flag (§9.4.4, §9.5): not prediction, legacy or v1. */
  const FLAG_VIA = Object.freeze(['unit', 'test-out', 'review', 'dependent', 'practice']);
  /** Item types that never appear in a sitting and give no demonstration evidence (§9.1). */
  const NOT_IN_SITTING = Object.freeze(['prediction', 'explain']);
  /** The powers of ten recognised as unit slips (§9.2). */
  const UNIT_POWERS = Object.freeze([3, -3, 6, -6, 9, -9, 12, -12]);
  const DIRECTIONS = Object.freeze(['up', 'down', 'left', 'right', 'along', 'any']);

  /**
   * The provisional thresholds (DEC-10) and the other rule parameters (architecture §9.5). Every rule reads its
   * value from the config it is given, never from a constant: config(overrides) merges and validates overrides.
   */
  const DEFAULT_CONFIG = Object.freeze({
    profile: 'provisional-2026-11',
    practisedMinAttempts: 3,               // DEC-10
    demonstratedMinShare: 0.8,             // DEC-10
    demonstratedMinLevel: 3,               // DEC-10: at least one correct slot of this level or higher (see requiredLevel)
    masteryMinDelayDays: 3,                // blueprint §10.1 (provisional with DEC-10)
    reviewIntervalsDays: Object.freeze([1, 3, 7, 21]), // DEC-10
    reinforceAfterFailures: 2,
    clearAfterCorrect: 2,
    maxAttemptsKept: 8,
    maxClosedSittingsKept: 1,              // per unit and sitting kind (§9.4.1)
    numericRel: 0.01, numericAbsShare: 0.001,
  });

  /* ---------------------------------------------------------------------
   * Small helpers
   * --------------------------------------------------------------------- */
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = (v) => typeof v === 'string' && v.trim() !== '';
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
  const asArr = (v) => (Array.isArray(v) ? v : []);
  const rank = (s) => STATES.indexOf(s);
  const unitOfItem = (id) => String(id).split('.')[0];
  const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

  function needNow(now) {
    if (!isNum(now)) throw new TypeError(`now must be a time in epoch milliseconds, supplied by the caller (got ${String(now)}).`);
    return now;
  }
  function needSeed(seed, name) {
    if (typeof seed !== 'number' || !Number.isSafeInteger(seed)) throw new TypeError(`${name || 'seed'} must be a safe integer (got ${String(seed)}).`);
    return seed;
  }
  function needCurriculum(cur) {
    if (!cur || typeof cur.unit !== 'function' || typeof cur.item !== 'function' || typeof cur.concept !== 'function' || typeof cur.misconception !== 'function') {
      throw new TypeError('curriculum must be a TrussCurriculum registry (unit, item, concept and misconception queries).');
    }
    return cur;
  }
  function needItem(item) {
    if (!isObj(item) || !isStr(item.id) || !isStr(item.type)) throw new TypeError('item must be an item record with id and type.');
    return item;
  }

  /**
   * The rule parameters: DEFAULT_CONFIG with the given overrides, validated. An unknown key is an error (a typo
   * would otherwise silently keep a default). Returns a frozen object.
   */
  function config(overrides) {
    if (overrides === undefined || overrides === null || overrides === DEFAULT_CONFIG) return DEFAULT_CONFIG;
    if (!isObj(overrides)) throw new TypeError('config must be an object of DEFAULT_CONFIG overrides.');
    Object.keys(overrides).forEach((k) => { if (!Object.prototype.hasOwnProperty.call(DEFAULT_CONFIG, k)) throw new RangeError(`unknown config key "${k}".`); });
    const c = Object.assign({}, DEFAULT_CONFIG, overrides);
    const bad = (k, msg) => { throw new RangeError(`config.${k} ${msg} (got ${JSON.stringify(c[k])}).`); };
    if (!isStr(c.profile)) bad('profile', 'must be a non-empty string');
    ['practisedMinAttempts', 'reinforceAfterFailures', 'clearAfterCorrect', 'maxAttemptsKept'].forEach((k) => { if (!isInt(c[k]) || c[k] < 1) bad(k, 'must be an integer ≥ 1'); });
    if (!isInt(c.maxClosedSittingsKept) || c.maxClosedSittingsKept < 0) bad('maxClosedSittingsKept', 'must be an integer ≥ 0');
    if (!isNum(c.demonstratedMinShare) || c.demonstratedMinShare <= 0 || c.demonstratedMinShare > 1) bad('demonstratedMinShare', 'must be a number in (0, 1]');
    if (!isInt(c.demonstratedMinLevel) || c.demonstratedMinLevel < 1 || c.demonstratedMinLevel > 4) bad('demonstratedMinLevel', 'must be an integer 1–4');
    if (!isNum(c.masteryMinDelayDays) || c.masteryMinDelayDays < 0) bad('masteryMinDelayDays', 'must be a number ≥ 0');
    if (!Array.isArray(c.reviewIntervalsDays) || !c.reviewIntervalsDays.length || !c.reviewIntervalsDays.every((d) => isNum(d) && d > 0)) bad('reviewIntervalsDays', 'must be a non-empty array of positive numbers of days');
    ['numericRel', 'numericAbsShare'].forEach((k) => { if (!isNum(c[k]) || c[k] < 0) bad(k, 'must be a number ≥ 0'); });
    if (c.maxAttemptsKept < Math.max(c.practisedMinAttempts, c.reinforceAfterFailures, c.clearAfterCorrect)) {
      // Kept from 2.4. practised is read from the kept attempts; since milestone 2.5 the runs of §9.5 are stored
      // counters (ConceptProgress.runs, review E3), so trimming no longer hides an earlier review or dependent record.
      bad('maxAttemptsKept', 'must be at least practisedMinAttempts, reinforceAfterFailures and clearAfterCorrect, or those thresholds could never be reached from the kept attempts');
    }
    c.reviewIntervalsDays = Object.freeze(c.reviewIntervalsDays.slice());
    return Object.freeze(c);
  }

  /* =====================================================================
   * 1. Seeded generation (§9.3)
   * ===================================================================== */

  /**
   * A deterministic generator (mulberry32: 32-bit state, period 2³²). Each call creates its own state, so two
   * generators never share anything. The seed is any safe integer, taken modulo 2³² (so -1 and 4294967295 give the
   * same sequence); anything else throws. next() is in [0, 1); int(a, b) is an integer in [a, b], both inclusive;
   * pick(array) is one element; shuffle(array) is a new array (the input is not changed).
   */
  function rng(seed) {
    needSeed(seed);
    let a = seed >>> 0;
    function next() {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function int(lo, hi) {
      if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || lo > hi) throw new RangeError(`int(a, b) needs integers with a ≤ b (got ${lo}, ${hi}).`);
      if (hi - lo >= 4294967296) throw new RangeError('int(a, b) supports at most 2³² values.');
      return lo + Math.floor(next() * (hi - lo + 1));
    }
    function pick(array) {
      if (!Array.isArray(array) || array.length === 0) throw new RangeError('pick(array) needs a non-empty array.');
      return array[Math.floor(next() * array.length)];
    }
    function shuffle(array) {
      if (!Array.isArray(array)) throw new TypeError('shuffle(array) needs an array.');
      const out = array.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out;
    }
    return Object.freeze({ seed, next, int, pick, shuffle });
  }

  /** A second, independent seed derived from a seed and a salt (a bijection of the seed for a fixed salt). */
  function deriveSeed(seed, salt) {
    let h = ((seed >>> 0) ^ 0x811C9DC5) >>> 0;
    for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B) >>> 0;
    h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  /** Whether generated parameters are plain data: finite numbers, strings, booleans, and arrays or objects of them. */
  function plainParams(v, depth) {
    if (depth > 6) return false;
    if (typeof v === 'string' || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v);
    if (Array.isArray(v)) return v.every((x) => plainParams(x, depth + 1));
    if (isObj(v) && Object.getPrototypeOf(v) === Object.prototype) return Object.keys(v).every((k) => plainParams(v[k], depth + 1));
    return false;
  }

  /**
   * The parameters of one instance of an item: item.generate(rng(seed)), or {} for a fixed item. The same item and
   * seed always give the same parameters, which is why the seed is stored with every attempt and slot (§9.3).
   * Throws if the generator returns anything but plain, finite data.
   */
  function generate(item, seed) {
    needItem(item);
    if (item.generate === undefined) return {};
    needSeed(seed);
    if (typeof item.generate !== 'function') throw new TypeError(`item ${item.id}: generate must be a function (rng) => params.`);
    const p = item.generate(rng(seed));
    if (!isObj(p) || !plainParams(p, 0)) throw new TypeError(`item ${item.id}: the generator must return an object of finite numbers, strings and booleans (seed ${seed}).`);
    return plain(p);
  }

  /** The prompt tokens of an item instance: Text strings and { q: Quantity } objects (§9.1). */
  function prompt(item, params) {
    needItem(item);
    return typeof item.prompt === 'function' ? item.prompt(params || {}) : item.prompt;
  }

  /**
   * The order in which to present an item's options (choice, multi-choice, prediction) or steps (order), as ids:
   * shuffled with the instance seed, on a stream independent of the generator's (§9.4.1: a new sitting presents
   * the options in a new order). With no seed, the authored order. null for other types.
   */
  function optionOrder(item, seed) {
    needItem(item);
    const list = item.type === 'order' ? asArr(item.steps) : asArr(item.options);
    if (!list.length || ['choice', 'multi-choice', 'prediction', 'order'].indexOf(item.type) < 0) return null;
    const ids = list.map((o) => o.id);
    if (seed === undefined || seed === null) return ids;
    needSeed(seed);
    return rng(deriveSeed(seed, 'order')).shuffle(ids);
  }

  /* =====================================================================
   * 2. Checking (§9.2)
   *    check() returns a verdict { type, valid, scored, ok, … }. An answer that cannot be read (missing, not a
   *    number, an unknown option) gives valid: false with `invalid` naming why: it is not a submission and must
   *    not be recorded. ok is a boolean for every scored type, null for `explain`.
   * ===================================================================== */
  const NUMBER_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

  /** The content ctx of §3.4 with this instance's params and the item's tolerance rule as near(a, b). */
  function itemCtx(base, params, tol) {
    const ctx = Object.assign({}, isObj(base) ? base : {}, { params });
    ctx.near = (a, b) => isNum(a) && isNum(b) && Math.abs(a - b) <= Math.max(tol.rel * Math.abs(b), tol.absShare * tol.ref);
    return ctx;
  }
  function toleranceOf(key, cfg) {
    const t = isObj(key.tolerance) ? key.tolerance : {};
    return { rel: isNum(t.rel) ? t.rel : cfg.numericRel, absShare: isNum(t.absShare) ? t.absShare : cfg.numericAbsShare, ref: 0 };
  }

  /** The factor from a unit to the SI unit of a quantity kind, through ctx.TP for anything but the SI unit itself. */
  function toSiFactor(unitText, kind, ctx) {
    const k = QUANTITY_KINDS[kind];
    if (!k) throw new RangeError(`unknown quantity kind ${kind}.`);
    if (unitText === k.si) return 1;
    if (!ctx || !ctx.TP || !ctx.TP.units || typeof ctx.TP.units.factor !== 'function') {
      throw new Error(`converting ${unitText} to ${k.si || 'the SI unit'} needs TrussPhysics in ctx (ctx.TP).`);
    }
    return ctx.TP.units.factor(unitText, k.si);
  }

  /**
   * Reads a numeric answer given in the display unit (a number or a number written as text), or as
   * { value, unit } in another unit of the same kind. Returns { value } in SI, or { invalid, message }.
   */
  function readNumber(answer, unit, ctx) {
    if (answer === undefined || answer === null || (typeof answer === 'string' && answer.trim() === '')) return { invalid: 'missing', message: 'no answer was given.' };
    let v = answer, u = unit.display;
    if (isObj(answer)) {
      v = answer.value;
      if (answer.unit !== undefined) {
        if (typeof answer.unit !== 'string') return { invalid: 'unit', message: 'the unit must be text.' };
        u = answer.unit;
      }
    }
    if (typeof v === 'string') {
      const s = v.trim();
      if (s === '') return { invalid: 'missing', message: 'no answer was given.' };
      if (!NUMBER_TEXT.test(s)) return { invalid: 'not-a-number', message: `"${s}" is not a number.` };
      v = Number(s);
    }
    if (typeof v !== 'number' || Number.isNaN(v)) return { invalid: 'not-a-number', message: 'the answer is not a number.' };
    if (!Number.isFinite(v)) return { invalid: 'not-finite', message: 'the answer is not a finite number.' };
    let f;
    try { f = toSiFactor(u, unit.kind, ctx); } catch (e) {
      if (u !== unit.display) return { invalid: 'unit', message: `the unit ${u} cannot be converted to ${unit.display}: ${e && e.message ? e.message : e}` };
      throw e;
    }
    return { value: v * f, unit: u };
  }

  /**
   * The numeric rule of §9.2 for an item or a completion blank `key` ({ answer, ref?, tolerance?, sign, unit }):
   * correct if |a − c| ≤ max(rel·|c|, absShare·ref), with a and c in SI. ref is key.ref(params, ctx) or, when
   * absent, |c| (which must then be non-zero: an answer that can be zero declares ref, which the lint checks).
   * sign 'signed': ok is exactly that rule, and the verdict also reports the size and the sign separately (sizeOk,
   * signOk), so a right size with the wrong sign is wrong and gets its own feedback. Inside the zero band
   * (|c| ≤ tolerance) the sign carries no meaning: signOk is null and sizeOk equals ok. sign 'magnitude': only the
   * size is judged, ||a| − |c|| ≤ tolerance (the prompt asks for a size); signOk is null.
   */
  function numericCore(key, params, answer, cfg, baseCtx) {
    const tol = toleranceOf(key, cfg);
    const ctx = itemCtx(baseCtx, params, tol);
    const read = readNumber(answer, key.unit, ctx);
    if (read.invalid) return { valid: false, invalid: read.invalid, message: read.message };
    const cr = key.answer(params, ctx);
    if (!isObj(cr) || !isNum(cr.value)) throw new Error(`the answer function of ${key.id} did not return a finite { value, kind }.`);
    if (cr.kind !== key.unit.kind) throw new Error(`the answer of ${key.id} has kind ${cr.kind}, but the learner answers a ${key.unit.kind}.`);
    const c = cr.value;
    tol.ref = typeof key.ref === 'function' ? key.ref(params, ctx) : Math.abs(c);
    if (!isNum(tol.ref) || tol.ref < 0) throw new Error(`the reference magnitude of ${key.id} is not a finite number ≥ 0.`);
    const t = Math.max(tol.rel * Math.abs(c), tol.absShare * tol.ref);
    const a = read.value;
    let sizeOk = Math.abs(Math.abs(a) - Math.abs(c)) <= t;
    let signOk = null, ok;
    if (key.sign === 'signed') {
      ok = Math.abs(a - c) <= t;
      if (Math.abs(c) <= t) sizeOk = ok; // zero band: no sign to judge
      else signOk = Math.sign(a) === Math.sign(c); // here ok === sizeOk && signOk
    } else ok = sizeOk;
    const v = { valid: true, ok, sizeOk, signOk, value: a, expected: c, tolerance: t, ref: tol.ref };
    // Unit slips (§9.2): only after an incorrect verdict, and only when |c| carries a meaningful ratio. The ratio
    // a/c is compared with 10^k using the relative tolerance only: the absolute floor absShare·ref exists to accept
    // answers near zero, and scaled by 10^k it would make almost any wrong answer near the zero band look like a slip.
    if (!ok && Math.abs(c) > tol.absShare * tol.ref) {
      for (let i = 0; i < UNIT_POWERS.length; i++) {
        const k = UNIT_POWERS[i], s = Math.pow(10, k);
        if (Math.abs(Math.abs(a) - Math.abs(c) * s) <= tol.rel * Math.abs(c) * s) {
          v.unitSuspect = k;
          v.likelyUnit = likelyUnit(read.unit, key.unit.kind, k, ctx);
          break;
        }
      }
    }
    return { verdict: v, ctx, a };
  }
  /** The display unit of the kind in which the correct value reads as the learner's number (k: answer = 10^k·correct). */
  function likelyUnit(answeredIn, kind, k, ctx) {
    if (!ctx || !ctx.TP || !ctx.TP.units || typeof ctx.TP.units.factor !== 'function') return null;
    const target = Math.pow(10, k);
    const cand = asArr(QUANTITY_KINDS[kind] && QUANTITY_KINDS[kind].display).filter((d) => d !== answeredIn);
    for (let i = 0; i < cand.length; i++) {
      try { if (Math.abs(ctx.TP.units.factor(answeredIn, cand[i]) / target - 1) < 1e-9) return cand[i]; } catch (e) { /* not convertible: try the next */ }
    }
    return null;
  }

  function invalid(type, code, message) { return { type, valid: false, scored: type !== 'explain', ok: false, invalid: code, message }; }
  function generalFeedback(item, ok) { return isObj(item.feedback) ? (ok ? item.feedback.correct : item.feedback.incorrect) : undefined; }

  /**
   * Checks one answer to one item instance. `params` are the instance's parameters (generate(item, seed)). The
   * answer is, by type: numeric, a number in item.unit.display (or text, or { value, unit }); choice and
   * prediction, an option id (a numeric prediction: a number in SI); multi-choice, an array of option ids; order,
   * an array of step ids; diagram, an array of forces { on, kind, direction, at? }; model-task, { model, result };
   * completion, { [blankId]: number }; explain, anything (never scored).
   *
   * Inside a check, test-out or extension-check sitting the page must not show this verdict until the sitting
   * closes (§9.4.1); sittingView() returns only what may be shown.
   */
  function check(item, params, answer, cfgIn, ctx) {
    needItem(item);
    const cfg = config(cfgIn);
    const P = isObj(params) ? params : {};
    const type = item.type;
    switch (type) {
      case 'numeric': {
        const r = numericCore(item, P, answer, cfg, ctx);
        if (!r.verdict) return Object.assign(invalid(type, r.invalid, r.message));
        const v = Object.assign({ type, scored: true }, r.verdict);
        if (!v.ok) {
          const sigs = asArr(item.signatures);
          for (let i = 0; i < sigs.length; i++) {
            if (sigs[i].when(P, r.a, r.ctx)) {
              v.signature = sigs[i].id;
              if (sigs[i].concept) v.concept = sigs[i].concept;
              if (sigs[i].misconception) v.misconception = sigs[i].misconception;
              v.feedback = sigs[i].feedback;
              break;
            }
          }
        }
        if (v.feedback === undefined) v.feedback = generalFeedback(item, v.ok);
        return v;
      }
      case 'completion': {
        if (!isObj(answer)) return invalid(type, 'missing', 'no answer was given.');
        const blanks = {};
        let valid = true, ok = true;
        asArr(item.blanks).forEach((b) => {
          const r = numericCore(Object.assign({ id: `${item.id}#${b.id}` }, b), P, answer[b.id], cfg, ctx);
          if (!r.verdict) { valid = false; blanks[b.id] = { valid: false, invalid: r.invalid, message: r.message }; return; }
          blanks[b.id] = r.verdict;
          ok = ok && r.verdict.ok;
        });
        if (!valid) return Object.assign(invalid(type, 'missing', 'every blank needs a number.'), { blanks });
        return { type, valid: true, scored: true, ok, blanks, feedback: generalFeedback(item, ok) };
      }
      case 'choice': {
        const o = typeof answer === 'string' ? asArr(item.options).find((x) => x.id === answer) : undefined;
        if (answer === undefined || answer === null || answer === '') return invalid(type, 'missing', 'no option was chosen.');
        if (!o) return invalid(type, 'unknown-option', `${String(answer)} is not an option of ${item.id}.`);
        const ok = o.correct === true;
        const v = { type, valid: true, scored: true, ok, chosen: o.id };
        if (!ok && o.misconception) v.misconception = o.misconception;
        v.feedback = (!ok && o.feedback) || generalFeedback(item, ok);
        return v;
      }
      case 'multi-choice': {
        if (!Array.isArray(answer) || answer.length === 0) return invalid(type, 'missing', 'no option was chosen.');
        const opts = asArr(item.options), ids = opts.map((o) => o.id);
        if (answer.some((a) => ids.indexOf(a) < 0) || new Set(answer).size !== answer.length) return invalid(type, 'unknown-option', 'the answer must list distinct options of the item.');
        const chosen = new Set(answer);
        const missing = opts.filter((o) => o.correct === true && !chosen.has(o.id)).map((o) => o.id);
        const extra = opts.filter((o) => o.correct !== true && chosen.has(o.id));
        const ok = missing.length === 0 && extra.length === 0;
        const v = { type, valid: true, scored: true, ok, missing, extra: extra.map((o) => o.id) };
        const tagged = extra.find((o) => o.misconception);
        if (tagged) { v.misconception = tagged.misconception; v.feedback = tagged.feedback; }
        if (v.feedback === undefined) v.feedback = generalFeedback(item, ok);
        return v;
      }
      case 'order': {
        const steps = asArr(item.steps).map((s) => s.id);
        if (!Array.isArray(answer) || answer.length === 0) return invalid(type, 'missing', 'no order was given.');
        if (answer.length !== steps.length || new Set(answer).size !== answer.length || answer.some((a) => steps.indexOf(a) < 0)) return invalid(type, 'not-a-permutation', 'the answer must list every step exactly once.');
        const positions = answer.map((id, i) => ({ id, ok: id === steps[i] }));
        const ok = positions.every((x) => x.ok);
        return { type, valid: true, scored: true, ok, positions, feedback: generalFeedback(item, ok) };
      }
      case 'diagram': {
        if (!Array.isArray(answer)) return invalid(type, 'missing', 'no diagram was given.');
        const okForce = (f) => isObj(f) && isStr(f.on) && isStr(f.kind) && DIRECTIONS.indexOf(f.direction) >= 0;
        if (!answer.every(okForce)) return invalid(type, 'malformed', `every force is { on, kind, direction (${DIRECTIONS.join(', ')}), at? }.`);
        const keyOf = (f) => `${f.on}|${f.kind}|${f.at === undefined || f.at === null ? '' : f.at}`;
        const pool = answer.slice();
        const missing = [], wrongDirection = [];
        asArr(item.diagram).forEach((e) => {
          const i = pool.findIndex((f) => keyOf(f) === keyOf(e));
          if (i < 0) { missing.push(plain(e)); return; }
          const f = pool.splice(i, 1)[0];
          if (e.direction !== 'any' && f.direction !== e.direction) wrongDirection.push({ expected: plain(e), given: plain(f) });
        });
        const ok = missing.length === 0 && pool.length === 0 && wrongDirection.length === 0;
        return { type, valid: true, scored: true, ok, missing, extra: plain(pool), wrongDirection, feedback: generalFeedback(item, ok) };
      }
      case 'model-task': {
        if (!isObj(answer) || answer.model === undefined) return invalid(type, 'missing', 'the answer is the visible model and its result.');
        const criteria = asArr(item.criteria).map((c) => {
          let pass = false;
          try { pass = c.test(answer.model, answer.result) === true; } catch (e) { pass = false; }
          return { id: c.id, ok: pass };
        });
        const ok = criteria.length > 0 && criteria.every((c) => c.ok);
        return { type, valid: true, scored: true, ok, criteria, feedback: generalFeedback(item, ok) };
      }
      case 'prediction': {
        const fullCtx = itemCtx(ctx, P, { rel: cfg.numericRel, absShare: cfg.numericAbsShare, ref: 0 });
        const observed = typeof item.outcome === 'function' ? item.outcome(P, fullCtx) : item.outcome;
        if (asArr(item.options).length) {
          if (answer === undefined || answer === null || answer === '') return invalid(type, 'missing', 'no prediction was chosen.');
          if (!asArr(item.options).some((o) => o.id === answer)) return invalid(type, 'unknown-option', `${String(answer)} is not an option of ${item.id}.`);
          if (!asArr(item.options).some((o) => o.id === observed)) throw new Error(`the outcome of ${item.id} is not one of its options.`);
          return { type, valid: true, scored: true, ok: answer === observed, chosen: answer, observed, practiceOnly: true };
        }
        if (!isObj(observed) || !isNum(observed.value)) throw new Error(`the outcome of ${item.id} is not { value, kind }.`);
        const read = readNumber(answer, { kind: observed.kind, display: QUANTITY_KINDS[observed.kind] ? QUANTITY_KINDS[observed.kind].si : '' }, ctx);
        if (read.invalid) return invalid(type, read.invalid, read.message);
        const t = Math.max(cfg.numericRel, cfg.numericAbsShare) * Math.abs(observed.value);
        return { type, valid: true, scored: true, ok: Math.abs(read.value - observed.value) <= t, value: read.value, observed: observed.value, practiceOnly: true };
      }
      case 'explain':
        return { type, valid: true, scored: false, ok: null, expert: item.expert };
      default:
        throw new RangeError(`item ${item.id} has the unknown type ${type}.`);
    }
  }

  /* =====================================================================
   * 3. Progress records and concept rules (§9.4.2–§9.6, §10.2)
   * ===================================================================== */

  /** A deep copy of a progress record (plain JSON), with the collections this module writes. Unknown fields are kept. */
  function copyProgress(progress) {
    if (progress === undefined || progress === null) return { units: {}, concepts: {}, sittings: {}, sittingCounters: {} };
    if (!isObj(progress)) throw new TypeError('progress must be a progress record (an object).');
    const p = plain(progress);
    ['units', 'concepts', 'sittings', 'sittingCounters'].forEach((k) => {
      if (p[k] === undefined) p[k] = {};
      else if (!isObj(p[k])) throw new TypeError(`progress.${k} must be an object.`);
    });
    return p;
  }
  function ensureConcept(p, c) {
    if (!isObj(p.concepts[c])) p.concepts[c] = { state: 'not-started', reinforce: false, runs: { fail: 0, ok: 0 }, introducedAt: null, demonstratedAt: null, masteredAt: null, attempts: [] };
    const cp = p.concepts[c];
    if (rank(cp.state) < 0) throw new RangeError(`concept ${c} has the unknown state ${cp.state}.`);
    if (!Array.isArray(cp.attempts)) cp.attempts = [];
    if (typeof cp.reinforce !== 'boolean') cp.reinforce = false;
    return cp;
  }
  /** Whether misconception m belongs to concept c (the concept lists it, or the misconception lists the concept). */
  function belongs(cur, m, c) {
    if (!m) return false;
    const cr = cur.concept(c), mr = cur.misconception(m);
    return !!((cr && asArr(cr.misconceptions).indexOf(m) >= 0) || (mr && asArr(mr.concepts).indexOf(c) >= 0));
  }
  /** Whether a wrong answer's signature or misconception names concept c (§9.4.3). */
  function namesConcept(cur, item, signature, misconception, c) {
    if (signature) {
      const sg = asArr(item.signatures).find((s) => s.id === signature);
      if (sg && sg.concept === c) return true;
    }
    return belongs(cur, misconception, c);
  }

  /*
   * Stored reinforcement run counters, ConceptProgress.runs = { fail, ok } (maintainer decision on review E3 of
   * milestone 2.4, 2026-12-07; architecture §9.5; implemented in milestone 2.5). In 2.4 the runs were read from the
   * kept attempts, which every source shares and which are trimmed to maxAttemptsKept, so many practice records
   * between two review records could hide the earlier one. The counters are updated once per record added (addRecord,
   * from recordAttempt, closeSitting and recordV1Fact), and never by reading, saving, normalising or merging.
   *   - A qualifying record is a review or dependent record with first: true, on a demonstrated or mastered concept,
   *     at or after demonstratedAt.
   *   - fail: qualifying records with ok: false in a row; a correct qualifying record (final hint or not) resets it.
   *   - ok: qualifying records with ok: true and no final hint in a row; a failed qualifying record, a correct one with
   *     the final hint, or a misconception tag of the concept from a source that may set the flag (FLAG_VIA) resets it.
   *   - Records of other sources neither count nor reset (apart from the misconception tag). v1 records never qualify.
   * The counters are internal: never shown to learners, and not a streak (blueprint §9.6).
   */
  const validRuns = (r) => isObj(r) && isInt(r.fail) && r.fail >= 0 && isInt(r.ok) && r.ok >= 0;
  const heldAt = (cp, at) => rank(cp.state) >= rank('demonstrated') && isNum(cp.demonstratedAt) && isNum(at) && at >= cp.demonstratedAt;
  /** The counters after one record `r` on concept c (whose progress is cp). Returns a new { fail, ok }. */
  function stepRuns(runs, r, cp, c, cur) {
    let fail = runs.fail, ok = runs.ok;
    if (!heldAt(cp, r.at)) return { fail, ok };
    if ((r.via === 'review' || r.via === 'dependent') && r.first === true) {
      if (!r.ok) { fail++; ok = 0; } else if (!r.finalHint) { ok++; fail = 0; } else { fail = 0; ok = 0; }
    }
    if (r.misconception && FLAG_VIA.indexOf(r.via) >= 0 && cur && belongs(cur, r.misconception, c)) ok = 0;
    return { fail, ok };
  }
  /**
   * The run counters of a concept record that has none (a record written before milestone 2.5), derived once from its
   * kept attempts, oldest first, by the same step as addRecord. This is the reading 2.4 made of the kept attempts, so
   * an old record keeps the behaviour it had; from then on the stored counters are updated, never re-derived.
   * lessons.js (normaliseProgressV2) calls it for stored records without counters. Returns { fail, ok }.
   */
  function deriveRuns(conceptProgress, conceptId, curriculum) {
    const cp = conceptProgress;
    if (!isObj(cp)) throw new TypeError('conceptProgress must be a ConceptProgress record.');
    let runs = { fail: 0, ok: 0 };
    asArr(cp.attempts).forEach((r) => { if (isObj(r)) runs = stepRuns(runs, r, cp, conceptId, curriculum); });
    return runs;
  }

  /** Review step after a review record (§9.6): correct → next step; wrong → back one (minimum 0); due from this review. */
  function schedule(cp, rec, cfg) {
    const n = cfg.reviewIntervalsDays.length;
    const r = isObj(cp.review) ? cp.review : (cp.review = { step: 0, lastReviewAt: cp.demonstratedAt, due: null });
    let step = isInt(r.step) && r.step >= 0 ? Math.min(r.step, n) : 0;
    if (rec.ok && !rec.finalHint) step = Math.min(step + 1, n);
    else if (!rec.ok) step = Math.max(0, step - 1);
    r.step = step;
    r.lastReviewAt = rec.at;
    r.due = step < n ? rec.at + cfg.reviewIntervalsDays[step] * DAY_MS : null;
  }

  /**
   * Adds one attempt record to concept c and applies the transitions it can cause (§9.4.3, §9.4.4, §9.5, §9.6):
   * practised; on a held concept, the needs-reinforcement flag (misconception tag, failures in a row), clearing
   * it, the review step (review records) and mastery (a mastery-eligible record). Demonstration is never set here:
   * only a completed sitting does that (closeSitting).
   */
  function addRecord(p, c, rec, cur, cfg) {
    const cp = ensureConcept(p, c);
    if (!validRuns(cp.runs)) cp.runs = deriveRuns(cp, c, cur); // a record from before milestone 2.5: derived once (§9.5)
    cp.attempts.push(rec);
    if (rank(cp.state) < rank('practised') && cp.attempts.length >= cfg.practisedMinAttempts) cp.state = 'practised';
    const held = heldAt(cp, rec.at);
    if (held) {
      cp.runs = stepRuns(cp.runs, rec, cp, c, cur);
      if (rec.misconception && FLAG_VIA.indexOf(rec.via) >= 0 && belongs(cur, rec.misconception, c)) cp.reinforce = true;
      if ((rec.via === 'review' || rec.via === 'dependent') && rec.first) {
        const positive = rec.ok && !rec.finalHint;
        if (rec.via === 'review') schedule(cp, rec, cfg);
        const runs = cp.runs;
        if (!rec.ok && runs.fail >= cfg.reinforceAfterFailures) cp.reinforce = true;
        if (positive && cp.reinforce && runs.ok >= cfg.clearAfterCorrect) cp.reinforce = false;
        if (positive && cp.state === 'demonstrated' && rec.at - cp.demonstratedAt >= cfg.masteryMinDelayDays * DAY_MS) {
          cp.state = 'mastered';
          cp.masteredAt = rec.at;
        }
      }
    }
    if (cp.attempts.length > cfg.maxAttemptsKept) cp.attempts = cp.attempts.slice(cp.attempts.length - cfg.maxAttemptsKept);
  }

  function demonstrate(cp, sittingId, now, cfg) {
    if (rank(cp.state) >= rank('demonstrated')) return false;
    cp.state = 'demonstrated';
    cp.demonstratedAt = now;
    cp.demonstratedIn = sittingId;
    cp.review = { step: 0, lastReviewAt: now, due: now + cfg.reviewIntervalsDays[0] * DAY_MS };
    return true;
  }

  /**
   * The level a concept's correct slot must reach for demonstration (§9.5): min(demonstratedMinLevel, highest level
   * of an objective for the concept in the unit that teaches it), so a recognition-level concept is not held to a
   * multi-step item. Objectives of the extension part count for an extension check only.
   */
  function requiredLevel(unit, conceptId, cfgIn, opts) {
    const cfg = config(cfgIn);
    const ext = !!(opts && opts.extension);
    const levels = asArr(unit && unit.objectives)
      .filter((o) => isObj(o) && asArr(o.concepts).indexOf(conceptId) >= 0 && ((o.part === 'extension') === ext))
      .map((o) => o.level).filter(isInt);
    return levels.length ? Math.min(cfg.demonstratedMinLevel, Math.max.apply(null, levels)) : cfg.demonstratedMinLevel;
  }

  /** Marks concepts introduced (the page reports that the section teaching them was opened, §9.5). */
  function recordIntroduced(progress, conceptIds, now) {
    needNow(now);
    if (!Array.isArray(conceptIds) || !conceptIds.every(isStr)) throw new TypeError('conceptIds must be an array of concept ids.');
    const p = copyProgress(progress);
    conceptIds.forEach((c) => {
      const cp = ensureConcept(p, c);
      if (cp.state === 'not-started') cp.state = 'introduced';
      if (cp.introducedAt === null || cp.introducedAt === undefined) cp.introducedAt = now;
    });
    return p;
  }

  /**
   * The evidence of one fact merged from version 1 progress (architecture §10.4; milestone 2.5): one record per
   * tagged concept, { item, sittingId: null, at: now, seed: null, ok: true, first: false, hints: 0, finalHint: false,
   * level: 1, via: 'v1' } (v1 stores no times, no seeds and no wrong clicks; it recorded a correct click after any
   * number of wrong ones, E5). Only lessons.js mergeV1 calls it, once per fact it absorbs. `fact` is { item, concepts },
   * with `item` the v1 exercise or challenge id. Such records count towards practised only (§9.4.4): they never
   * demonstrate, master, set or clear needs reinforcement, and never change the run counters. Returns new progress.
   */
  function recordV1Fact(progress, fact, curriculum, cfgIn, now) {
    const cfg = config(cfgIn);
    needNow(now);
    needCurriculum(curriculum);
    if (!isObj(fact) || !isStr(fact.item) || !Array.isArray(fact.concepts) || !fact.concepts.every(isStr)) throw new TypeError('fact must be { item, concepts } with a v1 exercise or challenge id and concept ids.');
    const p = copyProgress(progress);
    fact.concepts.filter((c, i, a) => a.indexOf(c) === i).forEach((c) => {
      addRecord(p, c, { item: fact.item, sittingId: null, at: now, seed: null, ok: true, first: false, hints: 0, finalHint: false, level: 1, via: 'v1' }, curriculum, cfg);
    });
    p.thresholdsProfile = cfg.profile;
    return p;
  }

  /**
   * The evidence of a v2-era prediction or challenge of a legacy lesson (architecture §9.4.4 row `legacy`; milestone
   * 2.6), met for the first time: one record per tagged concept, { item: the alias (predict:<example> or
   * challenge:<id>), sittingId: null, at: now, seed: null, ok: true, first: true, hints: 0, finalHint: false, level: 1,
   * via: 'legacy' }, through the same record path as every other source. Practice evidence only: it counts towards
   * practised and never demonstrates, masters, sets or clears needs reinforcement, or changes the run counters.
   * Quiz answers of a legacy lesson are recorded by recordAttempt in their legacy-check sitting instead.
   */
  function recordLegacyFact(progress, fact, curriculum, cfgIn, now) {
    const cfg = config(cfgIn);
    needNow(now);
    needCurriculum(curriculum);
    if (!isObj(fact) || !/^(predict|challenge):[a-z0-9-]+$/.test(String(fact.item)) || !Array.isArray(fact.concepts) || !fact.concepts.length || !fact.concepts.every(isStr)) {
      throw new TypeError('fact must be { item, concepts } with a legacy prediction or challenge alias and its tagged concept ids.');
    }
    const p = copyProgress(progress);
    fact.concepts.filter((c, i, a) => a.indexOf(c) === i).forEach((c) => {
      addRecord(p, c, { item: fact.item, sittingId: null, at: now, seed: null, ok: true, first: true, hints: 0, finalHint: false, level: 1, via: 'legacy' }, curriculum, cfg);
    });
    p.thresholdsProfile = cfg.profile;
    return p;
  }

  /* =====================================================================
   * 4. Sittings (§9.4.1)
   * ===================================================================== */
  function parseSittingId(id) {
    const m = /^(.+):(check|test-out|extension-check|legacy-check):([1-9]\d*)$/.exec(String(id));
    return m ? { unit: m[1], kind: m[2], key: `${m[1]}:${m[2]}`, n: Number(m[3]) } : null;
  }
  /** The item list of a sitting of this kind: check → check.items; test-out → testOut.items or check.items; … */
  function sittingItems(u, kind) {
    let ids;
    if (kind === 'legacy-check') {
      // Legacy units L1–L6 are registered in milestone 2.6 (SP3). Their quiz items are taken from the unit's check.
      if (!u.legacy) throw new RangeError(`a legacy-check sitting needs a legacy unit; ${u.id} is not one.`);
      ids = u.check && u.check.items;
    } else {
      if (u.legacy) throw new RangeError(`legacy unit ${u.id} has only legacy-check sittings.`);
      if (kind === 'check') ids = u.check && u.check.items;
      else if (kind === 'test-out') ids = (u.testOut && u.testOut.items) || (u.check && u.check.items);
      else {
        if (!isObj(u.extension) || u.extension.status !== 'ready') throw new RangeError(`unit ${u.id} has no ready extension, so no extension-check sitting.`);
        ids = u.extension.check && u.extension.check.items;
      }
    }
    if (!Array.isArray(ids) || !ids.length) throw new RangeError(`unit ${u.id} has no items for a ${kind} sitting.`);
    return ids;
  }
  function closedOrder(p, a, b) {
    const sa = p.sittings[a], sb = p.sittings[b];
    return ((sb.closedAt || 0) - (sa.closedAt || 0)) || ((parseSittingId(b) || { n: 0 }).n - (parseSittingId(a) || { n: 0 }).n);
  }
  /** Keeps every open sitting and the most recent maxClosedSittingsKept closed ones per unit and kind. */
  function trimSittings(p, cfg) {
    const groups = {};
    Object.keys(p.sittings).forEach((id) => {
      const s = p.sittings[id];
      if (!isObj(s) || s.status === 'open') return;
      const k = `${s.unit}:${s.kind}`;
      (groups[k] = groups[k] || []).push(id);
    });
    Object.keys(groups).forEach((k) => {
      groups[k].sort((a, b) => closedOrder(p, a, b)).slice(cfg.maxClosedSittingsKept).forEach((id) => { delete p.sittings[id]; });
    });
  }

  /**
   * Starts a sitting: abandons an open sitting of the same unit and kind, issues the next id <unit>:<kind>:<n>
   * (never reused, even with a damaged counter or trimmed records), and fixes the slots { item, alt, seed } with
   * slot seeds drawn in order from rng(seed). Nothing is locked: a test-out needs no prerequisites.
   * Returns { progress, sittingId }.
   */
  function startSitting(progress, spec, curriculum, cfgIn, now, seed) {
    const cfg = config(cfgIn);
    needNow(now);
    needSeed(seed);
    needCurriculum(curriculum);
    if (!isObj(spec) || !isStr(spec.unit) || KINDS.indexOf(spec.kind) < 0) throw new TypeError(`spec must be { unit, kind } with kind one of ${KINDS.join(', ')}.`);
    const u = curriculum.unit(spec.unit);
    if (!u) throw new RangeError(`unknown unit ${spec.unit}.`);
    const ids = sittingItems(u, spec.kind);
    const items = ids.map((id) => {
      const it = curriculum.item(id);
      if (!it) throw new RangeError(`unit ${u.id}: unknown item ${id}.`);
      if (NOT_IN_SITTING.indexOf(it.type) >= 0) throw new RangeError(`item ${id} is a ${it.type} item, which never appears in a sitting.`);
      return it;
    });
    const p = copyProgress(progress);
    const key = `${u.id}:${spec.kind}`;
    let maxN = isInt(p.sittingCounters[key]) && p.sittingCounters[key] > 0 ? p.sittingCounters[key] : 0;
    Object.keys(p.sittings).forEach((id) => {
      const m = parseSittingId(id);
      if (m && m.key === key) maxN = Math.max(maxN, m.n);
      const s = p.sittings[id];
      if (isObj(s) && s.unit === u.id && s.kind === spec.kind && s.status === 'open') { s.status = 'abandoned'; s.closedAt = now; }
    });
    const n = maxN + 1;
    const sittingId = `${key}:${n}`;
    p.sittingCounters[key] = n;
    const r = rng(seed);
    const slots = items.map((it) => ({
      item: it.id, alt: isStr(it.phoneAlternative) ? it.phoneAlternative : null, seed: Math.floor(r.next() * 4294967296),
      answered: null, ok: null, finalHint: null, level: null, hints: null, signature: null, misconception: null,
    }));
    p.sittings[sittingId] = { unit: u.id, kind: spec.kind, status: 'open', startedAt: now, closedAt: null, seed, slots };
    if (isObj(p.units[u.id]) && p.units[u.id].status === 'skipped') delete p.units[u.id]; // starting the unit undoes a skip (§9.7)
    trimSittings(p, cfg);
    return { progress: p, sittingId };
  }

  /**
   * Records one submitted answer (§9.4.2, §9.4.3). `attempt` is { item, sittingId (or null), seed, ok, hints,
   * finalHint?, via (outside a sitting), signature?, misconception? }, where ok, signature and misconception come
   * from check(). The record is written once per primary concept of the item, with `level` copied from the item and
   * `at` = now. Outside a sitting a generated item needs its presentation seed and a static item none; `first` is the
   * first submission of the instance (item, seed), or for a static review without a seed, of the review round. In a sitting, `via` follows the sitting kind and the first submission of a slot is copied into the
   * slot; later submissions change nothing in it. `uses` concepts get nothing here (closeSitting decides).
   */
  function recordAttempt(progress, attempt, curriculum, cfgIn, now) {
    const cfg = config(cfgIn);
    needNow(now);
    needCurriculum(curriculum);
    if (!isObj(attempt)) throw new TypeError('attempt must be an object.');
    const it = curriculum.item(attempt.item);
    if (!it) throw new RangeError(`unknown item ${String(attempt.item)}.`);
    if (it.type === 'explain') throw new RangeError(`item ${it.id} is an explain item: it is never scored and gives no evidence.`);
    if (typeof attempt.ok !== 'boolean') throw new TypeError('attempt.ok must be the boolean verdict of check().');
    const nh = asArr(it.hints).length;
    const hints = attempt.hints === undefined ? 0 : attempt.hints;
    if (!isInt(hints) || hints < 0 || hints > nh) throw new RangeError(`attempt.hints must be an integer 0–${nh} for item ${it.id}.`);
    const finalHint = hints > 0 && hints === nh;
    if (attempt.finalHint !== undefined && attempt.finalHint !== finalHint) throw new RangeError(`attempt.finalHint must be ${finalHint}: it is true exactly when the last of the item's ${nh} hints was shown.`);
    let signature = attempt.signature === undefined || attempt.signature === null ? null : attempt.signature;
    let misconception = attempt.misconception === undefined || attempt.misconception === null ? null : attempt.misconception;
    if (signature !== null) {
      const sg = asArr(it.signatures).find((s) => s.id === signature);
      if (!sg) throw new RangeError(`item ${it.id} has no signature ${String(signature)}.`);
      if (!misconception && sg.misconception) misconception = sg.misconception;
    }
    if (attempt.ok && (signature !== null || misconception !== null)) throw new RangeError('a correct answer never carries a signature or misconception (§9.2).');
    if (misconception !== null && !isStr(misconception)) throw new TypeError('attempt.misconception must be a misconception id.');
    const sittingId = attempt.sittingId === undefined ? null : attempt.sittingId;
    const p = copyProgress(progress);
    let via, first, seed;
    if (sittingId !== null) {
      const s = p.sittings[sittingId];
      if (!isObj(s)) throw new RangeError(`unknown sitting ${String(sittingId)}.`);
      if (s.status !== 'open') throw new RangeError(`sitting ${sittingId} is ${s.status}: answers are recorded only in an open sitting.`);
      via = VIA_OF_KIND[s.kind];
      if (attempt.via !== undefined && attempt.via !== via) throw new RangeError(`an answer in a ${s.kind} sitting has via '${via}', not '${attempt.via}'.`);
      let k = s.slots.findIndex((sl) => sl.answered === null && (sl.item === it.id || sl.alt === it.id));
      if (k < 0) k = s.slots.findIndex((sl) => sl.item === it.id || sl.alt === it.id);
      if (k < 0) throw new RangeError(`item ${it.id} is not in sitting ${sittingId}.`);
      const slot = s.slots[k];
      if (attempt.seed !== undefined && attempt.seed !== null && attempt.seed !== slot.seed) throw new RangeError(`an answer in sitting ${sittingId} uses its slot seed ${slot.seed}, not ${attempt.seed}.`);
      seed = slot.seed;
      first = slot.answered === null;
      if (first) Object.assign(slot, { answered: it.id, ok: attempt.ok, finalHint, level: it.level, hints, signature, misconception });
    } else {
      via = attempt.via;
      if (OUTSIDE_VIA.indexOf(via) < 0) {
        throw new RangeError(`outside a sitting, via is one of ${OUTSIDE_VIA.join(', ')} (got ${String(via)}): unit and test-out answers need their sitting, dependent records come only from closeSitting and v1 facts only from the progress merge.`);
      }
      // Presentation seeds (maintainer decision on review E2, 2026-12-07; architecture §9.4.2). A generated item keeps
      // the seed of the instance the learner saw, so it can be regenerated exactly; the instance (item, seed) decides
      // `first`. A static item needs no seed (null); one given anyway (an option-order seed) identifies the instance.
      seed = attempt.seed === undefined ? null : attempt.seed;
      if (it.generate !== undefined || seed !== null) needSeed(seed, `attempt.seed (the presentation seed of generated item ${it.id})`);
      if (seed === null && via === 'review') {
        // A static review without a seed is a new instance when the concept is due for review at `now`, or when the
        // item has not been reviewed since the concept's last review; an immediate retry after feedback is a repeat.
        const reviewOf = (c) => (isObj(p.concepts[c]) && isObj(p.concepts[c].review) ? p.concepts[c].review : null);
        first = asArr(it.concepts).every((c) => {
          const r = reviewOf(c);
          const reviewedSince = isObj(p.concepts[c]) && asArr(p.concepts[c].attempts).some((x) => x.sittingId === null && x.via === 'review' && x.item === it.id && x.seed === null && (!r || x.at >= r.lastReviewAt));
          return (r && isNum(r.due) && r.due <= now) || !reviewedSince;
        });
      } else {
        first = !asArr(it.concepts).some((c) => isObj(p.concepts[c]) && asArr(p.concepts[c].attempts).some((r) => r.sittingId === null && r.item === it.id && r.seed === seed && (seed !== null || r.via === via)));
      }
    }
    // A quiz item of a legacy unit L1–L6 is legacy evidence only, by any route (§9.4.4 row legacy; review E1 of 2.6):
    // never a review, practice or other answer that could clear needs reinforcement or master a concept.
    const owner = typeof curriculum.unit === 'function' ? curriculum.unit(unitOfItem(it.id)) : null;
    if (owner && owner.legacy && via !== 'legacy') throw new RangeError(`item ${it.id} belongs to legacy unit ${owner.id}: it is recorded only with via 'legacy' (in its legacy-check sitting, or outside one), never '${via}'.`);
    if ((via === 'prediction') !== (it.type === 'prediction')) throw new RangeError(`a prediction item is recorded with via 'prediction', and only a prediction item is (item ${it.id}, via ${via}).`);
    const base = { item: it.id, sittingId, at: now, seed, ok: attempt.ok, first, hints, finalHint, level: it.level, via };
    const concepts = asArr(it.concepts);
    const involved = concepts.concat(asArr(it.uses));
    const sgConcept = signature !== null ? (asArr(it.signatures).find((s) => s.id === signature) || {}).concept : undefined;
    concepts.forEach((c) => {
      const rec = Object.assign({}, base);
      if (signature !== null && (!sgConcept || sgConcept === c)) rec.signature = signature;
      if (misconception !== null && (belongs(curriculum, misconception, c) || !involved.some((x) => belongs(curriculum, misconception, x)))) rec.misconception = misconception;
      addRecord(p, c, rec, curriculum, cfg);
    });
    p.thresholdsProfile = cfg.profile;
    return p;
  }

  /** Whether one completed sitting demonstrates concept c (§9.4.1): share and level, within this sitting only. */
  function demonstratedBy(s, c, u, cur, cfg) {
    const E = s.slots.filter((sl) => { const it = cur.item(sl.answered); return it && asArr(it.concepts).indexOf(c) >= 0; });
    if (!E.length) return false;
    const correct = E.filter((sl) => sl.ok === true && sl.finalHint !== true);
    if (correct.length / E.length < cfg.demonstratedMinShare) return false;
    const lvl = requiredLevel(u, c, cfg, { extension: s.kind === 'extension-check' });
    return correct.some((sl) => isInt(sl.level) && sl.level >= lvl);
  }

  /**
   * Closes a sitting. With an unanswered slot it becomes abandoned (outcome null). Otherwise it is completed and
   * evaluated once, from its slots only: the concepts it demonstrates, the unit status (tested-out, complete), and
   * the dependent evidence of check and test-out sittings for the answered items' `uses` concepts (§9.4.3).
   * Returns { progress, outcome } with outcome { demonstrated, passed } or null.
   */
  function closeSitting(progress, sittingId, curriculum, cfgIn, now) {
    const cfg = config(cfgIn);
    needNow(now);
    needCurriculum(curriculum);
    const p = copyProgress(progress);
    const s = p.sittings[sittingId];
    if (!isObj(s)) throw new RangeError(`unknown sitting ${String(sittingId)}.`);
    if (s.status === 'completed') return { progress: p, outcome: plain(s.outcome) };
    if (s.status !== 'open') return { progress: p, outcome: null };
    if (s.slots.some((sl) => sl.answered === null)) {
      s.status = 'abandoned';
      s.closedAt = now;
      trimSittings(p, cfg);
      return { progress: p, outcome: null };
    }
    const u = curriculum.unit(s.unit);
    if (!u) throw new RangeError(`sitting ${sittingId} names unknown unit ${s.unit}.`);
    s.status = 'completed';
    s.closedAt = now;
    let outcome;
    if (s.kind === 'legacy-check') {
      // The legacy rule (§9.7): every slot correct on its first submission. It never demonstrates a concept.
      outcome = { demonstrated: [], passed: s.slots.every((sl) => sl.ok === true) };
      // Applied from milestone 2.8 (evidence-based legacy completion, DEC-08): a passed sitting makes the legacy unit
      // complete. It replaces a missing status, in-progress, skipped (taking the unit undoes a skip) and the
      // self-declared completed-v1; complete and retired stay. The covers concepts become introduced, and nothing more.
      if (outcome.passed) {
        const st = isObj(p.units[u.id]) ? p.units[u.id].status : undefined;
        // retirement is recorded on the curriculum unit (u.status), never in progress (review E2 of 2.8): a retired unit keeps its status
        if (st !== 'complete' && u.status !== 'retired') p.units[u.id] = { status: 'complete', since: now };
        asArr(u.legacy && u.legacy.covers).filter(isStr).forEach((c) => {
          const cp = ensureConcept(p, c);
          if (cp.state === 'not-started') cp.state = 'introduced';
          if (cp.introducedAt === null || cp.introducedAt === undefined) cp.introducedAt = now;
        });
      }
    } else {
      const taught = s.kind === 'extension-check' ? asArr(u.extension && u.extension.teaches) : asArr(u.teaches);
      const demonstrated = taught.filter((c) => demonstratedBy(s, c, u, curriculum, cfg));
      outcome = { demonstrated, passed: taught.length > 0 && demonstrated.length === taught.length };
      demonstrated.forEach((c) => demonstrate(ensureConcept(p, c), sittingId, now, cfg));
      if (s.kind !== 'extension-check') {
        const st = isObj(p.units[u.id]) ? p.units[u.id].status : undefined;
        const allHeld = asArr(u.teaches).length > 0 && asArr(u.teaches).every((c) => isObj(p.concepts[c]) && rank(p.concepts[c].state) >= rank('demonstrated'));
        if (st !== 'complete' && st !== 'tested-out') {
          if (s.kind === 'test-out' && outcome.passed) p.units[u.id] = { status: 'tested-out', since: now };
          else if (allHeld) p.units[u.id] = { status: 'complete', since: now };
        }
        // Dependent evidence for the prerequisite concepts that each answered item genuinely uses (§9.4.3).
        s.slots.forEach((sl) => {
          const it = curriculum.item(sl.answered);
          if (!it) return;
          asArr(it.uses).forEach((c) => {
            let ok;
            if (sl.ok === true && sl.finalHint !== true) ok = true;
            else if (sl.ok === false && namesConcept(curriculum, it, sl.signature, sl.misconception, c)) ok = false;
            else return; // an unrecognised error, or a correct answer with the final hint: nothing for the uses concept
            const rec = { item: sl.answered, sittingId, at: now, seed: sl.seed, ok, first: true, hints: isInt(sl.hints) ? sl.hints : 0, finalHint: sl.finalHint === true, level: sl.level, via: 'dependent' };
            if (!ok && sl.signature) rec.signature = sl.signature;
            if (!ok && sl.misconception) rec.misconception = sl.misconception;
            addRecord(p, c, rec, curriculum, cfg);
          });
        });
      }
    }
    s.outcome = outcome;
    p.thresholdsProfile = cfg.profile;
    trimSittings(p, cfg);
    return { progress: p, outcome: plain(outcome) };
  }

  /** The learner chose "Start again" or "Leave the check": an open sitting becomes abandoned, and is never evaluated. */
  function abandonSitting(progress, sittingId, now) {
    needNow(now);
    const p = copyProgress(progress);
    const s = p.sittings[sittingId];
    if (!isObj(s)) throw new RangeError(`unknown sitting ${String(sittingId)}.`);
    if (s.status === 'open') { s.status = 'abandoned'; s.closedAt = now; }
    return p;
  }

  /**
   * What the page may show of a sitting: the slots and which are answered. Results (ok, hint use, signature,
   * misconception) and the outcome appear only once the sitting is completed (§9.4.1: no correctness feedback
   * inside a check, test-out or extension-check sitting), or at once for a legacy-check sitting, which keeps the
   * lessons' immediate feedback. An abandoned sitting reveals no results, so leaving a check never shows its answers.
   */
  function sittingView(progress, sittingId) {
    const s = isObj(progress) && isObj(progress.sittings) ? progress.sittings[sittingId] : undefined;
    if (!isObj(s)) return null;
    const show = s.status === 'completed' || s.kind === 'legacy-check';
    const v = {
      id: sittingId, unit: s.unit, kind: s.kind, status: s.status, startedAt: s.startedAt, closedAt: s.closedAt, seed: s.seed,
      slots: s.slots.map((sl) => {
        const o = { item: sl.item, alt: sl.alt, seed: sl.seed, answered: sl.answered !== null, answeredItem: sl.answered };
        if (show && sl.answered !== null) Object.assign(o, { ok: sl.ok, finalHint: sl.finalHint, level: sl.level, signature: sl.signature, misconception: sl.misconception });
        return o;
      }),
    };
    if (s.status === 'completed') v.outcome = plain(s.outcome);
    return v;
  }

  /* =====================================================================
   * 5. Reading states, unit status, review (§9.5–§9.7)
   * ===================================================================== */

  /** A copy of one concept's progress, with what follows from it at `now`. */
  function conceptState(progress, conceptId, cfgIn, now) {
    const cfg = config(cfgIn);
    needNow(now);
    const cp = isObj(progress) && isObj(progress.concepts) && isObj(progress.concepts[conceptId]) ? progress.concepts[conceptId] : null;
    if (!cp) {
      return { id: conceptId, state: 'not-started', reinforce: false, introducedAt: null, demonstratedAt: null, demonstratedIn: null, masteredAt: null, review: null, attempts: 0, reviewDue: false, masteryEligibleFrom: null };
    }
    const held = rank(cp.state) >= rank('demonstrated');
    const review = held && isObj(cp.review) ? plain(cp.review) : null;
    return {
      id: conceptId, state: cp.state, reinforce: cp.reinforce === true,
      introducedAt: cp.introducedAt === undefined ? null : cp.introducedAt, demonstratedAt: cp.demonstratedAt === undefined ? null : cp.demonstratedAt,
      demonstratedIn: cp.demonstratedIn === undefined ? null : cp.demonstratedIn, masteredAt: cp.masteredAt === undefined ? null : cp.masteredAt,
      review, attempts: asArr(cp.attempts).length,
      reviewDue: held && ((review && isNum(review.due) && review.due <= now) || cp.reinforce === true),
      masteryEligibleFrom: held && isNum(cp.demonstratedAt) ? cp.demonstratedAt + cfg.masteryMinDelayDays * DAY_MS : null,
    };
  }

  /**
   * A unit's status (§9.7), derived from the concept states and the stored statuses: tested-out; complete when
   * every concept of its base part is at least demonstrated (mastery is not required; the extension never counts);
   * skipped; completed-v1 (self-declared, never evidence); in-progress when a taught concept is at least
   * introduced or a sitting of the unit is open; otherwise not-started. Legacy units have only stored statuses.
   */
  function unitStatus(progress, unitId, curriculum, cfgIn) {
    config(cfgIn);
    needCurriculum(curriculum);
    const u = curriculum.unit(unitId);
    if (!u) throw new RangeError(`unknown unit ${String(unitId)}.`);
    const P = isObj(progress) ? progress : {};
    const stored = isObj(P.units) && isObj(P.units[u.id]) ? P.units[u.id].status : undefined;
    if (stored === 'tested-out') return 'tested-out';
    if (u.legacy) return UNIT_STATUSES.indexOf(stored) >= 0 ? stored : 'not-started';
    const concepts = isObj(P.concepts) ? P.concepts : {};
    const st = (c) => (isObj(concepts[c]) ? concepts[c].state : 'not-started');
    const teaches = asArr(u.teaches);
    if ((teaches.length && teaches.every((c) => rank(st(c)) >= rank('demonstrated'))) || stored === 'complete') return 'complete';
    if (stored === 'skipped' || stored === 'completed-v1') return stored;
    const taught = teaches.concat(isObj(u.extension) ? asArr(u.extension.teaches) : []);
    const open = isObj(P.sittings) && Object.keys(P.sittings).some((id) => isObj(P.sittings[id]) && P.sittings[id].unit === u.id && P.sittings[id].status === 'open');
    if (open || taught.some((c) => rank(st(c)) >= rank('introduced'))) return 'in-progress';
    return 'not-started';
  }

  /** The learner skips a unit: recorded as skipped (never as complete), unless it is already complete or tested out. */
  function skip(progress, unitId, now) {
    needNow(now);
    if (!isStr(unitId)) throw new TypeError('unitId must be a unit id.');
    const p = copyProgress(progress);
    const st = isObj(p.units[unitId]) ? p.units[unitId].status : undefined;
    if (st !== 'complete' && st !== 'tested-out') p.units[unitId] = { status: 'skipped', since: now };
    return p;
  }

  /**
   * The concepts due for review at `now` (§9.6): demonstrated or mastered concepts whose due time has come (due ≤
   * now), and flagged concepts (needs reinforcement), which are always offered. Flagged first, then the most
   * overdue. Each entry is { concept, due, overdueMs, step, reason: 'reinforce' or 'scheduled' }.
   */
  function dueReviews(progress, now, cfgIn) {
    config(cfgIn);
    needNow(now);
    const concepts = isObj(progress) && isObj(progress.concepts) ? progress.concepts : {};
    const out = [];
    Object.keys(concepts).forEach((c) => {
      const cp = concepts[c];
      if (!isObj(cp) || rank(cp.state) < rank('demonstrated')) return;
      const r = isObj(cp.review) ? cp.review : {};
      const due = isNum(r.due) ? r.due : null;
      const scheduled = due !== null && due <= now;
      if (cp.reinforce === true || scheduled) {
        out.push({ concept: c, due, overdueMs: due === null ? null : now - due, step: isInt(r.step) ? r.step : 0, reason: cp.reinforce === true ? 'reinforce' : 'scheduled' });
      }
    });
    return out.sort((a, b) => ((a.reason === 'reinforce' ? 0 : 1) - (b.reason === 'reinforce' ? 0 : 1))
      || ((a.due === null ? -Infinity : a.due) - (b.due === null ? -Infinity : b.due)) || (a.concept < b.concept ? -1 : 1));
  }

  /** The review item for a concept: a phone-completable, scored item that tests it, least recently answered first. */
  function reviewItemFor(progress, cur, c, used) {
    const last = {};
    const cp = isObj(progress.concepts) && isObj(progress.concepts[c]) ? progress.concepts[c] : null;
    asArr(cp && cp.attempts).forEach((r) => { last[r.item] = Math.max(last[r.item] === undefined ? -Infinity : last[r.item], r.at); });
    const items = (typeof cur.itemsFor === 'function' ? cur.itemsFor({ concept: c }) : [])
      .filter((it) => ['prediction', 'explain', 'model-task'].indexOf(it.type) < 0 && !used.has(it.id))
      // never a legacy unit's quiz item (§9.4.4 row legacy: legacy evidence never masters or clears needs reinforcement)
      .filter((it) => { const u = typeof cur.unit === 'function' ? cur.unit(unitOfItem(it.id)) : null; return !(u && u.legacy); });
    if (!items.length) return null;
    items.sort((a, b) => ((last[a.id] === undefined ? -Infinity : last[a.id]) - (last[b.id] === undefined ? -Infinity : last[b.id])) || (a.id < b.id ? -1 : 1));
    return items[0];
  }

  /**
   * A short review set (§9.6, blueprint §9.5): 3–6 items (`size`, default 5). Due concepts first (dueReviews
   * order), then one item on a concept taught by a hard prerequisite of `focusUnit` (the unit the learner is
   * studying), then, only to reach three, other demonstrated concepts soonest due. Interleaved so that no two items
   * of the same unit are adjacent where that is possible. Offered, never forced: nothing due and no focus gives [].
   * Each entry is { item, concept, unit, reason: 'reinforce', 'scheduled', 'prerequisite' or 'extra' }.
   */
  function reviewSet(progress, curriculum, now, cfgIn, opts) {
    const cfg = config(cfgIn);
    needNow(now);
    needCurriculum(curriculum);
    const P = isObj(progress) ? progress : {};
    const o = isObj(opts) ? opts : {};
    const size = isInt(o.size) ? Math.min(6, Math.max(3, o.size)) : 5;
    const used = new Set(), concepts = new Set(), picked = [];
    const add = (c, reason) => {
      if (picked.length >= size || concepts.has(c)) return false;
      const it = reviewItemFor(P, curriculum, c, used);
      if (!it) return false;
      used.add(it.id); concepts.add(c);
      picked.push({ item: it.id, concept: c, unit: unitOfItem(it.id), reason });
      return true;
    };
    const due = dueReviews(P, now, cfg);
    let prereq = null;
    if (isStr(o.focusUnit) && typeof curriculum.prerequisites === 'function' && curriculum.unit(o.focusUnit)) {
      const cs = isObj(P.concepts) ? P.concepts : {};
      const cands = [];
      curriculum.prerequisites(o.focusUnit, { kind: 'hard' }).forEach((pu) => {
        const u = curriculum.unit(pu);
        asArr(u && u.teaches).forEach((c) => {
          const cp = cs[c];
          if (isObj(cp) && rank(cp.state) >= rank('demonstrated')) cands.push({ c, t: isObj(cp.review) && isNum(cp.review.lastReviewAt) ? cp.review.lastReviewAt : cp.demonstratedAt });
        });
      });
      cands.sort((a, b) => (a.t - b.t) || (a.c < b.c ? -1 : 1));
      prereq = cands;
    }
    const reserve = prereq && prereq.some((x) => !due.some((d) => d.concept === x.c)) ? 1 : 0;
    due.forEach((d) => { if (picked.length < size - reserve) add(d.concept, d.reason); });
    if (prereq) prereq.some((x) => add(x.c, 'prerequisite'));
    if (picked.length && picked.length < 3) {
      const rest = Object.keys(isObj(P.concepts) ? P.concepts : {})
        .filter((c) => rank(P.concepts[c].state) >= rank('demonstrated') && !concepts.has(c))
        .sort((a, b) => ((P.concepts[a].review || {}).due || Infinity) - ((P.concepts[b].review || {}).due || Infinity) || (a < b ? -1 : 1));
      rest.forEach((c) => { if (picked.length < 3) add(c, 'extra'); });
    }
    // Interleave: repeatedly take the earliest remaining entry whose unit differs from the previous one.
    const out = [];
    const pool = picked.slice();
    while (pool.length) {
      const prev = out.length ? out[out.length - 1].unit : null;
      let i = pool.findIndex((x) => x.unit !== prev);
      if (i < 0) i = 0;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  /* =====================================================================
   * 6. The item lint over seeds (§9.1, §9.3; content-authoring-standard §G)
   *    Runs every item of the registry: generators for `seeds` seeds (default 50), fixed items once. Each instance
   *    must give plain parameters (the same for the same seed), a valid prompt, a finite answer of the stated kind
   *    that check() accepts, a reference magnitude where the answer can be zero, no signature matching the correct
   *    answer, and an outcome among the prediction's options. Returns { errors: [{ item, seed, code, message }], stats }.
   * ===================================================================== */
  function lintItems(curriculum, ctx, opts) {
    needCurriculum(curriculum);
    if (typeof curriculum.itemsFor !== 'function') throw new TypeError('lintItems needs curriculum.itemsFor.');
    const n = opts && isInt(opts.seeds) && opts.seeds > 0 ? opts.seeds : 50;
    const cfg = config(opts && opts.config);
    const errors = [];
    let runs = 0;
    const E = (item, seed, code, message) => errors.push({ item, seed, code, message });
    const validPrompt = (t) => Array.isArray(t) && t.length > 0 && t.every((x) => isStr(x) || (isObj(x) && isObj(x.q) && isNum(x.q.value) && isStr(x.q.kind)));
    const items = curriculum.itemsFor({});
    items.forEach((it) => {
      const seeds = it.generate === undefined ? [0] : Array.from({ length: n }, (_, i) => i + 1);
      seeds.forEach((seed) => {
        runs++;
        let params;
        try { params = generate(it, seed); } catch (e) { E(it.id, seed, 'generate-failed', String(e && e.message ? e.message : e)); return; }
        if (it.generate !== undefined && JSON.stringify(generate(it, seed)) !== JSON.stringify(params)) E(it.id, seed, 'nondeterministic', 'the same seed gave different parameters.');
        try { if (!validPrompt(prompt(it, params))) E(it.id, seed, 'invalid-prompt', 'the prompt is not a non-empty list of Text and { q: Quantity } tokens.'); } catch (e) { E(it.id, seed, 'prompt-threw', String(e && e.message ? e.message : e)); }
        try {
          lintInstance(it, params, seed, ctx, cfg, E);
        } catch (e) { E(it.id, seed, 'check-threw', String(e && e.message ? e.message : e)); }
      });
    });
    return { errors, stats: { items: items.length, runs, seeds: n } };
  }
  function lintNumericKey(it, key, params, seed, ctx, cfg, E, label) {
    const tol = toleranceOf(key, cfg);
    const c = key.answer(params, itemCtx(ctx, params, tol));
    if (!isObj(c) || !isNum(c.value)) { E(it.id, seed, 'invalid-answer', `${label}: the answer is not a finite number.`); return null; }
    if (c.kind !== key.unit.kind) E(it.id, seed, 'answer-kind', `${label}: the answer's kind ${c.kind} differs from the answer unit's kind ${key.unit.kind}.`);
    if (c.value === 0 && typeof key.ref !== 'function') E(it.id, seed, 'zero-without-ref', `${label}: the answer is zero, so the item must declare ref (§9.2).`);
    if (typeof key.ref === 'function') { const r = key.ref(params, itemCtx(ctx, params, tol)); if (!isNum(r) || r < 0) E(it.id, seed, 'invalid-ref', `${label}: ref is not a finite number ≥ 0.`); }
    return c.value / toSiFactor(key.unit.display, key.unit.kind, ctx); // the correct answer in the display unit
  }
  function lintInstance(it, params, seed, ctx, cfg, E) {
    if (it.type === 'numeric') {
      const disp = lintNumericKey(it, it, params, seed, ctx, cfg, E, 'answer');
      if (disp === null) return;
      const v = check(it, params, disp, cfg, ctx);
      if (!v.ok) E(it.id, seed, 'answer-rejected', 'check() rejects the item\'s own correct answer.');
      const tol = toleranceOf(it, cfg);
      const c = it.answer(params, itemCtx(ctx, params, tol)).value;
      tol.ref = typeof it.ref === 'function' ? it.ref(params, itemCtx(ctx, params, tol)) : Math.abs(c);
      const sctx = itemCtx(ctx, params, tol);
      asArr(it.signatures).forEach((sg) => { if (sg.when(params, c, sctx)) E(it.id, seed, 'signature-matches-answer', `signature ${sg.id} matches the correct answer (§9.2).`); });
    } else if (it.type === 'completion') {
      const ans = {};
      asArr(it.blanks).forEach((b) => { const d = lintNumericKey(it, Object.assign({ id: b.id }, b), params, seed, ctx, cfg, E, `blank ${b.id}`); ans[b.id] = d; });
      if (Object.keys(ans).every((k) => ans[k] !== null) && !check(it, params, ans, cfg, ctx).ok) E(it.id, seed, 'answer-rejected', 'check() rejects the item\'s own correct blanks.');
    } else if (it.type === 'prediction') {
      const observed = typeof it.outcome === 'function' ? it.outcome(params, itemCtx(ctx, params, toleranceOf({}, cfg))) : it.outcome;
      if (asArr(it.options).length ? !asArr(it.options).some((o) => o.id === observed) : !(isObj(observed) && isNum(observed.value))) E(it.id, seed, 'invalid-outcome', 'the outcome is not one of the options (or a finite { value, kind }).');
    } else if (it.type === 'choice') {
      const right = asArr(it.options).find((o) => o.correct === true);
      if (!right || !check(it, params, right.id, cfg, ctx).ok) E(it.id, seed, 'answer-rejected', 'the correct option is not accepted.');
    } else if (it.type === 'multi-choice') {
      if (!check(it, params, asArr(it.options).filter((o) => o.correct === true).map((o) => o.id), cfg, ctx).ok) E(it.id, seed, 'answer-rejected', 'the correct options are not accepted.');
    } else if (it.type === 'order') {
      if (!check(it, params, asArr(it.steps).map((s) => s.id), cfg, ctx).ok) E(it.id, seed, 'answer-rejected', 'the authored order is not accepted.');
    }
  }

  return Object.freeze({
    DEFAULT_CONFIG, STATES, UNIT_STATUSES, KINDS, VIA, DAY_MS,
    config, rng, generate, prompt, optionOrder, check,
    recordIntroduced, startSitting, recordAttempt, closeSitting, abandonSitting, sittingView,
    conceptState, unitStatus, requiredLevel, dueReviews, reviewSet, skip,
    // milestone 2.5: the stored run counters (review E3) and merged v1 facts (§10.4), for lessons.js
    deriveRuns, recordV1Fact,
    // milestone 2.6: v2-era legacy predictions and challenges (§9.4.4 row legacy)
    recordLegacyFact,
    lintItems,
  });
});
