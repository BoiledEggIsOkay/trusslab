/*!
 * content/hand-analysis.js - curriculum content of domain A, Truss analysis by hand (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines A1–A7: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/hand-analysis.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    domain: { id: 'A', order: 5, title: 'Truss analysis by hand', purpose: 'Reactions, determinacy, the method of joints, zero-force members and the method of sections.', file: 'content/hand-analysis.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], terms: [], equations: [], symbols: [],
    units: [
      { id: 'A1', domain: 'A', order: 1, title: 'Two-force members and joints as particles', tier: 'MVP', archetype: 'T3', status: 'planned', requires: ['S4', 'S7', 'M5'], recommends: [], teaches: [] },
      { id: 'A2', domain: 'A', order: 2, title: 'Support reactions of a determinate truss', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['M9', 'S3', 'A1'], recommends: [], teaches: [] },
      { id: 'A3', domain: 'A', order: 3, title: 'Stability and determinacy', tier: 'MVP', tierNote: 'MVP (count), Core (nuance)', archetype: 'T5', status: 'planned', requires: ['S6', 'A2'], recommends: [], teaches: [] },
      { id: 'A4', domain: 'A', order: 4, title: 'The method of joints', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['A1', 'A2'], recommends: ['A3'], teaches: [] },
      { id: 'A5', domain: 'A', order: 5, title: 'Zero-force members', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['A4'], recommends: [], teaches: [] },
      { id: 'A6', domain: 'A', order: 6, title: 'The method of sections', tier: 'Core', archetype: 'T4', status: 'planned', requires: ['A2', 'M9'], recommends: ['A4'], teaches: [] },
      { id: 'A7', domain: 'A', order: 7, title: 'Checking and estimating', tier: 'Core', archetype: 'T8', status: 'planned', requires: ['A4', 'A6'], recommends: [], teaches: [] },
    ],
  };
});
