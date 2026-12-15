/*!
 * lessons.js - the TrussLab curriculum (global TrussLessons), milestone 11. DOM-free.
 *
 * Every lesson has the same parts: title, objectives, prerequisites, introduction, explanation,
 * equations, variables, a worked example, an interactive model or activity, practice, an understanding
 * check, a summary and common misconceptions; most end with a challenge. Worked examples are functions
 * of the real model and the solver's result (never fabricated numbers): they return quantities in SI
 * units that the page formats. Challenges are judged on objective criteria from the model, the solver
 * and the stored progress: stability, the number of restraints, members and nodes, member stress, the
 * loads applied, and a completed prediction exercise. No challenge judges buckling, mass or deflection
 * (corrected in Phase 1, E12). Written reasoning is never graded.
 *
 * Lesson progress is stored apart from the model, under its own key, with the storage object passed in.
 * Version 1 (`trusslab.learn.v1`, milestone 11) is kept unchanged; version 2 (`trusslab.learn.v2`, Phase 2
 * milestone 2.5) stores the evidence records of assessment.js, with numbered backups, newer-version refusal,
 * verified writes and an additive, idempotent merge of version 1 facts (docs/education/educational-architecture.md
 * §10). It runs in browsers (global TrussLessons), Node.js and JavaScriptCore, after fea-core.js, model.js,
 * education.js and design.js; the version 2 functions also need assessment.js (and a curriculum registry passed in).
 */
