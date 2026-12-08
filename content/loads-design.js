/*!
 * content/loads-design.js - curriculum content of domain D, Loads, safety and design (Phase 2 milestone 2.1). DOM-free data.
 *
 * One domain content pack (docs/education/educational-architecture.md §2.2, §4.2), registered with
 * TrussCurriculum. In milestone 2.1 it holds only the unit outlines D1–D14: ids, titles, tiers, archetypes and
 * prerequisites, transcribed from educational-blueprint.md §4 and §5.3 (test/curriculum.test.js compares them with
 * the blueprint). Every outline has status 'planned', so learners never see it (SP8). Their taught concepts are
 * left empty until the content batch that writes each unit defines and reviews them (see the 2.1 report). Full
 * content replaces an outline unit by unit, keeping its id. Milestone 2.2 added seed glossary terms and notation records.
 */
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/loads-design.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const S = 'Seed placeholder: '; // marks seed glossary prose that the unit's content batch replaces
  return {
    domain: { id: 'D', order: 8, title: 'Loads, safety and design', purpose: 'Load cases, self-weight, λ, γ, factors of safety, combinations, serviceability, sizing, trade-offs and a capstone.', file: 'content/loads-design.js' },
    concepts: [], misconceptions: [], experiments: [], items: [], equations: [],
    // Seed glossary entries and notation records (milestone 2.2, architecture §6.5): the symbols with more than one
    // meaning, each with its own notation id, and the terms they name. Their prose is a placeholder, written in the
    // content batch of the introducing unit; that unit is planned, so learners never see these entries.
    terms: [
      { id: 'load-multiplier', term: 'Load multiplier', introducedIn: 'D5', units: { kind: 'dimensionless' }, symbol: { text: 'λ', style: 'italic', notationId: 'λ.load-multiplier' }, plain: S + 'A single dial in TrussLab that scales everything acting on the structure in the state being analysed, loads and settlements alike.', formal: S + 'The scalar λ multiplying every action of the analysed load case or combination, λ·Σγᵢ·Fᵢ (and λ·Σγᵢ·u_s,ᵢ). Because the model is linear, every response scales by λ.', meaning: S + 'It explores how the response grows; it is not a safety factor or a code load factor.', example: S + 'The λ control in the context bar.', related: [{ id: 'combination-factor', relation: 'contrasts-with' }], prerequisites: [] },
      { id: 'combination-factor', term: 'Combination factor', introducedIn: 'D6', units: { kind: 'dimensionless' }, symbol: { text: 'γ', style: 'italic', notationId: 'γ.combination-factor' }, plain: S + 'The number a load case is multiplied by when it is combined with others.', formal: S + 'The coefficient γᵢ in F = Σγᵢ·Fᵢ. In code-based design these are partial factors for actions, set per action type and combination; in TrussLab the user enters them.', meaning: S + 'Different actions get different factors because they are uncertain in different ways.', example: S + 'A combination of 1.35 times the permanent case and 1.5 times the imposed case.', related: [], prerequisites: [] },
      { id: 'chord-deflection', term: 'Chord deflection', introducedIn: 'D9', units: { kind: 'disp' }, symbol: { text: 'δ', style: 'italic', notationId: 'δ.chord-deflection' }, plain: S + 'How far a point moves across the line between two chosen reference nodes, relative to that line\'s own movement.', formal: S + 'δ = |(u_P − u_ref)·n|: the displacement of point P relative to the reference chord, measured along the chord\'s normal n.', meaning: S + 'It measures deformation, not movement of the whole truss, so a settlement that only tilts the truss gives zero.', example: S + 'The deflection check of the Design workspace.', related: [], prerequisites: [] },
    ],
    symbols: [
      { id: 'λ.load-multiplier', text: 'λ', style: 'italic', meaning: 'load multiplier', term: 'load-multiplier' },
      { id: 'γ.combination-factor', text: 'γ', style: 'italic', meaning: 'combination factor', term: 'combination-factor' },
      { id: 'δ.chord-deflection', text: 'δ', style: 'italic', meaning: 'chord deflection', term: 'chord-deflection' },
    ],
    units: [
      { id: 'D1', domain: 'D', order: 1, title: 'The engineering design process', tier: 'Core', archetype: 'T7', status: 'planned', requires: ['S1', 'B10'], recommends: [], teaches: [] },
      { id: 'D2', domain: 'D', order: 2, title: 'Demand, capacity and the factor of safety', tier: 'MVP', tierNote: 'MVP (basic), Core (full)', archetype: 'T3', status: 'planned', requires: ['B10'], recommends: [], teaches: [] },
      { id: 'D3', domain: 'D', order: 3, title: 'Load cases', tier: 'Core', archetype: 'T1', status: 'planned', requires: ['S2', 'A4'], recommends: [], teaches: [] },
      { id: 'D4', domain: 'D', order: 4, title: 'Self-weight', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['F6', 'M10', 'D3'], recommends: [], teaches: [] },
      { id: 'D5', domain: 'D', order: 5, title: 'Load multipliers and linearity: λ', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['D3', 'B10'], recommends: [], teaches: [] },
      { id: 'D6', domain: 'D', order: 6, title: 'Load combinations and combination factors γ', tier: 'Core', archetype: 'T4', status: 'planned', requires: ['D3', 'D5', 'D2'], recommends: [], teaches: [] },
      { id: 'D7', domain: 'D', order: 7, title: 'Four different numbers: λ, γ, code load factors and the factor of safety', tier: 'Core', archetype: 'T8', status: 'planned', requires: ['D5', 'D6', 'D2'], recommends: [], teaches: [] },
      { id: 'D8', domain: 'D', order: 8, title: 'Settlements in design', tier: 'Adv', archetype: 'T7', status: 'planned', requires: ['K10', 'D6'], recommends: [], teaches: [] },
      { id: 'D9', domain: 'D', order: 9, title: 'Serviceability and deflection limits', tier: 'Core', archetype: 'T5', status: 'planned', requires: ['B6', 'D2'], recommends: [], teaches: [] },
      { id: 'D10', domain: 'D', order: 10, title: 'Sizing a member', tier: 'MVP', tierNote: 'MVP (single member), Core (catalogues)', archetype: 'T4', status: 'planned', requires: ['B10', 'D2'], recommends: ['B8'], teaches: [] },
      { id: 'D11', domain: 'D', order: 11, title: 'Fully stressed design and iteration', tier: 'Adv', archetype: 'T7', status: 'planned', requires: ['D10', 'K1', 'D4'], recommends: [], teaches: [] },
      { id: 'D12', domain: 'D', order: 12, title: 'Efficiency and trade-offs', tier: 'Adv', archetype: 'T7', status: 'planned', requires: ['D11', 'S8', 'B11'], recommends: [], teaches: [] },
      { id: 'D13', domain: 'D', order: 13, title: 'Optimisation concepts', tier: 'Enr', archetype: 'T3', status: 'planned', requires: ['D11'], recommends: [], teaches: [] },
      { id: 'D14', domain: 'D', order: 14, title: 'Capstone: design a truss', tier: 'Adv', archetype: 'T7', status: 'planned', requires: ['D7', 'D9', 'D10'], recommends: ['D11'], teaches: [] },
    ],
  };
});
