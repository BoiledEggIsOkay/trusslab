/*
 * Headless tests for physics.js (global TrussPhysics), Phase 2 milestone 2.3 (docs/education/educational-
 * architecture.md §7): vectors, exact unit conversion, gravity and weight, the scene builders of F-X1, F-X2 and
 * F-X8, the result contract, input validation, determinism, the cross-check of vec.resultant against the solver's
 * reactions (§7.5), and the F-X8 part of the vertical-slice check VS5 (§12.4). Run from the project folder:
 *
 *   node test/physics.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/physics.test.js
 *
 * References are written beside each check: SI prefix definitions (k = 10³, m = 10⁻³, µ = 10⁻⁶, M = 10⁶, G = 10⁹),
 * standard gravity g_n = 9.80665 m/s² (3rd CGPM, 1901), F_g = m·g, F_x = F·cos θ, F_y = F·sin θ. The process exits
 * with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const FEA = NODE ? require('../fea-core.js') : (load('fea-core.js'), globalThis.FEA);
const TM = NODE ? require('../model.js') : (load('model.js'), globalThis.TrussModel);
const TP = NODE ? require('../physics.js') : (load('physics.js'), globalThis.TrussPhysics);
const readText = (rel) => (NODE ? require('fs').readFileSync(require('path').join(__dirname, '..', rel), 'utf8') : readFile(rel));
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
const throws = (fn, Type) => { try { fn(); return false; } catch (e) { return !Type || e instanceof Type; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const S3 = Math.sqrt(3) / 2;

testCase('Module', () => {
  check('TrussPhysics has the namespaces vec, units, gravity and scenes, frozen', ['vec', 'units', 'gravity', 'scenes'].every((k) => Object.isFrozen(TP[k])) && Object.isFrozen(TP));
  const src = readText('physics.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  check('physics.js is DOM-free and deterministic (no document, window, storage, clock, randomness or fetch)', !/\b(document|window|localStorage|sessionStorage|location|navigator|Date\.now|new Date|Math\.random|fetch)\b/.test(src));
  check('it uses no other TrussLab module than fea-core.js (never the solver: FEA.analyze is not called)', !/\b(TrussModel|TrussEducation|TrussDesign|TrussCurriculum|TrussLessons)\b/.test(src) && !/FEA\.analyze/.test(src));
  check('no ES module syntax', !/^\s*(import|export)\b/m.test(src));
});

testCase('Vectors: construction and components', () => {
  check('fromPolar at 0°, 90°, 180°, 270° gives exact axis vectors', same(TP.vec.fromPolar({ F: 2, angleDeg: 0 }), { x: 2, y: 0 }) && same(TP.vec.fromPolar({ F: 2, angleDeg: 90 }), { x: 0, y: 2 })
    && same(TP.vec.fromPolar({ F: 2, angleDeg: 180 }), { x: -2, y: 0 }) && same(TP.vec.fromPolar({ F: 2, angleDeg: 270 }), { x: 0, y: -2 }));
  // Roadmap 2.3 acceptance: vec.components exact at 30°, 45° and 60°, as FEA.util.cosSinDeg.
  const c30 = TP.vec.components({ F: 10e3, angleDeg: 30 }), c45 = TP.vec.components({ F: 10e3, angleDeg: 45 }), c60 = TP.vec.components({ F: 10e3, angleDeg: 60 });
  check('components at 30°: F_x = F·√3/2, F_y = F/2 exactly (as cosSinDeg)', c30.values.Fx === 10e3 * S3 && c30.values.Fy === 5e3);
  check('components at 45°: F_x = F_y = F·√2/2 exactly', c45.values.Fx === 10e3 * Math.SQRT1_2 && c45.values.Fy === 10e3 * Math.SQRT1_2);
  check('components at 60°: F_x = F/2, F_y = F·√3/2 exactly', c60.values.Fx === 5e3 && c60.values.Fy === 10e3 * S3);
  check('components at 210° are negative in both directions (exact)', same(TP.vec.components({ F: 4, angleDeg: 210 }).values, { Fx: -4 * S3, Fy: -2 }));
  check('the result contract: ok, inputs, values, kinds (force), assumptions', c30.ok && same(c30.inputs, { F: 10e3, angleDeg: 30 }) && same(c30.kinds, { Fx: 'force', Fy: 'force' }) && c30.assumptions.indexOf('angle-anticlockwise-from-x-deg') >= 0);
  const r = TP.vec.components({ F: 7, angleDeg: 37 });
  near('a general angle recombines: √(F_x² + F_y²) = F', Math.hypot(r.values.Fx, r.values.Fy), 7, 1e-15);
  near('... and atan2(F_y, F_x) = θ', TP.vec.angleDeg({ x: r.values.Fx, y: r.values.Fy }), 37, 1e-14);
  check('a negative magnitude is rejected (reverse the angle instead)', !TP.vec.components({ F: -1, angleDeg: 0 }).ok && throws(() => TP.vec.fromPolar({ F: -1, angleDeg: 0 }), RangeError));
  check('non-finite or missing inputs are rejected, naming the field', !TP.vec.components({ F: NaN, angleDeg: 0 }).ok && !TP.vec.components({ F: 1 }).ok && !TP.vec.components(null).ok && TP.vec.components({ F: 1, angleDeg: Infinity }).errors[0].field === 'input');
  const input = { F: 3, angleDeg: 30 };
  const res = TP.vec.components(input);
  res.inputs.F = 99;
  check('inputs are copied, never shared or mutated', input.F === 3);
});

testCase('Vectors: arithmetic, magnitude and direction', () => {
  check('add sums by components, with negative components', same(TP.vec.add([{ x: 3, y: -2 }, { x: -1, y: 5 }, { x: 0.5, y: 0 }]), { x: 2.5, y: 3 }));
  check('add of an empty list is the zero vector', same(TP.vec.add([]), { x: 0, y: 0 }));
  check('sub: a − b', same(TP.vec.sub({ x: 1, y: 2 }, { x: 4, y: -1 }), { x: -3, y: 3 }));
  check('scale by a negative factor reverses the vector; by 0 gives zero', same(TP.vec.scale({ x: 2, y: -3 }, -2), { x: -4, y: 6 }) && TP.vec.magnitude(TP.vec.scale({ x: 2, y: -3 }, 0)) === 0);
  check('magnitude: the 3-4-5 triangle', TP.vec.magnitude({ x: 3, y: -4 }) === 5 && TP.vec.magnitude({ x: 0, y: 0 }) === 0);
  check('direction on the axes and diagonals is exact, in (−180°, 180°]', [[{ x: 1, y: 0 }, 0], [{ x: 0, y: 2 }, 90], [{ x: -3, y: 0 }, 180], [{ x: 0, y: -1 }, -90],
    [{ x: 1, y: 1 }, 45], [{ x: -1, y: 1 }, 135], [{ x: -2, y: -2 }, -135], [{ x: 5, y: -5 }, -45]].every(([v, a]) => TP.vec.angleDeg(v) === a));
  near('direction of (√3/2, 1/2) is 30°', TP.vec.angleDeg({ x: S3, y: 0.5 }), 30, 1e-14);
  check('a zero vector has no direction: angleDeg throws instead of inventing one', throws(() => TP.vec.angleDeg({ x: 0, y: 0 }), RangeError));
  check('invalid vectors are rejected', throws(() => TP.vec.add([{ x: 1 }]), TypeError) && throws(() => TP.vec.magnitude({ x: NaN, y: 0 }), TypeError) && throws(() => TP.vec.scale({ x: 1, y: 1 }, Infinity), TypeError) && throws(() => TP.vec.add('v'), TypeError));
  const a = { x: 1.25, y: -7 }, b = { x: -3.5, y: 2 };
  check('identities: a + b − b = a, and −1·(−1·a) = a', same(TP.vec.sub(TP.vec.add([a, b]), b), a) && same(TP.vec.scale(TP.vec.scale(a, -1), -1), a));
});

testCase('Vectors: resultant (F-X1, F-X5)', () => {
  const r = TP.vec.resultant([{ F: 10, angleDeg: 0 }, { F: 10, angleDeg: 90 }]);
  check('two perpendicular 10 N forces: R = 10·√2 N at 45°', r.ok && r.values.Rx === 10 && r.values.Ry === 10 && r.values.R === Math.hypot(10, 10) && r.values.angleDeg === 45);
  check('each force\'s components are reported (F1x … F2y), all kind force', r.values.F1x === 10 && r.values.F1y === 0 && r.values.F2x === 0 && r.values.F2y === 10 && r.kinds.F2y === 'force' && r.kinds.angleDeg === 'angle');
  const z = TP.vec.resultant({ forces: [{ F: 5, angleDeg: 30 }, { F: 5, angleDeg: 210 }] });
  check('equal and opposite forces: R = 0 exactly, with no direction (and the assumption says so)', z.ok && z.values.R === 0 && !('angleDeg' in z.values) && z.assumptions.indexOf('zero-resultant-has-no-direction') >= 0);
  const bal = TP.vec.resultant([{ F: 10, angleDeg: 20 }, { F: 10, angleDeg: 140 }, { F: 10, angleDeg: 260 }]);
  check('three 10 N forces 120° apart at general angles balance: R = 0 with no direction, not a direction made of rounding noise', bal.values.R === 0 && bal.values.Rx === 0 && !('angleDeg' in bal.values) && bal.assumptions.indexOf('zero-resultant-has-no-direction') >= 0);
  const tiny = TP.vec.resultant([{ F: 10, angleDeg: 0 }, { F: 10 - 1e-9, angleDeg: 180 }]);
  check('... while a small genuine resultant (1e-9 N of 20 N) is kept, with its direction', tiny.values.R > 0 && tiny.values.angleDeg === 0);
  const ent = TP.vec.resultant([{ F: 6, angleDeg: 330 }, { Fx: 0, Fy: 2 }]);
  check('each force\'s magnitude and direction are reported as entered (330° stays 330°); for components, from them', ent.values.F1 === 6 && ent.values.F1angleDeg === 330 && ent.values.F2 === 2 && ent.values.F2angleDeg === 90 && ent.kinds.F1angleDeg === 'angle');
  const mixed = TP.vec.resultant([{ Fx: 3, Fy: 0 }, { F: 4, angleDeg: 90 }]);
  check('forces given as components or polar mix: 3 N + 4 N perpendicular gives 5 N', mixed.values.R === 5);
  check('an empty or invalid force list is rejected, naming the force', !TP.vec.resultant([]).ok && TP.vec.resultant([{ F: 1, angleDeg: 0 }, { F: 'x' }]).errors[0].field === 'forces[1]');
  check('equal forces in different directions are different forces (F-X1 conclusion): their resultant is not twice either', TP.vec.resultant([{ F: 1, angleDeg: 0 }, { F: 1, angleDeg: 120 }]).values.R < 2);
});

testCase('Cross-check (§7.5): vec.resultant against the solver\'s reactions', () => {
  // A concurrent-force truss (§7.5; the M-X5 shape): two bars from pins A and B meet at C, which carries one
  // inclined load. Each reaction acts along its bar, so the reactions and the load are concurrent at C, and
  // equilibrium gives ΣR + F = 0: the resultant of the solver's reactions is minus the load. Tolerance: the reactions
  // come from a solve (R = K·u − F), so a few ulps of the load's size, 1e-12 relative, are allowed; observed error is
  // of the order of 1e-16.
  const m = TM.emptyModel('cross-check');
  const A = TM.makeNode(0, 0), B = TM.makeNode(4, 0), C = TM.makeNode(1.5, 3);
  m.nodes.push(A, B, C);
  m.members.push(TM.makeMember(A, C, m.groups[0]), TM.makeMember(B, C, m.groups[0]));
  TM.setSupport(A, 'pin'); TM.setSupport(B, 'pin');
  TM.setNodeLoad(m, C, 7e3, -12e3);
  const res = FEA.analyze(TM.toAnalysisInput(m, { loadFactor: 1, targetSF: 1.5 }));
  check('the solver solves the two-bar truss', res.ok);
  check('each reaction acts along its bar (concurrent at C): R_A × (C − A) = 0', Math.abs(res.R[0] * 3 - res.R[1] * 1.5) <= 1e-9 * 13.9e3 && Math.abs(res.R[2] * 3 - res.R[3] * -2.5) <= 1e-9 * 13.9e3);
  const reactions = m.nodes.map((n, i) => ({ Fx: res.R[2 * i], Fy: res.R[2 * i + 1] }));
  const R = TP.vec.resultant(reactions);
  near('resultant of the reactions, x: −7 kN', R.values.Rx, -7e3, 1e-12);
  near('resultant of the reactions, y: +12 kN', R.values.Ry, 12e3, 1e-12);
  const both = TP.vec.resultant(reactions.concat([{ Fx: 7e3, Fy: -12e3 }]));
  check('reactions plus the load balance (whole-truss equilibrium): reported as a zero resultant', both.values.R === 0 && both.assumptions.indexOf('zero-resultant-has-no-direction') >= 0, JSON.stringify(both.values));
});

testCase('Units: exact factors (VS5, F-X8 stage 1)', () => {
  // Roadmap 2.3 acceptance: exact equality, from the SI prefix m = 10⁻³ applied once per power of length.
  check('factor(\'mm\', \'m\') === 1e-3', TP.units.factor('mm', 'm') === 1e-3);
  check('factor(\'mm^2\', \'m^2\') === 1e-6 exactly', TP.units.factor('mm^2', 'm^2') === 1e-6);
  check('factors come from integer exponents: 1 µm⁴ → m⁴ is exactly 1e-24', TP.units.factor('µm^4', 'm^4') === 1e-24);
  check('factor(\'mm^4\', \'m^4\') === 1e-12 exactly', TP.units.factor('mm^4', 'm^4') === 1e-12);
  check('the inverses are exact: m² → mm² is 1e6, m⁴ → mm⁴ is 1e12', TP.units.factor('m^2', 'mm^2') === 1e6 && TP.units.factor('m^4', 'mm^4') === 1e12);
  check('superscripts read as powers: mm² and mm⁴', TP.units.factor('mm²', 'm²') === 1e-6 && TP.units.factor('mm⁴', 'm⁴') === 1e-12);
  check('a linear factor is NOT used for an area or a fourth power (they differ from 1e-3)', TP.units.factor('mm^2', 'm^2') !== TP.units.factor('mm', 'm') && TP.units.factor('mm^4', 'm^4') !== TP.units.factor('mm^2', 'm^2'));
  check('km² → m² is 1e6: the factor depends on the prefix, squared', TP.units.factor('km^2', 'm^2') === 1e6 && TP.units.factor('km', 'm') === 1e3);
  check('the prefixes of F1: k, M, G, m, µ', TP.units.factor('kN', 'N') === 1e3 && TP.units.factor('MPa', 'Pa') === 1e6 && TP.units.factor('GPa', 'Pa') === 1e9 && TP.units.factor('µm', 'm') === 1e-6 && TP.units.factor('μm', 'm') === 1e-6);
  check('derived units: N/mm² is exactly MPa; kN/m → N/m; kN·m → N·m; kg/m³ is SI', TP.units.factor('N/mm^2', 'MPa') === 1 && TP.units.factor('N/mm^2', 'Pa') === 1e6 && TP.units.factor('kN/m', 'N/m') === 1e3 && TP.units.factor('kN·m', 'N·m') === 1e3 && TP.units.factor('kg/m^3', 'kg/m³') === 1);
  check('mass: kg is the SI unit; g → kg 1e-3; t → kg 1e3', TP.units.factor('g', 'kg') === 1e-3 && TP.units.factor('t', 'kg') === 1e3 && TP.units.factor('kg', 'kg') === 1);
  check('GPa → MPa and mm → µm convert between non-SI units exactly', TP.units.factor('GPa', 'MPa') === 1e3 && TP.units.factor('mm', 'µm') === 1e3);
  check('acceleration and velocity: m/s² and m/s', TP.units.factor('m/s^2', 'm/s²') === 1 && TP.units.factor('km/s', 'm/s') === 1e3);
  check('the joule is a newton metre', TP.units.factor('J', 'N·m') === 1 && TP.units.factor('kJ', 'J') === 1e3);
  check('incompatible dimensions throw: a length is not an area, a force is not a mass, a moment of area is not an area', throws(() => TP.units.factor('mm', 'm^2'), RangeError) && throws(() => TP.units.factor('kN', 'kg'), RangeError) && throws(() => TP.units.factor('mm^4', 'mm^2'), RangeError));
  check('unknown units throw, naming them (no feet, inches or centimetres are defined)', throws(() => TP.units.factor('ft', 'm'), RangeError) && throws(() => TP.units.factor('cm', 'm'), RangeError) && throws(() => TP.units.factor('in^2', 'mm^2'), RangeError));
  check('a prefix on a prefix, or on the tonne, is refused', !TP.units.parse('kkg').ok && !TP.units.parse('kt').ok);
});

testCase('Units: parse and convert', () => {
  const p = TP.units.parse('N/mm²');
  check('parse returns the power of ten to SI and the dimension (stress: M L⁻¹ T⁻²)', p.ok && p.exp10 === 6 && same(p.dim, { M: 1, L: -1, T: -2 }));
  check('parse rejects empty text, two slashes, an empty side and unknown symbols, with a message', !TP.units.parse('').ok && !TP.units.parse('m/s/s').ok && !TP.units.parse('/s').ok && /unknown unit "lb"/.test(TP.units.parse('lb').errors[0].msg));
  const c = TP.units.convert(400, 'mm^2', 'm^2');
  check('convert 400 mm² → 4 × 10⁻⁴ m², correctly rounded (exactly the double 4e-4)', c.values.value === 4e-4);
  check('convert reports the kind of the result and the factor used', c.ok && c.kinds.value === 'area' && c.values.factor === 1e-6 && c.assumptions.indexOf('exact-si-prefixes') >= 0);
  check('convert accepts { value, from, to } (how an experiment calls it)', TP.units.convert({ value: 2, from: 'kN', to: 'N' }).values.value === 2000);
  check('the sign is kept and zero stays zero', TP.units.convert(-5, 'kN', 'N').values.value === -5000 && TP.units.convert(0, 'MPa', 'Pa').values.value === 0);
  near('round trip mm⁴ → m⁴ → mm⁴ returns the value', TP.units.convert(TP.units.convert(8.37e6, 'mm^4', 'm^4').values.value, 'm^4', 'mm^4').values.value, 8.37e6, 1e-15);
  check('kinds: second moment of area is inertia; kN·m is a moment; kJ is energy', TP.units.convert(1, 'mm^4', 'm^4').kinds.value === 'inertia' && TP.units.convert(1, 'kN·m', 'N·m').kinds.value === 'moment' && TP.units.convert(1, 'kJ', 'J').kinds.value === 'energy');
  const bad = TP.units.convert(NaN, 'mm', 'mm^2');
  check('invalid value and incompatible units are both reported, by field', !bad.ok && bad.errors.some((e) => e.field === 'value') && bad.errors.some((e) => e.field === 'to' && /different dimensions/.test(e.msg)));
  check('an unknown unit is reported, not thrown', !TP.units.convert(1, 'ft', 'm').ok && TP.units.convert(1, 'ft', 'm').errors[0].field === 'from');
});

testCase('Units: F-X8 stage 1, area scaling', () => {
  const r = TP.units.areaScale({ side: 1 });
  check('a 1 m square holds 1,000 squares of 1 mm along a side and 1,000,000 in all (exact)', r.ok && r.values.squaresPerSide === 1000 && r.values.squares === 1e6);
  check('the area factor is the square of the length factor (exact powers of ten)', r.values.lengthFactor === 1e3 && r.values.areaFactor === 1e6 && r.values.areaFactor === r.values.lengthFactor ** 2);
  const b = TP.units.areaScale({ side: 0.02 });
  near('a 20 mm square bar: area 4 × 10⁻⁴ m²', b.values.area, 4e-4, 1e-15);
  near('... which is 400 squares of 1 mm²', b.values.squares, 400, 1e-13);
  check('values are SI, counts or ratios, with their kinds', same(b.kinds, { side: 'length', area: 'area', lengthFactor: 'ratio', areaFactor: 'ratio', squaresPerSide: 'count', squares: 'count' }));
  check('a non-positive or missing side is rejected', !TP.units.areaScale({ side: 0 }).ok && !TP.units.areaScale({ side: -1 }).ok && !TP.units.areaScale({}).ok && !TP.units.areaScale(null).ok);
});

testCase('Gravity and weight (F-X2)', () => {
  check('standard gravity is 9.80665 m/s², exact by definition', TP.gravity.STANDARD_G === 9.80665);
  check('Earth uses standard gravity; every body is flagged approximate and carries a source (DEC-12)', TP.gravity.BODIES.earth.value === TP.gravity.STANDARD_G
    && Object.keys(TP.gravity.BODIES).every((k) => { const b = TP.gravity.BODIES[k]; return b.approximate === true && b.source && b.source.citation && b.source.date && b.source.kind && b.source.claim; }));
  check('the Moon and Mars values are the NASA fact-sheet values (1.62 and 3.73 m/s², mean)', TP.gravity.BODIES.moon.value === 1.62 && TP.gravity.BODIES.mars.value === 3.73 && /Surface gravity \(mean\)/.test(TP.gravity.BODIES.mars.source.locator));
  check('the bodies are frozen (no experiment can change g for another)', Object.isFrozen(TP.gravity.BODIES.moon) && throws(() => { 'use strict'; TP.gravity.BODIES.moon.value = 9; }) && TP.gravity.BODIES.moon.value === 1.62);
  const w = TP.gravity.weight({ m: 10, g: TP.gravity.STANDARD_G });
  check('weight is a force; mass and g keep their own kinds', w.ok && w.kinds.Fg === 'force' && w.kinds.m === 'mass' && w.kinds.g === 'acceleration');
  near('F_g = m·g: 10 kg on Earth weighs 98.0665 N (to double precision)', w.values.Fg, 98.0665, 1e-15);
  const moon = TP.gravity.weight({ m: 10, g: TP.gravity.BODIES.moon.value });
  near('the same 10 kg on the Moon weighs 16.2 N, while its mass is unchanged', moon.values.Fg, 16.2, 1e-15);
  check('... the mass in the result is the same on both bodies (a balance reads the same)', moon.values.m === w.values.m);
  check('zero mass weighs nothing; zero g gives no weight', TP.gravity.weight({ m: 0, g: 9.80665 }).values.Fg === 0 && TP.gravity.weight({ m: 5, g: 0 }).values.Fg === 0);
  check('weight is proportional to mass: doubling m doubles F_g', TP.gravity.weight({ m: 20, g: 3.73 }).values.Fg === 2 * TP.gravity.weight({ m: 10, g: 3.73 }).values.Fg);
  check('g is never assumed: omitting it is an error', !TP.gravity.weight({ m: 10 }).ok && TP.gravity.weight({ m: 10 }).errors[0].field === 'g');
  check('negative or non-finite mass or g are rejected', !TP.gravity.weight({ m: -1, g: 9.8 }).ok && !TP.gravity.weight({ m: 1, g: -9.8 }).ok && !TP.gravity.weight({ m: Infinity, g: 9.8 }).ok && !TP.gravity.weight(null).ok);
  check('dimensions: kg · m/s² is a newton (the units module agrees)', TP.units.factor('kg·m/s^2', 'N') === 1);
});

testCase('Scenes (§7.4): descriptions of results, no physics', () => {
  const kinds = ['line', 'arrow', 'circle', 'polygon', 'label', 'dim'], roles = ['force', 'reaction', 'load', 'member', 'ground', 'pivot', 'guide'];
  const finiteGeom = (it) => ['x', 'y', 'x1', 'y1', 'x2', 'y2'].every((k) => !(k in it) || Number.isFinite(it[k])) && (!it.points || it.points.every((p) => p.every(Number.isFinite)));
  const valid = (sc) => sc && sc.viewBox.length === 4 && sc.viewBox.every(Number.isFinite) && sc.items.every((it) => kinds.indexOf(it.kind) >= 0 && roles.indexOf(it.role) >= 0 && finiteGeom(it))
    && sc.description.every((t) => typeof t === 'string' || (t.q && Number.isFinite(t.q.value) && t.q.kind));
  const r = TP.vec.resultant([{ F: 10, angleDeg: 30 }, { F: 5, angleDeg: 120 }]);
  const fa = TP.scenes.forceArrowsScene(r, { showResultant: true });
  check('F-X1: valid kinds, roles and finite geometry; numbers as q-tokens', valid(fa));
  check('F-X1: one arrow per force, its two dashed components, and the resultant', fa.items.filter((i) => i.role === 'force').length === 2 && fa.items.filter((i) => i.dashed).length === 4 && fa.items.some((i) => i.role === 'load' && i.labelQ.value === r.values.R));
  check('F-X1: arrow lengths share one scale (the longer force has the longer arrow, in the ratio of the forces)', (() => {
    const a = fa.items.filter((i) => i.role === 'force').map((i) => Math.hypot(i.x2 - i.x1, i.y2 - i.y1));
    return Math.abs(a[0] / a[1] - 2) < 1e-12;
  })());
  check('F-X1: the description carries the computed values, not retyped ones', fa.description.some((t) => t.q && t.q.value === r.values.F1x));
  const w = TP.gravity.weight({ m: 3, g: TP.gravity.BODIES.mars.value });
  const mw = TP.scenes.massWeightScene(w, { body: 'Mars' });
  check('F-X2: the weight arrow points down, labelled with F_g; the balance shows the mass', valid(mw) && mw.items.some((i) => i.role === 'load' && i.y2 < i.y1 && i.labelQ.value === w.values.Fg) && mw.items.some((i) => i.labelQ && i.labelQ.kind === 'mass' && i.labelQ.value === 3));
  const earthW = TP.gravity.weight({ m: 3, g: TP.gravity.STANDARD_G }).values.Fg;
  const len = (sc) => { const a = sc.items.find((i) => i.role === 'load'); return a ? a.y1 - a.y2 : 0; };
  near('F-X2: drawn against the Earth weight, the Mars arrow is shorter in the ratio of the weights', len(TP.scenes.massWeightScene(w, { refForce: earthW })) / len(TP.scenes.massWeightScene(TP.gravity.weight({ m: 3, g: TP.gravity.STANDARD_G }), { refForce: earthW })), w.values.Fg / earthW, 1e-12);
  check('F-X2: no weight arrow when F_g = 0', !TP.scenes.massWeightScene(TP.gravity.weight({ m: 0, g: 9.80665 })).items.some((i) => i.role === 'load'));
  const as = TP.scenes.areaScalingScene(TP.units.areaScale({ side: 0.02 }));
  check('F-X8: a 20 mm square drawn with 20 × 20 squares of 1 mm (19 + 19 grid lines)', valid(as) && as.items.filter((i) => i.kind === 'line').length === 38);
  const big = TP.scenes.areaScalingScene(TP.units.areaScale({ side: 1 }));
  check('F-X8: for 1 m the million squares are given in the description, not drawn', big.items.filter((i) => i.kind === 'line').length === 0 && big.description.some((t) => t.q && t.q.value === 1e6));
  check('a scene of a failed result is null', TP.scenes.forceArrowsScene(TP.vec.resultant([]), {}) === null && TP.scenes.massWeightScene(TP.gravity.weight({ m: 1 })) === null && TP.scenes.areaScalingScene(null) === null);
  const src = readText('physics.js');
  const body = src.slice(src.indexOf('function forceArrowsScene'), src.indexOf('return deepFreeze({\n    vec:'));
  check('scene builders call no physics function and compute no magnitude or direction (they only lay out their result)', !/\b(weight|resultant|components|convert|areaScale|factor|angleDeg|magnitude|fromPolar)\(|Math\.(hypot|atan2|cos|sin|sqrt)\b/.test(body));
  check('F-X1: the direction described is the one entered (330°), read from the result', TP.scenes.forceArrowsScene(TP.vec.resultant([{ F: 2, angleDeg: 330 }])).description.some((t) => t.q && t.q.kind === 'angle' && t.q.value === 330));
});

testCase('Determinism', () => {
  const run = () => JSON.stringify([TP.vec.resultant([{ F: 3.3, angleDeg: 17 }, { F: 8, angleDeg: 200 }]), TP.units.convert(123, 'mm^4', 'm^4'), TP.gravity.weight({ m: 2.5, g: 1.62 }),
    TP.scenes.forceArrowsScene(TP.vec.resultant([{ F: 1, angleDeg: 10 }]), { showResultant: true }), TP.units.areaScale({ side: 0.035 })]);
  check('the same inputs give byte-identical results and scenes, call after call', run() === run());
});

out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
