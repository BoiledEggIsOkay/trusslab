/*
 * Headless tests for education.js (global TrussEducation): the guided first truss (milestone 6), worked
 * calculations and predictions (milestone 7), free-body diagrams and the method of joints (milestone 8),
 * and the Solver Explorer (milestone 9). Every value is compared with a closed-form or hand-statics
 * reference, or with the solver's own result object. Run from the project folder:
 *
 *   node test/education.test.js
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc test/education.test.js
 *
 * The process exits with a non-zero code if any check fails.
 */
'use strict';

const NODE = typeof require === 'function';
const FEA = NODE ? require('../fea-core.js') : (load('fea-core.js'), globalThis.FEA);
const TM = NODE ? require('../model.js') : (load('model.js'), globalThis.TrussModel);
const ED = NODE ? require('../education.js') : (load('education.js'), globalThis.TrussEducation);
const out = typeof console !== 'undefined' && console.log ? console.log.bind(console) : print;

let passed = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) passed++;
  else failures.push(detail ? `${name}: ${detail}` : name);
  out(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
/** Relative-error check. With want = 0, |got| is compared with tol instead. */
function near(name, got, want, tol) {
  const err = want === 0 ? Math.abs(got) : Math.abs(got / want - 1);
  check(name, err <= tol, `got ${got}, expected ${want}, error ${err.toExponential(2)} > ${tol}`);
}
function same(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  check(name, a === b, `got ${a}, expected ${b}`);
}
/** Runs one group of checks; an exception counts as a failure instead of stopping the suite. */
function testCase(title, fn) {
  try { fn(); } catch (err) { failures.push(`${title}: threw ${err}`); out(`FAIL  ${title}: threw ${err}`); }
}
const analyse = (m, opts) => FEA.analyze(TM.toAnalysisInput(m, opts || { loadFactor: 1, targetSF: 1.5 }));
/** A model built step by step with the model API, as a learner builds it on the page. */
function triangle(upTo) {
  const m = TM.emptyModel('Triangle');
  const A = TM.makeNode(0, 0), B = TM.makeNode(4, 0), C = TM.makeNode(2, 3);
  if (upTo >= 1) m.nodes.push(A, B, C);
  if (upTo >= 2) m.members.push(TM.makeMember(A, B, m.groups[0]), TM.makeMember(B, C, m.groups[0]), TM.makeMember(C, A, m.groups[0]));
  if (upTo >= 3) { TM.setSupport(A, 'pin'); TM.setSupport(B, 'rollerX'); }
  if (upTo >= 4) TM.setNodeLoad(m, C, 0, -10e3);
  return { m, A, B, C };
}

testCase('Loading and API', () => {
  check('TrussEducation is a frozen object', typeof ED === 'object' && Object.isFrozen(ED));
  check('education.js loaded and works with no DOM present', typeof document === 'undefined' && typeof ED.buildProgress === 'function');
});

/* ---------- milestone 6: the guided first truss ---------- */
testCase('The guided first truss: each step is checked from the model and the solver result', () => {
  const ids = ED.BUILD_STEPS.map((s) => s.id);
  same('five steps in order', ids, ['nodes', 'members', 'supports', 'load', 'solved']);
  for (let k = 0; k <= 4; k++) {
    const { m } = triangle(k), r = m.members.length ? analyse(m) : null;
    const p = ED.buildProgress(m, r);
    const want = k === 4 ? -1 : k; // after k steps, step k (0-based) is next; all done after the load is solved
    check(`after ${k} step(s) the next step is ${want === -1 ? 'none (all done)' : ids[want]}`, p.next === want, `next ${p.next}`);
    check(`... and exactly the first ${k === 4 ? 5 : k} step(s) are done`, p.steps.filter((s) => s.done).length === (k === 4 ? 5 : k));
  }
  const { m: full } = triangle(4), r = analyse(full);
  check('the finished triangle is solved by the real solver', r.ok && ED.buildProgress(full, r).stable);
  // closed form: R_A = R_B = 5 kN; joint A: N_AC·3/√13 = −5 kN, N_AB = −N_AC·2/√13 = +10/3 kN
  near('the bar to the apex carries −5√13/3 kN (joint A)', r.members[2].force, -5000 * Math.sqrt(13) / 3, 1e-12);
  near('the tie carries +10/3 kN (joint A)', r.members[0].force, 10000 / 3, 1e-12);
});

testCase('The guided first truss: steps count only in order, and a mechanism is reported', () => {
  const { m, C } = triangle(2);
  TM.setNodeLoad(m, C, 0, -10e3); // a load before the supports
  const p = ED.buildProgress(m, analyse(m));
  check('a load applied before the supports does not complete the load step', p.next === 2 && !p.steps[3].done);
  check('... and the unsupported triangle is reported as a mechanism', p.mechanism && !p.stable);
  const { m: m2, B } = triangle(4);
  TM.setSupport(B, 'none');
  const r2 = analyse(m2), p2 = ED.buildProgress(m2, r2);
  check('removing the roller leaves too few restraints: the supports step is open again', p2.next === 2);
});

testCase('Next-step hints follow the model', () => {
  check('empty model: place nodes', /placing nodes/.test(ED.nextStepHint(TM.emptyModel(), null)));
  check('nodes only: connect them', /Connect the nodes/.test(ED.nextStepHint(triangle(1).m, null)));
  const t2 = triangle(2).m;
  check('no supports: add at least three restraints', /three restraints/.test(ED.nextStepHint(t2, analyse(t2))));
  const t3 = triangle(3).m;
  check('supported but unloaded: apply a load', /Apply a load/.test(ED.nextStepHint(t3, analyse(t3))));
  const t4 = triangle(4).m;
  check('solved: select a member', /Select a member/.test(ED.nextStepHint(t4, analyse(t4))));
  const mech = TM.buildExample('mechanism');
  check('a mechanism: the hint says how to fix it', /move without resistance/.test(ED.nextStepHint(mech, analyse(mech))));
});

/* ---------- milestone 7: worked calculations ---------- */
testCase('Worked calculation of a member: every value is the solver\'s, and the A-frame closed form holds', () => {
  // A-frame (model.js example): pins at (0, 0) and (6, 0), apex (3, 4), 100 kN down at the apex; sin θ = 0.8
  const m = TM.buildExample('aframe'), before = JSON.stringify(TM.serialize(m)), r = analyse(m);
  const k = 0, mr = r.members[k], calc = ED.memberCalc(m, r, k);
  const step = (id) => calc.steps.concat(calc.checks).find((s) => s.id === id);
  check('the calculation has geometry, deformation, force, stress and strain steps, then the checks',
    calc.steps.map((s) => s.id).join() === 'geometry,deformation,force,stress,strain' && calc.checks.map((s) => s.id).join() === 'yield,euler,buckling,governing');
  near('closed form: N = −P/(2 sin θ) = −62.5 kN', step('force').result.value, -62500, 1e-12);
  check('every result is the solver\'s value, not a recomputation', step('deformation').result.value === mr.elong && step('force').result.value === mr.force &&
    step('stress').result.value === mr.stress && step('strain').result.value === mr.strain && step('euler').result.value === mr.Pcr && step('governing').result.value === mr.sf);
  const t = Object.fromEntries(step('deformation').terms.map((x) => [x.sym, x.value]));
  near('δ substituted by hand, c(u_xj − u_xi) + s(u_yj − u_yi), agrees with the solver\'s δ', t.c * (t.u_xj - t.u_xi) + t.s * (t.u_yj - t.u_yi), mr.elong, 1e-12);
  const f = Object.fromEntries(step('force').terms.map((x) => [x.sym, x.value]));
  near('N = (E·A/L)·δ by hand agrees with the solver\'s N', f.E * f.A / f.L * f['δ'], mr.force, 1e-14);
  near('σ = N/A agrees with the solver\'s σ = E·ε', mr.force / mr.A, mr.stress, 1e-14);
  near('ε = δ/L', mr.elong / mr.L, mr.strain, 1e-15);
  near('P_cr = π²EI/L² (K = 1) is the solver\'s P_cr', ED.PI2 * mr.E * mr.I / (mr.L * mr.L), mr.Pcr, 1e-15);
  near('SF_yield = σ_y/|σ|', mr.fy / Math.abs(mr.stress), mr.sfYield, 1e-15);
  near('SF_buckling = P_cr/|N|', mr.Pcr / Math.abs(mr.force), mr.sfBuckling, 1e-15);
  check('the governing SF is the smaller of the two', step('governing').result.value === Math.min(mr.sfYield, mr.sfBuckling));
  const g = Object.fromEntries(step('geometry').terms.map((x) => [x.sym, x.value]));
  near('L = √(Δx² + Δy²) = 5 m', Math.hypot(g['Δx'], g['Δy']), 5, 1e-15);
  check('the model is not changed by the calculation', JSON.stringify(TM.serialize(m)) === before);
});

testCase('Worked calculation: a tension member has no buckling check; unstable results give none', () => {
  const m = TM.buildExample('pratt'), r = analyse(m);
  const k = r.members.findIndex((x) => x.state === 'tension'), calc = ED.memberCalc(m, r, k);
  check('a tension member: yield, Euler load and governing SF, but no buckling check', calc.checks.map((s) => s.id).join() === 'yield,euler,governing');
  check('its governing SF is the yield SF', calc.checks.find((s) => s.id === 'governing').result.value === r.members[k].sfYield);
  const mech = TM.buildExample('mechanism');
  check('an unstable model gives no calculation (never numbers for a mechanism)', ED.memberCalc(mech, analyse(mech), 0) === null && ED.nodeCalc(mech, analyse(mech), 0) === null);
});

testCase('Joint equilibrium from the solver\'s forces closes at every node of every stable example', () => {
  for (const [key] of TM.EXAMPLES) {
    if (key === 'mechanism') continue;
    const m = TM.buildExample(key), r = analyse(m);
    let worst = 0, reactOk = true;
    m.nodes.forEach((n, i) => {
      const j = ED.jointForces(m, r, i);
      worst = Math.max(worst, Math.hypot(j.residual.fx, j.residual.fy) / r.summary.Fref);
      if (j.R.supported) {
        const sx = j.members.reduce((t, x) => t + x.fx, 0), sy = j.members.reduce((t, x) => t + x.fy, 0);
        if (Math.abs(-(j.F.fx + sx) - j.R.rx) > 1e-9 * r.summary.Fref || Math.abs(-(j.F.fy + sy) - j.R.ry) > 1e-9 * r.summary.Fref) reactOk = false;
      }
    });
    check(`${key}: ΣF = F + R + Σ N·e = 0 at every node (worst ${worst.toExponential(1)} of F_ref)`, worst < 1e-9);
    check(`${key}: at every support, R = −(F + Σ N·e) agrees with the solver's R = K·u − F`, reactOk);
  }
  // direction: a tension member pulls the node toward its other end
  const m = TM.buildExample('pratt'), r = analyse(m), kT = r.members.findIndex((x) => x.state === 'tension');
  const j = ED.jointForces(m, r, r.members[kT].i), f = j.members.find((x) => x.member === kT);
  const b = m.nodes[r.members[kT].j], a = m.nodes[r.members[kT].i];
  check('a tension member pulls its node toward the other end', f.fx * (b.x - a.x) + f.fy * (b.y - a.y) > 0);
});

testCase('Worked calculation of a node: |u| and the reaction', () => {
  const m = TM.buildExample('aframe'), r = analyse(m);
  const apex = m.nodes.findIndex((n) => n.x === 3 && n.y === 4), pin = m.nodes.findIndex((n) => n.x === 0 && n.y === 0);
  const ca = ED.nodeCalc(m, r, apex), cp = ED.nodeCalc(m, r, pin);
  near('|u| at the apex is the solver\'s', ca.steps[0].result.value, r.nodes[apex].u, 0);
  check('a free node has no reaction step; a support has one', ca.steps.length === 1 && cp.steps.length === 2 && cp.steps[1].id === 'reaction');
  near('closed form: the left pin carries R_y = +50 kN', cp.joint.R.ry, 50000, 1e-12);
  near('... and R_x = +37.5 kN (the bar pushes the pin outward: 62.5 × 0.6)', cp.joint.R.rx, 37500, 1e-12);
});

/* ---------- milestone 7: predictions ---------- */
testCase('Predictions are checked against the solver\'s own tension, compression and zero', () => {
  const m = TM.buildExample('aframe'), r = analyse(m);
  const res = ED.checkPredictions(m, r, ['compression', 'tension']);
  check('two answers, one right (both bars are in compression)', res.answered === 2 && res.correct === 1 && res.complete && res.items[0].correct && !res.items[1].correct);
  check('the answer is the solver\'s classification', res.items.every((x, k) => x.actual === r.members[k].state));
  const part = ED.checkPredictions(m, r, ['compression', null]);
  check('an unanswered member is neither right nor complete', part.answered === 1 && !part.complete && !part.items[1].correct);
  check('no check for a mechanism', ED.checkPredictions(TM.buildExample('mechanism'), analyse(TM.buildExample('mechanism')), []) === null);
});

testCase('Zero-force rules: each one found is confirmed by the solver', () => {
  const found = {};
  for (const [key] of TM.EXAMPLES) {
    if (key === 'mechanism') continue;
    const m = TM.buildExample(key), r = analyse(m);
    r.members.forEach((mr, k) => {
      const rule = ED.zeroForceRule(m, r, k);
      if (rule) { found[key] = (found[key] || []).concat(`M${k + 1}`); check(`${key} M${k + 1}: the ${rule.type} rule at N${rule.node + 1} agrees with the solver (zero force)`, mr.state === 'zero'); }
    });
  }
  check('the Pratt truss has a zero-force member that a joint rule explains', !!found.pratt && found.pratt.length >= 1, JSON.stringify(found));
  const m = TM.buildExample('cantilever'), r = analyse(m), z = r.members.findIndex((x) => x.state === 'zero');
  const why = ED.predictionReason(m, r, z);
  check('the reason for a zero-force member carries the solver\'s δ and N and the rule', why.state === 'zero' && why.force === r.members[z].force && (why.rule === null || typeof why.rule.type === 'string'));
  check('the prediction exercises are existing examples', ED.PREDICTION_EXERCISES.every((x) => TM.EXAMPLES.some(([k]) => k === x.example)));
});

/* ---------- Phase 1, milestones 1.1 and 1.2: static determinacy and zero-force reasons ---------- */
/** A model from coordinates, members (node index pairs), supports and nodal loads. */
function build(pts, mem, sup, loads) {
  const m = TM.emptyModel('Test');
  const N = pts.map(([x, y]) => { const n = TM.makeNode(x, y); m.nodes.push(n); return n; });
  mem.forEach(([a, b]) => m.members.push(TM.makeMember(N[a], N[b], m.groups[0])));
  sup.forEach(([i, t]) => TM.setSupport(N[i], t));
  loads.forEach(([i, fx, fy]) => TM.setNodeLoad(m, N[i], fx, fy));
  return m;
}
/** A square with both diagonals on a pin and a roller: r = 3, degree 1 (internally indeterminate). */
const squareX = () => build([[0, 0], [2, 0], [2, 2], [0, 2]], [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]], [[0, 'pin'], [1, 'rollerX']], [[2, 10e3, -5e3]]);
/** A three-hinged truss on two pins: a rigid triangle A(0,0)–(2,0)–C(2,3) and, joined at the crown hinge C, a
 *  square C(2,3)–(5,3)–E(5,0)–(3,0) with both diagonals (internally redundant). r = 4, degree 1, but c = 1, so
 *  its reactions are statically determinate (three-hinged statics), while one member force is not. */
