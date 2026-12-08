/*!
 * content/computational-analysis.js - curriculum content of domain K, Computational analysis: the Direct Stiffness Method (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines K1–K12: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id. Milestone 2.2 added seed glossary terms and notation records.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/computational-analysis.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const S = 'Seed placeholder: '; // marks seed glossary prose that the unit's content batch replaces
  return {
    domain: { id: 'K', order: 7, title: 'Computational analysis: the Direct Stiffness Method', purpose: 'From springs to the solver: matrices, assembly, boundary conditions, mechanisms, settlements and model limits.', file: 'content/computational-analysis.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], equations: [],
    // Seed glossary entries and notation records (milestone 2.2, architecture §6.5): the symbols with more than one
    // meaning, each with its own notation id, and the terms they name. Their prose is a placeholder, written in the
    // content batch of the introducing unit; that unit is planned, so learners never see these entries.
    terms: [
      { id: 'stiffness-matrix', term: 'Stiffness matrix', introducedIn: 'K2', symbol: { text: 'K', style: 'bold', notationId: 'K.stiffness-matrix' }, plain: S + 'A table of numbers that relates the forces on a structure\'s joints to their displacements.', formal: S + 'The matrix K in K·u = F: its entry in row i and column j is the force at degree of freedom i caused by a unit displacement at degree of freedom j, with every other displacement held at zero.', meaning: S + 'The solver assembles it from the members and solves K·u = F for the displacements.', example: S + 'The 2 × 2 matrix of a single spring.', related: [], prerequisites: [] },
    ],
    symbols: [
      { id: 'K.stiffness-matrix', text: 'K', style: 'bold', meaning: 'stiffness matrix', term: 'stiffness-matrix' },
    ],
    units: [
      { id: 'K1', domain: 'K', order: 1, title: 'When statics is not enough', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['A3', 'B5'], recommends: [], teaches: [] },
      { id: 'K2', domain: 'K', order: 2, title: 'Springs and stiffness matrices', tier: 'Core', archetype: 'T6', status: 'planned', requires: ['B5', 'F8'], recommends: [], teaches: [] },
      { id: 'K3', domain: 'K', order: 3, title: 'Linear systems and singular matrices', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['K2', 'M5'], recommends: [], teaches: [] },
      { id: 'K4', domain: 'K', order: 4, title: 'The truss element in global coordinates', tier: 'Core', archetype: 'T6', status: 'planned', requires: ['K2', 'M3'], recommends: [], teaches: [] },
      { id: 'K5', domain: 'K', order: 5, title: 'Degrees of freedom and assembly', tier: 'Core', archetype: 'T6', status: 'planned', requires: ['K4'], recommends: [], teaches: [] },
      { id: 'K6', domain: 'K', order: 6, title: 'Boundary conditions, partitioning and reactions', tier: 'Core', archetype: 'T6', status: 'planned', requires: ['K5', 'A2'], recommends: [], teaches: [] },
      { id: 'K7', domain: 'K', order: 7, title: 'Solving and checking a computer result', tier: 'Core', archetype: 'T6', status: 'planned', requires: ['K6', 'A7'], recommends: [], teaches: [] },
      { id: 'K8', domain: 'K', order: 8, title: 'Mechanisms, singularity and ill-conditioning', tier: 'Adv', archetype: 'T6', status: 'planned', requires: ['K3', 'S6', 'A3'], recommends: [], teaches: [] },
      { id: 'K9', domain: 'K', order: 9, title: 'Inclined supports and rotated frames', tier: 'Adv', archetype: 'T6', status: 'planned', requires: ['K6', 'M1', 'M3'], recommends: [], teaches: [] },
      { id: 'K10', domain: 'K', order: 10, title: 'Prescribed displacements: support settlement', tier: 'Adv', archetype: 'T5', status: 'planned', requires: ['K6', 'K1'], recommends: [], teaches: [] },
      { id: 'K11', domain: 'K', order: 11, title: 'Models, assumptions and verification', tier: 'Core', archetype: 'T8', status: 'planned', requires: ['K7', 'S7'], recommends: [], teaches: [] },
      { id: 'K12', domain: 'K', order: 12, title: 'Energy methods and the unit-load method', tier: 'Enr', archetype: 'T3', status: 'planned', requires: ['F9', 'K7'], recommends: [], teaches: [] },
    ],
  };
});
