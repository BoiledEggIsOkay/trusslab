/*!
 * content/mechanics.js - curriculum content of domain M, Mechanics and mathematical tools (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines M1–M11: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id. Milestone 2.2 added seed glossary terms and notation records.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/mechanics.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const S = 'Seed placeholder: '; // marks seed glossary prose that the unit's content batch replaces
  return {
    domain: { id: 'M', order: 3, title: 'Mechanics and mathematical tools', purpose: 'Vectors, trigonometry, moments, free-body diagrams, and the equilibrium of particles and rigid bodies.', file: 'content/mechanics.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], equations: [],
    // Seed glossary entries and notation records (milestone 2.2, architecture §6.5): the symbols with more than one
    // meaning, each with its own notation id, and the terms they name. Their prose is a placeholder, written in the
    // content batch of the introducing unit; that unit is planned, so learners never see these entries.
    terms: [
      { id: 'moment', term: 'Moment', introducedIn: 'M7', units: { kind: 'moment' }, symbol: { text: 'M', style: 'italic', notationId: 'M.moment' }, plain: S + 'The turning effect of a force about a point: the force times its perpendicular distance from the point.', formal: S + 'M = F·d⊥ about a point, or M = x·F_y − y·F_x for a force (F_x, F_y) acting at (x, y) relative to that point; anticlockwise is positive in TrussLab.', meaning: S + 'Moments decide whether a body turns; a body in equilibrium has zero total moment about every point.', example: S + 'Pushing a door near its handle turns it more easily than pushing near its hinge.', related: [], prerequisites: [] },
    ],
    symbols: [
      { id: 'M.moment', text: 'M', style: 'italic', meaning: 'moment of a force', term: 'moment' },
    ],
    units: [
      { id: 'M1', domain: 'M', order: 1, title: 'Coordinate systems and sign conventions', tier: 'MVP', archetype: 'T3', status: 'planned', requires: ['F3'], recommends: [], teaches: [] },
      { id: 'M2', domain: 'M', order: 2, title: 'Right triangles, Pythagoras and similar triangles', tier: 'MVP', archetype: 'T3', status: 'planned', requires: ['M1'], recommends: [], teaches: [] },
      { id: 'M3', domain: 'M', order: 3, title: 'Trigonometry for physical problems', tier: 'MVP', archetype: 'T3', status: 'planned', requires: ['M2'], recommends: [], teaches: [] },
      { id: 'M4', domain: 'M', order: 4, title: 'Force components, vector addition and resultants', tier: 'MVP', archetype: 'T3', status: 'planned', requires: ['F5', 'M3'], recommends: [], teaches: [] },
      { id: 'M5', domain: 'M', order: 5, title: 'Equilibrium of a particle', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['F7', 'M4'], recommends: [], teaches: [] },
      { id: 'M6', domain: 'M', order: 6, title: 'Free-body diagrams', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['M5'], recommends: ['F7'], teaches: [] },
      { id: 'M7', domain: 'M', order: 7, title: 'Moment of a force', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['M4'], recommends: [], teaches: [] },
      { id: 'M8', domain: 'M', order: 8, title: 'Couples and equivalent force systems', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['M7'], recommends: [], teaches: [] },
      { id: 'M9', domain: 'M', order: 9, title: 'Equilibrium of a rigid body in 2D', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['M6', 'M7'], recommends: ['M8'], teaches: [] },
      { id: 'M10', domain: 'M', order: 10, title: 'Centre of gravity and centroid', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['M8', 'F6'], recommends: [], teaches: [] },
      { id: 'M11', domain: 'M', order: 11, title: 'Distributed loads and equivalent nodal loads', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['M8', 'M10'], recommends: [], teaches: [] },
    ],
  };
});