const threeHinged = () => build([[0, 0], [2, 0], [2, 3], [5, 3], [5, 0], [3, 0]], [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2], [2, 4], [3, 5]], [[0, 'pin'], [4, 'pin']], [[2, 0, -10e3]]);

testCase('staticDeterminacy: reactions and member forces classified from the solver\'s count (milestone 1.1)', () => {
  const sd = (key) => ED.staticDeterminacy(analyse(TM.buildExample(key)));
  // the nine examples (r and degree probed against FEA.analyze; blueprint §4.12)
  for (const key of ['pratt', 'howe', 'warren', 'fink', 'inclined']) {
    const s = sd(key);
    check(`${key} (r = 3, degree 0): reactions from the whole truss, member forces from statics`, s.applicable && s.r === 3 && s.degree === 0 && s.reactionsFrom === 'whole-truss' && s.forcesFromStatics === true, JSON.stringify(s));
  }
  for (const key of ['aframe', 'cantilever']) {
    const s = sd(key);
    check(`${key} (r = 4, degree 0): determinate, reactions from statics with joint equations, never 'stiffness'`, s.applicable && s.r === 4 && s.degree === 0 && s.reactionsFrom === 'statics' && s.forcesFromStatics === true, JSON.stringify(s));
  }
  const st = sd('settlement');
  check('settlement example (r = 4, degree 1): reactions from the stiffness solution, member forces not from statics alone', st.applicable && st.r === 4 && st.degree === 1 && st.reactionsFrom === 'stiffness' && st.forcesFromStatics === false, JSON.stringify(st));
  check('... and the wording does not claim that statics cannot find them', /stiffness solution/.test(st.reason) && /does not claim that a hand solution is impossible/.test(st.reason) && !/cannot be found|impossible to find|statics cannot/.test(st.reason));
  const me = sd('mechanism');
  check('mechanism: not applicable, no classification (no numbers for an unstable model)', me.applicable === false && me.reactionsFrom === null && me.forcesFromStatics === null && /unstable/.test(me.reason));
  // a triangle on a pin and a roller (the guided build): determinate, r = 3
  const tri = triangle(4), rt = analyse(tri.m), stt = ED.staticDeterminacy(rt);
  check('a triangle on a pin and a roller: whole-truss reactions, determinate', rt.ok && stt.reactionsFrom === 'whole-truss' && stt.forcesFromStatics === true);
  // reaction and member-force classifications are distinct
  const sq = squareX(), rs = analyse(sq), ss = ED.staticDeterminacy(rs);
  check('a square with both diagonals on a pin and a roller (r = 3, degree 1): whole-truss reactions, but not every member force from statics',
    rs.ok && rs.determinacy.r === 3 && rs.determinacy.degree === 1 && ss.reactionsFrom === 'whole-truss' && ss.forcesFromStatics === false, JSON.stringify(ss));
  check('... and its reason puts the redundancy inside the truss, never in the supports (with r = 3 there is no external redundancy)',
    /inside the truss/.test(ss.reason) && !/redundancy is in the supports/.test(ss.reason), ss.reason);
  const th = threeHinged(), rh = analyse(th), sh = ED.staticDeterminacy(rh);
  check('a three-hinged truss with a redundant half (r = 4, degree 1): conservatively \'stiffness\', not a mechanism', rh.ok && rh.determinacy.r === 4 && rh.determinacy.degree === 1 && sh.reactionsFrom === 'stiffness' && sh.forcesFromStatics === false, JSON.stringify(sh));
  // ... whose reactions are nevertheless the three-hinged statics: ΣM_A = 0 gives E_y = 10 kN × 2 m / 5 m = 4 kN, A_y = 6 kN;
  // the moment of the left part about the crown hinge C(2, 3): −2·A_y + 3·A_x = 0 gives A_x = 4 kN, E_x = −4 kN
  near('three-hinged statics: A_x = 4 kN (hand statics)', rh.nodes[0].rx, 4e3, 1e-12);
  near('three-hinged statics: A_y = 6 kN', rh.nodes[0].ry, 6e3, 1e-12);
  near('three-hinged statics: E_x = −4 kN', rh.nodes[4].rx, -4e3, 1e-12);
  near('three-hinged statics: E_y = 4 kN', rh.nodes[4].ry, 4e3, 1e-12);
  check('... so the reason for \'stiffness\' names internal hinges as the case statics can still solve', /internal hinges/.test(sh.reason));
  check('staticDeterminacy reads the result and never changes it', (() => { const before = JSON.stringify(rs.determinacy); ED.staticDeterminacy(rs); return JSON.stringify(rs.determinacy) === before; })());
  check('no result: not applicable', ED.staticDeterminacy(null).applicable === false);
});

