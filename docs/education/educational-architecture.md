# TrussLab Educational Architecture

*Phase 0 technical specification. Written 2026-11-30 against `main` at `3791c09` (Rev 10), with the uncommitted Claude Code workflow files present in the working tree. It is a plan: it changes no code and authorises no implementation. Each milestone in `education-roadmap.md` still needs its own plan and approval under `trusslab-milestone-workflow`.*

## 0. Status, authority and how to read this document

Three documents describe the education programme. They must not contradict one another:

| Document | Authority over |
|---|---|
| `educational-blueprint.md` | **What** is taught: philosophy, curriculum, unit IDs, prerequisites, experiments, assessment principles, and the decision register (§14) |
| `educational-architecture.md` (this file) | **How** the curriculum is represented and run in software |
| `education-roadmap.md` | **In what order**, and with which tests and reviews, the software and content are built |

If this document and the blueprint disagree on curriculum content, the blueprint wins. If they disagree on software structure, this document wins, and the blueprint must be corrected.

**Decision status labels** (the full register is blueprint §14):

- **Adopted**: the maintainer approved it.
- **Provisional**: the maintainer approved it, to be revisited with pilot evidence.
- **Outstanding**: it needs a maintainer decision, and nothing that depends on it may be implemented.
- **Proposed (SPn)**: this specification proposes it within the approved decisions. It needs confirmation in the maintainer's review of Phase 0 or, at the latest, in the plan of the milestone that implements it.

**Identifier conventions** (blueprint §14.1):

- archetypes are T1–T8;
- Phase 0 proposals are SP1–SP10;
- the principles in the blueprint are P1–P12;
- decisions are written with the word "decision" or a status ("D5, adopted");
- curriculum units appear in unit lists or as "unit D5". Decision IDs and design-unit IDs share the letter D; this collision is outstanding (blueprint §14.5).

**Evidence base.** Statements about current code were checked against the working tree:

- the coupling of `script.js` §19 was measured with a script outside the repository;
- the `TrussLabTest` adapter (`script.js:3096-3235`) and the storage code (`model.js:990-1124`, `lessons.js:303-352`) were read in full;
- the blueprint's prerequisite graph was checked mechanically for acyclicity and MVP closure (§12.2).

---

## 1. Overall architecture

### 1.1 Principles

1. **Minimal.** Classic scripts, JavaScript data registries and plain functions only. There is no framework, plugin system, content-management layer, backend, build step or runtime fetch.
2. **Layered, DOM-free logic.** Curriculum data, glossary logic, physics, assessment, mastery and persistence are DOM-free and headlessly tested. Only page code touches the DOM.
3. **Authoritative numbers.** Structural numbers come only from `FEA.analyze()`, through `TrussModel.toAnalysisInput()`. Non-structural numbers come only from tested functions in `TrussPhysics` (D2, adopted). Content never contains a typed result that pretends to be computed.
4. **Content as data, behaviour as code.** Units, terms, equations, misconceptions, experiments and items are data records in domain content files (D3, adopted). Small functions are allowed inside those records only where they compute from the solver or physics results: worked examples, item generators and answer functions.
5. **Isolation of the learner's project.** Experiments run in a sandbox context and never write to the project, the session storage or the project's undo history (D5, adopted).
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
| User interface | `script.js` §19, plus possibly `learn-ui.js` (D4, **outstanding**) | yes |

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
2. **Answering an item.** The UI calls `TrussAssessment.generate(item, seed)` and shows the prompt. The learner answers, and `TrussAssessment.check(item, params, answer)` returns a verdict. `TrussAssessment.recordAttempt(progress, attempt, config, now)` returns the new progress, and `TrussLessons.saveProgressV2(...)` writes it (verified).
3. **A physics experiment.** The UI collects inputs and calls `TrussPhysics.<fn>(inputs)` for the numbers, then `TrussPhysics.scenes.<name>(result)` for a scene description. The UI turns the scene into SVG. Nothing is stored.
4. **A structural experiment.** The UI calls `enterSandbox(experimentId)`. The context manager builds the model from the experiment definition and swaps the page's per-context state (§8). The existing canvas, Inspector, tools and `FEA.analyze()` then work on the sandbox. `leaveSandbox()` restores the project.
5. **Transfer to Analyze.** "Open in Analyze" copies the sandbox model, through `serialize` → `readModel`, into the project as one undoable edit, then shows Analyze.

---

## 2. Modules and files

All new DOM-free modules use the wrapper of `fea-core.js` and `model.js`: dependency from `root` or `require`, a clear error when a dependency is missing, the API returned from a factory (frozen where it is a pure API), `module.exports` under Node, and the global under browsers and jsc.

### 2.1 `curriculum.js` — `TrussCurriculum` (new; global covered by D3)

| Aspect | Specification |
|---|---|
| Purpose | The single registry of curriculum data, and its validation |
| Responsibilities | Hold domains, units, concepts, misconceptions, experiments, items, glossary terms, equation cards and symbols registered by content files; validate the records and the graph; answer queries; resolve retired and legacy IDs |
| Public API | Constants: `SCHEMA_VERSION`, `ARCHETYPES` (T1–T8 records), `LEVELS` (1–4), `TIERS` (`MVP`, `Core`, `Adv`, `Enr`), `STATUSES` (`planned`, `draft`, `ready`, `retired`), `QUANTITY_KINDS`. Registration: `register(pack)` (before sealing), `seal()` → report. Queries: `domain(id)`, `domains()`, `unit(id)`, `units(filter)`, `concept(id)`, `conceptsTaughtBy(unitId)`, `misconception(id)`, `experiment(id)`, `item(id)`, `itemsFor({unit, concept})`, `term(id)`, `terms()`, `equation(id)`, `symbols()`, `prerequisites(unitId, {kind: 'hard'│'soft'│'all', transitive})`, `dependents(unitId)`, `isBefore(a, b)` (a is an ancestor of b, or b itself), `topoOrder()`, `resolve(id)` (alias or retired → current), `recommendNext(isComplete)` (pure: the first ready unit in critical-path order whose hard prerequisites satisfy the `isComplete` predicate). Validation: `validate()` → `{ errors, warnings, stats }` (used by `seal()` and the tests) |
| Inputs and outputs | Data packs in; frozen records and plain arrays out |
| Dependencies | None |
| DOM | No |
| Tests | `test/curriculum.test.js`: registration, duplicates, sealing, every query, graph checks (§12.2); runs the full content lint over every content file |

`register()` never throws on content errors. It records them, so one faulty content file cannot stop the page, and `seal()` reports them. It throws only on misuse (registering after sealing).

### 2.2 Domain content files `content/*.js` (new; D3 adopted; location and names proposed, SP1)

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
| Responsibilities | Register a pack `{ domain, concepts, units, misconceptions, experiments, items, terms, equations, symbols }`. Unit outlines (all 76, `status: 'planned'`) are registered from Phase 2 onwards (SP8); full content replaces outlines unit by unit |
| Public API | None. Each file calls `TrussCurriculum.register(pack)` and, under Node, also sets `module.exports = pack` for tests |
| Wrapper | `(function (root, factory) { const TC = root.TrussCurriculum ‖ (typeof require === 'function' ? require('../curriculum.js') : undefined); if (!TC) throw new Error('content/mechanics.js needs curriculum.js: load it first.'); const pack = factory(); TC.register(pack); if (typeof module === 'object' && module.exports) module.exports = pack; })(typeof globalThis !== 'undefined' ? globalThis : this, function () { 'use strict'; return { … }; });` |
| Dependencies | `TrussCurriculum` at load; everything else only through `ctx` at call time |
| DOM | No. Text is plain text with `[[term]]` markup and `X_y` subscripts (§6.4); no HTML |
| Tests | Covered by the content lint in `test/curriculum.test.js`; each worked-example, build and answer function is exercised by the lint on its declared models and seeds |

