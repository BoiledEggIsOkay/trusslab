# TrussLab Educational Architecture

*Phase 0 technical specification. Written 2026-11-30 against `main` at `3791c09` (Rev 10), with the uncommitted Claude Code workflow files present in the working tree. It is a plan: it changes no code and authorises no implementation. Each milestone in `education-roadmap.md` still needs its own plan and approval under `trusslab-milestone-workflow`.*

*Revision 3 (final Phase 0 review, 2026-12-02, against `main` at `802901b`, Rev 11). The application code is unchanged since `3791c09`, so the line references below still hold. Changes made:*

- *`staticDeterminacy` corrected to what r and the degree can actually decide (§2.6);*
- *an unambiguous sandbox lifecycle, with three new invariants and their tests (§8.3–§8.5, §12.1);*
- *evidence sources and what each may establish (§9.4), and the legacy rules (§9.7, §10.4);*
- *phone routes for the MVP units, and SP11 (§11.6);*
- *the vertical-slice integration checks (§12.4);*
- *`draft` units hidden from learners (SP8 as revised).*

*Revision 4 (Phase 0 completion, 2026-12-02, against `main` at `802901b`; application code unchanged). Changes made:*

- *Decisions renamed `DEC-01` … `DEC-15`. Unit IDs D1–D14 and all software identifiers are unchanged.*
- *SP1–SP11 recorded as approved.*
- *Every record schema now gives the type, requirement and validation of each field (§4.2, §6, §9, §10.2). New schemas were added for content packs, worked examples, split-tier extensions, assessment sittings and evidence attribution (§4.2, §9.4–§9.6).*
- *The authoring rules of §5 moved to `content-authoring-standard.md`.*
- *The physics notation was corrected: F_g = m·g for weight, and static friction |F_s| ≤ μ_s·F_N (§6.5, §7.3).*
- *Illustrative code was made valid JavaScript (§2.2).*

*Revision 5 (milestones 2.1 and 2.2, 2026-12-07; maintainer decisions recorded). Changes made:*

- *Concept ids are created incrementally (E4): a concept's record is added by the content batch that first teaches it; unit outlines start with `teaches: []` (§4.2).*
- *Archetype rule: one primary `archetype` per unit, optional `secondaryArchetypes`; the archetype guides, it is not a template (§4.2).*
- *The registry API as implemented, with its additions (§2.1), and the division of glossary work between the registry and `TrussGlossary` (§2.3).*

*Revision 6 (milestone 2.3, 2026-12-07). `TrussPhysics` as implemented (§7.3): primitives and result-contract functions, `units.areaScale` and the `{ value, from, to }` form of `units.convert` for F-X8, the scene builders, the physics resolution at seal and the DEC-01 lint.*

*Revision 7 (milestone 2.4, 2026-12-07). `TrussAssessment` as implemented (§2.5, §9): `check` takes the content `ctx` as an optional fifth argument; sitting slots also keep the first submission's `hints`, `signature` and `misconception`, which the dependent evidence of §9.4.3 needs when the sitting closes; the helpers `config`, `requiredLevel`, `optionOrder`, `prompt`, `sittingView` and `lintItems` (the 50-seed item lint); the signed numeric rule inside the zero band, and unit slips judged by the relative tolerance only (§9.2); presentation seeds and stored run counters as decided by the maintainer after the milestone's review (§9.4.2, §9.5).*

## 0. Status, authority and how to read this document

Four documents describe the education programme. They must not contradict one another:

| Document | Authority over |
|---|---|
| `educational-blueprint.md` | **What** is taught and why: philosophy, curriculum, unit IDs, prerequisites, experiments, assessment and mastery principles, scope, and the decision register (§14) |
| `educational-architecture.md` (this file) | **How** the curriculum is represented and run in software: modules, schemas, assessment, persistence, sandboxes, interface, validation |
| `education-roadmap.md` | **In what order**, and with which tests, reviews and acceptance criteria, the software and content are built |
| `content-authoring-standard.md` | **How content is written**, calculated, assessed, sourced, reviewed and approved |

If this document and the blueprint disagree on curriculum content, the blueprint wins. If they disagree on software structure or a schema, this document wins, and the blueprint must be corrected. The authoring standard applies these schemas to writing. Where it quotes a field, this document defines it.

**Decision status labels** (the full register is blueprint §14):

- **Adopted**: the maintainer approved it.
- **Provisional**: the maintainer approved it, to be revisited with pilot evidence.
- **Outstanding**: it needs a maintainer decision. Nothing that depends on it may be implemented, unless the roadmap defines a fallback (gate 1).
- **Approved (SPn)**: a Phase 0 proposal, approved by the maintainer in its recommended form (revision 4). It is implemented when its milestone is approved.

**Identifier conventions** (blueprint §14.1):

- maintainer decisions are `DEC-01` … `DEC-15`;
- curriculum units keep their stable IDs, so `D1` … `D14` are always the units of the loads, safety and design domain;
- Phase 0 proposals are `SP1` … `SP11`;
- the lesson archetypes are `T1` … `T8`;
- the pedagogical principles in the blueprint are `P1` … `P12`.

The decision IDs exist only in documentation. No software identifier, data record or test uses them.

**Notation in this document.** Code blocks marked `js` are valid JavaScript. Blocks that are not marked are sketches of shape and are not executable. In tables, the allowed values of a field are listed in words ("one of …"), because the pipe character cannot appear inside a table cell.

**Evidence base.** Statements about current code were checked against the working tree. Line numbers such as `script.js:1956` refer to the code as of `3791c09`/`802901b` and will drift; each implementing milestone re-locates them by the function names given beside them, which are what the invariants mean:

- the coupling of `script.js` §19 was measured with a script outside the repository;
- the `TrussLabTest` adapter (`script.js:3096-3235`) and the storage code (`model.js:990-1124`, `lessons.js:303-352`) were read in full;
- the blueprint's prerequisite graph was checked mechanically for acyclicity and MVP closure (§12.2).

---

## 1. Overall architecture

### 1.1 Principles

1. **Minimal.** Classic scripts, JavaScript data registries and plain functions only. There is no framework, plugin system, content-management layer, backend, build step or runtime fetch.
2. **Layered, DOM-free logic.** Curriculum data, glossary logic, physics, assessment, mastery and persistence are DOM-free and headlessly tested. Only page code touches the DOM.
3. **Authoritative numbers.** Structural numbers come only from `FEA.analyze()`, through `TrussModel.toAnalysisInput()`. Non-structural numbers come only from tested functions in `TrussPhysics` (DEC-02, adopted). Content never contains a typed result that pretends to be computed.
4. **Content as data, behaviour as code.** Units, terms, equations, misconceptions, experiments and items are data records in domain content files (DEC-03, adopted). Small functions are allowed inside those records only where they compute from the solver or physics results: worked examples, item generators and answer functions.
5. **Isolation of the learner's project.** Experiments run in a sandbox context and never write to the project, the session storage or the project's undo history (DEC-05, adopted).
6. **Determinism.** No `Math.random` and no `Date.now` inside DOM-free logic. Seeds and times are explicit parameters.
7. **The engine is unchanged.** Nothing here requires a change to `fea-core.js`.

### 1.2 Responsibilities

| Responsibility | Owner | DOM |
|---|---|---|
| Curriculum structure: domains, units, concepts, prerequisites, archetypes, levels, misconceptions, experiment and item records | `curriculum.js` (`TrussCurriculum`, registry and validation) + `content/*.js` (data) | no |
| Unit content (text, worked-example functions, sections) | `content/*.js` (one file per domain) | no |
| Glossary, equation cards, notation, term linking, search | Data in `content/*.js`; logic in `glossary.js` (`TrussGlossary`) | no |
| Physics simulation (non-structural) | `physics.js` (`TrussPhysics`): calculations and scene descriptions | no |
| Structural educational activities | `education.js` (`TrussEducation`), existing and extended | no |
| Assessment: item checking, generation, attribution | `assessment.js` (`TrussAssessment`) | no |
| Mastery and review scheduling (pure rules) | `assessment.js` (`TrussAssessment`) | no |
| Progress persistence (v1 read, v2 read and write, migration) | `lessons.js` (`TrussLessons`), extended | no (storage injected) |
| Learning experiments: sandbox contexts | Page code: `script.js` §4 (context manager); experiment definitions are data in `content/*.js` | page part yes |
| User interface | `script.js` §19, plus possibly `learn-ui.js` (DEC-04, **outstanding**) | yes |

### 1.3 Dependency diagram

Arrows point from consumer to dependency. Solid arrows are load-time dependencies; dotted arrows are call-time only, through injected parameters.

```mermaid
graph TD
  FEA[fea-core.js · FEA]
  TM[model.js · TrussModel] --> FEA
  TE[education.js · TrussEducation] --> FEA
  TE --> TM
  TD[design.js · TrussDesign] --> FEA
  TD --> TM
  TP[physics.js · TrussPhysics] --> FEA
  TC[curriculum.js · TrussCurriculum]
  CF[content/*.js · data packs] --> TC
  CF -. worked/build/answer functions receive ctx .-> TE
  CF -. ctx .-> TP
  CF -. ctx .-> TM
  TG[glossary.js · TrussGlossary] --> TC
  TA[assessment.js · TrussAssessment] --> TC
  TL[lessons.js · TrussLessons] --> FEA
  TL --> TM
  TL --> TE
  TL --> TD
  TL -->|registers legacy units at load, if present| TC
  TL -. mastery rules .-> TA
  UI[script.js §19 / learn-ui.js · page code] --> TL
  UI --> TA
  UI --> TG
  UI --> TC
  UI --> TP
  UI --> TE
  UI --> TD
  UI --> TM
```

There are no cycles. `TrussCurriculum` depends on nothing. Content files depend only on `TrussCurriculum` at load time. They reach `TrussEducation`, `TrussPhysics` and `TrussModel` only through the `ctx` argument that their functions receive when called (§3.4), so the load order among them is free.

### 1.4 Main data flows

1. **Opening a unit.** The UI asks `TrussCurriculum.unit('F5')` for the record. It then asks `TrussGlossary.linkText(...)` for linked text tokens and `TrussAssessment.unitStatus(progress, 'F5')` for the state, and renders the sections in archetype order.
2. **Answering an item.** The UI calls `TrussAssessment.generate(item, seed)` and shows the prompt. The learner answers, and `TrussAssessment.check(item, params, answer)` returns a verdict. `TrussAssessment.recordAttempt(progress, attempt, curriculum, config, now)` returns the new progress, and `TrussLessons.saveProgressV2(...)` writes it (verified). A unit check or test-out is wrapped in a sitting: `startSitting` fixes its items and seeds, every answer is recorded with the `sittingId`, and `closeSitting` evaluates the demonstration and dependent evidence once all slots are answered (§9.4).
3. **A physics experiment.** The UI collects inputs and calls `TrussPhysics.<fn>(inputs)` for the numbers, then `TrussPhysics.scenes.<name>(result)` for a scene description. The UI turns the scene into SVG. Nothing is stored.
4. **A structural experiment.** The UI calls `enterSandbox(experimentId)`. The context manager builds the model from the experiment definition and swaps the page's per-context state (§8). The existing canvas, Inspector, tools and `FEA.analyze()` then work on the sandbox. `leaveSandbox()` restores the project.
5. **Transfer to Analyze.** "Open in Analyze" copies the sandbox model, through `serialize` → `readModel`, into the project as one undoable edit, then shows Analyze.

---

## 2. Modules and files

All new DOM-free modules use the wrapper of `fea-core.js` and `model.js`: dependency from `root` or `require`, a clear error when a dependency is missing, the API returned from a factory (frozen where it is a pure API), `module.exports` under Node, and the global under browsers and jsc.

### 2.1 `curriculum.js` — `TrussCurriculum` (new; global covered by DEC-03)

| Aspect | Specification |
|---|---|
| Purpose | The single registry of curriculum data, and its validation |
| Responsibilities | Hold domains, units, concepts, misconceptions, experiments, items, glossary terms, equation cards and symbols registered by content files; validate the records and the graph; answer queries; resolve retired and legacy IDs |
| Public API | Constants: `SCHEMA_VERSION`, `ARCHETYPES` (T1–T8 records), `LEVELS` (1–4), `TIERS` (`MVP`, `Core`, `Adv`, `Enr`), `STATUSES` (`planned`, `draft`, `ready`, `retired`), `QUANTITY_KINDS`. Registration: `register(pack)` (before sealing), `seal()` → report. Queries: `domain(id)`, `domains()`, `unit(id)`, `units(filter)`, `concept(id)`, `conceptsTaughtBy(unitId)`, `misconception(id)`, `experiment(id)`, `item(id)`, `itemsFor({unit, concept})`, `term(id)`, `terms()`, `equation(id)`, `symbols()`, `prerequisites(unitId, { kind, transitive })` (`kind` is one of `'hard'`, `'soft'`, `'all'`), `dependents(unitId)`, `isBefore(a, b)` (a is an ancestor of b, or b itself), `topoOrder()`, `resolve(id)` (alias or retired → current), `recommendNext(isComplete, { statuses })` (pure: the first unit in critical-path order whose status is in `statuses`, default `['ready']`, and whose hard prerequisites satisfy the `isComplete` predicate; the VS1 test passes `['ready', 'draft']`), `units({ learnerVisible: true })` (only `ready` and active legacy units, SP8; the course map uses it, and the 2.1 test checks that it excludes the drafts). Validation: `validate()` → `{ errors, warnings, stats }` (used by `seal()` and the tests) |
| Inputs and outputs | Data packs in; frozen records and plain arrays out |
| Dependencies | None |
| DOM | No |
| Tests | `test/curriculum.test.js`: registration, duplicates, sealing, every query, graph checks (§12.2); runs the full content lint over every content file |

`register()` never throws on content errors. It records them, so one faulty content file cannot stop the page, and `seal()` reports them. It throws only on misuse (registering after sealing).

**As implemented (milestones 2.1–2.2; additions approved by the maintainer, revision 5).** Errors and warnings are `{ code, where, field, id, message }`; `seal()` returns `{ errors, warnings, stats, sealed }`, frozen, and is idempotent. Additions to the API above, all DOM-free and deterministic:

| Function | Behaviour |
|---|---|
| `create()` | A fresh, empty, unsealed registry with the same API (tests and headless lint; the page uses the global one) |
| `validate({ ctx })` | With a `ctx` (§3.4), also runs every worked-example `compute` and structural `build` and checks their results; without one, it checks structure only. `stats.functionsRun` says which |
| `isLearnerVisible(unit)` | The SP8 predicate used by `units({ learnerVisible: true })`: `ready` units and active legacy units. `learnerVisible` is applied after every other filter, so no filter can widen it |
| `resolve(id)` | Returns an **array** of current ids: `[id]` for a registered id, the (recursive) `supersededBy` ids for a retired unit, `[]` for an unknown id |
| `recommendNext` | "Critical-path order" is: MVP units first, then Core, Adv, Enr, each tier in topological order (ties by domain order, then unit order) |
| `parseMarkup(text)`, `termRefs(text)` | The canonical `[[term]]` parser (§6.4), shared by the lint and `TrussGlossary.parse` |
| `checkDimensions(statement, kinds)` | The dimension algebra on an equation statement (§6.2, §12.1) |
| `longNumbers(text)` | Numbers typed with more than three significant figures (content-authoring-standard §F) |
| `QUANTITY_KINDS`, `DOMAIN_IDS`, `DOMAIN_FILES`, `isSealed()`, `report()`, `experiments()` | Constants and small accessors |
| `registerLegacy(pack)` *(milestone 2.6)* | Registers the legacy units L1–L6, their quiz items and the reserved concept ids (§4.2), before sealing; like `register`, it records errors and throws only after sealing |
| `reservedConcepts()`, `reservedConcept(id)` *(milestone 2.6)* | The reserved concept ids, each with `registered`: whether its record exists yet. Seal stats add `legacyUnits`, `reservedConcepts` and `pendingConcepts` |

### 2.2 Domain content files `content/*.js` (new; DEC-03 adopted; location and names approved, SP1)

| File (SP1) | Domain | Units |
|---|---|---|
| `content/orientation.js` | O | O1–O2 |
| `content/physics-foundations.js` | F | F1–F9 |
| `content/mechanics.js` | M | M1–M11 |
| `content/structural-systems.js` | S | S1–S9 |
| `content/hand-analysis.js` | A | A1–A7 |
| `content/materials.js` | B | B1–B12 |
| `content/computational-analysis.js` | K | K1–K12 |
| `content/loads-design.js` | D | D1–D14 |

| Aspect | Specification |
|---|---|
| Purpose | The curriculum content of one domain, as data |
| Responsibilities | Register one domain content pack (schema in §4.2). Unit outlines (all 76, `status: 'planned'`) are registered from Phase 2 onwards; learners never see them (SP8). Full content replaces the outlines unit by unit |
| Public API | None. Each file calls `TrussCurriculum.register(pack)` and, under Node, also sets `module.exports = pack` for tests |
| Wrapper | The classic-script wrapper shown below the table |
| Dependencies | `TrussCurriculum` at load; everything else only through `ctx` at call time |
| DOM | No. Text is plain text with `[[term]]` markup and `X_y` subscripts (§6.4); no HTML |
| Tests | Covered by the content lint in `test/curriculum.test.js`; each worked-example, build and answer function is exercised by the lint on its declared models and seeds |

Wrapper of every content file (valid JavaScript; the pack body is elided to an empty pack here):

```js
(function (root, factory) {
  'use strict';
  const TC = root.TrussCurriculum || (typeof require === 'function' ? require('../curriculum.js') : undefined);
  if (!TC) throw new Error('content/mechanics.js needs curriculum.js: load it first.');
  const pack = factory();
  TC.register(pack);
  if (typeof module === 'object' && module.exports) module.exports = pack;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return { domain: { id: 'M', order: 3, title: 'Mechanics and mathematical tools', purpose: '', file: 'content/mechanics.js' },
           concepts: [], misconceptions: [], units: [], experiments: [], items: [], terms: [], equations: [], symbols: [] };
});
```

A subfolder keeps the root readable: it would otherwise hold 18 `.js` files. `check.sh` already finds `.js` files recursively, and `file://` loads `content/x.js` like any relative path. The folder name and the file names were approved with SP1. The architecture skill is updated in the milestone that creates the files (SP10).

### 2.3 `glossary.js` — `TrussGlossary` (new; SP1, approved)