testCase('Zero-force reasons: joint rules with their assumptions, and symmetry only where it is exact (milestone 1.2)', () => {
  const reasons = (m, r) => r.members.map((x, k) => ED.zeroForceReason(m, r, k).type);
  // every zero-force member of every stable example gets a reason, and only zero-force members do
  for (const [key] of TM.EXAMPLES) {
    if (key === 'mechanism') continue;
    const m = TM.buildExample(key), r = analyse(m), t = reasons(m, r);
    check(`${key}: a reason other than 'none' exactly for the members the solver classifies as zero`, r.members.every((x, k) => (x.state === 'zero') === (t[k] !== 'none')), JSON.stringify(t));
  }
  const p = TM.buildExample('pratt'), rp = analyse(p);
  check('Pratt M15: the collinear-pair rule (three members, two in line, unloaded and unsupported joint)', ED.zeroForceReason(p, rp, 14).type === 'collinear-pair');
  const c = TM.buildExample('cantilever'), rc = analyse(c);
  check('cantilever M11: the collinear-pair rule', ED.zeroForceReason(c, rc, 10).type === 'collinear-pair');
  // the two-member rule: a node added off the line of two new members, unloaded, as in the smoke test
  const tri = triangle(4);
  const D = TM.makeNode(5, 3); tri.m.nodes.push(D); tri.m.members.push(TM.makeMember(tri.C, D, tri.m.groups[0]), TM.makeMember(D, tri.B, tri.m.groups[0]));
  const rt = analyse(tri.m);
  check('two non-collinear members at an unloaded, unsupported joint: both zero by the two-member rule', rt.ok && [3, 4].every((k) => rt.members[k].state === 'zero' && ED.zeroForceReason(tri.m, rt, k).type === 'two-members'));
  // the rules do not apply at a loaded joint: load the Pratt joint of M15's collinear pair
  const pl = TM.buildExample('pratt'), rp0 = analyse(pl), node = ED.zeroForceRule(pl, rp0, 14).node;
  TM.setNodeLoad(pl, pl.nodes[node], 0, -20e3);
  const rpl = analyse(pl);
  check('a load at that joint invalidates the rule: no rule, and the solver finds M15 loaded', ED.zeroForceRule(pl, rpl, 14) === null && rpl.members[14].state !== 'zero' && ED.zeroForceReason(pl, rpl, 14).type === 'none');
  // ... nor at a supported joint: the inclined example's supported nodes each have two members at an angle, and carry force
  const inc = TM.buildExample('inclined'), ri = analyse(inc);
  check('two members at a supported joint: no rule fires, and both carry force (the reaction balances them)', ri.members.every((x, k) => x.state !== 'zero' && ED.zeroForceRule(inc, ri, k) === null));
  // E6: the Warren example's zero diagonals are explained by symmetry plus joint equilibrium
  const w = TM.buildExample('warren'), rw = analyse(w), zw = rw.members.map((x, k) => (x.state === 'zero' ? k : -1)).filter((k) => k >= 0);
  same('Warren: the solver finds exactly M14 and M15 zero', zw.map((k) => `M${k + 1}`), ['M14', 'M15']);
  const r14 = ED.zeroForceReason(w, rw, 13);
  check('Warren M14: symmetric-pair, partner M15, at the top joint N9 on the line of symmetry x = 10 m', r14.type === 'symmetric-pair' && r14.partner === 14 && r14.node === 8 && Math.abs(r14.axisX - 10) < 1e-12, JSON.stringify(r14));
  check('... and no joint rule applies there (E6)', ED.zeroForceRule(w, rw, 13) === null && ED.zeroForceRule(w, rw, 14) === null);
  // symmetry alone is not a zero-force test: mirror members carry equal, non-zero forces
  near('Warren mirror pair M13 and M16 carry equal forces', rw.members[15].force, rw.members[12].force, 1e-12);
  check('... which are not zero, so they get no zero-force reason', rw.members[12].state === 'tension' && ED.zeroForceReason(w, rw, 12).type === 'none' && ED.zeroForceReason(w, rw, 15).type === 'none');
  // an unsymmetric load: the same geometry, but M14 and M15 now carry force
  const wa = TM.buildExample('warren'); TM.setNodeLoad(wa, wa.nodes[1], 0, -60e3);
  const rwa = analyse(wa);
  check('Warren with an unsymmetric load: M14 and M15 carry force, and symmetry is not claimed', rwa.members[13].state !== 'zero' && rwa.members[14].state !== 'zero' && ED.zeroForceReason(wa, rwa, 13).type === 'none');
  // a symmetric load on the axis joint itself: symmetric, but the joint is loaded, so the pair is not zero
  const wc = TM.buildExample('warren'); TM.setNodeLoad(wc, wc.nodes[8], 0, -30e3);
  const rwc = analyse(wc);
  check('Warren loaded at the axis joint N9: symmetric, but the diagonals are loaded and no symmetric-pair reason is given', rwc.members[13].state !== 'zero' && ED.zeroForceReason(wc, rwc, 13).type === 'none');
  // the symmetry argument is used only for a statically determinate truss: add a redundant top member N8–N10
  const wr = TM.buildExample('warren'); wr.members.push(TM.makeMember(wr.nodes[7], wr.nodes[9], wr.members[6].group));
  const rwr = analyse(wr);
  check('Warren with a redundant member (degree 1): M14 and M15 still zero, but symmetric-pair is not claimed',
    rwr.ok && rwr.determinacy.degree === 1 && rwr.members[13].state === 'zero' && ED.zeroForceReason(wr, rwr, 13).type === 'load-specific', ED.zeroForceReason(wr, rwr, 13).type);
  // ... and only where the other members at the axis joint are horizontal: here a vertical member on the axis joins it
  const vt = build([[0, 0], [4, 0], [8, 0], [4, 3]], [[0, 1], [1, 2], [0, 3], [3, 2], [1, 3]], [[0, 'pin'], [2, 'rollerX']], [[0, 0, -10e3], [2, 0, -10e3]]);
  const rvt = analyse(vt);
  check('a symmetric pair meeting a vertical member at the axis joint: zero here, but not explained by symmetry (load-specific)',
    rvt.ok && rvt.determinacy.degree === 0 && rvt.members[2].state === 'zero' && ED.zeroForceReason(vt, rvt, 2).type === 'load-specific', ED.zeroForceReason(vt, rvt, 2).type);
  // the settlement example (degree 1): zero members without a rule are load-specific, never symmetric-pair
  const s = TM.buildExample('settlement'), rs = analyse(s), ts = reasons(s, rs);
  check('settlement example (indeterminate): M1 and M15 are load-specific, M19 and M23 follow the collinear-pair rule', ts[0] === 'load-specific' && ts[14] === 'load-specific' && ts[18] === 'collinear-pair' && ts[22] === 'collinear-pair' && !ts.includes('symmetric-pair'), JSON.stringify(ts));
  // the prediction reason carries the full zero-force reason
  const why = ED.predictionReason(w, rw, 13);
  check('predictionReason carries the zero-force reason (and keeps the joint rule field)', why.zero && why.zero.type === 'symmetric-pair' && why.rule === null);
  check('an unstable result: no reason', ED.zeroForceReason(TM.buildExample('mechanism'), analyse(TM.buildExample('mechanism')), 0).type === 'none');
});