A subfolder keeps the root readable: it would otherwise hold 18 `.js` files. `check.sh` already finds `.js` files recursively, and `file://` loads `content/x.js` like any relative path. The folder name and file names are **SP1** (new files need approval under `trusslab-architecture`).

### 2.3 `glossary.js` — `TrussGlossary` (new; SP1)

| Aspect | Specification |
|---|---|
| Purpose | Term and equation logic over the registry |
| Responsibilities | Parse the `[[term]]` and `[[term|text]]` markup; link the first occurrence per unit; check that terms are prerequisite-aware; search and filter; resolve related terms and equation-card variables; provide the notation table |
| Public API | `parse(text)` → tokens `[{t: 'text', v} ┃ {t: 'term', id, v}]`; `linkUnitText(unitId, blocks, {linked: Set})` → tokens with `first: true` on first occurrences; `usageErrors(unitId)` (lint); `term(id)`, `search(query, {domain, metIn: Set, before: unitId})`, `related(id)`, `equationCard(id)` (variables resolved to terms, units and quantity kinds), `symbolMeanings(symbol)`, `describeUnit(kind)` (SI unit and display units) |
| Dependencies | `TrussCurriculum` |
| DOM | No |
| Tests | `test/glossary.test.js`: parsing, first-occurrence linking, prerequisite-aware use, search ranking, equation variables, symbol collisions (§6.5) |

**Why separate from the registry.** Linking and search are text logic with their own failure modes. The registry stays a plain store with validation. The alternative, folding this into `curriculum.js`, saves one global, and is acceptable if the maintainer prefers fewer files (SP1).

### 2.4 `physics.js` — `TrussPhysics` (new; D2 adopted)

Specified in §7.

| Aspect | Specification |
|---|---|
| Purpose | Tested, deterministic, closed-form calculations for non-structural experiments, and their scene descriptions |
| Public API | Namespaces `vec`, `units`, `gravity`, `newton`, `kinematics`, `spring`, `friction`, `moments`, `cg`, `materials`, `buckling`, `funicular`, `scenes` (§7.3) |
| Dependencies | `FEA` (only `FEA.util.cosSinDeg`, so trigonometry is exact at the same special angles as the solver) |
| DOM | No |
| Tests | `test/physics.test.js`: closed forms, invariants, dimension checks, cross-checks against `FEA.analyze` where a structural equivalent exists |

### 2.5 `assessment.js` — `TrussAssessment` (new; SP1)

Specified in §9.

| Aspect | Specification |
|---|---|
| Purpose | Objective checking, deterministic generation, evidence and mastery rules, review scheduling |
| Public API | `rng(seed)`; `generate(item, seed)`; `check(item, params, answer, config)` → verdict; `DEFAULT_CONFIG`; `recordIntroduced(progress, conceptIds, now)` → new progress; `recordAttempt(progress, attempt, config, now)` → new progress; `conceptState(progress, conceptId, config, now)`; `unitStatus(progress, unitId, curriculum, config)`; `dueReviews(progress, now, config)`; `reviewSet(progress, curriculum, now, config, {size, focusUnit})`; `testOut(progress, unitId, results, now, config)`; `skip(progress, unitId, now)` |
| Dependencies | `TrussCurriculum` (item and concept metadata; also passed as a parameter for testing) |
| DOM | No. Storage is not touched here |
| Tests | `test/assessment.test.js` |

### 2.6 `education.js` — `TrussEducation` (existing; additive extensions)

The existing API is unchanged and keeps its tests. Additions, each a pure function over `(model, result, …)`:

| Addition | Used by | Milestone |
|---|---|---|
| `staticDeterminacy(result)` → `{ reactionsFromStatics, forcesFromStatics, degree, r, reason }`, from the solver's `result.determinacy` and stability. Stable with degree m + r − 2j = 0: every reaction and member force follows from statics, whatever r is (the A-frame and cantilever have r = 4, degree 0). Stable with degree > 0 and r = 3: reactions from the three equations of the whole truss; member forces need the stiffness solution (internally indeterminate). Stable with degree > 0 and r > 3: the reactions do not, in general, follow from statics; the panel says they come from the stiffness solution. Unstable: not applicable. *(The first Phase 0 text proposed `externalDeterminacy` with "r = 3 ⇒ statics, r > 3 ⇒ stiffness"; that rule misclassifies determinate trusses with four restraints and was corrected after the engineering review.)* | Joints text fix (E3), A2, A-X3 | 1.1 |
| `zeroForceReason(model, result, k)` → `{ type: 'two-members'│'collinear-pair'│'load-specific'│'symmetric-pair'│'none', … }`; the symmetry type is used only where it can be stated exactly: the truss is stable and statically determinate (degree 0); geometry, sections and loads are mirror-symmetric about a vertical line; the solver's reactions are mirror-symmetric (a pin and a roller qualify when the horizontal reaction is zero, as in the Warren example); the member and its mirror partner meet at an unloaded joint on the axis; and the solver classifies both as zero. Wording approved in the milestone's engineering review | E6, A5, S-X8 | 1.2 |
| `reactionCheck(result, answers)` | A-X3 | 3.6 |
| `sectionCut(model, result, memberIds, momentPoint)` → section FBD and equations | A-X2 | 4.3 |
| `structureScene(model, result, opts)` → scene description (members with role tension/compression/zero, supports, loads, labels) | Side-by-side comparisons (§8.7) | 4.2 |
| `models.*` parametric builders (for example `models.pratt({ panels, span, depth, load })`) returning `TrussModel` models | S-X4, D-X6 | 4.2 |

### 2.7 `lessons.js` — `TrussLessons` (existing; extended; SP2)

| Aspect | Specification |
|---|---|
| Kept unchanged | `LESSONS` (the six lessons), `lesson(id)`, `evaluateChallenge`, `checkAnswer`, `PROGRESS_KEYS`, `emptyProgress`, `normaliseProgress`, `loadProgress`, `saveProgress`: v1 code is kept, so v1 can still be *read* for migration, and so the tests that pin it keep passing |
| Added | `PROGRESS_V2_KEYS` = `{ user: 'trusslab.learn.v2', smoke: 'trusslab.smoke-test.learn.v2', backup: 'trusslab.learn.v2.unreadable' }` (and the smoke backup); `emptyProgressV2()`, `normaliseProgressV2(obj, curriculum)`, `loadProgressV2(storage, keys)`, `saveProgressV2(storage, keys, progress, status)`, `mergeV1(progressV2, progressV1, curriculum, now)` (additive and idempotent, §10.4); `registerLegacyUnits(curriculum)` (registers L1–L6, SP3) |
| Why here (SP2) | The module already owns progress storage, its safety rules and its failure-simulation tests. Mastery *rules* stay pure in `assessment.js`; *storage* stays here. The alternative is a new `progress.js` global |
| Dependencies | Existing (FEA, TrussModel, TrussEducation, TrussDesign) plus, at call time, `TrussCurriculum` and `TrussAssessment` passed as parameters; `registerLegacyUnits` runs at load only if `TrussCurriculum` exists |
| DOM | No |
| Tests | `test/lessons.test.js` extended: v2 read and write, numbered backups, read failure, newer version, migration, merge idempotence, rollback scenario, size budget |

### 2.8 Learn UI: `script.js` §19 or `learn-ui.js` (D4, outstanding)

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

**Recommendation: C**, decided in the Phase 2 plan before milestone 2.8. D4 blocks only the creation of `learn-ui.js`. Option A is the existing architecture, needs no decision, and is the authorised fallback that lets 2.8 proceed (roadmap gate 1). The curriculum shell needs only a narrow interface: formatting, guards, navigation, sandbox enter and leave, progress access and toast. It does not need the canvas internals, which is why this is a real boundary rather than a split by file size. The existing activities (guided build, prediction, free-body diagram, joints, Explorer) stay in §19, because they are tied to the canvas, the Inspector and result hiding. **Status: outstanding.** Until it is approved, milestone 2.8 must plan for option A, and nothing in Phases 1–2.7 depends on the choice.

