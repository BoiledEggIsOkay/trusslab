/*!
 * physics.js - closed-form, non-structural physics for learning experiments (global TrussPhysics), Phase 2
 * milestone 2.3. DOM-free.
 *
 * DEC-02: every non-structural number shown to a learner comes from a tested function here; every structural
 * number comes from FEA.analyze(). This module never imitates the truss solver (docs/education/
 * educational-architecture.md §7). Milestone 2.3 ships the namespaces the vertical slice and the first batch need:
 *   vec      2D vectors: components, sums, magnitudes and directions (F-X1, F-X5, M-X2, M-X3);
 *   units    exact prefix and power conversion (F-X8 stage 1);
 *   gravity  standard gravity, sourced surface gravity of other bodies, weight F_g = m·g (F-X2);
 *   scenes   scene descriptions of those results for the page to draw (§7.4).
 *
 * Conventions.
 *   - SI base units in and out (m, kg, s, N, Pa). Angles in degrees, measured anticlockwise from +x (TrussLab's
 *     convention, blueprint M1), never radians. Components use FEA.util.cosSinDeg, so they are exact at the same
 *     special angles as the solver (0°, 30°, 45°, 60° and their multiples of 90°).
 *   - Two kinds of function. Primitives (vec.fromPolar, add, sub, scale, magnitude, angleDeg; units.parse result
 *     aside, units.factor) return plain numbers or { x, y } vectors and throw a TypeError or RangeError on invalid
 *     input, so a mistake inside a content function surfaces in the lint. Calculations (vec.components,
 *     vec.resultant, units.convert, units.areaScale, gravity.weight) return the result contract of §7.1:
 *       { ok: true, inputs, values: { name: number }, kinds: { name: kind }, assumptions: [ids] }
 *       { ok: false, errors: [{ field, msg }] }
 *   - Explicit inputs: g is always passed, never assumed. No defaults that hide physics.
 *   - Pure and deterministic: no randomness, no clock, no shared state; inputs are never mutated.
 *   - No formatting: numbers out. Scene builders (§7.4) only lay out a result they are given; they compute no physics.
 *
 * Runs in browsers (global TrussPhysics), Node.js and JavaScriptCore, after fea-core.js.
 */