/* ---------- milestone 8: free-body diagrams and the method of joints ---------- */
testCase('Free-body diagram: the forces on an isolated joint balance (ΣFx = ΣFy = 0)', () => {
  const m = TM.buildExample('aframe'), r = analyse(m);
  const apex = m.nodes.findIndex((n) => n.x === 3 && n.y === 4), d = ED.fbd(m, r, apex);
  same('at the apex: two members and the load, no reaction', d.forces.map((f) => f.kind), ['member', 'member', 'load']);
  check('both bars are in compression, so they push on the apex: the force points from the bar\'s far end toward the joint',
    d.forces.filter((f) => f.kind === 'member').every((f) => f.N < 0 && f.fx * f.ex + f.fy * f.ey < 0));
  // closed form: each bar −62.5 kN; vertical components 2 × 62.5 × 0.8 = 100 kN up, balancing the 100 kN load
  near('ΣFy of the two bars is +100 kN (closed form 2 × 62.5 × 0.8)', d.forces.filter((f) => f.kind === 'member').reduce((t, f) => t + f.fy, 0), 100000, 1e-12);
  check('ΣFx and ΣFy are zero within the solver\'s tolerance', d.balanced && Math.abs(d.sumFx) <= d.tol && Math.abs(d.sumFy) <= d.tol);
  const pin = m.nodes.findIndex((n) => n.x === 0 && n.y === 0), dp = ED.fbd(m, r, pin);
  check('at the pin: the bar and the reaction', dp.forces.map((f) => f.kind).join() === 'member,reaction' && dp.balanced);
  for (const [key] of TM.EXAMPLES) {
    if (key === 'mechanism') continue;
    const mm = TM.buildExample(key), rr = analyse(mm);
    check(`${key}: every joint's free-body diagram balances`, mm.nodes.every((n, i) => !rr.nodes[i].active || ED.fbd(mm, rr, i).balanced));
  }
  check('no free-body diagram for a mechanism', ED.fbd(TM.buildExample('mechanism'), analyse(TM.buildExample('mechanism')), 0) === null);
});

