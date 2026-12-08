/*!
 * content/materials.js - curriculum content of domain B, Materials and member behaviour (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines B1–B12: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id. Milestone 2.2 added seed glossary terms and notation records.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/materials.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const S = 'Seed placeholder: '; // marks seed glossary prose that the unit's content batch replaces
  return {
    domain: { id: 'B', order: 6, title: 'Materials and member behaviour', purpose: 'Stress, strain, Hooke\'s law, stiffness, deflection, strength, section properties, buckling and member checks.', file: 'content/materials.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], equations: [],
    // Seed glossary entries and notation records (milestone 2.2, architecture §6.5): the symbols with more than one
    // meaning, each with its own notation id, and the terms they name. Their prose is a placeholder, written in the
    // content batch of the introducing unit; that unit is planned, so learners never see these entries.
    terms: [
      { id: 'change-of-length', term: 'Change of length', introducedIn: 'B3', units: { kind: 'length' }, symbol: { text: 'δ', style: 'italic', notationId: 'δ.length-change' }, plain: S + 'How much a member gets longer or shorter under load.', formal: S + 'The elongation δ of a member, positive when it lengthens; for small displacements δ = c·(u_xj − u_xi) + s·(u_yj − u_yi).', meaning: S + 'Divided by the original length it gives the strain.', example: S + 'A bar that stretches by a fraction of a millimetre under its load.', related: [], prerequisites: [] },
      { id: 'radius-of-gyration', term: 'Radius of gyration', introducedIn: 'B8', units: { kind: 'length' }, symbol: { text: 'r_g', style: 'italic', notationId: 'r_g.gyration' }, plain: S + 'A length that describes how far a section\'s area is spread from its axis.', formal: S + 'r_g = √(I/A), with I the second moment of area about the axis considered and A the area.', meaning: S + 'Slenderness is the length divided by it.', example: S + 'A tube has a larger radius of gyration than a solid rod of the same area.', related: [], prerequisites: [] },
      { id: 'effective-length-factor', term: 'Effective-length factor', introducedIn: 'B9', units: { kind: 'dimensionless' }, symbol: { text: 'K', style: 'italic', notationId: 'K.effective-length' }, plain: S + 'The factor K that turns a member\'s length into the length of an equivalent pin-ended column.', formal: S + 'In P_cr = π²·E·I/(K·L)², K·L is the effective length. TrussLab\'s members are pin-ended, so K = 1 always.', meaning: S + 'It records the end conditions that Euler buckling assumes.', example: S + 'K = 1 (effective-length factor) for every TrussLab member.', related: [], prerequisites: [] },
    ],
    symbols: [
      { id: 'δ.length-change', text: 'δ', style: 'italic', meaning: 'change of length of a member', term: 'change-of-length' },
      { id: 'r_g.gyration', text: 'r_g', style: 'italic', meaning: 'radius of gyration', term: 'radius-of-gyration' },
      { id: 'K.effective-length', text: 'K', style: 'italic', meaning: 'effective-length factor', term: 'effective-length-factor' },
    ],
    units: [
      { id: 'B1', domain: 'B', order: 1, title: 'Deformation and elasticity', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['F8', 'S4'], recommends: [], teaches: [] },
      { id: 'B2', domain: 'B', order: 2, title: 'Stress', tier: 'MVP', archetype: 'T2', status: 'planned', requires: ['B1', 'F1'], recommends: ['S4'], teaches: [] },
      { id: 'B3', domain: 'B', order: 3, title: 'Strain', tier: 'MVP', archetype: 'T2', status: 'planned', requires: ['B1'], recommends: [], teaches: [] },
      { id: 'B4', domain: 'B', order: 4, title: 'Hooke\'s law and Young\'s modulus', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['B2', 'B3'], recommends: [], teaches: [] },
      { id: 'B5', domain: 'B', order: 5, title: 'Axial stiffness and member deformation', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['B4'], recommends: ['F8'], teaches: [] },
      { id: 'B6', domain: 'B', order: 6, title: 'Joint displacements and truss deflection', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['B5', 'M4', 'A4'], recommends: [], teaches: [] },
      { id: 'B7', domain: 'B', order: 7, title: 'Strength and yielding', tier: 'MVP', tierNote: 'MVP (yield), Core (rest)', archetype: 'T1', status: 'planned', requires: ['B4'], recommends: [], teaches: [] },
      { id: 'B8', domain: 'B', order: 8, title: 'Second moment of area and section shape', tier: 'Core', archetype: 'T3', status: 'planned', requires: ['B2', 'M10'], recommends: [], teaches: [] },
      { id: 'B9', domain: 'B', order: 9, title: 'Buckling', tier: 'MVP', tierNote: 'MVP (intuition and formula), Core (slenderness, validity)', archetype: 'T5', status: 'planned', requires: ['B5'], recommends: ['B8'], teaches: [] },
      { id: 'B10', domain: 'B', order: 10, title: 'Member checks in TrussLab', tier: 'MVP', archetype: 'T4', status: 'planned', requires: ['B7', 'B9'], recommends: [], teaches: [] },
      { id: 'B11', domain: 'B', order: 11, title: 'Material selection and efficiency', tier: 'Core', archetype: 'T7', status: 'planned', requires: ['B10', 'F6'], recommends: [], teaches: [] },
      { id: 'B12', domain: 'B', order: 12, title: 'Thermal strain (concept only)', tier: 'Enr', archetype: 'T1', status: 'planned', requires: ['B5', 'A3'], recommends: [], teaches: [] },
    ],
  };
});