Page interface for option C (indicative, to be fixed in the milestone 2.8 plan):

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
  learn-ui.js            TrussLearnUI          (only if D4 option C is approved)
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
| Legacy unit | `L` + number | `L4` | The six existing lessons (SP3); alias of the lesson id (`stress`) |
| Concept | kebab-case | `force-components` | Stable; renamed only with an alias |
| Misconception | `mis.` + kebab-case | `mis.weight-normal-pair` | Stable |
| Experiment | Domain letter + `-X` + number | `M-X2` | As in the blueprint catalogue; stable |
| Item | Unit ID + `.q` + number | `M4.q3` | Stable; a retired item keeps its ID so old evidence resolves |
| Term | kebab-case | `axial-force` | Stable |
| Equation card | `eq.` + kebab-case | `eq.euler-buckling` | Stable |
| Objective | Unit ID + `.o` + number | `F5.o1` | Stable |

### 4.2 Records

Fields marked **R** are required, **O** optional. Text fields use the markup in §6.4.

**Domain:** `id` R, `order` R, `title` R, `purpose` R, `file` R (the content file name, for missing-file reports).

**Archetype** (built into `TrussCurriculum.ARCHETYPES`):

- `id` R (T1–T8), `name` R;
- `sections` R (the default order of section kinds);
- `requiredSections` R (for example T5 requires `predict`, `explore` and `explain`).

**Level** (built in): 1 recognition, 2 single-step, 3 multi-step, 4 transfer.

**Concept:**

| Field | | Meaning |
|---|---|---|
| `id` | R | Stable id |
| `title` | R | Short name |
| `introducedIn` | R | The unit that teaches it (exactly one) |
| `terms` | R | Glossary term ids that name it (one or more) |
| `essential` | O | True for the concepts listed in blueprint §5.5 |
| `misconceptions` | O | Misconception ids |
| `deepenedIn` | O | Units that revisit it (blueprint §5.4) |

**Misconception:**

| Field | | Meaning |
|---|---|---|
| `id` | R | Stable id |
| `statement` | R | The misconception as a learner might believe it |
| `correction` | R | The refutation (plain), with the reason |
| `concepts` | R | Concept ids it concerns |
| `refutedIn` | R | Unit id |
| `diagnosticItems` | O | Item ids whose options target it |
| `sources` | O | Research or reference, where used |

**Unit:**

| Field | | Meaning |
|---|---|---|
| `id`, `domain`, `order`, `title` | R | Identity and position |
| `tier` | R | `MVP`, `Core`, `Adv` or `Enr`; a split tier is written as the lowest tier plus `tierNote` |
| `archetype` | R | T1–T8 |
| `status` | R | `planned` (outline only), `draft`, `ready`, `retired` |
| `requires` | R | Hard prerequisite unit ids (blueprint §5.3) |
| `recommends` | R | Soft prerequisite unit ids (may be empty) |
| `teaches` | R | Concept ids introduced here |
| `uses` | R | Concept ids from earlier units that it relies on (each must be taught by an ancestor; lint) |
| `objectives` | R | `[{ id, text, concepts, level }]` |
| `misconceptions` | R | Ids (may be empty) |
| `experiments` | O | Experiment ids |
| `sections` | R for `draft`/`ready` | Ordered section records (below) |
| `check` | R for `ready` | `{ items: [ids], minItems }`: the unit check that yields mastery evidence |
| `revisitedIn` | O | Unit ids |
| `sources` | O | Citations (§5.11) |
| `phone` | O | `'full'` (default) or `'partial'`, with a reason, where a step needs model edits (§11.6) |
| `review` | O | `{ engineering: 'YYYY-MM-DD', novice: 'YYYY-MM-DD' }`: provenance of the accuracy and novice reviews |
| `legacy` | O | For L1–L6: `{ lessonId, covers: [concept ids], coversWith: [unit ids] }`. A legacy unit has `teaches: []`: its concepts belong to the new units, so the "taught exactly once" check is unaffected; `covers` is checked to resolve |

**Section kinds:** `situation`, `predict`, `explore`, `explain`, `name`, `formalise`, `worked`, `practice`, `apply`, `check`, `connect`, `misconception`. Each section record has `kind` plus kind-specific fields:

- `predict`: `{ prompt, options | inputSpec, revealAfter: 'explore', recordsAs: itemId }`;
- `explore`: `{ experiment, task }`;
- `explain`: `{ plain: [text], formal: [text] }`, where Guided shows plain first and Technical shows formal first;
- `formalise`: `{ equations: [eq ids] }`;
- `worked`: `{ model?: experimentId, steps: (ctx) => [{ text, q? }] }`, where `q` tokens are quantities `{ sym, name, value, kind }` computed in the function;
- `practice` and `check`: `{ items: [ids] }`;
- `misconception`: `{ id }`.

**Experiment:**

| Field | | Meaning |
|---|---|---|
| `id`, `title`, `units` | R | As in the blueprint catalogue |
| `basis` | R | `E`, `E+`, `N-sim`, `N-ui`, `N-logic` |
| `priority` | R | 1–3 (★) |
| `objective`, `conclusion` | R | Text |
| `kind` | R | `'physics'`, `'structural'` or `'comparison'` |
| `physics` | R if physics | `{ fn: 'friction.ramp', inputs: [{ name, label, kind, min, max, step, default }], scene: 'frictionRamp' }` |
| `build` | R if structural | `(ctx) => TrussModel model` (fresh objects each call) |
| `variants` | R if comparison | `[{ label, build }]` |
| `editable` | O (structural) | Which edits the experiment invites (`'add-member'`, `'support'`, `'section'`, …), shown as guidance; the context manager does not restrict tools beyond the normal rules |
| `predict` | O | As the section kind, for the prediction gate |
| `phone` | R | `'full'` (physics, viewing, predicting), `'view'` (structural: inspect and predict, no edits), `'unavailable'` |

**Item:** see §9.1.

**Glossary term, equation card, symbol:** see §6.

### 4.3 Example records