testCase('Method of joints: solving joint by joint reproduces the solver\'s forces', () => {
  const m = TM.buildExample('aframe'), r = analyse(m);
  const apex = m.nodes.findIndex((n) => n.x === 3 && n.y === 4);
  const ex = ED.jointExercise(m, r, apex, new Set());
  check('the apex has two unknowns and can be solved', ex.solvable && ex.unknowns.length === 2);
  check('the joint\'s 2 × 2 solution is the solver\'s N = −62.5 kN for both bars', ex.solution.every((s) => Math.abs(s.N / -62500 - 1) < 1e-12));
  for (const [key] of TM.EXAMPLES) {
    if (key === 'mechanism') continue;
    const mm = TM.buildExample(key), rr = analyse(mm), known = new Set();
    let ok = true, guard = 0, j;
    while ((j = ED.nextJoint(mm, rr, known)) >= 0 && guard++ < 200) {
      const e = ED.jointExercise(mm, rr, j, known);
      for (const s of e.solution) { if (Math.abs(s.N - rr.members[s.member].force) > 1e-9 * rr.summary.Fref) ok = false; known.add(s.member); }
    }
    const dg = rr.determinacy.degree;
    check(`${key}: every joint solution equals the solver's N${dg === 0 ? ', and every member is reached (determinate)' : ` (degree of indeterminacy ${dg}: ${known.size} of ${mm.members.length} reached)`}`,
      ok && (dg !== 0 || known.size === mm.members.length), `${known.size} of ${mm.members.length}`);
  }
});

