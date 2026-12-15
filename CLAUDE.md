# TrussLab: working notes for Claude

TrussLab is a browser app for linear-elastic analysis of 2D pin-jointed trusses by the Direct Stiffness Method. It is being extended, one reviewed milestone at a time, into a tool for learning and design that teaches from the mathematics the solver actually performs. `README.md` is the user documentation; this file is the working agreement for changing the code.

## Skills in this repository

Load the matching project skill before you start (the skill list describes each one); they hold the detail this file only summarises. `frontend-design` is Anthropic's general design skill, vendored unmodified under Apache 2.0 (source, commit and hashes in its `UPSTREAM.md`): read it through `trusslab-ui-design`, which takes precedence for TrussLab, and never edit the vendored files. The education and design logic (milestones 7–11) is covered by `trusslab-architecture` (files, globals, the result-hiding and view-only rules) and `trusslab-engineering-rules` (what they may compute and show).

Educational expansion: `docs/education/` is authoritative. The blueprint says what is taught, the architecture how it runs in software (schemas, assessment and mastery rules, persistence), the roadmap the milestone order with each milestone's scope, tests and acceptance (including the vertical-slice checks VS1–VS10), and the authoring standard how content is written. Read the roadmap entry of a milestone and the architecture sections it cites before planning it; decisions are recorded there, not here.

Independent review and bounded autonomy: `trusslab-review` runs the two read-only review agents in `.claude/agents/` (`trusslab-engineering-reviewer`, `trusslab-regression-auditor`) on a bundle of the diff and fresh test output; `trusslab-milestone-workflow` §6 says when. `trusslab-autonomous-task` is started only by the maintainer (`/trusslab-autonomous-task <task>`): plan, approval, then at most 8 iterations with evaluations, reviews and a completion gate, state in `.claude/work/` (gitignored). After a compaction, if `.claude/work/` holds an unfinished run, read its status before doing anything else. `python3 -I .claude/hooks/selftest_workflow.py` tests the workflow scripts.

## Hard constraints

The app must keep working when someone double-clicks `index.html` (a `file://` page) with nothing installed. That rules out a build step, npm or any package manager, frontend frameworks, ES modules (`import`/`export`), `fetch()` of application data, JSON files loaded at runtime, servers and backends, external APIs, and remotely hosted fonts, scripts or stylesheets. Use classic `<script>` files in a fixed order that share explicitly named globals, and keep data in JavaScript registries. A feature that genuinely needs a network or a backend is documented as an optional extension, never made a dependency. A local HTTP server may be used as a testing workaround (see `docs/development/local-testing.md`), but the app must never require one.

Keep `fea-core.js` one self-contained file. Change its mathematical formulation only with a stated reason, documentation, and regression tests. New model, education and design logic must not touch the DOM, so that it can be tested headlessly like the engine.

## The structural model

2D, linear-elastic, small-displacement, pin-jointed truss analysed by the Direct Stiffness Method. Members carry axial force only: never add bending to a truss member or suggest the model is 3D. Euler buckling uses the pin-ended assumption, K = 1. Support restraints act along the x′, y′ axes of a nodal frame rotated by α. Formulas, conventions and the rules for upcoming features are in `trusslab-engineering-rules`.

## Engineering restrictions