(function (root, factory) {
  'use strict';
  const req = (name, file) => root[name] || (typeof require === 'function' ? require(file) : undefined);
  const FEA = req('FEA', './fea-core.js'), TM = req('TrussModel', './model.js'), TE = req('TrussEducation', './education.js'), TD = req('TrussDesign', './design.js');
  if (!FEA || !TM || !TE || !TD) throw new Error('lessons.js needs fea-core.js, model.js, education.js and design.js: load them first.');
  const api = factory(FEA, TM, TE, TD);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrussLessons = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FEA, TM, TE, TD) {
  'use strict';
  const q = (sym, name, value, kind) => ({ sym, name, value, kind });
  const restraintCount = (m) => m.nodes.reduce((t, n) => { const r = TM.supportRestraint(n.support); return t + (r.fixX ? 1 : 0) + (r.fixY ? 1 : 0); }, 0);
  const node = (m, x, y) => m.nodes.findIndex((n) => Math.abs(n.x - x) < 1e-9 && Math.abs(n.y - y) < 1e-9);

  /* =====================================================================
   * The lessons
   * ===================================================================== */
  const LESSONS = [
    {
      id: 'trusses', number: 1, title: 'Understanding trusses',
      objectives: ['Name the parts of a truss: nodes (joints), members, supports and loads.', 'Explain why trusses are built from triangles.', 'State the assumptions of an ideal pin-jointed truss, and use the count m + r − 2j.'],
      prerequisites: ['None: this is the starting point.'],
      intro: 'A truss is a frame of straight members joined at their ends. Bridges, roofs, cranes and towers use trusses because they carry large loads with little material.',
      explanation: [
        'The joints are called nodes. In an ideal truss every joint is a frictionless pin, so a member cannot pass a bending moment from one joint to the next. Loads are applied only at the nodes.',
        'With pins at both ends and loads only at the nodes, a member can only be pulled or pushed along its own line. That force is its axial force. It is the only force a truss member carries.',
        'A triangle of three members cannot change shape unless one of its members changes length. A rectangle of four members can fold into a parallelogram without any member stretching. That is why trusses are made of triangles.',
        'Counting helps: with m members, r restraints from the supports and j joints, m + r − 2j < 0 means too few members or restraints (the truss can move), 0 means just enough if they are well placed, and > 0 means more than needed (statically indeterminate). The count is necessary, not sufficient: badly placed members can still leave a mechanism.',
      ],
      equations: [{ eq: 'm + r − 2j', meaning: 'the Maxwell count: each joint gives two equilibrium equations (x and y); members and restraints are the unknown forces' }],
      variables: [['m', 'number of members', ''], ['r', 'number of restraints (a pin gives 2, a roller 1)', ''], ['j', 'number of joints', '']],
      model: 'warren',
      worked(m, r) {
        if (!r || !r.determinacy) return null;
        const d = r.determinacy;
        return [
          { text: 'The Warren truss has m members', q: q('m', 'members', d.m, 'count') },
          { text: 'its supports give r restraints (a pin and a roller)', q: q('r', 'restraints', d.r, 'count') },
          { text: 'and it has j joints', q: q('j', 'joints', d.j, 'count') },
          { text: `so m + r − 2j = ${d.m} + ${d.r} − 2 × ${d.j}`, q: q('m + r − 2j', 'count', d.degree, 'count') },
          { text: d.degree === 0 && r.ok ? 'Zero, and the solver confirms the truss is stable: it is statically determinate.' : r.ok ? 'The solver confirms the truss is stable.' : 'The solver finds a mechanism.' },
        ];
      },
      interactive: { activity: 'build', text: 'Build a triangle yourself, step by step, in the guided activity.' },
      practice: 'Open the Warren truss, select a member, and read its axial force in the Inspector. Is it the only force the member carries?',
      check: [
        { q: 'Why are trusses made of triangles?', options: ['Triangles look stronger', 'A triangle cannot change shape unless a member changes length', 'Triangles use the most material'], answer: 1, why: 'A triangle of pin-jointed members is rigid; a square can fold into a parallelogram with no member changing length.' },
        { q: 'In an ideal truss, where do loads act?', options: ['Anywhere along a member', 'Only at the nodes', 'Only at the supports'], answer: 1, why: 'Loads act at the nodes. Then each member, pinned at both ends, carries only an axial force.' },
        { q: 'A truss has m = 5, r = 3 and j = 4. What is m + r − 2j?', options: ['0', '1', '−1'], answer: 0, why: '5 + 3 − 2 × 4 = 0: just enough members and restraints, if they are well placed.' },
      ],
      summary: 'A truss is a triangulated frame of pin-jointed members loaded at its nodes, so each member carries one axial force. m + r − 2j is a first check of whether there are enough members and restraints.',
      misconceptions: [
        ['A truss member bends like a beam.', 'In the ideal pin-jointed truss no member bends: it is only pulled or pushed along its axis.'],
        ['m + r − 2j = 0 guarantees a stable truss.', 'It is necessary but not sufficient: members can be arranged so that a part still moves. The solver checks the real stiffness matrix.'],
      ],
      challenge: { id: 'stable-truss', text: 'Build your own stable, loaded truss with at least 3 members (for example with the guided activity), then check it here.',
        criteria: [{ id: 'members', label: 'at least 3 members', test: (m) => m.members.length >= 3 }, { id: 'stable', label: 'stable (the solver finds no mechanism)', test: (m, r) => !!(r && r.ok) }, { id: 'loaded', label: 'loaded at a node', test: (m) => m.nodes.some((n) => { const L = TM.nodeLoad(m, n); return L.fx !== 0 || L.fy !== 0; }) }] },
    },
    {
      id: 'axial', number: 2, title: 'Tension and compression',
      objectives: ['Tell tension from compression, and give their sign convention.', 'Recognise zero-force members, and explain them by joint equilibrium.', 'Predict member forces before reading the solver.'],
      prerequisites: ['Lesson 1: Understanding trusses.'],
      intro: 'Every member of a loaded truss is pulled, pushed, or not loaded at all. Knowing which is the first step in reading any truss.',
      explanation: [
        'A member in tension is stretched: it gets longer and pulls on the joints at its ends. A member in compression is squeezed: it gets shorter and pushes on its joints.',
        'TrussLab, like most engineering software, gives tension a positive axial force (N > 0) and compression a negative one (N < 0). On the canvas tension is blue with a plus sign and compression orange with a minus sign; a member carrying nothing is dashed.',
        'Some members carry no force under a given load: zero-force members. Two joint rules find many of them, in an ideal truss whose joint is in equilibrium. At a joint with no load and no support where only two members meet, not in line, both must be zero: neither could be balanced by the other. At a joint with no load and no support where three members meet and two are in line, the third must be zero. Neither rule applies at a joint that carries a load or a support reaction: that force can balance the members. Zero-force members still matter: they brace the truss and can carry force under other loads.',
        'A member is not zero-force because it looks unimportant, is short, or has a mirror image. Symmetry alone proves nothing: in a symmetric truss under symmetric loads, mirror members carry equal forces, and most of those forces are not zero. In the Warren truss the two diagonals that meet at the unloaded top joint on the line of symmetry are zero for a reason that combines symmetry with equilibrium: the truss is statically determinate and its loads and reactions are symmetric, so the two diagonals carry equal forces; at that joint the other members are horizontal, so vertical equilibrium needs the two equal forces to cancel. Under an unsymmetric load they carry force.',
        'In a bridge truss under gravity loads, the top chord is usually squeezed and the bottom chord stretched, like the top and bottom of a bent ruler. The diagonals depend on which way they lean.',
      ],
      equations: [{ eq: 'N > 0: tension,  N < 0: compression,  N = 0: zero force', meaning: 'the sign convention of the axial force' }],
      variables: [['N', 'axial force of a member', 'kN']],
      model: 'pratt',
      worked(m, r) {
        if (!r || !r.ok) return null;
        const c = r.summary.counts, z = r.members.findIndex((x) => x.state === 'zero');
        const top = r.members.findIndex((x) => x.state === 'compression'), bot = r.members.findIndex((x) => x.state === 'tension');
        const rule = z >= 0 ? TE.zeroForceRule(m, r, z) : null;
        const out = [
          { text: `In the Pratt truss, ${c.tension} members are in tension, ${c.compression} in compression and ${c.zero} carry no force.` },
          { text: `For example M${bot + 1} is stretched`, q: q(`N (M${bot + 1})`, 'axial force', r.members[bot].force, 'force') },
          { text: `and M${top + 1} is squeezed`, q: q(`N (M${top + 1})`, 'axial force', r.members[top].force, 'force') },
        ];
        if (z >= 0) out.push({ text: `M${z + 1} carries no force${rule ? `: at N${rule.node + 1} three members meet, two of them in line, and nothing else acts there` : ''}.` });
        return out;
      },
      interactive: { activity: 'predict', text: 'Predict every member of the Pratt truss, then check your answers against the solver.' },
      practice: 'Before you check, find the member that carries nothing. Then check which members you got wrong, and read why.',
      check: [
        { q: 'The solver gives N = −45 kN for a member. What is it doing?', options: ['It is stretched (tension)', 'It is squeezed (compression)', 'It carries nothing'], answer: 1, why: 'A negative axial force is compression: the member shortens and pushes on its joints.' },
        { q: 'At an unloaded, unsupported joint, two members meet at 90°. What are their forces?', options: ['Equal and opposite', 'Both zero', 'Impossible to know'], answer: 1, why: 'Each member can only push or pull along its own line; at 90° neither can balance the other, so both are zero.' },
        { q: 'Is a zero-force member useless?', options: ['Yes, it can be removed', 'No: it braces the truss and can carry force under other loads'], answer: 1, why: 'Removing it can make the truss a mechanism, or overload it under another load case.' },
      ],
      summary: 'Tension (N > 0) stretches a member and pulls on its joints; compression (N < 0) squeezes it and pushes. Zero-force members follow from joint equilibrium and still brace the truss.',
      misconceptions: [
        ['Force flows through the truss from member to member, one after another.', 'Equilibrium is simultaneous: every joint is balanced at once. There is no sequence, and in an indeterminate truss no single path.'],
        ['A zero-force member can always be removed.', 'It may brace a compression member against buckling, keep the truss stable, or carry load in another case.'],
        ['Two members that are mirror images of each other, in a symmetric truss, carry no force.', 'Symmetric loads on a symmetric, statically determinate truss give mirror members equal forces, not zero forces. They are zero only where the equilibrium of a joint also requires it.'],
      ],
      challenge: { id: 'predict-all', text: 'In the prediction activity, get every member of the Pratt truss right (you may try again as often as you like).',
        criteria: [{ id: 'predicted', label: 'all Pratt members predicted correctly', test: (m, r, p) => !!(p && p.exercises && p.exercises['predict:pratt']) }] },
    },
    {
      id: 'supports', number: 3, title: 'Supports and reactions',
      objectives: ['Describe pins, rollers and custom restraints by the degrees of freedom they fix.', 'Explain what a reaction is and why it occurs.', 'Check the reactions with the equilibrium of the whole truss.'],
      prerequisites: ['Lesson 1: Understanding trusses.'],
      intro: 'A truss rests on supports. The supports stop it from moving, and to do so they push or pull on it: those forces are the reactions.',
      explanation: [
        'In 2D a joint can move in two directions, x and y: two degrees of freedom. A pin fixes both. An ideal (frictionless) roller fixes only the direction normal (perpendicular) to the surface it rolls on, and lets the joint move freely along that surface. On a horizontal surface it fixes vertical movement (roller u_y = 0); against a vertical wall it fixes horizontal movement (roller u_x = 0); an inclined roller fixes the movement normal to its incline. A custom support fixes x′ and/or y′ of a frame turned by an angle α.',
        'A reaction appears in each fixed direction. It is exactly the force needed to keep that degree of freedom where it is, so a roller\'s reaction acts normal to its surface. In TrussLab every restraint works both ways: a reaction can push or pull. A real roller may lift off if it is pulled, so check the sign of each reaction. In the solver, R = K·u − F at the restrained degrees of freedom.',
        'The whole truss is in equilibrium: ΣF_x = 0, ΣF_y = 0 and ΣM = 0 about any point. With exactly three independent restraints (a pin and a roller), these three equations give the three reactions by hand, before any member force is known. With more restraints they are not enough on their own. This A-frame has two pins (four restraints) and is still statically determinate: its reactions follow from statics with the equations of the joints as well. A truss with more unknowns than equilibrium equations (m + r − 2j > 0) is statically indeterminate: at least one force depends on how the members deform (compatibility), and TrussLab takes it from the stiffness solution.',
        'Three well-placed restraints are enough to hold a 2D truss: a pin and a roller is the classic choice. Fewer, or three that all point through one point or are all parallel, leave it free to move.',
      ],
      equations: [{ eq: 'ΣF_x = 0,  ΣF_y = 0,  ΣM = 0', meaning: 'equilibrium of the whole truss: the reactions balance the loads' }, { eq: 'R = K·u − F', meaning: 'how the solver computes the reactions at the restrained degrees of freedom' }],
      variables: [['R_x, R_y', 'reaction components at a support', 'kN'], ['F', 'applied loads', 'kN']],
      model: 'aframe',
      worked(m, r) {
        if (!r || !r.ok) return null;
        const a = node(m, 0, 0), b = node(m, 6, 0);
        const sumRy = r.nodes.reduce((t, n) => t + n.ry, 0), sumFy = Array.from({ length: m.nodes.length }, (_, i) => r.F[2 * i + 1]).reduce((t, v) => t + v, 0);
        return [
          { text: 'The A-frame carries a load at its apex. The total applied load in y is', q: q('ΣF_y', 'applied loads', sumFy, 'force') },
          { text: 'The left pin pushes up with', q: q('R_y (N1)', 'reaction', r.nodes[a].ry, 'force') },
          { text: 'and the right pin with', q: q('R_y (N2)', 'reaction', r.nodes[b].ry, 'force') },
          { text: 'Together they balance the load: ΣR_y + ΣF_y =', q: q('ΣF_y total', 'residual', sumRy + sumFy, 'force') },
          { text: 'The pins also push inward and outward along x: the left pin', q: q('R_x (N1)', 'reaction', r.nodes[a].rx, 'force') },
        ];
      },
      interactive: { activity: 'fbd', text: 'Open the free-body diagram of a support node: see the reaction balance the member forces.' },
      practice: 'Change the right pin of the A-frame to a roller (support tool S, Roller u_y = 0). The solver now reports a mechanism. Why? (Hint: what stops the two bars from spreading apart?)',
      check: [
        { q: 'How many restraints does a roller give?', options: ['0', '1', '2'], answer: 1, why: 'A roller fixes one direction: normal to the surface it rolls on. It leaves the joint free to move along that surface.' },
        { q: 'Why does a reaction occur?', options: ['Supports are always loaded', 'To keep a fixed degree of freedom from moving, the support must push or pull', 'Because of gravity only'], answer: 1, why: 'The reaction is the force the support needs to apply so that the restrained direction does not move.' },
        { q: 'A truss has only two rollers, both rolling horizontally. Is it stable?', options: ['Yes', 'No: nothing stops it sliding along x'], answer: 1, why: 'Both rollers only resist vertical movement, so the whole truss can slide horizontally: a mechanism.' },
      ],
      summary: 'Each support fixes one or two degrees of freedom, and supplies a reaction in each; a roller fixes the direction normal to its surface. The reactions balance the loads: ΣF_x = ΣF_y = ΣM = 0 for the whole truss. These three equations alone give the reactions when there are exactly three independent restraints.',
      misconceptions: [
        ['More supports always make a truss safer.', 'Extra restraints make it indeterminate: forces then depend on stiffness, and settlements or temperature can load it.'],
        ['A roller only ever pushes, so the model can never give a pulling reaction.', 'In TrussLab, as in most analysis, a restraint works both ways, so a roller reaction can come out pulling. A real roller may lift off if it is pulled: check the sign of the reaction.'],
        ['A roller always fixes vertical movement.', 'A roller fixes the movement normal to the surface it rolls on. That is vertical only on a horizontal surface; against a wall it is horizontal, and on an incline it is normal to the incline.'],
      ],
      challenge: { id: 'three-restraints', text: 'Put a roller under the right foot of the A-frame instead of the pin: on its own it is a mechanism, because nothing stops the bars spreading apart. Add one member so that the frame is stable with exactly three restraints.',
        criteria: [{ id: 'three', label: 'exactly 3 restraints (a pin and a roller)', test: (m) => restraintCount(m) === 3 }, { id: 'members', label: 'the A-frame with one added member (3 members, 3 nodes)', test: (m) => m.members.length === 3 && m.nodes.length === 3 }, { id: 'stable', label: 'stable', test: (m, r) => !!(r && r.ok) }] },
    },
    {
      id: 'stress', number: 4, title: 'Stress, strain and deformation',
      objectives: ['Compute a member\'s change of length from its end displacements.', 'Use Hooke\'s law: N = (E·A/L)·δ, σ = N/A, ε = δ/L.', 'Explain how E, A and L make a member stiff or soft.'],
      prerequisites: ['Lesson 2: Tension and compression.'],
      intro: 'Forces change the length of members a little. How much depends on the material, the size of the section and the length: that is what links forces to displacements.',
      explanation: [
        'Stress σ is force per area: σ = N/A, in pascals (N/m²), usually given in MPa. It tells how hard the material works, whatever the size of the member.',
        'Strain ε is the change of length per length: ε = δ/L. It has no unit. A strain of 0.001 means a 1 m member got 1 mm longer.',
        'For an elastic material, stress and strain are proportional: σ = E·ε (Hooke\'s law). E is Young\'s modulus: about 200 GPa for steel, 69 GPa for aluminium, about 11 GPa for timber along the grain.',
        'Putting these together: N = (E·A/L)·δ. A member behaves like a spring of stiffness k = E·A/L. A larger area or a stiffer material makes it stiffer; a longer member is softer.',
        'The change of length comes from the displacements of the two ends: only the part of their relative movement along the member counts, δ = c·(u_xj − u_xi) + s·(u_yj − u_yi).',
      ],
      equations: [{ eq: 'σ = N/A', meaning: 'stress' }, { eq: 'ε = δ/L', meaning: 'strain' }, { eq: 'σ = E·ε', meaning: 'Hooke\'s law' }, { eq: 'N = (E·A/L)·δ', meaning: 'the member as a spring' }],
      variables: [['σ', 'axial stress', 'MPa'], ['ε', 'axial strain', '—'], ['E', "Young's modulus", 'GPa'], ['A', 'cross-sectional area', 'mm²'], ['L', 'length', 'm'], ['δ', 'change of length', 'mm']],
      model: 'aframe',
      worked(m, r) {
        if (!r || !r.ok) return null;
        const c = TE.memberCalc(m, r, 0), s = (id) => c.steps.find((x) => x.id === id).result;
        return [
          { text: 'M1 of the A-frame changes length by', q: s('deformation') },
          { text: 'With E·A/L of the bar, its axial force is', q: s('force') },
          { text: 'Dividing by its area gives the stress', q: s('stress') },
          { text: 'and dividing δ by its length, the strain', q: s('strain') },
          { text: 'Check Hooke\'s law: E·ε equals σ (the solver computes σ this way).' },
        ];
      },
      interactive: { activity: 'inspector', text: 'In Analyze, select a member: the Inspector shows this calculation step by step for it.' },
      practice: 'Double the area of the A-frame bars (Open in Analyze, then Design, Sections). Predict first: what happens to N, σ and δ?',
      check: [
        { q: 'You double the area A of every member of a statically determinate truss loaded only by nodal loads (no self-weight case). What happens to the member forces N?', options: ['They double', 'They halve', 'They stay the same'], answer: 2, why: 'In a statically determinate truss the forces follow from equilibrium with the loads alone, and the nodal loads do not change. The stresses halve, and so do the changes of length. With self-weight included this no longer holds: the self-weight grows with A, so the loads and the forces change too.' },
        { q: 'A 2 m steel bar (E = 200 GPa) is stretched by 1 mm. What is its strain?', options: ['0.0005', '0.002', '0.5'], answer: 0, why: 'ε = δ/L = 0.001 m / 2 m = 0.0005.' },
        { q: 'What is the stress in that bar?', options: ['100 MPa', '200 MPa', '400 MPa'], answer: 0, why: 'σ = E·ε = 200 000 MPa × 0.0005 = 100 MPa.' },
      ],
      summary: 'σ = N/A, ε = δ/L, σ = E·ε, so N = (E·A/L)·δ: each member is an axial spring. The change of length comes from the end displacements along the member.',
      misconceptions: [
        ['A bigger section always lowers the forces.', 'In a statically determinate truss forces depend only on geometry and loads; a bigger section lowers the stress, not the force, as long as the loads stay the same. Self-weight is an exception: it grows with the section, and so do the forces it causes. In an indeterminate truss stiffer members attract more force.'],
        ['Stress and force are the same thing.', 'Stress is force per area. Two members with the same force can have very different stresses.'],
      ],
      challenge: { id: 'stress-limit', text: 'Change the section of the A-frame bars (Open in Analyze, then Design, Sections) so that the stress in every bar is at most 50 MPa, keeping the 100 kN load.',
        criteria: [{ id: 'aframe', label: 'the A-frame (3 nodes, 2 members)', test: (m) => m.nodes.length === 3 && m.members.length === 2 }, { id: 'stable', label: 'stable', test: (m, r) => !!(r && r.ok) },
          { id: 'sigma', label: 'every |σ| ≤ 50 MPa', test: (m, r) => !!(r && r.ok && r.members.every((x) => Math.abs(x.stress) <= 50e6 * (1 + 1e-12))) },
          { id: 'load', label: 'still loaded with 100 kN', test: (m) => Math.abs(m.nodes.reduce((t, n) => t + Math.hypot(TM.nodeLoad(m, n).fx, TM.nodeLoad(m, n).fy), 0) - 100e3) < 1e-6 }] },
    },
    {
      id: 'stability', number: 5, title: 'Stability and buckling',
      objectives: ['Recognise a mechanism, and explain why it has no solution.', 'Compute the Euler buckling load of a pin-ended member: P_cr = π²EI/L².', 'Explain what slenderness means, and the limits of the ideal Euler model.'],
      prerequisites: ['Lesson 3: Supports and reactions.', 'Lesson 4: Stress, strain and deformation.'],
      intro: 'A truss can fail in two ways that have nothing to do with the strength of its material: it can be a mechanism, or a slender member can buckle.',
      explanation: [
        'A mechanism is a truss that can move without any member changing length, like the square that folds into a parallelogram. Its stiffness matrix is singular: K_ff·u_f = b_f has no unique solution. The solver detects this before solving (a rank test) and shows the mode shape instead of numbers.',
        'A compression member can buckle: bow sideways and lose its load capacity, at a force far below what would crush the material. For an ideal straight member with pinned ends, Euler found P_cr = π²·E·I/(K·L)² with K = 1.',
        'I is the second moment of area of the section, about its weak axis: it measures how the material is spread away from the centre. Buckling depends on I and on L², so a long member buckles much more easily: doubling L divides P_cr by four.',
        'Slenderness L/r, with r = √(I/A), compares length with section size. Stocky members (low L/r) yield before they buckle; slender ones buckle first. TrussLab checks both, and the smaller safety factor governs.',
        'Real members are never perfectly straight or perfectly pinned. Design codes reduce the buckling capacity well below Euler\'s value. TrussLab\'s check is the ideal value: an educational check, not a design-code one.',
      ],
      equations: [{ eq: 'P_cr = π²·E·I / (K·L)²,  K = 1', meaning: 'Euler buckling load of an ideal pin-ended member' }, { eq: 'SF_buckling = P_cr / |N|', meaning: 'safety against buckling, compression members only' }, { eq: 'L/r,  r = √(I/A)', meaning: 'slenderness' }],
      variables: [['P_cr', 'Euler critical load', 'kN'], ['E', "Young's modulus", 'GPa'], ['I', 'second moment of area, weak axis', 'mm⁴'], ['L', 'length', 'm'], ['K', 'effective-length factor: 1 for pinned ends', '—']],
      model: 'howe',
      worked(m, r) {
        if (!r || !r.ok) return null;
        let k = -1;
        r.members.forEach((x, i) => { if (x.state === 'compression' && (k < 0 || x.sfBuckling < r.members[k].sfBuckling)) k = i; });
        if (k < 0) return null;
        const c = TE.memberCalc(m, r, k), eu = c.checks.find((x) => x.id === 'euler'), bu = c.checks.find((x) => x.id === 'buckling');
        return [
          { text: `In the Howe truss the compression member closest to buckling is M${k + 1}. Its Euler load is`, q: eu.result },
          { text: 'It carries', q: q('N', 'axial force', r.members[k].force, 'force') },
          { text: 'so its safety factor against buckling is', q: bu.result },
          { text: 'Its slenderness is', q: q('L/r', 'slenderness', r.members[k].slenderness, 'ratio') },
        ];
      },
      interactive: { activity: 'explorer', text: 'Open the unstable panel (File, examples: "Unstable: panel without diagonal") in the Solver Explorer: at stage 9 the reduced matrix is singular.' },
      practice: 'Open the unstable panel. Watch its mode shape, then add one diagonal member so that it becomes stable.',
      check: [
        { q: 'A member\'s length doubles, everything else the same. Its Euler load…', options: ['halves', 'is divided by four', 'doubles'], answer: 1, why: 'P_cr is proportional to 1/L²: twice the length gives a quarter of the load.' },
        { q: 'Why does the solver show no numbers for a mechanism?', options: ['It is too slow', 'K_ff is singular: there is no unique solution', 'The loads are too large'], answer: 1, why: 'A mechanism can move without resistance, so the equations have no unique solution. Any number would be invented.' },
        { q: 'Which section resists buckling better, for the same area?', options: ['A solid rod', 'A tube of the same area', 'They are the same'], answer: 1, why: 'The tube spreads its material away from the centre, so its I is larger for the same A.' },
      ],
      summary: 'A mechanism moves without resistance: no solution exists. A slender compression member buckles at P_cr = π²EI/L² (ideal, pinned, K = 1), far below its crushing load. Real buckling capacity is lower than the ideal value.',
      misconceptions: [
        ['If the material is strong enough, a compression member is safe.', 'Slender members buckle long before the material yields: check both.'],
        ['Euler\'s load is the design capacity.', 'It is the ideal, upper value. Codes reduce it for imperfections and inelastic behaviour.'],
      ],
      challenge: { id: 'fix-mechanism', text: 'Open the example "Unstable: panel without diagonal" and make it stable by adding exactly one member.',
        criteria: [{ id: 'members', label: '13 members (the 12 of the example, plus one)', test: (m) => m.members.length === 13 }, { id: 'nodes', label: 'the 8 nodes of the example', test: (m) => m.nodes.length === 8 }, { id: 'stable', label: 'stable', test: (m, r) => !!(r && r.ok) }] },
    },
    {
      id: 'dsm', number: 6, title: 'The Direct Stiffness Method',
      objectives: ['Describe how the stiffness of every member is assembled into K.', 'Explain how supports reduce K to K_ff.', 'Follow the solver from K_ff·u_f = b_f back to member forces and reactions.'],
      prerequisites: ['Lesson 4: Stress, strain and deformation.'],
      intro: 'TrussLab solves every truss the same way, determinate or not: by the Direct Stiffness Method. This lesson follows it with real matrices.',
      explanation: [
        'Each member is a spring k = E·A/L along its axis. Written in global x and y with its direction cosines, it becomes a 4 × 4 element matrix kᵉ that links the forces at its two nodes to their displacements.',
        'The global stiffness matrix K has two rows and columns per node. Each member adds its kᵉ into the rows and columns of its nodes: this is assembly. Where members share a node, their contributions add up.',
        'Supports fix some displacements. Splitting the degrees of freedom into free (f) and restrained (s) leaves K_ff·u_f = F_f − K_fs·u_s: as many equations as unknown displacements.',
        'Solving gives the free displacements. From them, every member\'s change of length gives its force, and the rows of the restrained degrees of freedom give the reactions.',
      ],
      equations: [{ eq: 'kᵉ = (E·A/L)·[c² cs −c² −cs; cs s² −cs −s²; …]', meaning: 'element matrix in global axes' }, { eq: 'K_ff·u_f = F_f − K_fs·u_s', meaning: 'the reduced system' }],
      variables: [['K', 'global stiffness matrix', 'kN/m'], ['K_ff', 'free-free block', 'kN/m'], ['u_f', 'free displacements', 'mm'], ['F_f', 'loads at the free DOFs', 'kN']],
      model: 'aframe',
      worked(m, r) {
        if (!r || !r.ok) return null;
        const n = r.ndof, d = 2 * node(m, 3, 4);
        return [
          { text: 'The A-frame has 3 nodes, so K is 6 × 6. The apex is free; the two pins are fixed, so K_ff is 2 × 2.' },
          { text: 'Each bar adds (E·A/L)·c² to K at the apex x-x position; the two bars together give', q: q('K[3x, 3x]', 'assembled entry', r.K[d * n + d], 'stiffness') },
          { text: 'Solving K_ff·u_f = F_f gives the apex displacement', q: q('u_3y', 'vertical displacement', r.u[d + 1], 'disp') },
          { text: 'From it, each bar\'s change of length and force follow', q: q('N (M1)', 'axial force', r.members[0].force, 'force') },
        ];
      },
      interactive: { activity: 'explorer', text: 'Walk through all fourteen stages in the Solver Explorer with the A-frame.' },
      practice: 'In the Explorer, select an entry of K and see which members contribute to it.',
      check: [
        { q: 'Why can K not be solved before the supports are applied?', options: ['It is too large', 'It is singular: the truss could move as a rigid body', 'It is not symmetric'], answer: 1, why: 'Without supports nothing stops rigid-body motion, so K has no inverse.' },
        { q: 'Two members meet at a node. How do they enter K?', options: ['Only the stiffer one counts', 'Their contributions add up', 'They multiply'], answer: 1, why: 'Assembly adds each member\'s kᵉ into the rows and columns of its nodes.' },
      ],
      summary: 'Element matrices, assembled into K; supports partition it; K_ff·u_f = b_f gives the displacements; forces and reactions follow. The same method solves every truss.',
      misconceptions: [['The solver uses the method of joints.', 'It uses the Direct Stiffness Method, which also solves indeterminate trusses. The method of joints is a hand check that agrees with it.']],
      challenge: null,
    },
  ];

  /* =====================================================================
   * Challenges and quiz answers
   * ===================================================================== */
  /** Judges a challenge on the current model and its solver result: { passed, criteria: [{ id, label, pass }] }. */
  function evaluateChallenge(lesson, model, result, progress) {
    const ch = lesson.challenge;
    if (!ch) return null;
    const criteria = ch.criteria.map((c) => {
      let pass = false;
      try { pass = !!c.test(model, result, progress); } catch (e) { pass = false; }
      return { id: c.id, label: c.label, pass };
    });
    return { id: ch.id, passed: criteria.every((c) => c.pass), criteria };
  }
  /** Checks an answer to question k of a lesson's understanding check. */
  function checkAnswer(lesson, k, option) {
    const item = lesson.check[k];
    return item ? { correct: option === item.answer, why: item.why, answer: item.answer } : null;
  }

  /* =====================================================================
   * Lesson progress in browser storage (its own key, never the model's)
   *    A read that fails is never taken for "no progress": nothing is written until a later read succeeds.
   *    Unreadable stored text is copied to KEY.unreadable once, before it is replaced.
   * ===================================================================== */
  const PROGRESS_KEYS = Object.freeze({ user: 'trusslab.learn.v1', smoke: 'trusslab.smoke-test.learn.v1' });
  const emptyProgress = () => ({ version: 1, current: null, completed: [], exercises: {}, challenges: {} });
  function normalise(p) {
    const out = emptyProgress();
    if (!p || typeof p !== 'object') return out;
    const ids = new Set(LESSONS.map((l) => l.id));
    if (typeof p.current === 'string' && ids.has(p.current)) out.current = p.current;
    if (Array.isArray(p.completed)) out.completed = p.completed.filter((x, i, a) => ids.has(x) && a.indexOf(x) === i);
    if (p.exercises && typeof p.exercises === 'object') for (const [k, v] of Object.entries(p.exercises)) if (typeof k === 'string' && k.length <= 80 && v === true) out.exercises[k] = true;
    if (p.challenges && typeof p.challenges === 'object') for (const [k, v] of Object.entries(p.challenges)) if (typeof k === 'string' && k.length <= 80 && v === true) out.challenges[k] = true;
    return out;
  }
  /** Reads progress: { ok, progress, unreadable (text that is not valid progress), error }. */
  function loadProgress(storage, key) {
    if (!storage) return { ok: false, progress: emptyProgress(), error: 'no storage' };
    let raw;
    try { raw = storage.getItem(key); } catch (e) { return { ok: false, progress: emptyProgress(), error: e.message || String(e) }; }
    if (raw === null || raw === undefined) return { ok: true, progress: emptyProgress() };
    try {
      const p = JSON.parse(raw);
      if (!p || p.version !== 1) throw new Error('not lesson progress, version 1');
      return { ok: true, progress: normalise(p) };
    } catch (e) {
      return { ok: true, progress: emptyProgress(), unreadable: raw };
    }
  }
  /**
   * Writes progress. Refuses after a failed read (state.readFailed). Unreadable text found at start-up is
   * first copied to KEY.unreadable (unless that backup already exists). Returns { saved, error }.
   */
  function saveProgress(storage, key, progress, status) {
    const st = status || {};
    if (!storage) return { saved: false, error: 'no storage' };
    if (st.readFailed) return { saved: false, error: 'the stored progress could not be read' };
    try {
      if (st.unreadable !== undefined && st.unreadable !== null) {
        const bk = `${key}.unreadable`;
        if (storage.getItem(bk) === null) storage.setItem(bk, st.unreadable);
        st.unreadable = null;
      }
      const text = JSON.stringify(normalise(progress));
      storage.setItem(key, text);
      if (storage.getItem(key) !== text) return { saved: false, error: 'the stored progress did not read back' };
      return { saved: true };
    } catch (e) {
      return { saved: false, error: e.message || String(e) };
    }
  }

  /* =====================================================================
   * Learning progress, version 2 (Phase 2 milestone 2.5; architecture §2.7, §9.4–§9.5, §10; DEC-07, SP2)
   *
   * Storage only. The records are produced by TrussAssessment (assessment.js), which owns every assessment and
   * mastery rule: nothing here decides evidence, a concept state, a threshold or a transition. The one decision
   * made here is the unit-status precedence of the v1 merge (§10.4: completed-v1 never replaces an evidence-based
   * status), with its gate on marking `covers` concepts introduced (through TrussAssessment.recordIntroduced). TrussAssessment and TrussCurriculum are
   * looked up when a function runs (assessment.js loads before lessons.js on the page; under Node it is required),
   * and the curriculum is passed in as a parameter.
   *
   * Keys (§10.1). Version 2 lives under its own key, `trusslab.learn.v2`, with numbered backups of unreadable text
   * (`.unreadable`, `.unreadable.2` … `.20`, written by TrussModel.backupUnreadable, which never overwrites a
   * different backup and verifies by reading back). The v2 functions accept only the two v2 keys (user, smoke) and
   * throw for anything else, so a v1 key can never reach them; they never call removeItem. The v1 functions above are
   * kept unchanged: until milestone 2.6 the existing lesson UI keeps writing `trusslab.learn.v1` with them, and the v2
   * code only ever reads v1, through loadProgress (§10.4).
   *
   * Reading (§10.3), in this order: a read that throws (or no storage) → { ok: false, readFailed } and no writes
   * until reload; missing → an empty record; not JSON, or not format 'trusslab-learn-progress', or not an integer
   * version ≥ 2 → backed up, start empty (if the backup fails, the text is kept in status.corrupt and every write is
   * refused until a backup succeeds); version > 2 → 'newer': not parsed further, never backed up or written over;
   * otherwise normaliseProgressV2.
   *
   * Writing (§10.3): refused after a failed read, for a newer record, while unreadable text awaits its backup, or
   * above the size limit; then JSON text → setItem → read back (the text must be equal) → parse and normalise again
   * (the result must serialise identically). Decisions of milestone 2.5 beyond §10.3, each to keep the last good data:
   *   - malformed entries dropped by normalisation: the stored text is backed up (numbered) before it is replaced;
   *   - just before writing, the stored text is read again: a newer record that appeared since start-up is refused,
   *     and unreadable text that appeared since start-up is backed up first; a valid v2 record from another tab is
   *     written over (concurrent tabs are not coordinated; the later write wins, §10.3, R6);
   *   - when a write throws or its verification fails, the last good text (as read at start-up or last written) is
   *     written back and verified; if that fails too, it is copied to a numbered backup. The result says where it is;
   *   - the serialised record is limited to PROGRESS_V2_MAX_BYTES (512 KiB, UTF-8), the budget of §10.2; a larger
   *     record is refused before anything is written.
   * =================================================================== */
  const PROGRESS_V2_KEYS = Object.freeze({
    user: 'trusslab.learn.v2', smoke: 'trusslab.smoke-test.learn.v2',
    backup: 'trusslab.learn.v2.unreadable', smokeBackup: 'trusslab.smoke-test.learn.v2.unreadable',
  });
  const PROGRESS_V2_FORMAT = 'trusslab-learn-progress';
  const PROGRESS_V2_VERSION = 2;
  /** The size budget of architecture §10.2 (512 KB), as UTF-8 bytes of the stored JSON text. */
  const PROGRESS_V2_MAX_BYTES = 512 * 1024;
  /** As TrussModel.backupUnreadable: `.unreadable`, `.unreadable.2` … `.unreadable.20`. */
  const MAX_V2_BACKUPS = 20;
  const SITTING_KINDS = ['check', 'test-out', 'extension-check', 'legacy-check'];
  const SITTING_ID = /^(.+):(check|test-out|extension-check|legacy-check):([1-9]\d*)$/;
  const COUNTER_KEY = /^.+:(check|test-out|extension-check|legacy-check)$/;

  const G = typeof globalThis !== 'undefined' ? globalThis : {};
  /** TrussAssessment, found when needed: the page loads assessment.js before lessons.js; Node requires it. */
  function TA() {
    let t = G.TrussAssessment;
    if (!t && typeof require === 'function') { try { t = require('./assessment.js'); } catch (e) { t = undefined; } }
    if (!t || typeof t.deriveRuns !== 'function') throw new Error('version 2 learning progress needs assessment.js (TrussAssessment): load it first.');
    return t;
  }
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = (v) => typeof v === 'string' && v !== '';
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
  const isSeed = (v) => typeof v === 'number' && Number.isSafeInteger(v);
  const isBool = (v) => typeof v === 'boolean';
  const numOrNull = (v) => v === null || isNum(v);
  const strOrNull = (v) => v === null || isStr(v);
  const optStr = (v) => v === undefined || v === null || isStr(v);
  const present = (v) => v !== null && v !== undefined;
  const errText = (e) => (e && e.message ? e.message : String(e));
  const asArr = (v) => (Array.isArray(v) ? v : []);

  /** The storage pair of a v2 key. Only the two v2 keys are accepted: a v1 key, or any other key, is a programming error. */
  function v2Keys(key) {
    if (key === PROGRESS_V2_KEYS.user) return { key, backup: PROGRESS_V2_KEYS.backup };
    if (key === PROGRESS_V2_KEYS.smoke) return { key, backup: PROGRESS_V2_KEYS.smokeBackup };
    throw new TypeError(`version 2 progress is kept only under ${PROGRESS_V2_KEYS.user} or ${PROGRESS_V2_KEYS.smoke} (got ${String(key)}); the v2 functions never read or write any other key.`);
  }
  /** Every numbered backup key of a v2 key: `.unreadable`, `.unreadable.2` … `.unreadable.20`. */
  function progressV2BackupKeys(key) {
    const b = v2Keys(key).backup;
    return Array.from({ length: MAX_V2_BACKUPS }, (_, i) => (i === 0 ? b : `${b}.${i + 1}`));
  }
  /** { ok: true, value } (null when the key does not exist) or { ok: false, error } when the read itself failed. */
  function readKey(storage, key) {
    try { return { ok: true, value: storage.getItem(key) }; } catch (e) { return { ok: false, error: errText(e) }; }
  }
  /** The length of a string in UTF-8 bytes (no TextEncoder: it runs in JavaScriptCore too). */
  function utf8Bytes(s) {
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xFC00) === 0xDC00) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  const emptyV1Merged = () => ({ mergedAt: null, completed: [], exercises: [], challenges: [] });
  /** An empty version 2 record (architecture §10.2), with the profile of TrussAssessment.DEFAULT_CONFIG. */
  function emptyProgressV2() {
    return {
      format: PROGRESS_V2_FORMAT, version: PROGRESS_V2_VERSION, thresholdsProfile: TA().DEFAULT_CONFIG.profile,
      units: {}, concepts: {}, sittings: {}, sittingCounters: {}, aliases: {}, legacy: { v1: emptyV1Merged() },
    };
  }

  /* ---- structural checks of the records of §9.4.1, §9.4.2 and §10.2 (types only: no rule is evaluated here) ---- */
  function validAttempt(a, T) {
    return isObj(a) && isStr(a.item) && strOrNull(a.sittingId) && isNum(a.at) && (a.seed === null || isSeed(a.seed)) && isBool(a.ok) && isBool(a.first)
      && isInt(a.hints) && a.hints >= 0 && isBool(a.finalHint) && isInt(a.level) && a.level >= 1 && a.level <= 4 && T.VIA.indexOf(a.via) >= 0
      && optStr(a.signature) && optStr(a.misconception);
  }
  function validReview(r) {
    return isObj(r) && isInt(r.step) && r.step >= 0 && isNum(r.lastReviewAt) && numOrNull(r.due);
  }
  function validConcept(cp, T) {
    if (!isObj(cp) || T.STATES.indexOf(cp.state) < 0 || !isBool(cp.reinforce) || !Array.isArray(cp.attempts)) return false;
    if (!numOrNull(cp.introducedAt) || !numOrNull(cp.demonstratedAt) || !numOrNull(cp.masteredAt)) return false;
    const rank = T.STATES.indexOf(cp.state);
    if (rank >= T.STATES.indexOf('demonstrated') && !(isNum(cp.demonstratedAt) && isStr(cp.demonstratedIn) && validReview(cp.review))) return false;
    if (cp.state === 'mastered' && !isNum(cp.masteredAt)) return false;
    return true;
  }
  const validRuns = (r) => isObj(r) && isInt(r.fail) && r.fail >= 0 && isInt(r.ok) && r.ok >= 0;
  function validSlot(sl) {
    if (!isObj(sl) || !isStr(sl.item) || !strOrNull(sl.alt) || !isSeed(sl.seed) || !strOrNull(sl.answered)) return false;
    const optInt = (v) => v === undefined || v === null || (isInt(v) && v >= 0);
    if (!optInt(sl.hints) || !optStr(sl.signature) || !optStr(sl.misconception)) return false;
    if (sl.answered === null) return sl.ok === null && sl.finalHint === null && sl.level === null;
    return isBool(sl.ok) && isBool(sl.finalHint) && isInt(sl.level) && sl.level >= 1 && sl.level <= 4;
  }
  function validSitting(id, s) {
    const m = SITTING_ID.exec(id);
    if (!m || !isObj(s) || s.unit !== m[1] || s.kind !== m[2] || SITTING_KINDS.indexOf(s.kind) < 0) return false;
    if (['open', 'completed', 'abandoned'].indexOf(s.status) < 0 || !isNum(s.startedAt) || !isSeed(s.seed)) return false;
    if (s.status === 'open' ? s.closedAt !== null : !isNum(s.closedAt)) return false;
    if (!Array.isArray(s.slots) || !s.slots.length || !s.slots.every(validSlot)) return false;
    if (s.status === 'completed' && !(isObj(s.outcome) && Array.isArray(s.outcome.demonstrated) && s.outcome.demonstrated.every(isStr) && isBool(s.outcome.passed))) return false;
    return true;
  }

  /**
   * Normalises a version 2 progress record (architecture §10.3, step 5). Returns { progress, dropped }, where progress is
   * a deep copy and dropped counts the malformed entries of known fields that were removed (or required fields that
   * were missing and filled in empty). Unknown fields at every level are kept unchanged, and unknown unit, concept and
   * item ids are kept, so a newer compatible v2 writer never loses data through this copy; a record this module wrote
   * comes back byte-equal. With a `curriculum` (a TrussCurriculum registry), a concept record without run counters is
   * given them once by TrussAssessment.deriveRuns (§9.5; never re-derived once present); without one they stay absent.
   * Not a v2 record → { progress: null, error }; a newer version → { progress: null, newer: version }. The input is
   * never changed.
   */
  function normaliseProgressV2(obj, curriculum) {
    if (!isObj(obj) || obj.format !== PROGRESS_V2_FORMAT) return { progress: null, dropped: 0, error: `not TrussLab learning progress (format is not "${PROGRESS_V2_FORMAT}")` };
    if (isInt(obj.version) && obj.version > PROGRESS_V2_VERSION) return { progress: null, dropped: 0, newer: obj.version };
    if (obj.version !== PROGRESS_V2_VERSION) return { progress: null, dropped: 0, error: `unsupported progress version ${JSON.stringify(obj.version)}` };
    if (curriculum !== undefined && curriculum !== null && !(typeof curriculum.concept === 'function' && typeof curriculum.misconception === 'function')) {
      throw new TypeError('curriculum must be a TrussCurriculum registry (concept and misconception queries), or omitted.');
    }
    const T = TA();
    const p = JSON.parse(JSON.stringify(obj));
    let dropped = 0;
    if (!isStr(p.thresholdsProfile)) { p.thresholdsProfile = T.DEFAULT_CONFIG.profile; dropped++; }
    ['units', 'concepts', 'sittings', 'sittingCounters', 'aliases'].forEach((k) => { if (!isObj(p[k])) { p[k] = {}; dropped++; } });
    const unitStatuses = T.UNIT_STATUSES.concat(['retired']);
    Object.keys(p.units).forEach((id) => {
      const u = p.units[id];
      if (!(isObj(u) && unitStatuses.indexOf(u.status) >= 0 && isNum(u.since))) { delete p.units[id]; dropped++; }
    });
    Object.keys(p.concepts).forEach((id) => {
      const cp = p.concepts[id];
      if (!validConcept(cp, T)) { delete p.concepts[id]; dropped++; return; }
      const kept = cp.attempts.filter((a) => validAttempt(a, T));
      if (kept.length !== cp.attempts.length) { dropped += cp.attempts.length - kept.length; cp.attempts = kept; }
      if (cp.runs !== undefined && !validRuns(cp.runs)) { delete cp.runs; dropped++; }
      if (cp.runs === undefined && curriculum) cp.runs = T.deriveRuns(cp, id, curriculum);
    });
    Object.keys(p.sittings).forEach((id) => { if (!validSitting(id, p.sittings[id])) { delete p.sittings[id]; dropped++; } });
    Object.keys(p.sittingCounters).forEach((k) => {
      const v = p.sittingCounters[k];
      if (!(COUNTER_KEY.test(k) && isInt(v) && v >= 1)) { delete p.sittingCounters[k]; dropped++; }
    });
    if (p.current !== undefined && p.current !== null && !(isObj(p.current) && isStr(p.current.unit) && isInt(p.current.section) && p.current.section >= 0)) { delete p.current; dropped++; }
    Object.keys(p.aliases).forEach((k) => { if (p.aliases[k] !== true) { delete p.aliases[k]; dropped++; } });
    if (!isObj(p.legacy)) { p.legacy = { v1: emptyV1Merged() }; dropped++; }
    else if (!isObj(p.legacy.v1)) { p.legacy.v1 = emptyV1Merged(); dropped++; }
    else {
      const v = p.legacy.v1;
      if (!numOrNull(v.mergedAt)) { v.mergedAt = null; dropped++; }
      ['completed', 'exercises', 'challenges'].forEach((k) => {
        if (!Array.isArray(v[k])) { v[k] = []; dropped++; return; }
        const list = v[k].filter((x, i, a) => isStr(x) && a.indexOf(x) === i);
        if (list.length !== v[k].length) { dropped += v[k].length - list.length; v[k] = list; }
      });
    }
    return { progress: p, dropped };
  }

  /** What stored text is: { kind: 'v2', progress, dropped }, { kind: 'newer', version } or { kind: 'unreadable', error }. */
  function classify(raw, curriculum) {
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { return { kind: 'unreadable', error: 'the stored text is not JSON' }; }
    const n = normaliseProgressV2(obj, curriculum);
    if (n.newer) return { kind: 'newer', version: n.newer };
    if (!n.progress) return { kind: 'unreadable', error: n.error };
    return { kind: 'v2', progress: n.progress, dropped: n.dropped };
  }

  /**
   * Reads version 2 progress from `key` (PROGRESS_V2_KEYS.user or .smoke) with the storage object passed in
   * (architecture §10.3). `curriculum` is optional: with it, records without run counters are given them (§9.5).
   * Returns { ok, source, progress, dropped, backup, error?, version?, status }:
   *   source 'read-failed' (ok false, progress null; nothing may be written until reload), 'no-storage' (likewise),
   *   'missing' (an empty record), 'unreadable' (an empty record; the text was backed up, see backup),
   *   'newer' (progress null; version is the stored version; never written over), or 'stored'.
   * `status` ({ readFailed, newer, corrupt, lastGood }) is what saveProgressV2 needs: pass it to every save.
   * Nothing is written, except the numbered backup of unreadable text (or of a record with malformed entries).
   */
  function loadProgressV2(storage, key, curriculum) {
    const k = v2Keys(key);
    const status = { readFailed: false, newer: null, corrupt: null, lastGood: null };
    const out = { ok: false, source: 'read-failed', progress: null, dropped: 0, backup: null, status };
    if (!storage) { status.readFailed = true; return Object.assign(out, { source: 'no-storage', error: 'browser storage is not available' }); }
    const r = readKey(storage, k.key);
    if (!r.ok) { status.readFailed = true; return Object.assign(out, { error: r.error }); }
    if (!present(r.value)) return Object.assign(out, { ok: true, source: 'missing', progress: emptyProgressV2() });
    const c = classify(r.value, curriculum);
    if (c.kind === 'newer') { status.newer = c.version; return Object.assign(out, { ok: true, source: 'newer', version: c.version }); }
    if (c.kind === 'unreadable' || c.dropped > 0) {
      out.backup = TM.backupUnreadable(storage, { backup: k.backup }, r.value);
      if (!out.backup.ok) status.corrupt = r.value;
    }
    if (c.kind === 'unreadable') return Object.assign(out, { ok: true, source: 'unreadable', progress: emptyProgressV2(), error: c.error });
    status.lastGood = r.value;
    return Object.assign(out, { ok: true, source: 'stored', progress: c.progress, dropped: c.dropped });
  }

  /**
   * After a write that threw or did not verify: keeps the last good text. Returns where it is: 'primary' (the key holds
   * it, again or still), 'backup' (with backupKey), 'nothing-to-keep' (no earlier record), or 'not-kept' (storage
   * refused both; the progress is still in memory, and the next save tries again).
   */
  function keepLastGood(storage, k, last) {
    if (!present(last)) return { kept: 'nothing-to-keep' };
    const now = readKey(storage, k.key);
    if (now.ok && now.value === last) return { kept: 'primary' };
    try {
      storage.setItem(k.key, last);
      const back = readKey(storage, k.key);
      if (back.ok && back.value === last) return { kept: 'primary' };
    } catch (e) { /* the restore failed too: copy it to a backup */ }
    const b = TM.backupUnreadable(storage, { backup: k.backup }, last);
    return b.ok ? { kept: 'backup', backupKey: b.key } : { kept: 'not-kept', error: b.error };
  }

  /**
   * Writes version 2 progress under `key` (architecture §10.3), with the `status` from loadProgressV2 (updated in
   * place). The record is normalised (without a curriculum) and serialised; the write is verified by reading the text
   * back (it must be equal) and normalising it again (it must serialise identically). Returns { saved: true, bytes,
   * unchanged? } (unchanged: the key already held exactly this text, so nothing was written), or { saved: false, stage,
   * error, kept? } (dropped: malformed entries the normalisation removed from the record given) with stage 'status' (no status from a load), 'storage', 'read' (a read failed at start-up, or just
   * now), 'newer', 'normalise' (not a v2 record), 'size', 'backup', 'write' or 'verify'; for 'write' and 'verify',
   * `kept` says where the last good text is (keepLastGood).
   */
  function saveProgressV2(storage, key, progress, status) {
    const k = v2Keys(key);
    const fail = (stage, error, extra) => Object.assign({ saved: false, stage, error }, extra || {});
    if (!isObj(status) || !('readFailed' in status)) return fail('status', 'saveProgressV2 needs the status returned by loadProgressV2, so that nothing is written without a successful read first');
    if (!storage) return fail('storage', 'browser storage is not available');
    if (status.readFailed) return fail('read', 'the stored progress could not be read when TrussLab started, so nothing is written until the page is reloaded');
    if (present(status.newer)) return fail('newer', `the stored progress was saved by a newer TrussLab (format version ${status.newer}); it is never written over`);
    const n = normaliseProgressV2(progress);
    if (!n.progress) return fail('normalise', n.newer ? `the record is version ${n.newer}, newer than this TrussLab writes` : `not a version 2 progress record: ${n.error}`);
    const text = JSON.stringify(n.progress);
    const bytes = utf8Bytes(text);
    if (bytes > PROGRESS_V2_MAX_BYTES) return fail('size', `the progress record is ${bytes} bytes, above the limit of ${PROGRESS_V2_MAX_BYTES}; nothing was written`, { bytes });
    if (present(status.corrupt)) {
      const b = TM.backupUnreadable(storage, { backup: k.backup }, status.corrupt);
      if (!b.ok) return fail('backup', `unreadable stored progress could not be backed up, so it is not written over (${b.error})`);
      status.corrupt = null;
    }
    const cur = readKey(storage, k.key);
    if (!cur.ok) return fail('read', `the stored progress could not be checked before writing (${cur.error})`);
    if (cur.value === text) { status.lastGood = text; return { saved: true, bytes, dropped: n.dropped, unchanged: true }; }
    if (present(cur.value) && cur.value !== status.lastGood) {
      // changed since start-up (another tab, or another TrussLab): never write over a newer record or the only copy of unreadable text
      const c = classify(cur.value);
      if (c.kind === 'newer') { status.newer = c.version; return fail('newer', `the stored progress was saved by a newer TrussLab (format version ${c.version}) after this page started; it is never written over`); }
      if (c.kind === 'unreadable' || c.dropped > 0) {
        const b = TM.backupUnreadable(storage, { backup: k.backup }, cur.value);
        if (!b.ok) return fail('backup', `the stored progress changed into text that could not be backed up, so it is not written over (${b.error})`);
      }
    }
    const lost = (stage, error) => fail(stage, error, keepLastGood(storage, k, status.lastGood));
    try { storage.setItem(k.key, text); } catch (e) { return lost('write', errText(e)); }
    const back = readKey(storage, k.key);
    if (!back.ok) return lost('verify', `the saved progress could not be read back (${back.error})`);
    if (back.value !== text) return lost('verify', 'the saved progress did not read back unchanged');
    const again = classify(back.value);
    if (again.kind !== 'v2' || JSON.stringify(again.progress) !== text) return lost('verify', 'the saved progress does not read back as the same record');
    status.lastGood = text;
    return { saved: true, bytes, dropped: n.dropped };
  }

  /**
   * The self-declared completion of a legacy unit (architecture §9.7, §10.4): the unit becomes 'completed-v1' if it has
   * no status, 'not-started' or 'in-progress'; 'complete', 'tested-out', 'skipped', 'retired' and 'completed-v1' are
   * never replaced, so an evidence-based status is never downgraded. If the unit is then complete or completed-v1, its
   * legacy.covers concepts become introduced (TrussAssessment.recordIntroduced). Nothing else: no evidence, no attempt.
   * `p` is an owned copy; the new record is returned. Shared by the v1 merge and recordCompletedV1.
   */
  function applyCompletedV1(p, u, now) {
    const before = isObj(p.units[u.id]) ? p.units[u.id].status : undefined;
    if (before === undefined || before === 'not-started' || before === 'in-progress') {
      p.units[u.id] = Object.assign(isObj(p.units[u.id]) ? p.units[u.id] : {}, { status: 'completed-v1', since: now });
    }
    const after = p.units[u.id].status;
    const covers = asArr(u.legacy.covers).filter(isStr);
    return (after === 'complete' || after === 'completed-v1') && covers.length ? TA().recordIntroduced(p, covers, now) : p;
  }

  /**
   * Adds to version 2 progress the version 1 facts it has not yet absorbed (architecture §10.4). Pure: storage is not
   * touched, and neither input is changed. Each fact is absorbed only when the curriculum holds the legacy unit that
   * owns it (L1–L6 with their `legacy` record, registered in milestone 2.6, SP3); until then it stays pending and is
   * retried at the next start-up, so nothing is recorded as merged that was not applied. What each fact does:
   *   - a completed lesson: its legacy unit (legacy.lessonId) becomes 'completed-v1' (self-declared, DEC-08) if it has
   *     no status, 'not-started' or 'in-progress'; 'complete', 'tested-out', 'skipped', 'retired' and 'completed-v1'
   *     are never replaced. If the unit is then complete or completed-v1, its legacy.covers concepts become introduced;
   *   - an exercise (`quiz:<lesson>:<k>`, `predict:<example>`), owned through legacy.aliases: v1 practice evidence on
   *     legacy.itemTags[id]; a `predict:` exercise is also kept in aliases (predict:pratt satisfies lesson 2);
   *   - a passed challenge <id>: kept in aliases as `challenge:<id>`, with v1 evidence on its tagged concepts.
   * The evidence is written by TrussAssessment.recordV1Fact (via 'v1', level 1, first false, at = now): practised at
   * most, never demonstrated or mastered, and the run counters are unchanged. Absorbed facts are listed in legacy.v1
   * (with mergedAt = now), so a second merge adds nothing. Returns { progress, changed, absorbed, pending }, each list
   * as { completed, exercises, challenges }. progressV1 null or undefined (no v1 record) merges nothing.
   */
  function mergeV1(progressV2, progressV1, curriculum, now) {
    const T = TA();
    if (!isNum(now)) throw new TypeError(`now must be a time in epoch milliseconds, supplied by the caller (got ${String(now)}).`);
    if (!curriculum || typeof curriculum.units !== 'function' || typeof curriculum.concept !== 'function') throw new TypeError('curriculum must be a TrussCurriculum registry.');
    const n = normaliseProgressV2(progressV2, curriculum);
    if (!n.progress) throw new TypeError(n.newer ? `version ${n.newer} progress is newer than this TrussLab: nothing is merged into it.` : `progressV2 must be a version 2 progress record (${n.error}).`);
    let p = n.progress;
    const absorbed = { completed: [], exercises: [], challenges: [] }, pending = { completed: [], exercises: [], challenges: [] };
    const result = () => ({ progress: p, changed: absorbed.completed.length + absorbed.exercises.length + absorbed.challenges.length > 0, absorbed, pending });
    if (progressV1 === null || progressV1 === undefined) return result();
    if (!isObj(progressV1) || progressV1.version !== 1) throw new TypeError('progressV1 must be a version 1 progress record, as loadProgress returns it.');
    const v1 = normalise(progressV1);
    const legacyUnits = curriculum.units().filter((u) => isObj(u) && isObj(u.legacy));
    const owner = (pred) => legacyUnits.find(pred) || null;
    const ownsAlias = (u, id) => asArr(u.legacy.aliases).indexOf(id) >= 0;
    const tagsOf = (u, ids) => {
      const tags = isObj(u.legacy.itemTags) ? u.legacy.itemTags : {};
      for (const id of ids) if (Array.isArray(tags[id])) return tags[id].filter(isStr);
      return [];
    };
    const done = (kind, id) => p.legacy.v1[kind].indexOf(id) >= 0;
    const mark = (kind, id) => { p.legacy.v1[kind].push(id); absorbed[kind].push(id); };
    const evidence = (id, concepts) => { if (concepts.length) p = T.recordV1Fact(p, { item: id, concepts }, curriculum, null, now); };

    v1.completed.forEach((lesson) => {
      if (done('completed', lesson)) return;
      const u = owner((x) => x.legacy.lessonId === lesson);
      if (!u) { pending.completed.push(lesson); return; }
      p = applyCompletedV1(p, u, now);
      mark('completed', lesson);
    });
    Object.keys(v1.exercises).forEach((id) => {
      if (done('exercises', id)) return;
      const u = owner((x) => ownsAlias(x, id));
      if (!u) { pending.exercises.push(id); return; }
      if (/^predict:/.test(id)) p.aliases[id] = true;
      evidence(id, tagsOf(u, [id]));
      mark('exercises', id);
    });
    Object.keys(v1.challenges).forEach((cid) => {
      if (done('challenges', cid)) return;
      const alias = `challenge:${cid}`;
      const u = owner((x) => ownsAlias(x, alias));
      if (!u) { pending.challenges.push(cid); return; }
      p.aliases[alias] = true;
      evidence(alias, tagsOf(u, [alias, cid]));
      mark('challenges', cid);
    });
    if (absorbed.completed.length + absorbed.exercises.length + absorbed.challenges.length) p.legacy.v1.mergedAt = now;
    return result();
  }

  /**
   * Start-up (architecture §3.2 steps 5.2–5.3, §10.4): reads version 2 from `key`, then version 1 from the matching v1
   * key (read only, through loadProgress), merges v1 into v2, and writes v2 only if the merge absorbed something.
   *   - v2 read failed, no storage, or newer: no merge and no write (progress is null for these);
   *   - v1 read throws, or v1 text is unreadable: no merge (nothing recorded as merged); it is retried next time.
   * The v1 key is never written, backed up or removed here. Returns { load, status, progress, v1, merge, save }.
   */
  function openProgressV2(storage, key, curriculum, now) {
    const k = v2Keys(key);
    const v1Key = k.key === PROGRESS_V2_KEYS.smoke ? PROGRESS_KEYS.smoke : PROGRESS_KEYS.user;
    const load = loadProgressV2(storage, k.key, curriculum);
    const out = { load, status: load.status, progress: load.progress, v1: null, merge: null, save: null };
    if (!load.progress) return out;
    const r1 = loadProgress(storage, v1Key);
    out.v1 = { ok: r1.ok, unreadable: r1.unreadable !== undefined, error: r1.error };
    if (!r1.ok || r1.unreadable !== undefined) return out;
    out.merge = mergeV1(load.progress, r1.progress, curriculum, now);
    out.progress = out.merge.progress;
    if (out.merge.changed) out.save = saveProgressV2(storage, k.key, out.progress, load.status);
    return out;
  }

  /* =====================================================================
   * Legacy units L1–L6 (Phase 2 milestone 2.6; SP3; architecture §4.2, §9.4, §9.7; blueprint §11.7)
   *
   * The six lessons stay unchanged in LESSONS. Each gets a legacy record in TrussCurriculum that points at it:
   *   - lessonId, and coversWith (the curriculum units that replace it, blueprint §11.7; retirement: L1–L3 at 3.6,
   *     L4 at 3.7, L5 at 3.8, L6 at 5.2);
   *   - covers: the concepts of the lesson's content. Used only to mark them introduced when the lesson is complete or
   *     self-declared complete; never to attribute evidence;
   *   - aliases: the v1 exercise and challenge ids the lesson owns, kept forever (predict:pratt satisfies lesson 2);
   *   - itemTags: per alias, the concepts the question, prediction or challenge actually tests (reviewed in 2.6). A
   *     legacy attempt is recorded on these concepts only.
   * Each quiz question k of a lesson is registered as the choice item L<n>.q<k+1> (it is the v1 exercise
   * quiz:<lessonId>:<k>), built from the lesson itself, so its text is never copied; a lesson's check is all of them.
   *
   * Reserved concept ids (maintainer decision, 2026-12-13; a narrow exception to E4). No structural concept record
   * exists before Phase 3, so the tags use the ids below, each reserved for the unit that will first teach it. Ids
   * only: no concept record, glossary term or text is written here. The registry accepts them in legacy references
   * only, as pending (a warning), until the content batch of that unit adds the record under the same id; stored
   * evidence then resolves with no migration. A legacy unit cannot be retired while any id it uses is pending.
   * ===================================================================== */
  const RESERVED_CONCEPTS = Object.freeze([
    ['triangulation', 'S6', 'a triangle of pin-jointed members cannot change shape'],
    ['geometric-stability', 'S6', 'stable arrangement versus mechanism (members and restraints)'],
    ['ideal-truss-assumptions', 'S7', 'pin joints, loads at the nodes, members in axial force only'],
    ['axial-force', 'S4', 'the force along a member'],
    ['tension', 'S4', 'a member pulled: positive N'],
    ['compression', 'S4', 'a member pushed: negative N'],
    ['support-restraint', 'S3', 'what each support type prevents'],
    ['support-reaction', 'A2', 'the forces supports apply'],
    ['static-determinacy', 'A3', 'the count m + r − 2j; forces from equilibrium alone'],
    ['zero-force-member', 'A5', 'the joint rules for members that carry nothing'],
    ['stress', 'B2', 'σ = N/A'],
    ['strain', 'B3', 'ε = δ/L'],
    ['hookes-law', 'B4', 'σ = E·ε'],
    ['axial-stiffness', 'B5', 'EA/L and the change of length'],
    ['buckling', 'B9', 'Euler buckling of a pin-ended member'],
    ['stiffness-assembly', 'K5', 'element contributions added into K'],
    ['boundary-conditions', 'K6', 'supports remove rigid-body motion; K_ff'],
  ].map(([id, firstTaughtIn, note]) => Object.freeze({ id, firstTaughtIn, status: 'pending', note })));
  /**
   * The legacy records (blueprint §11.7), one per lesson in order. `quiz` gives, per question k, its level (blueprint
   * §9.3: 1 recognition, 2 single-step) and the concepts it tests; `extra` the reviewed tags of the predictions and
   * challenges the lesson owns. Questions that merely mention a concept are not tagged with it.
   */
  const LEGACY = Object.freeze([
    { id: 'L1', lessonId: 'trusses', coversWith: ['S6', 'S7', 'A3'], covers: ['triangulation', 'geometric-stability', 'ideal-truss-assumptions', 'static-determinacy'],
      quiz: [[1, ['triangulation']], [1, ['ideal-truss-assumptions']], [2, ['static-determinacy']]],
      // stable-truss: any stable, loaded model of 3+ members passes, triangulated or not, so it tests stability only
      // (review E2 of 2.6; architecture §10.4: only what the criteria test). three-restraints and fix-mechanism, whose
      // criteria force a triangle to be completed, are also tagged triangulation.
      extra: { 'challenge:stable-truss': ['geometric-stability'] } },
    { id: 'L2', lessonId: 'axial', coversWith: ['S4', 'A5'], covers: ['axial-force', 'tension', 'compression', 'zero-force-member'],
      quiz: [[1, ['compression']], [2, ['zero-force-member']], [1, ['zero-force-member']]],
      extra: { 'predict:pratt': ['tension', 'compression'], 'challenge:predict-all': ['tension', 'compression'] } },
    { id: 'L3', lessonId: 'supports', coversWith: ['S3', 'A2'], covers: ['support-restraint', 'support-reaction'],
      quiz: [[1, ['support-restraint']], [1, ['support-reaction']], [2, ['support-restraint', 'geometric-stability']]],
      extra: { 'challenge:three-restraints': ['support-restraint', 'geometric-stability', 'triangulation'] } },
    { id: 'L4', lessonId: 'stress', coversWith: ['B2', 'B3', 'B4', 'B5'], covers: ['stress', 'strain', 'hookes-law', 'axial-stiffness'],
      quiz: [[2, ['static-determinacy']], [2, ['strain']], [2, ['hookes-law']]],
      extra: { 'challenge:stress-limit': ['stress'] } },
    { id: 'L5', lessonId: 'stability', coversWith: ['S6', 'B9'], /* K8 deepens it later: coverage, not a retirement condition (blueprint §11.7) */ covers: ['geometric-stability', 'buckling'],
      quiz: [[2, ['buckling']], [1, ['geometric-stability']], [1, ['buckling']]],
      extra: { 'challenge:fix-mechanism': ['geometric-stability', 'triangulation'] } },
    { id: 'L6', lessonId: 'dsm', coversWith: ['K2', 'K3', 'K4', 'K5', 'K6'], covers: ['stiffness-assembly', 'boundary-conditions'],
      quiz: [[1, ['boundary-conditions']], [1, ['stiffness-assembly']]],
      extra: {} },
  ]);
  const OPTION_IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
  /** The item id of question k (0-based) of a lesson: L<n>.q<k+1>. */
  const legacyItemId = (lessonId, k) => { const d = LEGACY.find((x) => x.lessonId === lessonId); return d ? `${d.id}.q${k + 1}` : null; };
  /** The id of option j of a legacy question (`a`, `b`, …), and back. */
  const legacyOptionId = (j) => OPTION_IDS[j];
  /** The legacy units, their quiz items and the reserved concept ids, as registerLegacy() takes them. Fresh objects. */
  function legacyPack() {
    const units = [], items = [];
    LEGACY.forEach((d, n) => {
      const l = LESSONS.find((x) => x.id === d.lessonId);
      const itemTags = {}, aliases = [];
      l.check.forEach((q, k) => { const a = `quiz:${l.id}:${k}`; aliases.push(a); itemTags[a] = d.quiz[k][1].slice(); });
      Object.keys(d.extra).forEach((a) => { aliases.push(a); itemTags[a] = d.extra[a].slice(); });
      const ids = l.check.map((q, k) => `${d.id}.q${k + 1}`);
      units.push({ id: d.id, order: n + 1, title: l.title, status: 'ready', requires: [], recommends: [], teaches: [], uses: [],
        check: { items: ids }, legacy: { lessonId: l.id, covers: d.covers.slice(), coversWith: d.coversWith.slice(), aliases, itemTags } });
      l.check.forEach((q, k) => items.push({
        id: ids[k], type: 'choice', level: d.quiz[k][0], concepts: d.quiz[k][1].slice(), prompt: [q.q],
        options: q.options.map((o, j) => ({ id: OPTION_IDS[j], text: o, correct: j === q.answer })),
        feedback: { correct: q.why, incorrect: q.why },
      }));
    });
    return { file: 'lessons.js', units, items, reservedConcepts: RESERVED_CONCEPTS.map((r) => Object.assign({}, r)) };
  }
  /** Registers L1–L6 in a TrussCurriculum registry that is not sealed yet (architecture §3.2 step 4). Returns its result. */
  function registerLegacyUnits(curriculum) {
    if (!curriculum || typeof curriculum.registerLegacy !== 'function') throw new TypeError('curriculum must be a TrussCurriculum registry with registerLegacy (milestone 2.6).');
    return curriculum.registerLegacy(legacyPack());
  }
  /** The registered legacy unit of a lesson, or null. */
  function legacyUnitOf(curriculum, lessonId) {
    return curriculum.units().find((u) => isObj(u) && isObj(u.legacy) && u.legacy.lessonId === lessonId) || null;
  }

  /**
   * Mark as complete on a legacy lesson (milestone 2.6, until 2.8 removes the button; architecture §9.7): records the
   * self-declared status 'completed-v1' with the same precedence as the v1 merge, and marks the covers concepts
   * introduced. It never records 'complete', an attempt or any evidence. Pure: returns a new record.
   */
  function recordCompletedV1(progressV2, unitId, curriculum, now) {
    if (!isNum(now)) throw new TypeError(`now must be a time in epoch milliseconds (got ${String(now)}).`);
    const u = curriculum && typeof curriculum.unit === 'function' ? curriculum.unit(unitId) : null;
    if (!u || !isObj(u.legacy)) throw new RangeError(`${String(unitId)} is not a registered legacy unit.`);
    const n = normaliseProgressV2(progressV2, curriculum);
    if (!n.progress) throw new TypeError(n.newer ? `version ${n.newer} progress is newer than this TrussLab.` : `progressV2 must be a version 2 progress record (${n.error}).`);
    return applyCompletedV1(n.progress, u, now);
  }

  /**
   * A v2-era prediction or challenge of a legacy lesson (predict:<example>, challenge:<id>; architecture §9.4.4 row
   * legacy): the first time it is met, the alias is kept in `aliases` and `legacy` practice evidence is recorded on
   * its tagged concepts, through TrussAssessment.recordLegacyFact. Met again, or not owned by a registered legacy unit:
   * nothing changes. Quiz answers are not recorded here: they go through a legacy-check sitting. Pure; returns
   * { progress, recorded }.
   */
  function recordLegacyAlias(progressV2, alias, curriculum, now) {
    if (!isNum(now)) throw new TypeError(`now must be a time in epoch milliseconds (got ${String(now)}).`);
    if (!/^(predict|challenge):[a-z0-9-]+$/.test(String(alias))) throw new RangeError(`only prediction and challenge aliases are recorded this way, not ${String(alias)}.`);
    const n = normaliseProgressV2(progressV2, curriculum);
    if (!n.progress) throw new TypeError(n.newer ? `version ${n.newer} progress is newer than this TrussLab.` : `progressV2 must be a version 2 progress record (${n.error}).`);
    let p = n.progress;
    const u = curriculum.units().find((x) => isObj(x) && isObj(x.legacy) && asArr(x.legacy.aliases).indexOf(alias) >= 0);
    if (!u || p.aliases[alias] === true) return { progress: p, recorded: false };
    p.aliases[alias] = true;
    const tags = isObj(u.legacy.itemTags) && Array.isArray(u.legacy.itemTags[alias]) ? u.legacy.itemTags[alias].filter(isStr) : [];
    if (tags.length) p = TA().recordLegacyFact(p, { item: alias, concepts: tags }, curriculum, null, now);
    return { progress: p, recorded: true };
  }

  // Architecture §3.2 step 4: register L1–L6 when the page's registry exists and is still open.
  if (G.TrussCurriculum && typeof G.TrussCurriculum.registerLegacy === 'function' && !G.TrussCurriculum.isSealed()) registerLegacyUnits(G.TrussCurriculum);

  return Object.freeze({
    LESSONS, lesson: (id) => LESSONS.find((l) => l.id === id) || null,
    evaluateChallenge, checkAnswer,
    PROGRESS_KEYS, emptyProgress, normaliseProgress: normalise, loadProgress, saveProgress,
    // version 2 (Phase 2 milestone 2.5)
    PROGRESS_V2_KEYS, PROGRESS_V2_MAX_BYTES, progressV2BackupKeys,
    emptyProgressV2, normaliseProgressV2, loadProgressV2, saveProgressV2, mergeV1, openProgressV2,
    // legacy units L1–L6 (Phase 2 milestone 2.6)
    RESERVED_CONCEPTS, legacyPack, registerLegacyUnits, legacyUnitOf, legacyItemId, legacyOptionId, recordCompletedV1, recordLegacyAlias,
  });
});