| Aspect | Specification |
|---|---|
| Purpose | Term and equation logic over the registry |
| Responsibilities | Parse the `[[term]]` and `[[term\|text]]` markup; link the first occurrence per unit; check that terms are prerequisite-aware; search and filter; resolve related terms and equation-card variables; provide the notation table. *As implemented (2.2):* the records and every lint rule live in the registry, which must seal without `glossary.js` and cannot depend on it (load order); `TrussGlossary` reads the registry, uses its parser (`parseMarkup`) and its dimension algebra, and `usageErrors(unitId)` is the registry's seal lint filtered to the unit's term and card usage. Additions: `unitBlocks(unitId)` (the unit's texts in display order, used by `linkUnitText` when no blocks are given), `notationTable()`, `bind(registry)` (a glossary over another registry, for tests), and `search(query, { learnerVisible: true })` (only terms whose introducing unit learners may see, SP8). `[[id]]` without display text shows the term's name with a lower-case first letter, unless the name starts with an abbreviation ("SI unit"); a proper noun ("Young's modulus") is written `[[id|Young's modulus]]` |
| Public API | `parse(text)` → an array of tokens, each either `{ t: 'text', v }` or `{ t: 'term', id, v }`; `linkUnitText(unitId, blocks, {linked: Set})` → tokens with `first: true` on first occurrences; `usageErrors(unitId)` (lint); `term(id)`, `search(query, {domain, metIn: Set, before: unitId})`, `related(id)`, `equationCard(id)` (variables resolved to terms, units and quantity kinds), `symbolMeanings(symbol)`, `describeUnit(kind)` (SI unit and display units) |
| Dependencies | `TrussCurriculum` |
| DOM | No |
| Tests | `test/glossary.test.js`: parsing, first-occurrence linking, prerequisite-aware use, search ranking, equation variables, symbol collisions (§6.5) |

**Why separate from the registry.** Linking and search are text logic with their own failure modes. The registry stays a plain store with validation. SP1 approved the separate file. *(The alternative considered in Phase 0, folding the glossary into `curriculum.js`, was not chosen.)*

### 2.4 `physics.js` — `TrussPhysics` (new; DEC-02 adopted)

Specified in §7.

| Aspect | Specification |
|---|---|
| Purpose | Tested, deterministic, closed-form calculations for non-structural experiments, and their scene descriptions |
| Public API | Namespaces `vec`, `units`, `gravity`, `newton`, `kinematics`, `spring`, `friction`, `moments`, `cg`, `materials`, `buckling`, `funicular`, `scenes` (§7.3) |
| Dependencies | `FEA` (only `FEA.util.cosSinDeg`, so trigonometry is exact at the same special angles as the solver) |
| DOM | No |
| Tests | `test/physics.test.js`: closed forms, invariants, dimension checks, cross-checks against `FEA.analyze` where a structural equivalent exists |

### 2.5 `assessment.js` — `TrussAssessment` (new; SP1, approved)

Specified in §9.

| Aspect | Specification |
|---|---|
| Purpose | Objective checking, deterministic generation, evidence and mastery rules, review scheduling |
| Public API | `rng(seed)`; `generate(item, seed)`; `check(item, params, answer, config, ctx)` → verdict (`ctx`, revision 7: the content ctx of §3.4, at least `{ TP }`; `check` adds `params` and `near`); `DEFAULT_CONFIG`; `recordIntroduced(progress, conceptIds, now)` → new progress; `startSitting(progress, { unit, kind }, curriculum, config, now, seed)` → `{ progress, sittingId }`; `recordAttempt(progress, attempt, curriculum, config, now)` → new progress; `closeSitting(progress, sittingId, curriculum, config, now)` → `{ progress, outcome }`; `abandonSitting(progress, sittingId, now)`; `conceptState(progress, conceptId, config, now)`; `unitStatus(progress, unitId, curriculum, config)`; `dueReviews(progress, now, config)`; `reviewSet(progress, curriculum, now, config, { size, focusUnit })`; `skip(progress, unitId, now)`. A test-out is a sitting of kind `'test-out'` (§9.4.1). *(Revision 4: the sitting functions replace the earlier `testOut(progress, unitId, results, now, config)`.)* Helpers added in revision 7: `config(overrides)` (merges and validates `DEFAULT_CONFIG` overrides), `requiredLevel(unit, conceptId, config, { extension })`, `optionOrder(item, seed)` (options or steps shuffled with the instance seed), `prompt(item, params)`, `sittingView(progress, sittingId)` (what the page may show: results only once a sitting is completed, at once for `legacy-check`) and `lintItems(curriculum, ctx, { seeds })` (the item lint of §9.1 over 50 seeds, run by the tests; the registry cannot run it because it loads before `assessment.js`). Added in milestone 2.5: `deriveRuns(conceptProgress, conceptId, curriculum)` (the run counters of §9.5 for a record without them, derived once from its kept attempts) and `recordV1Fact(progress, { item, concepts }, curriculum, config, now)` (the `v1` records of one merged fact, §10.4, through the same record path as every other source, so `lessons.js` holds no evidence rule). Added in milestone 2.6: `recordLegacyFact(progress, { item, concepts }, curriculum, config, now)` (a v2-era legacy prediction or challenge met for the first time: one `legacy` practice record per tagged concept; quiz answers go through their `legacy-check` sitting instead) |
| Dependencies | `TrussCurriculum` (item and concept metadata; also passed as a parameter for testing) |
| DOM | No. Storage is not touched here |
| Tests | `test/assessment.test.js` |

### 2.6 `education.js` — `TrussEducation` (existing; additive extensions)

The existing API is unchanged and keeps its tests. Additions, each a pure function over `(model, result, …)`:

| Addition | Used by | Milestone |
|---|---|---|
| `staticDeterminacy(result)` → `{ applicable, reactionsFrom, forcesFromStatics, degree, r, reason }`, from the solver's `result.determinacy` and `result.ok` only. The precise statements it rests on are in blueprint §4.12. The cases: <br>• Unstable: `applicable: false`. <br>• Stable with r = 3: `reactionsFrom: 'whole-truss'`; the three equations of the whole truss give the reactions. <br>• Stable with degree 0 and r > 3: `reactionsFrom: 'statics'`; statics gives them, but needs the joint equations as well as the whole-truss equations. The A-frame and cantilever have r = 4 and degree 0. <br>• Stable with degree > 0 and r > 3: `reactionsFrom: 'stiffness'`. The reason must say that the reactions shown were taken from the stiffness solution, and that statics alone determines them only where parts of the truss that can move relative to each other without the supports (internal hinges) supply the extra equations, which TrussLab does not check. This is a conservative classification, not a claim that a hand solution is impossible. *Do not say that statics cannot find them*: a three-hinged truss with an internally redundant half (r = 4, degree 1) is externally determinate. <br>• `forcesFromStatics` is `degree === 0`. With degree > 0, at least one member force is fixed only by compatibility. <br>The settlement example (r = 4, degree 1, internally rigid, so externally indeterminate to degree 1) gives `'stiffness'`. *(History: the first Phase 0 text proposed `externalDeterminacy` with "r = 3 ⇒ statics, r > 3 ⇒ stiffness", which misclassifies determinate trusses with four restraints; it was corrected after the engineering review. Revision 3 replaced the boolean `reactionsFromStatics` with `reactionsFrom`, because the boolean claimed more than r and the degree can decide.)* | Joints text fix (E3), A2, A-X3 | 1.1 |
| `zeroForceReason(model, result, k)` → `{ type, … }`, where `type` is one of `'two-members'`, `'collinear-pair'`, `'load-specific'`, `'symmetric-pair'`, `'none'`; the symmetry type is used only where it can be stated exactly: the truss is stable and statically determinate (degree 0); geometry, sections and loads are mirror-symmetric about a vertical line; the solver's reactions are mirror-symmetric (a pin and a roller qualify when the horizontal reaction is zero, as in the Warren example); the member and its mirror partner meet at an unloaded joint on the axis; and the solver classifies both as zero. Wording approved in the milestone's engineering review | E6, A5, S-X8 | 1.2 |
| `reactionCheck(result, answers)` | A-X3 | 3.6 |
| `sectionCut(model, result, memberIds, momentPoint)` → section FBD and equations | A-X2 | 4.3 |
| `structureScene(model, result, opts)` → scene description (members with role tension/compression/zero, supports, loads, labels) | Side-by-side comparisons (§8.7) | 4.2 |
| `models.*` parametric builders (for example `models.pratt({ panels, span, depth, load })`) returning `TrussModel` models | S-X4, D-X6 | 4.2 |

### 2.7 `lessons.js` — `TrussLessons` (existing; extended; SP2)

| Aspect | Specification |
|---|---|
| Kept unchanged | `LESSONS` (the six lessons), `lesson(id)`, `evaluateChallenge`, `checkAnswer`, `PROGRESS_KEYS`, `emptyProgress`, `normaliseProgress`, `loadProgress`, `saveProgress`: v1 code is kept, so v1 can still be *read* for migration, and so the tests that pin it keep passing |
| Added | `PROGRESS_V2_KEYS` = `{ user: 'trusslab.learn.v2', smoke: 'trusslab.smoke-test.learn.v2', backup: 'trusslab.learn.v2.unreadable' }` (and the smoke backup); `emptyProgressV2()`, `normaliseProgressV2(obj, curriculum)`, `loadProgressV2(storage, keys)`, `saveProgressV2(storage, keys, progress, status)`, `mergeV1(progressV2, progressV1, curriculum, now)` (additive and idempotent, §10.4). *As implemented in milestone 2.5:* `keys` is the v2 key itself (`PROGRESS_V2_KEYS.user` or `.smoke`), from which the backup key follows, as for the v1 functions; any other key throws. `loadProgressV2` takes the curriculum as an optional third argument (with it, records without run counters get them, §9.5). `normaliseProgressV2` returns `{ progress, dropped }`. Also added: `openProgressV2(storage, key, curriculum, now)` (the start-up sequence of §3.2 steps 5.2–5.3: read v2, read v1, merge, write only if something was absorbed), `progressV2BackupKeys(key)` and `PROGRESS_V2_MAX_BYTES`; `registerLegacyUnits(curriculum)` (registers the legacy records L1–L6 of §4.2 in `TrussCurriculum`, SP3; the lesson objects in `LESSONS` are not changed or converted). *As implemented in milestone 2.6:* `registerLegacyUnits` runs at load when the page's registry is open; also `RESERVED_CONCEPTS` (§4.2), `legacyPack()`, `legacyUnitOf(curriculum, lessonId)`, `legacyItemId(lessonId, k)` and `legacyOptionId(j)`, `recordCompletedV1(progress, unitId, curriculum, now)` (Mark as complete: `completed-v1` with the precedence of the v1 merge, the `covers` concepts introduced, nothing else) and `recordLegacyAlias(progress, alias, curriculum, now)` (a prediction or challenge met for the first time: the alias kept, evidence through `TrussAssessment.recordLegacyFact`). The lesson UI writes only v2 from 2.6 on |
| Why here (SP2, approved) | The module already owns progress storage, its safety rules and its failure-simulation tests. Mastery *rules* stay pure in `assessment.js`; *storage* stays here. *(The alternative considered in Phase 0, a new `progress.js` global, was not chosen.)* |
| Dependencies | Existing (FEA, TrussModel, TrussEducation, TrussDesign) plus, at call time, `TrussCurriculum` and `TrussAssessment` passed as parameters (*as implemented in milestone 2.5:* the curriculum is a parameter; `TrussAssessment` is read at call time as the named global, or `require`d under Node, as the classic-script architecture does for every other module); `registerLegacyUnits` runs at load only if `TrussCurriculum` exists |
| DOM | No |
| Tests | `test/lessons.test.js` extended: v2 read and write, numbered backups, read failure, newer version, migration, merge idempotence, rollback scenario, size budget |

### 2.8 Learn UI: `script.js` §19 or `learn-ui.js` (DEC-04, outstanding)

**Measured coupling (2026-11-30).** §19 spans lines 3409–4233 (825 lines).

- **Inbound:** it uses about 50 names defined elsewhere in the IIFE (54 detected, a few of them local-name collisions). These include formatting (`fmt`, `fF`, `fD`, `qShow`, `mathHtml`, `esc`), state and models (`state`, `R`, `loadModel`, `pushUndo`, `undo`, `buildExample`, `serialize`, `emptyModel`), navigation (`setWorkspace`, `selectOnly`, `setTool`), view and rendering (`requestRender`, `renderInspector`, `refreshResults`, `COL`, `canvas`), and guards (`refuseViewOnly`, `openIfGuided`, `toast`, `SMOKE`, `STORE`).
- **Outbound:** 11 names defined in §19 are used elsewhere:
  - `resultsHidden` in `R()`;
  - `refreshLearnLive` in `refreshResults`;
  - `renderLearn` in the workspace switch;
  - `predictKey` in the Design workspace (§20);
  - `drawFbdHighlight` and `drawPredictionMarks` in the canvas renderer;
  - `onSelectionChanged` in selection handlers;
  - `openFbdFor` in the Inspector;
  - `loadLearnProgress` in `init`;
  - `saveLearnProgress` in the test adapter;
  - `EDU`.
- **State fields used in §19:** `learn`, `learnProgress`, `model`, `res`, `s`, `sel`, `view`.

**Options.**

| Option | What it means | Benefit | Cost and risk |
|---|---|---|---|
| A. Keep all Learn UI in `script.js` §19 | New views are added to §19 | No new interface; no refactor risk | `script.js` grows from 4,454 lines to an estimated 7,000+ by the end of Phase 3. Learn and app code are reviewed together, and their mixing makes regressions harder to see |
| B. Extract all of §19 into `learn-ui.js` | Move existing code; `script.js` passes a page interface | One place for Learn UI | A two-way interface of about 60 functions, including renderer hooks for canvas overlays. A behaviour-neutral refactor across the canvas, Inspector, Design and the adapter. High regression risk with no learner-visible gain. Contradicts the architecture skill's advice to move code only along real boundaries |
| C. **New curriculum shell in `learn-ui.js`; existing activity views stay in §19** | `learn-ui.js` (loaded before `script.js`) defines `TrussLearnUI.create(page)`. `script.js` calls it at start-up with a frozen *page interface*, and registers the returned views in `LEARN_VIEWS` | New, large code (course map, unit pages, item renderers, glossary popovers, physics experiment views) lives in its own file behind a narrow, documented interface. Existing code is not moved | A second Learn file. The page interface (about 20 functions) must be kept stable. One new global (`TrussLearnUI`) |

**Recommendation: C. Status: DEC-04 is outstanding.** `learn-ui.js` is not created, and no milestone may require it, without the maintainer's explicit approval of option C. Option A is the existing architecture, needs no decision, and is the approved fallback that lets 2.8 proceed (roadmap gate 1). The curriculum shell needs only a narrow interface: formatting, guards, navigation, sandbox enter and leave, progress access and toast. It does not need the canvas internals, which is why this is a real boundary rather than a split by file size. The existing activities (guided build, prediction, free-body diagram, joints, Explorer) stay in §19, because they are tied to the canvas, the Inspector and result hiding. Until option C is approved, milestone 2.8 plans for option A, and nothing in Phases 1–2.7 depends on the choice.

Page interface for option C (a sketch, not executable; it would be fixed in the milestone 2.8 plan only if DEC-04 approves option C):

```
page = Object.freeze({
  fmt, qShow, esc, mathHtml, toast, isViewOnly, refuseViewOnly, openIfGuided, isTechnical,
  progress: { get(), save(next) },          // v2 progress, saved through TrussLessons
  sandbox: { enter(expId, params), leave(), reset(), transferToAnalyze(), current() },
  navigate: { learnView(name, args), workspace(ws) },
  requestRender, now: () => Date.now(),     // the only clock; DOM-free code receives it as a parameter
})
```

### 2.9 Unchanged modules

`fea-core.js` (`FEA`), `model.js` (`TrussModel`) and `design.js` (`TrussDesign`) stay unchanged. The education programme only *calls* them. Experiment models are built with `TrussModel` constructors and kept in their own registry, never added to `TrussModel.EXAMPLES` (blueprint C11), so the File menu and `test/fixtures/examples-baseline.js` are unaffected.

---

## 3. Script loading and initialisation

### 3.1 Order

```
index.html
  fea-core.js            FEA
  model.js               TrussModel
  education.js           TrussEducation
  design.js              TrussDesign
  physics.js             TrussPhysics          (new)
  curriculum.js          TrussCurriculum       (new, empty registry)
  content/orientation.js … content/loads-design.js   (new, 8 files, any order among themselves; each registers)
  glossary.js            TrussGlossary         (new)
  assessment.js          TrussAssessment       (new)
  lessons.js             TrussLessons          (extended; registers legacy units L1–L6 if TrussCurriculum exists)
  learn-ui.js            TrussLearnUI          (only if DEC-04 option C is approved)
  script.js              page; init() seals the registry
```

Every module loads after its load-time dependencies (§1.3). Smoke mode additionally injects `test/browser-smoke.js`, unchanged.

### 3.2 Initialisation sequence

1. Each DOM-free module defines its global when its script runs.
2. `curriculum.js` creates an empty, unsealed registry.
3. Each content file calls `TrussCurriculum.register(pack)`. Errors are recorded, not thrown (§2.1).
4. `lessons.js` registers the legacy units L1–L6 (SP3).
5. `script.js` `init()`, before rendering Learn:
   1. call `TrussCurriculum.seal()`; keep the report in `state.curriculumReport`;
   2. load v1 and v2 progress (§10);
   3. merge v1 additively;
   4. create the Learn shell (option C) or bind the §19 views (option A).
6. In smoke mode, the adapter exposes the seal report, and the smoke test asserts that it has no errors.

Headless tests replicate steps 1–5.1 with `require`/`load` in the same order, then call `seal()`.

### 3.3 Missing-module behaviour

| Missing or failed | Behaviour |
|---|---|
| `fea-core.js`, `model.js` | Existing full-page message (`script.js:11-15`) |
| `education.js`, `design.js` | Existing panel messages ("education.js did not load", "design.js did not load") |
| `physics.js` | Units still render. Experiments with basis N-sim show "This experiment needs physics.js, which did not load", and their items are skipped |
| `curriculum.js` | Content files throw at load (their wrapper message appears in the console). Learn shows the existing activities and legacy lessons (through `TrussLessons.LESSONS`) plus "The curriculum did not load" |
| One content file | `seal()` reports the domain missing and unresolved prerequisites. Units that depend on it are shown as "unavailable: content not loaded" (never as complete) |
| `glossary.js` | Text renders without links. Lint fails in tests |
| `assessment.js` | Units render read-only. Items, mastery and progress writes are disabled with a note. Nothing is written, so no partial evidence can be stored |
| `lessons.js` | No progress is read or written. Legacy lessons are unavailable |
| `learn-ui.js` (option C) | Learn falls back to the existing §19 home and activities, with a note |

### 3.4 Avoiding circular dependencies

- Load-time dependencies only point "up" the order in §3.1.
- Content functions never reference globals. They receive `ctx = { FEA, TM: TrussModel, TE: TrussEducation, TD: TrussDesign, TP: TrussPhysics, model, result, params, near }`, where `near(a, b)` applies the item's tolerance rule of §9.2, so content files depend only on the registry.
- `TrussAssessment` and `TrussLessons` receive the curriculum as a parameter in every function that needs it.
- The lint checks that no content file contains the identifiers `TrussEducation`, `TrussPhysics`, `TrussModel`, `FEA`, `document` or `window` outside comments.

---

## 4. Curriculum data schema

### 4.1 Identifier rules

| Entity | ID format | Example | Rule |
|---|---|---|---|
| Domain | One capital letter | `F` | Fixed set: O F M S A B K D |
| Unit | Domain letter + number | `F5` | Stable forever. Never reused. Retired IDs stay in the registry with `status: 'retired'` and `supersededBy` |
| Legacy unit | `L` + number | `L4` | The six existing lessons (SP3); `legacy.lessonId` names the lesson id (`stress`) |
| Concept | kebab-case | `force-components` | Stable; renamed only with an alias |
| Misconception | `mis.` + kebab-case | `mis.weight-normal-pair` | Stable |
| Experiment | Domain letter + `-X` + number | `M-X2` | As in the blueprint catalogue; stable |
| Item | Unit ID + `.q` + number | `M4.q3` | Stable; a retired item keeps its ID so old evidence resolves |
| Term | kebab-case | `axial-force` | Stable |
| Equation card | `eq.` + kebab-case | `eq.euler-buckling` | Stable |
| Objective | Unit ID + `.o` + number | `F5.o1` | Stable |
| Sitting | Unit ID + `:` + kind + `:` + counter | `F1:check:2` | Generated in progress (§9.4); unique within one progress record; never reused |

### 4.2 Records

**Conventions.**

- **Req:** R (required), O (optional), or a condition ("R if ready").
- **Types:**
  - `Text` is a string with the markup of §6.4; `Text[]` is an array of such strings;
  - `id` is a string of the format in §4.1, and `id[]` is an array of them;
  - `fn` is a JavaScript function, run only with the `ctx` argument (§3.4);
  - `Quantity` is `{ sym: string, name: string, value: number, kind: string }`, with `value` in SI base units and `kind` a `QUANTITY_KINDS` key (§6.6);
  - `Date` is a `'YYYY-MM-DD'` string.
- **Validation** is done by `TrussCurriculum.validate()` at `seal()`, unless the table says a reviewer checks it. An unknown field name in a record is a seal *warning* (a typo guard), not an error, so that a newer content file still loads.

**Domain content pack.** This is what one `content/*.js` file passes to `register(pack)`.

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `domain` | R | Domain record | The domain this file holds; exactly one pack per domain id |
| `concepts` | R | Concept[] | May be empty. Every concept's `introducedIn` is a unit of this pack |
| `misconceptions` | R | Misconception[] | May be empty |
| `units` | R | Unit[] | Every unit's `domain` equals `domain.id` |
| `experiments` | R | Experiment[] | Every experiment ID starts with `domain.id` |
| `items` | R | Item[] (§9.1) | Every item ID starts with a unit ID of this pack |
| `terms` | R | Term[] (§6.1) | Every term's `introducedIn` is a unit of this pack |
| `equations` | R | EquationCard[] (§6.2) | As for terms |
| `symbols` | R | Symbol[] (§6.5) | Notation entries introduced in this domain |

IDs are unique across all packs: a duplicate is a seal error, and the first registration wins.

**Domain.**

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | one of `'O'`, `'F'`, `'M'`, `'S'`, `'A'`, `'B'`, `'K'`, `'D'` | Domain identity |
| `order` | R | integer 1–8 | Teaching order: O 1, F 2, M 3, S 4, A 5, B 6, K 7, D 8 (blueprint §4.1) |
| `title` | R | string | Display name |
| `purpose` | R | Text | One sentence for the course map |
| `file` | R | string | The content file path, for missing-file reports (§3.3) |

**Archetype** (built into `TrussCurriculum.ARCHETYPES`; not authored in content):

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | one of `'T1'` … `'T8'` | Blueprint §6.3 |
| `name` | R | string | Display name |
| `sections` | R | section kind[] | The default order of section kinds |
| `requiredSections` | R | section kind[] | Kinds that a `draft` or `ready` unit of this archetype must contain, in any order. *As implemented (2.1):* derived from content-authoring-standard §B: a stage is required as a kind only where that kind is the stage's one representation; `connect` is always required; `formalise` and `apply` never are, but T2–T6 (whose order includes stage 5) need a `formalise` or an `explain` section. T1: situation, predict, explore, explain, name, connect, check. T2: situation, predict, name, explain, worked, practice, connect, check. T3: situation, name, worked, practice, connect, check. T4: situation, explain, name, worked, practice, connect, check. T5: situation, predict, explore, explain, name, worked, practice, connect, check. T6: situation, worked, explore, explain, connect, check. T7: situation, name, explore, explain, connect, check. T8: situation, practice, explain, connect, check |

**Level** (built in): 1 recognition, 2 single-step, 3 multi-step, 4 transfer (blueprint §9.3).

**Concept.**

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | Stable kebab-case identity |
| `title` | R | string | Short name shown in progress views |
| `introducedIn` | R | unit id | The unit that teaches it. Exactly one non-legacy unit lists the concept in `teaches` or `extension.teaches`, and that unit is `introducedIn` |
| `terms` | R | id[] (at least 1) | Glossary terms that name it; each resolves |
| `essential` | O | boolean, default `false` | True for the concepts in blueprint §5.5 |
| `misconceptions` | O | id[] | Each resolves |
| `deepenedIn` | O | unit id[] | Units that revisit it (blueprint §5.4); each resolves |

**Misconception.**

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | Stable identity |
| `statement` | R | Text | The misconception as a learner might state it |
| `correction` | R | Text | The refutation, with the reason. It is never shown without the statement, and the statement is never shown without it |
| `concepts` | R | id[] (at least 1) | The concepts it concerns |
| `refutedIn` | R | unit id | The unit whose `misconception` section refutes it |
| `diagnosticItems` | R if the unit is `ready` | item id[] | Items with an option or signature tagged with it. For a `ready` unit, at least one (lint) |
| `sources` | O | Source[] | Research or reference, where used |

**Unit.** A curriculum unit is registered by its domain's content file. A legacy unit (L1–L6) is registered by `lessons.js` and is marked by `legacy`.

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | Stable identity |
| `domain` | R, except legacy | domain id | Equals the first letter of `id`. Legacy units have no `domain` |
| `order` | R | integer | Position within the domain. For legacy units, the lesson number |
| `title` | R | string | Display title |
| `tier` | R | one of `'MVP'`, `'Core'`, `'Adv'`, `'Enr'` | The *earliest* tier at which the unit appears. A split-tier unit carries its later material in `extension` (blueprint §4.10b; roadmap §11.4) |
| `tierNote` | R if `extension` is present | string | For example "MVP (count), Core (nuance)", as in the blueprint |
| `extension` | O | `{ tier, teaches, status, check }` | The later-tier part of a split-tier unit. `tier` is later than the unit's `tier`. `teaches` lists the concepts the part adds. `status` is a content status (below), independent of the unit's own status. `check` (R when `status` is `'ready'`) is `{ items: id[] }`, the extension's own check: 2–6 items, covering every concept in `extension.teaches` at its required level, all with `part: 'extension'`. Extension items never appear in the unit's `check` or `testOut` (lint), so the base check is unchanged when the extension is added. Extension concepts are demonstrated only by an `extension-check` sitting (§9.4.1). Sections, objectives and items of the part carry `part: 'extension'`, and learners see them only when `extension.status` is `'ready'`. A `uses` entry anywhere that names an extension concept requires that extension to be `ready` (lint). Unit completion never depends on the extension (§9.7) |
| `archetype` | R | one of `'T1'` … `'T8'` | Blueprint §6.3. Exactly one **primary** archetype (maintainer decision, revision 5). It guides the teaching approach and is not a template: the lint requires only its `requiredSections`, in any order, and never restricts further sections, experiments or item types |
| `secondaryArchetypes` | O | archetype id[] | Other approaches the unit also uses, when genuinely useful. Distinct from the primary and from each other |
| `status` | R | one of `'planned'`, `'draft'`, `'ready'`, `'retired'` | Content status (meaning in `content-authoring-standard.md` §K). Learners see only `ready` units and active (not retired) legacy units (SP8). Smoke mode may open `draft` units through the adapter (§12.4) |
| `supersededBy` | R if `retired` | unit id[] | The units that replace it |
| `requires` | R | unit id[] | Hard prerequisites. They equal blueprint §5.3, checked against a test fixture. The graph over `requires` and `recommends` is acyclic. A `ready` unit's hard prerequisites are `ready`, or covered by an active legacy unit (roadmap gate 4) |
| `recommends` | R | unit id[] (may be empty) | Soft prerequisites (blueprint §5.3) |
| `teaches` | R | id[] | Concepts introduced in the unit's base part. At least one for a `ready` curriculum unit. Always empty for a legacy unit. **Concept ids are created incrementally (maintainer decision E4, revision 5):** a concept gets its stable, globally unique id when it is first taught; the content batch that first teaches it adds the concept record, and later units reference it in `uses`. Unit outlines (`planned`) start with `teaches: []` |
| `uses` | R | id[] | Concepts from earlier units that the unit relies on. Each is taught by an ancestor of the unit in the combined hard and soft graph (`isBefore`) |
| `objectives` | R | Objective[] | At least one. Every taught concept appears in at least one objective |
| `misconceptions` | R | id[] (may be empty) | Each resolves, and has the unit as `refutedIn` |
| `experiments` | O | id[] | Each resolves and lists the unit in its `units` |
| `sections` | R if `draft` or `ready` | Section[] | Ordered. They contain the archetype's `requiredSections` |
| `check` | R if `ready` | `{ items: id[] }` | The unit check (§9.4). A sitting presents every listed item. 4–6 entries (blueprint §9.4). For every concept in `teaches`, at least one item at the required level (§9.5). Every item's primary `concepts` are taught by this unit. A model task needs a `phoneAlternative` (SP7) |
| `testOut` | O | `{ items: id[] }` | A separate test-out set, for example O2's placement check. Without it, a test-out sitting uses `check.items`. Same validation as `check` |
| `revisitedIn` | O | unit id[] | Spiral revisits (blueprint §5.4) |
| `sources` | R if the unit states a factual claim or empirical value | Source[] | `content-authoring-standard.md` §J |
| `phone` | O | one of `'full'` (default), `'partial'` | `'partial'` when a step needs a structural edit. The check still has a phone route (SP7) |
| `phoneNote` | R if `phone` is `'partial'` | string | Which step, and its phone route |
| `review` | R if `ready` | `{ engineering: Date, maintainer: Date, novice?: Date }` | Provenance of the approvals in `content-authoring-standard.md` §K |
| `legacy` | R for L1–L6 only | Legacy record (below) | Marks a legacy unit |

**Objective:** `{ id, text, concepts, level, part? }`. `id` follows §4.1. `text` is Text and starts with an observable verb. `concepts` is a non-empty id[], with each concept in `teaches`, `extension.teaches` or `uses`. `level` is 1–4, the level at which the objective is assessed. `part` is `'extension'` for the later-tier part.

**Legacy record** (SP3; blueprint §11.7). The lesson objects in `TrussLessons.LESSONS` are not converted into this schema. They stay as they are, and this record points at them.

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `lessonId` | R | string | The existing lesson's id in `TrussLessons.LESSONS` (`trusses`, `axial`, …); resolves |
| `covers` | R | id[] | Concepts addressed by the lesson's content. Each resolves to a concept taught by a curriculum unit. **Used only to mark those concepts *introduced*** when the legacy unit is `complete` or `completed-v1`. Never used to attribute evidence (§9.4.4) |
| `coversWith` | R | unit id[] | The curriculum units that replace the lesson. When all of them are `ready`, the lesson may be retired (roadmap §11.3) |
| `aliases` | R | string[] | The v1 exercise and challenge ids the lesson owns (`predict:pratt`, `challenge:stress-limit`, `quiz:axial:0`, …). They keep resolving after retirement |
| `itemTags` | R | `{ [exerciseOrChallengeId]: id[] }` | The concepts that each quiz item and challenge actually tests. Assigned in milestone 2.6, and checked in its engineering review. A legacy attempt is recorded only on these concepts |

*As implemented in milestone 2.6.* `lessons.js` registers L1–L6 with `TrussCurriculum.registerLegacy({ file, units, items, reservedConcepts })` (a legacy unit has no domain, so it is not a content pack). A legacy unit is `ready` (active) or `retired`, teaches nothing, and has `check.items`: its quiz questions, registered as `choice` items `L<n>.q<k+1>`, each the v1 exercise `quiz:<lessonId>:<k>` and built from the lesson itself (the text stays in `TrussLessons.LESSONS`). An item's `concepts` must equal the tags of its alias. Every alias must be tagged; an alias belongs to one legacy unit. The curriculum-unit rules (sections, objectives, review dates, the 4–6 check size, taught concepts) do not apply to legacy units. `coversWith` is the "retired when" column of blueprint §11.7 (L5: S6, B9; K8 deepens it later and is not a retirement condition).

**Reserved concept ids** (maintainer decision, 2026-12-13; a narrow exception to E4). No structural concept record exists before Phase 3, but the legacy tags of 2.6 must name concepts. So `lessons.js` holds a canonical list, `TrussLessons.RESERVED_CONCEPTS`, of 17 ids, each with the curriculum unit that will first teach it (`firstTaughtIn`) and `status: 'pending'`:

| Id | First taught in | Id | First taught in |
|---|---|---|---|
| `triangulation` | S6 | `support-reaction` | A2 |
| `geometric-stability` | S6 | `static-determinacy` | A3 |
| `ideal-truss-assumptions` | S7 | `zero-force-member` | A5 |
| `axial-force` | S4 | `stress` | B2 |
| `tension` | S4 | `strain` | B3 |
| `compression` | S4 | `hookes-law` | B4 |
| `support-restraint` | S3 | `axial-stiffness` | B5 |
| `buckling` | B9 | `stiffness-assembly` | K5 |
| `boundary-conditions` | K6 | | |

- **Ids only.** No concept record, glossary term or text is written before its batch. E4 is otherwise unchanged: every other concept id is created by the content batch that first teaches it.
- **Lint.** An unknown, unreserved concept id is an error everywhere. A reserved id whose record does not exist yet is accepted only in legacy references (`covers`, `itemTags`, legacy items), as the warning `legacy-concept-pending`, while the legacy unit is active. Ordinary content must reference registered concepts as before; a reservation gives it nothing.
- **Resolution.** The batch of `firstTaughtIn` adds the concept record under the same id, introduced in that unit (otherwise the error `reserved-concept-teacher`). The legacy tags and every stored attempt then resolve, with no rename, duplicated evidence or migration: progress keys evidence by concept id, and unknown ids were always kept (§10.3).
- **Retirement gate.** A `retired` legacy unit is an error (`legacy-retire-unresolved`) while any concept it references has no record, or while any `coversWith` unit is not `ready`.
- Tests: `test/curriculum.test.js` (pending, unreserved, ordinary content, resolution, wrong teacher, the gate) and `test/lessons.test.js` (the reviewed tags pinned; evidence that survives the transition from pending to registered).

**Section.** Every section has these common fields:

- `kind` (R): one of `situation`, `predict`, `explore`, `explain`, `name`, `formalise`, `worked`, `practice`, `apply`, `check`, `connect`, `misconception`;
- `part` (O): `'extension'` for the later-tier part;
- `figure` (O): `{ scene, inputs, alt }` for a `TrussPhysics` scene, or `{ experiment, alt }` for a structural picture, where `alt` (R, Text) is the text alternative (`content-authoring-standard.md` §I).

| Kind | Fields (R unless marked O) | Validation |
|---|---|---|
| `situation` | `text`: Text | — |
| `predict` | `prompt`: Text; `item`: id of a `prediction` item (§9.1) holding the options or the numeric input; `revealAfter`: the index of the section after which the result is revealed (normally the next `explore`) | The item resolves and has type `prediction`. `revealAfter` points to a later section |
| `explore` | `experiment`: id; `task`: Text | The experiment resolves |
| `explain` | `plain`: Text[]; `formal`: Text[] | Guided shows `plain` first and Technical `formal` first. Both are always present (§11.3; DEC-14) |
| `name` | `terms`: id[] | Every term is introduced in this unit |
| `formalise` | `equations`: id[] | Every card is introduced in this unit or earlier, and its variables' terms are met (§6.5) |
| `worked` | A worked example (below) | — |
| `practice` | `items`: id[] | Items resolve. Practice items are outside any sitting |
| `apply` | `text`: Text; `items` (O): id[]; `experiment` (O): id | A transfer or engineering-scenario step (blueprint §6.1, step 9) |
| `check` | `items`: id[] | Equals `unit.check.items` |
| `connect` | `text`: Text | Names what the unit builds on and where it goes next (P8) |
| `misconception` | `id`: misconception id | Resolves, with `refutedIn` equal to this unit |

**Worked example** (section kind `worked`). The numbers in it are computed, never typed (DEC-02).

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `title` | O | string | — |
| `problem` | R | Text | The physical problem, stated precisely enough to draw it |
| `figure` | R unless `problem` fully describes the geometry | figure (above) | The diagram, with `alt` |
| `model` | R if structural | experiment id | The sandbox model the example is computed on. Its results come from `FEA.analyze()` |
| `assumptions` | R | Text[] | For example "pin joints; loads at nodes; linear elastic" |
| `compute` | R | fn `(ctx) => { givens: Quantity[], unknowns: [{ sym, name, kind }], steps: [{ text: Text, eq?: id, q?: Quantity }], results: Quantity[] }` | All numbers come from `ctx` (the solver result, or `TrussPhysics`). The lint runs it on its model and requires finite values with valid kinds. A number with more than three significant figures typed into a `text` field is a lint error |
| `interpretation` | R | Text | What the result means physically |
| `reasonableness` | R | Text | An order-of-magnitude, sign or limiting-case check |

**Source** (used by units, terms, equation cards, experiments and misconceptions; DEC-12):

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `citation` | R | string | Author or organisation, title, publisher |
| `edition` | R for standards and handbooks | string | For example "EN 1990:2002+A1:2005"; verified when written (DEC-13) |
| `date` | R | string | Publication year, or the access date for a web page (`YYYY-MM-DD`) |
| `locator` | O | string | Section, table, clause or page |
| `kind` | R | one of `'measured'`, `'nominal'`, `'approximate'`, `'estimated'`, `'illustrative'`, `'definition'`, `'code-provision'` | What the cited value is (`content-authoring-standard.md` §J) |
| `claim` | R | string | The claim or value the source supports |

**Experiment.** The `id`, `title`, `units`, `basis`, `objective` and `conclusion` fields come from the blueprint catalogue (§7).

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id`, `title` | R | id, string | As in the catalogue |
| `units` | R | unit id[] | Each resolves |
| `concepts` | R | id[] | The concepts the experiment shows; each is taught by one of its units |
| `basis` | R | one of `'E'`, `'E+'`, `'N-sim'`, `'N-ui'`, `'N-logic'` | Existing or new functionality (blueprint §7.1) |
| `priority` | R | integer 1–3 | The catalogue's stars |
| `kind` | R | one of `'physics'`, `'structural'`, `'comparison'` | Non-structural (`TrussPhysics`) or structural (`FEA.analyze()` on a sandbox) |
| `objective` | R | Text | The learning objective |
| `observe` | R | Text | What the learner should observe |
| `conclusion` | R | Text | The explanation the learner should reach |
| `physics` | R if `kind` is `'physics'` | `{ fn, inputs, scene }` | `fn` names a `TrussPhysics` function (`'friction.ramp'`). `inputs` is a list of controls `[{ name, label, kind, min, max, step, default }]` with bounded ranges. The defaults are the initial state. `scene` names a scene builder. Each resolves at seal time when `physics.js` is loaded |
| `build` | R if `kind` is `'structural'` | fn `(ctx, params) => model` | Builds the initial state with fresh objects on every call (I4). The lint calls it twice and checks that the results share no references |
| `params` | O (structural; SP11) | `[{ name, label, kind, options, default }]` or `[{ name, label, kind, min, max, step, default }]` | Bounded parameter controls (SP11). A change rebuilds the same sandbox through `build(ctx, params)`, as one undoable sandbox step (§8.4). This is not structural editing, so it is allowed on phones. Only the entry parameters passed by the opening unit form part of the sandbox key |
| `variants` | R if `kind` is `'comparison'` | `[{ id, label, build }]` | Variant ids are unique within the experiment |
| `editable` | O (structural) | string[] | The edits the experiment invites (`'add-member'`, `'support'`, `'section'`, …), shown as guidance. The context manager does not restrict tools beyond the normal rules |
| `predict` | O | prediction item id | For the prediction gate |
| `phone` | R | one of `'full'`, `'view'`, `'unavailable'` | `'full'`: physics, viewing and predicting. `'view'`: a structural experiment that can be inspected and predicted, with declared parameter controls (SP11) but no free editing. `'unavailable'` requires a phone route for every check that uses it |
| `sources` | R for empirical values | Source[] | For example g on other bodies, or an illustrative stress–strain curve |

**Item:** see §9.1. **Glossary term, equation card, symbol:** see §6. **Attempt, sitting and progress records:** see §9.4 and §10.2. **Sandbox context:** see §8.3.

### 4.3 Example records

Text is abbreviated with "…" inside strings where full prose belongs to the authoring milestone. The structure and IDs are exact, and each block is a valid JavaScript fragment: the properties of a content pack. *(Revision 4: aligned with the typed schema of §4.2. Predict sections name their prediction item, worked sections use `compute`, and `check` lists one entry per slot.)*

```js
// content/physics-foundations.js (excerpt) — F5 Force
units: [{
  id: 'F5', domain: 'F', order: 5, title: 'Force: an interaction', tier: 'MVP', archetype: 'T1', status: 'ready',
  requires: ['F3'], recommends: [],
  teaches: ['force', 'newton-unit', 'line-of-action', 'contact-force'],
  uses: ['vector', 'si-units'],
  objectives: [
    { id: 'F5.o1', level: 1, concepts: ['force'], text: 'Define a [[force]] as an interaction between two bodies that can change a body\'s motion or deform it.' },
    { id: 'F5.o2', level: 2, concepts: ['newton-unit'], text: 'Express forces in [[newton-unit|newtons]] (1 N = 1 kg·m/s²).' },
    { id: 'F5.o3', level: 2, concepts: ['line-of-action'], text: 'Describe a force by its magnitude, direction, point of application and [[line-of-action]].' },
    { id: 'F5.o4', level: 1, concepts: ['contact-force'], text: 'Tell a [[contact-force]] from a force that acts at a distance (gravity, magnetism).' },
  ],
  misconceptions: ['mis.force-is-property', 'mis.motion-needs-force'],
  experiments: ['F-X1', 'F-X6'],
  revisitedIn: ['F7', 'M4', 'S4'],
  sections: [
    { kind: 'situation', text: 'You push a stalled bicycle; a rope holds a hanging lamp; a magnet pulls a paper clip…' },
    { kind: 'predict', prompt: 'A book rests on a table. Is any force acting on it?', item: 'F5.q1', revealAfter: 2 },   // F5.q1: a prediction item with two options
    { kind: 'explore', experiment: 'F-X1', task: 'Add arrows until the block stays at rest…' },
    { kind: 'explain', plain: ['…'], formal: ['A [[force]] is a vector quantity describing the interaction of two bodies…'] },
    { kind: 'name', terms: ['force', 'newton-unit', 'line-of-action', 'contact-force'] },
    { kind: 'formalise', equations: ['eq.newton-unit'] },
    { kind: 'practice', items: ['F5.q2', 'F5.q3'] },
    { kind: 'misconception', id: 'mis.force-is-property' },
    { kind: 'check', items: ['F5.q4', 'F5.q5', 'F5.q6', 'F5.q7'] },
    { kind: 'connect', text: 'Next: [[mass]] and [[weight]] (F6), where the force of gravity gets a formula.' },
  ],
  check: { items: ['F5.q4', 'F5.q5', 'F5.q6', 'F5.q7'] },
}],
```

```js
// content/mechanics.js (excerpt) — M4 Force components (T3 mathematical tool)
units: [{
  id: 'M4', domain: 'M', order: 4, title: 'Force components, vector addition and resultants', tier: 'MVP', archetype: 'T3', status: 'ready',
  requires: ['F5', 'M3'], recommends: [],
  teaches: ['force-components', 'vector-addition', 'resultant'],
  uses: ['force', 'vector', 'trig-ratios', 'coordinate-convention'],
  objectives: [
    { id: 'M4.o1', level: 2, concepts: ['force-components'], text: 'Resolve a force into F_x = F·cos θ and F_y = F·sin θ, with θ measured anticlockwise from +x.' },
    { id: 'M4.o2', level: 3, concepts: ['vector-addition', 'resultant'], text: 'Find the [[resultant]] of several forces by adding components.' },
  ],
  misconceptions: ['mis.magnitudes-add', 'mis.component-is-extra-force'],
  experiments: ['M-X2', 'M-X3'],
  sections: [
    { kind: 'situation', text: 'Two ropes pull a crate at different angles: which way does it go?' },
    { kind: 'explore', experiment: 'M-X2', task: 'Turn the force from 0° to 90° and watch F_x and F_y.' },
    { kind: 'formalise', equations: ['eq.force-components', 'eq.resultant'] },
    { kind: 'worked', problem: 'A rope pulls a crate with a force of 10 kN at 30° above the horizontal.',
      figure: { scene: 'componentScene', inputs: { F: 10e3, angleDeg: 30 }, alt: 'A 10 kN arrow at 30° above +x, with its x and y components drawn as dashed arrows.' },
      assumptions: ['The force acts at one point; θ is measured anticlockwise from +x.'],
      compute: (ctx) => {
        const r = ctx.TP.vec.components({ F: 10e3, angleDeg: 30 });   // computed, never typed; result contract §7.1
        const Fx = { sym: 'F_x', name: 'x-component', value: r.values.Fx, kind: 'force' };
        const Fy = { sym: 'F_y', name: 'y-component', value: r.values.Fy, kind: 'force' };
        return { givens: [{ sym: 'F', name: 'force', value: 10e3, kind: 'force' }, { sym: 'θ', name: 'angle', value: 30, kind: 'angle' }],
                 unknowns: [{ sym: 'F_x', name: 'x-component', kind: 'force' }, { sym: 'F_y', name: 'y-component', kind: 'force' }],
                 steps: [{ text: 'F_x = F·cos θ', eq: 'eq.force-components', q: Fx }, { text: 'F_y = F·sin θ', eq: 'eq.force-components', q: Fy }],
                 results: [Fx, Fy] };
      },
      interpretation: 'The components are projections of the pull on the axes: F_x = F·cos 30° ≈ 0.87·F along the ground and F_y = F·sin 30° = 0.5·F upward. They are not shares of F and do not add up to it.',
      reasonableness: 'Both components are smaller than F, and F_x² + F_y² = F².' },
    { kind: 'practice', items: ['M4.q1', 'M4.q2', 'M4.q3'] },   // faded: q1 full steps, q2 one blank, q3 independent
    { kind: 'check', items: ['M4.q4', 'M4.q5', 'M4.q6', 'M4.q7', 'M4.q8'] },
  ],
  check: { items: ['M4.q4', 'M4.q5', 'M4.q6', 'M4.q7', 'M4.q8'] },
}],
items: [{
  id: 'M4.q2', type: 'numeric', level: 2, concepts: ['force-components'], uses: ['trig-ratios'],
  generate: (rng) => ({ F: rng.pick([4, 6, 8, 12, 20]) * 1e3, angleDeg: rng.pick([30, 60, 120, 210]) }),   // not 45°: there F_x = F_y, and the swap signature could not be told apart
  prompt: (p) => ['Find F_y for a force of ', { q: { sym: 'F', value: p.F, kind: 'force' } }, ' at ', { q: { sym: 'θ', value: p.angleDeg, kind: 'angle' } }, '.'],
  answer: (p, ctx) => ({ value: ctx.TP.vec.components({ F: p.F, angleDeg: p.angleDeg }).values.Fy, kind: 'force' }),
  ref: (p) => p.F,   // problem scale for the tolerance (§9.2): F_y can be 0 at 180°
  sign: 'signed',
  signatures: [{ id: 'sin-cos-swap', when: (p, a, ctx) => ctx.near(a, ctx.TP.vec.components(p).values.Fx), concept: 'trig-ratios', misconception: null,
                 feedback: 'This is F_x. The y-component uses sin θ.' }],
  hints: ['Draw the right triangle with F as the hypotenuse.', { equation: 'eq.force-components' }],
}],
```

```js
// content/structural-systems.js (excerpt) — S6 Triangulation (T5 predict–observe–explain, structural sandbox)
units: [{
  id: 'S6', domain: 'S', order: 6, title: 'Triangulation and geometric stability', tier: 'MVP', archetype: 'T5', status: 'ready',
  requires: ['S4'], recommends: [],
  teaches: ['geometric-stability', 'triangulation', 'mechanism'],
  uses: ['axial-force', 'pin-joint'],
  objectives: [
    { id: 'S6.o1', level: 1, concepts: ['geometric-stability'], text: 'Show that a pin-jointed triangle keeps its shape and a quadrilateral does not.' },
    { id: 'S6.o2', level: 4, concepts: ['triangulation', 'mechanism'], text: 'Make a [[mechanism]] stable by adding one well-placed member.' },
  ],
  misconceptions: ['mis.more-members-stronger', 'mis.square-with-strong-joints'],
  experiments: ['S-X1', 'S-X2'],
  phone: 'partial', phoneNote: 'S-X2 needs an edit; check slot S6.q5 has the non-editing route S6.q4 (SP7).',
  sections: [
    { kind: 'predict', prompt: 'Four bars pinned into a square, supported at the bottom, loaded at the top. Will it hold its shape?', item: 'S6.q1', revealAfter: 1 },
    { kind: 'explore', experiment: 'S-X1', task: 'Open the square, then the triangle, and compare.' },   // sandbox: the solver reports the mechanism
    { kind: 'explain', plain: ['…'], formal: ['The reduced stiffness matrix of the square is singular: one mechanism mode…'] },
    { kind: 'explore', experiment: 'S-X2', task: 'Add one member so that the panel truss is stable.' },
    { kind: 'check', items: ['S6.q2', 'S6.q3', 'S6.q5', 'S6.q6'] },
  ],
  check: { items: ['S6.q2', 'S6.q3', 'S6.q5', 'S6.q6'] },   // slot S6.q5 is answered either as the model task or as its phoneAlternative S6.q4
}],
experiments: [{
  id: 'S-X2', title: 'Brace the panel', units: ['S6', 'A3'], concepts: ['triangulation', 'mechanism'], basis: 'E', priority: 3, kind: 'structural', phone: 'view',
  objective: 'Stabilise a mechanism with one member.', observe: 'Some placements make the truss stable; others leave a mechanism.',
  conclusion: 'Where a member goes matters, not only how many.',
  build: (ctx) => ctx.TM.buildExample('mechanism'),   // a fresh model; the learner's project is not touched
  editable: ['add-member'],
}],
items: [{
  id: 'S6.q5', type: 'model-task', level: 4, concepts: ['triangulation', 'mechanism'], experiment: 'S-X2', phoneAlternative: 'S6.q4',
  criteria: [ { id: 'members', label: '13 members', test: (m) => m.members.length === 13 },
              { id: 'stable', label: 'stable (the solver finds no mechanism)', test: (m, r) => !!(r && r.ok) } ],
}],
```

---

## 5. Content authoring standard (moved)

*Revision 4.* The authoring rules that were here (§5.1–§5.13) are now in **`content-authoring-standard.md`**, which is the authority on how content is written, calculated, assessed, sourced, reviewed and approved. That standard uses the schemas of this document and does not redefine them. Old cross-references resolve as follows:

| Former section | Now in `content-authoring-standard.md` |
|---|---|
| §5.1 Language | §A Intended learner and voice |
| §5.2 Accuracy | §J Sources and engineering accuracy; §K Review |
| §5.3 Guided and Technical presentation | §C Explanation layers |
| §5.4 Predict–observe–explain | §B Teaching sequence |
| §5.5 Visual explanations | §C; §I Accessibility |
| §5.6 Terminology introduction | §D Terminology and glossary |
| §5.7 Equation cards | §E Equations and notation |
| §5.8 Worked examples | §F Worked examples |
| §5.9 Misconception refutation | §G Assessment questions; §C |
| §5.10 Practice and assessment | §G Assessment questions |
| §5.11 Real-world applications and sources (DEC-12) | §J Sources and engineering accuracy |
| §5.12 Design codes (DEC-13) | §J |
| §5.13 Accessibility | §I Accessibility |

Rules marked † in the standard are checked mechanically by the content lint (§12.1). The others are checked by reviewers.

---

## 6. Glossary and equation system

### 6.1 Term record (preserves blueprint §8.1)

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | Stable kebab-case identity |
| `term` | R | string | Display name, in sentence case |
| `aliases` | O | string[] | Synonyms ("live load" for "imposed load"). They are searchable, and no alias is another term's `term` (lint) |
| `abbreviation` | O | string | For example "FBD" or "DSM". Expanded at its first use in each unit (`content-authoring-standard.md` §D) |
| `symbol` | O | `{ text, style, notationId }` | `style` is one of `'italic'`, `'bold'`, `'upright'`. `notationId` resolves to a symbol record (§6.5) |
| `plain` | R | Text | 1–3 sentences. It links only to terms introduced no later than this one, and never to itself (lint) |
| `formal` | R | Text | Rigorous definition |
| `units` | R if the term is a physical quantity | `{ kind }` | `kind` is a `QUANTITY_KINDS` key (§6.6) |
| `equations` | O | id[] | Equation cards that define or use it; each resolves |
| `meaning` | R | Text | Physical interpretation: what it tells you about the structure |
| `example` | R | Text | May reference an experiment or an example model |
| `related` | R | `[{ id, relation }]` (may be empty) | `relation` is one of `'is-a'`, `'part-of'`, `'contrasts-with'`, `'see-also'`; each `id` resolves |
| `misconceptions` | O | id[] | Each resolves |
| `prerequisites` | R | id[] (term or concept ids; may be empty) | What a reader must know first. The graph of term prerequisites is acyclic (no circular definitions; lint) |
| `introducedIn` | R | unit id | The unit whose `name` section lists it |
| `inTrussLab` | O | `{ ui, field }` | For example `{ ui: 'Inspector, Axial force N', field: 'members[k].force' }` |
| `scope` | O | Text | Assumptions under which the definition is used in TrussLab ("ideal pin-ended, K = 1") |
| `sources` | R if the entry states an empirical value | Source[] (§4.2) | — |

### 6.2 Equation-card record (preserves blueprint §8.3)

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | `eq.` + kebab-case |
| `statement` | R | string | Plain-text mathematics (`P_cr = π²·E·I/(K·L)²`), in the notation of §6.5 |
| `variables` | R | `[{ symbol, notationId?, term, kind, note }]` | Every symbol in `statement` is listed. Every `term` resolves, and `kind` matches the term's units (lint). `notationId` is required when the symbol has more than one meaning (§6.5), and its record names the variable's term. *Revision 5:* a variable's term must have a unit kind, except for a unit symbol in a unit identity (m, mm in 1 mm² = 10⁻⁶ m²), which names a notation record with `isUnit: true`; its `kind` is the quantity the unit measures |
| `plain` | R | Text | The physical relationship, in words |
| `why` | R | `{ sketch: Text, derivation?: Text }` | Why the equation holds: a sketch for Guided mode, and an optional full derivation |
| `assumptions` | R | Text[] | — |
| `validWhen` | R | Text[] | Conditions of applicability |
| `notValidWhen` | R | Text[] | Limitations, and where the equation misleads |
| `dimensionCheck` | R | string | For example "(N/m²·m⁴)/m² = N". A reviewer checks it, and the lint checks the dimension algebra on the variables' kinds (§12.1) |
| `commonErrors` | R | `[{ text, signature? }]` | `signature` links to an item signature id |
| `solverLink` | O | `{ module, expression, field }` | For example `{ module: 'fea-core.js', expression: 'Pcr = PI2 * E * I / (L * L)', field: 'members[k].Pcr' }` |
| `physicsLink` | O | string | The `TrussPhysics` function that computes it, for non-structural cards (DEC-02) |
| `introducedIn` | R | unit id | Shown only after every variable's term is met (lint) |
| `sources` | R for empirical constants or code provisions | Source[] | — |

### 6.3 Relationships

```
Concept 1..* Term        (a concept is named by terms)
Unit 1..* Concept        (teaches; uses)
Term *..* Term           (related, with relation type)
EquationCard *..* Term   (variables)
Misconception *..* Concept, refutedIn → Unit, diagnosticItems → Item
Item *..* Concept        (assesses; uses), signatures → Concept/Misconception
```

### 6.4 Markup and first-occurrence linking

- **Markup in text fields:** `[[term-id]]` or `[[term-id|display text]]`. Subscripts follow the existing `mathHtml` convention (`K_ff`). Content contains **no HTML**. The UI escapes all text, as `mathHtml` does now.
- **First occurrence.** `TrussGlossary.linkUnitText` walks the unit's sections in display order. It marks the first occurrence of each term per unit as a link (popover). Later occurrences render as plain text. Glossary entries reached through a popover link only to terms already met by the learner, or to their introducing unit.
- **Explicit markup only.** There is no automatic detection of terms in plain text (SP9). It is predictable and testable, and it avoids false links on everyday words such as "load" or "force" used non-technically.

### 6.5 Prerequisite-aware definitions and symbol disambiguation

- **Lint:**
  - a unit may mark up a term only if the term's `introducedIn` is the unit itself or one of its ancestors (`TrussCurriculum.isBefore`);
  - a term's `plain` text may only link terms introduced no later than it.
- **At run time:** a popover shows `plain`. If the learner has not reached the term's `introducedIn` unit (for example while browsing the glossary), it adds "Taught in F5: Force".
- **Notation registry** (blueprint §8.5). Each symbol record has:
  - `id` (R): the `notationId` (for example `'N.axial'`);
  - `text` (R): the symbol as written;
  - `style` (R): one of `'italic'`, `'bold'`, `'upright'`;
  - `meaning` (R): a string;
  - `term` (R): a term id;
  - `isUnit` (O): a boolean, true for unit symbols.

  Example: `symbols: [{ id: 'N.axial', text: 'N', style: 'italic', meaning: 'axial force', term: 'axial-force' }, { id: 'N.unit', text: 'N', style: 'upright', meaning: 'newton', term: 'newton-unit', isUnit: true }]`.
- **Required disambiguations:**

| Symbol | Meanings, each with its own `notationId` |
|---|---|
| N | Axial force (italic) vs newton (upright) vs normal force (written F_N) |
| M | Moment (italic) vs member label ("member M3" in prose at first use) |
| K | Stiffness matrix (bold) vs effective-length factor ("K = 1 (effective-length factor)") |
| k | Stiffness (italic, never next to a bare number) vs kilo (prefix inside a unit only) |
| R, r | Reaction R; the restraint count r only inside the Maxwell count, named "restraints"; radius of gyration written r_g in prose where both appear |
| δ | "Change of length δ" vs "chord deflection δ", always named in full |
| W, F_g | W is **work** only. The gravitational force (weight) is written F_g = m·g; a member's self-weight is F_g = ρ·A·L·g, with F_g/2 lumped at each end node (revision 4; blueprint §8.5). Code-facing project documents (the engineering-rules skill, README) keep their existing W for the self-weight; learner-facing content uses F_g |
| F_s, F_k, F_N | Static friction F_s with \|F_s\| ≤ μ_s·F_N; kinetic friction F_k = μ_k·F_N; normal force F_N |
| λ | "Load multiplier λ" only (DEC-09); never "load factor" |
| γ | "Combination factor γ"; a code factor is written "code load factor (γ_F in EN 1990)" |
| `fy` | Never shown to learners; σ_y (yield stress) and F_y (force component) are used instead |

- **Lint:** a symbol used in an equation card must name its `notationId` when the registry lists more than one meaning for its text.

### 6.6 Units and quantity kinds

`TrussCurriculum.QUANTITY_KINDS` extends the existing `SI_UNIT` and `qShow` kinds (`script.js` §11: length, disp, force, stress, modulus, area, inertia, stiffness, ratio, strain, angle) with: `mass` (kg), `time` (s), `velocity` (m/s), `acceleration` (m/s²), `moment` (N·m), `density` (kg/m³), `energy` (J), `count`, `dimensionless`. Each kind defines its SI unit, its dimension (for dimension checks) and its display options. The UI's formatter is extended to match. DOM-free code returns SI values with a kind.

### 6.7 Search and filtering

`TrussGlossary.search(query, opts)` matches the term, aliases and symbol text, case- and accent-insensitively. Ranking: exact term, then alias, then symbol, then prefix, then substring. Filters:

- `domain`;
- `metIn` (only terms whose `introducedIn` the learner has reached);
- `before: unitId` (only terms introduced at or before a unit; used when browsing from inside a unit).

`related(id)` returns typed relations both ways.

### 6.8 Assumptions, limitations and sources

`scope` (term), `assumptions`/`validWhen`/`notValidWhen` (card) and `sources` (both) are displayed in the entry and in the expanded card, never hidden in Technical mode. A term or card with an empirical number and no source fails the lint (†).

---

## 7. Physics simulation architecture (`TrussPhysics`)

### 7.1 Contract

- **Pure functions.** Plain objects in, plain objects out, SI base units, explicit inputs (g is passed, never assumed), no defaults that hide physics.
- **Result shape:**

  ```
  { ok: true, inputs, values: { name: number }, kinds: { name: kind }, assumptions: [ids] }
  { ok: false, errors: [{ field, msg }] }   // non-finite input, negative mass, …
  ```

  The same `ok` convention as `FEA.analyze`.
- **Deterministic:** no randomness and no clock. Time-dependent functions take `t` explicitly.
- **No rendering and no formatting.** Numbers out; scenes are produced by separate pure builders (§7.4); SVG and number formatting are UI concerns.
- **Never imitates the truss solver.** Anything structural, such as the two-bar hanging load (M-X5) or the spring chain (K-X2), is solved with `FEA.analyze()` on a sandbox model. `TrussPhysics` holds only non-structural physics, plus the closed-form buckling curve, which is cross-checked against the solver (§7.5).

### 7.2 Scope guard (DEC-01)

Motion functions (`newton`, `kinematics`) cover net force, F = m·a and constant-acceleration motion **only to explain statics and equilibrium**. There is no structural dynamics, vibration, impact or resonance. A lint rule restricts `kinematics` use to experiments attached to F4 and F7.

### 7.3 API catalogue, from the experiment catalogue

| Namespace / function | Computes | Experiments |
|---|---|---|
| `vec.fromPolar({ F, angleDeg })`, `vec.components(...)`, `vec.add(vectors)`, `vec.sub(a, b)`, `vec.magnitude(v)`, `vec.angleDeg(v)`, `vec.resultant(forces)` | Components (via `FEA.util.cosSinDeg`), sums, resultants | F-X1, F-X5, M-X2, M-X3 |
| `units.factor(from, to)`, `units.convert(value, from, to)`, `units.parse(unitText)` | Prefix and power conversion (mm² → m²: 10⁻⁶; mm⁴ → m⁴: 10⁻¹²) | F-X8 (stage 1) |
| `gravity.STANDARD_G` (9.80665), `gravity.BODIES` (each with value, source and `approximate: true`), `gravity.weight({ m, g })` | F_g = m·g (the gravitational force, weight; §6.5 notation) | F-X2 |
| `newton.net({ forces })`, `newton.acceleration({ forces, m })` | ΣF, a = ΣF/m | F-X3, F-X5 |
| `kinematics.constantAcceleration({ x0, v0, a }, t)`, `kinematics.sample(spec, times)` | x(t) = x0 + v0·t + ½a·t², v(t) = v0 + a·t | F-X3 |
| `spring.force({ k, x })`, `spring.extension({ k, F })`, `spring.energy({ k, x })` | F = k·x, U = ½k·x² | F-X6, F9 |
| `friction.ramp({ angleDeg, m, g, muS, muK })` | F_N = m·g·cos θ; the friction force needed for equilibrium, \|F_s\| = m·g·sin θ; its limit μ_s·F_N; `slips` when the force needed exceeds the limit; the kinetic friction F_k = μ_k·F_N once sliding. Static friction is returned as the value needed for equilibrium, never as μ_s·F_N unless it is at the limit | F-X7 |
| `moments.moment2D({ r, F })`, `moments.lever({ pivot, forces })` | M = x·F_y − y·F_x, ΣM, balance | M-X4, M-X7 |
| `cg.centroid(parts)` | The centre of gravity of point masses, uniform bars and rectangles | M-X9 |
| `materials.idealCurve(spec, strain)` | A **labelled illustrative** stress–strain curve (elastic–plastic, optional hardening); `spec` cites its values | B-X1 |
| `buckling.euler({ E, I, L })` (K = 1 is fixed: TrussLab's pin-jointed model admits no other effective length; any K argument is rejected), `buckling.sigmaCr(...)`, `buckling.slenderness({ L, I, A })`, `buckling.curve(spec, Ls)`, `buckling.crossover({ E, fy, I, A })` | P_cr = π²EI/(KL)², σ_cr, L/r, the Euler–yield crossover | B-X4 |
| `funicular.pointLoads({ span, loads, sag })` | The hanging-chain polygon for point loads | S-X9 (enrichment) |
| `scenes.*` | Scene descriptions (§7.4) | All N-sim experiments |

Functions are added in the milestone that first needs them. Milestone 2.3 ships `vec`, `units`, `gravity` and `scenes` for those; later batches add the rest.

**As implemented in milestone 2.3 (revision 6).**

- *Two kinds of function.* Primitives return plain values and throw a `TypeError` or `RangeError` on invalid input, so a mistake inside a content function surfaces in the lint: `vec.fromPolar({ F, angleDeg })` → `{ x, y }`, `vec.add(vectors)`, `vec.sub(a, b)`, `vec.scale(v, k)` (multiplying a vector by a number, F3), `vec.magnitude(v)`, `vec.angleDeg(v)` (in (−180°, 180°], exact on axes and diagonals; a zero vector throws: it has no direction), and `units.factor(from, to)` (a number, so `factor('mm^2', 'm^2') === 1e-6`). Calculations return the contract of §7.1: `vec.components({ F, angleDeg })` → `Fx`, `Fy`; `vec.resultant(forces)` (forces as `{ F, angleDeg }` or `{ Fx, Fy }`) → `Rx`, `Ry`, `R`, `angleDeg` and, for each force i, `Fi`, `FiangleDeg` (as entered) and `Fix`, `Fiy`. Forces that balance, R ≤ 1e-12·Σ|Fᵢ| (far above the rounding of the component sums), are reported as R = 0 with no `angleDeg`; `units.convert(value, from, to)` or `units.convert({ value, from, to })` → `value` (correctly rounded: divided by an exact 10ⁿ for a negative exponent), `factor`; `units.areaScale({ side })` (F-X8 stage 1) → `side`, `area`, `lengthFactor`, `areaFactor`, `squaresPerSide`, `squares`; `gravity.weight({ m, g })` → `Fg`, `m`, `g`.
- *`units.parse(unitText)`* → `{ ok, text, exp10, dim: { M, L, T } }`. Supported: m, g, s, N, Pa, J with the prefixes G, M, k, m, µ (F1), and the tonne t (no prefix); products with · or *, one /, powers as `^n` or superscripts. Every factor is an exact power of ten, computed from integer exponents. Units outside SI (inch, foot) and centimetres are not defined: no unit needs them yet.
- *`gravity.BODIES`*: `earth` (standard gravity, a conventional value), `moon` 1.62 m/s² and `mars` 3.73 m/s² (mean surface gravity), each `{ name, value, approximate: true, source }` with a DEC-12 source (NASA NSSDCA fact sheets, accessed 2026-12-07).
- *Scenes*: `scenes.forceArrowsScene(result, { showResultant })` (F-X1, F-X5), `scenes.massWeightScene(result, { body, refForce })` (F-X2; the arrow is scaled by F_g against `refForce` and omitted when F_g = 0), `scenes.areaScalingScene(result)` (F-X8). Each returns null for a failed result.
- *Seal*: `TrussCurriculum.seal({ physics: TrussPhysics })` (as `script.js` calls it) checks that every physics experiment's `fn` and `scene` exist; the lint refuses a `kinematics.*` function in an experiment not attached only to F4 and F7 (DEC-01, §7.2).

### 7.4 Scene descriptions

Shape of a scene (a sketch, not executable):

```
scenes.leverScene(result, opts) returns {
  viewBox: [x0, y0, w, h],         // world units (m)
  items: [ { kind, role, ...geometry, labelQ } ],
  description: [ ...text tokens with q quantities ],   // the accessible description, formatted by the UI
}
```

- `kind` is one of `'line'`, `'arrow'`, `'circle'`, `'polygon'`, `'label'`, `'dim'`.
- `role` is one of `'force'`, `'reaction'`, `'load'`, `'member'`, `'ground'`, `'pivot'`, `'guide'`.
- `labelQ` is optional: a Quantity token.

- **Roles, not colours.** The UI maps roles to design tokens.
- **Numbers in labels and descriptions are q-tokens**, so formatting and units follow the learner's display settings.
- **Scene builders call only their own result.** They never compute physics.
- **The UI owns animation.** Rendering steps through explicit states. Under reduced motion it shows the final or a chosen state, not an animation.

### 7.5 Verification

Every function has `test/physics.test.js` checks:

- a closed form with a written reference;
- an invariant (for example, components recombine to the magnitude; a balanced lever has ΣM = 0 about any point);
- input validation;
- a dimension check of the result kind.

Structural cross-checks:

| Physics function | Cross-checked against |
|---|---|
| `buckling.euler` | `FEA.analyze` `members[0].Pcr` for a one-bar model (relative tolerance 1e-14) |
| `spring.force` | A one-bar model with k = EA/L |
| `vec.resultant` | The sum of reactions in a concurrent-force truss |

The tests also mutation-check each function (testing skill: prove that a test can fail).

---

## 8. Experiment sandbox architecture (DEC-05 adopted: sandbox by default)

### 8.1 Requirements (from DEC-05 and DEC-06)

1. Open an experiment in an isolated in-memory model.
2. Experimental changes never modify the learner's project.
3. The real solver runs on sandbox models.
4. Reset to the initial state.
5. Explicit transfer to Analyze only.
6. Side-by-side comparisons where needed.
7. Separate undo history.
8. Phone view-only protection still applies to structural edits (DEC-06).

### 8.2 Approaches considered

| Approach | Verdict |
|---|---|
| (a) Load the experiment into the project with an undo snapshot (the existing lesson pattern, the original blueprint recommendation) | **Rejected by DEC-05.** It overwrites the project and its autosaved session; undo is the only protection |
| (b) Refactor the renderer and panels to take a model parameter | Rejected: about 250 `state.model` reads across the canvas, Inspector, tables, matrices, exports and Design; high regression risk for no learner-visible gain |
| (c) A second renderer (SVG) for full structural experiments | Rejected for single-model experiments: it duplicates drawing, hit-testing and the Inspector, and the visuals would drift. Kept only for small side-by-side thumbnails (§8.7) |
| **(d) Context swap: re-point the page's per-context state at a sandbox, reusing every renderer, panel, tool and the solver unchanged** | **Chosen.** The smoke adapter's `capture()`/`restore()` (`script.js:3096-3235`) already re-points the whole page at another model and redraws, which shows that the page can display any model held in `state`. The design adds what the adapter lacks: an explicit project/sandbox split and a persistence path that always reads the project |

### 8.3 Contexts

Shape of the context set (a sketch of page state, not executable):

```
contexts = {
  project: Ctx,                         // the learner's work; the only thing ever persisted
  sandboxes: Map<sandboxKey, Ctx>,      // in memory only (SP5); sandboxKey = experimentId + '|' + canonical entry params
                                        // (variant id for a comparison variant), so one experiment opened with
                                        // different parameters gives separate sandboxes
  active: 'project' | sandboxKey,
}
Ctx = { kind, experimentId, params, model, res, comboRuns, stale, view, sel, hover, tableHover, drag, memberStart,
        activeGroup, editGroup, mechMode, mechT0, anim, importNotes, history: { undo, redo },
        analysis: { loadFactor, targetSF },               // SP4
        design: { report, reportKey, edit, families },    // design proposals never cross contexts; families are keyed by group index
        learnActivity: { predict, joints, explorer, buildStarted, challengeResult } }   // activity states tied to a model
```

**Identity fields of a context** (revision 4; the remaining fields are the page-state fields listed in the table below):

| Field | Type | Purpose and validation |
|---|---|---|
| `kind` | one of `'project'`, `'sandbox'` | Exactly one context has `kind: 'project'` |
| `sandboxKey` | string, or `null` for the project | `experimentId + '\|' + canonical(entryParams)`, or `experimentId + '\|' + variantId` for a comparison variant. `canonical` serialises the parameter object with its keys sorted, so equal parameters give equal keys (I12) |
| `experimentId` | id, or `null` for the project | Resolves to an experiment with `kind` `'structural'` or `'comparison'` |
| `entryParams` | object | The parameters passed by the opening unit; fixed for the life of the sandbox |
| `params` | object | The current values of the SP11 parameter controls. They start equal to `entryParams` (or the declared defaults), and change through the controls only |
| `openCount` | integer ≥ 1 | Incremented on every install of this sandbox. When it is above 1, the banner shows the Resumed notice (SP5) |
| `createdAt` | number | The page clock at the first build; used only for display and for a later least-recently-used cap (§8.4) |

Sandboxes live only in memory, so none of these fields is ever stored (I8, I13).

| State | Per context | Shared |
|---|---|---|
| Model, results, combination runs, staleness, animation, mechanism mode | ✓ | |
| Hover and table-hover targets (they hold model objects) | ✓ | |
| Guided-build start flag, last challenge result, Design family choices | ✓ | |
| Learn navigation (`learn.view`, open lesson, quiz answer display) | | ✓ |
| View (pan and zoom), selection, hover, drag, member chain | ✓ | |
| Active and edited section group | ✓ | |
| Undo and redo histories | ✓ | |
| Import notes | ✓ | |
| λ and target SF (`s.loadFactor`, `s.targetSF`) | ✓ (SP4: an experiment on λ must not change the project's analysed state or its saved settings) | |
| Design report, deflection-editor draft | ✓ | |
| Prediction, joints and Explorer states | ✓ | |
| Display settings (units, colour by, deformation scale, labels, grid), workspace, Guided/Technical, panel layout | | ✓ |
| Tool options (support type and angle, load values) | | ✓ |
| Active tool | Neither: **reset to Select at every context switch** (revision 3, I11), so a drawing or deleting tool chosen in one context is never active in the next | |
| Lesson progress, storage status, autosave timer | | ✓ (progress is not model state) |

The page swaps these fields with **one** function pair: `parkContext(ctx)` copies the per-context fields from `state` and `history` into `ctx`; `installContext(ctx)` copies them back. The field list is a single constant, `CONTEXT_FIELDS`, also used by the adapter's `capture()`, so a field added to one is added to both (a reviewer check and a smoke assertion).

### 8.4 Lifecycle

**Superseded Phase 0 table: kept for the record only, not normative.** The complete lifecycle table below is the specification. Implementations and tests are written from it.

| Action | Behaviour |
|---|---|
| **Enter** `enterSandbox(expId, params)` | Park the active context. If a sandbox for `expId` exists in memory, install it. Otherwise build `model = experiment.build(ctx)` (fresh objects; lint checks that two builds share no object references with each other or with the project), create a Ctx with empty histories and the experiment's initial λ and target SF, and install it. Then solve and render, and show the sandbox banner: "Experiment: …. Your project is not changed." with Reset, Open in Analyze and Back to my project |
| **Edit** | All existing tools and Inspector edits act on `state.model`, which is now the sandbox model. `pushUndo` writes to the sandbox history |
| **Reset** | Rebuild from `experiment.build(ctx)` with the original params, clear the sandbox history, solve |
| **Leave** `leaveSandbox()` | Park the sandbox (kept in memory), install the project, **re-solve** it (shared display settings may have changed), rebuild the model-bound panels (I10), render |
| **Discard** | Sandboxes live until reset or page reload; they are never persisted (SP5). Leaving Learn parks them |
| **Transfer** `transferToAnalyze()` | Copy `serialize(sandbox.model)` → `readModel` (a new object graph with no shared references). Leave the sandbox. In the project, `pushUndo()` once, then load the copy through the existing `loadModel` path. Set import notes to `[{ msg: 'Opened from the experiment "…"' }]`, switch to Analyze, and show the toast "Your previous model is one Ctrl+Z away". The sandbox itself stays unchanged |
| **Solve** | The existing `solve()` → `toAnalysisInput(state.model, { loadFactor: state.s.loadFactor, … })` → `FEA.analyze`, unchanged |

*The superseded table above left these cases undefined:*

- *reopening with different parameters;*
- *returning to Learn after Analyze;*
- *what the learner is told on resume;*
- *page reload;*
- *comparison variants;*
- *an editing tool left active.*

*The table below is the complete and only normative lifecycle (revision 3). It favours protecting the project and avoiding surprising changes to an experiment's state.*

**Complete lifecycle (revision 3; SP5 as clarified):**

| Event | Behaviour |
|---|---|
| **Every switch of context** (enter, leave, switch, transfer) | Commit or discard the pending input first: blur the focused element, so its `change` handler runs while its own context is still installed. Then park, install and reset the active tool to Select (I11). Clear hover, drag and member chain, close the group editor, rebuild the model-bound panels (I10), re-solve the visible context and clear the per-model caches (I6) |
| **Open an experiment for the first time in this page session** | `sandboxKey = expId + '\|' + canonical(entry params)`, where the entry params are those passed by the unit that opens it. Build the model fresh with `build(ctx, params)`, with empty histories. λ and target SF come from the experiment, or from `DEFAULT_SETTINGS` (λ = 1, target SF 1.5), never from the project, so an experiment always starts the same way. Show the banner "Experiment: …. Your project is not changed." |
| **Reopen the same experiment, same parameters, same page session** | Resume the parked sandbox exactly as it was left: model, undo history, view, selection, λ, target SF and its prediction-gate state. The banner adds "Resumed: your earlier changes to this experiment are kept. Reset starts it again." Nothing is rebuilt silently |
| **Reopen with different entry parameters** (the same experiment opened by another unit with other params) | A different `sandboxKey`, so a separate sandbox: the first open builds it, later opens resume it. One sandbox's edits never leak into another |
| **Change an SP11 parameter control inside an open sandbox** | Rebuild the *same* sandbox from `build(ctx, params)` with the new value, as **one undoable step** in the sandbox's own history, so Ctrl+Z restores the previous state, including any free edits made since. The `sandboxKey` keeps the entry parameters, so the number of sandboxes stays bounded by the experiments and variants opened, not by the values a slider passes through |
| **Switch from one experiment to another** | Park the first (kept), then open or resume the second as above. The project stays parked throughout |
| **Reset** | Rebuild the current `sandboxKey` from `build(ctx, params)`, clear its undo history, reset λ and target SF to the experiment's initial values, and reset its prediction gate. Only this sandbox changes; the project and other sandboxes are untouched. Reset is not undoable: it changes only disposable experiment state |
| **Leave the experiment** ("Back to my project") | Park the sandbox and install the project (as Leave above) |
| **Leave the Learn workspace for Analyze or Design** | Park the active sandbox and install the project (I7). The sandbox stays in memory |
| **Return to Learn** | The project stays installed. The unit page offers "Resume the experiment" for any parked sandbox of that unit. A sandbox is never reinstalled without the learner asking |
| **Page reload, or a new tab** | Every sandbox is gone (SP5): nothing about it was stored. The project is restored from the autosaved session, which only ever held the project (I1). Learn reopens at the stored unit position (`current` in progress v2) with no experiment open. Opening an experiment builds it fresh, with a new prediction gate. Predictions committed before the reload remain in progress as practice evidence only (§9.4) |
| **Comparison environment** (§8.7) | Its N variant models are solved for thumbnails and are not contexts. Choosing a thumbnail opens that variant as a sandbox with `sandboxKey = expId + '\|' + variantId`; reopening it resumes it as above |
| **Transfer** ("Open in Analyze") | As in the table above: one project undo entry, the sandbox unchanged and still resumable |
| **Layout becomes a phone, or stops being one, during a sandbox** | Nothing is rebuilt. The view-only guards apply at once in every context (I5); free editing is refused, while parameter controls follow SP11 |
| **Smoke-test `capture()` / `restore()`** | Captures and restores the whole context set, including parked sandboxes and the active key (§8.9) |
| **Smoke-test `simulateReload()`** (adapter, smoke mode only) | Discards the whole context set, as a reload does, and re-runs the start-up session and progress reading from the smoke keys. The I13 scenario asserts that afterwards no sandbox exists, the project equals the stored project, and opening the experiment builds it fresh |

**As implemented in milestone 2.7** (`script.js` §4 and §19):

- **Contexts.** `CONTEXT_FIELDS` lists the per-context fields in four groups:
  - `state`: `model`, `res`, `comboRuns`, `stale`, `view`, `sel`, `hover`, `tableHover`, `drag`, `memberStart`, `activeGroup`, `editGroup`, `mechMode`, `mechT0`, `anim`, `importNotes`;
  - `settings`: `loadFactor`, `targetSF` (SP4);
  - `design`: `report`, `reportKey`, `edit`, `families`;
  - `learn`: `predict`, `joints`, `explorer`, `buildStarted`, `challengeResult`.

  `parkContext`/`installContext` move these fields (the objects themselves) between `state` and a context; `state` is never replaced (I9). Every switch goes through `switchContext`: commit the focused field, park, install, then `afterContextInstall`. That clears pointer state, the group editor and `predictKeyCache`, sets the tool to Select, rebuilds the left lists, the Inspector, the tables, the Design tools and the Learn view, and re-solves.
- **Experiments.** They are registered in `EXPERIMENTS` (page code) with `build(params)`, an optional `view`, λ and target SF, declared `entry` values (part of the key) and declared SP11 `params` (a list of values, or min/max/step). The three model-changing Learn activities are experiments: `learn-build` (the guided build, from an empty model), `learn-predict` (`entry.example`: a prediction exercise's example) and `learn-lesson` (`entry.lesson`: a lesson's worked example). The Solver Explorer's example picker, which roadmap 2.7 does not list, still opens an example in the project, undoably. A lesson's worked example and the read-only activities (§8.8) use whatever model is on screen.
- **"Open in Analyze"** asks first when the project has a model. Cancelling, or a model that cannot be copied, changes nothing.
- **Exports.** The model file, report, matrices and PNG are named `experiment-<id>-…`, and the report's `meta.context` is `'experiment <id>'` (`'project'` otherwise). Ctrl+S saves the visible experiment under that name and says it is not the project.
- **Adapter (§8.9).** It adds `context()`, `projectModel()`, `projectSettings()`, `sandboxKeys()`, `openExperiment(id, params)`, `setExperimentParam(id, value)`, `exportBaseName()`, `reportMeta()` and `simulateReload()`, plus the smoke-only experiment `smoke-bar` (one bounded parameter, for SP11). `capture()` records the active context, the project model and every sandbox. `restore()` returns to the project with those sandboxes parked; a capture taken inside an experiment is refused.

The number of sandboxes held in memory is not capped. The catalogue's structural experiments are small (no more than the 36 DOFs of the settlement example), so a session holds little. If a later experiment is large, its milestone plan adds a cap that discards the least recently used *parked* sandbox, never the project.

### 8.5 Invariants (each with a test, §12)

| ID | Invariant |
|---|---|
| I1 | **The session writer reads only the project.** `sessionToSave()` takes model, view, λ, target SF and import notes from `projectContext()` (live `state` when the project is active, the parked Ctx otherwise). Autosave during a sandbox writes exactly what the project was |
| I2 | **Model replacement paths are enumerated.** `restoreSnapshot` (undo and redo) replaces only the *active* context's model, from that context's own history. The test adapter's `restore()` replaces captured state, including the context state. Only two paths replace the *project* model from outside it: `loadModel` while the project is active, and `transferToAnalyze`. File ▸ New, File ▸ Open, opening an example and opening a session first leave any sandbox (SP6) |
| I3 | **Undo histories never mix.** Transfer adds exactly one project undo entry. Sandbox entries are discarded on reset |
| I4 | **Sandbox and project models share no object references** (built fresh or copied through serialisation) |
| I5 | **View-only guards are identical in every context** (`refuseViewOnly()` unchanged). On phones a structural sandbox can be viewed, inspected and predicted, but not edited (DEC-06) |
| I6 | **Switching context re-solves the visible context** and clears per-model caches (`predictKeyCache`, the design report, the prediction gate state) |
| I7 | **Analyze and Design always show the project.** Switching to them from Learn with a sandbox active parks the sandbox first. Learn shows the active sandbox, or the project when no experiment is open |
| I8 | **Persistence keys:** sandboxes write nothing to storage. Lesson progress (v2) is written regardless of context, because it is not model state |
| I9 | **`window.TrussLab` keeps working.** Its eight members are unchanged. Its `state` is the same object, whose fields show the active context (the swap copies fields; it does not replace `state`) |
| I10 | **Installing a context rebuilds every panel bound to model objects:** the left lists (material cards and section-group rows capture material and group objects, `script.js:1584`, `:1637`), the Inspector (its field handlers capture node and member arrays, `script.js:1956`), the tables, the combination editor, the Design tools and the Learn view. It also clears hover, table hover, drag and member-chain state, and closes the group editor. `solve()` alone does not do this (`script.js:302-325`); without it, an edit in a stale panel would change the parked project's objects with no project undo entry, and autosave (I1) would store it |
| I11 | *(Revision 3.)* **Nothing carries over a switch.** Before parking, the focused input is blurred, so a pending field edit is committed to the context it was typed in. After installing, the active tool is Select, there is no member chain, drag or open group editor, and the selection is the installed context's own: objects of its own model, or empty |
| I12 | *(Revision 3.)* **Sandbox identity.** A sandbox is identified by `sandboxKey` (experiment plus canonical entry parameters, or variant). A parameter control changes the model within its sandbox, as an undoable step, never its key. Reopening the same key in the same page session resumes it unchanged and says so. A different key never shares a model or a history with it. Reset affects only its own key |
| I13 | *(Revision 3.)* **Nothing about a sandbox survives a reload.** No storage key is written for sandboxes (I8). After a reload the project equals the last autosaved project, and every experiment opens fresh |

### 8.6 Global actions while a sandbox is active (SP6)

| Action | Behaviour |
|---|---|
| File ▸ New, Open a file, Open an example | Leave the sandbox, then act on the project (as today, with project undo) |
| Export (report, matrices, PNG, model) | Act on the visible context. File names get an `experiment-<id>` prefix, and report metadata records `context: 'experiment <id>'` |
| Undo/Redo | The active context's history |
| Autosave | Unchanged; always the project (I1) |

### 8.7 Side-by-side comparisons

A comparison environment (`kind: 'comparison'`) builds N variant models, solves each with `FEA.analyze(TrussModel.toAnalysisInput(m, opts))` without installing any of them, and renders each as an SVG thumbnail from `TrussEducation.structureScene(model, result)`. It also shows a table of the compared quantities, read from each result. Selecting a thumbnail opens that variant as the active sandbox (§8.4). This is the only place a second drawing path exists, and it is limited to static line drawings (roles mapped to tokens; no hit-testing beyond choosing a thumbnail).

### 8.8 Read-only activities

The free-body diagram, method of joints and Solver Explorer read the visible context, without editing it. With no experiment open they work on the learner's own project ("explore my truss in the Explorer"). Activities that change the model (the guided build, model tasks, lesson models, prediction sets) always run in a sandbox.

### 8.9 Test adapter changes (additive; `TrussLabTest` stays version 2)

- `context()` → `'project'` or an experiment id.
- `projectModel()` → `serialize` of the project (parked or live).
- `model()` keeps its meaning: the **visible** model. Existing scenarios that load examples into the project are unaffected. Scenarios whose Learn activities move into sandboxes are updated in the milestone that moves them.
- `capture()` includes the context state, so `restore()` can return the page to the captured context.
- A smoke assertion checks invariant I9 (`window.TrussLab` members and `state` identity) while a sandbox is active.
- `userStorageKeys` adds `trusslab.learn.v2` and its numbered backups.
- *(Revision 3; additive, so `TrussLabTest` stays version 2.)* Three new calls:
  - `simulateReload()` (§8.4), in 2.7;
  - `openUnit(id, { allowDraft })`, which opens a unit page, including a `draft` unit in smoke mode only, in 2.8;
  - `progressV2()`, which returns the parsed v2 smoke record, in 2.5.

---

## 9. Assessment and mastery architecture (`TrussAssessment`)

### 9.1 Item record

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `id` | R | id | `M4.q2` |
| `type` | R | one of `'choice'`, `'multi-choice'`, `'numeric'`, `'order'`, `'diagram'`, `'prediction'`, `'model-task'`, `'completion'` (a faded worked step), `'explain'` (unscored) | — |
| `level` | R | integer 1–4 | Difficulty (blueprint §9.3) |
| `concepts` | R | id[] (at least 1) | **Primary concepts**: what the item tests. For an item in a unit's `check`, `testOut` or `practice`, each is taught by that unit (`teaches`, or `extension.teaches` for an extension item; lint). These concepts receive the evidence of §9.4 |
| `uses` | O | id[] | **Prerequisite concepts the item genuinely requires**: a correct answer is not possible without applying them. Each is in the owning unit's `uses` and is taught by an ancestor unit (lint). The engineering review of the item confirms that each listed concept is applied, not merely mentioned (`content-authoring-standard.md` §G). Drives dependent evidence (§9.4) |
| `part` | O | `'extension'` | The item belongs to the later-tier part of a split-tier unit |
| `generate` | O | fn `(rng) => params` | Without it, the item is fixed. The lint runs it for 50 seeds |
| `prompt` | R | fn `(params) => tokens`, or tokens | Tokens are Text strings and `{ q: Quantity }` objects |
| `options` | R for `choice`, `multi-choice`, and a `prediction` with options | `[{ id, text, correct, misconception?, feedback? }]` | `choice`: exactly one option has `correct: true`. `prediction`: no `correct` flag; the result is judged by `outcome`. Each `misconception` resolves (lint) |
| `outcome` | R for `prediction` | fn `(params, ctx) => optionId`, or `{ value, kind }` | The observed result, from the solver or `TrussPhysics`, revealed after commitment |
| `answer` | R for `numeric` | fn `(params, ctx) => { value, kind }` | Computed from `ctx.TP` or the solver result, never typed (DEC-02) |
| `ref` | R for `numeric` when the answer can be zero or comes from the solver | fn `(params, ctx) => number` | The reference magnitude for the tolerance (§9.2) |
| `tolerance` | O | `{ rel, absShare }` | Defaults from the config |
| `sign` | R for `numeric` | one of `'signed'` (the sign is judged separately), `'magnitude'` | — |
| `unit` | R for `numeric` | `{ kind, display }` | The display unit the learner answers in, for example `{ kind: 'stress', display: 'MPa' }` |
| `steps` | R for `order` | `[{ id, text }]`, listed in the correct order | The UI shuffles them with the attempt's seed |
| `blanks` | R for `completion` | `[{ id, answer, ref?, sign, unit }]` | One numeric check per blank, with the rules of `numeric` |
| `diagram` | R for `diagram` | The expected structured answer | For example the FBD force set `[{ on, kind, direction, at }]`, where `direction` is one of `'up'`, `'down'`, `'left'`, `'right'`, `'along'`, `'any'` |
| `criteria` | R for `model-task` | `[{ id, label, test }]`, with `test(model, result) => boolean` | In the style of `evaluateChallenge` |
| `experiment` | R for `model-task`, and for a `prediction` that observes an experiment | id | Resolves |
| `phoneAlternative` | R for a `model-task` in a `check` or `testOut` | item id | A non-editing item with the same `concepts` and the same `level` (lint; SP7). It fills the same sitting slot |
| `expert` | R for `explain` | Text | The expert explanation the learner compares with. Never scored |
| `signatures` | O | `[{ id, when, concept?, misconception?, feedback }]` | `when(params, answer, ctx) => boolean`. `concept` is in `concepts` or `uses` (lint). Evaluated in order |
| `hints` | O | up to 3 entries; each a Text, `{ equation: id }` or `{ step: Text }` | The last entry is the *final hint*. Using it makes the attempt ineligible for demonstration (§9.4) |
| `feedback` | O | `{ correct: Text, incorrect: Text }` | General feedback. Option-specific feedback lives in `options` |
| `sources` | R if the item states an empirical value | Source[] | — |

Items of type `prediction` and `explain` never appear in a `check` or `testOut` (lint): a prediction measures prior belief, and an explanation is not graded.

### 9.2 Checking

- **Numeric.** With the correct answer `c` and the answer `a`, both in SI: correct if `|a − c| ≤ max(rel·|c|, absShare·ref)` (for `sign: 'magnitude'`, `||a| − |c||`). Here `ref` is the item's reference magnitude. Every solver-sourced item must declare it, normally `result.summary.Fref` as `checkJointAnswers` uses; the lint enforces this. Closed-form items may default to `|c|` only when `c ≠ 0`; an item whose answer can be zero must declare `ref`. This is needed because the solver returns raw forces (for example 1e-12 N for a zero-force member), so a learner's correct 0 must be accepted. Defaults: rel 0.01, absShare 0.001. With `sign: 'signed'`, the verdict separates `sizeOk` and `signOk` (the existing "right size, wrong sign" feedback). Inside the zero band `|c| ≤ max(…)` the sign carries no meaning: `signOk` is `null` and `sizeOk` equals the verdict (revision 7).
- **Unit errors.** Skipped when `|c| ≤ absShare·ref` (no meaningful ratio). Otherwise, if `a/c` (or its magnitude) is within the relative tolerance `rel` of 10^k for k ∈ {±3, ±6, ±9, ±12} (revision 7: the absolute floor is not scaled), the verdict adds `unitSuspect: k` and the feedback names the likely conversion (mm² vs m², kN vs N, MPa vs Pa).
- **Signatures** are evaluated in order, **only after an incorrect verdict**. The first match gives targeted feedback and attribution. A correct answer never matches a signature. Generators must avoid parameters for which a signature's value equals the correct answer within the tolerance; the lint checks this over its 50 seeds (revision 4).
- **Choice:** the selected option. Its `misconception` tag is attributed when wrong.
- **Order:** exact sequence match. Positions are reported for feedback.
- **Diagram:** a set comparison of required forces (missing, extra, wrong direction where determined).
- **Model task:** all criteria pass on the visible sandbox model and result.
- **Prediction:** compared after the reveal with the solver's or physics' result. It is recorded as practice evidence (it measures prior belief, so it never counts towards demonstration).
- **Explain:** never scored (`CLAUDE.md`: no automated grading of written reasoning). The learner may compare with an expert answer.

### 9.3 Seeded generation

- `rng(seed)` is mulberry32: a 32-bit deterministic generator with `next()`, `int(a, b)`, `pick(array)` and `shuffle(array)`.
- The seed for an attempt is chosen by the UI (from the clock) and stored with the attempt, so the exact item can be regenerated for review or a report.
- Generators must choose from physically sensible sets. The lint runs each generator for 50 seeds and requires finite answers and valid prompts.

### 9.4 Sittings, attempts and evidence attribution

*Revision 4 defines the sitting explicitly (it was implied before), and the attribution of evidence to prerequisite concepts.*

#### 9.4.1 Assessment sitting

A **sitting** is one defined assessment event: one presentation of a fixed set of items, each counted on its first submission. Only these are sittings:

| Kind | Items | Started by |
|---|---|---|
| `check` | The unit's `check.items` | The learner choosing "Start the check" on a curriculum unit page |
| `test-out` | The unit's `testOut.items`, or else `check.items` | The learner choosing "Test out" (blueprint §10.5). Prerequisites are not required: nothing is locked |
| `extension-check` | The unit's `extension.check.items` | The learner choosing "Start the check" on the extension part of a split-tier unit, once `extension.status` is `ready` |
| `legacy-check` | The quiz items of a legacy lesson L1–L6 | The learner opening the lesson's check (milestone 2.6) |

Practice items, predictions, review items and model tasks outside a check are not part of any sitting. Their attempts have `sittingId: null`.

**Starting.** `startSitting(progress, { unit, kind }, curriculum, config, now, seed)`:

1. If an `open` sitting of the same unit and kind exists, it becomes `abandoned`. A sitting of another unit or kind is not affected, and there is at most one open sitting per unit and kind.
2. The **identifier** is `<unit>:<kind>:<n>`, for example `F1:check:2`. `n` is one more than the larger of `progress.sittingCounters['<unit>:<kind>']` and the highest `n` among the existing sitting ids of that unit and kind, so a damaged or dropped counter cannot reissue an id; the counter is then stored. IDs are deterministic (no clock and no randomness), unique within a progress record, and never reused, even after an old sitting record is trimmed.
3. The **slots** are fixed at the start, one per entry of the item list: `{ item, alt, seed }`. `alt` is the item's `phoneAlternative`, if any. The slot seeds are drawn in order from `rng(seed)`, and the UI supplies `seed` from its clock, so every item instance can be regenerated exactly.

**Submitting.** Each answer is recorded by `recordAttempt` with the `sittingId` and the answered item, which is the slot's `item` or its `alt`.

- The first submission for a slot has `first: true`, and its verdict is copied into the slot (`answered`, `ok`, `finalHint`, `level`). Answering `alt` after `item`, or the reverse, is a later submission of the same slot and changes nothing in it. **Sitting evaluation reads only the slots**, never the per-concept attempt lists, which are trimmed (revision 4, after the regression review).
- **No retries and no correctness feedback inside a `check`, `test-out` or `extension-check` sitting** (revision 4). Each slot takes one answer. Whether it was right, its feedback and its refutation are shown when the sitting closes, and the learner may then practise. Choice options are shuffled with the slot seed, so a new sitting presents them in a new order. Together these limit passing a fixed item by elimination over repeated sittings. The residual risk for fixed (non-parametrised) items is accepted, and authors should prefer parametrised items or item variants in checks (`content-authoring-standard.md` §G). A `legacy-check` sitting keeps the existing lesson behaviour (immediate feedback), because it never demonstrates a concept.
- An open sitting stays in progress, so the learner may leave and resume it with the same slots and seeds, after a reload as well. It stays open until it completes, is abandoned, or is replaced.

**Completing.** A sitting is complete when every slot has a first submission. `closeSitting` then evaluates it once, and the outcome is stored with it. Calling `closeSitting` on a sitting with unanswered slots, or `abandonSitting` (the learner chooses "Start again" or "Leave the check"), makes it `abandoned`.

**Eligible share** (sittings of kind `check` and `test-out`). For each concept c that the sitting's unit teaches:

- E(c) is the set of slots whose answered item has c among its `concepts`;
- a slot in E(c) is *correct* if its first submission is `ok` and did not use the final hint;
- share(c) = (number of correct slots in E(c)) / |E(c)|.

c is **demonstrated by this sitting** if:

1. |E(c)| ≥ 1;
2. share(c) ≥ `demonstratedMinShare`;
3. at least one correct slot in E(c) has `level` ≥ `requiredLevel(c)` (§9.5).

Unanswered slots cannot occur in a completed sitting. Slots that test other concepts do not affect c. **Evidence from different sittings is never combined:** each concept is judged within one completed sitting. Different concepts of the same unit may be demonstrated in different sittings.

**Abandoned sittings** are never evaluated. Their attempts stay as `unit` or `test-out` attempts on the item's primary concepts: they count towards *practised*, and a wrong option tagged with a misconception still sets *needs reinforcement*. They establish nothing else, and give no dependent evidence.

**Test-out sittings** are evaluated with the same rule, for every concept the unit teaches.

- If every concept is demonstrated by the sitting, the unit becomes `tested-out` and its concepts become demonstrated with `via: 'test-out'`.
- If only some are, those concepts become demonstrated (the evidence is equivalent), and the unit's status is unchanged.
- A failed test-out changes nothing else. The learner can take the unit normally.

**Extension-check sittings** are evaluated with the same rule, for every concept in `extension.teaches`. They never change the unit's status.

**Legacy-check sittings** are evaluated by the legacy rule (§9.7): the legacy unit is complete if every slot's first submission is correct. They never demonstrate a concept (§9.4.3).

*As implemented in milestone 2.6.* The lesson page keeps its immediate feedback. Reopening a lesson clears the answers it showed, so a new sitting starts with unmarked questions (maintainer decision, 2026-12-14). The first answer after the learner opens a lesson starts its `legacy-check` sitting, which abandons an open one of the same unit. Every answer is judged by `TrussAssessment.check` and recorded by `recordAttempt`: the first submission of a question fills its slot, and a retry after the feedback is a later submission (`first: false`). When every question has an answer, `closeSitting` closes the sitting by the legacy rule. Answers after that, in the same opening, are shown but not recorded again. The outcome does not set the unit status until 2.8 applies the rule.

**Sitting record** (stored in progress, §10.2, under its id as the key; the id is not repeated inside the record):

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `unit` | R | unit id | — |
| `kind` | R | one of `'check'`, `'test-out'`, `'extension-check'`, `'legacy-check'` | — |
| `status` | R | one of `'open'`, `'completed'`, `'abandoned'` | Moves only from `open` to one of the others |
| `startedAt` | R | number (epoch ms) | — |
| `closedAt` | R | number or `null` | `null` while open |
| `seed` | R | integer | The sitting seed |
| `slots` | R | `[{ item, alt, seed, answered, ok, finalHint, level, hints, signature, misconception }]` | `alt` is `null` when there is no phone alternative. `answered` is `null` until the first submission, then the id of the item answered (`item` or `alt`); `ok`, `finalHint` and `level` are that submission's verdict, hint use and item level, and `hints`, `signature` and `misconception` its hint count and matched signature or misconception tag (all `null` until answered; the last three added in revision 7 for the dependent evidence of §9.4.3). Evaluation uses only these fields |
| `outcome` | R if `completed` | `{ demonstrated: id[], passed: boolean }` | `demonstrated` lists the concepts demonstrated by this sitting. `passed` is true when every concept was demonstrated (`check`, `test-out`, `extension-check`), or when every slot was correct (`legacy-check`) |

Trimming: every open sitting is kept, plus the most recent `maxClosedSittingsKept` closed sittings per unit and kind (default 1). Attempts keep their `sittingId` after their sitting record is trimmed, and the counters prevent reuse.

#### 9.4.2 Attempt record

An answer to an item is recorded once per concept that it gives evidence to (§9.4.3). Each record is stored under that concept (§10.2):

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `item` | R | item id | The item actually answered (a slot's `item` or `alt`) |
| `sittingId` | R | string or `null` | The sitting, or `null` outside sittings |
| `at` | R | number (epoch ms) | Supplied by the UI clock (`now`) |
| `seed` | R | integer or `null` | In a sitting, the slot seed. Outside a sitting, for a generated item, the presentation seed of the instance the learner saw (required); for a static item, `null` or the seed the page used to order its options. Merged v1 facts: `null`. *(Maintainer decision on review E2 of milestone 2.4, 2026-12-07; see "Presentation seeds" below.)* |
| `ok` | R | boolean | The verdict. For a signed numeric item, `ok` needs both size and sign |
| `first` | R | boolean | In a sitting: the first submission for the slot. Outside a sitting: the first submission of this item instance (same item and seed). Merged v1 facts: `false` |
| `hints` | R | integer ≥ 0 | Hints shown before the submission |
| `finalHint` | R | boolean | The last hint level was shown |
| `level` | R | integer 1–4 | Copied from the item when answered, so later content corrections do not reinterpret old evidence |
| `via` | R | one of `'unit'`, `'test-out'`, `'review'`, `'dependent'`, `'practice'`, `'prediction'`, `'legacy'`, `'v1'` | The evidence source (table in §9.4.4) |
| `signature` | O | string | The matched signature id |
| `misconception` | O | id | The misconception tag of the chosen option or matched signature |

**Presentation seeds** (maintainer decision on review E2 of milestone 2.4, 2026-12-07).

- A generated item answered outside a sitting keeps the seed of the instance the learner saw; `recordAttempt` refuses it without one. Answers in a sitting use the slot seed.
- The item id and the seed reproduce the instance exactly: the generator (`rng`, mulberry32) is pinned by a test, and a change of an item's meaning creates a new item id (roadmap gate 3), so no separate generator version is stored. A recorded attempt keeps its own verdict and level, and is never re-judged by regenerating the item.
- A static (non-generated) item needs no seed. Outside a sitting, `first` is the first submission of the instance (item, seed). For a static review without a seed it is decided per review round: the answer is first when the concept is due for review at that time, or when the item was not reviewed since the concept's last review. An immediate retry after feedback is therefore a repeat, and the same static item in a later round counts.

Example record (valid JavaScript):

```js
const attempt = { item: 'M4.q5', sittingId: 'M4:check:1', at: 1764547200000, seed: 17, ok: true, first: true,
                  hints: 0, finalHint: false, level: 3, via: 'unit' };
```

#### 9.4.3 Attribution: primary concepts, `uses` and signatures

For one submission of item i, `recordAttempt` writes records as follows. Only item metadata (`concepts`, `uses`, signature and option tags) decides attribution. A concept that is merely mentioned in a prompt, or appears in the text, receives no evidence.

1. **Primary concepts.** Every concept in `i.concepts` gets a record with the submission's source as `via`: `unit` (a `check` or `extension-check` sitting), `test-out`, `legacy`, `review`, `practice` or `prediction`.
2. **Prerequisite concepts (`uses`).** Only for a submission in a `check` or `test-out` sitting, and evaluated when the sitting completes (`closeSitting`). For each concept c in `i.uses`, a record with `via: 'dependent'` is written:
   - if the slot's first submission is correct, without the final hint, then `ok: true`;
   - if it is wrong and a matched signature or the chosen option names c (as `concept`, or through a misconception of c), then `ok: false`, with `signature` or `misconception` set;
   - otherwise (a wrong answer whose cause is not identified), no record: an unrecognised error is attributed to the primary concepts only (blueprint §10.2).

   Later submissions in the sitting, submissions in abandoned sittings, and items outside sittings give `uses` concepts nothing.
3. **Signatures and misconception tags** on a primary concept add the `signature` or `misconception` field to that concept's record. A signature may name only a concept in `i.concepts` or `i.uses` (lint).

**What dependent evidence may do.** Three effects are kept apart:

1. **Initial demonstration** comes only from the sitting rule of §9.4.1, on the primary concepts of the unit that teaches the concept (`via` `unit` or `test-out`). A `dependent` record never makes a concept demonstrated, however many there are. For a concept that is not yet demonstrated, a correct dependent record counts towards *practised* only.
2. **Reinforcing evidence** is a correct `dependent` or `review` record on a concept that is already demonstrated or mastered. It counts towards clearing *needs reinforcement* (`clearAfterCorrect` consecutive correct records), and it is shown in the concept's history. Before the mastery delay has passed, it does not make the concept mastered.
3. **Mastery-eligible evidence** is reinforcing evidence recorded at least `masteryMinDelayDays` after `demonstratedAt`. One such record makes a demonstrated concept *mastered* (§9.5).

A wrong `dependent` record, which exists only when attributed by a signature or tag, counts as a failure towards `reinforceAfterFailures` for a demonstrated or mastered concept.

#### 9.4.4 Evidence sources, and what each may establish

`recordAttempt` and `closeSitting` enforce this table. `test/assessment.test.js` has a named check per row showing that the source cannot reach a state it is not allowed to reach.

| `via` | Recorded from | Counts towards *practised* | Can establish *demonstrated* | Can establish *mastered* or clear *needs reinforcement* | Can set *needs reinforcement* |
|---|---|---|---|---|---|
| `unit` | A `check` sitting of the unit that **teaches** the concept (primary concepts) | yes | **yes**, by the sitting rule (§9.4.1), in a completed sitting only | no (the same sitting is not later evidence) | yes (tagged misconception) |
| `test-out` | A `test-out` sitting of that unit (primary concepts) | yes | **yes** (recorded as tested out), in a completed sitting only | no | yes |
| `review` | A spaced-review item on the concept (primary) | yes | no | **yes**: it clears the flag, and makes the concept mastered at least `masteryMinDelayDays` after `demonstratedAt` | yes |
| `dependent` | A completed `check` or `test-out` sitting of a later unit whose item lists the concept in `uses` (§9.4.3) | yes | no | **yes**, by the same rules as `review` | yes (failures attributed by a signature or tag only) |
| `practice` | Practice items and model tasks outside a sitting | yes | no | no | yes (tagged misconception only) |
| `prediction` | A committed prediction (it measures prior belief) | yes | no | no | no |
| `legacy` | A v2-era answer or challenge in a legacy unit L1–L6 (`legacy-check` sittings included) | yes, on the item's tagged concepts only | no | no | no |
| `v1` | A fact merged from `trusslab.learn.v1` (§10.4) | yes, on the tagged concepts only | no | no | no |

- Concept tags of legacy quiz items and challenges are assigned per item in milestone 2.6 (`legacy.itemTags`, §4.2), by what each one actually tests, and checked in that milestone's engineering review. A legacy unit's `covers` list is never used to attribute evidence.
- *(Milestone 2.6, review E1.)* A quiz item of a legacy unit (`L<n>.q<k>`) is recorded only with `via: 'legacy'`: `recordAttempt` refuses any other source for it, inside or outside a sitting, and `reviewSet` never selects it (§9.6). So a fixed lesson question can never become the review answer that clears *needs reinforcement* or masters a concept once its reserved concept is registered.
- A model task inside a sitting and its `phoneAlternative` fill one slot (SP7). Either route can complete the check.

### 9.5 Mastery transitions (DEC-08 adopted; thresholds DEC-10 provisional)

```js
const DEFAULT_CONFIG = Object.freeze({
  profile: 'provisional-2026-11',
  practisedMinAttempts: 3,               // DEC-10
  demonstratedMinShare: 0.8,             // DEC-10
  demonstratedMinLevel: 3,               // DEC-10: at least one correct slot of this level or higher (see requiredLevel)
  masteryMinDelayDays: 3,                // blueprint §10.1 (not separately decided; provisional with DEC-10)
  reviewIntervalsDays: [1, 3, 7, 21],    // DEC-10
  reinforceAfterFailures: 2,
  clearAfterCorrect: 2,
  maxAttemptsKept: 8,
  maxClosedSittingsKept: 1,              // per unit and sitting kind (§9.4.1)
  numericRel: 0.01, numericAbsShare: 0.001,
});
```

Every value is a configuration value, never a constant in the rules. The tests pass overrides to show that each threshold is used (roadmap 2.4). DEC-10's values are provisional: they are starting values to be revisited with pilot evidence (roadmap 7.2), not established thresholds.

`requiredLevel(c) = min(demonstratedMinLevel, highest level of an objective for c in the unit that teaches it)`, so a recognition-level concept is not held to a multi-step item.

State per concept, recomputed by `recordAttempt` and `closeSitting`, and stored with milestone timestamps (§10.2):

| From | To | Rule |
|---|---|---|
| not started | introduced | The UI reports that the section teaching the concept was opened (`recordIntroduced`), or a legacy unit that `covers` it is `complete` or `completed-v1` |
| introduced | practised | At least `practisedMinAttempts` scored records on the concept, from any source (any result). Informational: practised is **not** required before demonstration |
| any state below demonstrated | demonstrated | A completed `check` or `test-out` sitting of the unit that teaches the concept (or an `extension-check` sitting, for an extension concept) demonstrates it (§9.4.1). Sets `demonstratedAt` and `demonstratedIn` (the sitting id), and starts the review schedule |
| demonstrated | mastered | One mastery-eligible record (§9.4.3): a correct `review` or `dependent` record, first submission, without the final hint, at least `masteryMinDelayDays` after `demonstratedAt`. Sets `masteredAt` |
| demonstrated or mastered | + needs reinforcement (flag) | `reinforceAfterFailures` failed `review` or `dependent` records in a row, or a wrong option or signature tagged with one of the concept's misconceptions (any source except `prediction`, `legacy` and `v1`). The flag is informational, not a penalty: it puts the concept into review. It is cleared by `clearAfterCorrect` consecutive correct `review` or `dependent` records |

**Stored run counters** (maintainer decision on review E3 of milestone 2.4, 2026-12-07; implemented in milestone 2.5). In 2.4 the two runs of the reinforcement rule are read from the kept attempts, which are shared by every source and trimmed to `maxAttemptsKept`, so many practice records between two review records can hide the earlier one. Milestone 2.5 stores the minimum instead, `ConceptProgress.runs = { fail, ok }`, updated by `recordAttempt` and `closeSitting` once per record they add, and never by reading, saving, normalising or merging:

- a *qualifying record* is a `review` or `dependent` record with `first: true` on a demonstrated or mastered concept, at or after `demonstratedAt`;
- `fail` counts the qualifying records with `ok: false` in a row; a correct qualifying record (with or without the final hint) resets it to 0;
- `ok` counts the qualifying records with `ok: true` and no final hint in a row; a failed qualifying record, a correct one with the final hint, or a misconception tag of the concept from a source that may set the flag (§9.4.4) resets it to 0;
- records of other sources neither count nor reset (apart from the misconception tag);
- a record without `runs` is given them once, derived from its kept attempts, by `normaliseProgressV2`. A record that has `runs` is never re-derived, so repeated loads, saves and merges cannot count a record twice. `v1` records do not qualify, so `mergeV1` never changes them;
- the counters are internal: they are never shown to learners, and are not a streak (blueprint §9.6).

2.5 adds migration, reload and boundary tests for the case of review E3: one correct review, seven practice answers, then a second correct review clears the flag.

States never move backwards: an earlier demonstration remains a fact. Reinforcement is a flag, not a downgrade. Nothing is locked behind mastery: later units open whatever the state (blueprint §10.4). **Changing thresholds** (a new profile after the pilot, DEC-10) applies to future transitions only. The profile id stored in progress records which rules produced past states.

### 9.6 Review scheduling

After demonstration, a concept is due at `lastReviewAt + reviewIntervalsDays[step]` days, with `lastReviewAt = demonstratedAt` and `step = 0` at first. Each review sets `lastReviewAt` to its own time, so intervals grow between reviews even when a learner returns late. *(The first Phase 0 text counted every interval from `demonstratedAt`, which put several due dates in the past after a late return; corrected after review.)*

- A correct review moves to the next step; a wrong one moves back one step (minimum 0).
- After the last step, the concept is reviewed only when flagged.
- A correct `dependent` record does not move the review step. It may make the concept mastered and clear the flag (§9.4.3).
- `dueReviews(progress, now, config)` lists due concepts. Every time is an explicit parameter, so the tests are deterministic.
- `reviewSet(...)` picks 3–6 items: due concepts first, then one item from a prerequisite of the unit the learner is studying, with no two items from the same unit in a row (interleaving).
- Review is offered, never forced (blueprint §10.3).

Tests: a late review, a wrong review, and the schedule after each, all with fixed timestamps.

### 9.7 Units: completion, skip, test-out (DEC-08)

| Unit status | Meaning |
|---|---|
| `not-started` | — |
| `in-progress` | Any concept it teaches is at least introduced |
| `complete` | **Curriculum unit:** every concept in its `teaches` (the base part) is at least demonstrated. Mastered is **not** required: concept mastery is separate and shown separately. The concepts of a split-tier `extension` are tracked per concept and shown as "Core extension", but never change completion, so a unit's completion is never reopened when its later part becomes ready. **Legacy unit:** it teaches no concepts of its own. It is complete when a `legacy-check` sitting is completed with every slot correct on its first submission (§9.4.1). 2.6 records the sittings, and 2.8 applies the rule. A passed challenge is additional `legacy` evidence, not a requirement: four of the five legacy challenges edit the model, so requiring them would make L1 and L3–L5 impossible to complete on phones (SP7). Legacy completion records `legacy` practice evidence on the items' tagged concepts, and marks the `covers` concepts introduced. It never demonstrates a concept (§9.4.4) |
| `completed-v1` | Self-declared completion. It is either imported (the learner marked the lesson complete in a version 1 copy), or recorded by the existing Mark as complete button between milestones 2.6 and 2.8, while that button still exists (removed in 2.8; a passed legacy check then upgrades it to `complete`). Shown as "Marked complete (self-declared)", and never counted as evidence-based completion (DEC-08). The button never records `complete`, and 2.8 removes it |
| `tested-out` | A completed `test-out` sitting demonstrated every concept the unit teaches (§9.4.1). Those concepts are demonstrated with `via: 'test-out'` |
| `skipped` | The learner chose to skip. No concept state changes, and the course map shows the unit as skipped, never as complete. Skipping is always allowed and can be undone by starting the unit |

Prerequisite reminders (blueprint §10.4) use `unitStatus`. Nothing is locked.

**Retiring a legacy unit (SP3).**

- Retirement sets `status: 'retired'` with `supersededBy` (its `coversWith` units), and keeps everything in progress:
  - the unit's status entry (`complete` or `completed-v1`);
  - its aliases;
  - every attempt, and every sitting record not yet trimmed.
- Because attempts are stored per concept, the replacing units find the legacy practice evidence on their own concepts and show it ("practised in Lesson 4"). They still require their own check sitting for demonstration. Legacy evidence is never converted into demonstrated or mastered status.
- A test in each retirement milestone (3.6, 3.7, 3.8, 5.2) loads a progress record made before the retirement and checks that nothing in it is lost or reinterpreted:
  - statuses;
  - aliases (`predict:pratt`);
  - attempt counts;
  - concept states.

---

## 10. Persistence and backward compatibility

### 10.1 Keys (DEC-07 adopted)

| Key | Content | Written by |
|---|---|---|
| `trusslab.learn.v1` | Version 1 progress | Older TrussLab copies only. **Never written by the new version** (left untouched, DEC-07) |
| `trusslab.learn.v1.unreadable` | v1 single backup | Older copies only |
| `trusslab.learn.v2` | Version 2 progress | New version |
| `trusslab.learn.v2.unreadable`, `.2` … `.20` | Numbered backups of unreadable v2 text (DEC-07) | New version, via `TrussModel.backupUnreadable(storage, { backup: 'trusslab.learn.v2.unreadable' }, raw)`, which is reused: it never overwrites an existing different backup and verifies by reading back |
| `trusslab.smoke-test.learn.v2` (+ backups) | Smoke mode | Smoke mode only. Cleared at the start of a smoke run, like the v1 smoke key |

**Every future incompatible progress format gets a new key** (`learn.v3`, …). Within one key, a reader that finds `version` greater than it knows treats the data as **newer**: it does not parse it, back it up as unreadable, or write over it, and the Learn panel says "Your progress was saved by a newer TrussLab". This is the protection that the v1 reader lacks (it overwrites anything not equal to version 1, `lessons.js:316-345`), which is why v1 data must never be written under the v2 key, or vice versa.

### 10.2 Version 2 format

Example (valid JSON; an excerpt: `concepts` shows one concept and `sittings` one sitting. A complete record would also hold the O2 concepts demonstrated with `via: 'test-out'`, and the `O2:test-out:1` and `L4:legacy-check:1` sitting records):

```json
{
  "format": "trusslab-learn-progress",
  "version": 2,
  "thresholdsProfile": "provisional-2026-11",
  "units": {
    "F5": { "status": "complete", "since": 1764550000000 },
    "F6": { "status": "in-progress", "since": 1764633600000 },
    "O2": { "status": "tested-out", "since": 1764460800000 },
    "L4": { "status": "complete", "since": 1764374400000 }
  },
  "concepts": {
    "force": {
      "state": "demonstrated", "reinforce": false,
      "introducedAt": 1764547200000, "demonstratedAt": 1764550000000, "demonstratedIn": "F5:check:1", "masteredAt": null,
      "review": { "step": 0, "lastReviewAt": 1764550000000, "due": 1764636400000 },
      "attempts": [
        { "item": "F5.q4", "sittingId": "F5:check:1", "at": 1764549000000, "seed": 3, "ok": true, "first": true, "hints": 0, "finalHint": false, "level": 2, "via": "unit" },
        { "item": "F5.q6", "sittingId": "F5:check:1", "at": 1764549500000, "seed": 9, "ok": true, "first": true, "hints": 0, "finalHint": false, "level": 3, "via": "unit" }
      ]
    }
  },
  "sittings": {
    "F5:check:1": { "unit": "F5", "kind": "check", "status": "completed", "startedAt": 1764548800000, "closedAt": 1764550000000, "seed": 1764548800,
                    "slots": [{ "item": "F5.q4", "alt": null, "seed": 3, "answered": "F5.q4", "ok": true, "finalHint": false, "level": 2 }, { "item": "F5.q5", "alt": null, "seed": 4, "answered": "F5.q5", "ok": true, "finalHint": false, "level": 2 },
                              { "item": "F5.q6", "alt": null, "seed": 9, "answered": "F5.q6", "ok": true, "finalHint": false, "level": 3 }, { "item": "F5.q7", "alt": null, "seed": 12, "answered": "F5.q7", "ok": false, "finalHint": false, "level": 1 }],
                    "outcome": { "demonstrated": ["force", "newton-unit", "line-of-action", "contact-force"], "passed": true } }
  },
  "sittingCounters": { "F5:check": 1, "O2:test-out": 1, "L4:legacy-check": 1 },
  "current": { "unit": "F6", "section": 3 },
  "aliases": { "challenge:stress-limit": true, "predict:pratt": true },
  "legacy": {
    "v1": { "mergedAt": 1764546000000, "completed": ["trusses", "axial"], "exercises": ["quiz:axial:0", "predict:pratt"], "challenges": ["stress-limit"] }
  }
}
```

**Top-level fields.**

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `format` | R | `"trusslab-learn-progress"` | Anything else is unreadable (§10.3) |
| `version` | R | `2` | A larger number is "newer" (§10.1) |
| `thresholdsProfile` | R | string | The `DEFAULT_CONFIG.profile` that produced the stored states (DEC-10) |
| `units` | R | `{ [unitId]: { status, since } }` | `status` is a §9.7 unit status. `since` is the epoch ms of the last status change |
| `concepts` | R | `{ [conceptId]: ConceptProgress }` | Below |
| `sittings` | R | `{ [sittingId]: Sitting }` | The sitting records of §9.4.1, trimmed as stated there |
| `sittingCounters` | R | `{ ['<unit>:<kind>']: integer }` | The last sitting number used. Never decreases |
| `current` | O | `{ unit, section }` | The learner's position. `section` is an index into the unit's sections, used only for navigation. A content correction that moves sections only moves the reopening position |
| `aliases` | R | `{ [alias]: true }` | Legacy exercise and challenge ids that remain satisfied (`predict:pratt`) |
| `legacy` | R | `{ v1: { mergedAt, completed, exercises, challenges } }` | The v1 facts already merged (§10.4) |

**ConceptProgress.**

| Field | Req | Type | Purpose and validation |
|---|---|---|---|
| `state` | R | one of `'not-started'`, `'introduced'`, `'practised'`, `'demonstrated'`, `'mastered'` | §9.5. Never moves backwards |
| `reinforce` | R | boolean | The *needs reinforcement* flag (§9.5) |
| `introducedAt`, `demonstratedAt`, `masteredAt` | R | number or `null` | Milestone timestamps. They keep facts that trimmed attempts no longer show |
| `demonstratedIn` | R once demonstrated | string | The id of the `check`, `test-out` or `extension-check` sitting that demonstrated the concept. No other source can set it |
| `review` | R once demonstrated | `{ step, lastReviewAt, due }` | §9.6 |
| `attempts` | R | Attempt[] (§9.4.2) | The most recent `maxAttemptsKept` records, oldest first |
| `runs` | R from milestone 2.5 | `{ fail, ok }`, integers ≥ 0 | The stored reinforcement run counters of §9.5 (review E3). A record written before 2.5 has none; it is given them once (`normaliseProgressV2` with a curriculum, or the next record added). Internal: never shown to learners |

Times are epoch milliseconds, supplied by the UI clock (DOM-free code receives `now`).

**Size budget** (revised twice in revision 4, after the regression review). Measured on the example shapes: an attempt is about 145 bytes of JSON with its optional fields absent, and up to about 200 with `signature` and `misconception`; a concept entry adds about 220; a closed sitting with six slots and their verdicts is about 650. An answer is stored once per primary concept and once per attributed `uses` concept, which the per-concept count already reflects. At full use, about 150 concepts × (8 × 200 + 220) ≈ 270 KB, plus about 100 kept sittings × 650 ≈ 65 KB, gives ≈ 340 KB. This is acceptable within the browser's per-origin storage, which is typically about 5 MB and is shared with the much smaller session. Milestone 2.5 measures a fully populated synthetic record built with every optional field present, and fails its test above **512 KB**. *(Phase 0 estimates: 140 KB with a 200 KB limit before sittings existed; then 195 KB with 256 KB, which understated the record shapes.)*

*Measured in milestone 2.5 (the estimate above understated the record shapes again; corrected after the readiness audit of 2026-12-13).* The limit is 512 KiB = **524,288 bytes** of UTF-8 (`TrussLessons.PROGRESS_V2_MAX_BYTES`). The full-use test record (`test/lessons.test.js`, "Progress v2: size budget": 150 concepts × 8 attempts, 100 closed sittings × 6 slots, 76 units, every optional field present) is **490,346 bytes**, leaving **33,942 bytes (6.5 %)** of headroom, not the about 50 % estimated here before. Filled in completely, a concept entry costs about 2,240 bytes and a closed sitting about 1,470 (not about 1,820 and 650). The other figures, measured with the test's record shapes and `normaliseProgressV2`:

| Configuration | Serialised size | Against the limit |
|---|---|---|
| The test record without the optional `signature` and `misconception` fields | 337,583 bytes | 64.4 % |
| 150 concepts, 152 closed sittings (a check and a test-out for each of 76 units), every optional field | 565,952 bytes | over by 41,664 bytes |
| 200 concepts, 100 closed sittings, every optional field | 601,101 bytes | over by 76,813 bytes |

Neither 150 concepts nor 100 sittings is a hard bound. The concept count of the complete curriculum is still an estimate, and sittings are trimmed per unit and kind (§9.4.1: every open sitting, plus `maxClosedSittingsKept` closed ones), so 76 units can hold more than 100. **Long-term capacity is therefore not yet proven for the complete 76-unit curriculum.** It is adequate for Phase 2: until milestone 2.6 nothing is written to `trusslab.learn.v2` in normal use, and the slice has three draft units. The numbered backups (up to 20, each as large as the text it keeps; the limit is not applied to them) are not counted towards it, and the browser's own quota (shared with saved sessions and their backups and, in Chrome, with every `file://` page, §10.5) has not been measured.

**Capacity requirement before Phase 3** (maintainer decision, 2026-12-13). The 512 KiB limit stays; a record above it is refused, never truncated. Before Phase 3 begins, evaluate realistic long-term storage capacity for the complete curriculum and put the result to the maintainer, considering at least: bounded history (what each record type keeps, and limits that hold for every unit and sitting kind), a compact representation (for example, shorter keys or values, or optional fields stored only when present), and browser quota (the per-origin quota of Chrome, Safari and Firefox, how each counts string length, and the space taken by backups and sessions). Whatever is chosen must never silently truncate or discard learner progress: any reduction of stored history is a specified, tested rule that keeps every fact a state or status depends on (the milestone timestamps, `runs`, `demonstratedIn`, the sitting counters).

### 10.3 Reading and writing

**Reading** (`loadProgressV2`), checked in this order:

1. A read that throws → `{ ok: false, readFailed: true }`. Nothing is written until reload, exactly as for sessions.
2. Missing → an empty v2 record (then the v1 merge, §10.4).
3. Unparseable, or not `format: 'trusslab-learn-progress'` → back it up with numbered backups, start empty. If the backup fails, keep `corrupt` and refuse writes until a backup succeeds (same rule as `saveStoredSession`).
4. `version` > 2 → the "newer" state (no writes).
5. Otherwise `normaliseProgressV2`: unknown unit, concept or item ids are kept but ignored for display. They are not dropped, so a later curriculum that knows them can use them. **Unknown fields at any level are preserved unchanged**, so a newer compatible version-2 writer never loses data through an older version-2 copy sharing the origin. Any change that an older v2 reader could not preserve correctly bumps `version` (and the key, §10.1). Malformed entries of known fields are dropped with a count. Test: a record with an unknown field round-trips byte-equal through read and write.

**Writing** (`saveProgressV2`):

1. Refuse if read-failed, newer, or corrupt-not-backed-up.
2. `text = JSON.stringify(normalised)`.
3. `setItem`.
4. Read it back: the text must be equal.
5. Parse and normalise again; the result must serialise identically.

Concurrent tabs on one origin are not coordinated: each writes its own normalised record, and the later write wins (a known limitation, outside Phase 2's scope; R6 of the revision 4 review). A failure returns `{ saved: false, stage, error }`, and the UI shows a persistent note, as `#sbSave` does for sessions. Writes are debounced (400 ms, as for sessions) and flushed when the page is hidden.

**Decisions of milestone 2.5** (each keeps the last good data; all six approved by the maintainer on 2026-12-13, after the readiness audit):

- A stored record whose normalisation drops malformed entries is backed up (numbered) when it is read and normalised, as unreadable text is: at start-up, so before anything can write over it. Reading the same text again uses the same backup and adds none. If the backup fails, writes are refused until one succeeds.
- Just before writing, the key is read again. A newer record written since start-up (another tab) is refused. Unreadable text that appeared since start-up, or a record with malformed entries, is backed up first, and if that backup fails the write is refused. A valid v2 record of the same version from another tab is written over without a backup: the later write wins, and whatever that tab recorded since this page last read or wrote the key is lost. This is the known limitation above (R6); there is no coordination between tabs.
- When `setItem` throws or the verification fails, the last good text (as read at start-up, or last written) is written back and verified; if that fails too, it is copied to the numbered backups. The result's `kept` says where it is (`primary`, `backup`, `nothing-to-keep` or `not-kept`). Nothing restores a numbered backup automatically: that is recovery, a control of DEC-11.
- The serialised record is limited to 512 KiB (UTF-8 bytes), the budget of §10.2; a larger record is refused before anything is written, and nothing is truncated. The measured headroom and the capacity requirement before Phase 3 are in §10.2.
- The v2 functions never call `removeItem`, and accept no key but the two v2 keys.
- `mergeV1` absorbs a fact only when the curriculum holds the legacy unit that owns it (`legacy.lessonId`, `legacy.aliases`, registered in milestone 2.6). Until then the fact stays pending and nothing is recorded as merged, so registering L1–L6 in 2.6 merges every earlier v1 fact then. Evidence of a v1 exercise or challenge uses its v1 id (`quiz:axial:0`, `challenge:stress-limit`) as the attempt's `item`, and `legacy.itemTags` keyed by that id.

### 10.4 Migration from v1, and rollback

- **Merge, not convert.** At every start-up, after reading both keys, `mergeV1(v2, v1, curriculum, now)` adds v1 facts that the v2 record has not yet absorbed. It records them under `legacy.v1`, so the merge is **idempotent**.

  | v1 fact | Effect on v2 |
  |---|---|
  | Completed lesson | If the legacy unit has no status yet, or is `in-progress`, it gets the status `completed-v1`. The merge never replaces `complete`, `tested-out`, `skipped` or `retired` with `completed-v1` (revision 4): an evidence-based status is never downgraded by an older self-declared one. Otherwise the legacy unit (L1–L6) gets the status `completed-v1` (not `complete`: v1 completion was self-declared, DEC-08), and the concepts it covers become **introduced** |
  | `quiz:<lesson>:<k>` exercise | A practice attempt on that quiz item's tagged concepts (`via: 'v1'`, level 1, `first: false`, `at` = the merge time, because v1 stores no times). It never counts towards demonstration or mastery: v1 recorded a correct click after any number of wrong ones (E5) |
  | `predict:<example>` exercise | Kept in `aliases` (`predict:pratt` satisfies lesson 2's challenge) and recorded as `v1` practice evidence on the prediction's tagged concepts |
  | Passed challenge | Kept in `aliases` and recorded as `v1` practice evidence, only on the concepts the challenge's criteria test (§9.4) |

- **v1 read failures:**
  - if reading `trusslab.learn.v1` throws, the merge does nothing, records nothing as merged, and is retried at the next start-up;
  - if v1 text is unreadable (not version 1), it is left untouched: never backed up, rewritten or deleted by the new code, which never calls the v1 `saveProgress`. The merge is retried at each start-up; nothing is recorded as merged for it;
  - only facts actually read are recorded in `legacy.v1`, so a later successful read still adds everything.

  Tests in milestone 2.5: "v1 read throws", "v1 unreadable", "v1 readable after an earlier failure".
- **Rollback** (the learner opens an older TrussLab):
  - the older copy reads and writes `learn.v1` only, and never sees `learn.v2`;
  - nothing it does can damage v2;
  - when the learner returns, the merge adds only the *new* v1 facts.
- **The v1 reader never touches v2 data, and v1 is never written after 2.6** (revision 3).
  - The kept v1 functions (`loadProgress`, `saveProgress`) are called only with `PROGRESS_KEYS`, the v1 keys. The v2 functions are called only with `PROGRESS_V2_KEYS`.
  - The new code never calls the v1 `saveProgress`. The one exception is the existing lesson UI between milestones 2.5 and 2.6: until 2.6 moves lesson evidence to v2, it keeps writing v1 exactly as today, and the merge absorbs those facts at the next start-up.
  - Milestone 2.6 adds a storage spy test: after 2.6 no code path calls `setItem` on a v1 key, and no v1 function is ever given a v2 key.
  - Older TrussLab copies read only `trusslab.learn.v1`, so they cannot see v2 data, let alone treat it as writable v1 data.
- **The v1 key is never deleted or rewritten** by the new version (DEC-07). There is no "migration complete, remove v1" step. That would be unsafe while older copies may still be in use, and the v1 record is small.
- **Smoke mode:** the smoke test checks that `trusslab.learn.v1`, `trusslab.learn.v2` and all their backups are unchanged after a run.

### 10.5 DEC-11: progress export, reset and recovery (outstanding; evaluation)

| Control | Value to learners | Implementation sketch | Risks |
|---|---|---|---|
| Export | A backup, and moving to another browser or computer (localStorage is per browser and per origin) | A download of the normalised v2 JSON through the existing `download()` helper | The file reveals learning history (what was studied and when). It is low sensitivity, but it is personal data the learner may share unknowingly. Say so next to the button |
| Import | Without it, export is only an archive | File picker → `normaliseProgressV2` → back up the current progress (numbered), then replace. Never merge silently | A malformed or hostile file: normalisation drops unknown structures. Text is never rendered as HTML (content is escaped) |
| Reset | A fresh start, or a shared computer | Confirmation, then copy the current text to `trusslab.learn.v2.reset` (numbered like the backups), then write an empty record | Accidental reset. Mitigation: "Undo reset" for the session, plus the stored reset copy, restorable from the same menu until the next reset |
| Recovery | Undo a mistaken reset or import | Restore from `.reset` or the latest pre-import backup, with verification | Several copies use storage space (bounded at 20, as for sessions) |

**Privacy facts.**

- Progress never leaves the device unless the learner exports it. There is no network.
- In Chromium browsers, pages opened from `file://` may share one storage origin, so another local HTML page could read the progress. *Checked in milestone 2.5 (2026-12-08, `docs/development/local-testing.md`):* Chrome 158 shares one storage area between all `file://` pages; Firefox 158 keeps it per file (a moved or renamed copy starts with no progress, and the old data stays under the old path); Safari: **NOT TESTED** (the maintainer accepted this gap on 2026-12-13; nothing about Safari's behaviour is claimed). Progress contains no names or answers in free text, only item ids, results and times.

**Recommendation:** approve export, import and reset with recovery together, as one later milestone (roadmap C1). Export without import adds little, and reset without recovery is unsafe. **Status: outstanding.** Until it is approved, the v2 format must simply not preclude these controls (it does not), and no UI for them is built.

---

## 11. User interface and accessibility

### 11.1 Placement in the existing shell

- **Learn workspace, left panel:** course map, unit pages, glossary, review. A unit page replaces the panel content, with "← Course" navigation (the existing `learnHead` pattern).
- **Canvas:** shows the active sandbox during structural experiments, or the project. Physics experiments render as SVG inside the unit page (as the free-body diagram does today), so they work in every layout and on phones.
- **Analyze and Design are unchanged.** They always show the project (I7). Design-workspace teaching links ("Learn about combinations: D6") open the unit in Learn.
- **Educational state** (progress, sandboxes, unit position) is never part of the model, the session or exports, apart from the experiment label on exports from a sandbox (§8.6).

### 11.2 Curriculum navigation (course map)

- **A list, not a graph canvas:** domains as headings, units as rows with title, tier badge and status as text ("Complete", "In progress", "Tested out", "Skipped", "Not started"). Icons are only an addition to the text.
- **"Next for you"** (`TrussCurriculum.recommendNext`), and "Due for review (about 5 min)" when reviews are due.
- **Planned and draft units** (`status: 'planned'` or `'draft'`) are not shown to learners (SP8 as revised in revision 3). A domain with no ready units shows "Coming later". Smoke mode can open a `draft` unit through the adapter, for the vertical-slice tests (§12.4).
- **Legacy lessons L1–L6** appear under "Lessons" until retired (SP3).

### 11.3 Unit pages

Sections are rendered in the archetype's order (§4.2). Each section kind has one renderer:

- prediction gate;
- experiment host (physics SVG, or "Open the experiment" for structural sandboxes);
- equation card (collapsible derivation);
- worked steps (q-tokens formatted by the existing `qShow`/`qSI`);
- item renderer per type;
- misconception block (the existing style).

The unit check is visually separate. Mastery state is shown per concept on completion ("Demonstrated: force components. Review in 1 day").

### 11.4 Prediction gate

A generalisation of `resultsHidden()`. While a predict section of the visible context is open and not yet committed:

- `R()` returns null for that context (structural);
- physics scenes render without values (physics).

After the reveal, the explanation references the recorded prediction.

### 11.5 Glossary interactions

- A term link is a `button` with `aria-expanded`. The popover has `role="dialog"`, an accessible name, Esc to close, and focus returned to the link.
- The full glossary view has a search box with a results list (`aria-live="polite"` count) and filters for domain and "terms I have met".

### 11.6 Phones (DEC-06 adopted)

**Allowed on phones** (no model edits):

- reading units and the course map;
- the glossary;
- answering items of every type except model tasks;
- physics experiments;
- predictions in structural sandboxes;
- viewing and inspecting sandboxes;
- review;
- recording progress.

**Refused** by the existing `refuseViewOnly()`: every structural edit in any context, the project or a sandbox (I5). Model-task items show "Needs a tablet or computer: this step edits a structure". A unit check must offer a non-editing route (`phoneAlternative`, SP7), so phone learners can complete units. Model tasks then add evidence but are never the only route.

**Settings and parameters (revision 3, verified in `index.html` and `script.js`):**

- λ and the target SF sit outside `fieldset.edit` (`index.html:100-111`), so phones can already change them. D-X2 therefore works on phones today.
- Opening an example is allowed on phones, because "opening is viewing" (`refuseViewOnlyExample`, `script.js:4217`).
- SP11 applies the same reasoning to an experiment's declared parameter controls (§4.2 `params`): they rebuild only the sandbox, from the experiment's own definition.
- SP11 is approved. Its defined fallback: if a milestone cannot implement parameter controls safely, phone learners see each structural experiment in its initial state (view, inspect, predict), and every unit stays completable through SP7.

**Phone routes for the MVP units (checked in revision 3).** Each step in this table needs a structural edit on a larger screen. The phone route reads the same solver result, so the unit stays completable (SP7):

| Unit | Step that edits a structure | Phone route |
|---|---|---|
| S6, A3 | S-X2 "Brace the panel" (model task S6.q5) | S6.q4: choose which of the drawn members makes the panel stable; each option's verdict comes from the solver on a pre-built variant |
| A5, S6 | S-X7 "Which members matter?" (delete a member) | Choice items over pre-built variants (member removed), with the solver's verdict (mechanism, or redistributed forces) |
| M5 | M-X5 bar angles (node positions) | SP11 parameter control (the angle); otherwise numeric items on the default geometry |
| A2 | M-X8 loaded node | SP11 parameter control (the node); otherwise numeric reaction items for each listed position, solved by the solver |
| B4, B5 | B-X2 material; B-X3 doubling A, L or E | SP11 parameter controls; otherwise prediction and numeric items on the listed variants |
| D10 | The reused lesson 4 challenge (\|σ\| ≤ 50 MPa by changing the section) | A numeric item for the required area A ≥ SF·\|N\|/σ_y, and a choice of the lightest adequate catalogue section, checked with `TrussDesign.candidateFailure` on the solver's N without changing the model. This is exact only because the models used (the A-frame here, the Pratt example in the capstone) are determinate and have no self-weight case, so N does not depend on the section. Any other model must re-analyse with the candidate section (`sizeSections` or `checkDesign`; `design-conventions.md` §4) |
| MVP capstone | Sizing the governing member from a catalogue | The same choice item as D10. The other capstone steps (reactions, joints, the yield and buckling check) are numeric items |

The lint (§12.1) fails a `ready` unit whose check has a model task without a `phoneAlternative`.

### 11.7 Accessibility and responsiveness

- **Keyboard:**
  - every control is a native control or has a role, name and state;
  - experiment sliders are `input type="range"` with a numeric field beside them;
  - diagram items (FBD builder) offer keyboard placement (choose body, force type and direction from lists) as well as pointer placement.
- **Screen readers:**
  - every SVG has `<title>` and `<desc>` from the scene `description`;
  - results of an experiment change are announced through a polite live region;
  - item feedback is announced.
- **Reduced motion:** kinematics and mechanism animations become stepped or static (the existing `REDUCED_MOTION` handling).
- **Responsive:** the review widths of `trusslab-ui-design` (1440, 1280, 1024, 820, 390 px). Unit pages are a single column. Comparison thumbnails wrap.

### 11.7a As implemented in milestone 2.8 (option A)

- **Location.** DEC-04 is still outstanding, so the shell lives in `script.js` §19 (option A): views `unit`, `glossary` and `review` in `LEARN_VIEWS`, and the course map on the Learn home. There is no `learn-ui.js` and no `TrussLearnUI`. Every judgement comes from `TrussAssessment` (`generate`, `optionOrder`, `prompt`, `check`, `recordAttempt`, `startSitting`, `closeSitting`, `abandonSitting`, `skip`, `sittingView`, `unitStatus`, `conceptState`, `dueReviews`, `reviewSet`). Every write goes through `updateLearnV2` → `TrussLessons.saveProgressV2`.
- **Course map.** "Next for you" comes from `recommendNext`. Active legacy units rank first, so the recommendation is offered as the lesson. Then come "Due for review", the glossary, and the eight domains. While no domain has a unit to open, the outline is one collapsed disclosure, so the activities and lessons stay in view. Smoke mode can admit drafts (`TrussLabTest.setCourseDrafts`, `openUnit(id, { allowDraft })`).
- **Unit pages.** There is one renderer per section kind. `explain` renders both texts in both modes: Guided shows `plain` and collapses `formal`, Technical the reverse (VS4). Opening a unit marks its taught concepts introduced. The prediction gate covers physics experiments: values and the scene description appear only once the prediction is committed (recorded with `via: 'prediction'`), and the reveal refers to the recorded choice. The structural gate of §11.4 (`R()` returning null for a sandbox) is not needed by the slice and is left to the milestone that first authors a structural prediction.
- **Checks.** The check offers Start, Resume (an open sitting is shown), Start again, Leave and Test out. There is no feedback until every slot is answered. The outcome is shown per concept ("Demonstrated: …. Review in 1 day").
- **Glossary.** A term link is a button with `aria-expanded`. Its popover has `role="dialog"` and Esc closes it, returning the focus to the link. The glossary view has a search box with a polite live count, and "Terms I have met".
- **Structural experiments** of the registry (F1's connection step, **F-X9 "One bar in TrussLab"**, the next free id of domain F; parameter: the section area, 100, 400 or 1000 mm²) run in sandboxes through `EXPERIMENTS`.
- **Legacy units.** "Mark as complete" is removed. `TrussAssessment.closeSitting` applies the legacy rule of §9.7: a passed `legacy-check` sitting sets `complete` (replacing a missing status, `in-progress`, `skipped` and `completed-v1`) and introduces `covers`. Challenges never complete a lesson.
- **Phones.** In the Learn workspace the Learn panel comes directly after the canvas.

### 11.8 If DEC-04 option C is not approved

The same views are built inside `script.js` §19, registered through `LEARN_VIEWS`, using the same page functions directly. Nothing in this section depends on the file location.

---

## 12. Testing architecture

### 12.1 Suites

| Layer | Suite | Key checks |
|---|---|---|
| Curriculum registry | `test/curriculum.test.js` (new) | Registration, duplicate ids, sealing, queries, alias and retired resolution |
| Dependency graph | `test/curriculum.test.js` | Acyclic; all references resolve; hard prerequisites of every MVP unit are MVP; `uses` concepts taught by an ancestor; every concept taught by exactly one non-legacy unit (legacy `covers` excluded); every taught concept has a check item of its required level (§9.5); unit order consistent with `topoOrder` |
| Content lint | `test/curriculum.test.js` (runs over all content files) | Every rule marked † in `content-authoring-standard.md`, including: required fields per status (§4.2); archetype-required sections present; no HTML; no global identifiers in content; `figure.alt` present; `name`-section terms marked up; no premature term links; term prerequisites acyclic; worked `compute` functions return finite q-values on their models, and text fields contain no typed number with more than three significant figures; check composition (4–6 slots, required level per taught concept, no `prediction` or `explain` items); a `phoneAlternative` for every model task in a check, with the same concepts and level (SP7); signature concepts within `concepts` or `uses`; empirical values sourced |
| Glossary | `test/glossary.test.js` (new) | Markup parsing; first-occurrence linking; prerequisite-aware use; `plain` text links only earlier terms; search ranking; symbol disambiguation |
| Equation cards | `test/glossary.test.js` | Every variable resolves to a term with a unit kind; the kinds are dimensionally consistent with the stated equation (dimension algebra on kinds) |
| Physics | `test/physics.test.js` (new) | Closed forms, invariants, validation, cross-checks against `FEA.analyze` (§7.5), scene builders produce finite geometry and complete descriptions |
| Assessment | `test/assessment.test.js` (new) | Tolerance boundaries; sign separation; unit-error recognition for each power of ten; signature precedence; choice integrity; rng determinism and distribution sanity; generators for 50 seeds |
| Mastery | `test/assessment.test.js` | Every transition and non-transition at its threshold (just below and just above); flag set and clear; review step movement with fixed timestamps; test-out and skip; config overrides change the transitions (DEC-10 configurability); profile recorded |
| Sittings | `test/assessment.test.js` | Revision 4 (§9.4.1): IDs are deterministic and never reused, even after trimming; starting a sitting abandons the open one of the same unit and kind only; slots and seeds are fixed at the start and reproduce the items; only the first submission per slot counts, and a model task and its `phoneAlternative` fill one slot; the eligible share is computed per concept within one sitting, and two sittings that each reach 50 % never combine into a demonstration; a sitting at exactly 80 % with a correct level-3 slot demonstrates, and one just below does not; a final-hint answer is not counted correct; an abandoned sitting gives practice evidence only; an open sitting resumes after a re-read from storage; a test-out that passes every concept gives `tested-out`, and a partial one demonstrates only its passing concepts; trimming keeps open sittings; after the revision 4 review: a sitting whose concept has more than `maxAttemptsKept` interleaved practice and review attempts while open is still evaluated correctly from its slots; no correctness feedback is returned before `closeSitting` in check sittings; option order follows the slot seed; an `extension-check` sitting demonstrates only extension concepts and never changes the unit status; a damaged counter never reissues an existing id |
| Dependent evidence | `test/assessment.test.js` | Revision 4 (§9.4.3): a correct `uses` concept in a completed later-unit sitting gives a `dependent` record; any number of them never demonstrate a concept; on a demonstrated concept one makes it mastered only after `masteryMinDelayDays`, and before that it only clears the flag; a wrong answer gives a `uses` concept a record only with a signature or tag naming it; a concept named only in the prompt text gets nothing; practice items and abandoned sittings give `uses` concepts nothing |
| Persistence | `test/lessons.test.js` (extended) | v2 round trip; verified write; read failure → no writes; corrupt → numbered backup, never overwriting; newer version → no writes; v1 never written by any v2 function (byte-equal before and after every v2 operation; the existing lesson UI writes v1 until 2.6, and nothing writes it afterwards, §10.4); merge idempotence; rollback scenario (v1 changed after merge); size budget; the existing v1 checks unchanged; `mergeV1` never downgrades `complete`, `tested-out`, `skipped` or `retired` to `completed-v1` (revision 4); the size test at full synthetic use with every optional field stays under 512 KB |
| Education extensions | `test/education.test.js` (extended) | `staticDeterminacy` on all nine examples (revision 3 values: settlement example, r = 4 and degree 1: `reactionsFrom: 'stiffness'`; A-frame and cantilever, r = 4 and degree 0: `'statics'`; Pratt, Howe, Warren, Fink and inclined, r = 3 and degree 0: `'whole-truss'`; mechanism: not applicable), plus two synthetic trusses: a square with both diagonals on a pin and a roller (r = 3, degree 1: `'whole-truss'`, `forcesFromStatics: false`) and a three-hinged truss with an internally redundant half on two pins (r = 4, degree 1: `'stiffness'`, whose reason must not claim that statics cannot find the reactions); `zeroForceReason` types confirmed by the solver; `reactionCheck`; `sectionCut` against solver forces; `structureScene` roles match member states; parametric builders produce the expected geometry and stable models |
| Sandbox isolation | `test/browser-smoke.js` (new scenarios) | Enter a sandbox, edit with real events, then: `projectModel()` byte-equal to before; the smoke session key holds the project model; project undo length unchanged; `T.diff(captureBefore, captureAfterLeave)` empty except for expected fields; transfer adds exactly one project undo entry and Ctrl+Z restores the project; a phone-mode edit is refused in a sandbox; Analyze shows the project while a sandbox is parked; immediately after entering, and again after leaving, a material-name edit and an Inspector field edit change only the visible context's model (I10). *Lifecycle (revision 3):* a value typed into a *focused* Inspector field and not yet committed, followed by "Back to my project", lands in the sandbox, not the project (I11). The test focuses the field first, because a synthetic click does not move focus; whether a real click commits the value is also checked manually in 2.7; the member tool active in the project is Select after entering, and the reverse (I11); reopening an experiment resumes its edits and shows "Resumed", while reopening with other parameters gives an untouched model (I12); Reset changes only its own sandbox (I12); leaving for Analyze and returning to Learn leaves the project installed until "Resume the experiment" (lifecycle table); the smoke session key holds no sandbox data, and after `simulateReload()` no sandbox exists, the project equals the stored project, and the experiment opens fresh (I13) |
| Browser interactions | `test/browser-smoke.js` | Course map renders from the registry (seal report has no errors); a unit flow (predict → explore → item → evidence written to the v2 smoke key); glossary popover keyboard path; a physics experiment updates numbers and description; phone mode allows items and physics but refuses model tasks; the vertical-slice walk VS1–VS10 (§12.4) |
| Evidence rules | `test/assessment.test.js`, `test/lessons.test.js` | One named check per row of the evidence-source table (§9.4): `v1`, `legacy`, `prediction` and `practice` attempts never make a concept demonstrated or mastered, however many there are; a v1 completed lesson gives `completed-v1` and *introduced* only; a legacy challenge adds evidence only to its tagged concepts; a retirement keeps every status, alias and attempt of a pre-retirement record (§9.7) |
| Phone routes | `test/curriculum.test.js` (lint) | Every `ready` unit's check is completable without a model task (SP7); every structural experiment declares `phone` |
| Regression protection | All existing suites | Existing checks keep passing unchanged except where a milestone changes behaviour on purpose (each such change is listed in that milestone's plan, for example the lessons smoke scenario when lessons move to sandboxes). `test/fixtures/examples-baseline.js` is never regenerated. `fea-core.js` is unchanged (`git diff --stat` shows no change) |

### 12.2 Graph checks already run in Phase 0

On 2026-11-30, a script outside the repository parsed `educational-blueprint.md` and found:

- 76 units, all present in the §5.3 prerequisite table;
- no unknown references and no cycles;
- the 37-unit MVP set closed under hard prerequisites;
- 49 experiments, all references resolving, and every ★★★ experiment attached to an MVP unit.

It also found that six units' inline "Requires" lines omitted a soft prerequisite listed in §5.3; this was corrected in the blueprint (§5.3 is authoritative). Milestone 2.1 turns these checks into the permanent lint.

### 12.3 Practice

- The existing conventions hold: one suite per DOM-free file; `check(name, ok, detail)`; `testCase`; references written in comments; jsc and Node both supported.
- Each new suite is mutation-checked once (testing skill).
- Browser runs use `browser_check.py` (headless Chrome) and manual Safari and Firefox runs where a milestone touches fonts, SVG, storage or layout.
- `file://` compatibility: the smoke test runs from `file://` in `browser_check.py`. Every milestone that changes `index.html` script tags also opens the page by double-click as a manual check (`docs/development/local-testing.md`).

### 12.4 Vertical-slice integration in Phase 2 (revision 3)

Phase 2 builds infrastructure that only content can prove. It is therefore checked against the experience of the first vertical slice (O1, O2, F1) as it is built, not afterwards.

**Prototype records.** From 2.1, the orientation and physics-foundations content files carry prototype records for O1, O2 and F1 with `status: 'draft'`, hidden from learners (SP8). They contain:

- real ids and prerequisites;
- the concepts of F1 and the O2 placement concepts;
- the terms `quantity`, `si-unit`, `prefix` and `scientific-notation`;
- one equation card (area conversion, (10⁻³ m)² = 10⁻⁶ m²);
- the F-X8 stage 1 experiment record;
- a prediction;
- a few parametrised items with a unit-error signature;
- an O2 test-out check;
- a "TrussLab connection" step that opens a one-bar sandbox.

Their prose is a placeholder marked as prototype. It is not accuracy-reviewed, and it is replaced in milestone 3.1.

| Check | Property | First checked in | How |
|---|---|---|---|
| VS1 | The registry loads the slice's units and prerequisites | 2.1 | Headless: `prerequisites('F1')` is `['O2']`; O1 and O2 have none; `topoOrder` puts O2 before F1; `recommendNext(isComplete, { statuses: ['ready', 'draft'] })` returns O1, then O2, then F1 as each is completed |
| VS2 | Domain content registers through the final schema | 2.1 | Headless: the seal report has 0 errors with the drafts registered; the lint checks the drafts' required `draft` fields and sections |
| VS3 | Glossary terms link correctly | 2.2 | Headless: every `[[term]]` in the slice resolves, and first occurrences are marked. Negative test: before `seal()`, the test registers a test-only pack holding a stub term introduced in F5 (whose outline exists from 2.1), plus a copy of F1's text that links to it. The lint must reject it. Nothing is added to the shipped content files |
| VS4 | Guided and Technical give equivalent technical meaning | 2.8 | Smoke: the F1 page rendered in each mode has the same text, terms and q-values, collapsed content included; only open and closed states differ |
| VS5 | An objective assessment evaluates real responses | 2.3, 2.4 | Headless: F-X8's `units` functions give exact factors; an F1 numeric item accepts the right answer, flags an answer off by 10³ with `unitSuspect` and the 10³-vs-10⁶ signature, and rejects a wrong one; an O2 test-out sitting is evaluated |
| VS6 | Evidence updates per-concept progress | 2.4, 2.8 | Headless: `recordAttempt` adds the attempt to F1's concepts only. Smoke: an answer writes the attempt under the v2 smoke key |
| VS7 | Mastery follows the defined rules | 2.4 | Headless: an F1 check sitting at the 80 % threshold with a level-3 item makes the concept demonstrated, and just below does not; review is due after 1 day; an O2 test-out records `tested-out`; a prediction alone never demonstrates |
| VS8 | The course interface displays the units | 2.8 | Smoke: with drafts admitted through the adapter (`openUnit(id, { allowDraft: true })`, and the course map's draft option in smoke mode), the map lists O1, O2 and F1 in order with their states. In normal mode none of them is shown. In 2.1 the same rule is checked headlessly with `units({ learnerVisible: true })` |
| VS9 | Progress survives navigation and reload | 2.5, 2.8 | Headless: v2 round trip. Smoke: states unchanged after Learn → Analyze → Learn; re-reading the stored v2 smoke text with `loadProgressV2` gives the states on screen. A real page reload is checked manually and reported only if performed |
| VS10 | The browser smoke test exercises the integrated pathway | 2.8 | Smoke: one scenario walks O1 → O2 (test-out) → F1 (prediction gate → F-X8 → items → evidence → demonstrated → the one-bar sandbox and back, with the project unchanged), in normal mode and again in phone mode |

These checks are the Phase 2 acceptance evidence that the infrastructure supports the slice. Milestone 3.1 reruns VS4–VS10 on the `ready` content in normal mode.

---

## 13. Proposals made by this specification (approved)

These are recorded in the blueprint's decision register (§14.3). The maintainer approved all eleven in their recommended form (revision 4, 2026-12-02). Each is implemented in its milestone, with that milestone's own plan and approval.

| ID | Proposal (all approved) | Where |
|---|---|---|
| SP1 | New files and globals: `content/` folder and the eight file names; `glossary.js` (`TrussGlossary`); `assessment.js` (`TrussAssessment`) | §2.2, §2.3, §2.5 |
| SP2 | v2 progress persistence in `lessons.js`; mastery rules in `assessment.js` | §2.7 |
| SP3 | The six existing lessons registered as legacy units L1–L6 until new units cover them | §2.7, roadmap 2.6 |
| SP4 | λ and target SF are per context in sandboxes | §8.3 |
| SP5 | Sandboxes live in memory only (until reset or reload); lifecycle clarified in revision 3 | §8.4 |
| SP6 | Global actions while a sandbox is active (File actions leave the sandbox; Export labels experiment output) | §8.6 |
| SP7 | Every unit check has a non-editing route; model tasks are additional evidence | §9.1, §11.6 |
| SP8 | Planned units are hidden from learners; revised in revision 3: `draft` units too | §11.2, §4.2 |
| SP9 | Explicit term markup only; no automatic term detection | §6.4 |
| SP10 | Skill updates (engineering rules for DEC-02; architecture for new files, globals and script order; testing for new suites; UI design for new contract ids) are made in the milestone that introduces each change, with the maintainer's approval of that milestone | Roadmap |
| SP11 | Bounded parameter controls declared by an experiment rebuild its sandbox through a fresh model and are not structural edits (allowed on phones); free editing stays refused. Fallback if a milestone cannot implement them safely: the initial state only | §4.2, §8.4, §11.6 |

*Revision 3 clarified SP5 (complete lifecycle, §8.4) and revised SP8 (only `ready` and active legacy units are shown to learners). Blueprint §14.3 gives each proposal's consequence and risk.*

Outstanding maintainer decisions affecting this architecture: **DEC-04** (Learn UI location, §2.8; fallback option A) and **DEC-11** (export, import and reset, §10.5; conditional milestone C1). Neither is an implementation dependency. **Provisional:** DEC-10 (thresholds, §9.5).