- The horizontal-extent / maximum-total-displacement ratio is not a design acceptance criterion. The design deflection check uses the agreed reference-chord measure (deflection across the line between two chosen nodes, relative to that line's own movement) against a limit the user sets; with none set, serviceability is "not configured". Never invent a universal limit.
- Never add safety factors, utilisations or member classifications across load cases or combinations. Solve each combination directly and take the worst governing value.
- Since milestone 3, λ scales every action of the active load case: nodal loads and prescribed settlements alike. Since milestone 5 it multiplies a combination once, after its factors: λ·Σγᵢ·Fᵢ. λ = 0 gives zero results only for a stable model; a mechanism stays unstable at any λ.

## Current code

| Global | Defined in | Notes |
|---|---|---|
| `FEA` | `fea-core.js` | Numerical engine; also `module.exports` under Node |
| `TrussModel` | `model.js` | DOM-free model layer: parser, materials and sections, model objects and load cases, material densities and the generated self-weight case, load combinations, file format version 2 (`readModel` also reads version 1 files, reports and sessions), `validateModel`, examples, `toAnalysisInput`, saved-session storage with injected `Storage`; also `module.exports` under Node |
| `TrussEducation` | `education.js` | DOM-free teaching logic: guided build, worked calculations, predictions, free-body diagrams, method of joints, Solver Explorer. Reads `FEA.analyze()` results, never solves |
| `TrussDesign` | `design.js` | DOM-free design logic: section catalogue, checks over every state, fully stressed sizing, reference-chord deflection. Never changes the model it is given |
| `TrussLessons` | `lessons.js` | DOM-free curriculum (six lessons), challenges, lesson progress with injected `Storage`: v1 (`trusslab.learn.v1`, only read since milestone 2.6) and, since milestone 2.5, v2 (`trusslab.learn.v2`: `loadProgressV2`, `saveProgressV2`, `normaliseProgressV2`, `mergeV1`, `openProgressV2`; verified writes, numbered backups, newer-version refusal, idempotent v1 merge). Stores what `TrussAssessment` computes and decides no evidence or mastery rule, with two narrow exceptions: the unit-status precedence of `completed-v1` (architecture §10.4), applied by `mergeV1` (and `recordCompletedV1`, kept for the API; the Mark as complete button was removed in 2.8), and the once-per-alias rule for legacy predictions and challenges (`recordLegacyAlias`). Since 2.6 it registers the six lessons as legacy units L1–L6 (`registerLegacyUnits`, `RESERVED_CONCEPTS`, `recordCompletedV1`, `recordLegacyAlias`) |
| `TrussCurriculum` | `curriculum.js` | DOM-free curriculum registry of the educational expansion (Phase 2, milestone 2.1): content packs registered by the eight `content/*.js` files, queries, the prerequisite graph, visibility (only `ready` and active legacy units reach learners) and the content lint; `script.js` seals it at start-up. Today it holds 76 units: 73 planned outlines and the O1, O2, F1 draft prototypes; since 2.6 also the legacy units L1–L6 (`registerLegacy`) and the 17 reserved concept ids of their tags (architecture §4.2) |
| `TrussGlossary` | `glossary.js` | DOM-free glossary and equation cards (Phase 2, milestone 2.2): `[[term]]` parsing (explicit markup only), first-occurrence linking, the usage lint view, search (with a learner-visible filter), relations, equation cards resolved to terms, units and quantity kinds, the notation table. Reads `TrussCurriculum`, which holds the records and every lint rule |
| `TrussPhysics` | `physics.js` | DOM-free closed-form, non-structural physics (Phase 2, milestone 2.3; DEC-02): vectors, exact unit conversion, gravity, scene descriptions. Never imitates the truss solver |
| `TrussAssessment` | `assessment.js` | DOM-free assessment and mastery rules (Phase 2, milestone 2.4): seeded generation, answer checking, sittings, evidence attribution, concept states, unit status, review scheduling, provisional DEC-10 thresholds in `DEFAULT_CONFIG`; since 2.5 the stored reinforcement run counters `runs` (review E3), `deriveRuns`, `recordV1Fact`. Takes a progress record and returns a new one; stores nothing (persistence is `lessons.js`); `now` and seeds are parameters |
| `TrussLab` | `script.js` (end) | Older test hook that exposes live internal state. Keep it unchanged for compatibility; new code and tests must not depend on it |
| `TrussLabTest` | `script.js` section 17 | Testing adapter, version 2, installed only in smoke mode (`?smoke`); additive since 2.7: `context`, `projectModel`, `projectSettings`, `sandboxKeys`, `openExperiment`, `setExperimentParam`, `exportBaseName`, `reportMeta`, `simulateReload`; since 2.8: `openUnit`, `setCourseDrafts`, `learnView` |

Script order in `index.html`: `fea-core.js`, `model.js`, `education.js`, `design.js`, `physics.js`, `curriculum.js`, the eight `content/*.js` files, `glossary.js`, `assessment.js`, `lessons.js`, then `script.js`. `fea-core.js` was not changed by milestones 6–11.

Saved sessions live in `localStorage` under `trusslab.session.v2`; `trusslab.session.v1` is migrated once and removed only after a verified version 2 write, and an unreadable version 2 session is kept under `trusslab.session.v2.unreadable` (`.2`, `.3`, …). Lesson progress lives apart: version 1 under `trusslab.learn.v1`, only read since milestone 2.6; version 2 learning progress, which the lessons write since 2.6, has its own key, `trusslab.learn.v2` (backups `.unreadable`, `.2` … `.20`), and never writes, renames or removes the v1 key (architecture §10). Smoke mode uses the `trusslab.smoke-test.*` keys and never touches the user's.

## Tests

- Headless: `.claude/skills/trusslab-testing/scripts/check.sh` syntax-checks every `.js` file and runs every `test/*.test.js` suite. Today: `fea-core` 41, `model` 722 (with the nine examples at λ = 1 against the regression baseline `test/fixtures/examples-baseline.js`), `education` 203, `design` 61, `lessons` 261, `curriculum` 175, `glossary` 90, `physics` 98, `assessment` 332 checks.
- Browser smoke test (`test/browser-smoke.js`), in two modes:
  - `index.html?smoke` runs every scenario against the real page and must end with PASS.
  - `index.html?smoke=selftest` adds one deliberately failing scenario. It ends with PASS only if exactly that scenario fails and every clean-up check still passes, which shows that a failing test cannot damage the user's work.
  - `python3 -I .claude/skills/trusslab-testing/scripts/browser_check.py` runs both in headless Chrome (471 checks pass in `?smoke` today; Safari and Firefox need a manual run).
- Report browser verification only when it has actually been performed in a browser. If no browser is available, say so, list the smoke test as unverified, and give the user the manual verification steps in `docs/development/local-testing.md`.

## Roadmap

Done:
- `81eac1c` Rev 1: review fixes, numerical test suite, licence, `.gitignore`.
- `0bb4657` Rev 2, milestone 1: browser smoke test and the `TrussLabTest` adapter.
- `0e3dbae` Rev 3: the D and G shortcuts refresh the legend and autosave.
- `3b88695`, `1a0b122`: `CLAUDE.md`, the project Skills, local testing notes, the vendored `frontend-design` Skill, `trusslab-ui-design` and the redesign milestone.
- `4712cba` Rev 4, milestone 2: DOM-free model layer (`model.js`, global `TrussModel`) and the example baseline; no behaviour change.
- `dac8c99` Rev 5, milestone 3: load cases, λ on loads and settlements, file format version 2 reading version 1 files, reports and sessions, verified session storage, `validateModel`, `TrussLabTest` version 2.
- `1e4820c` Rev 6, milestone 4: material density and the generated self-weight case.
- `16d3fc9` Rev 7, milestone 4 decisions (maintainer, final): version 2 with optional fields and a documented downgrade limitation; missing densities never filled in from a preset; a self-weight case lacking a density always marked incomplete; Douglas fir 540 kg/m³ labelled approximate.
- `4ff2eb9` Rev 8, milestone 5: load combinations, each solved directly, with the worst governing value over their own results.
- `b2bd934` Rev 9: `CLAUDE.md` trimmed.
- `3791c09` Rev 10, milestones 6–11, implemented in one delegated assignment (log in `docs/development/progress.md`): 6 the Midnight Engineering Lab redesign (Learn / Analyze / Design, Guided / Technical, phone view-only, IBM Plex bundled); 7 prediction and worked calculations; 8 free-body diagrams and the method of joints; 9 the Solver Explorer; 10 design checks over every state, fully stressed sizing and the reference-chord deflection (optional version 2 field `design`); 11 six lessons with challenges and stored progress.

The rules and decisions behind each milestone are in `README.md` and in `trusslab-engineering-rules` with its references.

- Rev 12, educational expansion Phase 1 (milestones 1.1–1.4, specified in `docs/education/`): roller, determinacy and method-of-joints explanations with `TrussEducation.staticDeterminacy`; zero-force reasons with `TrussEducation.zeroForceReason` (symmetry only where exact); λ is the "load multiplier" in all user-visible text (internal `loadFactor` ids unchanged); documentation drift (E12) corrected.
- Rev 14, educational expansion Phase 2, milestones 2.1–2.4 (`docs/education/education-roadmap.md` §4): the curriculum registry, eight content files with the 76 unit outlines and the O1, O2, F1 draft prototypes, and the content lint (2.1); glossary, equation cards and notation (2.2); `TrussPhysics` (2.3); `TrussAssessment` (2.4). Vertical-slice checks VS1–VS3 and VS5–VS7 pass headless. Maintainer decisions after the 2.4 review: presentation seeds for generated items (architecture §9.4.2) and stored reinforcement run counters, to be implemented in 2.5 (§9.5).
- `584681f` Rev 15, milestone 2.5 (`docs/education/education-roadmap.md` §4, 2.5): progress v2 under `trusslab.learn.v2` (verified writes, numbered backups, newer-version refusal, unknown fields kept, 512 KiB limit), the idempotent v1 merge (pending until 2.6 registers L1–L6), stored presentation seeds and run counters. The six decisions of architecture §10.3 approved by the maintainer on 2026-12-13; follow-up: decision 1 and 2 wording, a regression test for unreadable text appearing after start-up, the measured size headroom (6.5 %) with a capacity evaluation required before Phase 3 (architecture §10.2), and Safari recorded as NOT TESTED.

- `d091e8a` Rev 16: the milestone 2.5 follow-up (decision wording, a regression test, measured size headroom, Safari NOT TESTED).
- Rev 17, educational expansion Phase 2, milestones 2.6–2.8, completing Phase 2 (accepted by the maintainer on 2026-12-14; Safari NOT TESTED).
  - 2.6: L1–L6 registered as legacy units, with 17 reserved concept ids (a narrow exception to E4, architecture §4.2); lessons record to v2 only; legacy evidence is practice only.
  - 2.7: experiment sandboxes in `script.js` §4 (I1–I13, SP4–SP6, SP11); the guided build, the prediction exercises and the lesson models run in them.
  - 2.8: the Learn shell in §19 (option A): course map, unit pages, glossary, review, sittings, evidence-based legacy completion ("Mark as complete" removed), phone learning; F-X9 is F1's one-bar experiment.
  - VS1–VS10 pass (headless and smoke).

Next: the maintainer's post-Phase-2 code cleanup, then Phase 3, milestone 3.1 (the vertical slice O1, O2, F1 as reviewed content; `docs/education/education-roadmap.md` §5). Before Phase 3: the storage capacity evaluation of architecture §10.2.

Not planned for now: an AI tutor, beam or frame elements, 3D, dynamics, brute-force optimisation, automated grading of written reasoning, gamification.

Update this section whenever a milestone is committed.

## Working agreement

- One step at a time. After each step, report the files changed, the test results and what is still unverified, then wait for review. The one exception is a task the maintainer starts with `/trusslab-autonomous-task`: after they approve its plan, the approved phases run without a pause between them, and it still stops for decisions, blockers, repeated failure, its iteration cap and the final report.
- Commits go directly to `main`. The maintainer often commits and pushes reviewed work themselves, so check `git log` before committing. Never amend, rebase or force-push commits that are already on `origin`.
- Never claim browser testing that did not happen.
- Machine-specific setup (opening the app from protected macOS folders, browser permissions, the optional local server) is in `docs/development/local-testing.md`.
