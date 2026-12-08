/*!
 * content/structural-systems.js - curriculum content of domain S, Structural systems and forms (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines S1–S9: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id. Milestone 2.2 added seed glossary terms and notation records.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/structural-systems.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const S = 'Seed placeholder: '; // marks seed glossary prose that the unit's content batch replaces
  return {
    domain: { id: 'S', order: 4, title: 'Structural systems and forms', purpose: 'What structures do: loads, supports, axial forces, triangulation and truss types, conceptually.', file: 'content/structural-systems.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], equations: [],
    // Seed glossary entries and notation records (milestone 2.2, architecture §6.5): the symbols with more than one
    // meaning, each with its own notation id, and the terms they name. Their prose is a placeholder, written in the
    // content batch of the introducing unit; that unit is planned, so learners never see these entries.
    terms: [
      { id: 'reaction', term: 'Reaction', introducedIn: 'S3', units: { kind: 'force' }, symbol: { text: 'R', style: 'italic', notationId: 'R.reaction' }, plain: S + 'A force that a support exerts on a structure to keep it in place.', formal: S + 'The force at a restrained degree of freedom of a support; in TrussLab, R = K·u − F at the restrained degrees of freedom.', meaning: S + 'Reactions carry the loads into the ground; their sign shows whether a support pushes or pulls.', example: S + 'The upward forces at the two supports of the Pratt truss example.', related: [], prerequisites: [] },
      { id: 'restraint', term: 'Restraint', introducedIn: 'S3', units: { kind: 'count' }, plain: S + 'A direction in which a support stops a joint from moving.', formal: S + 'A restrained degree of freedom of a support node. A pin gives two restraints and a roller one; in TrussLab each restraint acts along an axis x′ or y′ of a nodal frame turned by an angle α, and works both ways.', meaning: S + 'The number of restraints r enters the count m + r − 2j.', example: S + 'A pin and a roller together give r = 3.', related: [], prerequisites: [] },
      { id: 'axial-force', term: 'Axial force', introducedIn: 'S4', units: { kind: 'force' }, symbol: { text: 'N', style: 'italic', notationId: 'N.axial' }, plain: S + 'The pull or push along a member\'s length.', formal: S + 'The resultant of the normal stresses on a cross-section, acting along the member axis; positive in tension in TrussLab.', meaning: S + 'In an ideal pin-jointed truss loaded at its joints, it is the only internal force in a member.', example: S + 'The Inspector\'s "Axial force N" for a selected member.', related: [{ id: 'member', relation: 'part-of' }], prerequisites: [] },
      { id: 'member', term: 'Member', introducedIn: 'S4', plain: S + 'A straight bar of a truss that connects two joints.', formal: S + 'A straight, prismatic bar between two nodes, pin-connected at both ends, which in TrussLab\'s model carries axial force only.', meaning: S + 'Members are numbered (member M3) so that results can be read for each one.', example: S + 'Each bar drawn between two nodes on the canvas.', related: [], prerequisites: [] },
    ],
    symbols: [
      { id: 'N.axial', text: 'N', style: 'italic', meaning: 'axial force', term: 'axial-force' },
      { id: 'M.member', text: 'M', style: 'upright', meaning: 'member label, as in member M3', term: 'member' },
      { id: 'R.reaction', text: 'R', style: 'italic', meaning: 'support reaction', term: 'reaction' },
      { id: 'r.restraints', text: 'r', style: 'italic', meaning: 'number of restraints', term: 'restraint' },
    ],
    units: [
      { id: 'S1', domain: 'S', order: 1, title: 'What structures do', tier: 'MVP', archetype: 'T1', status: 'planned', requires: ['F7'], recommends: [], teaches: [] },
      { id: 'S2', domain: 'S', order: 2, title: 'Loads and load paths', tier: 'MVP', archetype: 'T1', status: 'planned', requires: ['S1', 'F6'], recommends: [], teaches: [] },
      { id: 'S3', domain: 'S', order: 3, title: 'Supports and connections: reality and idealisation', tier: 'MVP', archetype: 'T1', status: 'planned', requires: ['S2', 'F8', 'M1'], recommends: ['M9'], teaches: [] },
      { id: 'S4', domain: 'S', order: 4, title: 'Axial force: tension and compression', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['F8', 'M6'], recommends: [], teaches: [] },
      { id: 'S5', domain: 'S', order: 5, title: 'Structural forms: cable, arch, beam, column, frame, truss', tier: 'Core', archetype: 'T1', status: 'planned', requires: ['S4', 'M9'], recommends: [], teaches: [] },
      { id: 'S6', domain: 'S', order: 6, title: 'Triangulation and geometric stability', tier: 'MVP', archetype: 'T5', status: 'planned', requires: ['S4'], recommends: [], teaches: [] },
      { id: 'S7', domain: 'S', order: 7, title: 'The ideal truss model and its assumptions', tier: 'MVP', archetype: 'T1', status: 'planned', requires: ['S3', 'S4', 'S6'], recommends: [], teaches: [] },
      { id: 'S8', domain: 'S', order: 8, title: 'Truss types and why they are shaped as they are', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['S7', 'A4'], recommends: ['B9'], teaches: [] },
      { id: 'S9', domain: 'S', order: 9, title: 'Structures in practice: case studies', tier: 'Enr', archetype: 'T1', status: 'planned', requires: ['S8'], recommends: [], teaches: [] },
    ],
  };
});
