/*!
 * content/physics-foundations.js - curriculum content of domain F, Physical foundations (Phase 2 milestone 2.1).
 * DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. It holds:
 *   - the PROTOTYPE record of F1 for the Phase 2 vertical slice (architecture §12.4): real ids, prerequisites,
 *     concepts, terms, one equation card (area conversion), the F-X8 stage 1 experiment record, a prediction,
 *     parametrised items with unit-error signatures and real answer functions, and placeholder prose. Status
 *     'draft': learners never see it (SP8); smoke mode may open it. The prose is NOT accuracy-reviewed and is
 *     rewritten in milestone 3.1, which keeps or retires every id (never reuses one);
 *   - the outlines of F2–F9 (status 'planned'), transcribed from educational-blueprint.md §4.4 and §5.3;
 *   - seed glossary terms and notation records (milestone 2.2, architecture §6.5) for the symbols N, k and m, whose
 *     meanings each need their own notation id. The terms of planned units have placeholder prose.
 *
 * Content functions receive everything through ctx (architecture §3.4). Every number an item or worked example
 * presents as a result is computed from ctx.TP (TrussPhysics: units.factor, milestone 2.3), never typed (DEC-02).
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/physics-foundations.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const P = 'Prototype placeholder: '; // marks prose that milestone 3.1 replaces
  const S = 'Seed placeholder: '; // marks seed glossary prose of planned units (milestone 2.2), replaced in their batch
  const opt = (id, text, correct, extra) => Object.assign({ id, text, correct }, extra || {});

  return {
    domain: { id: 'F', order: 2, title: 'Physical foundations: quantities, forces and Newton\'s laws', purpose: 'What a force is, and why a structure at rest is in equilibrium.', file: 'content/physics-foundations.js' },

    concepts: [
      { id: 'quantity', title: 'A quantity is a number times a unit', introducedIn: 'F1', terms: ['quantity'] },
      { id: 'si-units', title: 'SI base and derived units', introducedIn: 'F1', terms: ['si-unit'] },
      { id: 'unit-prefixes', title: 'Converting with prefixes', introducedIn: 'F1', terms: ['prefix'] },
      { id: 'squared-unit-conversion', title: 'Converting squared and fourth-power units', introducedIn: 'F1', terms: ['prefix', 'si-unit'],
        misconceptions: ['mis.square-unit-linear-factor'] },
    ],

    misconceptions: [
      { id: 'mis.square-unit-linear-factor', refutedIn: 'F1', concepts: ['squared-unit-conversion'],
        statement: P + '1 mm² is 0.001 m², because a millimetre is a thousandth of a metre.',
        correction: P + 'An area is a length times a length, so the factor of a thousand applies twice: 1 mm² = (10⁻³ m)² = 10⁻⁶ m².',
        diagnosticItems: ['F1.q2', 'F1.q3'] },
    ],

    units: [
      {
        id: 'F1', domain: 'F', order: 1, title: 'Physical quantities, SI units and prefixes', tier: 'MVP', archetype: 'T2', status: 'draft',
        requires: ['O2'], recommends: [],
        teaches: ['quantity', 'si-units', 'unit-prefixes', 'squared-unit-conversion'],
        uses: ['scientific-notation'],
        objectives: [
          { id: 'F1.o1', level: 1, concepts: ['quantity'], text: 'State that a physical [[quantity]] is a number times a unit.' },
          { id: 'F1.o2', level: 1, concepts: ['si-units'], text: 'Name the [[si-unit|SI units]] used in TrussLab: the base units m, kg and s, and the derived units N, Pa and J.' },
          { id: 'F1.o3', level: 2, concepts: ['unit-prefixes'], text: 'Convert a value with a [[prefix]] (k, M, G, m, µ) to its SI unit.' },
          { id: 'F1.o4', level: 3, concepts: ['squared-unit-conversion'], text: 'Convert squared and fourth-power units by applying the prefix factor to each power (1 mm² = 10⁻⁶ m², 1 mm⁴ = 10⁻¹² m⁴).' },
        ],
        misconceptions: ['mis.square-unit-linear-factor'],
        experiments: ['F-X8', 'F-X9'],
        sections: [
          { kind: 'situation', text: P + 'A steel bar is specified as 400 mm² in section. The solver works in square metres. How do the two numbers relate?' },
          { kind: 'predict', prompt: P + 'How many squares of 1 mm² fit in a square of 1 m²: 1,000 or 1,000,000?', item: 'F1.q1', revealAfter: 2 },
          { kind: 'explore', experiment: 'F-X8', task: P + 'Change the side of the square and watch how the number of 1 mm² squares grows.' },
          { kind: 'explain', plain: [P + 'A [[quantity]] is a number times a unit. A [[prefix]] scales a unit by a power of ten; for an area, the scale applies to both sides.'],
            formal: [P + 'With the [[prefix]] m = 10⁻³, 1 mm = 10⁻³ m, so 1 mm² = (10⁻³ m)² = 10⁻⁶ m² and 1 mm⁴ = 10⁻¹² m⁴. The [[si-unit]] of area is m².'] },
          { kind: 'name', terms: ['quantity', 'si-unit', 'prefix'] },
          { kind: 'formalise', equations: ['eq.area-unit-conversion'] },
          { kind: 'worked', title: 'The area of a square bar',
            problem: P + 'A bar has a square cross-section 20 mm wide. Find its area in m², converting before and after squaring.',
            assumptions: [P + 'The section is an exact square.'],
            compute: (ctx) => {
              const mmToM = ctx.TP.units.factor('mm', 'm'), mm2ToM2 = ctx.TP.units.factor('mm^2', 'm^2');
              const b = { sym: 'b', name: 'side of the section', value: 20 * mmToM, kind: 'length' };
              const A1 = { sym: 'A', name: 'area, side converted first', value: b.value * b.value, kind: 'area' };
              const A2 = { sym: 'A', name: 'area, converted after squaring', value: (20 * 20) * mm2ToM2, kind: 'area' };
              return {
                givens: [b],
                unknowns: [{ sym: 'A', name: 'section area', kind: 'area' }],
                steps: [
                  { text: 'Convert the side to metres, then square it: A = b².', q: A1 },
                  { text: 'Or square in millimetres, then convert with the area factor.', eq: 'eq.area-unit-conversion', q: A2 },
                ],
                results: [A1],
              };
            },
            interpretation: P + 'Both routes give the same area; the area factor is the square of the length factor.',
            reasonableness: P + 'The area in m² is a millionth of the number in mm², a much smaller number for the same area.' },
          { kind: 'practice', items: ['F1.q2', 'F1.q3'] },
          { kind: 'misconception', id: 'mis.square-unit-linear-factor' },
          // The "TrussLab connection" step (architecture §12.4): a one-bar experiment sandbox, F-X9 (milestone 2.8; the
          // next free id of domain F, since the blueprint catalogue had none for it).
          { kind: 'apply', text: P + 'TrussLab connection: the Inspector shows a section area in mm², while the solver uses m².', experiment: 'F-X9' },
          { kind: 'connect', text: P + 'Next: scalars and vectors (F3). Units come back in stress (B2), section properties (B8) and density (D4).' },
          { kind: 'check', items: ['F1.q4', 'F1.q5', 'F1.q6', 'F1.q7'] },
        ],
        check: { items: ['F1.q4', 'F1.q5', 'F1.q6', 'F1.q7'] },
        revisitedIn: ['B2', 'B8', 'D4'],
      },
      { id: 'F2', domain: 'F', order: 2, title: 'Dimensions and checking equations', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['F1'], recommends: [], teaches: [] },
      { id: 'F3', domain: 'F', order: 3, title: 'Scalars, vectors, distance and displacement', tier: 'MVP', archetype: 'T2', status: 'planned', requires: ['F1'], recommends: [], teaches: [] },
      { id: 'F4', domain: 'F', order: 4, title: 'Describing motion: velocity and acceleration', tier: 'Core', archetype: 'T2', status: 'planned', requires: ['F3'], recommends: [], teaches: [] },
      { id: 'F5', domain: 'F', order: 5, title: 'Force: an interaction', tier: 'MVP', archetype: 'T1', status: 'planned', requires: ['F3'], recommends: [], teaches: [] },
      { id: 'F6', domain: 'F', order: 6, title: 'Mass, weight, gravity and density', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['F5'], recommends: ['F1'], teaches: [] },
      { id: 'F7', domain: 'F', order: 7, title: 'Newton\'s laws and the meaning of equilibrium', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['F5', 'F6'], recommends: ['F4'], teaches: [] },
      { id: 'F8', domain: 'F', order: 8, title: 'Forces in structures: normal force, tension, compression, springs and friction', tier: 'MVP', tierNote: 'MVP (friction: Core)', archetype: 'T1', status: 'planned', requires: ['F7'], recommends: [], teaches: [] },
      { id: 'F9', domain: 'F', order: 9, title: 'Work and energy in springs', tier: 'Enr', archetype: 'T3', status: 'planned', requires: ['F8', 'M4'], recommends: [], teaches: [] },
    ],

    experiments: [
      { id: 'F-X8', title: 'Units lab', units: ['F1', 'B2'], concepts: ['squared-unit-conversion'], basis: 'N-sim', priority: 3, kind: 'physics', phone: 'full',
        // Stage 1 (F1): conversion and area scaling. Stage 2 (B2, a later batch): the stress consequence.
        objective: 'Convert areas between mm² and m², and see why a squared unit scales by the square of the prefix factor.',
        observe: 'A square of 1 m² holds 1,000 × 1,000 squares of 1 mm²; an area entered in the wrong unit is wrong by a factor of a million.',
        conclusion: 'Conversions of squared units are a common and large error: the prefix factor applies once for each power of length.',
        physics: { fn: 'units.areaScale', scene: 'areaScalingScene',
          inputs: [{ name: 'side', label: 'Side of the square', kind: 'length', min: 0.001, max: 1, step: 0.001, default: 0.02 }] },
        predict: 'F1.q1' },
      // F1's "TrussLab connection" (architecture §12.4; milestone 2.8): one steel bar, pinned and on a roller, pulled
      // by 10 kN, in an experiment sandbox. Its section area is a bounded parameter (SP11): the Inspector shows A in
      // mm², the solver uses m², and the stress changes with A while the force does not. Prototype prose (milestone 3.1).
      { id: 'F-X9', title: 'One bar in TrussLab', units: ['F1'], concepts: ['unit-prefixes', 'squared-unit-conversion'], basis: 'E', priority: 2, kind: 'structural', phone: 'view',
        objective: P + 'See the same section area in mm² in the Inspector and in m² in the solver.',
        observe: P + 'The Inspector shows A in mm²; the axial force stays 10 kN while the stress changes with A.',
        conclusion: P + 'Units are part of every value: the solver works in SI base units, and the display converts.',
        params: [{ name: 'areaMm2', label: 'Section area A (mm²)', kind: 'area', options: [100, 400, 1000], default: 400 }],
        build: (ctx, params) => {
          const TM = ctx.TM, m = TM.emptyModel('One steel bar');
          const a = (params && params.areaMm2) || 400, g = m.groups[0];
          g.A = a * ctx.TP.units.factor('mm^2', 'm^2');             // the solver's m², computed from the mm² shown
          g.name = `Bar: A ${a} mm²`;
          const n1 = TM.makeNode(0, 0), n2 = TM.makeNode(2, 0);
          TM.setSupport(n1, 'pin'); TM.setSupport(n2, 'rollerX');
          m.nodes.push(n1, n2);
          m.members.push(TM.makeMember(n1, n2, g));
          TM.setNodeLoad(m, n2, 10 * ctx.TP.units.factor('kN', 'N'), 0);
          return m;
        } },
    ],

    items: [
      { id: 'F1.q1', type: 'prediction', level: 1, concepts: ['squared-unit-conversion'], experiment: 'F-X8',
        prompt: [P + 'How many squares of 1 mm² fit in a square of 1 m²?'],
        options: [{ id: 'thousand', text: '1,000' }, { id: 'million', text: '1,000,000' }],
        // The observed result: the option nearest the computed number of mm² in 1 m².
        outcome: (p, ctx) => {
          const n = ctx.TP.units.factor('m^2', 'mm^2');
          return Math.abs(Math.log10(n) - 3) < Math.abs(Math.log10(n) - 6) ? 'thousand' : 'million';
        } },
      { id: 'F1.q2', type: 'numeric', level: 2, concepts: ['squared-unit-conversion'], uses: ['scientific-notation'],
        generate: (rng) => ({ areaMm2: rng.pick([150, 250, 400, 650, 1200, 3600]) }),
        prompt: (p) => [P + `Convert a section area of ${p.areaMm2} mm² to m².`],
        answer: (p, ctx) => ({ value: p.areaMm2 * ctx.TP.units.factor('mm^2', 'm^2'), kind: 'area' }),
        sign: 'magnitude', unit: { kind: 'area', display: 'm²' },
        signatures: [{ id: 'linear-factor', concept: 'squared-unit-conversion', misconception: 'mis.square-unit-linear-factor',
          when: (p, a, ctx) => ctx.near(a, p.areaMm2 * ctx.TP.units.factor('mm', 'm')),
          feedback: P + 'This used the length factor 10⁻³ once. An area needs it twice: 1 mm² = 10⁻⁶ m².' }],
        hints: [P + 'How many millimetres are in a metre? Square that.', { equation: 'eq.area-unit-conversion' }] },
      { id: 'F1.q3', type: 'choice', level: 1, concepts: ['squared-unit-conversion'],
        prompt: [P + '1 mm² is equal to:'],
        options: [
          opt('a', '10⁻³ m²', false, { misconception: 'mis.square-unit-linear-factor', feedback: P + 'That is the factor for a length, used once.' }),
          opt('b', '10⁻⁶ m²', true),
          opt('c', '10⁻² m²', false),
        ] },
      { id: 'F1.q4', type: 'choice', level: 1, concepts: ['quantity'],
        prompt: [P + 'Which of these is a complete physical quantity?'],
        options: [opt('a', '2.5', false), opt('b', '2.5 m', true), opt('c', 'metres', false)] },
      { id: 'F1.q5', type: 'choice', level: 1, concepts: ['si-units'],
        prompt: [P + 'Which is the SI base unit of mass?'],
        options: [opt('a', 'gram (g)', false), opt('b', 'kilogram (kg)', true), opt('c', 'newton (N)', false)] },
      { id: 'F1.q6', type: 'numeric', level: 2, concepts: ['unit-prefixes'],
        generate: (rng) => ({ forceKN: rng.pick([2, 5, 12, 25, 40, 75]) }),
        prompt: (p) => [P + `Write a force of ${p.forceKN} kN in newtons.`],
        answer: (p, ctx) => ({ value: p.forceKN * ctx.TP.units.factor('kN', 'N'), kind: 'force' }),
        sign: 'magnitude', unit: { kind: 'force', display: 'N' },
        signatures: [{ id: 'prefix-dropped', concept: 'unit-prefixes', when: (p, a, ctx) => ctx.near(a, p.forceKN),
          feedback: P + 'This is still the number of kilonewtons: the prefix k means 10³.' }] },
      { id: 'F1.q7', type: 'numeric', level: 3, concepts: ['squared-unit-conversion'], uses: ['scientific-notation'],
        generate: (rng) => ({ valueMm4: rng.pick([2, 5, 8, 15, 40]) * 1e6 }),
        prompt: (p) => [P + `A section property is ${p.valueMm4 / 1e6} × 10^6 mm⁴. Write it in m⁴.`],
        answer: (p, ctx) => ({ value: p.valueMm4 * ctx.TP.units.factor('mm^4', 'm^4'), kind: 'inertia' }),
        sign: 'magnitude', unit: { kind: 'inertia', display: 'm⁴' },
        signatures: [{ id: 'squared-factor-for-fourth-power', concept: 'squared-unit-conversion',
          when: (p, a, ctx) => ctx.near(a, p.valueMm4 * ctx.TP.units.factor('mm^2', 'm^2')),
          feedback: P + 'This used the area factor 10⁻⁶. A fourth power needs the length factor four times: 10⁻¹².' }] },
    ],

    terms: [
      { id: 'quantity', term: 'Quantity', introducedIn: 'F1',
        plain: P + 'Something that can be measured, written as a number together with a unit.', formal: P + 'A physical quantity is the product of a numerical value and a unit.',
        meaning: P + 'A number without its unit says nothing about the structure.', example: P + 'A length of 2.5 m; a force of 12 kN.',
        related: [], prerequisites: [] },
      { id: 'si-unit', term: 'SI unit', introducedIn: 'F1',
        plain: P + 'One of the units of the International System of Units, which TrussLab uses for every calculation.',
        formal: P + 'A unit of the International System of Units: the base units used here are the metre, the kilogram and the second; the newton, pascal and joule are derived from them.',
        meaning: P + 'TrussLab computes in SI units and converts only for display.', example: P + 'The solver stores a section area in m², shown in mm².',
        related: [{ id: 'prefix', relation: 'see-also' }], prerequisites: ['quantity'] },
      { id: 'prefix', term: 'Prefix', introducedIn: 'F1',
        plain: P + 'A letter in front of a unit that multiplies it by a power of ten.', formal: P + 'An SI prefix multiplies a unit by a fixed power of ten: k = 10³, M = 10⁶, G = 10⁹, m = 10⁻³, µ = 10⁻⁶.',
        meaning: P + 'For a squared or fourth-power unit, the prefix factor applies to every power.', example: P + '1 kN = 10³ N; 1 mm² = 10⁻⁶ m².',
        related: [{ id: 'si-unit', relation: 'see-also' }], prerequisites: ['si-unit'], misconceptions: ['mis.square-unit-linear-factor'] },
      // Seed entries for planned units (milestone 2.2): named by notation records below.
      { id: 'newton-unit', term: 'Newton', introducedIn: 'F5', symbol: { text: 'N', style: 'upright', notationId: 'N.unit' },
        plain: S + 'The SI unit of force.', formal: S + 'One newton is the force that gives a mass of one kilogram an acceleration of one metre per second squared: 1 N = 1 kg·m/s².',
        meaning: S + 'Forces in TrussLab are computed in newtons and shown in N, kN or MN.', example: S + 'A load of 10 kN is 10,000 N.',
        related: [{ id: 'si-unit', relation: 'is-a' }], prerequisites: ['si-unit'] },
      { id: 'normal-force', term: 'Normal force', introducedIn: 'F8', units: { kind: 'force' }, symbol: { text: 'F_N', style: 'italic', notationId: 'F_N.normal' },
        plain: S + 'The push a surface exerts on a body resting against it, at right angles to the surface.', formal: S + 'The component of a contact force perpendicular to the contact surface, written F_N.',
        meaning: S + 'It is a contact force that adjusts its size to stop the body moving into the surface; it is not the third-law partner of the weight.', example: S + 'A table pushing up on a book.',
        related: [], prerequisites: [] },
      { id: 'stiffness', term: 'Stiffness', introducedIn: 'F8', units: { kind: 'stiffness' }, symbol: { text: 'k', style: 'italic', notationId: 'k.stiffness' },
        plain: S + 'How much force it takes to stretch or compress something by a unit length.', formal: S + 'For a linear spring, k = F/x, the force per unit extension, in N/m.',
        meaning: S + 'Stiff means little deformation under load; it is not the same as strong.', example: S + 'A spring that stretches 1 cm under 50 N has k = 5 kN/m.',
        related: [], prerequisites: [] },
    ],

    equations: [
      { id: 'eq.area-unit-conversion', introducedIn: 'F1', physicsLink: 'units.factor',
        statement: '1 mm² = (10⁻³ m)² = 10⁻⁶ m²',
        // The symbols are units: mm (the millimetre) and m (the metre, notation m.metre, distinct from the prefix milli).
        variables: [
          { symbol: 'mm', notationId: 'mm.millimetre', term: 'prefix', kind: 'length', note: P + 'the millimetre: the prefix m (milli, 10⁻³) on the metre' },
          { symbol: 'm', notationId: 'm.metre', term: 'si-unit', kind: 'length', note: P + 'the metre, the SI unit of length' },
        ],
        plain: P + 'A square millimetre is a millionth of a square metre, because each side is a thousandth of a metre.',
        why: { sketch: P + 'Squaring a length squares its unit: (10⁻³ m)·(10⁻³ m) = 10⁻⁶ m².' },
        assumptions: [P + 'Exact SI prefixes.'], validWhen: [P + 'Square millimetres converted to square metres. Other prefixes have their own factor: 1 cm² = 10⁻⁴ m².'],
        notValidWhen: [P + 'Lengths (one power) or fourth powers such as mm⁴, which need 10⁻¹².'],
        dimensionCheck: 'mm² = (mm)², a length squared, so an area; m² likewise: L² on every side',
        commonErrors: [{ text: P + 'Using the length factor 10⁻³ once for an area.' }] },
    ],
    symbols: [
      { id: 'N.unit', text: 'N', style: 'upright', meaning: 'newton, the SI unit of force', term: 'newton-unit', isUnit: true },
      { id: 'F_N.normal', text: 'F_N', style: 'italic', meaning: 'normal force', term: 'normal-force' },
      { id: 'k.stiffness', text: 'k', style: 'italic', meaning: 'stiffness', term: 'stiffness' },
      { id: 'k.kilo', text: 'k', style: 'upright', meaning: 'kilo, the prefix 10³ (inside a unit only)', term: 'prefix' },
      { id: 'm.metre', text: 'm', style: 'upright', meaning: 'metre, the SI unit of length', term: 'si-unit', isUnit: true },
      { id: 'm.milli', text: 'm', style: 'upright', meaning: 'milli, the prefix 10⁻³ (inside a unit only)', term: 'prefix' },
      { id: 'mm.millimetre', text: 'mm', style: 'upright', meaning: 'millimetre, 10⁻³ m', term: 'prefix', isUnit: true },
    ],
  };
});