(function (root, factory) {
  'use strict';
  const FEA = root.FEA || (typeof require === 'function' ? require('./fea-core.js') : undefined);
  if (!FEA || !FEA.util || typeof FEA.util.cosSinDeg !== 'function') throw new Error('physics.js needs fea-core.js: load it first.');
  const api = factory(FEA);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrussPhysics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FEA) {
  'use strict';

  const cosSinDeg = FEA.util.cosSinDeg;
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach((k) => deepFreeze(o[k])); } return o; };
  const ok = (inputs, values, kinds, assumptions) => ({ ok: true, inputs, values, kinds, assumptions: assumptions || [] });
  const bad = (errors) => ({ ok: false, errors });
  /** A plain copy of the inputs, so a result never shares objects with its caller. */
  const copy = (v) => JSON.parse(JSON.stringify(v));

  /* =====================================================================
   * vec: 2D vectors. A vector is { x, y } with finite components; angles in degrees, anticlockwise from +x.
   * ===================================================================== */
  function needVec(v, name) {
    if (!isObj(v) || !isNum(v.x) || !isNum(v.y)) throw new TypeError(`${name} must be a vector { x, y } with finite components.`);
    return v;
  }
  function needPolar(p, name) {
    if (!isObj(p) || !isNum(p.F) || !isNum(p.angleDeg)) throw new TypeError(`${name} must be { F, angleDeg } with finite numbers.`);
    if (p.F < 0) throw new RangeError(`${name}.F is a magnitude and cannot be negative (reverse the direction with angleDeg instead).`);
    return p;
  }
  /** The vector of magnitude F (≥ 0) at angleDeg: { x: F·cos θ, y: F·sin θ }, exact at the solver's special angles. */
  function fromPolar(p) {
    needPolar(p, 'fromPolar');
    const cs = cosSinDeg(p.angleDeg);
    return { x: p.F * cs[0], y: p.F * cs[1] };
  }
  /** The sum of a list of vectors. An empty list sums to the zero vector. */
  function add(vectors) {
    if (!Array.isArray(vectors)) throw new TypeError('add needs an array of vectors.');
    return vectors.reduce((s, v, i) => { needVec(v, `vectors[${i}]`); return { x: s.x + v.x, y: s.y + v.y }; }, { x: 0, y: 0 });
  }
  /** a − b. */
  function sub(a, b) { needVec(a, 'a'); needVec(b, 'b'); return { x: a.x - b.x, y: a.y - b.y }; }
  /** k·v: a negative k reverses the direction; k = 0 gives the zero vector. */
  function scale(v, k) {
    needVec(v, 'v');
    if (!isNum(k)) throw new TypeError('the scale factor must be a finite number.');
    return { x: k * v.x, y: k * v.y };
  }
  /** |v| = √(x² + y²). */
  const magnitude = (v) => { needVec(v, 'v'); return Math.hypot(v.x, v.y); };
  /**
   * The direction of v in degrees, anticlockwise from +x, in (−180°, 180°]. Exact on the axes and diagonals.
   * A zero vector has no direction: it throws a RangeError rather than inventing one.
   */
  function angleDeg(v) {
    needVec(v, 'v');
    const { x, y } = v;
    if (x === 0 && y === 0) throw new RangeError('a zero vector has no direction.');
    if (y === 0) return x > 0 ? 0 : 180;
    if (x === 0) return y > 0 ? 90 : -90;
    if (Math.abs(x) === Math.abs(y)) return (y > 0 ? 1 : -1) * (x > 0 ? 45 : 135);
    return Math.atan2(y, x) * 180 / Math.PI;
  }

  /** The components of a force { F, angleDeg }: F_x = F·cos θ, F_y = F·sin θ (result contract). */
  function components(input) {
    try { needPolar(input, 'input'); } catch (e) { return bad([{ field: 'input', msg: e.message }]); }
    const v = fromPolar(input);
    return ok(copy(input), { Fx: v.x, Fy: v.y }, { Fx: 'force', Fy: 'force' }, ['angle-anticlockwise-from-x-deg']);
  }

  /** Relative size, against Σ|F_i|, below which a resultant is zero: the component sums carry rounding of about
   * n·2⁻⁵³·Σ|F_i| (≈ 1e-16 relative for a few forces), so 1e-12 is far above rounding and far below any force a
   * learner can set. A balanced set at general angles (computed through cos and sin) is then reported as balanced. */
  const ZERO_RESULTANT = 1e-12;
  /**
   * The resultant of concurrent forces: R = ΣF_i, added by components. Accepts an array (or { forces }) of
   * { F, angleDeg } or { Fx, Fy }. Values: Rx, Ry, R and angleDeg (absent when the forces balance: R ≤ 1e-12·Σ|F_i|
   * is reported as exactly 0, since a zero resultant has no direction, and the assumptions say so), and for each
   * force i its magnitude Fi, its direction FiangleDeg (as entered for a polar force; absent for a zero force) and
   * its components Fix, Fiy.
   */
  function resultant(input) {
    const forces = Array.isArray(input) ? input : (isObj(input) ? input.forces : undefined);
    if (!Array.isArray(forces) || forces.length === 0) return bad([{ field: 'forces', msg: 'forces must be a non-empty array.' }]);
    const errors = [], comps = [], polar = [];
    forces.forEach((f, i) => {
      if (isObj(f) && isNum(f.Fx) && isNum(f.Fy)) {
        const F = Math.hypot(f.Fx, f.Fy);
        comps.push({ x: f.Fx, y: f.Fy });
        polar.push({ F, angleDeg: F > 0 ? angleDeg({ x: f.Fx, y: f.Fy }) : null });
      } else {
        try { comps.push(fromPolar(needPolar(f, `forces[${i}]`))); polar.push({ F: f.F, angleDeg: f.F > 0 ? f.angleDeg : null }); } catch (e) { errors.push({ field: `forces[${i}]`, msg: e.message }); }
      }
    });
    if (errors.length) return bad(errors);
    const R = add(comps);
    const sumAbs = polar.reduce((t, p) => t + p.F, 0);
    const balanced = Math.hypot(R.x, R.y) <= ZERO_RESULTANT * sumAbs;
    const values = balanced ? { Rx: 0, Ry: 0, R: 0 } : { Rx: R.x, Ry: R.y, R: Math.hypot(R.x, R.y) };
    const kinds = { Rx: 'force', Ry: 'force', R: 'force' };
    comps.forEach((c, i) => {
      const n = i + 1;
      values[`F${n}`] = polar[i].F; kinds[`F${n}`] = 'force';
      if (polar[i].angleDeg !== null) { values[`F${n}angleDeg`] = polar[i].angleDeg; kinds[`F${n}angleDeg`] = 'angle'; }
      values[`F${n}x`] = c.x; values[`F${n}y`] = c.y; kinds[`F${n}x`] = 'force'; kinds[`F${n}y`] = 'force';
    });
    const assumptions = ['concurrent-forces', 'angle-anticlockwise-from-x-deg'];
    if (!balanced) { values.angleDeg = angleDeg(R); kinds.angleDeg = 'angle'; } else assumptions.push('zero-resultant-has-no-direction');
    return ok(copy(forces), values, kinds, assumptions);
  }

  /* =====================================================================
   * units: exact conversion between the SI units TrussLab teaches and shows (blueprint F1; the page's display
   * units). Every supported unit is an exact power of ten of its SI unit, so a factor is computed from integer
   * exponents and is the exact decimal 10^n (1 mm² = 10⁻⁶ m², never (10⁻³)² rounded in binary).
   * ===================================================================== */
  /** SI prefixes taught in F1 (k, M, G, m, µ); µ may be typed as the micro sign or the Greek mu. */
  const PREFIXES = Object.freeze({ G: 9, M: 6, k: 3, m: -3, 'µ': -6, 'μ': -6 });
  /** Base symbols: dimension [M, L, T] and the power of ten to their SI unit. The tonne takes no prefix. */
  const BASES = deepFreeze({
    m: { dim: [0, 1, 0], exp: 0, name: 'metre' },
    g: { dim: [1, 0, 0], exp: -3, name: 'gram' },
    s: { dim: [0, 0, 1], exp: 0, name: 'second' },
    N: { dim: [1, 1, -2], exp: 0, name: 'newton' },
    Pa: { dim: [1, -1, -2], exp: 0, name: 'pascal' },
    J: { dim: [1, 2, -2], exp: 0, name: 'joule' },
    t: { dim: [1, 0, 0], exp: 3, name: 'tonne', noPrefix: true },
  });
  const SUPER = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  const pow10 = (e) => Number(`1e${e}`); // the exact decimal power of ten (the nearest double, as a literal would give)

  function parseSymbol(sym) {
    if (Object.prototype.hasOwnProperty.call(BASES, sym)) return { exp: BASES[sym].exp, dim: BASES[sym].dim };
    const p = sym.charAt(0), base = sym.slice(1);
    if (Object.prototype.hasOwnProperty.call(PREFIXES, p) && Object.prototype.hasOwnProperty.call(BASES, base) && !BASES[base].noPrefix) {
      return { exp: PREFIXES[p] + BASES[base].exp, dim: BASES[base].dim };
    }
    return null;
  }
  /**
   * Reads a unit: products with · or *, at most one /, and powers written ^n or as superscripts (mm², m⁴, m/s²,
   * N/mm², kg/m³, kN·m). Returns { ok: true, text, exp10, dim: { M, L, T } } (the unit is 10^exp10 of its SI unit)
   * or { ok: false, errors }.
   */
  function parse(unitText) {
    if (typeof unitText !== 'string' || unitText.trim() === '') return bad([{ field: 'unit', msg: 'a unit is a non-empty string.' }]);
    const text = unitText.trim();
    const s = text.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^${m.split('').map((c) => SUPER[c]).join('')}`).replace(/\s+/g, '');
    const halves = s.split('/');
    if (halves.length > 2 || halves.some((h) => h === '')) return bad([{ field: 'unit', msg: `cannot read "${text}": use at most one /, with a unit on each side.` }]);
    let exp = 0;
    const dim = [0, 0, 0];
    for (let h = 0; h < halves.length; h++) {
      const sign = h === 0 ? 1 : -1;
      for (const f of halves[h].split(/[·*]/)) {
        const m = /^([A-Za-zµμ]+)(?:\^(-?\d+))?$/.exec(f);
        const u = m ? parseSymbol(m[1]) : null;
        if (!u) return bad([{ field: 'unit', msg: `unknown unit "${f}" in "${text}" (supported: m, g, s, N, Pa, J and t, with the prefixes G, M, k, m, µ).` }]);
        const n = sign * (m[2] === undefined ? 1 : Number(m[2]));
        exp += n * u.exp;
        for (let j = 0; j < 3; j++) dim[j] += n * u.dim[j];
      }
    }
    return { ok: true, text, exp10: exp, dim: { M: dim[0], L: dim[1], T: dim[2] } };
  }
  const sameDim = (a, b) => a.M === b.M && a.L === b.L && a.T === b.T;
  const showDim = (d) => `M^${d.M} L^${d.L} T^${d.T}`;
  /**
   * The exact factor that converts a value in `from` into `to`: value_to = value_from · factor(from, to).
   * factor('mm^2', 'm^2') === 1e-6 and factor('mm^4', 'm^4') === 1e-12 exactly. Throws on an unknown unit or on
   * units of different dimensions (a length cannot be converted into an area).
   */
  function factor(from, to) {
    const a = parse(from), b = parse(to);
    if (!a.ok) throw new RangeError(a.errors[0].msg);
    if (!b.ok) throw new RangeError(b.errors[0].msg);
    if (!sameDim(a.dim, b.dim)) throw new RangeError(`cannot convert ${from} (${showDim(a.dim)}) into ${to} (${showDim(b.dim)}): different dimensions.`);
    return pow10(a.exp10 - b.exp10);
  }
  /** The quantity kind of a dimension (architecture §6.6), or null when no kind matches. */
  function kindOf(dim, text) {
    const key = `${dim.M},${dim.L},${dim.T}`;
    const table = { '0,1,0': 'length', '0,2,0': 'area', '0,4,0': 'inertia', '1,0,0': 'mass', '0,0,1': 'time', '1,1,-2': 'force', '1,-1,-2': 'stress',
      '1,0,-2': 'stiffness', '1,-3,0': 'density', '0,1,-1': 'velocity', '0,1,-2': 'acceleration', '0,0,0': 'dimensionless' };
    if (key === '1,2,-2') return /J/.test(text) ? 'energy' : 'moment'; // the joule and the newton metre share a dimension
    return table[key] || null;
  }
  /**
   * Converts a value: convert(value, from, to), or convert({ value, from, to }) as an experiment calls it.
   * Values: { value } in `to`. The sign is kept; the physical quantity is unchanged, only its unit.
   */
  function convert(value, from, to) {
    const inp = isObj(value) ? value : { value, from, to };
    const errors = [];
    if (!isNum(inp.value)) errors.push({ field: 'value', msg: 'value must be a finite number.' });
    const a = parse(inp.from), b = parse(inp.to);
    if (!a.ok) errors.push({ field: 'from', msg: a.errors[0].msg });
    if (!b.ok) errors.push({ field: 'to', msg: b.errors[0].msg });
    if (a.ok && b.ok && !sameDim(a.dim, b.dim)) errors.push({ field: 'to', msg: `cannot convert ${inp.from} (${showDim(a.dim)}) into ${inp.to} (${showDim(b.dim)}): different dimensions.` });
    if (errors.length) return bad(errors);
    const kind = kindOf(b.dim, `${inp.from} ${inp.to}`);
    const kinds = kind ? { value: kind } : {};
    // Dividing by an exact 10^|n| (rather than multiplying by the inexact 10^-|n|) keeps the result correctly rounded.
    const n = a.exp10 - b.exp10;
    return ok({ value: inp.value, from: inp.from, to: inp.to }, { value: n < 0 ? inp.value / pow10(-n) : inp.value * pow10(n), factor: pow10(n) },
      Object.assign(kinds, { factor: 'ratio' }), ['exact-si-prefixes']);
  }
  /**
   * F-X8 stage 1, area scaling: a square of side `side` (m). Values (SI, or counts and ratios): the side and the
   * area, the length factor (mm per m) and the area factor (mm² per m², its square), and how many 1 mm squares fit
   * along a side and in the whole square (numerically the side in mm and the area in mm²). Stage 2 (the stress
   * consequence, unit B2) is not part of this function.
   */
  function areaScale(input) {
    if (!isObj(input) || !isNum(input.side) || input.side <= 0) return bad([{ field: 'side', msg: 'side must be a positive, finite length in metres.' }]);
    const s = input.side, kL = factor('m', 'mm'), kA = factor('m^2', 'mm^2');
    const area = s * s;
    return ok({ side: s }, { side: s, area, lengthFactor: kL, areaFactor: kA, squaresPerSide: s * kL, squares: area * kA },
      { side: 'length', area: 'area', lengthFactor: 'ratio', areaFactor: 'ratio', squaresPerSide: 'count', squares: 'count' },
      ['exact-si-prefixes', 'square-section']);
  }

  /* =====================================================================
   * gravity: F_g = m·g (W is reserved for work, §6.5). g is always passed explicitly.
   * ===================================================================== */
  /** Standard gravity g_n = 9.80665 m/s², exact by definition (3rd CGPM, 1901); TrussLab's self-weight uses it. */
  const STANDARD_G = 9.80665;
  /**
   * Surface gravity of other bodies for F-X2. Every value is approximate (gravity varies with place and height on a
   * body) and carries its source (DEC-12). Earth uses the conventional standard value.
   */
  const BODIES = deepFreeze({
    earth: { name: 'Earth', value: STANDARD_G, approximate: true,
      source: { citation: 'Conférence générale des poids et mesures, 3rd meeting (1901): declaration fixing the standard acceleration of gravity', date: '1901', kind: 'definition',
        claim: 'g_n = 980.665 cm/s² = 9.80665 m/s², a conventional value; actual surface gravity on Earth varies by place, about 9.78 to 9.83 m/s².' } },
    moon: { name: 'Moon', value: 1.62, approximate: true,
      source: { citation: 'NASA Goddard Space Flight Center, NSSDCA, Moon Fact Sheet (D. R. Williams), https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html', date: '2026-12-07',
        locator: 'Bulk parameters, "Surface gravity (m/s2)"', kind: 'approximate', claim: 'Surface gravity of the Moon: 1.62 m/s².' } },
    mars: { name: 'Mars', value: 3.73, approximate: true,
      source: { citation: 'NASA Goddard Space Flight Center, NSSDCA, Mars Fact Sheet (D. R. Williams), https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html', date: '2026-12-07',
        locator: 'Bulk parameters, "Surface gravity (mean) (m/s2)"', kind: 'approximate', claim: 'Mean surface gravity of Mars: 3.73 m/s².' } },
  });
  /** The weight (gravitational force) of a mass: F_g = m·g. m ≥ 0 in kg, g ≥ 0 in m/s², both required. */
  function weight(input) {
    const errors = [];
    if (!isObj(input)) return bad([{ field: 'input', msg: 'weight needs { m, g }.' }]);
    if (!isNum(input.m) || input.m < 0) errors.push({ field: 'm', msg: 'm (mass, kg) must be a finite number ≥ 0.' });
    if (!isNum(input.g) || input.g < 0) errors.push({ field: 'g', msg: 'g (gravitational acceleration, m/s²) must be given as a finite number ≥ 0; it is never assumed.' });
    if (errors.length) return bad(errors);
    return ok({ m: input.m, g: input.g }, { Fg: input.m * input.g, m: input.m, g: input.g }, { Fg: 'force', m: 'mass', g: 'acceleration' },
      ['uniform-gravity', 'weight-acts-towards-the-body-centre']);
  }

  /* =====================================================================
   * scenes: descriptions of a result for the page to draw (§7.4). Roles, not colours; numbers as q-tokens; no physics.
   * A scene builder returns null for a result that is not ok.
   * ===================================================================== */
  const q = (sym, name, value, kind) => ({ q: { sym, name, value, kind } });

  /**
   * F-X1 (and F-X5): the forces of a vec.resultant result drawn from one point, with their dashed components, and
   * the resultant when opts.showResultant is true. Arrow lengths are drawn at a common scale (the largest force has
   * length 1 in drawing units), so equal forces in different directions have equal arrows.
   */
  function forceArrowsScene(result, opts) {
    if (!result || !result.ok) return null;
    const v = result.values, o = opts || {};
    const forces = [];
    for (let i = 1; `F${i}x` in v; i++) forces.push({ x: v[`F${i}x`], y: v[`F${i}y`], F: v[`F${i}`], angleDeg: v[`F${i}angleDeg`] });
    const big = Math.max(1e-300, ...forces.map((f) => f.F), o.showResultant ? v.R : 0);
    const k = 1 / big;
    const items = [{ kind: 'polygon', role: 'guide', points: [[-0.15, -0.15], [0.15, -0.15], [0.15, 0.15], [-0.15, 0.15]] }];
    const description = [`${forces.length} force${forces.length === 1 ? '' : 's'} act on the block. `];
    forces.forEach((f, i) => {
      const F = f.F;
      items.push({ kind: 'arrow', role: 'force', x1: 0, y1: 0, x2: f.x * k, y2: f.y * k, labelQ: q(`F_${i + 1}`, `force ${i + 1}`, F, 'force').q });
      if (f.x !== 0 && f.y !== 0) {
        items.push({ kind: 'arrow', role: 'guide', dashed: true, x1: 0, y1: 0, x2: f.x * k, y2: 0, labelQ: q(`F_${i + 1}x`, `x-component of force ${i + 1}`, f.x, 'force').q });
        items.push({ kind: 'arrow', role: 'guide', dashed: true, x1: f.x * k, y1: 0, x2: f.x * k, y2: f.y * k, labelQ: q(`F_${i + 1}y`, `y-component of force ${i + 1}`, f.y, 'force').q });
      }
      description.push(`Force ${i + 1}: `, q(`F_${i + 1}`, `force ${i + 1}`, F, 'force'));
      if (f.angleDeg !== undefined) description.push(' at ', q('θ', 'direction', f.angleDeg, 'angle'));
      description.push(', with components ', q('F_x', 'x-component', f.x, 'force'), ' and ', q('F_y', 'y-component', f.y, 'force'), '. ');
    });
    if (o.showResultant) {
      if (v.R > 0) items.push({ kind: 'arrow', role: 'load', x1: 0, y1: 0, x2: v.Rx * k, y2: v.Ry * k, labelQ: q('R', 'resultant', v.R, 'force').q });
      description.push('Resultant: ', q('R', 'resultant', v.R, 'force'), v.R > 0 ? ' at ' : ' (no direction: the forces balance).');
      if (v.R > 0) description.push(q('θ', 'direction', v.angleDeg, 'angle'), '.');
    }
    return { viewBox: [-1.2, -1.2, 2.4, 2.4], items, description };
  }

  /**
   * F-X2: a block of mass m with its weight F_g drawn downwards, a spring scale reading F_g (a force) and a balance
   * reading m (a mass, the same on every body). The arrow's length is F_g against opts.refForce (for example the
   * same mass's weight on Earth, so that scenes for different bodies compare; default: F_g itself, full length), and
   * there is no arrow when F_g = 0. `opts.body` names the place, for the description only.
   */
  function massWeightScene(result, opts) {
    if (!result || !result.ok) return null;
    const o = opts || {}, v = result.values, place = o.body ? ` on ${o.body}` : '';
    const ref = isNum(o.refForce) && o.refForce > 0 ? o.refForce : v.Fg;
    const items = [{ kind: 'polygon', role: 'guide', points: [[-0.3, 0], [0.3, 0], [0.3, 0.4], [-0.3, 0.4]] }];
    if (v.Fg > 0) items.push({ kind: 'arrow', role: 'load', x1: 0, y1: 0.2, x2: 0, y2: 0.2 - 0.8 * Math.min(1, v.Fg / ref), labelQ: q('F_g', 'weight', v.Fg, 'force').q });
    items.push(
      { kind: 'label', role: 'guide', x: 1.0, y: 0.6, text: 'Spring scale', labelQ: q('F_g', 'spring scale reading', v.Fg, 'force').q },
      { kind: 'label', role: 'guide', x: -1.0, y: 0.6, text: 'Balance', labelQ: q('m', 'balance reading', v.m, 'mass').q });
    const description = [`A mass of `, q('m', 'mass', v.m, 'mass'), `${place}, where g = `, q('g', 'gravitational acceleration', v.g, 'acceleration'),
      ', has a weight F_g = m·g = ', q('F_g', 'weight', v.Fg, 'force'), '. A spring scale measures the force; a balance compares masses and reads ', q('m', 'mass', v.m, 'mass'), '.'];
    return { viewBox: [-1.6, -0.8, 3.2, 1.8], items, description };
  }

  /**
   * F-X8 stage 1: the square of a units.areaScale result, with its side dimensioned, and the grid of 1 mm squares
   * drawn when there are at most 40 along a side (otherwise the count is given in the description only).
   */
  function areaScalingScene(result) {
    if (!result || !result.ok) return null;
    const v = result.values, s = v.side;
    const items = [{ kind: 'polygon', role: 'guide', points: [[0, 0], [s, 0], [s, s], [0, s]] },
      { kind: 'dim', role: 'guide', x1: 0, y1: -0.08 * s, x2: s, y2: -0.08 * s, labelQ: q('a', 'side', s, 'length').q }];
    const n = v.squaresPerSide;
    if (n <= 40 && Number.isInteger(n)) {
      const step = s / n;
      for (let i = 1; i < n; i++) {
        items.push({ kind: 'line', role: 'guide', x1: i * step, y1: 0, x2: i * step, y2: s });
        items.push({ kind: 'line', role: 'guide', x1: 0, y1: i * step, x2: s, y2: i * step });
      }
    }
    const description = ['A square of side ', q('a', 'side', s, 'length'), ' has an area of ', q('A', 'area', v.area, 'area'), '. Along each side fit ',
      q('n', 'squares of 1 mm along a side', v.squaresPerSide, 'count'), ' squares of 1 mm, so the whole square holds ', q('N', 'squares of 1 mm²', v.squares, 'count'),
      ' of them: the area factor ', q('k_A', 'mm² per m²', v.areaFactor, 'ratio'), ' is the square of the length factor ', q('k_L', 'mm per m', v.lengthFactor, 'ratio'), '.'];
    return { viewBox: [-0.1 * s, -0.2 * s, 1.2 * s, 1.3 * s], items, description };
  }

  return deepFreeze({
    vec: { fromPolar, add, sub, scale, magnitude, angleDeg, components, resultant },
    units: { PREFIXES, BASES, parse, factor, convert, areaScale },
    gravity: { STANDARD_G, BODIES, weight },
    scenes: { forceArrowsScene, massWeightScene, areaScalingScene },
  });
});