Text is abbreviated with "…" where full prose belongs to the authoring milestone. The structure and IDs are exact.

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
    { kind: 'predict', prompt: 'A book rests on a table. Is any force acting on it?', options: ['No: it is not moving', 'Yes: at least two'], recordsAs: 'F5.q1', revealAfter: 'explore' },
    { kind: 'explore', experiment: 'F-X1', task: 'Add arrows until the block stays at rest…' },
    { kind: 'explain', plain: ['…'], formal: ['A [[force]] is a vector quantity describing the interaction of two bodies…'] },
    { kind: 'name', terms: ['force', 'newton-unit', 'line-of-action', 'contact-force'] },
    { kind: 'formalise', equations: ['eq.newton-unit'] },
    { kind: 'practice', items: ['F5.q2', 'F5.q3'] },
    { kind: 'misconception', id: 'mis.force-is-property' },
    { kind: 'check', items: ['F5.q4', 'F5.q5', 'F5.q6', 'F5.q7'] },
    { kind: 'connect', text: 'Next: [[mass]] and [[weight]] (F6), where the force of gravity gets a formula.' },
  ],
  check: { items: ['F5.q4', 'F5.q5', 'F5.q6', 'F5.q7'], minItems: 4 },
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
    { kind: 'worked', steps: (ctx) => {
        const r = ctx.TP.vec.components({ F: 10e3, angleDeg: 30 });   // computed, never typed; result contract §7.1
        return [{ text: 'A 10 kN force at 30° has', q: { sym: 'F_x', name: 'x-component', value: r.values.Fx, kind: 'force' } },
                { text: 'and', q: { sym: 'F_y', name: 'y-component', value: r.values.Fy, kind: 'force' } }];
      } },
    { kind: 'practice', items: ['M4.q1', 'M4.q2', 'M4.q3'] },   // faded: q1 full steps, q2 one blank, q3 independent
    { kind: 'check', items: ['M4.q4', 'M4.q5', 'M4.q6', 'M4.q7', 'M4.q8'] },
  ],
  check: { items: ['M4.q4', 'M4.q5', 'M4.q6', 'M4.q7', 'M4.q8'], minItems: 5 },
}],
items: [{
  id: 'M4.q2', type: 'numeric', level: 2, concepts: ['force-components'], uses: ['trig-ratios'],
  generate: (rng) => ({ F: rng.pick([4, 6, 8, 12, 20]) * 1e3, angleDeg: rng.pick([30, 45, 60, 120, 210]) }),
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
  phone: 'partial',   // S-X2 needs an edit; the check has an equivalent non-editing route (SP7)
  sections: [
    { kind: 'predict', prompt: 'Four bars pinned into a square, supported at the bottom, loaded at the top. Will it hold its shape?', options: ['Yes', 'No'], recordsAs: 'S6.q1', revealAfter: 'explore' },
    { kind: 'explore', experiment: 'S-X1', task: 'Open the square, then the triangle, and compare.' },   // sandbox: the solver reports the mechanism
    { kind: 'explain', plain: ['…'], formal: ['The reduced stiffness matrix of the square is singular: one mechanism mode…'] },
    { kind: 'explore', experiment: 'S-X2', task: 'Add one member so that the panel truss is stable.' },
    { kind: 'check', items: ['S6.q2', 'S6.q3', 'S6.q4', 'S6.q5'] },
  ],
  check: { items: ['S6.q2', 'S6.q3', 'S6.q4', 'S6.q5'], minItems: 4 },
}],
experiments: [{
  id: 'S-X2', title: 'Brace the panel', units: ['S6', 'A3'], basis: 'E', priority: 3, kind: 'structural', phone: 'view',
  objective: 'Stabilise a mechanism with one member.', conclusion: 'Where a member goes matters, not only how many.',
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

## 5. Content authoring standard

Every rule below can be checked by a reviewer. Rules marked † are also checked by the lint.

### 5.1 Language

- Write for an adult reader with no physics: plain words, short sentences, active voice, one idea per sentence.
- Use sentence case and a real minus sign (−), with units on every number (`trusslab-ui-design`).
- Define a technical word where it is first used in a unit, with a `[[term]]` link (†: a term must be introduced in this unit or an ancestor).
- Never use a word before its term is introduced in the course, even outside the glossary (reviewer check against the term list).
- Prefer "the force the support exerts on the joint" over pronoun chains. Name the body *on* which a force acts.

### 5.2 Accuracy

- No simplification may be false within its stated idealisation. When a statement holds only in an idealisation, say so ("in an ideal pin-jointed truss…").
- Distinguish "in TrussLab's model" from "in real structures" whenever they differ (two-way restraints; Euler at K = 1; no resistance factors).
- Every unit passes an engineering accuracy review (roadmap: the engineering reviewer agent plus the maintainer) before `status: 'ready'`.

### 5.3 Guided and Technical presentation (D14: Guided by default)

- **The same content in both modes.** The modes change scaffolding, not facts or numbers.
- **Guided:** situation and plain explanation open, formal definition one click away, worked examples fully expanded, hints offered.
- **Technical:** formal first, plain one click away, worked steps collapsed, hints on request.
- No information exists in only one mode.

### 5.4 Predict–observe–explain

- In every T5 unit, the prediction comes before the observation and is recorded (`recordsAs`).
- Results stay hidden until the prediction is committed, by the same mechanism as `resultsHidden()`, generalised to a prediction gate (§11.4).
- The explanation always addresses the learner's actual prediction: right ("why it is right"), or wrong ("what would have to be true for your answer, and why it is not").

### 5.5 Visual explanations

- Every unit has at least one diagram or scene before its first equation (principle P2 in the blueprint).
- Diagrams use the colour meanings of the design tokens (tension, compression, load, reaction, selection). Colour never carries meaning alone (signs, labels, patterns).
- Scales are labelled. There are no travelling-load animations. Animations respect `prefers-reduced-motion`.

### 5.6 Terminology introduction

- `name` sections list the unit's new terms. Each has a glossary entry with every required field (†).
- A symbol is introduced with its meaning and unit, following the notation policy (§6.5).

### 5.7 Equation cards

- Every equation shown is an equation card (†: the variables resolve to terms with units).
- A card is shown only after all its variables' terms are introduced (†).
- Substitutions use SI base units; results are shown in SI and display units (`design-conventions.md` §6).

### 5.8 Worked examples

- Values come from `ctx` calls: the solver result or `TrussPhysics`. Never type a computed number (†: the lint flags numbers with more than three significant figures in `text` fields of `worked` sections; reviewers check the rest).
- Show every step for a novice in Guided mode; fade over the practice items (full → one blank → independent).

### 5.9 Misconception refutation

- State the misconception, then immediately refute it with the reason. Never state it alone.
- Pair each misconception with a diagnostic item (†) and, where possible, an experiment that makes it fail visibly.

### 5.10 Practice and assessment

- At least one diagnostic item per listed misconception (†).
- At least four parametrised level-2/3 items in quantitative units (†).
- A unit check of 4–6 items, with, **for every concept the unit teaches**, at least one objective and at least one check item of level ≥ `requiredLevel(concept)` (§9.5, †), and a phone-compatible route (SP7, †).

### 5.11 Real-world applications and sources (D12)

- Name at least one real structure or situation in which the idea matters.
- **Factual claims cite a source** (`sources` field). Empirical values (material properties, g on other bodies) cite a source and say whether they are measured, nominal or approximate.
- Simplifications of real structures list the assumptions used (joints idealised as pins, loads lumped at nodes, and so on).
- Specific case studies are selected in Phase 4 (deferred, D12).

### 5.12 Design codes (D13)

- EN 1990 and ASCE 7 combinations appear only as labelled illustrations, with the edition verified at writing time.
- Load factors and resistance factors are explained separately.
- No text may teach a procedure that applies safety twice (blueprint §8.4).
- TrussLab is described as an educational tool, never as code-compliant.

### 5.13 Accessibility

- Every diagram or scene has a text description generated from the same numbers (§7.4).
- Every interaction has a keyboard path. Targets are at least 24 px. Text is at least 12 px. Contrast meets WCAG 2.2 AA (`trusslab-ui-design`).

---

## 6. Glossary and equation system

### 6.1 Term record (preserves blueprint §8.1)

| Field | | Notes |
|---|---|---|
| `id` | R | Stable kebab-case |
| `term` | R | Display name |
| `aliases` | O | Other names ("live load" for "imposed load") |
| `symbol` | O | `{ text, style: 'italic'│'bold'│'upright', notationId }` |
| `plain` | R | 1–3 sentences using only earlier terms (lint) |
| `formal` | R | Rigorous definition |
| `units` | R if physical | `{ kind }`, a `QUANTITY_KINDS` key (§6.6) |
| `equations` | O | Equation-card ids |
| `meaning` | R | Physical interpretation |
| `example` | R | Text; may reference an experiment or example model |
| `related` | R | `[{ id, relation: 'is-a'│'part-of'│'contrasts-with'│'see-also' }]` |
| `misconceptions` | O | Ids |
| `prerequisites` | R | Term or concept ids |
| `introducedIn` | R | Unit id |
| `inTrussLab` | O | `{ ui: 'Inspector, Axial force N', field: 'members[k].force' }` |
| `scope` | O | Assumptions under which the definition is used |
| `sources` | R for empirical values | `[{ citation, kind: 'measured'│'nominal'│'approximate'│'definition' }]` |

### 6.2 Equation-card record (preserves blueprint §8.3)

| Field | | Notes |
|---|---|---|
| `id`, `statement` | R | The statement is plain-text math (`P_cr = π²·E·I/(K·L)²`) |
| `variables` | R | `[{ symbol, term, kind, note }]`; every `term` resolves and `kind` matches the term's units (lint) |
| `plain`, `why` | R | `why` is layered: `{ sketch, derivation? }` |
| `assumptions` | R | Text list |
| `validWhen`, `notValidWhen` | R | Text lists |
| `dimensionCheck` | R | Text, verified by a reviewer |
| `commonErrors` | R | `[{ text, signature? }]`: links to item signatures |
| `solverLink` | O | `{ module: 'fea-core.js', expression: 'Pcr = PI2 * E * I / (L * L)', field: 'members[k].Pcr' }` |
| `introducedIn` | R | Unit id |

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
- **Notation registry** (blueprint §8.5): `symbols: [{ id: 'N.axial', text: 'N', style: 'italic', meaning: 'axial force', term: 'axial-force' }, { id: 'N.unit', text: 'N', style: 'upright', meaning: 'newton', term: 'newton-unit', isUnit: true }, …]`.
- **Required disambiguations:**

| Symbol | Meanings, each with its own `notationId` |
|---|---|
| N | Axial force (italic) vs newton (upright) vs normal force (written F_N) |
| M | Moment (italic) vs member label ("member M3" in prose at first use) |
| K | Stiffness matrix (bold) vs effective-length factor ("K = 1 (effective-length factor)") |
| k | Stiffness (italic, never next to a bare number) vs kilo (prefix inside a unit only) |
| R, r | Reaction R; the restraint count r only inside the Maxwell count, named "restraints"; radius of gyration written r_g in prose where both appear |
| δ | "Change of length δ" vs "chord deflection δ", always named in full |
| λ | "Load multiplier λ" only (D9); never "load factor" |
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

### 7.2 Scope guard (D1)

Motion functions (`newton`, `kinematics`) cover net force, F = m·a and constant-acceleration motion **only to explain statics and equilibrium**. There is no structural dynamics, vibration, impact or resonance. A lint rule restricts `kinematics` use to experiments attached to F4 and F7.

### 7.3 API catalogue, from the experiment catalogue

| Namespace / function | Computes | Experiments |
|---|---|---|
| `vec.fromPolar({ F, angleDeg })`, `vec.components(...)`, `vec.add(vectors)`, `vec.sub(a, b)`, `vec.magnitude(v)`, `vec.angleDeg(v)`, `vec.resultant(forces)` | Components (via `FEA.util.cosSinDeg`), sums, resultants | F-X1, F-X5, M-X2, M-X3 |
| `units.factor(from, to)`, `units.convert(value, from, to)`, `units.parse(unitText)` | Prefix and power conversion (mm² → m²: 10⁻⁶; mm⁴ → m⁴: 10⁻¹²) | F-X8 (stage 1) |
| `gravity.STANDARD_G` (9.80665), `gravity.BODIES` (each with value, source and `approximate: true`), `gravity.weight({ m, g })` | W = m·g | F-X2 |
| `newton.net({ forces })`, `newton.acceleration({ forces, m })` | ΣF, a = ΣF/m | F-X3, F-X5 |
| `kinematics.constantAcceleration({ x0, v0, a }, t)`, `kinematics.sample(spec, times)` | x(t) = x0 + v0·t + ½a·t², v(t) = v0 + a·t | F-X3 |
| `spring.force({ k, x })`, `spring.extension({ k, F })`, `spring.energy({ k, x })` | F = k·x, U = ½k·x² | F-X6, F9 |
| `friction.ramp({ angleDeg, m, g, muS, muK })` | F_N = m·g·cos θ, the driving component, the static limit, slip, the kinetic force | F-X7 |
| `moments.moment2D({ r, F })`, `moments.lever({ pivot, forces })` | M = x·F_y − y·F_x, ΣM, balance | M-X4, M-X7 |
| `cg.centroid(parts)` | The centre of gravity of point masses, uniform bars and rectangles | M-X9 |
| `materials.idealCurve(spec, strain)` | A **labelled illustrative** stress–strain curve (elastic–plastic, optional hardening); `spec` cites its values | B-X1 |
| `buckling.euler({ E, I, L })` (K = 1 is fixed: TrussLab's pin-jointed model admits no other effective length; any K argument is rejected), `buckling.sigmaCr(...)`, `buckling.slenderness({ L, I, A })`, `buckling.curve(spec, Ls)`, `buckling.crossover({ E, fy, I, A })` | P_cr = π²EI/(KL)², σ_cr, L/r, the Euler–yield crossover | B-X4 |
| `funicular.pointLoads({ span, loads, sag })` | The hanging-chain polygon for point loads | S-X9 (enrichment) |
| `scenes.*` | Scene descriptions (§7.4) | All N-sim experiments |

Functions are added in the milestone that first needs them. Milestone 2.3 ships `vec`, `units`, `gravity` and `scenes` for those; later batches add the rest.

### 7.4 Scene descriptions

```
scenes.leverScene(result, opts) → {
  viewBox: [x0, y0, w, h],                    // world units (m)
  items: [ { kind: 'line'│'arrow'│'circle'│'polygon'│'label'│'dim', role: 'force'│'reaction'│'load'│'member'│'ground'│'pivot'│'guide', … geometry …, labelQ?: { sym, value, kind } } ],
  description: [ text tokens with q quantities ],   // the accessible description, formatted by the UI
}
```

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

## 8. Experiment sandbox architecture (D5 adopted: sandbox by default)

### 8.1 Requirements (from D5 and D6)

1. Open an experiment in an isolated in-memory model.
2. Experimental changes never modify the learner's project.
3. The real solver runs on sandbox models.
4. Reset to the initial state.
5. Explicit transfer to Analyze only.
6. Side-by-side comparisons where needed.
7. Separate undo history.
8. Phone view-only protection still applies to structural edits (D6).

### 8.2 Approaches considered

| Approach | Verdict |
|---|---|
| (a) Load the experiment into the project with an undo snapshot (the existing lesson pattern, the original blueprint recommendation) | **Rejected by D5.** It overwrites the project and its autosaved session; undo is the only protection |
| (b) Refactor the renderer and panels to take a model parameter | Rejected: about 250 `state.model` reads across the canvas, Inspector, tables, matrices, exports and Design; high regression risk for no learner-visible gain |
| (c) A second renderer (SVG) for full structural experiments | Rejected for single-model experiments: it duplicates drawing, hit-testing and the Inspector, and the visuals would drift. Kept only for small side-by-side thumbnails (§8.7) |
| **(d) Context swap: re-point the page's per-context state at a sandbox, reusing every renderer, panel, tool and the solver unchanged** | **Chosen.** The smoke adapter's `capture()`/`restore()` (`script.js:3096-3235`) already re-points the whole page at another model and redraws, which shows that the page can display any model held in `state`. The design adds what the adapter lacks: an explicit project/sandbox split and a persistence path that always reads the project |

### 8.3 Contexts

```
contexts = {
  project: Ctx,                         // the learner's work; the only thing ever persisted
  sandboxes: Map<experimentId, Ctx>,    // in memory only (SP5)
  active: 'project' | experimentId,
}
Ctx = { kind, experimentId, params, model, res, comboRuns, stale, view, sel, hover, tableHover, drag, memberStart,
        activeGroup, editGroup, mechMode, mechT0, anim, importNotes, history: { undo, redo },
        analysis: { loadFactor, targetSF },               // SP4
        design: { report, reportKey, edit, families },    // design proposals never cross contexts; families are keyed by group index
        learnActivity: { predict, joints, explorer, buildStarted, challengeResult } }   // activity states tied to a model
```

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
| Tool selection and tool options | | ✓ (each tool still checks editability and view-only) |
| Lesson progress, storage status, autosave timer | | ✓ (progress is not model state) |

The page swaps these fields with **one** function pair: `parkContext(ctx)` copies the per-context fields from `state` and `history` into `ctx`; `installContext(ctx)` copies them back. The field list is a single constant, `CONTEXT_FIELDS`, also used by the adapter's `capture()`, so a field added to one is added to both (a reviewer check and a smoke assertion).

### 8.4 Lifecycle

| Action | Behaviour |
|---|---|
| **Enter** `enterSandbox(expId, params)` | Park the active context. If a sandbox for `expId` exists in memory, install it. Otherwise build `model = experiment.build(ctx)` (fresh objects; lint checks that two builds share no object references with each other or with the project), create a Ctx with empty histories and the experiment's initial λ and target SF, and install it. Then solve and render, and show the sandbox banner: "Experiment: …. Your project is not changed." with Reset, Open in Analyze and Back to my project |
| **Edit** | All existing tools and Inspector edits act on `state.model`, which is now the sandbox model. `pushUndo` writes to the sandbox history |
| **Reset** | Rebuild from `experiment.build(ctx)` with the original params, clear the sandbox history, solve |
| **Leave** `leaveSandbox()` | Park the sandbox (kept in memory), install the project, **re-solve** it (shared display settings may have changed), rebuild the model-bound panels (I10), render |
| **Discard** | Sandboxes live until reset or page reload; they are never persisted (SP5). Leaving Learn parks them |
| **Transfer** `transferToAnalyze()` | Copy `serialize(sandbox.model)` → `readModel` (a new object graph with no shared references). Leave the sandbox. In the project, `pushUndo()` once, then load the copy through the existing `loadModel` path. Set import notes to `[{ msg: 'Opened from the experiment "…"' }]`, switch to Analyze, and show the toast "Your previous model is one Ctrl+Z away". The sandbox itself stays unchanged |
| **Solve** | The existing `solve()` → `toAnalysisInput(state.model, { loadFactor: state.s.loadFactor, … })` → `FEA.analyze`, unchanged |

### 8.5 Invariants (each with a test, §12)

| ID | Invariant |
|---|---|
| I1 | **The session writer reads only the project.** `sessionToSave()` takes model, view, λ, target SF and import notes from `projectContext()` (live `state` when the project is active, the parked Ctx otherwise). Autosave during a sandbox writes exactly what the project was |
| I2 | **Model replacement paths are enumerated.** `restoreSnapshot` (undo and redo) replaces only the *active* context's model, from that context's own history. The test adapter's `restore()` replaces captured state, including the context state. Only two paths replace the *project* model from outside it: `loadModel` while the project is active, and `transferToAnalyze`. File ▸ New, File ▸ Open, opening an example and opening a session first leave any sandbox (SP6) |
| I3 | **Undo histories never mix.** Transfer adds exactly one project undo entry. Sandbox entries are discarded on reset |
| I4 | **Sandbox and project models share no object references** (built fresh or copied through serialisation) |
| I5 | **View-only guards are identical in every context** (`refuseViewOnly()` unchanged). On phones a structural sandbox can be viewed, inspected and predicted, but not edited (D6) |
| I6 | **Switching context re-solves the visible context** and clears per-model caches (`predictKeyCache`, the design report, the prediction gate state) |
| I7 | **Analyze and Design always show the project.** Switching to them from Learn with a sandbox active parks the sandbox first. Learn shows the active sandbox, or the project when no experiment is open |
| I8 | **Persistence keys:** sandboxes write nothing to storage. Lesson progress (v2) is written regardless of context, because it is not model state |
| I9 | **`window.TrussLab` keeps working.** Its eight members are unchanged. Its `state` is the same object, whose fields show the active context (the swap copies fields; it does not replace `state`) |
| I10 | **Installing a context rebuilds every panel bound to model objects:** the left lists (material cards and section-group rows capture material and group objects, `script.js:1584`, `:1637`), the Inspector (its field handlers capture node and member arrays, `script.js:1956`), the tables, the combination editor, the Design tools and the Learn view. It also clears hover, table hover, drag and member-chain state, and closes the group editor. `solve()` alone does not do this (`script.js:302-325`); without it, an edit in a stale panel would change the parked project's objects with no project undo entry, and autosave (I1) would store it |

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

---

## 9. Assessment and mastery architecture (`TrussAssessment`)

### 9.1 Item record

| Field | | Notes |
|---|---|---|
| `id` | R | `M4.q2` |
| `type` | R | `choice`, `multi-choice`, `numeric`, `order`, `diagram`, `prediction`, `model-task`, `completion` (faded worked step), `explain` (unscored) |
| `level` | R | 1–4 |
| `concepts` | R | Concepts assessed (primary) |
| `uses` | O | Prerequisite concepts used (secondary attribution) |
| `generate` | O | `(rng) => params`. Without it, the item is fixed |
| `prompt` | R | `(params) => tokens`, or fixed tokens |
| `options` | R for choice | `[{ id, text, correct, misconception? }]` (exactly one correct for `choice`; lint) |
| `answer` | R for numeric | `(params, ctx) => { value, kind }`, computed from `ctx.TP` or the solver |
| `tolerance` | O | `{ rel, absShare }`; default from config |
| `sign` | O | `'signed'` (sign judged separately) or `'magnitude'` |
| `unit` | O | The display kind and unit the learner answers in |
| `signatures` | O | `[{ id, when: (params, answer, ctx) => boolean, concept?, misconception?, feedback }]` |
| `hints` | O | Up to 3 levels: text, equation card, or a worked step |
| `criteria` | R for model-task | `evaluateChallenge`-style `[{ id, label, test(model, result) }]` |
| `experiment` | R for model-task and prediction | The experiment the item runs in |
| `phoneAlternative` | R for model-task in a unit check | A non-editing item id (SP7) |
| `diagram` | R for diagram | The expected structured answer (for example the FBD force set: `[{ on, kind, direction?: 'up'│'down'│…│'any', at }]`) |

### 9.2 Checking

- **Numeric.** With the correct answer `c` and the answer `a`, both in SI: correct if `|a − c| ≤ max(rel·|c|, absShare·ref)`. Here `ref` is the item's reference magnitude. Every solver-sourced item must declare it, normally `result.summary.Fref` as `checkJointAnswers` uses; the lint enforces this. Closed-form items may default to `|c|` only when `c ≠ 0`; an item whose answer can be zero must declare `ref`. This is needed because the solver returns raw forces (for example 1e-12 N for a zero-force member), so a learner's correct 0 must be accepted. Defaults: rel 0.01, absShare 0.001. With `sign: 'signed'`, the verdict separates `sizeOk` and `signOk` (the existing "right size, wrong sign" feedback).
- **Unit errors.** Skipped when `|c| ≤ absShare·ref` (no meaningful ratio). Otherwise, if `a/c` (or its magnitude) is within the tolerance of 10^k for k ∈ {±3, ±6, ±9, ±12}, the verdict adds `unitSuspect: k` and the feedback names the likely conversion (mm² vs m², kN vs N, MPa vs Pa).
- **Signatures** are evaluated in order. The first match gives targeted feedback and attribution.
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

### 9.4 Evidence record

```
attempt = { item: 'M4.q2', at: 1764547200000, seed: 17, ok: true, first: true, hints: 0, level: 2,
            concepts: ['force-components'], attributed: ['trig-ratios']?, signature: 'sin-cos-swap'?, misconception: 'mis.…'?, via: 'unit'│'review'│'test-out' }
```

- **`first`:** true if this is the learner's first submission of this item instance (same seed).
- **Attribution:** a wrong attempt with a matched signature or misconception is attributed to that concept as well as to the primary concepts.

### 9.5 Mastery transitions (D8 adopted; thresholds D10 provisional)

```
DEFAULT_CONFIG = Object.freeze({
  profile: 'provisional-2026-11',
  practisedMinAttempts: 3,          // D10
  demonstratedMinShare: 0.8,        // D10
  demonstratedMinLevel: 3,          // D10: at least one item of this level or higher, correct, first submission, no final hint
  masteryMinDelayDays: 3,           // blueprint §10.1 (not separately decided; provisional with D10)
  reviewIntervalsDays: [1, 3, 7, 21],   // D10
  reinforceAfterFailures: 2,
  maxAttemptsKept: 8,
  numericRel: 0.01, numericAbsShare: 0.001,
})
```

State per concept, recomputed by `recordAttempt` and stored with milestone timestamps (§10.2):

| From | To | Rule |
|---|---|---|
| not started | introduced | The UI reports that the section teaching the concept was opened (`recordIntroduced`) |
| introduced | practised | At least `practisedMinAttempts` scored attempts on the concept (any result). Informational: practised is **not** required before demonstration |
| any state below demonstrated | demonstrated | In **one sitting** of the unit check, or of a test-out (a sitting is one set of check items generated at its start; each item is counted once, on its first submission in that sitting), on that concept's items: share correct ≥ `demonstratedMinShare`, **and** at least one correct item of level ≥ `requiredLevel(concept)` without the last hint. `requiredLevel(concept) = min(demonstratedMinLevel, highest objective level for the concept in its unit)`, so a recognition-level concept is not held to a multi-step item. Sets `demonstratedAt` and starts the review schedule |
| demonstrated | mastered | A correct review or dependent-unit item on the concept, at least `masteryMinDelayDays` after `demonstratedAt`. Sets `masteredAt` |
| any of demonstrated or mastered | + needs reinforcement (flag) | `reinforceAfterFailures` failed review or dependent items in a row, or a wrong option tagged with the concept's misconception. The flag is cleared by two consecutive correct attempts |

States never move backwards (an earlier demonstration remains a fact). Reinforcement is a flag, not a downgrade. **Changing thresholds** (a new profile after the pilot, D10) applies to future transitions only, and the profile id stored in progress records which rules produced past states.

### 9.6 Review scheduling

After demonstration, a concept is due at `lastReviewAt + interval[step]` days, with `lastReviewAt = demonstratedAt` at first. Each review sets `lastReviewAt` to its own time, so intervals grow between reviews even when a learner returns late. *(The first Phase 0 text counted every interval from `demonstratedAt`, which put several due dates in the past after a late return; corrected after review.)* Tests: a late review, a wrong review, and the schedule after each. A correct review moves to the next step; a wrong one moves back one step (minimum 0). After the last step, it is reviewed only when flagged. `dueReviews(progress, now)` lists due concepts. `reviewSet(...)` picks 3–6 items: due concepts first, then one item from a prerequisite of the unit the learner is studying, with no two items from the same unit in a row (interleaving). Review is offered, never forced (blueprint §10.3).

### 9.7 Units: completion, skip, test-out (D8)

| Unit status | Meaning |
|---|---|
| `not-started` | — |
| `in-progress` | Any concept it teaches is at least introduced |
| `complete` | Every concept it teaches is at least demonstrated (concept mastery is separate and shown separately). Legacy units L1–L6, which teach no concepts of their own (`covers`, below), are complete when every item of their lesson check is answered correctly in one sitting and their challenge, if any, is passed; this records practice evidence on the covered concepts, not demonstration |
| `completed-v1` | Imported only: the learner marked the lesson complete in a version 1 copy. Shown as "Completed in an earlier version", never counted as evidence-based completion (D8) |
| `tested-out` | The unit check was passed without the lesson (a test-out attempt with `via: 'test-out'`). The concepts become demonstrated, with `via` recorded |
| `skipped` | The learner chose to skip. No concept state changes, and the course map shows the unit as skipped, never as complete |

Prerequisite reminders (blueprint §10.4) use `unitStatus`. Nothing is locked.

---

## 10. Persistence and backward compatibility

### 10.1 Keys (D7 adopted)

| Key | Content | Written by |
|---|---|---|
| `trusslab.learn.v1` | Version 1 progress | Older TrussLab copies only. **Never written by the new version** (left untouched, D7) |
| `trusslab.learn.v1.unreadable` | v1 single backup | Older copies only |
| `trusslab.learn.v2` | Version 2 progress | New version |
| `trusslab.learn.v2.unreadable`, `.2` … `.20` | Numbered backups of unreadable v2 text (D7) | New version, via `TrussModel.backupUnreadable(storage, { backup: 'trusslab.learn.v2.unreadable' }, raw)`, which is reused: it never overwrites an existing different backup and verifies by reading back |
| `trusslab.smoke-test.learn.v2` (+ backups) | Smoke mode | Smoke mode only. Cleared at the start of a smoke run, like the v1 smoke key |

**Every future incompatible progress format gets a new key** (`learn.v3`, …). Within one key, a reader that finds `version` greater than it knows treats the data as **newer**: it does not parse it, back it up as unreadable, or write over it, and the Learn panel says "Your progress was saved by a newer TrussLab". This is the protection that the v1 reader lacks (it overwrites anything not equal to version 1, `lessons.js:316-345`), which is why v1 data must never be written under the v2 key, or vice versa.

### 10.2 Version 2 format (example)

```json
{
  "format": "trusslab-learn-progress",
  "version": 2,
  "thresholdsProfile": "provisional-2026-11",
  "units": {
    "F5": { "status": "complete", "since": 1764547200000 },
    "F6": { "status": "in-progress", "since": 1764633600000 },
    "O2": { "status": "tested-out", "since": 1764460800000 },
    "L4": { "status": "complete", "since": 1764374400000 }
  },
  "concepts": {
    "force": {
      "state": "demonstrated", "reinforce": false,
      "introducedAt": 1764547200000, "demonstratedAt": 1764550000000, "masteredAt": null,
      "review": { "step": 0, "lastReviewAt": 1764550000000, "due": 1764636400000 },
      "attempts": [
        { "item": "F5.q4", "at": 1764549000000, "seed": 3, "ok": true, "first": true, "hints": 0, "level": 2, "via": "unit" },
        { "item": "F5.q6", "at": 1764549500000, "seed": 9, "ok": true, "first": true, "hints": 0, "level": 3, "via": "unit" }
      ]
    }
  },
  "current": { "unit": "F6", "section": 3 },
  "aliases": { "challenge:stress-limit": true, "predict:pratt": true },
  "legacy": {
    "v1": { "mergedAt": 1764546000000, "completed": ["trusses", "axial"], "exercises": ["quiz:axial:0", "predict:pratt"], "challenges": ["stress-limit"] }
  }
}
```

Times are epoch milliseconds, supplied by the UI clock (DOM-free code receives `now`). `attempts` keeps the last `maxAttemptsKept` per concept. Milestone timestamps preserve the facts that trimmed attempts no longer show.

**Size budget.** About 150 concepts × (8 attempts × about 90 bytes + about 200 bytes) ≈ 140 KB at full use. This is acceptable within the browser's per-origin storage (shared with the session). Milestone 2.5 measures a fully populated synthetic record and fails its test above 200 KB.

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

A failure returns `{ saved: false, stage, error }`, and the UI shows a persistent note, as `#sbSave` does for sessions. Writes are debounced (400 ms, as for sessions) and flushed when the page is hidden.

### 10.4 Migration from v1, and rollback

- **Merge, not convert.** At every start-up, after reading both keys, `mergeV1(v2, v1, curriculum, now)` adds v1 facts that the v2 record has not yet absorbed. It records them under `legacy.v1`, so the merge is **idempotent**.

  | v1 fact | Effect on v2 |
  |---|---|
  | Completed lesson | Its legacy unit (L1–L6) gets the status `completed-v1` (not `complete`: v1 completion was self-declared, D8), and the concepts it covers become **introduced** |
  | `quiz:<lesson>:<k>` exercise | A practice attempt on the quiz's concepts (`via: 'v1'`, level 1) |
  | `predict:<example>` exercise | Kept in `aliases` (`predict:pratt` satisfies lesson 2's challenge) and recorded as practice evidence |
  | Passed challenge | Kept in `aliases` and recorded as practice evidence on the challenge's concepts |

- **v1 read failures:**
  - if reading `trusslab.learn.v1` throws, the merge does nothing, records nothing as merged, and is retried at the next start-up;
  - if v1 text is unreadable (not version 1), it is left untouched: never backed up, rewritten or deleted by the new code, which never calls the v1 `saveProgress`. The merge is retried at each start-up; nothing is recorded as merged for it;
  - only facts actually read are recorded in `legacy.v1`, so a later successful read still adds everything.

  Tests in milestone 2.5: "v1 read throws", "v1 unreadable", "v1 readable after an earlier failure".
- **Rollback** (the learner opens an older TrussLab):
  - the older copy reads and writes `learn.v1` only, and never sees `learn.v2`;
  - nothing it does can damage v2;
  - when the learner returns, the merge adds only the *new* v1 facts.
- **The v1 key is never deleted or rewritten** by the new version (D7). There is no "migration complete, remove v1" step. That would be unsafe while older copies may still be in use, and the v1 record is small.
- **Smoke mode:** the smoke test checks that `trusslab.learn.v1`, `trusslab.learn.v2` and all their backups are unchanged after a run.

### 10.5 D11: progress export, reset and recovery (outstanding; evaluation)

| Control | Value to learners | Implementation sketch | Risks |
|---|---|---|---|
| Export | A backup, and moving to another browser or computer (localStorage is per browser and per origin) | A download of the normalised v2 JSON through the existing `download()` helper | The file reveals learning history (what was studied and when). It is low sensitivity, but it is personal data the learner may share unknowingly. Say so next to the button |
| Import | Without it, export is only an archive | File picker → `normaliseProgressV2` → back up the current progress (numbered), then replace. Never merge silently | A malformed or hostile file: normalisation drops unknown structures. Text is never rendered as HTML (content is escaped) |
| Reset | A fresh start, or a shared computer | Confirmation, then copy the current text to `trusslab.learn.v2.reset` (numbered like the backups), then write an empty record | Accidental reset. Mitigation: "Undo reset" for the session, plus the stored reset copy, restorable from the same menu until the next reset |
| Recovery | Undo a mistaken reset or import | Restore from `.reset` or the latest pre-import backup, with verification | Several copies use storage space (bounded at 20, as for sessions) |

**Privacy facts.**

- Progress never leaves the device unless the learner exports it. There is no network.
- In Chromium browsers, pages opened from `file://` may share one storage origin, so another local HTML page could read the progress. This is to be verified in Chrome, Safari and Firefox during milestone 2.5, and documented in `docs/development/local-testing.md` if confirmed. Progress contains no names or answers in free text, only item ids, results and times.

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
- **Planned units** (`status: 'planned'`) are not shown to learners (SP8). A domain with no ready units shows "Coming later".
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

### 11.6 Phones (D6 adopted)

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

### 11.8 If D4 option C is not approved

The same views are built inside `script.js` §19, registered through `LEARN_VIEWS`, using the same page functions directly. Nothing in this section depends on the file location.

---

## 12. Testing architecture

### 12.1 Suites

| Layer | Suite | Key checks |
|---|---|---|
| Curriculum registry | `test/curriculum.test.js` (new) | Registration, duplicate ids, sealing, queries, alias and retired resolution |
| Dependency graph | `test/curriculum.test.js` | Acyclic; all references resolve; hard prerequisites of every MVP unit are MVP; `uses` concepts taught by an ancestor; every concept taught by exactly one non-legacy unit (legacy `covers` excluded); every taught concept has a check item of its required level (§9.5); unit order consistent with `topoOrder` |
| Content lint | `test/curriculum.test.js` (runs over all content files) | Required fields per status; archetype-required sections present; no HTML; no global identifiers in content; worked functions return finite q-values on their models; check composition (§5.10); phone route present (SP7) |
| Glossary | `test/glossary.test.js` (new) | Markup parsing; first-occurrence linking; prerequisite-aware use; `plain` text links only earlier terms; search ranking; symbol disambiguation |
| Equation cards | `test/glossary.test.js` | Every variable resolves to a term with a unit kind; the kinds are dimensionally consistent with the stated equation (dimension algebra on kinds) |
| Physics | `test/physics.test.js` (new) | Closed forms, invariants, validation, cross-checks against `FEA.analyze` (§7.5), scene builders produce finite geometry and complete descriptions |
| Assessment | `test/assessment.test.js` (new) | Tolerance boundaries; sign separation; unit-error recognition for each power of ten; signature precedence; choice integrity; rng determinism and distribution sanity; generators for 50 seeds |
| Mastery | `test/assessment.test.js` | Every transition and non-transition at its threshold (just below and just above); flag set and clear; review step movement; test-out and skip; config overrides; profile recorded |
| Persistence | `test/lessons.test.js` (extended) | v2 round trip; verified write; read failure → no writes; corrupt → numbered backup, never overwriting; newer version → no writes; v1 never written (byte-equal before and after every operation); merge idempotence; rollback scenario (v1 changed after merge); size budget; the existing v1 checks unchanged |
| Education extensions | `test/education.test.js` (extended) | `staticDeterminacy` on all nine examples (settlement example, r = 4 and degree 1: not from statics; A-frame and cantilever, r = 4 and degree 0: from statics; the other stable examples, r = 3 and degree 0: from statics; mechanism: not applicable); `zeroForceReason` types confirmed by the solver; `reactionCheck`; `sectionCut` against solver forces; `structureScene` roles match member states; parametric builders produce the expected geometry and stable models |
| Sandbox isolation | `test/browser-smoke.js` (new scenarios) | Enter a sandbox, edit with real events, then: `projectModel()` byte-equal to before; the smoke session key holds the project model; project undo length unchanged; `T.diff(captureBefore, captureAfterLeave)` empty except for expected fields; transfer adds exactly one project undo entry and Ctrl+Z restores the project; a phone-mode edit is refused in a sandbox; Analyze shows the project while a sandbox is parked; immediately after entering, and again after leaving, a material-name edit and an Inspector field edit change only the visible context's model (I10) |
| Browser interactions | `test/browser-smoke.js` | Course map renders from the registry (seal report has no errors); a unit flow (predict → explore → item → evidence written to the v2 smoke key); glossary popover keyboard path; a physics experiment updates numbers and description; phone mode allows items and physics but refuses model tasks |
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

---

## 13. Proposals made by this specification (awaiting confirmation)

These are recorded in the blueprint's decision register (§14) as **Proposed**.

| ID | Proposal | Where |
|---|---|---|
| SP1 | New files and globals: `content/` folder and the eight file names; `glossary.js` (`TrussGlossary`); `assessment.js` (`TrussAssessment`) | §2.2, §2.3, §2.5 |
| SP2 | v2 progress persistence in `lessons.js`; mastery rules in `assessment.js` | §2.7 |
| SP3 | The six existing lessons registered as legacy units L1–L6 until new units cover them | §2.7, roadmap 2.6 |
| SP4 | λ and target SF are per context in sandboxes | §8.3 |
| SP5 | Sandboxes live in memory only (until reset or reload) | §8.4 |
| SP6 | Global actions while a sandbox is active (File actions leave the sandbox; Export labels experiment output) | §8.6 |
| SP7 | Every unit check has a non-editing route; model tasks are additional evidence | §9.1, §11.6 |
| SP8 | Planned units are hidden from learners | §11.2 |
| SP9 | Explicit term markup only; no automatic term detection | §6.4 |
| SP10 | Skill updates (engineering rules for D2; architecture for new files, globals and script order; testing for new suites; UI design for new contract ids) are made in the milestone that introduces each change, with the maintainer's approval of that milestone | Roadmap |

Outstanding maintainer decisions affecting this architecture: **D4** (Learn UI location, §2.8) and **D11** (export, import and reset, §10.5).