testCase('Method of joints: too many unknowns and collinear unknowns are recognised', () => {
  const m = TM.buildExample('pratt'), r = analyse(m);
  const counts = m.nodes.map((n, i) => ED.jointExercise(m, r, i, new Set()).unknowns.length);
  const busy = counts.findIndex((c) => c > 2);
  check('a joint with more than two unknown members cannot be solved yet', busy >= 0 && ED.jointExercise(m, r, busy, new Set()).reason === 'too-many');
  // a bottom-chord joint whose third member is known leaves two collinear chord members: not solvable from that joint
  const n2 = m.nodes.findIndex((n) => n.x === 3 && n.y === 0);
  const at = r.members.map((x, k) => k).filter((k) => r.members[k].i === n2 || r.members[k].j === n2);
  const notChord = at.filter((k) => Math.abs(r.members[k].s) > 1e-9);
  const ex = ED.jointExercise(m, r, n2, new Set(notChord));
  check('two unknown members in one line at a joint: reported as collinear', at.length === 3 && notChord.length === 1 && ex.reason === 'collinear' && !ex.solvable, `members ${at}, reason ${ex.reason}`);
});

testCase('Method of joints: answers are judged on size and sign', () => {
  const m = TM.buildExample('aframe'), r = analyse(m), apex = m.nodes.findIndex((n) => n.x === 3 && n.y === 4);
  const ex = ED.jointExercise(m, r, apex, new Set()), [a, b] = ex.unknowns.map((u) => u.member);
  const res = ED.checkJointAnswers(r, ex, { [a]: -62.4e3, [b]: 62.5e3 });
  check('−62.4 kN for −62.5 kN is right (rounded hand calculation, within 1 %)', res[0].correct);
  check('+62.5 kN for −62.5 kN: the size is right, the sign (direction) is wrong', !res[1].correct && res[1].sizeOk && !res[1].signOk);
  const none = ED.checkJointAnswers(r, ex, {});
  check('no answer is not right', none.every((x) => !x.correct && x.answer === null));
  const far = ED.checkJointAnswers(r, ex, { [a]: -70e3, [b]: -62.5e3 });
  check('−70 kN is wrong; −62.5 kN is right', !far[0].correct && far[1].correct);
});

