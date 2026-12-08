/*!
 * content/orientation.js - curriculum content of domain O, Orientation (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. It holds the PROTOTYPE records of O1 and O2 for the Phase 2 vertical slice (architecture §12.4):
 * real ids, prerequisites, concepts, terms, objectives, items with real answer keys, and an O2 test-out set, with
 * placeholder prose. They have status 'draft', so learners never see them (SP8); smoke mode may open them for the
 * vertical-slice checks. The prose is NOT accuracy-reviewed and is rewritten in milestone 3.1, which keeps or
 * retires every id (never reuses one).
 *
 * Unit ids, titles, tiers, archetypes and prerequisites follow educational-blueprint.md §4.3 and §5.3. Content
 * functions receive everything through ctx (architecture §3.4): worked examples take their numbers from
 * ctx.TP (TrussPhysics, milestone 2.3).
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/orientation.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const P = 'Prototype placeholder: '; // marks prose that milestone 3.1 replaces
  const choice = (id, level, concepts, prompt, options, extra) => Object.assign({ id, type: 'choice', level, concepts, prompt: [P + prompt], options }, extra || {});
  const opt = (id, text, correct, extra) => Object.assign({ id, text, correct }, extra || {});

  return {
    domain: { id: 'O', order: 1, title: 'Orientation', purpose: 'How to learn here, with an optional placement check.', file: 'content/orientation.js' },

    concepts: [
      { id: 'predict-observe-explain', title: 'The predict–observe–explain routine', introducedIn: 'O1', terms: ['predict-observe-explain'] },
      { id: 'ratios-and-percentages', title: 'Decimals, fractions, ratios and percentages', introducedIn: 'O2', terms: ['ratio'] },
      { id: 'scientific-notation', title: 'Powers of ten and scientific notation', introducedIn: 'O2', terms: ['scientific-notation'] },
      { id: 'significant-figures', title: 'Rounding to significant figures', introducedIn: 'O2', terms: ['significant-figures'] },
      { id: 'order-of-magnitude', title: 'Order-of-magnitude estimates', introducedIn: 'O2', terms: ['order-of-magnitude'] },
    ],
    misconceptions: [],

    units: [
      {
        id: 'O1', domain: 'O', order: 1, title: 'How to learn with TrussLab', tier: 'MVP', archetype: 'T8', status: 'draft',
        requires: [], recommends: [],
        teaches: ['predict-observe-explain'], uses: [],
        objectives: [
          { id: 'O1.o1', level: 1, concepts: ['predict-observe-explain'], text: 'Describe the [[predict-observe-explain]] routine that every unit follows, and why results stay hidden until a prediction is made.' },
        ],
        misconceptions: [],
        sections: [
          { kind: 'situation', text: P + 'A first look at the course: what physics and engineering are, and where this course leads.' },
          { kind: 'explain', plain: [P + 'Each unit asks you to commit to a prediction, then shows what happens, then explains it: [[predict-observe-explain]].'],
            formal: [P + 'The [[predict-observe-explain]] cycle makes a prior belief visible before the evidence, so the explanation can address it.'] },
          { kind: 'name', terms: ['predict-observe-explain'] },
          { kind: 'practice', items: ['O1.q5'] },
          { kind: 'connect', text: P + 'Next: number sense for engineering (O2), with an optional placement check.' },
          { kind: 'check', items: ['O1.q1', 'O1.q2', 'O1.q3', 'O1.q4'] },
        ],
        check: { items: ['O1.q1', 'O1.q2', 'O1.q3', 'O1.q4'] },
        revisitedIn: [],
      },
      {
        id: 'O2', domain: 'O', order: 2, title: 'Number sense for engineering (placement check)', tier: 'MVP', archetype: 'T3', status: 'draft',
        requires: [], recommends: [],
        teaches: ['ratios-and-percentages', 'scientific-notation', 'significant-figures', 'order-of-magnitude'], uses: [],
        objectives: [
          { id: 'O2.o1', level: 2, concepts: ['ratios-and-percentages'], text: 'Work with decimals, fractions, percentages and a [[ratio]].' },
          { id: 'O2.o2', level: 2, concepts: ['scientific-notation'], text: 'Write a number in [[scientific-notation]] and use powers of ten.' },
          { id: 'O2.o3', level: 2, concepts: ['significant-figures'], text: 'Round a value to a stated number of [[significant-figures]].' },
          { id: 'O2.o4', level: 2, concepts: ['order-of-magnitude'], text: 'Estimate the [[order-of-magnitude]] of a result before calculating it.' },
        ],
        misconceptions: [],
        sections: [
          { kind: 'situation', text: P + 'Engineering numbers span from thousandths of a metre to millions of newtons; a quick estimate catches large mistakes.' },
          { kind: 'explain', plain: [P + 'A [[ratio]] compares two numbers; [[scientific-notation]] writes very large and very small numbers compactly.'],
            formal: [P + 'A number in [[scientific-notation]] is m·10^n with 1 ≤ |m| < 10 and n an integer; its [[order-of-magnitude]] is the power of ten nearest to the number. Rounding keeps a stated number of [[significant-figures]].'] },
          { kind: 'name', terms: ['ratio', 'scientific-notation', 'significant-figures', 'order-of-magnitude'] },
          { kind: 'worked', title: 'A stack of paper',
            problem: P + 'A sheet of paper is about 0.1 mm thick. About how many sheets make a stack 1 m high?',
            assumptions: [P + 'Every sheet has the same thickness; the stack is pressed flat.'],
            compute: (ctx) => {
              const t = 0.1 * ctx.TP.units.factor('mm', 'm');        // sheet thickness in metres, computed, never typed
              const H = 1;                                              // stack height, 1 m
              const N = { sym: 'N', name: 'number of sheets', value: H / t, kind: 'count' };
              return {
                givens: [{ sym: 't', name: 'sheet thickness', value: t, kind: 'length' }, { sym: 'H', name: 'stack height', value: H, kind: 'length' }],
                unknowns: [{ sym: 'N', name: 'number of sheets', kind: 'count' }],
                steps: [{ text: 'Convert the thickness to metres, then N = H/t.', q: N }],
                results: [N],
              };
            },
            interpretation: P + 'Ten thousand sheets: an order of magnitude of 10^4.',
            reasonableness: P + 'A ream of 500 sheets is about 5 cm thick, so 1 m holds about twenty reams.' },
          { kind: 'practice', items: ['O2.q5'] },
          { kind: 'connect', text: P + 'Next: physical quantities, SI units and prefixes (F1), which use powers of ten throughout.' },
          { kind: 'check', items: ['O2.q1', 'O2.q2', 'O2.q3', 'O2.q4'] },
        ],
        check: { items: ['O2.q1', 'O2.q2', 'O2.q3', 'O2.q4'] },
        // The placement check (blueprint §10.5): a test-out sitting over the same four items as the unit check.
        testOut: { items: ['O2.q1', 'O2.q2', 'O2.q3', 'O2.q4'] },
        revisitedIn: [],
      },
    ],

    experiments: [],

    items: [
      choice('O1.q1', 1, ['predict-observe-explain'], 'What do you do first in a unit that asks for a prediction?',
        [opt('a', 'Commit to a prediction', true), opt('b', 'Read the explanation', false), opt('c', 'Look at the result', false)]),
      choice('O1.q2', 1, ['predict-observe-explain'], 'Why are some results hidden until you predict?',
        [opt('a', 'So that the prediction shows what you expected before seeing the evidence', true), opt('b', 'Because the solver has not finished', false), opt('c', 'To make the unit longer', false)]),
      choice('O1.q3', 1, ['predict-observe-explain'], 'After the result is revealed, what comes next?',
        [opt('a', 'An explanation of why it happened', true), opt('b', 'A new prediction about something else', false), opt('c', 'Nothing: the unit ends', false)]),
      choice('O1.q4', 1, ['predict-observe-explain'], 'Does a wrong prediction count against you?',
        [opt('a', 'No: a prediction records what you expected, and is never scored', true), opt('b', 'Yes: it lowers your mark', false), opt('c', 'Yes: it locks the unit', false)]),
      choice('O1.q5', 1, ['predict-observe-explain'], 'Put the routine in order: which step is in the middle?',
        [opt('a', 'Observe', true), opt('b', 'Predict', false), opt('c', 'Explain', false)]),
      choice('O2.q1', 2, ['ratios-and-percentages'], 'A beam carries 3 kN of a 12 kN load. What percentage is that?',
        [opt('a', '25 %', true), opt('b', '4 %', false), opt('c', '36 %', false)]),
      choice('O2.q2', 2, ['scientific-notation'], 'Which is 0.00025 in scientific notation?',
        [opt('a', '2.5 × 10^-4', true), opt('b', '2.5 × 10^4', false), opt('c', '25 × 10^-5', false)]),
      choice('O2.q3', 2, ['significant-figures'], 'Round 0.0457 to two significant figures.',
        [opt('a', '0.046', true), opt('b', '0.04', false), opt('c', '0.05', false)]),
      choice('O2.q4', 2, ['order-of-magnitude'], 'Roughly how many seconds are in a day?',
        [opt('a', 'About 10^5', true), opt('b', 'About 10^3', false), opt('c', 'About 10^7', false)]),
      choice('O2.q5', 2, ['scientific-notation'], 'Which is 3.2 × 10^3 written out?',
        [opt('a', '3200', true), opt('b', '0.0032', false), opt('c', '320', false)]),
    ],

    terms: [
      { id: 'predict-observe-explain', term: 'Predict–observe–explain', introducedIn: 'O1',
        plain: P + 'A way of learning in three steps: say what you expect, watch what happens, then explain the difference.',
        formal: P + 'A teaching routine in which the learner commits to a prediction before the observation, so that the explanation can address the prediction.',
        meaning: P + 'It shows what you expected, which makes surprises useful.', example: P + 'Predicting whether each member of a truss is in tension or compression before the results are shown.',
        related: [], prerequisites: [] },
      { id: 'ratio', term: 'Ratio', introducedIn: 'O2',
        plain: P + 'A comparison of two numbers by division.', formal: P + 'The quotient a/b of two quantities of the same kind; it has no unit.',
        meaning: P + 'Ratios compare sizes independently of units.', example: P + 'A load of 3 kN out of 12 kN is a ratio of 1 to 4, or 25 %.',
        related: [], prerequisites: [] },
      { id: 'scientific-notation', term: 'Scientific notation', introducedIn: 'O2',
        plain: P + 'A way of writing a number as a number between 1 and 10 times a power of ten.', formal: P + 'The form m·10^n with 1 ≤ |m| < 10 and n an integer.',
        meaning: P + 'It makes very large and very small values easy to compare.', example: P + '0.00025 is written 2.5 × 10^-4.',
        related: [{ id: 'order-of-magnitude', relation: 'see-also' }], prerequisites: [] },
      { id: 'significant-figures', term: 'Significant figures', introducedIn: 'O2',
        plain: P + 'The digits of a number that carry meaning about its precision.', formal: P + 'The digits of a value from its first non-zero digit to its last stated digit.',
        meaning: P + 'More digits do not make a result more accurate than its inputs.', example: P + '0.046 has two significant figures.',
        related: [], prerequisites: [] },
      { id: 'order-of-magnitude', term: 'Order of magnitude', introducedIn: 'O2',
        plain: P + 'The power of ten closest to a number.', formal: P + 'The integer n nearest to log₁₀ of the value\'s size, so that 10^n is the power of ten nearest to it; used for estimates.',
        meaning: P + 'A quick estimate of the order of magnitude catches answers that are a thousand times too large or too small.', example: P + 'A day has about 10^5 seconds.',
        related: [{ id: 'scientific-notation', relation: 'see-also' }], prerequisites: ['scientific-notation'] },
    ],
    equations: [],
    symbols: [],
  };
});