/* ---------- milestone 9: Solver Explorer ---------- */
testCase('Solver Explorer: the stages read the solver\'s own matrices, and every relation holds', () => {
  for (const key of ['aframe', 'inclined', 'pratt', 'settlement']) {
    const m = TM.buildExample(key), before = JSON.stringify(TM.serialize(m)), r = analyse(m), ex = ED.explorer(m, r);
    const n = r.ndof;
    check(`${key}: fourteen stages, all available for a stable model`, ex.stages.length === 14 && ex.stages.every((s) => s.available));
    check(`${key}: DOFs are ordered node by node, x then y (labels "ix", "iy", primed in a rotated frame)`, m.nodes.every((nd, i) => ex.labels[2 * i].startsWith(`${i + 1}x`) && ex.labels[2 * i + 1].startsWith(`${i + 1}y`)));
    let kmax = 0;
    for (let a = 0; a < n * n; a++) kmax = Math.max(kmax, Math.abs(r.K[a]));
    // assembly: K is the sum of every member's kᵉ at its DOFs (plain summation here; the solver compensates its sums)
    const Ksum = new Float64Array(n * n);
    r.members.forEach((mr, k) => ED.assemblyContribution(r, k).forEach((c) => { Ksum[c.row * n + c.col] += c.value; }));
    let dmax = 0, asym = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { dmax = Math.max(dmax, Math.abs(Ksum[a * n + b] - r.K[a * n + b])); asym = Math.max(asym, Math.abs(r.K[a * n + b] - r.K[b * n + a])); }
    check(`${key}: K equals the sum of the element contributions (within ${(dmax / kmax).toExponential(1)} of max|K|)`, dmax <= 1e-12 * kmax);
    check(`${key}: K is exactly symmetric`, asym === 0);
    let tmax = 0;
    r.members.forEach((mr, k) => { const t = ED.memberTransformation(r, k); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) tmax = Math.max(tmax, Math.abs(t.ke[a][b] - t.solverKe[a][b]) / mr.k); });
    check(`${key}: Tᵀ·k·T reproduces each solver kᵉ (within ${tmax.toExponential(1)} of E·A/L)`, tmax <= 1e-15);
    check(`${key}: the free and restrained DOFs partition all active DOFs`, ex.free.length + ex.fixed.length === r.nodes.filter((x) => x.active).length * 2 && ex.free.every((d) => !ex.fixed.includes(d)));
    let kffOk = true;
    for (let a = 0; a < r.nf; a++) for (let b = 0; b < r.nf; b++) if (r.Kff[a * r.nf + b] !== r.Kt[ex.free[a] * n + ex.free[b]]) kffOk = false;
    check(`${key}: K_ff is K′ restricted to the free DOFs, entry for entry`, kffOk);
    check(`${key}: the solver's u_f satisfies K_ff·u_f = b_f (relative residual ${ex.residual ? ex.residual.rel.toExponential(1) : 'n/a'})`, !ex.residual || ex.residual.rel < 1e-12);
    // member forces from the displacements, and reactions R = K·u − F
    let nOk = true;
    r.members.forEach((mr) => { const d = mr.c * (r.u[2 * mr.j] - r.u[2 * mr.i]) + mr.s * (r.u[2 * mr.j + 1] - r.u[2 * mr.i + 1]); if (Math.abs(mr.k * d - mr.force) > 1e-9 * r.summary.Fref) nOk = false; });
    check(`${key}: N = (E·A/L)·[c, s]·(u_j − u_i) for every member`, nOk);
    let rOk = true;
    for (const d of ex.fixed) { let s = -r.F[d]; for (let b = 0; b < n; b++) s += r.K[d * n + b] * r.u[b]; if (Math.abs(s - r.R[d]) > 1e-9 * r.summary.Fref && !ex.rotated.length) rOk = false; }
    check(`${key}: R = K·u − F at the restrained DOFs${ex.rotated.length ? ' (rotated frames: checked through equilibrium instead)' : ''}`, rOk);
    check(`${key}: the model is not changed`, JSON.stringify(TM.serialize(m)) === before);
    const r2 = analyse(m);
    check(`${key}: a second analysis gives identical matrices (deterministic)`, r2.K.every((v, a) => v === r.K[a]) && r2.Kff.every((v, a) => v === r.Kff[a]));
  }
});

testCase('Solver Explorer: entry contributions, size guidance and an unstable model', () => {
  const m = TM.buildExample('aframe'), r = analyse(m), ex = ED.explorer(m, r);
  const apexX = 4; // apex is node 3: DOFs 4 (x) and 5 (y)
  const c = ED.entryContributions(r, apexX, apexX);
  check('K[3x, 3x] at the apex collects one term from each bar', c.length === 2);
  near('... and their sum is the assembled entry', c.reduce((t, x) => t + x.value, 0), r.K[apexX * r.ndof + apexX], 1e-15);
  near('closed form: K[3x, 3x] = 2·(E·A/L)·c² = 2 × (200 GPa × 1000 mm² / 5 m) × 0.36', r.K[apexX * r.ndof + apexX], 2 * (200e9 * 1000e-6 / 5) * 0.36, 1e-14);
  check('the A-frame has 6 DOFs: within the table size guidance', ex.ndof === 6 && !ex.tooLarge && ex.nf === 2);
  check('the settlement truss (36 DOFs) is beyond it', ED.explorer(TM.buildExample('settlement'), analyse(TM.buildExample('settlement'))).tooLarge);
  const mech = TM.buildExample('mechanism'), rm = analyse(mech), em = ED.explorer(mech, rm);
  check('an unstable model: K and K_ff are shown, but no stage after the reduced matrix', em && em.stages.slice(0, 10).every((s) => s.available) && em.stages.slice(10).every((s) => !s.available) && !em.solved && !!em.mechanism);
});

/* ---------- report ---------- */
out('');
out(`${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((f) => out(`  - ${f}`));
  if (typeof process !== 'undefined') process.exitCode = 1;
  else throw new Error(`${failures.length} check(s) failed`);
}
