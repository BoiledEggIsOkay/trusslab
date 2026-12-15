# TrussLab Educational Blueprint

*Status: planning document (no application change). Written 2026-11-30 against `main` at `3791c09` (Rev 10). It guides future education milestones. It does not authorise any of them: each milestone still needs its own plan and approval under the rules in `CLAUDE.md` and the project skills. The decisions that govern them are in §14.*

**The four Phase 0 documents.** Each has one responsibility. They cross-reference each other and do not repeat each other:

| Document | Responsibility |
|---|---|
| `educational-blueprint.md` (this file) | **What** the learner learns and why: philosophy, audience, curriculum, prerequisites, experiments, teaching methods, mastery semantics, scope, priorities, phases, and the decision register |
| `educational-architecture.md` | **How** the curriculum is represented and implemented: modules, schemas, assessment, mastery, persistence, legacy migration, sandboxes, interface, validation |
| `education-roadmap.md` | **How** it is developed: milestones, dependencies, order, tests, review gates, acceptance and phase exit criteria |
| `content-authoring-standard.md` | **How** content is written, calculated, assessed, sourced, reviewed and approved |

*Revision 2 (Phase 0, 2026-11-30):*

- *The maintainer's decisions DEC-01–DEC-15 are recorded in the decision register (§14), each with a status (Adopted, Provisional, Outstanding, Deferred, or Proposed by the Phase 0 specification).*
- *DEC-05 revises §11.4: experiments run in an isolated sandbox by default.*
- *Two companion documents now hold the software design and the development plan:*
  - *`educational-architecture.md`: how the curriculum is represented in software;*
  - *`education-roadmap.md`: the milestones.*

  *This blueprint remains the authority on what is taught. Where an earlier recommendation was superseded, it is kept and marked, not deleted.*

*Revision 3 (final Phase 0 review, 2026-12-02, against `main` at `802901b`, Rev 11, clean working tree). No decision status was changed. Changes made:*

- *The settlement and determinacy statements were corrected and collected in a new §4.12. The criterion "r > 3 and a non-rigid pattern" is exact only when the unsupported truss is internally rigid. Probes against the real solver found a stable truss with r = 4 and degree 1 that takes no force from any settlement (Appendix A.3).*
- *The rules for legacy completion, evidence and mastery were made explicit (§10.1, §11.5, §11.7).*
- *The phone routes were checked against the MVP units. One new proposal was recorded: SP11, which covers parameter controls in structural experiments (§11.6, §14.3).*
- *The vertical-slice validation of Phase 2 was added (§13).*
- *Three inline prerequisite lines (M6, B2, B5) were aligned with §5.3.*
- *A recommendation was added for the decision-ID collision (§14.5).*

*Revision 4 (Phase 0 completion, 2026-12-02, against `main` at `802901b`; application code unchanged). The maintainer's rulings for this revision are recorded in §14. Changes made:*

- *Decisions were renamed `DEC-01` … `DEC-15`. The curriculum unit IDs, including D1–D14, are unchanged (§14.1).*
- *SP1–SP11 are approved.*
- *The description of the legacy lessons was corrected throughout. They stay unchanged in `TrussLessons.LESSONS`, with legacy records in `TrussCurriculum` (§3.4, §11.2, §11.3, §11.7, §13).*
- *A3 is a soft prerequisite of A4 (§4.7, §5.2, §5.3).*
- *The split-tier units are scheduled in full (§4.10b; roadmap §11.4).*
- *Notation and physics corrections: F_g = m·g for weight, with W reserved for work; static friction |F_s| ≤ μ_s·F_N; quasi-static behaviour; favourable permanent actions (§4.4, §4.5, §4.10, §8.5).*
- *The MVP capstone uses MVP concepts only. A6 is an optional extension (§4.10).*
- *Assessment sittings and dependent-unit evidence were defined (§10.1, §10.2; architecture §9.4).*
- *A fourth document was added: `content-authoring-standard.md`.*

Throughout, **[verified]** marks a statement about the existing code that was confirmed during this investigation, by reading the code, by running the headless suites and the browser smoke test, or by running small probe scripts against the real modules outside the repository. Other statements about existing behaviour come from code reading.

---

## 1. Executive Summary

**Direction.** TrussLab becomes a *physics-first structural engineering course* built around its existing solver. A learner who does not know what a force is can start, and should finish able to analyse a truss by hand, explain the solver's results, and design a simple truss responsibly. The destination stays structural engineering. Physics is taught only where it builds toward statics, materials and structural behaviour. There is no electricity, optics, thermodynamics or modern physics, and dynamics appears only as far as is needed to understand what "static" means.

**What exists today [verified].** TrussLab already has an unusually honest teaching core:

- a guided first truss;
- tension/compression prediction with results hidden until the learner commits;
- worked calculations that use the solver's own numbers;
- free-body diagrams of joints;
- a method-of-joints exercise checked against the solver;
- a 14-stage Solver Explorer over the real stiffness matrices;
- six lessons with quizzes, objective challenges and safely stored progress.

All of it is DOM-free where it should be and headlessly tested (education 157 checks, lessons 58 checks, all passing). This is the foundation to build on, not something to replace.

**What is missing.** The six lessons start at "Understanding trusses". They assume force, vectors, trigonometry, moments, units, stress and matrices without teaching them. Some of these concepts are used before they are introduced: lesson 3 uses ΣM = 0, and no lesson teaches moments. Nothing teaches the features the app is proudest of: load cases, self-weight, combinations, λ, settlements, safety factors, deflection criteria and sizing. A lesson is "complete" when the learner presses **Mark as complete**, whatever they got right. There is no glossary and no concept map. Progress records only completed lessons, correct quiz items, and passed challenges.

**What this blueprint proposes.**

1. **A curriculum of 76 units** (§4): 74 in seven domains plus 2 orientation units. The order is foundations of physics → mechanics and mathematical tools → structural systems → truss analysis by hand → materials and member behaviour → the stiffness method → loads, safety and design. The user's suggested six-domain framework was restructured: the Direct Stiffness Method needs stiffness (materials) first, so "Statics and Analysis" was split into hand analysis (before materials) and computational analysis (after).
2. **An explicit concept dependency graph** (§5) with a critical path, optional branches, and spiral revisits.
3. **Eight lesson archetypes** (§6): the user's ten-step sequence, adapted per subject type, with a predict–observe–explain core and explicit misconception handling.
4. **An experiment catalogue of 49 activities** (§7). Twelve work with existing capabilities as they are, and fifteen more need only a guided activity or a new view over existing logic; the others need new lightweight closed-form simulations or new UI.
5. **A glossary and an equation-card standard** (§8), with a notation policy that resolves real symbol collisions (N, M, K, k, R, r, `fy`).
6. **An evidence-based mastery model** (§9–10): introduced → practised → demonstrated → mastered, plus "needs reinforcement". It uses objective items only, with no points, streaks or badges, and light spaced review.
7. **Minimal architecture** (§11, specified in `educational-architecture.md`):
   - a few new DOM-free registries and modules (curriculum, glossary, assessment, a small physics module) in classic scripts;
   - one content file per domain (DEC-03, adopted);
   - experiments in an isolated sandbox (DEC-05, adopted);
   - a progress format version 2 under the **new storage key** `trusslab.learn.v2` (DEC-07, adopted).

   No plugin system and no content management system.
8. **A phased roadmap** (§13, detailed in `education-roadmap.md`). Fix and prepare → minimal infrastructure → the **MVP beginner path** (37 units, from "what is a force" to "analyse a Pratt truss by hand and check one member against yield and buckling") → core structural depth → the stiffness method → loads and design → enrichment.

**Decisions** are collected in the register in §14.

- **Adopted by the maintainer (2026-11-30):**
  - limited motion content (DEC-01);
  - the `TrussPhysics` source-of-truth rule (DEC-02);
  - one content file per domain (DEC-03);
  - sandbox experiments (DEC-05);
  - learning on phones (DEC-06);
  - the new progress key (DEC-07);
  - evidence-based completion (DEC-08);
  - "load multiplier (λ)" (DEC-09);
  - illustrative code combinations (DEC-13);
  - Guided by default (DEC-14);
  - a novice walkthrough (DEC-15).
- **Provisional:** the mastery thresholds (DEC-10).
- **Adopted sourcing standard, case selection deferred:** real-world case studies (DEC-12).
- **Still outstanding:** where the Learn UI lives (DEC-04; the existing `script.js` §19 is the approved fallback) and progress export, import and reset (DEC-11). Neither is a dependency of any scheduled milestone.
- **Approved (revision 4):** the eleven proposals of the Phase 0 specification, SP1–SP11 (§14.3).

*(First-version list of open questions, superseded by §14: whether minimal motion content conflicts with "dynamics: not planned"; the storage key and the content-file layout; whether to extract the Learn UI from `script.js`; whether experiments edit the user's model or a sandbox; whether Learn simulations are allowed in phone view-only mode; renaming λ from "load factor" to "load multiplier" in the UI.)*

---

## 2. Educational Vision and Philosophy

### 2.1 Vision

> TrussLab takes a curious person with no physics background from "what is a force?" to analysing, understanding and designing a truss, and teaches every step from the mathematics the solver actually performs.

The learner's long-term goal is **independent engineering reasoning**. That means being able to:

- predict qualitatively what a structure will do;
- set up the equilibrium equations;
- compute by hand where hand computation is possible;
- read and question a computer result;
- judge whether a design is adequate, and say what the model leaves out.

### 2.2 Scope rule

A topic belongs in TrussLab if, and only if, it is needed (or is the most direct route) to understand **static equilibrium, the behaviour of axially loaded members and pin-jointed trusses, or their design**. Motion, energy and momentum appear only where they explain statics:

- why equilibrium means zero acceleration;
- why a spring stores energy (the basis of energy methods);
- why dynamic loads are a different problem that TrussLab does not solve.

### 2.3 Pedagogical principles

The ten principles requested, made operational. Each has a test that a reviewer can apply to any unit.

| # | Principle | Operational test for a unit |
|---|---|---|
| P1 | No assumed prior knowledge | Every term and symbol it uses is either taught in it or listed as a prerequisite unit or glossary entry that teaches it |
| P2 | Physical intuition before mathematical abstraction | A phenomenon, picture or experiment comes before the first equation |
| P3 | Terminology before reliance | A technical word is defined (glossary-linked) at its first use in the unit |
| P4 | Explain why equations work | Every equation has an equation card (§8.3): origin, assumptions, validity limits |
| P5 | Mathematics alongside physics | Mathematical tools are taught in the unit that first needs them (§4.9), never in a detached mathematics course |
| P6 | Real engineering examples | Each unit names at least one real structure or situation where the idea matters |
| P7 | Experimentation and prediction | Where an observable exists, the learner commits to a prediction before seeing it (§6.2) |
| P8 | Connect to earlier concepts | Each unit states what it builds on and where it will be revisited (§5.4) |
| P9 | Distinguish intuitive and rigorous | Explanations are layered: "in plain words" and then "precisely" (§8.1), and the plain version is never wrong, only less complete |
| P10 | Never trade accuracy for simplicity | Every simplification states its limits. Any text that would be false outside a stated idealisation carries that idealisation ("in an ideal pin-jointed truss…") |

Two project-specific principles are inherited from `trusslab-engineering-rules` and `design-conventions.md` §6, and apply to all new content:

- **P11. Numbers come from the solver or from a stated, tested formula** (made a rule by DEC-02, adopted). Structural numbers come from `FEA.analyze()`. Non-structural physics numbers come from closed-form functions in a DOM-free module with headless tests (§11). There are no scripted imitations and no hand-typed results.
- **P12. Honest visuals and honest scope.** Label deformation scale factors. Never animate a load "travelling" through a truss. Show "unstable: no solution" for mechanisms. Keep the distinction between educational analysis and code-compliant design visible.

### 2.4 What "beginner" means here

The design target is an adult or older teenager. They read fluently, can do arithmetic with fractions and decimals, and may have forgotten algebra. They have no physics and do not know words such as vector, equilibrium, moment, stress, truss or load factor. Younger learners, teachers and practising engineers are served by the same content through progressive disclosure (Guided/Technical mode, optional depth, placement checks), not by separate courses.

---

## 3. Existing TrussLab Education Audit

### 3.1 Inventory

| Capability | Where | What it does | State |
|---|---|---|---|
| Guided first truss | `education.js:25-56` (`BUILD_STEPS`, `buildProgress`), UI `script.js` §19 (`learnBuildView`) | 5 ordered steps (3 nodes, 3 members, ≥ 3 restraints, a load, a stable solution), each checked from the model and the solver result; a later step counts only once earlier ones are done | Works [verified by tests and smoke test] |
| Next-step hints | `education.js:59` `nextStepHint` | One-sentence hint from the model state (no nodes → place nodes; < 3 restraints → add supports; mechanism → add member or support; …) | Works |
| Worked calculations | `education.js:89` `memberCalc`, `:185` `nodeCalc`; Inspector | Geometry → δ → N → σ → ε → yield SF → Euler P_cr → buckling SF → governing SF, each with equation, substitution, result and meaning, all from `result.members[k]`; for a node, \|u\| and the reaction from joint equilibrium | Works [verified: education tests assert solver equality and A-frame closed forms] |
| Predictions | `education.js:215-275` (`checkPredictions`, `zeroForceRule`, `PREDICTION_EXERCISES`), UI `script.js:3474+` | Tension/compression/zero for every member, results hidden until all are answered (`resultsHidden()`, `script.js:3495`), "try the wrong ones again"; explanation from the solver's δ and N plus a zero-force rule where one applies exactly | Works; explanation gap (§3.3) |
| Zero-force rules | `education.js:221` | Two exact rules at unloaded, unsupported joints: two non-collinear members; three members with two collinear | Correct but narrow (§3.3) |
| Free-body diagram | `education.js:278` `fbd`; SVG in `script.js` §19 | Isolated joint, all member forces (tension pulls away, compression pushes), load, reaction, components, ΣF_x, ΣF_y and the real round-off residual | Works |
| Method of joints | `education.js:300-357` (`jointExercise`, `nextJoint`, `checkJointAnswers`) | Learner solves joint by joint (≤ 2 unknowns, assume tension); reactions are given; answers checked to 1 % of \|N\| or 0.1 % of the largest force, with the sign judged separately; "show the solution" (Cramer's rule) | Works; wording issue for indeterminate trusses (§3.3) |
| Solver Explorer | `education.js:363-445`, UI `script.js:3856+` | 14 stages (model → numbering → DOFs → member stiffness → Tᵀ·k·T → assembly with clickable K entries → BCs → partition → K_ff → b_f → u → N → R → equilibrium); tables up to 24 DOFs; stages after K_ff unavailable for mechanisms | Works [verified: Tᵀ·k·T equals the solver's kᵉ in tests] |
| Lessons | `lessons.js:32-279` | 6 lessons: trusses; tension/compression; supports/reactions; stress/strain; stability/buckling; DSM. Each has objectives, prerequisites (text), intro, explanation, equations, variables, a worked example computed from the real model, an activity link, practice, a 2–3-item multiple-choice check, summary, misconceptions and a challenge (5 of 6) | Works [verified: all 6 worked examples produce output on their models] |
| Challenges | `lessons.js:282` `evaluateChallenge` | Objective criteria evaluated on the current model and result (stable, member count, \|σ\| ≤ 50 MPa, …) | Works; criteria are robust |
| Progress | `lessons.js:303-352`, `script.js:4046-4070` | `trusslab.learn.v1`: `{version:1, current, completed[], exercises{}, challenges{}}`; no write after a failed read; unreadable text backed up once; verified write | Works; semantics limited (§3.3) |
| Learn home | `script.js:3422` `learnHome` | Continue, guided build, registered activities (`LEARN_ACTIVITIES`), lessons with "n of 6 complete", 4 example shortcuts | Works |
| Design teaching | `design.js`, Design workspace | Checks over every state, chord deflection, sizing with "why these sections" explanations | Works as a tool; **no lesson teaches it** |

### 3.2 Connection to the engine

The connection is the strongest asset. `education.js` and `lessons.js` never call a second solver:

- The worked examples are functions `(model, result) → quantities`.
- The Explorer references `result.K`, `Kt`, `Kff`, `bf`, `u`, `ut` and `R`.
- The joint exercise solves 2 × 2 systems only to *show* the method, then checks the learner against `result.members[k].force`.

`fea-core.js` needed no instrumentation for milestones 7–11 [verified: last changed in Rev 1]. Any expansion must preserve this property.

### 3.3 Problems found (content and behaviour)

| # | Finding | Evidence | Impact |
|---|---|---|---|
| E1 | **Concepts used before they are taught.** No unit teaches force, vector components, trigonometry, moments, units (Pa, MPa, mm²), matrices or the safety factor. Lesson 1 (prerequisites: "None") uses bending moment, axial force and equilibrium equations; lesson 3 uses ΣM = 0; lesson 6 assumes matrix algebra; the Inspector shows SF everywhere, but no lesson defines it | `lessons.js:32-279` | A true beginner cannot start |
| E2 | **Lesson 3 contradicts itself on rollers.** The explanation says a roller "can only push across that surface", while its own misconception note says that in TrussLab a restraint works both ways. The solver's restraints are bilateral | `lessons.js:121` vs `:151`; `fea-core.js:440-441` | Teaches something the solver does not do |
| E3 | **The method-of-joints text is wrong for externally indeterminate trusses.** It says "the reactions follow from the equilibrium of the whole truss". For the settlement example (Maxwell degree 1, four restraints) they do not: the given reactions come from the stiffness solution. The exercise still "solves" all 33 members, implying hand statics suffices [verified by probe] | `script.js:3736`; probe: settlement example, 33/33 members solvable with solver-given reactions | Misleading on a core concept (statics vs indeterminacy) |
| E4 | **Completion is self-declared.** "Mark as complete" records the lesson whatever the quiz or challenge result | `script.js:4147-4155` | "Complete" means "clicked", against the user's mastery goal |
| E5 | **Quiz evidence is weak.** 2–3 items per lesson, 2–3 options each (33–50 % guess rate), unlimited immediate retries, a correct click recorded as an exercise even after wrong attempts; answers are kept only in memory (`state.learn.answers`) | `script.js:4109`, `:4131-4132` | Cannot distinguish guessing from understanding |
| E6 | **Zero-force explanations miss symmetry.** In the Warren example both zero-force members (M14, M15) are zero because of symmetric loading; no joint rule applies, so the learner gets only "δ ≈ 0, N ≈ 0" [verified by probe] | `education.js:221-245`, `:269` | A teachable insight is lost |
| E7 | **Lesson 4 quiz caveat.** "Doubling A leaves determinate forces unchanged" is true only without self-weight, which grows with A | `lessons.js`, lesson 4 check 1 | Minor; needs the qualifier |
| E8 | **No content for implemented features.** Nothing teaches load cases, self-weight, combinations (γ), λ, settlements, the factor of safety, utilisation, deflection criteria, catalogues or fully stressed sizing, or the method of sections | `lessons.js` | The Design workspace is untaught |
| E9 | **Terminology collision on λ.** The UI and README call λ the "load factor", the same name design codes use for γ-type factors. Nothing teaches the difference between λ, γ, code load factors and the target SF, and applying γ = 1.5 *and* requiring SF ≥ 1.5 double-counts safety without warning | README "Load factor λ", `design-conventions.md` §4 ("factors belong in the combinations") | Conceptual error risk in design |
| E10 | **Prerequisites are free text**, so nothing can recommend, remind or sequence | `lessons.js` `prerequisites: ['Lesson 1: …']` | Blocks a dependency-aware path |
| E11 | **No glossary or term links**, although the UI skill requires that "a term links to its definition" | No glossary code exists; `trusslab-ui-design` "Educational interface patterns" | Violates P3 |
| E12 | **Documentation drift.** The `lessons.js` header says challenges use "mass, deflection"; none does | `lessons.js:9` | Minor |

Two **constraints** also shape any restructuring:

- **The smoke-test contract** fixes lesson wording ("Lesson 4: Stress, strain and deformation", "0 of 6 complete", "Check Hooke", "Not quite", "✓ Right"). Renumbering or rewording lessons must update `test/browser-smoke.js` in the same change (`trusslab-ui-design`).
- **The progress format.** `loadProgress` treats any `version !== 1` as unreadable; `saveProgress` then backs it up once and overwrites it (`lessons.js:316-345`). A version 2 progress written under the same key would be destroyed by an older TrussLab copy. This motivates a new key (§11.5).

### 3.4 Retain / expand / reorganise / add / change

| Action | Items |
|---|---|
| **Retain unchanged** | `memberCalc`, `nodeCalc`, `jointForces`, `fbd`, `jointExercise`, `nextJoint`, `checkJointAnswers`, `checkPredictions`, `zeroForceRule`, `explorer`, `memberTransformation`, `assemblyContribution`, `entryContributions`; `resultsHidden()`; `evaluateChallenge` (objective criteria); the progress safety rules; the "every number is the solver's" rule; the misconception blocks; the challenge style |
| **Expand** | Predictions (more structures, "what if" predictions such as changing A or h, reaction directions); FBD (whole-truss and section FBDs); method of joints (learner computes the reactions for determinate trusses); zero-force explanations (symmetry, other load cases); the guided build (more guided builds: a cantilever, a Warren); the Explorer (progressive reveal tied to K-domain units, a "reproduce this entry by hand" task) |
| **Reorganise** | Keep the six lessons unchanged as legacy units L1–L6, and teach their concepts again in new curriculum units, which replace them one by one (mapping and retirement in §11.7); make prerequisites data; separate content from engine code (§11) |
| **Fix** | E2, E3, E6, E7, E12 (content); E4 and E5 (completion and evidence semantics) |
| **Add** | Domains F, M, S (physics, mechanics, structural concepts); method of sections; materials depth (yield, strength, section properties, buckling lab); the DSM taught from 1D springs; loads, safety and design; glossary; equation cards; mastery and review |
| **Architectural change (future)** | Curriculum and glossary registries, assessment logic, physics closed-form module, progress version 2 under a new key, possibly a Learn UI file (§11) |

---

## 4. Complete Curriculum

### 4.1 Structure and critique of the initial framework

The suggested six domains were evaluated against the dependency rule "nothing is used before it is taught". Four changes resulted:

1. **The DSM moved after materials.** The initial Domain 4 contained the Direct Stiffness Method, which needs axial stiffness k = EA/L, Hooke's law and deformation compatibility: all in the initial Domain 5. Domain 4 is therefore split. **Domain 4 (truss analysis by hand)** comes before materials; **Domain 6 (the stiffness method)** comes after.
2. **Load cases, combinations, self-weight and settlements moved to design.** In the initial framework they sat in statics. Their meaning (why separate actions, why factor them, why settlements matter) is a design idea. Settlements also need the stiffness method to be understood. Whether a settlement causes member forces is a question of compatibility, not of equilibrium (§4.12):

   - a determinate truss takes no member force from a settlement;
   - nor does a stable truss with r = 3, even if it is internally indeterminate;
   - a truss whose supports are externally redundant does take force, unless the settlement pattern is one that the truss can follow without stretching any member.

   [verified: `fea-core.test.js` "Determinate settlement"; the settlement example; probes in Appendix A.3.]

   *(Wording corrected twice. In Phase 0, after the engineering review: the first text said "an indeterminate one does". In revision 3: the Phase 0 text equated redundant supports with r > 3, and that holds only when the unsupported truss is internally rigid.)*
3. **Domain 1 was trimmed and Domain 2 sharpened.** Power, momentum and impulse are not needed for statics; they become a single enrichment note on dynamic loads. Moments, couples and rigid bodies live entirely in Domain 2, which teaches the mathematical tools in context.
4. **An orientation domain (O) was added.** Learners need to know how TrussLab teaches (predict, observe, explain), and can take a short placement check to skip what they know.

Beams, frames, arches and cables stay in Domain 3 as **conceptual contrasts** that explain why trusses look the way they do. TrussLab cannot and must not analyse their bending (`CLAUDE.md`: no beam or frame elements). §14 records this as a scope decision.

| Domain | Name | Units | Purpose |
|---|---|---|---|
| O | Orientation | 2 | How to learn here; optional placement check |
| F | Physical foundations: quantities, forces and Newton's laws | 9 | What a force is, and why a structure at rest is in equilibrium |
| M | Mechanics and mathematical tools | 11 | Vectors, trigonometry, moments, free-body diagrams, equilibrium of particles and rigid bodies |
| S | Structural systems and forms | 9 | What structures do, loads, supports, axial forces, triangulation, truss types (conceptual) |
| A | Truss analysis by hand | 7 | Reactions, determinacy, method of joints, zero-force members, method of sections |
| B | Materials and member behaviour | 12 | Stress, strain, Hooke's law, stiffness, deflection, strength, section properties, buckling, member checks |
| K | Computational analysis: the Direct Stiffness Method | 12 | From springs to the solver: matrices, assembly, boundary conditions, mechanisms, settlements, model limits |
| D | Loads, safety and design | 14 | Load cases, self-weight, λ, γ, factors of safety, combinations, serviceability, sizing, trade-offs, capstone |
| **Total** | | **76** | |

### 4.2 Unit notation

Each unit below gives:

- **ID and title**;
- **Tier**: `MVP` = minimum viable beginner path, `Core`, `Adv` (advanced) or `Enr` (optional enrichment). A split tier such as "MVP (count), Core (nuance)" means that the unit first appears at the earlier tier, and its later material is scheduled separately (§4.10b; roadmap §11.4);
- **Archetype** (§6.3): T1 phenomenon/conceptual, T2 quantity-building, T3 mathematical tool, T4 procedural method, T5 predict–observe–explain, T6 computational glass-box, T7 design studio, T8 synthesis/review;
- **Requires**: hard prerequisite units, then **Recommended**: soft prerequisites. The table in §5.3 is authoritative; the inline lines were aligned with it in Phase 0;
- **Objectives**: what the learner can do afterwards (observable verbs);
- **Content and mathematics**: the scope;
- **TrussLab**: existing (E) or new (N) support, with experiment IDs from §7;
- **Misconceptions** targeted;
- **Revisited in**: later units that deepen it.

### 4.3 Domain O — Orientation

**O1 How to learn with TrussLab** · MVP · T8 · Requires: —
- Objectives: describe the predict → observe → explain cycle; navigate Learn/Analyze/Design; find a definition from a linked term; understand that results may be hidden until a prediction is made.
- Content: what physics and engineering are, in two paragraphs; what this course leads to; how numbers are shown (units, significant figures, the minus sign); that the app is an educational tool, not certified design software.
- TrussLab: E Learn home, Guided/Technical; N course map view.
- Revisited in: every unit (the routine).

**O2 Number sense for engineering (placement check)** · MVP (test-out allowed) · T3 · Requires: —
- Objectives: work with decimals, fractions, percentages, ratios and powers of ten; write numbers in scientific notation; round to significant figures; estimate orders of magnitude.
- Content: the arithmetic every later unit uses. A short diagnostic lets a confident learner skip it (§10.5).
- TrussLab: N item bank with parametrised numeric items.
- Misconceptions: "more digits = more accurate"; 10⁻³ vs 10³ confusion.

### 4.4 Domain F — Physical foundations

**F1 Physical quantities, SI units and prefixes** · MVP · T2 · Requires: O2
- Objectives: state that a quantity is a number times a unit; name the SI base units used here (m, kg, s) and derived units (N, Pa, J); convert with prefixes (k, M, G, m, µ), **including squared and fourth-power units** (1 mm² = 10⁻⁶ m², 1 mm⁴ = 10⁻¹² m⁴).
- Content: measurement and uncertainty (qualitative); why engineers use SI; TrussLab's internal SI units versus display units (GPa, MPa, mm², mm⁴, kN, mm).
- Mathematics: powers of ten; unit conversion chains.
- TrussLab: E the units selector; N F-X8 Units lab.
- Misconceptions: "1 mm² = 0.001 m²"; "a unit is decoration".
- Revisited in: B2 (MPa = N/mm²), B8 (mm⁴), D4 (kg/m³).

**F2 Dimensions and checking equations** · Core · T3 · Requires: F1
- Objectives: check that an equation is dimensionally consistent; use units to detect an error; derive the unit of a result (σ = N/A → N/m² = Pa).
- Content: dimensions [M], [L], [T]; derived units; dimensionless quantities (strain, SF, ratios).
- Misconceptions: "dimensionless means meaningless".
- Revisited in: every equation card (§8.3).

**F3 Scalars, vectors, distance and displacement** · MVP · T2 · Requires: F1
- Objectives: tell a scalar from a vector; represent a vector as an arrow with magnitude and direction; distinguish distance from displacement.
- Content: vectors as "how much and which way"; equality of vectors; multiplying a vector by a number; position and displacement as the first vectors (they reappear as nodal displacements u).
- TrussLab: N F-X1 Vector arrows.
- Misconceptions: "a negative vector component means a smaller quantity".
- Revisited in: M4 (components), B6 (nodal displacement vectors).

**F4 Describing motion: velocity and acceleration** · Core (short) · T2 · Requires: F3
- Objectives: define velocity as rate of change of position and acceleration as rate of change of velocity; state that "at rest" means zero velocity, and "equilibrium" means zero acceleration.
- Content: only what Newton's second law needs. One-dimensional, constant-acceleration examples; no projectile catalogue. Calculus notation optional (Enr).
- TrussLab: N F-X3 (DEC-01 adopted: net force, acceleration, F = m·a and constant-acceleration motion only, to explain statics and equilibrium; no structural dynamics, vibration or impact).
- Misconceptions: "no force means no motion"; "zero velocity means zero acceleration".
- Revisited in: F7.

**F5 Force: an interaction** · MVP · T1 · Requires: F3
- Objectives: define a force as an interaction between two bodies that can change a body's motion or deform it; give its SI unit, the newton (1 N = 1 kg·m/s²); describe point of application and line of action; distinguish contact from non-contact forces.
- Content: pushes and pulls; measuring force with a spring scale; force as a vector.
- TrussLab: N F-X1, F-X6 (spring scale).
- Misconceptions: "force is a property of an object" (impetus); "a moving object carries a force".
- Revisited in: F7, M4, S4.

**F6 Mass, weight, gravity and density** · MVP · T5 · Requires: F5 · Recommended: F1
- Objectives: distinguish mass (kg, amount of matter and resistance to acceleration) from weight (N, the gravitational force F_g = m·g); use g ≈ 9.81 m/s² near Earth's surface (TrussLab uses the standard value 9.80665 m/s²); compute density ρ = m/V and the weight of a bar F_g = ρ·A·L·g. (W is reserved for work, §8.5.)
- Content: why scales "in kg" really measure force; weight varies with location, mass does not.
- TrussLab: N F-X2; E self-weight formula (`model.js` `memberSelfWeight`).
- Misconceptions: "kg is a unit of weight"; "heavier objects fall faster".
- Revisited in: M10, D4.

**F7 Newton's laws and the meaning of equilibrium** · MVP · T5 · Requires: F5, F6 · Recommended: F4 (this unit carries a short summary of it)
- Objectives:
  - state the three laws;
  - explain that ΣF = 0 implies zero acceleration (first and second laws);
  - identify third-law pairs as acting on *different* bodies;
  - define static equilibrium (at rest, ΣF = 0, and later ΣM = 0);
  - explain TrussLab's quasi-static idealisation: when loads change slowly enough that inertial effects (m·a) are negligible, the structure can be treated as passing through a sequence of equilibrium states, each analysed by statics. This is an approximation that is good when the loading is slow, not a claim that an arbitrary changing load produces exact static equilibrium at every instant. Sudden loads, impact and vibration are outside it.
- Content: inertia; ΣF = m·a; action and reaction. **Static versus dynamic.** Statics is the special case a = 0 for a body at rest. Impact, vibration and resonance are dynamic effects that TrussLab does not model.
- TrussLab: N F-X3, F-X4, F-X5.
- Misconceptions:
  - "weight and the normal force are a third-law pair" (they act on the same body; the pairs are Earth–book gravity and book–table contact);
  - "a structure at rest has no forces in it";
  - "equilibrium requires zero velocity" (it requires zero acceleration; statics additionally assumes rest).
- Revisited in: M5, M9, A1 (joint equilibrium), K6.

**F8 Forces in structures: normal force, tension, compression, springs and friction** · MVP (friction: Core) · T1 · Requires: F7
- Objectives:
  - describe the normal (contact) force;
  - describe tension in a rope or cable, which can only pull, and compression in a strut;
  - state Hooke's law for a spring, F = k·x, and the meaning of stiffness k (N/m);
  - state the friction model. Static friction is |F_s| ≤ μ_s·F_N: it takes whatever value equilibrium needs, up to its limiting value μ_s·F_N, and acts opposite to the direction in which the surfaces would tend to slide. Once sliding, kinetic friction is F_k = μ_k·F_N, opposite to the relative motion. Static friction is not always equal to μ_s·F_N; it reaches that value only at the point of slipping.
- Content: real supports have friction; TrussLab's rollers are frictionless idealisations. A spring is the seed of the axial-member model (k = EA/L in B5).
- TrussLab: N F-X6 (spring), F-X7 (friction ramp).
- Misconceptions: "friction always equals μN"; "a rope can push"; "stiff means strong".
- Revisited in: S3 (supports), S4 (axial forces), B5 (members as springs), K2 (spring matrices).

**F9 Work and energy in springs** · Enr · T3 · Requires: F8, M4
- Objectives: define work as force times displacement along its direction (W = F·d·cos θ); compute the energy stored in a linear spring, U = ½·k·x²; preview strain energy U = N²L/(2EA).
- Content: the energy view is the root of the unit-load (virtual work) method that `design.js` uses to pick which group to stiffen (`stiffenChoice`). Power, momentum and impulse are excluded, apart from one note: dynamic loads (impact) can produce forces larger than static ones, and TrussLab does not compute them.
- Revisited in: K12, D11.

### 4.5 Domain M — Mechanics and mathematical tools

**M1 Coordinate systems and sign conventions** · MVP · T3 · Requires: F3
- Objectives: place points in a Cartesian (x, y) system; use TrussLab's conventions (x right, y up, angles anticlockwise from +x in degrees); read signed components; preview rotated axes x′, y′.
- TrussLab: E canvas coordinates, Inspector fields; N M-X1.
- Misconceptions: "down is always negative" (only in a chosen convention).
- Revisited in: K9 (rotated support frames).

**M2 Right triangles, Pythagoras and similar triangles** · MVP · T3 · Requires: M1
- Objectives: compute lengths with Pythagoras (L = √(Δx² + Δy²)); use similar triangles and slopes; recognise the 3-4-5 triangle.
- Content: member length and direction from node coordinates (the solver's L = hypot(Δx, Δy)).
- TrussLab: E A-frame example (3-4-5), worked calculation "Length and direction".
- Revisited in: M3, A4.

**M3 Trigonometry for physical problems** · MVP · T3 · Requires: M2
- Objectives: define sin, cos and tan as ratios in a right triangle; use special angles (30°, 45°, 60°); use inverse functions; connect c = Δx/L and s = Δy/L to cos θ and sin θ.
- Content: degrees (TrussLab works in degrees); calculator and expression input (`10*cos(30)` is accepted in TrussLab fields).
- TrussLab: E expression parser (`model.js` `parseExpr`, trigonometric functions in degrees); N M-X2.
- Misconceptions: "sin and cos are interchangeable"; radians versus degrees mix-ups.
- Revisited in: M4, K4.

**M4 Force components, vector addition and resultants** · MVP · T3 · Requires: F5, M3
- Objectives: resolve a force into components F_x = F·cos θ, F_y = F·sin θ; add forces by components (and graphically, tip to tail); compute the magnitude and direction of a resultant; subtract vectors.
- TrussLab: N M-X3 (vector addition lab), M-X2 (component resolver).
- Misconceptions: "magnitudes add" (they add only for parallel forces); "a component is a separate, extra force".
- Revisited in: M5, A4, B6.

**M5 Equilibrium of a particle** · MVP · T4 · Requires: F7, M4
- Objectives: write ΣF_x = 0 and ΣF_y = 0 for concurrent forces; solve two linear equations in two unknowns; explain why shallow cables carry large tensions.
- Content: the hanging sign or lamp; summation notation Σ. Mathematics: substitution and elimination for 2 × 2 systems (Cramer's rule optional, as used by `jointExercise`).
- TrussLab: N M-X5 (hanging load on two bars, solved by the solver; caveat: truss bars can push, cables cannot).
- Misconceptions: "each cable carries half the load"; "a steeper cable carries more".
- Revisited in: A1, A4.

**M6 Free-body diagrams** · MVP · T4 · Requires: M5 · Recommended: F7
- Objectives: isolate a body; draw every external force, and only external forces; show forces exerted *on* the body; choose axes; use the third law at cuts.
- TrussLab: E joint FBD (`fbd`); N M-X6 (FBD builder with objective checking).
- Misconceptions: "include forces the body exerts on others"; "internal forces appear on an FBD of the whole"; "forgetting support reactions".
- Revisited in: A2 (whole-truss FBD), A4 (joints), A6 (sections).

**M7 Moment of a force** · MVP · T5 · Requires: M4
- Objectives: define the moment about a point as force times perpendicular distance, M = F·d⊥ (N·m), with anticlockwise positive; compute it from components, M = x·F_y − y·F_x; apply Varignon's theorem.
- Content: levers, wrenches, doors; why the line of action matters, not the point along it.
- TrussLab: N M-X4 (lever lab), M-X7 (wrench angle).
- Misconceptions: "moment = force × distance to the point of application" (it is the perpendicular distance to the line of action); "moments and forces add together".
- Revisited in: M9, A2, A6.

**M8 Couples and equivalent force systems** · Core · T3 · Requires: M7
- Objectives: define a couple and show its moment is the same about every point; replace a force by a force plus a couple at another point; find the resultant of several parallel forces.
- Revisited in: M10, M11.

**M9 Equilibrium of a rigid body in 2D** · MVP · T4 · Requires: M6, M7 · Recommended: M8
- Objectives: write ΣF_x = 0, ΣF_y = 0 and ΣM = 0; choose a moment point that eliminates unknowns; recognise that a 2D rigid body has three independent equilibrium equations; idealise supports (roller: 1 reaction; pin: 2; fixed: 2 + a moment, the last named for completeness only, because TrussLab's truss supports are pins and rollers).
- TrussLab: N M-X8 (reaction lab on a truss acting as a rigid body).
- Misconceptions: "more equations can be had by taking moments about more points" (only three are independent).
- Revisited in: A2, A3, A6.

**M10 Centre of gravity and centroid** · Core · T3 · Requires: M8, F6
- Objectives: locate the centre of gravity of simple and composite bodies; state that a uniform bar's weight acts at its midpoint; show that, for a pin-ended member, placing F_g/2 at each end is statically equivalent.
- Content: the justification of TrussLab's self-weight lumping (`model.js` `selfWeightLoads`), and its limit: the member's own bending under its weight is not modelled.
- TrussLab: N M-X9.
- Revisited in: D4.

**M11 Distributed loads and equivalent nodal loads** · Core · T3 · Requires: M8, M10
- Objectives: describe a uniformly distributed load (N/m); replace it by its resultant; explain why TrussLab accepts loads at nodes only, and how distributed loads on a real roof reach truss nodes through purlins.
- Content: tributary areas (qualitative).
- Misconceptions: "a distributed load can be replaced by its resultant for every purpose" (only for the equilibrium of the whole body, not for internal effects).
- Revisited in: S2, D3.

### 4.6 Domain S — Structural systems and forms

**S1 What structures do** · MVP · T1 · Requires: F7
- Objectives: state the purpose of a structure (to carry loads safely to the ground); name the four requirements: equilibrium, strength, stiffness and stability.
- Content: everyday structures (shelves, bridges, roofs, cranes, towers).
- TrussLab: E examples gallery.
- Revisited in: D1.

**S2 Loads and load paths** · MVP · T1 · Requires: S1, F6
- Objectives: classify loads (permanent or dead, imposed or live, wind, snow, settlement, temperature); explain a load path as the set of members and supports that together balance a load; state which load types TrussLab models (nodal forces, self-weight, prescribed settlements) and which it does not (temperature, dynamic loads, distributed member loads).
- Content: equilibrium is simultaneous. The load path is not a sequence in time, and in an indeterminate structure there is no unique path (`design-conventions.md` §6).
- Misconceptions: "loads flow member to member, one after another" (already in lesson 2).
- Revisited in: D3.

**S3 Supports and connections: reality and idealisation** · MVP · T1 · Requires: S2, F8, M1 · Recommended: M9
- Objectives: describe bearings, pins, rollers, bolted and welded gusset connections; describe their idealisations (pin: two restraints; roller: one, perpendicular to its surface; inclined roller; TrussLab's custom support fixing x′ and/or y′); explain that TrussLab's restraints are two-way (they can pull as well as push), and that a real roller may lift off, so the sign of the reaction must be checked.
- TrussLab: E support tool, inclined-roller example; N S-X10.
- Misconceptions: "a roller only pushes, so the model cannot give a pulling reaction" (fixes E2).
- Revisited in: A2, K6, K9.

**S4 Axial force: tension and compression** · MVP · T5 · Requires: F8, M6
- Objectives: describe tension (stretched, pulls on its end joints) and compression (squeezed, pushes); explain why a straight pin-ended member loaded only at its ends carries only axial force (a two-force member); use TrussLab's sign convention (N > 0 tension) and colours.
- TrussLab: E prediction activity (A-frame warm-up), canvas colours.
- Misconceptions: "compression members are always the vertical ones".
- Revisited in: A1, B2.

**S5 Structural forms: cable, arch, beam, column, frame, truss** · Core · T1 · Requires: S4, M9
- Objectives: explain qualitatively how each form carries load: cable (tension only, shape follows load), arch (compression), beam (bending, a qualitative description only), column (compression, buckling preview), frame (rigid joints transmit moments), truss (axial forces only, by triangulation).
- Content: "form follows force"; why a truss is an efficient replacement for a deep beam. TrussLab analyses only trusses: this unit uses pictures and closed-form sketches, not the solver, for the other forms.
- TrussLab: N S-X9 (hanging chain, enrichment).
- Misconceptions: "trusses bend like beams" (lesson 1 misconception, kept).
- Revisited in: S8, D12.

**S6 Triangulation and geometric stability** · MVP · T5 · Requires: S4
- Objectives: show that a pin-jointed triangle is rigid and a quadrilateral is a mechanism; brace a panel; build a simple truss by adding two members and one joint at a time.
- TrussLab: E mechanism example and animated mode shape; lesson 5 challenge; N S-X1, S-X2.
- Misconceptions: "more members always means stronger"; "a square frame with strong joints is the same as a braced one" (only with rigid joints, which a truss does not have).
- Revisited in: A3, K8.

**S7 The ideal truss model and its assumptions** · MVP · T1 · Requires: S3, S4, S6
- Objectives: list the assumptions:
  - pin joints;
  - loads at the joints;
  - straight, prismatic members;
  - linear elastic material;
  - small displacements, with equilibrium written in the undeformed geometry;
  - 2D.

  Explain the consequence of each, and name real deviations: gusset plates cause secondary moments; member self-weight bends members; large deflections change geometry.
- TrussLab: E the README assumptions; the Inspector's assumption notes.
- Revisited in: K11, D1.

**S8 Truss types and why they are shaped as they are** · Core · T5 · Requires: S7, A4 (for the quantitative part) · Recommended: B9
- Objectives:
  - compare Pratt, Howe, Warren, K, Fink and cantilever trusses;
  - explain, using the solver, that under gravity loads on a simply supported span the Pratt's diagonals are in tension and its verticals in compression, while the Howe is the reverse;
  - explain the consequence for buckling (long members in tension are efficient);
  - relate depth to chord force (chord force ≈ bending moment / depth).
- TrussLab: E Pratt, Howe, Warren and Fink examples; N S-X3 (side-by-side comparison), S-X4 (depth study).
- Misconceptions: "one type is best for everything".
- Revisited in: D12.

**S9 Structures in practice: case studies** · Enr · T1 · Requires: S8
- Objectives: read a real truss bridge, roof or tower as an idealised model, and name what the model leaves out.
- Content policy: every historical or factual claim cites a source in the content file. Case studies are chosen when written (§14 DEC-12).

### 4.7 Domain A — Truss analysis by hand

**A1 Two-force members and joints as particles** · MVP · T3 · Requires: S4, S7, M5
- Objectives: explain why each member force acts along the member; treat each joint as a particle (concurrent forces), giving two equations per joint; write a member's force on a joint as N·(e_x, e_y), with e pointing from the joint to the member's far end, tension pulling the joint toward the member.
- TrussLab: E `jointForces`, FBD activity.
- Revisited in: A4, K6 (nodal equilibrium = Kᵤ rows).

**A2 Support reactions of a determinate truss** · MVP · T4 · Requires: M9, S3, A1
- Objectives: draw the whole-truss FBD; compute reactions with ΣM about a support, then ΣF_y and ΣF_x; check with the solver.
- Scope: trusses with three independent restraints (r = 3, `reactionsFrom: 'whole-truss'`). "Determinate" in the title means determinate reactions: a truss with degree 0 but r = 4 (A-frame, cantilever) needs joint equations as well, and a truss with r = 3 and degree > 0 still has whole-truss reactions (§4.12).
- TrussLab: E solver reactions; N A-X3 (learner computes the reactions before the method of joints; currently they are given).
- Misconceptions: "reactions always share the load equally"; "the roller takes no horizontal load, so the pin takes none either".
- Revisited in: A6, K6.

**A3 Stability and determinacy** · MVP (count), Core (nuance) · T5 · Requires: S6, A2
- Objectives:
  - compute m + r − 2j and interpret it (negative: mechanism; zero: just enough if well arranged; positive: indeterminate if stable);
  - explain that the count is necessary, not sufficient;
  - recognise improper supports (all reactions concurrent or parallel);
  - distinguish external from internal indeterminacy, knowing that r − 3 counts external redundancy only when the unsupported truss keeps its shape on its own (§4.12, item 6);
  - state that TrussLab decides stability from the rank of the stiffness matrix, not from the count.
- TrussLab: E determinacy in the result and the solver log, mechanism detection; N A-X5.
- Misconceptions: "count = 0 guarantees stability" (lesson 1, kept); "an indeterminate truss is unstable".
- Revisited in: K1, K8.

**A4 The method of joints** · MVP · T4 · Requires: A1, A2 · Recommended: A3 (soft, revision 4: the learner should meet stability and determinacy before the deeper treatment of the method, but the basic method of joints is not locked behind A3)
- Objectives: choose a joint with at most two unknowns; assume tension; solve; interpret a negative answer as compression; proceed through the truss; check the last joints as verification.
- TrussLab: E the method-of-joints activity with solver checking. Fix E3 by saying how the given reactions could be found by hand (§4.12; architecture §2.6). The reactions shown are always the solver's, R = K·u − F:
  - r = 3: whole-truss equilibrium gives them;
  - degree 0 with r > 3: statics gives them, with joint equations as well;
  - degree > 0 with r > 3: only the stiffness solution is guaranteed to give them. Statics alone finds them only if parts of the truss can move relative to each other once the supports are removed (internal hinges, for example a crown hinge), so that free-body diagrams of those parts supply the extra equations. TrussLab does not check that, so it uses the solver's reactions without claiming that a hand solution is impossible.
  - *MVP scope (revision 4):* A4 states only what `staticDeterminacy` reports for the three cases above (whole-truss equilibrium, statics with joint equations, or the stiffness solution). The explanation of when statics can still find the reactions (internal hinges) belongs to A3's Core extension (roadmap 4.3, §11.4).
  - Member forces are a separate question from reactions: the method of joints finds every member force only when the degree is 0. With degree > 0 at least one member force depends on compatibility, even when the reactions are known (a square with both diagonals on a pin and a roller: r = 3, degree 1).
- Misconceptions: "assuming compression for 'obvious' members avoids sign errors" (consistent assumptions avoid them); "the order of joints changes the answer".
- Revisited in: A6, K6.

**A5 Zero-force members** · MVP · T5 · Requires: A4
- Objectives:
  - apply the two joint rules;
  - recognise members that are zero only for a particular loading, for example by symmetry (fix E6);
  - explain why zero-force members are still needed: bracing, stability, other load cases.
- TrussLab: E prediction activity and `zeroForceRule`; N richer explanation types (§11.4).
- Misconceptions: "zero-force members can be removed" (lesson 2, kept).
- Revisited in: D3 (a zero member in one case is loaded in another).

**A6 The method of sections** · Core · T4 · Requires: A2, M9 · Recommended: A4
- Objectives: cut through at most three members whose lines are neither all concurrent nor all parallel; take moments about the intersection of two of them; compute one member force directly; choose between joints and sections.
- TrussLab: N A-X2 (section cut tool with solver checking).
- Misconceptions: "a section may cut any number of members".
- Revisited in: S8 (chord force ≈ M/h), D12.

**A7 Checking and estimating** · Core · T8 · Requires: A4, A6
- Objectives:
  - verify a solution by global and nodal equilibrium;
  - estimate chord forces from the beam analogy (M/h) and reactions by symmetry;
  - judge orders of magnitude;
  - read TrussLab's own verification: equilibrium residuals and the nodal residual (`diagnostics.equilibrium`, `nodalResidual`).
- TrussLab: E Results "numerical verification", solver log.
- Revisited in: K7, K11.

### 4.8 Domain B — Materials and member behaviour

**B1 Deformation and elasticity** · MVP · T5 · Requires: F8, S4
- Objectives: state that every material deforms under load; distinguish elastic (recoverable) from plastic (permanent) deformation; use the spring analogy for a bar.
- TrussLab: N B-X1 (virtual tensile test, illustrative curve, labelled as idealised).
- Misconceptions: "solid objects do not deform until they break".

**B2 Stress** · MVP · T2 · Requires: B1, F1 · Recommended: S4
- Objectives: define normal stress σ = N/A (Pa; MPa = N/mm²); explain why stress, not force, governs the material; carry the sign convention (tension positive).
- Content: a uniform stress over the section away from the ends (Saint-Venant's principle, stated as a precise caveat).
- TrussLab: E worked calculation "Axial stress σ".
- Misconceptions: "stress = force" (lesson 4, kept); "a bigger member always has lower force" (lesson 4, kept, with the self-weight caveat E7).
- Revisited in: B7, B10.

**B3 Strain** · MVP · T2 · Requires: B1
- Objectives: define strain ε = δ/L (dimensionless; microstrain); compute it; recognise that structural strains are small (about 10⁻³).
- TrussLab: E worked calculation "Axial strain ε".

**B4 Hooke's law and Young's modulus** · MVP · T5 · Requires: B2, B3
- Objectives: state σ = E·ε within the linear elastic range; explain E as a material property; quote typical values (steel 200 GPa, aluminium about 69 GPa, timber along the grain about 11 GPa, as in TrussLab's presets); explain how E is measured.
- TrussLab: E material presets; N B-X2.
- Misconceptions: "a high E means high strength" (stiffness and strength are different properties).
- Revisited in: B5, K2.

**B5 Axial stiffness and member deformation** · MVP · T5 · Requires: B4 · Recommended: F8
- Objectives: derive δ = N·L/(E·A) and k = E·A/L; predict the effect of doubling A, L or E; distinguish material stiffness (E), member stiffness (EA/L) and structural stiffness.
- TrussLab: E worked calculation "N = (E·A/L)·δ"; N B-X3.
- Misconceptions: "longer members are stiffer".
- Revisited in: K2, K4.

**B6 Joint displacements and truss deflection** · Core · T5 · Requires: B5, M4, A4
- Objectives:
  - explain that the members' changes of length determine the joint displacements (compatibility);
  - compute δ = c·(u_xj − u_xi) + s·(u_yj − u_yi);
  - read the exaggerated deformed shape and its scale factor;
  - state the small-displacement assumption.
- TrussLab: E worked calculation "Axial deformation δ", deformed shape with a labelled scale.
- Misconceptions: "the drawn deflection is the real size".
- Revisited in: K7, D9.

**B7 Strength and yielding** · MVP (yield), Core (rest) · T1 · Requires: B4
- Objectives:
  - read a stress–strain curve (proportional limit, yield strength, ultimate strength, ductile versus brittle);
  - state that TrussLab's σ_y is a yield or limit stress;
  - explain why timber has no yield point (the Douglas fir preset uses the clear-wood compressive strength, and graded design values are much lower).
- TrussLab: E material presets and their notes; N B-X1.
- Misconceptions: "yield means fracture".

**B8 Second moment of area and section shape** · Core · T3 · Requires: B2, M10
- Objectives:
  - explain I as a measure of how far material sits from the axis;
  - use I = bh³/12 for a rectangle and I = πd⁴/64 for a solid circle;
  - explain why a tube has a larger I than a rod of equal area;
  - identify the weak axis (TrussLab uses the minimum I);
  - define the radius of gyration r = √(I/A).
- Mathematics: optional integral definition I = ∫y² dA (Enr).
- TrussLab: E section calculator (`model.js` `sectionProps`); N B-X5.
- Misconceptions: "I and A measure the same thing".

**B9 Buckling** · MVP (intuition and formula), Core (slenderness, validity) · T5 · Requires: B5 · Recommended: B8 (this unit carries a short MVP summary of I)
- Objectives:
  - describe buckling as a loss of stability of a compression member, not a material failure;
  - use P_cr = π²·E·I/(K·L)² with K = 1 (pin-ended);
  - predict the effect of doubling L (P_cr falls to a quarter);
  - use slenderness L/r and σ_cr = π²E/(L/r)²;
  - explain Euler validity (σ_cr ≤ σ_y, TrussLab's `eulerValid`);
  - explain why real capacity is lower (imperfections, inelastic behaviour, code reductions).
- TrussLab: E Howe example, worked calculation "Euler buckling load", `bucklingRisk`; N B-X4.
- Misconceptions: "if the material is strong enough the member is safe" (lesson 5, kept); "Euler's load is the design capacity" (lesson 5, kept).
- Revisited in: D10.

**B10 Member checks in TrussLab** · MVP · T4 · Requires: B7, B9
- Objectives:
  - compute SF_yield = σ_y/|σ|, SF_buckling = P_cr/|N|, SF = min, and utilisation = 1/SF;
  - read the status (safe, yielded, buckled; amber "safe, below target");
  - explain why a zero-force member has SF = ∞.
- TrussLab: E worked calculation checks and status colours.
- Misconceptions: "SF = 2 means the structure can carry twice the load in every respect" (it applies to that member, that check and that model, and to linear behaviour; see D5).
- Revisited in: D2, D7.

**B11 Material selection and efficiency** · Core · T7 · Requires: B10, F6
- Objectives: compare materials by specific stiffness (E/ρ) and specific strength (σ_y/ρ); explain qualitatively why steel, aluminium and timber suit different uses; name non-structural criteria (cost, durability, sustainability) without quantifying them.
- TrussLab: E material presets and Design mass; N B-X6.

**B12 Thermal strain (concept only)** · Enr · T1 · Requires: B5, A3
- Objectives: explain thermal expansion (ε = α·ΔT); explain why it can load statically indeterminate structures (when the thermal strains are not compatible with the redundant members and supports) but never determinate ones; state that TrussLab does not model temperature.
- Revisited in: K10 (the same logic as settlement).

### 4.9 Domain K — Computational analysis: the Direct Stiffness Method

**K1 When statics is not enough** · Core · T5 · Requires: A3, B5
- Objectives:
  - show that a statically indeterminate truss has more unknowns than equilibrium equations;
  - combine equilibrium, compatibility and the force–deformation law to solve the symmetric three-bar truss;
  - explain why stiffer members attract more force.
- TrussLab: E three-bar case (as in `fea-core.test.js`); N K-X1 (change one member's A and watch the redistribution).
- Misconceptions: "indeterminate means it cannot be solved".
- Revisited in: K10, D11.

**K2 Springs and stiffness matrices** · Core · T6 · Requires: B5, F8
- Objectives: write the 2 × 2 stiffness matrix of a spring; assemble two springs in series into a 3 × 3 matrix; explain each entry as "force at i due to unit displacement at j".
- Mathematics: matrix and vector notation; matrix–vector product.
- TrussLab: N K-X2 (a 1D spring chain built from collinear bars with transverse restraints, solved by the real solver).

**K3 Linear systems and singular matrices** · Core · T3 · Requires: K2, M5
- Objectives:
  - write a system as K·u = F;
  - solve small systems by elimination;
  - explain that a singular matrix (zero determinant) has no unique solution;
  - explain why an unsupported structure's K is singular (rigid-body motion: three modes in 2D);
  - recognise symmetry.
- TrussLab: E Explorer stage "The reduced stiffness matrix K_ff".

**K4 The truss element in global coordinates** · Core · T6 · Requires: K2, M3
- Objectives: derive kᵉ = Tᵀ·k·T with T = [[c s 0 0], [0 0 c s]]; read kᵉ = (EA/L)·[c² cs −c² −cs; …]; explain why TrussLab builds kᵉ from c = Δx/L rather than cos(atan2(…)).
- TrussLab: E Explorer stages "Member stiffness" and "Coordinate transformation" (`memberTransformation`, solver kᵉ shown beside the computed one).

**K5 Degrees of freedom and assembly** · Core · T6 · Requires: K4
- Objectives: number DOFs (2 per node); place each kᵉ into K; explain an entry of K as a sum of member contributions.
- TrussLab: E Explorer stages "Node and member numbering", "Degrees of freedom", "Global stiffness assembly" (`entryContributions`); N K-X3 ("reproduce this entry").

**K6 Boundary conditions, partitioning and reactions** · Core · T6 · Requires: K5, A2
- Objectives: split DOFs into free and restrained; form K_ff·u_f = F_f − K_fs·u_s; compute reactions R = K·u − F; connect reactions back to A2 and the method of joints.
- TrussLab: E Explorer stages "Boundary conditions" to "Support reactions".

**K7 Solving and checking a computer result** · Core · T6 · Requires: K6, A7
- Objectives: follow u → δ → N → σ; verify equilibrium; explain round-off and why TrussLab reports residuals and a condition number (qualitatively: "how many digits can be trusted").
- TrussLab: E Explorer "Displacements", "Member forces", "Equilibrium check"; Results numerical verification; solver log.

**K8 Mechanisms, singularity and ill-conditioning** · Adv · T6 · Requires: K3, S6, A3
- Objectives:
  - relate a mechanism to rank deficiency of K_ff and to its mode shape;
  - classify rigid-body, zero-stiffness and internal mechanisms;
  - explain "close to a mechanism" (ill-conditioning) and why a tolerance is needed (a stiffness contrast of about 10¹⁰ triggers TrussLab's warning; about 10¹² is classified as a mechanism [verified by probe]).
- TrussLab: E mechanism example, mode animation, Explorer for unstable models.

**K9 Inclined supports and rotated frames** · Adv · T6 · Requires: K6, M1, M3
- Objectives: express a restraint along a rotated axis x′; explain K′ = Λ·K·Λᵀ and F′ = Λ·F; interpret an inclined roller's reaction normal to its surface.
- TrussLab: E inclined-roller example; Explorer labels with primes (′).

**K10 Prescribed displacements: support settlement** · Adv · T5 · Requires: K6, K1
- Objectives:
  - include a settlement as u_s in b_f = F_f − K_fs·u_s;
  - predict and verify, with the reasons in §4.12, that a settlement causes no member forces:
    - in a determinate truss, which moves as a rigid body (pin and roller) or changes shape without straining a member (the A-frame spreading);
    - in a stable truss with r = 3, even if it is internally indeterminate.
  - predict and verify that a settlement causes forces when the supports are externally redundant and the truss cannot follow the settlement without stretching a member. For an internally rigid truss, that means r > 3 and a pattern that is not a rigid-body movement of the whole truss. Equal settlement of all supports, or a small tilt, causes none;
  - measure the settlement along the support's own axes x′, y′.
- TrussLab: E settlement example, load-case settlements, the "Determinate settlement" engine test; N K-X4.
- Misconceptions: "a settlement always stresses a structure".
- Revisited in: D8.

**K11 Models, assumptions and verification** · Core · T8 · Requires: K7, S7
- Objectives:
  - distinguish verification (the equations are solved correctly) from validation (the model represents reality);
  - list how a correct computation can still mislead: wrong units (mm² entered as m²), idealised joints, missing load cases, buckling not represented beyond Euler;
  - explain why TrussLab refuses to show numbers for a mechanism.
- Revisited in: D1, D14.

**K12 Energy methods and the unit-load method** · Enr · T3 · Requires: F9, K7
- Objectives: compute a joint deflection by virtual work, δ = Σ N·n·L/(E·A); confirm it against the solver; recognise it as the basis of the sizing heuristic in `design.js` (`stiffenChoice`).

### 4.10 Domain D — Loads, safety and design

**D1 The engineering design process** · Core · T7 · Requires: S1, B10
- Objectives:
  - describe design as iteration: requirements → concept → analysis → checks → revision;
  - distinguish analysis (what happens) from design (what to build);
  - state that TrussLab teaches design principles and is not a code-compliant design tool (`design-conventions.md` §7).

**D2 Demand, capacity and the factor of safety** · MVP (basic), Core (full) · T3 · Requires: B10
- Objectives:
  - define demand (the effect of loads, such as N or σ) and capacity (the member's resistance: σ_y·A, P_cr);
  - define a factor of safety as capacity/demand;
  - explain why engineers require it to exceed 1 (uncertainty in loads, materials, models and workmanship);
  - distinguish the classic allowable-stress approach (unfactored loads, required FoS) from limit-state or LRFD approaches (factored loads and reduced resistances), conceptually.
- TrussLab: E target SF (default 1.5), "safe, below target".

**D3 Load cases** · Core · T1 · Requires: S2, A4
- Objectives: explain why actions are kept in separate load cases (they vary independently and are factored differently); create cases in TrussLab; observe that a zero-force member in one case can carry force in another.
- TrussLab: E load cases.

**D4 Self-weight** · Core · T5 · Requires: F6, M10, D3
- Objectives:
  - compute a member's weight F_g = ρ·A·L·g;
  - explain the lumping of F_g/2 at each end node, and its limit;
  - explain why self-weight changes when sections change (the reason sizing iterates);
  - recognise an *incomplete* self-weight (a material without density) and why TrussLab never guesses a density.
- TrussLab: E generated self-weight case, incomplete marking.

**D5 Load multipliers and linearity: λ** · Core · T5 · Requires: D3, B10
- Objectives:
  - define TrussLab's λ as a single exploratory multiplier on every action of the analysed state (loads and settlements alike);
  - use linearity: displacements, forces and reactions scale with λ, and λ = 0 gives zero response for a stable structure, while a mechanism stays a mechanism;
  - explain that, in this linear ideal model, a member's SF at λ = 1 is the multiplier at which *that member* would reach its capacity;
  - state why that is not the collapse load of the structure (first-member capacity, linear-elastic idealisation, no redistribution or nonlinearity modelled).
- TrussLab: E λ slider [verified: response exactly linear, λ = 0 gives zero forces]; N D-X2.
- Misconceptions: "λ is a safety factor"; "λ is the code load factor".

**D6 Load combinations and combination factors γ** · Core · T4 · Requires: D3, D5, D2
- Objectives:
  - build a combination F = Σγᵢ·Fᵢ (u_s = Σγᵢ·u_s,ᵢ);
  - explain why factors differ by action type (uncertainty and probability of simultaneous occurrence);
  - give illustrative code forms, clearly labelled as illustrations whose values differ between codes and editions: EN 1990 uses 1.35·G + 1.5·Q for an unfavourable permanent action with a leading variable action; ASCE 7 strength design uses 1.2·D + 1.6·L;
  - explain that some codes treat a permanent action that *reduces* the governing effect (a favourable action) with its own factor, which may be below 1. Whether and how this applies depends on the particular standard, its edition, the combination and any national provisions, so it is never presented as a universal rule (DEC-13). Explain also why TrussLab accepts any factor the learner enters, including 0 or a negative one: it computes the combination it is given and applies no code rules;
  - explain why each combination is solved directly and the governing value is the worst over combinations, never a sum of safety factors.
- TrussLab: E combinations, `combinationEnvelope`, health report "All combinations, each solved on its own".
- Misconceptions: "add up the results of the cases and their SFs"; "the largest factor always governs".

**D7 Four different numbers: λ, γ, code load factors and the factor of safety** · Core · T8 · Requires: D5, D6, D2
- Objectives: state the role of each, using the table in §8.4, and detect double counting (factored combinations checked against a target SF of 1.5 apply safety twice); choose a consistent approach in TrussLab:
  - either unfactored combinations with a target SF chosen as a factor of safety;
  - or factored combinations with a target SF of 1 (noting that TrussLab applies no resistance factors).
- TrussLab: E target SF, combinations; N D-X3.
- This synthesis unit is required before any design studio.

**D8 Settlements in design** · Adv · T7 · Requires: K10, D6
- Objectives:
  - include settlement cases in combinations;
  - judge when settlement matters: externally redundant supports and a settlement pattern the truss cannot follow without straining a member (§4.12). For an internally rigid truss, that is r > 3 with a pattern that is not a rigid-body movement;
  - relate it to the reference-chord deflection, which ignores rigid-body movement.

**D9 Serviceability and deflection limits** · Core · T5 · Requires: B6, D2
- Objectives:
  - explain why deflection is limited (function, appearance, damage to finishes);
  - explain why "span / maximum total displacement" is not a valid criterion (it counts support movement, mixes directions, and its "span" means nothing for cantilevers);
  - use the reference-chord measure δ = |(u_P − u_ref)·n|;
  - set a limit as span/ratio or as an absolute value;
  - state that limits come from codes and project requirements, and TrussLab never imposes one ("not configured").
- TrussLab: E deflection criterion, chord overlay; N D-X4.
- Misconceptions: "every structure must meet L/360" (limits vary with use and code).

**D10 Sizing a member** · MVP (single member), Core (catalogues) · T4 · Requires: B10, D2 · Recommended: B8
- Objectives:
  - compute the required area A ≥ SF·|N|/σ_y;
  - compute the required I ≥ SF·|N|·L²/(π²E) in compression;
  - choose from a discrete catalogue;
  - explain why A and I come from the dimensions and why the weak axis governs;
  - explain why a candidate without I cannot be used in compression.
- TrussLab: E `candidateFailure`, catalogue families; lesson 4 challenge (|σ| ≤ 50 MPa), reused.

**D11 Fully stressed design and iteration** · Adv · T7 · Requires: D10, K1, D4
- Objectives:
  - describe the fully stressed algorithm;
  - explain why it iterates (self-weight, indeterminate redistribution) and what convergence, cycles and the iteration cap mean;
  - explain that it is a heuristic, not proof of the lightest design;
  - read TrussLab's "why these sections" report;
  - explain the deflection step (unit-load contribution per added mass).
- TrussLab: E `sizeSections` report, apply with undo.

**D12 Efficiency and trade-offs** · Adv · T7 · Requires: D11, S8, B11
- Objectives: explore depth versus mass, member count versus material, and stiffness versus strength; explain robustness and redundancy (an indeterminate truss has alternative paths), qualitatively.
- TrussLab: N D-X6 (depth study), D-X7.

**D13 Optimisation concepts** · Enr · T3 · Requires: D11
- Objectives: define design variables, objective and constraints; distinguish local and global optima; explain why fully stressed design is not guaranteed optimal; state that TrussLab deliberately does not offer brute-force optimisation (`CLAUDE.md`: not planned).

**D14 Capstone: design a truss** · Adv · T7 · Requires: D7, D9, D10 · Recommended: D11
- Objectives: from a brief (span, loads, a deflection limit, a material), produce a stable truss whose members pass every check in every combination, with mass reported, assumptions stated and limitations named.
- Evaluation: objective criteria only (stable; all SF ≥ target in every state; δ ≤ limit; self-weight complete; combinations defined), plus an unscored reflection (§9.6).

**MVP capstone (end of Phase 3, revised in revision 4).** It is not a separate unit: it is the final `apply` section of D10, and it uses only MVP concepts. For the Pratt example (determinate, with no self-weight case), the learner:

1. computes the reactions by hand (A2);
2. finds four member forces by the method of joints (A4). The four are chosen by the content to include the governing member (determined from the solver result when the content is written), and the learner identifies it among them in step 3;
3. checks those members against yielding and buckling with B10's factors of safety, and identifies the governing one (B7, B9, B10);
4. sizes it from a short member catalogue, with the factor of safety of D2 (D10).

Each step is checked against the solver. The sizing step is an item of D10's unit check. The other steps are practice items, so they add practice evidence on their concepts (architecture §9.4).

**Optional extension, not required:** one chord force by the method of sections. A6 is a Core unit (Phase 4), so this step is offered only to learners who have completed A6, is never needed to finish the capstone or D10, and is not assessed in the MVP. *(The first version listed "one chord force by sections (A6, if included)" among the steps; superseded, because the MVP must be solvable with MVP concepts.)*

### 4.10b Unit count by tier

| Tier | Units |
|---|---|
| MVP | O1, O2, F1, F3, F5, F6, F7, F8, M1–M7, M9, S1–S4, S6, S7, A1–A5, B1–B5, B7, B9, B10, D2 (basic), D10 (single member): **37** |
| Core | F2, F4, M8, M10, M11, S5, S8, A6, A7, B6, B8, B11, K1–K7, K11, D1, D3–D7, D9: **27** |
| Adv | K8, K9, K10, D8, D11, D12, D14: **7** |
| Enr | F9, S9, B12, K12, D13: **5** (plus the optional calculus material inside F4 and B8) |

Units with a split tier are counted at their earliest tier, which is where they first appear. Their later material is scheduled in full: see the crosswalk in `education-roadmap.md` §11.4 (revision 4). The split-tier units are F8, A3, B7, B9, D2 and D10. F4 and B8 also contain optional enrichment material (calculus), which is not a split tier.

### 4.11 Integrated mathematics

| Mathematics | Introduced in | Used again in |
|---|---|---|
| Decimals, ratios, percentages, rounding, significant figures | O2 | everywhere |
| Powers of ten, scientific notation, unit conversion (including squared and fourth powers) | F1 | B2, B8, D4 |
| Dimensional consistency | F2 | equation cards |
| Rearranging formulas (algebra) | F6, F7 | B5, B9, D10 |
| Proportional and inverse-square reasoning | B5, B9 | D10, D12 |
| Pythagoras, similar triangles | M2 | A4, K4 |
| Trigonometric ratios, special angles, inverse functions | M3 | M4, K4, K9 |
| Vectors: components, addition, resultants | M4 | M5, A1, B6 |
| Summation notation Σ | M5 | M9, D6 |
| Two simultaneous linear equations (substitution, elimination, optional Cramer) | M5 | A4, A6 |
| 2D cross product (moment from components) | M7 | M9, A6 |
| Inequalities (capacity ≥ demand, SF ≥ target) | B10 | D2, D10; friction \|F_s\| ≤ μ_s·F_N in F8's Core extension *(revision 4: moved from F8, whose friction part is Core, to the first MVP unit that uses an inequality)* |
| Matrices, matrix–vector product, linear systems, singularity, symmetry | K2, K3 | K4–K10 |
| Integrals (optional: I = ∫y² dA; rates in F4) | B8 (Enr) | — |

There is no standalone mathematics course. When a unit needs a tool, it teaches the tool in context (archetype T3) and the glossary keeps a "maths toolbox" entry for review.

### 4.12 Engineering note: restraints, determinacy and settlement

*Added in revision 3.* These statements are the reference for the following:

- units A3, A4, B12, K1, K10 and D8;
- experiments S-X5, A-X5 and K-X4;
- the `staticDeterminacy` function (architecture §2.6).

They describe what TrussLab's solver computes: the Maxwell count, and stability from the rank of K_ff (`fea-core.js`, the boundary-condition and stability steps). Each was checked with probes against `FEA.analyze` (Appendix A.3).

**Assumptions:** a 2D pin-jointed truss; linear elastic; small displacements with equilibrium in the undeformed geometry; two-way (bilateral) restraints; settlements prescribed along fixed support axes x′, y′.

1. **The number of support restraints, r.** `result.determinacy.r` counts the fixed axes of the supports at nodes connected to at least one member:
   - a pin counts 2;
   - a roller or an inclined roller counts 1;
   - a custom support counts 1 or 2.

   r is a count only. It says nothing about whether the restraints are independent or well arranged.
2. **Independence (rank) of the support constraints.** Restraints whose lines of action are all parallel, or all pass through one point, cannot stop every rigid-body movement, whatever their number. For example, two triangles on three parallel rollers have r = 3 and are a mechanism. TrussLab does not test independence separately: the resulting mechanism appears in the rank of K_ff.
3. **The count m + r − 2j** (`result.determinacy.degree`):
   - negative: certainly a mechanism;
   - zero or positive: stable only if members and restraints are well arranged.

   The count is necessary, not sufficient.
4. **Structural stability** is decided by the solver from the rank of the reduced stiffness matrix K_ff (pivot tolerance), never from the count. Items 5–7 apply only to a stable truss. An unstable model has no results.
5. **Overall static determinacy.** For a stable truss, the degree m + r − 2j equals the number of independent *self-stress states*: sets of member forces and reactions that are in equilibrium with no load.
   - Degree 0 means statically determinate: every reaction and member force follows from equilibrium alone, whatever r is. The A-frame and cantilever examples have r = 4 and degree 0; their reactions need joint equations as well as the three whole-truss equations.
   - Degree > 0 means at least one member force (or reaction) is fixed only with compatibility.
6. **External and internal static indeterminacy.** External indeterminacy counts the independent self-stress states that involve reactions. Internal indeterminacy counts those that do not; the two add up to the degree.
   - If the unsupported truss keeps its shape on its own (*internally rigid*), external indeterminacy is r − 3.
   - Otherwise it is r − 3 − c, where c is the number of independent ways the unsupported truss can change shape without stretching any member. The two-bar A-frame has c = 1, so with r = 4 its external indeterminacy is 0. So does a three-hinged truss made of two triangulated halves.
   - A stable truss with r = 3 is never externally indeterminate: three independent reactions in equilibrium with no load must all be zero.
   - TrussLab reports r and the degree, not c. When r > 3 and the degree is positive, TrussLab therefore cannot say by itself whether the indeterminacy is external or internal.
7. **Compatibility under prescribed support displacement.** A settlement causes member forces if, and only if, no movement of the truss that leaves every member length unchanged can match it at the restrained axes.
   - *Physical reason.* If the truss can follow the support movement by moving as a rigid body, or by changing shape without stretching a member, no member strains, so N = (E·A/L)·δ = 0. If it cannot, some members must lengthen or shorten. Their forces, with the reactions, then form a self-stress state. The forces scale with the stiffnesses: halving every E halves them, unlike the load-induced forces of a determinate truss. Changing the members' *relative* stiffness redistributes them.
   - Consequences:
     - A determinate truss (degree 0) never takes member force from a settlement. It moves as a rigid body (pin and roller), or it changes shape without strain (the A-frame's feet spreading).
     - A stable truss with r = 3 never does, even if it is internally indeterminate (a square with both diagonals on a pin and a roller).
     - A truss with external indeterminacy takes force from a settlement unless the pattern is one it can follow. For an internally rigid truss, the patterns it can follow are exactly the rigid-body movements of the whole truss: a translation plus a small rotation. Under that assumption, "r > 3 and a pattern that is not a rigid-body movement" is exact. For example, on a triangle supported by two pins at the same level, a vertical settlement of one pin is a small rotation and gives no force, while a horizontal movement gives forces. If the pins are at different heights, the movement that is a small rotation is perpendicular to the line joining them, so a purely vertical settlement does give forces.
     - The simplified criterion fails when the unsupported truss is not internally rigid. A three-hinged truss with one internally redundant half, on two pins (r = 4, degree 1), takes no member force from any settlement.
   - Equilibrium alone cannot tell these cases apart; compatibility can. This is why settlement is taught after the stiffness method (K10).

The same compatibility argument covers thermal strain (B12): a strain field causes member forces only if it is incompatible with the redundant members and supports, so it never does in a determinate truss.

---

## 5. Prerequisite and Concept Dependency Map

### 5.1 Domain-level graph

```mermaid
graph LR
  O[O Orientation] --> F[F Physical foundations]
  F --> M[M Mechanics & maths tools]
  F --> S[S Structural systems]
  M --> S
  M --> A[A Truss analysis by hand]
  S --> A
  S --> B[B Materials & members]
  F --> B
  A --> B
  B --> K[K Stiffness method]
  A --> K
  A --> D[D Loads, safety & design]
  B --> D
  K -.advanced units only.-> D
```

D can start once B10 is done (D2, D3, D10). Only D8 (settlements in design) and D11 (fully stressed design) need K.

### 5.2 Critical path to structural analysis (MVP)

```
O2 → F1 → F3 → F5 → F6 → F7 ──────────────┐
            F3 → M1 → M2 → M3 → M4 ─┬→ M5 → M6 ─┐
                                    └→ M7 ──────┴→ M9
F7 → F8 → S4 ─┬→ S6 → S7 ─┐
S1 → S2 → S3 ─┴───────────┴→ A1 → A2 (needs M9) ─┬→ A4 → A5
                                         (S6) → A3 ┄┘   (A3 ┄> A4 is soft)
F8 + S4 → B1 → B2, B3 → B4 ─┬→ B7 ───────┐
                            └→ B5 → B9 ───┴→ B10 → D2 → D10 → MVP capstone (in D10)
```

Solid arrows are hard prerequisites, drawn in the recommended order (§5.3 is authoritative). The dotted arrow ┄> is soft. *(Revision 4: A3 is a soft prerequisite of A4. The recommended order is still A3 before A4, so that stability and determinacy come before the deeper method-of-joints treatment, but A4 does not require A3. The earlier diagram showed A2 → A3 → A4 as a hard chain, which the table below did not contain.)*

### 5.3 Unit prerequisites (complete)

Hard prerequisites (H) are what the unit assumes, and the curriculum order respects them. Soft prerequisites (S) are recommended. Nothing is locked: a learner who opens a unit without its hard prerequisites demonstrated gets a reminder, and the unit's evidence still counts fully (§10.4). *(The earlier wording, "must be met before the unit's assessment counts toward mastery", contradicted §10.4 and DEC-08; superseded in revision 4.)* The content lint requires every hard prerequisite of a `ready` unit to be `ready` (roadmap gate 4).

| Unit | Hard | Soft |
|---|---|---|
| O1 | — | — |
| O2 | — | — |
| F1 | O2 | — |
| F2 | F1 | — |
| F3 | F1 | — |
| F4 | F3 | — |
| F5 | F3 | — |
| F6 | F5 | F1 |
| F7 | F5, F6 | F4 |
| F8 | F7 | — |
| F9 | F8, M4 | — |
| M1 | F3 | — |
| M2 | M1 | — |
| M3 | M2 | — |
| M4 | F5, M3 | — |
| M5 | F7, M4 | — |
| M6 | M5 | F7 |
| M7 | M4 | — |
| M8 | M7 | — |
| M9 | M6, M7 | M8 |
| M10 | M8, F6 | — |
| M11 | M8, M10 | — |
| S1 | F7 | — |
| S2 | S1, F6 | — |
| S3 | S2, F8, M1 | M9 |
| S4 | F8, M6 | — |
| S5 | S4, M9 | — |
| S6 | S4 | — |
| S7 | S3, S4, S6 | — |
| S8 | S7, A4 | B9 |
| S9 | S8 | — |
| A1 | S4, S7, M5 | — |
| A2 | M9, S3, A1 | — |
| A3 | S6, A2 | — |
| A4 | A1, A2 | A3 |
| A5 | A4 | — |
| A6 | A2, M9 | A4 |
| A7 | A4, A6 | — |
| B1 | F8, S4 | — |
| B2 | B1, F1 | S4 |
| B3 | B1 | — |
| B4 | B2, B3 | — |
| B5 | B4 | F8 |
| B6 | B5, M4, A4 | — |
| B7 | B4 | — |
| B8 | B2, M10 | — |
| B9 | B5 | B8 |
| B10 | B7, B9 | — |
| B11 | B10, F6 | — |
| B12 | B5, A3 | — |
| K1 | A3, B5 | — |
| K2 | B5, F8 | — |
| K3 | K2, M5 | — |
| K4 | K2, M3 | — |
| K5 | K4 | — |
| K6 | K5, A2 | — |
| K7 | K6, A7 | — |
| K8 | K3, S6, A3 | — |
| K9 | K6, M1, M3 | — |
| K10 | K6, K1 | — |
| K11 | K7, S7 | — |
| K12 | F9, K7 | — |
| D1 | S1, B10 | — |
| D2 | B10 | — |
| D3 | S2, A4 | — |
| D4 | F6, M10, D3 | — |
| D5 | D3, B10 | — |
| D6 | D3, D5, D2 | — |
| D7 | D5, D6, D2 | — |
| D8 | K10, D6 | — |
| D9 | B6, D2 | — |
| D10 | B10, D2 | B8 |
| D11 | D10, K1, D4 | — |
| D12 | D11, S8, B11 | — |
| D13 | D11 | — |
| D14 | D7, D9, D10 | D11 |

The graph must be **acyclic**, and every reference must resolve. Both properties are to be checked by a headless content test (§11.8). B9's soft dependency on B8 means MVP learners get a one-paragraph "I measures how the section's material is spread" summary inside B9, and B8 deepens it later.

### 5.4 Independent branches, reinforcement and spiral revisits

- **Can be learned in parallel** once their prerequisites are met: {S1, S2} alongside {M1–M4}; {B2, B3} together; {D3, D4} alongside {K1–K3}; F2 at any point after F1.
- **Mutually reinforcing pairs:** M6 ↔ A4 (FBDs make joints obvious; joints exercise FBDs); B5 ↔ K2 (member as spring ↔ spring matrix); A2 ↔ K6 (reactions by statics ↔ R = K·u − F); B6 ↔ D9 (displacement ↔ deflection limits); A3 ↔ K8 (counting ↔ rank).

| Thread | First meeting | Deeper | Deepest |
|---|---|---|---|
| Equilibrium | F7 (ΣF = 0 ⇒ a = 0) | M5, M9 (particle, rigid body) | A4/A6 (trusses), K6/K7 (K·u = F, residuals) |
| Stiffness | F8 (spring k) | B5 (EA/L) | K2–K5 (matrices), K1 (indeterminacy) |
| Stability | S6 (triangles) | A3 (counting, improper supports) | B9 (buckling), K8 (rank, mode shapes) |
| Idealisation | S3 (supports) | S7 (truss assumptions) | K11 (verification vs validation), D1 |
| Units | F1 | B2, B8 (MPa, mm⁴) | K11 (unit errors as model errors) |
| Safety | B10 (SF) | D2 (FoS) | D5–D7 (λ, γ, double counting) |
| Linearity | B4 (Hooke) | D5 (λ scaling) | K10 (superposition of settlements), D6 |

### 5.5 Concepts essential for structural engineering

These are what every learner must master, whatever their path: force as a vector, components, moments, free-body diagrams, particle and rigid-body equilibrium, support idealisation, axial force and its sign, triangulation and stability, determinacy, the method of joints, stress, strain, Hooke's law, axial stiffness, yielding, buckling, demand/capacity and the factor of safety, and the meaning of a computer result and its assumptions.

---

## 6. Teaching Methodology

### 6.1 Evaluation of the proposed ten-step sequence

The proposed sequence (real-world introduction → observation → exploration → intuition → terminology → mathematics → worked example → practice → application → knowledge check) is sound for **phenomenon-rich physical concepts**. Three modifications are recommended:

1. **Predict before observing.** Insert a commitment step between the introduction and the observation. Predict–Observe–Explain (POE; White and Gunstone, 1992) turns a misconception into a visible conflict that the explanation can resolve. TrussLab already does this for member forces (`resultsHidden()`).
2. **Name things where the learner first needs them.** Terminology is not a fixed step. A word is introduced the moment the learner needs it to talk about what they observed (P3). For mathematical tools, the "why we need this" problem comes first.
3. **Fade the worked examples.** Practice follows a full worked example, then a partially completed one, then an independent problem. This is the worked-example effect and its fading (Sweller and Cooper, 1985; Renkl and Atkinson, 2003). It reduces cognitive load for novices and is removed as expertise grows (the expertise-reversal effect), which maps onto Guided and Technical modes.

The core sequence, used by default:

```
1 Situation   → 2 Predict   → 3 Explore/observe → 4 Explain (plain words)
→ 5 Name it   → 6 Formalise (equation card, assumptions, limits)
→ 7 Worked example (solver's numbers) → 8 Faded practice → 9 Apply/transfer
→ 10 Check (mastery evidence)          → 11 Connect (what it builds on, where it goes next)
```

`content-authoring-standard.md` §B turns this into the ten stages that every unit must cover, maps them to the section kinds, and gives the order each archetype uses (revision 4).

### 6.2 Recurring techniques

| Technique | When to use | Why it works | Implementation needs | Limitations |
|---|---|---|---|---|
| **Predict–observe–explain** | Any concept with an observable outcome and a known misconception (tension vs compression, mass vs weight, area vs force, triangles) | Commitment exposes prior beliefs; surprise motivates the explanation | Generalise `resultsHidden()` into a "prediction gate" any experiment can use; record the prediction (DOM-free) | Weak for concepts with no observable (definitions, notation) |
| **Concreteness fading** (Fyfe et al., 2014) | Abstract quantities: vectors, moments, stress, matrices | Moves from a concrete situation to a diagram to symbols, keeping the meaning | Each unit has a "situation picture" and an SVG diagram before its equation card | Takes more screen space; risks over-scaffolding experts (collapse in Technical mode) |
| **Worked examples with fading** | Procedures: components, joints, sections, sizing | Lowers cognitive load; builds schemas | Item bank (§9) supports "complete the next step" items with the solver's numbers | Must be faded, or it becomes passive reading |
| **Self-explanation prompts** (Chi et al., 1989) | After a worked step: "Why did we take moments about A?" | Learners who explain steps to themselves learn more | Prompt plus selectable explanations (objective), or free text that is not graded (§9.6) | Free text cannot be graded (project rule); selectable explanations must be well designed |
| **Refutation of misconceptions** | Each unit's listed misconceptions | Directly stating, then refuting, a misconception helps conceptual change more than presenting the correct idea alone | Keep the existing "Not quite / correct" blocks; pair each misconception with a POE or a diagnostic item | Stating a misconception without the refutation can reinforce it, so always pair them |
| **Contrasting cases** | Truss types, support configurations, materials, sections | Side-by-side comparison draws attention to the relevant feature | A comparison view of two or three solved models (new UI) | Needs carefully matched cases (same span, load, material) |
| **Retrieval and spaced practice** | Everything worth keeping | Recall strengthens memory more than rereading; spacing helps retention | Review queue (§10.3) | Must not feel like a chore; keep it short and optional |
| **Interleaving** | Once several methods are known (joints vs sections; yield vs buckling) | Learners practise choosing a method, not just executing it | Mixed review sets | Confusing if introduced too early |
| **Glass-box computation** | The stiffness method | The learner sees that the computer does the same mathematics they learned, so the computer stops being an oracle | Explorer with progressive reveal; "reproduce this number" tasks | Large models overwhelm; keep the 24-DOF guidance |
| **Design studio** | Design units | Open problems with objective constraints build judgement | Existing Design workspace plus challenge criteria | Many valid answers; only constraints can be checked objectively |

### 6.3 Lesson archetypes

| ID | Archetype | Used for | Sequence (variation of §6.1) |
|---|---|---|---|
| T1 | Phenomenon / conceptual | S1, S2, S5, S7, B7, D1, D3 | Situation → predict → explore pictures/models → explain → name → contrasting cases → check (classification and explanation items). Little or no equation work |
| T2 | Quantity-building | F1, F3, F4, B2, B3 | Situation → what needs measuring → define the quantity and unit → estimate → compute → unit-error traps → check |
| T3 | Mathematical tool | O2, F2, M1–M3, M8, M10, M11, B8, K3, D2 | Problem that needs the tool → minimal tool → worked example → faded practice → apply to a physical problem → check |
| T4 | Procedural method | M5, M6, M9, A2, A4, A6, B10, D6, D10 | Why this method → the steps → full worked example (solver's numbers) → faded → independent → check against the solver → a "when not to use it" case |
| T5 | Predict–observe–explain | F6, F7, M7, S4, S6, A3, A5, B4, B5, B9, D4, D5, D9, K1, K10 | Situation → **commit to a prediction** → experiment (results gated) → reveal → explain the difference → formalise → check |
| T6 | Computational glass-box | K2, K4–K9 | A small model by hand → the same in the Explorer → match the numbers → scale up → limits (size, conditioning) |
| T7 | Design studio | B11, D8, D11, D12, D14 | Brief → constraints → first attempt → check → revise → compare alternatives → unscored reflection |
| T8 | Synthesis / review | O1, A7, K11, D7 | Connect several units in a scenario; mixed retrieval; misconception audit |

### 6.4 Teaching misconceptions systematically

Each unit lists its target misconceptions (§4) with:

1. **A diagnostic item** whose wrong options correspond to specific misconceptions (as in concept inventories: the Force Concept Inventory, Hestenes, Wells and Swackhamer, 1992; the Statics Concept Inventory, Steif and Dantzler, 2005). These instruments are not to be copied, because of their licensing and test security, but their design principle is used.
2. **An activity** that makes the misconception fail visibly (POE).
3. **A refutation text:** "Not quite: …" followed by the reason.
4. **A later re-test** in spaced review.

The misconception registry is part of the content (§11.3). A wrong answer tagged with a misconception triggers its refutation and a flag for review (§10.2).

### 6.5 Guided and Technical modes

Guided mode shows every scaffold: situation pictures, open explanations, full worked examples and hints. Technical mode collapses them (one click away) and shows symbols first. The content is the same; only presentation differs, as for the existing Learn panels (`openIfGuided()`).

---

## 7. Interactive Experiment Catalog

### 7.1 Legend

- **Basis**:
  - **E** = existing capability (no new functionality);
  - **E+** = existing solver and model with a new guided activity or UI;
  - **N-sim** = new lightweight closed-form simulation (DOM-free in `physics.js`, §11.4);
  - **N-ui** = new interaction or view on existing logic;
  - **N-logic** = new DOM-free educational logic.
- Every structural number comes from `FEA.analyze()`. Every non-structural number comes from a tested closed-form function. Animations follow `design-conventions.md` §6 (labelled scales, no travelling loads, reduced-motion fallback).
- **Priority**: ★★★ MVP, ★★ Core, ★ later or enrichment.
- **Phones (DEC-06, adopted)**:
  - physics experiments (N-sim) and predictions run fully on phones;
  - structural experiments open in a sandbox (DEC-05) and can be viewed, inspected and predicted on phones;
  - their edits are refused there, as for the project (architecture §8.5, I5).

### 7.2 Physics (Domain F)

| ID | Experiment | Objective / concepts | Learner manipulates | Learner observes | Should conclude | Basis | Pri |
|---|---|---|---|---|---|---|---|
| F-X1 | Force arrows | F3, F5: force as a vector | Magnitude and direction of up to three forces on a block (static) | Arrow length and angle, the numeric components | A force needs magnitude *and* direction; arrows of equal length in different directions are different forces | N-sim (SVG) | ★★★ |
| F-X2 | Mass and weight on different worlds | F6 | Mass; the location (Earth, Moon, Mars; g values sourced) | Weight changes, mass does not; a spring scale reading versus a balance reading | Weight is a force, F_g = m·g; "kg" measures mass | N-sim | ★★★ |
| F-X3 | Net force and acceleration (cart) | F4, F7: second law | Applied force, friction on/off, mass | Velocity–time line (closed form, a = F_net/m); at F_net = 0 the velocity is constant | F_net = 0 means constant velocity, not necessarily rest; statics is the special case at rest | N-sim (DEC-01 adopted, limited to statics' needs) | ★★ |
| F-X4 | Book on a table: force pairs | F7: third law | Select which forces act *on the book*; select pair partners | Correct and incorrect pairings, with feedback | Third-law pairs act on different bodies; weight and normal force are not a pair | N-ui (diagram items) | ★★★ |
| F-X5 | Tug of war at rest | F7: equilibrium | Two or three rope forces | Resultant arrow; "at rest" only when the resultant is zero | Equilibrium = zero net force, with forces still present | N-sim | ★★ |
| F-X6 | Spring scale | F5, F8: Hooke's law F = k·x | Hanging mass, spring stiffness | Extension proportional to load; slope = k | Stiffness relates force to displacement (seed of EA/L) | N-sim | ★★★ |
| F-X7 | Friction ramp | F8, M4 | Ramp angle, μ_s | The friction needed, \|F_s\| = m·g·sin θ, grows with the angle, while its limit μ_s·F_N = μ_s·m·g·cos θ falls; the block slips when tan θ > μ_s | Static friction is a reaction that adjusts up to a limit (\|F_s\| ≤ μ_s·F_N), not a fixed force; components matter | N-sim | ★★ |
| F-X8 | Units lab (stage 1 in F1: conversion and area scaling; stage 2 in B2: the stress consequence) | F1, B2 | Enter a section area in mm² or m² | The stress result changes by 10⁶ when the unit is wrong; dimensional check | Unit conversions of squared units are a common, large error | N-sim + E parser | ★★★ |

### 7.3 Mechanics (Domain M)

| ID | Experiment | Objective / concepts | Manipulates | Observes | Concludes | Basis | Pri |
|---|---|---|---|---|---|---|---|
| M-X1 | Coordinate explorer | M1 | Points on the canvas grid | Coordinates and signs; angles measured anticlockwise from +x | Conventions make signs meaningful | E canvas + N-ui guidance | ★★ |
| M-X2 | Component resolver | M3, M4 | Force magnitude and angle | F_x = F·cos θ and F_y = F·sin θ live; special angles exact | Components are projections; cos goes with the adjacent side | N-sim (uses `FEA.util.cosSinDeg`) | ★★★ |
| M-X3 | Vector addition lab | M4 | Two or three forces | Tip-to-tail resultant and component sums agree | Vectors add by components, not by magnitudes | N-sim | ★★★ |
| M-X4 | Lever / seesaw | M7 | Weight positions and magnitudes | Balance when ΣM = 0 about the pivot | Moment = force × perpendicular distance | N-sim | ★★★ |
| M-X5 | Hanging load on two bars | M5 | Bar angles (node positions), load | Bar forces from the solver; a shallow angle gives large tension | Particle equilibrium; components and angles matter | E+ (two-bar truss, solver); note that real cables cannot push | ★★★ |
| M-X6 | FBD builder | M6 | Place, remove and orient force arrows on an isolated body | Objective check: all external forces present, none extra, correct directions where determined | An FBD shows forces *on* the body only | N-ui + N-logic | ★★★ |
| M-X7 | Wrench angle | M7 | Force angle on a wrench | Moment = F·d·sin φ; zero when pulling along the handle | Only the perpendicular part turns | N-sim | ★★ |
| M-X8 | Moving load and reactions | M9, A2 | Which bottom-chord node of a Pratt truss carries a single load | Reactions change linearly with position; ΣM about one support | Rigid-body equilibrium gives the reactions before any member force | E+ (solver; stepper UI) | ★★★ |
| M-X9 | Balance point | M10 | Composite shapes or a bar with attached masses | Centre of gravity location | The weight acts at the centre of gravity; W/2 at each end of a uniform bar is equivalent | N-sim | ★★ |

### 7.4 Structures and analysis (Domains S, A)

| ID | Experiment | Objective / concepts | Manipulates | Observes | Concludes | Basis | Pri |
|---|---|---|---|---|---|---|---|
| S-X1 | Triangle versus square | S6 | Open the 4-bar square, then the triangle | Square: "unstable", animated mode shape; triangle: stable | Triangles are rigid with pin joints | E (mechanism detection) | ★★★ |
| S-X2 | Brace the panel | S6, A3 | Add one member to the mechanism example | Stable or still unstable, depending on placement | Where a member goes matters, not only how many | E (lesson 5 challenge) | ★★★ |
| S-X3 | Pratt vs Howe vs Warren | S8, B9 | Choose two or three types (same span, depth, load, section) | Colours (tension and compression), maximum compression, buckling SF | Diagonal orientation decides which members are in compression; long compression members buckle | E+ (examples exist; N-ui side-by-side view) | ★★ |
| S-X4 | Truss depth study | S8, A6, D12 | Depth h (parametric Pratt generator) | Chord forces ≈ M/h; mass; deflection | Deeper trusses have smaller chord forces but longer webs | N-logic (parametric model builder) + solver | ★★ |
| S-X5 | Support configurations (stage 1 with S3 and A3: the configurations; stage 2 with K10: settlement, revision 4) | S3, A3, K10 | Pin+roller, pin+pin, roller+roller, inclined roller | Stage 1: mechanism, determinate, or indeterminate. Stage 2: a settlement then causes forces only with externally redundant supports (so r > 3) and a pattern the truss cannot follow without strain. These conditions are necessary; §4.12 gives the precise condition | Number *and* arrangement of restraints matter | E | ★★ |
| S-X6 | Walk a load across | A2, A4 | Load position (one node at a time) | A diagonal's force changes sign as the load passes | Member forces depend on load position (influence-line intuition) | E+ (stepper; **no travelling-load animation**, discrete states only) | ★★ |
| S-X7 | Which members matter? | A5, S6 | Delete a member (undoable) | Mechanism, or stable with redistributed forces | Zero-force members can still be essential for stability | E | ★★★ |
| S-X8 | Prediction set | S4, A5 | Predict tension/compression/zero | Solver check with explanations | Joint equilibrium governs; symmetry can create zero members | E (+ N-logic for symmetry explanations) | ★★★ |
| S-X9 | Hanging chain (funicular) | S5 | Loads on a chain | Shape follows the load (closed form for point loads) | A cable's shape is set by its loads; an arch is the inverted cable | N-sim (not the truss solver: a chain is a mechanism there) | ★ |
| S-X10 | Roller direction | S3, K9 | Inclined roller angle | Reaction always normal to the rolling surface; it can be negative (pull) | Idealised restraints are two-way; check whether a real support could lift off | E | ★★ |
| A-X1 | Method of joints | A4 | Answers joint by joint | Solver-checked, sign and size separately | Two equations per joint | E (+ indeterminacy wording fix) | ★★★ |
| A-X2 | Section cut | A6 | Draw a cut through ≤ 3 members; choose a moment point | Section FBD; three equations; solver check | One member force directly from one moment equation | N-logic + N-ui | ★★ |
| A-X3 | Reactions first | A2 | Enter the reactions of a truss with r = 3 (`reactionsFrom: 'whole-truss'`, not `degree === 0`) | Checked against the solver; whole-truss FBD | Whole-truss equilibrium gives the reactions when there are three independent restraints (§4.12) | N-logic (small) + N-ui | ★★★ |
| A-X4 | Zero-force hunt | A5 | Mark the members expected to be zero, with the rule used | Rule confirmed or refuted | The rules, and their limits | E+ | ★★ |
| A-X5 | Add a redundant member | A3, K1 | Add a member, then change its A | Forces now depend on A | Indeterminate force distribution depends on stiffness | E+ | ★★ |

### 7.5 Materials (Domain B)

| ID | Experiment | Objective / concepts | Manipulates | Observes | Concludes | Basis | Pri |
|---|---|---|---|---|---|---|---|
| B-X1 | Virtual tensile test | B1, B7 | Material (idealised curves, clearly labelled as illustrative), load | Elastic line, yield plateau or hardening; unloading returns along the elastic slope (illustrative) | Elastic vs plastic; E is the slope; yield is not fracture | N-sim (illustrative curves; values sourced and labelled) | ★★ |
| B-X2 | Same bar, three materials | B4, B5 | Steel / aluminium / timber, the same section and load | δ ratio ≈ E ratio; σ identical | Stress depends on force and area; strain and δ on E | E+ (single bar or A-frame, solver) | ★★★ |
| B-X3 | Double A, L or E | B5 | One parameter at a time, after a prediction | δ, σ, N changes | k = EA/L; in a determinate truss without self-weight, N is unchanged by A | E+ | ★★★ |
| B-X4 | Buckling lab | B9 | L, section, material | P_cr curve vs L; Euler and yield crossover (σ_cr vs σ_y); slenderness | P_cr ∝ 1/L²; stocky members yield, slender ones buckle | N-sim (closed form identical to the solver's: π²EI/L²; tested against `FEA.analyze` for one member) | ★★★ |
| B-X5 | Section shape lab | B8 | Rod vs tube vs box at equal area | I and r change; P_cr changes | Spreading material away from the axis raises I | E (`sectionProps`) + N-ui | ★★ |
| B-X6 | Material efficiency chart | B11 | Materials | E/ρ and σ_y/ρ bars; mass to meet a target | Lightest is not always strongest per kilogram | N-ui (data from presets) | ★ |

### 7.6 Computation and design (Domains K, D)

| ID | Experiment | Objective / concepts | Manipulates | Observes | Concludes | Basis | Pri |
|---|---|---|---|---|---|---|---|
| K-X1 | Three-bar redistribution | K1 | A of the middle bar | Force shares change with stiffness | Compatibility decides indeterminate forces | E+ | ★★ |
| K-X2 | Spring chain | K2, K5 | Number and stiffness of springs (collinear bars, transverse DOFs restrained by custom supports) | Assembled K; displacement | Assembly = adding contributions | E+ (real solver) | ★★ |
| K-X3 | Reproduce an entry of K | K5 | Compute K[i,j] by hand, then click it | Contributions listed (`entryContributions`) | Each entry is a sum of member terms | E+ | ★★ |
| K-X4 | Settlement: determinate vs indeterminate | K10, D8 | A settlement value; add or remove a redundant support | Zero forces (determinate) vs forces (externally redundant supports, with a pattern the truss cannot follow, such as the settlement example's middle support); plus one redundant case with a compatible pattern (a tilt) that gives no force | A settlement loads a truss only through externally redundant supports, and only when the truss cannot follow it without strain (§4.12) | E | ★★ |
| D-X1 | Load-case builder | D3, D4 | Cases: imposed loads, self-weight | Different force patterns per case | Cases are analysed separately | E | ★★ |
| D-X2 | λ explorer | D5 | λ | Linear scaling; SF(λ) = SF(1)/λ, so λ = SF_min (the smallest SF at λ = 1, equal to 1/utilisation_max) brings the critical member to SF = 1 *(revision 4: corrected from "λ = 1/SF_min")* | λ is an exploratory multiplier; SF equals the first-member capacity multiplier only in this linear ideal model | E+ | ★★ |
| D-X3 | Double counting | D7 | γ in the combination; target SF | The same member passes or fails depending on how safety is applied | Apply safety once, consistently | E+ (guided) | ★★ |
| D-X4 | Deflection criterion | D9 | Chord nodes, checked nodes, limit | Reference chord, δ vs allowable; a settlement that tilts the truss gives δ = 0 | Deflection is deformation relative to the chord, not total movement | E | ★★ |
| D-X5 | Sizing studio | D10, D11 | Families per group | Iterations, the "why these sections" report, mass before and after | Fully stressed design is iterative and heuristic | E | ★★ |
| D-X6 | Depth vs mass | D12 | Depth (S-X4 generator), then size | Mass vs depth curve | There is a sensible depth range | N-logic + E sizing | ★ |
| D-X7 | Envelope over combinations | D6 | Combination factors | Governing member and combination; never a sum | Worst case per member over combinations | E | ★★ |

**Summary.** 49 experiments:

| Basis | Count | Experiments |
|---|---|---|
| E | 12 | S-X1, S-X2, S-X5, S-X7, S-X8, S-X10, A-X1, K-X4, D-X1, D-X4, D-X5, D-X7 |
| E+ | 15 | M-X1, M-X5, M-X8, S-X3, S-X6, A-X4, A-X5, B-X2, B-X3, B-X5, K-X1, K-X2, K-X3, D-X2, D-X3 |
| N-sim | 15 | F-X1, F-X2, F-X3, F-X5, F-X6, F-X7, F-X8, M-X2, M-X3, M-X4, M-X7, M-X9, S-X9, B-X1, B-X4 |
| N-ui / N-logic | 7 | F-X4, M-X6, S-X4, A-X2, A-X3, B-X6, D-X6 |

27 of the 49 (E and E+) need no new simulation or analysis logic: 12 work today, and 15 need only a guided activity, guidance text or a new view over existing logic. (S-X8 and A-X1 are counted as E, although each also has a small content fix or extension listed in its row.)

---

## 8. Glossary and Equation Teaching Framework

### 8.1 Glossary entry structure

Every entry is a data object in a DOM-free registry (§11.3) with these fields:

| Field | Content | Required |
|---|---|---|
| `id` | Stable identifier (`force`, `axial-force`, `load-multiplier`) | yes |
| `term`, `aliases` | Display name; other names ("live load" / "imposed load") | yes |
| `symbol` | Symbol and notation notes (§8.5) | if any |
| `plain` | Beginner explanation (1–3 sentences, no undefined words) | yes |
| `formal` | Rigorous definition | yes |
| `units` | SI unit, TrussLab display unit(s), dimension | if physical |
| `equation` | Equation-card id(s) (§8.3) | if any |
| `meaning` | Physical interpretation ("what it tells you about the structure") | yes |
| `example` | A concrete example, preferably a TrussLab example model with the solver field it reads | yes |
| `related` | Related term ids, with the relation (is-a, part-of, contrasts-with) | yes |
| `misconceptions` | Misconception ids (§6.4) | if known |
| `prerequisites` | Term or unit ids needed to understand it | yes |
| `introducedIn` | The unit that teaches it | yes |
| `inTrussLab` | Where it appears in the UI, and the result-object field (`members[k].Pcr`) | if any |
| `scope` | The assumptions under which the definition is used in TrussLab ("ideal pin-ended, K = 1") | if any |
| `sources` | References for any empirical value (material properties, g on Mars) | for empirical values |

**Linking rules.**

1. The first occurrence of a glossary term in each unit is linked (a hover or focus popover with `plain` and a link to the full entry).
2. A term may only be linked from a unit at or after its `introducedIn` unit, or from a unit that lists it as a prerequisite. Otherwise the content test fails (P1 and P3 enforced mechanically).
3. The glossary view filters by "terms I have met".
4. Popovers must be keyboard-reachable and screen-reader-friendly (`trusslab-ui-design` accessibility floor).

### 8.2 Exemplar entries

These show the required precision and layering. The final wording is content work.

**Force** (`force`) · symbol F (vector), F (magnitude) · unit N = kg·m/s²
- *Plain:* a push or a pull that one object exerts on another. It has a size and a direction.
- *Formal:* a vector quantity describing the interaction between two bodies; by Newton's second law, the net force on a body equals its mass times its acceleration.
- *Meaning:* forces are what supports and members exert on joints, and what loads exert on structures.
- *Misconceptions:* a force is a property an object "has"; a moving object needs a force to keep moving.
- *In TrussLab:* nodal loads (F_x, F_y), reactions, member forces. Introduced in F5.

**Axial force** (`axial-force`) · symbol N (italic; not the unit newton) · unit N (display kN)
- *Plain:* the pull or push along a member's length.
- *Formal:* the resultant of the normal stresses on a cross-section, acting along the member axis; positive in tension in TrussLab.
- *Equation:* N = (E·A/L)·δ (card `eq-axial-spring`).
- *Scope:* in an ideal pin-jointed truss loaded at its nodes, the only internal force in a member.
- *In TrussLab:* `members[k].force`, the Inspector "Axial force N". Introduced in S4 (concept) and B5 (equation).

**Stress (normal)** (`stress`) · symbol σ · unit Pa (display MPa = N/mm²)
- *Plain:* how hard the material is working: force shared over the area of the cut.
- *Formal:* force per unit area acting normal to a section, σ = N/A for uniform axial stress.
- *Scope:* uniform over the section away from the member ends (Saint-Venant).
- *Misconception:* stress and force are the same thing.
- *In TrussLab:* `members[k].stress` (computed as E·ε, equal to N/A). Introduced in B2.

**Load multiplier λ** (`load-multiplier`)
- *Plain:* a single dial in TrussLab that scales everything acting on the structure in the state being analysed, loads and settlements alike, so you can see how the response grows.
- *Formal:* the scalar multiplying every action of the analysed load case or combination, λ·Σγᵢ·Fᵢ (and λ·Σγᵢ·u_s,ᵢ). Because the model is linear, all responses scale by λ.
- *Contrasts with:* combination factor γ, code load factor, factor of safety.
- *Misconceptions:* λ is a safety factor; λ is the code's load factor.
- *In TrussLab:* the context-bar λ, currently labelled "load factor". The rename to "load multiplier (λ)" is adopted (DEC-09) and scheduled in roadmap milestone 1.3; internal identifiers such as `loadFactor` stay. Introduced in D5.

**Combination factor γ** (`combination-factor`)
- *Plain:* the number a load case is multiplied by when it is combined with others.
- *Formal:* the coefficient γᵢ in F = Σγᵢ·Fᵢ. In code-based design these are the partial factors for actions (or load factors) prescribed per action type and combination. In TrussLab, the user enters them.
- Introduced in D6.

**Factor of safety (TrussLab SF)** (`factor-of-safety`)
- *Plain:* how many times larger a member's capacity is than what it is being asked to carry.
- *Formal:* SF = capacity/demand for a given check. TrussLab computes SF_yield = σ_y/|σ| and SF_buckling = P_cr/|N|, and uses SF = min. Utilisation = 1/SF.
- *Scope:* per member, per check, per analysed state; ideal Euler buckling with K = 1; no code resistance factors.
- *Misconceptions:* safety factors can be added across load cases; SF = 2 means the whole structure can carry twice the load.
- Introduced in B10 (member checks) and D2 (design meaning).

### 8.3 Equation cards

Every equation shown to learners has a card:

| Field | Example: Euler buckling |
|---|---|
| Statement | P_cr = π²·E·I/(K·L)² |
| Variables | P_cr critical load (N; display kN), E Young's modulus (Pa; GPa), I second moment of area about the weak axis (m⁴; mm⁴), L member length (m), K effective-length factor (–), with K = 1 for pin-ended members |
| Plain meaning | The compressive force at which an ideal straight, pin-ended member can bow sideways and stay bent |
| Why it holds | Sketch: bending of the bowed member resists the sideways deflection; equilibrium of the bent shape has a non-zero solution only at P_cr. Full derivation in enrichment (needs a differential equation) |
| Assumptions | Perfectly straight, centrally loaded, linear elastic, pinned ends, small deflections |
| Valid when | σ_cr = P_cr/A ≤ the proportional limit (TrussLab tests σ_cr ≤ σ_y: `eulerValid`) |
| Not valid / misleading when | Stocky members (yielding governs); real members with imperfections (capacity lower); other end conditions (K ≠ 1, outside TrussLab's pin-jointed model) |
| Dimension check | (N/m²·m⁴)/m² = N ✓ |
| Worked example | From the solver: `members[k].Pcr` of the Howe example's critical compression member (lesson 5) |
| Common errors | Using the strong-axis I; using L in mm with I in m⁴; forgetting the square on L |
| Solver link | `fea-core.js` `Pcr = PI2 * E * I / (L * L)` |

**Presentation rules** (extending `design-conventions.md` §6):

1. Show the equation, then the substitution in SI base units (never mixed), then the result in SI and in display units.
2. Every variable is listed with its meaning and unit.
3. Assumptions appear next to the result.
4. Derivations are layered: plain sketch (Guided) and formal derivation (expandable).
5. An equation is introduced only after the quantities in it have glossary entries the learner has met.

### 8.4 The four "factors" (required synthesis table, D7)

| Symbol | Name in this course | What it multiplies | Who chooses it | Purpose | In TrussLab |
|---|---|---|---|---|---|
| λ | Load multiplier | Every action of the analysed state, once | The learner, freely | Explore linear scaling; "how far from capacity?" | Context-bar λ; design checks use λ = 1 |
| γᵢ | Combination factor | One load case inside a combination | The learner, ideally following a code | Build a design action state from separate cases | Combination editor |
| γ_F (Eurocode), load factor (LRFD) | Code load factor | Action types in code combinations | The design code | Cover load uncertainty in limit-state design | Not built in; the learner enters it as γᵢ |
| SF / FoS | Factor of safety (TrussLab SF) | Nothing: it is a ratio of capacity to demand | Computed; the target is chosen by the learner | Express the margin per member and check | Inspector SF, target SF (default 1.5) |

Code approaches also use *resistance* factors (φ in LRFD; partial material factors γ_M in Eurocode), which TrussLab does not apply. D7 must say so.

### 8.5 Notation policy

TrussLab's existing symbols collide with physics conventions. The policy below keeps the solver's symbols (consistency with the Inspector and Explorer) and disambiguates them in teaching.

| Symbol | Meanings in play | Policy |
|---|---|---|
| N | Newton (unit); axial force (TrussLab); normal force (physics) | Unit upright "N"; axial force italic *N*; normal force written F_N. Introduce the distinction in B2 |
| M | Moment; member labels M1, M2… | Moment italic *M*; member labels always "member M3" in prose, at first |
| K | Global stiffness matrix; effective-length factor | Matrix bold **K**; effective-length factor stated as "K = 1 (effective-length factor)" in B9 |
| k | Spring or member stiffness; prefix kilo | Italic *k* for stiffness; never alone next to a number |
| R, r | Reaction; number of restraints in m + r − 2j; radius of gyration | Reaction R; restraint count r only in the Maxwell count, named "restraints"; radius of gyration r_g in prose where both appear |
| `fy` (code) | Yield stress (member input); load component F_y (node input) | Code identifiers are never shown to learners; teach σ_y and F_y |
| L | Length; loads (L in ASCE "L = live load") | L is length; live load is "Q" or "imposed load" in teaching text, with codes' own letters only inside the illustrative combination formulas |
| δ | Change of length (member); deflection (chord measure) | Both are "δ" in TrussLab; say "change of length δ" and "chord deflection δ" explicitly |
| E | Young's modulus; energy | Energy written U (strain energy) or W (work) |
| W, F_g | Work; weight (gravitational force) | *Revision 4.* W means **work** only (F9, K12). Weight is written **F_g = m·g**, and a member's self-weight F_g = ρ·A·L·g, with F_g/2 lumped at each end node (F6, M10, D4). Code-facing project documents (the engineering-rules skill, the README, comments) keep their existing W for the self-weight; learner-facing content uses F_g, and D4 names the correspondence once |
| F_s, F_k, F_N | Static friction; kinetic friction; normal force | *Revision 4.* \|F_s\| ≤ μ_s·F_N (static friction adjusts to what equilibrium needs, up to its limit); F_k = μ_k·F_N (sliding) |

---

## 9. Exercises and Assessment System

### 9.1 Item types

| Type | Measures | Objective check | Example |
|---|---|---|---|
| Diagnostic multiple choice | Conceptual understanding; specific misconceptions | Option ids map to misconception ids | "Which pair is a third-law pair?" |
| Prediction | Intuition before evidence | Compared with the solver or closed form after commitment | Tension/compression/zero per member (exists) |
| Numeric | Calculation | Value within tolerance; sign judged separately; unit given | "σ in MPa" |
| Diagram | Reading or building representations | Structured comparison (forces present, directions, points) | FBD builder, choose the correct component triangle |
| Ordering / steps | Procedure | Sequence match | Order the steps of the method of sections |
| Model task | Applying in the app | Objective criteria on the model and result (`evaluateChallenge` style) | "Make it stable with one member" (exists) |
| Worked-problem completion | Procedure with fading | Each blank checked | Faded joint solution |
| Engineering scenario | Transfer | Several objective sub-items | A footbridge brief: which member governs, and why |
| Design challenge | Synthesis | Constraints: stability, SF ≥ target in all states, δ ≤ limit, mass ≤ budget | D14 capstone |
| Explain-then-compare (unscored) | Reasoning | Not graded (project rule); the learner compares with an expert explanation and may self-rate | "Explain why the vertical is zero-force" |

### 9.2 Answer checking

- **Numeric tolerance:** follow `checkJointAnswers`, accepting within max(1 % of |answer|, 0.1 % of a problem-specific reference magnitude). The sign is judged separately, so "right size, wrong sign" gets its own feedback.
- **Units:** the learner answers in a stated unit. A value off by a recognised factor (10³, 10⁶, 10¹²) triggers a unit hint.
- **Error signatures:** frequent wrong answers get targeted feedback, for example sin/cos swapped, a missing factor of 2, a sign flip, L used instead of L², or the strong-axis I used. Signatures are data on the item (a function of the correct inputs), and they are tested.
- **Parametrised items:** values are generated from a seeded deterministic pseudo-random generator (DOM-free, testable) within physically sensible ranges. The correct answer comes from the solver or from a tested closed-form function, never from typed constants.
- **Hints:** graded hints (a nudge, then the relevant equation card, then a worked step). Using a hint lowers the evidence weight of that attempt (§10.1) but never blocks progress.

### 9.3 Difficulty progression

Within a unit, items progress through four levels:

1. **Recognition** (identify, classify).
2. **Single-step application** (one equation, given values).
3. **Multi-step** (two or more concepts, chosen by the learner).
4. **Transfer** (a new context, a model task or a scenario).

Across the course, the share of transfer and interleaved items grows. A unit's demonstration requires at least one correct item at the required level: level 3, or the concept's highest objective level if that is lower (architecture §9.5). Level-4 items and model tasks add evidence but are not required, so that every check stays completable on a phone (SP7). *(Revision 4: the earlier "or level 4 where the unit has a model task" contradicted SP7 and the architecture; superseded.)*

### 9.4 Assessment per unit (minimum)

- 1 diagnostic item per listed misconception.
- At least 4 parametrised level-2/3 items (where the unit is quantitative).
- At least 1 level-4 item or model task (where meaningful).
- A short unit check (4–6 items, mixed) that produces mastery evidence.
- Existing lesson checks and challenges are reused and tagged to concepts (§11.7).

### 9.5 Review exercises

Short mixed sets (3–6 items, about 5 minutes) drawn from concepts due for review (§10.3), always including one item from a prerequisite of the unit the learner is currently studying.

### 9.6 What is not done

- **No grading of written reasoning** (`CLAUDE.md`: not planned). Free-text explanations may be offered for self-comparison only.
- **No points, streaks, badges or leaderboards** (`CLAUDE.md`: gamification not planned; README already states none). Progress is shown as information (what is mastered, what is due), not as rewards.
- **No high-stakes certification.** TrussLab is educational and makes no claim of competence certification.

---

## 10. Learning Progression and Mastery

### 10.1 Mastery states per concept

Mastery is tracked per **concept** (about 150 concepts across the 76 units: each unit teaches 1–4 concepts and uses others). It is not tracked per unit.

| State | Entered when | Notes |
|---|---|---|
| Not started | — | — |
| Introduced | The learner has opened the unit section that teaches the concept | Viewing only; no claim of understanding |
| Practised | At least 3 attempted items on the concept (any result) | Shows engagement |
| Demonstrated | In **one completed sitting** of the unit check (or a test-out) of the unit that teaches the concept: at least 80 % of the concept's items correct on their **first submission** without the last-level hint, including at least one correct item at the required level (level 3, or lower when the concept's objectives are lower). Sittings are never combined (architecture §9.4.1) | Evidence of understanding at one point in time |
| Mastered | Demonstrated, **and** later evidence at least 3 days after demonstration: a correct spaced-review item, or a correct item of a later unit's check that genuinely requires the concept (dependent evidence, §10.2) | Evidence of retention and transfer |
| Needs reinforcement | A mastered or demonstrated concept fails two review or dependent items in a row, or the learner selects a wrong option tagged with one of its misconceptions | An informational flag on top of the state, not a penalty: the concept appears in review. Cleared by two consecutive correct review or dependent items |

A **unit is complete** when all the concepts it teaches (its base part) are demonstrated. The later-tier part of a split-tier unit never reopens or blocks completion (§4.10b). "Mark as complete" (E4) is replaced by this rule. A learner can still *skip* a unit or *test out* of it (§10.5), which is recorded as such and never as "complete". Nothing later is locked behind mastery (§10.4).

**Required level for completion (revision 3, made explicit).**

- Unit completion requires *demonstrated* for every concept the unit teaches. It does not require *mastered*: mastery needs later evidence and is shown separately, per concept.
- Mastery is never computed per unit or per lesson.

**Three things that are kept apart (revision 3):**

1. *Legacy lesson completion*: a lesson L1–L6 marked complete in version 1, or passed in its v2-era form (§11.7).
2. *Evidence of practice*: attempts recorded on a concept.
3. *Demonstration and mastery of a concept*, by the rules above.

The first two never produce the third. A completed legacy lesson makes the concepts it covers *introduced*. An old quiz answer, a passed legacy challenge and a prediction are practice evidence only, and only on the concepts the item or challenge actually tests (architecture §9.4). Demonstration comes only from a sitting of the unit check of the unit that teaches the concept, or from a test-out. Mastery comes only from later review or dependent-unit items.

Evidence-based completion is adopted (DEC-08). The thresholds (80 %, 3 items, at least one item of level 3, review after 1, 3, 7 and 21 days) are adopted as **provisional** (DEC-10). They are configurable in `TrussAssessment.DEFAULT_CONFIG` and to be revisited after the novice pilot (roadmap 7.2). The 3-day delay before mastery was not separately decided and is provisional with them. They are starting values to be tuned by piloting. Their purpose is to make "complete" mean "has shown it". They are not grades.

### 10.2 Evidence and attribution

- **Sittings.** A unit check, a test-out and a legacy lesson check are each taken as a *sitting*: one assessment event with a fixed set of items, a stable identifier and one counted (first) submission per item. Only a completed sitting is evaluated, and attempts from different sittings are never combined to reach a threshold. Starting a new sitting of the same unit abandons the open one, whose answers remain practice. The exact rules are in architecture §9.4.1.
- **Primary and prerequisite concepts.** Every item is tagged with the concepts it tests (`concepts`, primary) and the prerequisite concepts it genuinely requires (`uses`). A concept only mentioned in the wording is not tagged and receives nothing.
- **Dependent evidence.** When a later unit's check item that *uses* an earlier concept is answered correctly, first time and without the final hint, in a completed sitting, it is positive evidence about that earlier concept. Three effects are kept apart:
  1. it never makes a concept *demonstrated*; only the teaching unit's own check or test-out can;
  2. on a concept already demonstrated, it reinforces it (for example, it helps clear *needs reinforcement*);
  3. at least 3 days after demonstration, it is enough to make the concept *mastered*.

  Exact rules: architecture §9.4.3.
- **Errors.** A wrong answer with a recognised error signature or misconception option is attributed to the matching concept (for example "sin/cos swap" → `trig-ratios`). An unrecognised error is attributed to the primary concepts only.
- The evidence log keeps the last N attempts per concept (a bounded size, §11.5), not a full history.

### 10.3 Spaced review

A simple expanding schedule, not a full spaced-repetition algorithm: after demonstration, a concept is due for review after 1, 3, 7 and 21 days. A correct answer moves it along; an incorrect one moves it back one step. Review is **offered, never forced**. The Learn home shows "a few things to review (about 5 min)". All scheduling logic takes `now` as a parameter, for headless testing.

### 10.4 Prerequisite reminders without restriction

Nothing is locked. Opening a unit whose hard prerequisites are not demonstrated shows a short note: "This unit uses *moments* (M7). Review it first? (2 min) · Continue anyway". Mastery evidence for a unit counts fully even if prerequisites were skipped. A reinforcement flag on a prerequisite simply appears in the review set.

### 10.5 Placement and test-out

- **O2** has a placement check. Experienced learners can test out of units (most usefully F and M) by passing a test-out sitting directly. If every concept of the unit is demonstrated in that one sitting, the unit is recorded as "tested out" (equivalent to demonstrated). A test-out that does not demonstrate every concept leaves the unit's status unchanged; the concepts it did demonstrate count, and the learner takes the unit normally (architecture §9.4.1).
- An engineer who chooses Technical mode (Guided stays the default for everyone, DEC-14) can start the course map at A or K, with F/M marked "not assessed" rather than "complete".

### 10.6 Course map

The Learn home presents the domains as a map: units with their state (not started / in progress / complete / tested out / skipped), the recommended next unit (the first unit whose hard prerequisites are met, in critical-path order), due reviews, and the existing activities as "practice spaces". Visual design follows `trusslab-ui-design` and must stay information, not a game board.

---

## 11. Integration with Existing Architecture

### 11.1 Constraints that govern every recommendation

- `file://`, classic scripts, no build, no modules, no runtime fetch or JSON, data in JavaScript registries (`CLAUDE.md`, `trusslab-architecture`).
- New logic DOM-free and headlessly tested; UI only in page code.
- Teaching numbers from the solver (structural) or tested closed forms (non-structural).
- `fea-core.js` unchanged. No engine change is needed for anything in this blueprint: every structural experiment is a model plus `FEA.analyze()`.
- Smoke-test contract preserved or updated in the same change.

### 11.2 What exists, and how it is used

| Existing piece | Role in the new curriculum |
|---|---|
| `TrussEducation` (`education.js`) | Unchanged API; reused by A1, A4, A5, B5, B6, B10, K4–K7. Extended (additively) with: section-cut analysis (A-X2), reaction-entry checking (A-X3), richer zero-force explanation types (symmetry, loading), FBD validation for the builder (M-X6) |
| `TrussLessons` (`lessons.js`) | `evaluateChallenge` and `checkAnswer` remain. The six lesson objects stay unchanged in `TrussLessons.LESSONS` and are **not** converted into the new unit schema: `lessons.js` registers a separate legacy record for each in `TrussCurriculum` (§11.7; SP3). It also gains progress v2 storage (SP2). The progress v1 functions remain to *read* old progress for migration. *(The first version said that the lesson objects "evolve into the unit schema"; superseded.)* |
| `TrussDesign` (`design.js`) | Used by D2, D6–D11, D14; no change needed |
| `TrussModel` (`model.js`) | Example models reused as experiment models; `toAnalysisInput` is the only bridge to the solver |
| Solver Explorer | The backbone of K4–K7, with a "unit-aware" entry point that opens at a stage |
| `resultsHidden()` | Generalised into a prediction gate any experiment can request |
| `LEARN_ACTIVITIES`, `LEARN_VIEWS` (`script.js` §19) | The registration point for new activities and experiment views |

### 11.3 Recommended separation of concerns

Keep it to the smallest set of registries and modules that the curriculum needs. No plugin system, no content-management layer.

| Concern | Form | Proposed home | DOM-free |
|---|---|---|---|
| Curriculum structure: domains, units, concepts, prerequisites, tiers, archetypes | Data registry plus pure functions (validate the graph, recommend the next unit, list prerequisites) | `curriculum.js` → global `TrussCurriculum` | yes |
| Lesson content: text blocks, worked-example functions, activity links, misconception refutations | Data registry of new unit records (architecture §4.2), one entry per unit. The existing lesson objects are not extended; they remain legacy units (§11.7) | One content file per domain (DEC-03, adopted), in `content/*.js` (SP1, approved) | yes |
| Glossary and equation cards | Data registry plus lookup and linking helpers (return structured tokens; the page renders them) | `glossary.js` → global `TrussGlossary` | yes |
| Interactive activity logic (non-structural) | Closed-form models: vectors, levers, friction ramp, spring, kinematics (if approved), buckling curve, centre of gravity, idealised stress–strain | `physics.js` → global `TrussPhysics` | yes |
| Structural activity logic | Additions to `TrussEducation` (section cut, reactions check, symmetry explanation), plus a small parametric model builder for S-X4 | `education.js` | yes |
| Assessment | Item schema, answer checking (tolerance, sign, unit and error signatures), seeded generators, attribution | `assessment.js` → global `TrussAssessment` | yes |
| Learning progress and mastery | Progress v2 schema, migration from v1, mastery state transitions, review schedule (with injected `now` and `Storage`) | Mastery rules in `assessment.js`; v2 storage and the v1 merge in `lessons.js` (SP2) | yes |
| UI | Course map, unit view, experiment views (SVG), glossary popovers | `script.js` §19, or a new page-facing `learn-ui.js` for the new curriculum shell only (DEC-04, outstanding; architecture §2.8) | no |
| Experiment sandbox (DEC-05) | Context manager that swaps the page's per-context state | `script.js` §4 (architecture §8) | no |

Script order (revised in Phase 0; architecture §3.1): `fea-core.js`, `model.js`, `education.js`, `design.js`, `physics.js`, `curriculum.js`, the eight content files, `glossary.js`, `assessment.js`, `lessons.js`, (`learn-ui.js` if DEC-04 option C is approved), `script.js`.

The first version listed `glossary.js` before `curriculum.js` and the content files after `assessment.js`. That order would have loaded consumers before the registry they read, so it was corrected. New globals and files need maintainer approval under `trusslab-architecture` (SP1).

### 11.4 Experiments: rendering and model ownership

- **Physics simulations** render as inline SVG from a DOM-free scene description, like the existing free-body diagram. No second canvas engine.
- **Structural experiments run in an isolated sandbox by default (DEC-05, adopted).**
  - The learner's project is never modified by an experiment.
  - The sandbox reuses the existing canvas, Inspector, tools and `FEA.analyze()` by swapping the page's per-context state (model, results, view, selection, undo history, λ and target SF). The smoke adapter's `capture()`/`restore()` (`script.js:3096-3235`) already performs such a swap.
  - Persistence always reads the project.
  - Reset rebuilds the experiment.
  - Lifecycle (SP5 as clarified in revision 3; architecture §8.4):
    - reopening an experiment in the same page session resumes it, and says so;
    - after a page reload, every experiment starts fresh;
    - leaving Learn always brings the project back, and returning to Learn does not reinstall an experiment by itself.
  - "Open in Analyze" copies the sandbox model into the project as one undoable edit.
  - Side-by-side comparisons solve several sandbox models and draw small SVG thumbnails.

  Full design: `educational-architecture.md` §8.

  *Superseded first-version text (kept for the record):* "Structural experiments have two options: (a) load the experiment's model into the user's model with an undo snapshot, as lessons already do (simple; reuses the canvas, Inspector and Explorer); (b) solve a sandbox model in memory and draw it with a small SVG renderer (keeps the user's model untouched, but duplicates some drawing). Recommendation: (a) for experiments that use the full workspace, (b) only for small parametric comparisons (S-X3, S-X4, B-X3) where side-by-side views are the point." The maintainer chose the sandbox because a learner must not overwrite their project while exploring. Option (a) relied on undo as the only protection, and the autosave would have stored the experiment as the session.
- **Experiment models** go in their own registry, not in `TrussModel.EXAMPLES`. Changing EXAMPLES changes the File menu and the example baseline tests (`test/fixtures/examples-baseline.js`).

### 11.5 Progress storage version 2

- **Use a new key**, `trusslab.learn.v2` (smoke mode: `trusslab.smoke-test.learn.v2`). Adopted (DEC-07). Migration is a repeatable, additive merge of v1 facts; v1 is never written or deleted; unreadable v2 text gets numbered backups; a newer format is never overwritten (`educational-architecture.md` §10). The current reader treats any `version !== 1` as unreadable and overwrites it after a single backup (`lessons.js:316-345`), so writing version 2 under the v1 key would let an older copy destroy it. Leave `trusslab.learn.v1` untouched after migration: an older copy keeps working with its own data, and nothing is deleted. *Transition window (revision 3; resolved in revision 4):* until milestone 2.6 moves lesson evidence to v2, the unchanged lesson UI keeps writing v1 exactly as today. This is consistent with DEC-07 as ruled: no v2 data is written under the v1 key, and the v1 key is neither deleted nor repurposed. DEC-07's "untouched" applies to all v2 code from 2.5, and to all code from 2.6 on. It needs no further decision.
- **Migration from v1:**
  - completed lessons → their mapped concepts marked *introduced* (not demonstrated: v1 completion was self-declared);
  - passed challenges → *practice* evidence, only on the concepts the challenge's criteria test (for example, the 50 MPa challenge tests axial stress, not strain or Hooke's law);
  - correct quiz exercises → *practice* evidence on the item's tagged concepts. A v1 quiz answer never counts towards demonstration or mastery: it was recorded after unlimited retries (E5).

  *(Revision 3: "evidence for their concepts" was made precise.)*
- **Size bound:** concept states plus the last N attempts per concept (for example N = 8) plus the review schedule. The first estimate, "well under 100 KB", was revised in Phase 0 to about 140 KB at full use with a test limit of 200 KB, and in revision 4 (with the sitting records, after the review) to about 340 KB with a test limit of 512 KB (architecture §10.2). Milestone 2.5 measured the full-use test record at 490,346 bytes of the 524,288-byte limit (6.5 % headroom), so capacity for the complete curriculum is not yet proven and is evaluated before Phase 3 (architecture §10.2). Old evidence is trimmed deterministically.
- **The same safety rules as today:** no write after a failed read; unreadable text backed up with numbered backups, as for sessions (adopted, DEC-07); verified write.
- **Reset and export:** "reset my progress" (with confirmation and an undo window) and "export progress" as a file. **DEC-11 remains outstanding.** Phase 0 evaluated export, import, reset and recovery together, with their privacy implications, and recommends approving all four as one later milestone (architecture §10.5; roadmap C1).

### 11.6 Phone view-only mode

**Adopted (DEC-06).**

- **Allowed on phones** (none of these edits a model):
  - reading lessons;
  - the curriculum map;
  - glossary entries;
  - answering quizzes and other items;
  - independent physics simulations;
  - recording progress;
  - review.
- **Refused:** structural editing of the learner's project, as before. Sandbox experiments do not bypass that protection; their structural edits are refused on phones too, while viewing and predicting stay available.
- **Approved (SP7):** every unit check has a non-editing route, so phone learners can complete units. Model tasks add evidence, but are never the only route to completion.
- **Approved (SP11):** an experiment may declare parameter controls: a bounded list or range, such as the bar angles of M-X5, the loaded node of M-X8 or the material of B-X2. These controls rebuild the sandbox model from the experiment's own definition. They are treated as exploration, like opening an example (which phones may already do), not as structural editing, so they work on phones. Free editing stays refused on phones:
  - drawing tools;
  - Inspector fields;
  - dragging;
  - applying a Design proposal.

  *Fallback:* if a milestone cannot implement parameter controls safely, phone learners see each structural experiment in its initial state, inspect it and predict, while the unit checks remain completable through SP7.
- **Checked in revision 3 against the 37 MVP units and the ★★★ experiments.**
  - Every structural step that edits a model has a non-editing route on phones. These steps are: S-X2, S-X7, the lesson 4 challenge reused in D10, and the sizing step of the MVP capstone.
  - The route is either an item checked against the same solver result, or a parameter control (SP11).
  - The route for each is listed in architecture §11.6.

*(First-version text: "Learn simulations that do not change the model … should be allowed on phones. Structural experiments that edit the model remain refused by `refuseViewOnly()`. Whether answering items and progress writes count as edits is a decision. The recommendation is that they do not.")*

### 11.7 Mapping of the existing six lessons

*Revision 4: the lesson objects stay unchanged in `TrussLessons.LESSONS` and are registered as legacy units (below). The table says which new units teach their content; nothing is converted into the new schema.*

| Existing lesson (legacy unit) | New curriculum coverage | Retired when (`coversWith`) | Notes |
|---|---|---|---|
| 1 Understanding trusses (L1) | S6, S7, A3 | S6, S7, A3 ready (3.6) | The Warren worked example's ideas reappear in A3 (count) |
| 2 Tension and compression (L2) | S4, A5 | S4, A5 ready (3.6) | Prediction activity → S-X8; challenge "predict-all" kept as an alias |
| 3 Supports and reactions (L3) | S3, A2 | S3, A2 ready (3.6) | Fix E2; ΣM = 0 now has M7 and M9 behind it |
| 4 Stress, strain and deformation (L4) | B2–B5 | B2, B3, B4, B5 ready (3.7) | Hooke check kept; quiz caveat E7; challenge idea reused in D10 (MVP part) |
| 5 Stability and buckling (L5) | S6, K8, B9 | S6, B9 ready (3.8) | Its two concepts, mechanism and buckling, are taught by S6 and B9. K8 deepens the mechanism material later (Phase 5), so it is coverage, not a retirement condition. Challenge "fix-mechanism" → S-X2 |
| 6 The Direct Stiffness Method (L6) | K2–K6 | K2–K6 ready (5.2) | Explorer-centred; extended with 1D springs first |

Existing challenge ids and exercise ids are kept as aliases, so migrated progress and the lesson 2 challenge (`predict:pratt`) still resolve. Lesson wording in the smoke-test contract is updated in the same change that alters it.

**Transition (SP3, approved):** during Phase 2 the six lessons are registered unchanged as legacy units **L1–L6**, so they keep working inside the course map with evidence-based completion. The lessons stay in `TrussLessons.LESSONS`; `lessons.js` registers a separate legacy record per lesson in `TrussCurriculum` (architecture §4.2); new units live in their own domain content files. Each is retired, keeping its ID, aliases and the learner's evidence, only when ready new units teach all its concepts. Retirement milestones: L1–L3 at 3.6, L4 at 3.7, L5 at 3.8, L6 at 5.2 (`education-roadmap.md` §11.3). The existing test that pins six lessons (`test/lessons.test.js:51`) stays valid until a retirement milestone changes it on purpose.

**Legacy evidence rules (revision 3, confirmed in revision 4; architecture §9.4, §9.7, §10.4):**

- A legacy unit teaches no concept of its own. Its `covers` list names the concepts of its content, and `coversWith` names the new units that take over. `covers` is never used to attribute *evidence*. Its one permitted use is to mark those concepts *introduced* when the lesson is complete or self-declared complete. *Introduced* is not evidence (§10.1).
- Each legacy quiz item and challenge is tagged, in milestone 2.6, only with the concepts it actually tests, and the tags are checked in that milestone's engineering review. For example:
  - `stress-limit` tests axial stress (and single-member sizing);
  - `predict-all` tests tension and compression;
  - `three-restraints` and `fix-mechanism` test stability and triangulation; `stable-truss` tests stability only, because any stable, loaded model of three members passes it, triangulated or not (tags as reviewed in milestone 2.6; architecture §10.4: only the concepts the criteria test).
- Legacy attempts are practice evidence. They count towards *practised*, and never towards *demonstrated* or *mastered*.
- A legacy unit's own status (`complete` or `completed-v1`) is a fact about the lesson, not about concept mastery.
- Retiring a legacy unit removes nothing:
  - its status, aliases and attempts stay in progress;
  - the concepts it covered keep their practice evidence, which the replacing units show ("practised in Lesson 4");
  - the replacing units still ask for their own check before a concept becomes demonstrated: legacy evidence is never transferred into demonstrated or mastered status.
- Legacy challenges are optional additional practice. They are never a completion condition, because most of them need structural editing that phones refuse (SP7).

### 11.8 Testing requirements for the future implementation

- **Content lint (headless):**
  - the prerequisite graph is acyclic and fully resolved;
  - every unit has its required fields;
  - every glossary term used is introduced at or before its use;
  - every equation card's variables have glossary entries;
  - every assessment item has a valid key, concept tags and a tested answer function;
  - every worked-example function returns values on its model.
- **Physics module:** closed-form tests for each simulation function (including dimension checks), plus one cross-check against `FEA.analyze` wherever a structural equivalent exists (the B-X4 buckling curve against a one-member solve).
- **Assessment:** tolerance, sign and error-signature tests; seeded generator determinism; assessment sittings and dependent evidence (architecture §9.4); mastery state transitions; review schedule with injected time; progress v2 migration and failure simulation (as `lessons.test.js` does today).
- **Browser:** smoke scenarios for the course map, a unit, a physics simulation, the prediction gate and the progress write, on smoke-test keys only.

### 11.9 Conflicts with current constraints (status after Phase 0 at the end of the table)

| # | Educational objective | Conflict | Proposed handling |
|---|---|---|---|
| C1 | F4/F7 motion experiments (F-X3) | `CLAUDE.md` lists "dynamics" as not planned | Keep to a closed-form constant-acceleration demonstration that serves statics, or drop F-X3 and teach F4 with diagrams only. **Maintainer decision DEC-01** |
| C2 | Mastery display | "Gamification: not planned" | Informational states only; no points, streaks or badges |
| C3 | Explanation exercises | "Automated grading of written reasoning: not planned" | Explain-then-compare, unscored |
| C4 | S5 beams, frames, arches, cables | "Beam or frame elements: not planned" | Conceptual and closed-form only; never a bending analysis in the solver; S-X9 as an enrichment simulation |
| C5 | Many new UI views | `script.js` already holds 4,454 lines; the architecture skill allows extraction only along real boundaries when a milestone calls for it | Decide whether the education milestone extracts the Learn UI into `learn-ui.js` (DEC-04) |
| C6 | Experiments on phones | View-only mode refuses edits | Allow non-editing Learn interactions (DEC-06) |
| C7 | Progress v2 | The v1 reader would destroy v2 data under the same key | New key (§11.5) |
| C8 | Non-structural numbers | The rule "the solver is the single source of truth" is stated for structural results | Extend the rule explicitly: non-structural numbers come from tested closed forms in `TrussPhysics` (DEC-02) |
| C9 | λ terminology | UI and README label λ "load factor" | Rename to "load multiplier" in UI and docs, or keep and explain (DEC-09; smoke-contract impact to be checked) |
| C10 | Load-path teaching | No travelling-load animations | Discrete states (S-X6 stepper) only |
| C11 | Experiment models | EXAMPLES feeds the File menu and baseline tests | A separate experiment-model registry |

**Status after Phase 0:**

| Conflict | Status |
|---|---|
| C1 | Resolved by DEC-01 (adopted, with its limits) |
| C2, C3 | The rules stand; DEC-08 confirms no gamification |
| C4 | Stands: conceptual treatment only |
| C5 | **Outstanding (DEC-04)**; the existing `script.js` §19 (option A) is the approved fallback, so nothing waits for it |
| C6 | Resolved by DEC-06 |
| C7 | Resolved by DEC-07 |
| C8 | Resolved by DEC-02 |
| C9 | Resolved by DEC-09 (roadmap 1.3) |
| C10 | Stands |
| C11 | Adopted in the architecture (§2.9 there) |

---

## 12. Scope Boundaries and Prioritisation

### 12.1 The six priority bands

| Band | Content | Units |
|---|---|---|
| 1 Essential foundations | Orientation; number sense; quantities and units; vectors; force; mass, weight, gravity; Newton's laws and equilibrium; forces in structures | O1, O2, F1, F3, F5–F8 |
| 2 Core physics and mechanics | Coordinates, geometry, trigonometry, components, particle equilibrium, FBDs, moments, rigid-body equilibrium (MVP); couples, centre of gravity, distributed loads, dimensions, motion (core) | M1–M7, M9 (MVP); F2, F4, M8, M10, M11 |
| 3 Core structural engineering | Structures and loads, supports, axial force, triangulation, truss assumptions, two-force members, reactions, determinacy, joints, zero-force members; materials up to member checks (MVP); forms, truss types, sections, checking (core) | S1–S4, S6, S7, A1–A5, B1–B5, B7, B9, B10 (MVP); S5, S8, A6, A7, B6, B8, B11 |
| 4 Advanced structural analysis | The stiffness method, mechanisms, rotated supports, settlements, verification | K1–K11 |
| 5 Engineering design | Demand/capacity, sizing (MVP part); design process, load cases, self-weight, λ, γ, combinations, the synthesis unit, serviceability, fully stressed design, trade-offs, capstone | D2, D10 (MVP); D1, D3–D9, D11, D12, D14 |
| 6 Optional enrichment | Work and energy, case studies, thermal strain, energy methods, optimisation concepts, calculus derivations, hanging chain | F9, S9, B12, K12, D13 |

### 12.2 Minimum viable beginner-to-engineering path

**37 units** (§4.10b), ending with the MVP capstone: hand reactions, joints, a governing member checked against yield and buckling, and sized from a catalogue, all verified against the solver. It is deliberately complete *as a path* before any advanced material is added. A learner who finishes it has met every concept in §5.5 except the full stiffness method and full design, which bands 4 and 5 add.

### 12.3 Deferred

- The stiffness method (band 4) until the MVP path is complete and piloted.
- Combinations, γ, λ and serviceability (band 5, except D2 and D10) until the stiffness method and D7 are ready together, so that the factor distinctions are never taught piecemeal.
- All enrichment.
- Localisation into other languages.
- Teacher features (class progress, assignments): they would need sharing or a backend, which is outside the `file://` constraint, and are documented only as an optional extension.

### 12.4 Out of scope (permanently, under current direction)

Electricity and magnetism, optics, waves (beyond one dynamic-load note), thermodynamics (beyond thermal strain as a concept), fluids, relativity and quantum physics; structural dynamics, beams and frames analysis, 3D, nonlinear analysis, code-compliant design, AI tutoring, grading of written reasoning, gamification.

---

## 13. Phased Development Roadmap

Each phase is one or more reviewed milestones under `trusslab-milestone-workflow`, with the independent review gate where it applies. **No phase may begin before its decisions in §14 are made.**

| Phase | Goal | Main deliverables | Depends on | Exit criteria |
|---|---|---|---|---|
| **0 Standards and decisions** (docs only) | Settle what is taught, how it is represented, how it is built and how content is written | The §14 decisions (DEC-01–DEC-15, SP1–SP11); the content-authoring standard (`content-authoring-standard.md`: voice, sequence, layering, notation, worked examples, assessment, experiments, accessibility, sourcing, review); the schemas (architecture §4, §6, §9, §10); the accuracy-review procedure (authoring standard §K) | This blueprint | The twelve exit criteria of roadmap milestone 0.1 (all met in revision 4). Completing Phase 0 authorises no implementation |
| **1 Fix and prepare** | Correct the existing education without restructuring | E2 roller text; E3 indeterminate-reactions wording; E6 symmetry explanations; E7 quiz qualifier; E12 doc drift; tests for each fix | Phase 0 (fixes only) | Fixes merged; education and lesson tests extended; both smoke modes PASS |
| **2 Minimal infrastructure** | Make the curriculum representable and assessable | `curriculum.js`, `glossary.js`, `physics.js` (core), `assessment.js` (checking, generators, sittings, evidence, mastery, review) with headless tests; progress v2 (new key, migration, safety rules); content lint; the six existing lessons registered unchanged as legacy units L1–L6, with no content loss; the sandbox; a minimal course map; mastery-based completion replacing "Mark as complete" | Phase 1; DEC-02, DEC-03, DEC-05–DEC-08 (adopted), DEC-10 (provisional); SP1–SP11 (approved). DEC-04 only if the Learn shell is to go into a new `learn-ui.js`; the existing `script.js` §19 is the approved fallback and needs no decision. *(The first version listed "the six existing lessons ported into the unit schema" and also DEC-11. Both are superseded: the lessons are not converted, and DEC-11 is outstanding, with its controls in conditional milestone C1.)* | All existing functionality preserved (smoke PASS); content lint passes; migration tested with failures simulated; **the vertical-slice checks VS1–VS10 pass** on prototype O1, O2 and F1 records (roadmap §4, revision 3) |
| **3 MVP beginner path** | A complete beginner-to-analysis course | 37 MVP units; `physics.js` for the ★★★ simulations (F-X1, F-X2, F-X4, F-X6, F-X8, M-X2–M-X4, B-X4); A-X3 reactions first; M-X6 FBD builder; MVP glossary (about 80 terms) and equation cards; MVP capstone | Phase 2 | Every MVP unit passes lint and the review procedure of `content-authoring-standard.md` §K; a novice walkthrough completes the path *(revised by DEC-15: a genuine novice with no physics or statics background; the maintainer's walkthrough does not count; roadmap milestone 3.9 gates Phase 4)*; Safari and Firefox manual runs |
| **4 Core structural depth** | Hand methods and materials in full | S5, S8, A6 (section cut), A7, B6, B8, B11; S-X3, S-X4, S-X6, B-X1, B-X5; F2, F4 (per DEC-01), M8, M10, M11; the Core extensions of the split-tier units F8 (friction), A3 (determinacy nuance), B7 (full stress–strain behaviour) and B9 (slenderness and validity) (roadmap §11.4) | Phase 3 | As phase 3 for the new units |
| **5 The stiffness method** | Glass-box computation | K1–K11; Explorer entry points by unit; K-X1–K-X4 | Phase 4 (B5, A3, A7) | Every K unit's numbers trace to the result object; tests |
| **6 Loads, safety and design** | Responsible design | D1, D3–D9, D11, D12, D14; the Core extensions of D2 (full factor-of-safety and limit-state treatment) and D10 (catalogue sizing); D-X1–D-X7; the λ/γ/FoS synthesis *(λ renaming moved to Phase 1, milestone 1.3, once DEC-09 was adopted)* | Phase 5 (K1, K10 for D8 and D11) | Capstone criteria objective and tested; no double-counting path untaught |
| **7 Enrichment and tuning** | Depth for the curious; calibrate mastery | F9, S9, B12, K12, D13; tuning of mastery thresholds and review intervals from pilot evidence | Any time after phase 3 | Optional |

**Ordering rationale.** Phases 1–3 deliver a coherent, complete beginner experience before any advanced material is added (the user's priority). Phase 2 comes before content so that the 37 MVP units are written once, in the final schema. The design phase follows the stiffness method so that settlements, self-weight iteration and redistribution are understood when design uses them.

**Phase 0 revisions to this table** (detail in `education-roadmap.md`):

1. Phase 1 adds milestone 1.3, the λ terminology (DEC-09).
2. Phase 2 includes the sandbox (2.7) and registers the six lessons as legacy units L1–L6 (2.6) instead of "porting them into the unit schema". Their content is split into new units during Phase 3 batches.
3. Phase 3 begins with a vertical slice (O1, O2, F1), then proceeds in seven batches of at most six units.
4. Milestone 3.9, a genuine novice walkthrough, gates Phase 4 (DEC-15).
5. DEC-11's controls are a conditional milestone (C1).
6. *(Revision 3.)* Phase 2 is validated against the intended O1, O2 and F1 experience, not built in isolation. From milestone 2.1, the content files carry prototype `draft` records for these three units. Drafts are hidden from learners. The records use the real schema, terms, an equation card, the F-X8 experiment and real items, with placeholder prose. Each infrastructure milestone checks its part against them (VS1–VS10, roadmap §4). 2.8 ends with one smoke scenario that walks the integrated pathway. Milestone 3.1 replaces the prototype prose with reviewed content. No other curriculum content moves into Phase 2.
7. *(Revision 4.)* Phase 0 delivers four documents, including the content-authoring standard, and closes with the exit criteria of roadmap milestone 0.1. The Core parts of the split-tier units are scheduled in Phases 4 and 6 (roadmap §11.4). The MVP capstone uses MVP concepts only.

**Effort indication** (relative, not time): phase 3 is the largest, being content-heavy (writing and reviewing 37 units with items is the main cost, not code). Phase 2 is the most architecturally sensitive. Phases 4–6 are each roughly half of phase 3.

---

## 14. Decision Register

### 14.1 Status legend

**Identifier conventions (final, revision 4).**

- Maintainer decisions are **DEC-01 … DEC-15**. *(They were numbered D1–D15 until revision 3, which collided with the stable IDs of the design-domain units D1–D14; renamed in the documentation only.)*
- Curriculum units keep their stable IDs. **D1 … D14 always mean the units** of the loads, safety and design domain.
- Phase 0 proposals are **SP1 … SP11** (distinct from the pedagogical principles P1–P12 in §2.3).
- Lesson archetypes are **T1 … T8** (renamed from A1–A8, which collided with the hand-analysis units A1–A7).
- Decision IDs exist only in documentation. No software identifier, content record, progress record or test uses them.

| Status | Meaning |
|---|---|
| **Adopted** | Decided by the maintainer; implemented as stated when its milestone is approved |
| **Provisional** | Decided by the maintainer for now; to be revisited with pilot evidence. A milestone may build on it (roadmap gate 1) |
| **Outstanding** | Needs a maintainer decision; nothing that depends on it may be implemented, except through a fallback that the roadmap defines. Work that keeps the existing architecture does not depend on it (for DEC-04: option A, the Learn UI in `script.js` §19) |
| **Deferred** | Decided to be taken in a later phase, at the milestone named |
| **Approved (SPn)** | A Phase 0 proposal, approved by the maintainer in its recommended form (revision 4, 2026-12-02) |

### 14.2 Maintainer decisions (2026-11-30; final rulings recorded 2026-12-02)

| # | Decision | Status | Ruling and constraints | Where it is specified |
|---|---|---|---|---|
| DEC-01 | Motion demonstrations | **Adopted** | Net force, acceleration, Newton's second law and constant-acceleration motion may be demonstrated, only to explain statics and equilibrium. No structural dynamics, vibration, impact, resonance or other dynamic structural analysis | F4, F7, F-X3; architecture §7.2 (lint restriction); roadmap 3.2, 4.1 |
| DEC-02 | Source of truth for physics calculations | **Adopted** | Every non-structural calculated value comes from tested, DOM-free functions in `TrussPhysics`. Structural analysis results come from `FEA.analyze()`. A number is never hard-coded and presented as the result of a calculation. The engineering-rules skill is extended when `TrussPhysics` is introduced (SP10) | Architecture §1.1, §7; authoring standard §F, §H; roadmap 2.3 |
| DEC-03 | Content organisation | **Adopted** | One content file per curriculum domain (orientation, physics foundations, mechanics, structural systems, hand analysis, materials, computational analysis, loads and design) and a shared curriculum registry; classic scripts and explicit script loading | Architecture §2.1, §2.2, §3, §4; roadmap 2.1 |
| DEC-04 | Learn interface extraction | **Outstanding** | Recommended: option C, a new curriculum shell in `learn-ui.js`, with the existing activity views staying in `script.js` §19. The approved fallback is option A: the Learn interface stays in `script.js` §19. `learn-ui.js` is not created, and no milestone requires it, without the maintainer's explicit approval. DEC-04 blocks no milestone that uses the existing interface | Architecture §2.8, §11.8; roadmap gate 1, 2.8, C2 |
| DEC-05 | Experiment ownership | **Adopted** | Structural experiments use isolated sandboxes by default, each with its own model, analysis context, undo history and lifecycle. The user may explicitly transfer an experiment into Analyze. The existing renderer is reused through a controlled context switch, not a second structural renderer | §11.4; architecture §8; roadmap 2.7, 4.2 |
| DEC-06 | Phone functionality | **Adopted** | Phones support lessons, curriculum navigation, the glossary, quizzes, non-structural physics simulations, progress recording, review and non-editing structural exploration. Structural editing stays restricted, and a sandbox never bypasses the phone editing restrictions | §11.6; architecture §11.6; roadmap 2.8 |
| DEC-07 | Progress format | **Adopted** | New storage key `trusslab.learn.v2`. v2 data is never written under the v1 key. `trusslab.learn.v1` is neither deleted nor repurposed. Migration preserves existing information and uses safe, verified writes and recovery (numbered backups) | §11.5; architecture §10; roadmap 2.5 |
| DEC-08 | Mastery-based completion | **Adopted** | Concept states: not started, introduced, practised, demonstrated, mastered, needs reinforcement. Concept mastery and unit completion are different things. Skip and test-out are kept. No gamification | §10; architecture §9.4–§9.7; roadmap 2.4, 2.8 |
| DEC-09 | Load multiplier terminology | **Adopted** | "Load multiplier (λ)" in the UI and documentation. Existing internal identifiers are kept when they need not change. λ is clearly distinguished from γ, code load factors and factors of safety | §8.2, §8.4; roadmap 1.3 |
| DEC-10 | Mastery thresholds | **Provisional** | At least 3 attempts for practised; at least 80 % correct for demonstrated; at least one question at the required difficulty level (level 3 where applicable); review intervals of 1, 3, 7 and 21 days. Configurable and testable. To be revisited with real pilot evidence; not scientifically established thresholds | §10.1; architecture §9.5; roadmap 2.4, 7.2 |
| DEC-11 | Progress export, import, reset and recovery | **Outstanding** | These belong together in a later milestone. Not implemented, and no Phase 2 milestone depends on them | §11.5; architecture §10.5; roadmap C1 |
| DEC-12 | Real-world case studies | **Adopted** (sourcing standard); **Deferred** (case selection) | Cite factual claims and empirical values. Distinguish approximate, estimated, measured and illustrative values. List the simplifying assumptions. Case selection is deferred to the structural-depth phase | Authoring standard §J; roadmap 4.5 |
| DEC-13 | Illustrative design-code examples | **Adopted** | EN 1990 and ASCE 7 may be used as illustrative examples, never as universal rules. The applicable edition and provisions are verified when the content is written. Load factors and resistance factors are explained separately. No procedure that applies safety twice is taught. TrussLab remains an educational tool, not a code-compliant design application | §4.10 (units D6, D7), §8.4; authoring standard §J; roadmap 6.2 |
| DEC-14 | Default learning experience | **Adopted** | Guided mode is the default (the current `DEFAULT_SETTINGS.uiMode` is already `'guided'`), and Technical mode is available. Both use the same factual material and calculations; only the amount of scaffolding changes | §6.5; authoring standard §C |
| DEC-15 | Genuine novice walkthrough | **Adopted** | At least one genuine beginner, with no meaningful previous physics or statics background, walks through the MVP before Phase 4. The walkthrough evaluates terminology, prerequisites, mathematical progression, experiments, independent exercises and overall comprehensibility. The maintainer's own knowledge cannot substitute for novice testing | Roadmap 3.9 (gates Phase 4), §12 |

### 14.3 Proposals made by the Phase 0 specification (approved)

The maintainer approved all eleven proposals in their recommended form (revision 4, 2026-12-02). Each takes effect in the milestone listed, which still needs its own plan and approval.

| # | Proposal (approved) | Consequence (what depends on it) | Main risk, and its mitigation | Used from |
|---|---|---|---|---|
| SP1 | Files and globals: `curriculum.js` (`TrussCurriculum`), `glossary.js` (`TrussGlossary`), `assessment.js` (`TrussAssessment`), `physics.js` (`TrussPhysics`), and an eight-file `content/` directory, one file per domain. Classic scripts in an explicit load order | File layout, script tags and globals of 2.1–2.4; architecture-skill update (SP10) | Script-order errors on `file://` (the seal report and load-order tests) | 2.1 |
| SP2 | v2 progress persistence in `lessons.js`; mastery and assessment logic in `assessment.js`; the v1 functions kept intact for migration and reading | Where 2.4 and 2.5 put their code | `lessons.js` holds two formats (the v1 functions are unchanged and used for reading only) | 2.4, 2.5 |
| SP3 | The six lessons registered as legacy units L1–L6, with stable IDs and aliases, functional until new units replace their concepts, then retired. Legacy evidence follows §11.7 | 2.6; retirements at 3.6, 3.7, 3.8, 5.2 | Legacy completion mistaken for mastery (the evidence rules of §11.7 and architecture §9.4.4) | 2.6 |
| SP4 | λ and target factor of safety stored per experiment context; shared display preferences stay shared; a visible experiment banner shows the active settings | `CONTEXT_FIELDS`, the session writer (I1) | A learner surprised by a different λ (the banner) | 2.7 |
| SP5 | Sandboxes in memory only; one sandbox per experiment and canonical entry parameters; reopening in the same page session resumes it with a visible Resumed notice; Reset rebuilds it; a reload destroys experiment state without affecting the saved project; leaving Learn reinstalls the project, and returning does not silently reinstall a sandbox (architecture §8.4) | 2.7 lifecycle and tests | Lost experiment edits on reload (accepted: experiments are disposable) | 2.7 |
| SP6 | Global file actions leave the sandbox before operating; exports from a sandbox are labelled as experiment output, so an experimental model is never mistaken for the saved project | 2.7 global actions | An export mistaken for project output (the label) | 2.7 |
| SP7 | Every unit check has a phone-compatible, non-editing route. Structural model-building tasks may add evidence but are never mandatory for completing a unit on a phone | Lint rule (2.1/2.4); the `phoneAlternative` field; every content batch | Weaker phone evidence for model-building skills (model tasks still add evidence on larger screens) | 2.4, 2.8 |
| SP8 | Only `ready` units and active legacy units appear to learners. `planned` and `draft` records stay hidden. Smoke mode may open draft units for vertical-slice testing | 2.1 (prototype slice records), 2.8 course map | A draft shown to learners (a smoke check in normal mode) | 2.1 |
| SP9 | Explicit `[[term]]` glossary markup; no automatic detection; the lint helps authors find missing markup | 2.2 parser and lint | Forgotten markup (the lint flags `name`-section terms without a link) | 2.2 |
| SP10 | Each project skill is updated in the milestone that introduces its convention: the engineering rules with `TrussPhysics`, the architecture with the new modules and script loading, the testing skill with the new suites, the UI-design skill with the new interface conventions. Phase 0 does not modify the skills | Every milestone that changes a convention, starting with 1.3 | Skills drifting from the code (listed per milestone) | 1.3 |
| SP11 | Declared, bounded experiment parameter controls. A control rebuilds the sandbox through a fresh model from the experiment's builder. This is not unrestricted structural editing, and it may be used on phones; ordinary editing tools, Inspector changes, dragging and Design apply stay restricted on phones. **Fallback:** a milestone that cannot implement controls safely presents only the initial experiment state, and every unit remains completable (SP7) | The experiment record's `params`; the 2.7 rebuild path; the 2.8 phone rules; M-X5, M-X8, B-X2, B-X3, S-X6, D-X2 on phones | A parameter path that edits the project (I4: a rebuild creates a fresh sandbox model), or parameters growing into general editing (bounded lists or ranges only) | 2.7 |

*(Until revision 3, this section listed the proposals as "awaiting confirmation", with a recommendation each and the groups that could be confirmed together. All were approved as recommended; superseded.)*

### 14.4 Deferred and later decisions

- Case-study selection (DEC-12): milestone 4.5.
- Revised mastery thresholds (DEC-10): milestone 7.2, after pilot evidence.
- Whether the Design workspace shows a double-counting notice (§3.3 E9): decided in the plan of milestone 6.2.
- Optional ★★ experiments within MVP batches (F-X5, M-X1, S-X10): decided in each batch plan.
- Not a decision but a fact to establish: whether `file://` pages share one storage origin in Chrome, Safari and Firefox (milestone 2.5).

### 14.5 Unresolved disagreements and open points

**The identifier collision is resolved** (revision 4). Decisions are `DEC-01` … `DEC-15`, and the unit IDs D1–D14 are unchanged (§14.1). The rename was made in the four documents only. No skill, report or software identifier cites the old decision IDs. Historical notes that quote "D1–D15" refer to the decisions.

**Open points, none of which blocks a milestone:**

- DEC-04 and DEC-11 remain **Outstanding**, with defined fallbacks: option A for DEC-04; for DEC-11, nothing is built, and milestone 3.9 uses a defined manual extraction of progress.
- DEC-10 remains **Provisional**, to be revisited in 7.2.
- The precise determinacy classification needs the number c of internal mechanisms of the unsupported truss, which the solver does not report. `staticDeterminacy` therefore takes the conservative answer `reactionsFrom: 'stiffness'` in the one case the count cannot decide (degree > 0 with r > 3; architecture §2.6), and its reason says so. A future function that computes c from the solver's own matrices is possible, but it is not proposed here.

**Otherwise**, no remaining contradiction was found between the maintainer's decisions, this blueprint, the architecture, the roadmap and the authoring standard. First-version passages that conflicted with an adopted decision are kept and marked as superseded (§1, §11.2, §11.3 script order, §11.4, §11.6, §13, §14.3, §14.6).

### 14.6 First-version decision table (kept for the record; superseded by §14.2)

| # | Decision | Options | Recommendation |
|---|---|---|---|
| DEC-01 | Motion content versus "dynamics: not planned" (C1) | (a) closed-form constant-acceleration demo (F-X3) in service of statics; (b) diagrams only, no simulation | (a), limited to F4/F7, clearly framed as "why statics means a = 0" |
| DEC-02 | A source-of-truth rule for non-structural numbers (C8) | Extend the engineering rules: non-structural numbers from tested closed forms in `TrussPhysics` | Adopt; add it to `trusslab-engineering-rules` when phase 2 starts |
| DEC-03 | Content file layout | (a) all units in `lessons.js`; (b) one content file per domain, extending a shared registry; (c) one file per phase | (b), loaded in a fixed order, each file a JavaScript registry; the lesson engine stays in `lessons.js` |
| DEC-04 | Learn UI location (C5) | (a) keep in `script.js` §19; (b) extract a page-facing `learn-ui.js` | (b) as part of phase 2, along the existing §19 boundary |
| DEC-05 | Experiment model ownership | (a) load into the user's model with undo; (b) sandbox with SVG renderer | (a) by default, (b) for side-by-side comparisons only |
| DEC-06 | Phone view-only and Learn interactions | Allow or refuse non-editing interactions and progress writes on phones | Allow |
| DEC-07 | Progress format | New key `trusslab.learn.v2`, v1 left untouched, migration on first run | Adopt |
| DEC-08 | "Complete" semantics | Mastery-based (§10.1) replacing "Mark as complete"; keep skip and test-out | Adopt; note that it changes smoke-contract wording |
| DEC-09 | λ naming (C9) | Rename "load factor" → "load multiplier" in UI and README; or keep the name with explanation | Rename (check the smoke contract; `#rngLoadFactor` and `#numLoadFactor` ids can stay) |
| DEC-10 | Mastery thresholds and review intervals | The starting values in §10.1 and §10.3 | Adopt as provisional; revisit after a pilot |
| DEC-11 | Progress reset and export | Offer, or not | Offer both, with confirmation |
| DEC-12 | Real-world case studies and sourced values | Which structures; sourcing standard | Choose during phase 4; every factual claim and empirical value cited in the content file |
| DEC-13 | Which code combinations to illustrate | EN 1990 and ASCE 7 examples, labelled illustrative, or none | Both, labelled as illustrative and edition-dependent |
| DEC-14 | Audience default | Is Guided the default for everyone, with Technical opt-in (current behaviour)? | Keep |
| DEC-15 | Pilot learners | Who validates the MVP path (maintainer only, or novice testers)? | At least one real novice walkthrough before phase 4 |

---

## Appendix A — Quality review of this blueprint

The checklist requested, applied honestly. Corrections made during drafting are listed first.

**Corrections made before finalising:**

1. **The DSM was moved after materials.** The initial framework placed it before stiffness (§4.1).
2. **Load cases, combinations, self-weight and settlements were moved into design, after K10.** Settlement behaviour depends on determinacy, which needs the stiffness method.
3. **The orientation domain and the O2 placement check were added.** Arithmetic and powers of ten were otherwise assumed.
4. **Unit conversion of squared and fourth-power units became an MVP objective (F1).** It is the most likely source of large numerical errors in TrussLab input.
5. **The static-versus-dynamic distinction was made explicit (F7)**, together with the quasi-static assumption.
6. **A notation policy was added (§8.5).** TrussLab's symbols collide with physics conventions (N, M, K, k, R, r, `fy`).
7. **A dedicated synthesis unit (D7) was added for λ, γ, code factors and FoS.** It includes the double-counting trap, which the existing app permits silently.
8. **The roller contradiction (E2) and the indeterminate-reactions statement (E3) were treated as accuracy defects to fix first (phase 1)**, rather than carried into new content.
9. **The totals were recounted mechanically from the document itself**: 76 units, 49 experiments, 37 MVP units. The first draft overstated the units by one and understated the experiments by eight.

**Checklist:**

| Question | Assessment |
|---|---|
| Can someone with no physics background begin? | Yes. O2 → F1 → F3 → F5 needs only arithmetic, and O2 teaches the arithmetic it needs. Residual risk: reading level and pacing are untested; DEC-15 requires a real novice walkthrough |
| Are prerequisites explained? | Yes. Every unit has hard and soft prerequisites (§5.3), the graph is to be validated mechanically, and glossary linking enforces term order |
| Is the transition from physics to structures logical? | Yes. F7 (equilibrium) → M5 and M9 (particle and rigid body) → S4 (axial force) → A1 (joints as particles). Each structural idea rests on a named physics idea |
| Are mathematical foundations included? | Yes, integrated (§4.11). Calculus is optional; matrices are taught in K2–K3 just before they are needed |
| Are definitions accurate? | The exemplar entries and equation card were written to the precision required. All final content still needs the accuracy review defined in phase 0. Values quoted (E of steel, aluminium and timber; g; combination examples) match TrussLab's presets or are labelled illustrative |
| Are static and dynamic concepts distinguished? | Yes (F7, S2, F9 note). TrussLab's quasi-static assumption is stated |
| Are teaching methods appropriate per topic? | Eight archetypes are mapped to units (§6.3). The literature cited is used for its well-established principles; specific effect sizes are not claimed |
| Are the activities meaningful? | Each experiment has a stated conclusion tied to a unit objective. Low-value ideas (power, momentum simulations) were excluded |
| Does it build on existing TrussLab? | Yes: 27 of the 49 experiments use existing capabilities (12 as they are, 15 with a new guided activity or view); all education.js functions are retained; the six lessons map into units (§11.7) |
| Does the roadmap avoid unnecessary complexity? | Four small DOM-free modules and one storage key; no plugin system, content management system, build step or engine change |
| Are advanced topics gated by foundations? | Yes: K needs A3 and B5; D8 and D11 need K; the capstone needs D7 |

**Known limitations of this blueprint:**

- Unit sizes, durations and the count of about 150 concepts are estimates. The concept list itself is defined when units are written (phase 0 or 2).
- Mastery thresholds are untested assumptions (DEC-10).
- The accessibility of new simulations (keyboard control of sliders and arrows, screen-reader descriptions of diagrams) is required but not yet designed.
- No content has been written and no learner has used any of this. The blueprint is a plan, and its claims about learning effectiveness rest on general research findings, not on TrussLab data.
- The illustrative code combinations (EN 1990, ASCE 7) must be checked against the current editions by the content author before publication.

### A.2 Phase 0 consistency review (revision 2)

**Mechanical checks**, run with a script outside the repository on this document:

- 76 units parsed, all in the §5.3 table, with no unknown references;
- the prerequisite graph (hard and soft) is acyclic;
- the 37-unit MVP set is closed under hard prerequisites;
- tier counts are 37/27/7/5;
- 49 experiments, all references resolving;
- all 20 ★★★ experiments are attached to MVP units.

The roadmap's coverage table lists each of the 76 units exactly once and all 49 experiments.

**Discrepancies found and resolved:**

1. **Inline prerequisites.** Six inline "Requires" lines (F6, M9, S3, S8, A6, D10) omitted soft prerequisites listed in §5.3, and two (F7, B9) wrote soft prerequisites as hard. All were aligned with §5.3, now declared authoritative.
2. **Script order (§11.3).** It placed the glossary before the registry; corrected.
3. **Progress size estimate (§11.5).** Revised from under 100 KB to about 140 KB, with a test limit.
4. **Novice walkthrough (§13).** Phase 3's exit allowed the maintainer to stand in for a novice, contradicting DEC-15; marked superseded.
5. **DEC-05.** The first-version recommendation (load into the user's model) contradicted DEC-05; superseded by the sandbox design (§11.4).
6. **Phase 2 and DEC-11.** Phase 2 listed DEC-11 as a dependency, although DEC-11 is outstanding; removed (conditional milestone C1).
7. **F-X8.** It served both F1 and B2 but needs stress (B2) for its second half; split into two stages without changing its ID.
8. **The λ rename (DEC-09).** It was scheduled in Phase 6, but is a terminology fix needed early; moved to milestone 1.3.
9. **Identifier collisions.**
   - Archetype IDs A1–A8 collided with the hand-analysis unit IDs; renamed T1–T8.
   - The proposal IDs were named SP1–SP10 so as not to collide with principles P1–P12.
   - The collision between decision IDs D1–D15 and design-unit IDs D1–D14 was outstanding at revision 2; resolved in revision 4 by renaming the decisions DEC-01–DEC-15 (§14.5).

**Advisory reviews:**

- **Regression auditor:** 0 Critical, 0 High, 4 Medium, 4 Low and 2 Informational findings. All were verified against the files and corrected in the three documents:
  - an unmeetable grep in milestone 1.1;
  - legacy-retirement files, tests and review not named in 3.7 and 3.8;
  - v1 read-failure rules for the merge;
  - the DEC-04 gating contradiction;
  - acceptance criteria without mutation proof;
  - SP9 timing and the unit-count wording;
  - milestone 3.9 depending on a non-existent export;
  - the Phase 0 `git status` criterion;
  - the `window.TrussLab` invariant.
- **Engineering reviewer** (resumed after an API usage limit): 2 High, 5 Medium, 3 Low and 1 Informational findings. All were verified (the High ones against the solver's determinacy output and `script.js`) and corrected:
  - the static-determinacy rule (a determinate A-frame and cantilever have r = 4);
  - sandbox panels holding stale model objects (invariant I10, extra per-context fields);
  - the `symmetric-pair` definition;
  - the settlement and thermal statements;
  - mastery and completion rules (sitting, per-concept required level, legacy and v1 completion);
  - review dates counted from the last review;
  - tolerance at zero answers;
  - legacy concepts and the uniqueness check;
  - example code against the result contract, with K fixed to 1;
  - preservation of unknown v2 fields;
  - a diagram edge.

### A.3 Final Phase 0 review (revision 3, 2026-12-02)

**Repository state:** `main` at `802901b` (Rev 11), clean working tree at the start. Only the three documents in `docs/education/` were changed. No application code, test, skill, agent, hook or configuration was changed.

**Solver probes** were run with JavaScriptCore against the real `fea-core.js` and `model.js`, from scripts outside the repository. "None" means a maximum |N| at round-off level (≤ 1e-9 N).

| Case | r | Degree | Settlement | Max \|N\| |
|---|---|---|---|---|
| Settlement example, loads removed | 4 | 1 | middle support −10 mm (the example) | 94.3 kN |
| Same | 4 | 1 | all three supports −10 mm (translation) | none |
| Same | 4 | 1 | dy = θ·x at every support (small tilt) | none |
| Same | 4 | 1 | end roller −10 mm | 47.2 kN |
| A-frame (two pins) | 4 | 0 | right pin +10 mm in x (feet spread) | none |
| A-frame | 4 | 0 | right pin −10 mm | none |
| Triangle, pin and roller | 3 | 0 | roller −10 mm | none |
| Square with both diagonals, pin and roller | 3 | 1 | roller −10 mm | none |
| Triangle on two pins | 4 | 1 | right pin −10 mm (a small rotation) | none |
| Triangle on two pins | 4 | 1 | right pin +10 mm in x | 500 kN |
| Three-hinged truss, internally redundant half, two pins (`hinged.js` geometry; an earlier attempt in `settle.js` case 6 placed a node on a straight line and was rightly reported unstable) | 4 | 1 | right pin +10 mm in x, or −10 mm | none (reactions under a crown load agree with three-hinged statics: 5 kN each way) |
| Cantilever example, loads removed | 4 | 0 | top pin +5 mm in x | none |
| Two triangles on three parallel rollers | 3 | 0 | — | unstable (`ok: false`) |
| All nine examples | | | | r and degree as listed in architecture §12.1 (Pratt, Howe, Warren, Fink, inclined: r = 3, degree 0; A-frame, cantilever: r = 4, degree 0; settlement: r = 4, degree 1; mechanism: degree −1, unstable) |

These results confirm §4.12. In particular, "r > 3 and a non-rigid pattern" is not sufficient by itself (the three-hinged truss), and r > 3 does not imply external indeterminacy (the A-frame and cantilever).

**Evidence that remains outside the automated suites:**

- The only *isolated* settlement tests are the determinate ones (`test/fea-core.test.js` "Determinate settlement", and the A-frame differential settlement in `test/design.test.js`). The settlement example's combined result (loads plus the −10 mm settlement) is pinned by the examples baseline, and it is sized in `test/design.test.js`.
- The externally redundant cases are probe results here.
- Milestone 5.3 makes them permanent tests.

**Mechanical document checks**, rerun after the revision with a script outside the repository:

- 76 units, each in §5.3, with tiers 37/27/7/5;
- the prerequisite graph is acyclic (hard and soft);
- the MVP set is closed under hard prerequisites;
- 49 experiments, all referenced IDs resolve, and all 20 ★★★ experiments are attached to MVP units;
- the roadmap coverage tables list the 76 units and 49 experiments, with Phase 3 equal to the MVP set;
- every inline "Requires" line now matches §5.3. Revision 2 had left four lines inconsistent: M6, B2, B5 and the form of D14.

**Independent review (advisory, at the maintainer's request).** Both project agents ran on the bundle `.claude/work/reviews/20261202-183753`: the diff, the criteria, and a fresh `check.sh` run in which all suites pass. The browser smoke test was not run, because no page-loaded file changed. Each finding below was verified against the files before it was corrected.

- **Engineering reviewer: 0 Critical, 0 High, 0 Medium, 3 Low, 3 Informational.** The reviewer confirmed the algebra of §4.12 (external = r − 3 − c) and the determinacy values of all nine examples. Corrected:
  - A4 wrongly said the reactions shown "come from" statics; they are always the solver's;
  - the two-pin example now states that the pins are level;
  - "proportional to stiffness" now applies only to uniform scaling;
  - the coverage sentence above was made precise (it understated the existing tests);
  - the D10 and capstone phone route is now stated to be exact only for determinate models without self-weight;
  - the unstable `settle.js` case 6 is now noted.
- **Regression auditor: 0 Critical, 0 High, 5 Medium, 3 Low, 1 Informational.** Corrected:
  - what "Mark as complete" records between 2.6 and 2.8, and who defines the legacy sitting (architecture §9.7; roadmap 2.6);
  - legacy units could not be completed on phones, because four of the five challenges edit the model. A challenge is now additional evidence and no longer a completion requirement (SP7 applied to legacy units);
  - the superseded lifecycle table is now marked as not normative;
  - the registry query, adapter calls and stub term that VS1, VS3 and VS8 need are now specified;
  - the DEC-07 interpretation for the 2.5–2.6 window is recorded in §11.5 and the persistence test row, and flagged for confirmation;
  - the double definition of `covers` was resolved;
  - the reload and pending-edit tests were made able to fail;
  - gate 1 now names fallbacks, and the sandbox key now stays bounded for parameter ranges;
  - this record was completed.

  No finding was rejected. No finding needs a decision beyond those listed in §14.3, §14.5 and the DEC-07 interpretation in §11.5.

*(Revision 4: A.3 was moved here from after Appendix B, where it had been appended out of order.)*

### A.4 Phase 0 completion (revision 4, 2026-12-02)

**Repository state:** `main` at `802901b` (Rev 11). At the start, the working tree held the three documents with the uncommitted revision 3 work and no other change. Revision 4 changed only the four documents in `docs/education/`, and created `content-authoring-standard.md`. No commit was made.

**Mechanical checks** (a script outside the repository, run after the final corrections):

- 76 units, every inline "Requires"/"Recommended" line equal to §5.3 (A4 now recommends A3);
- tiers 37/27/7/5, with the MVP closed under hard prerequisites;
- the graph is acyclic;
- 49 experiments;
- the roadmap covers the 76 units and 49 experiments, and Phase 3 equals the MVP set;
- no decision is still written D1–D15 except in marked history;
- no typographic `‖`, `│` or `┃` remains;
- every Markdown table has consistent columns.

**Independent review** (one authorised pass; bundle `.claude/work/reviews/20261202-210326`, documentation only, no tests run by design). Every finding was checked against the text before it was corrected. No second round was run.

- **Engineering reviewer: 0 Critical, 0 High, 2 Medium, 8 Low, 2 Informational.** It confirmed that the MVP capstone is solvable with MVP concepts (the Pratt example has r = 3, degree 0 and no self-weight case), that §4.12 and the notation fixes hold, and that nothing contradicts `CLAUDE.md`. Corrected:
  - **E1 (Medium, pre-existing):** D-X2 said λ = 1/SF_min; it is λ = SF_min.
  - **E2 (Medium):** split-tier extension concepts had no sitting. They now have `extension.check` and an `extension-check` sitting kind, and a lint keeps `uses` off extensions that are not ready.
  - **E3:** a missing comma in the S6 example.
  - **E4:** the M4 interpretation now describes components as projections, not shares.
  - **E5:** signatures are matched only after an incorrect verdict, and 45° was removed from the generator.
  - **E6:** the blueprint's required level and test-out wording were aligned with the architecture.
  - **E7:** inequalities are now introduced in B10, A4's MVP scope is limited to the `staticDeterminacy` cases, and S-X5's settlement stage moved to 5.3. The crosswalk is now checked in both directions.
  - **E8:** the critical-path diagram's B branch matches §5.3.
  - **E9:** the capstone's four members are chosen to include the governing one.
  - **E10:** no feedback or retries inside a check sitting; options shuffled per slot seed. The residual risk for fixed items is accepted and stated.
  - **E11:** this appendix.
  - **E12:** a checklist line for re-verifying text copied from the blueprint.
- **Regression auditor: 0 Critical, 0 High, 2 Medium, 3 Low, 2 Informational.** It confirmed the counts, the statuses, the retirement milestones, that DEC-04 and DEC-11 are not dependencies, the script order, and that every cross-reference resolves. Corrected:
  - **R1 (Medium):** sitting evaluation now reads per-slot verdicts stored in the sitting, not the trimmed attempt lists.
  - **R2 (Medium):** the size budget was recomputed from the record shapes, to ≈ 340 KB, with a test limit of 512 KB.
  - **R3:** a stale "outstanding" line about the ID collision.
  - **R4:** the §10.2 example now matches its schema (the id is the key; the example is marked as an excerpt).
  - **R5:** the v1 merge never downgrades an evidence-based status.
  - **R6:** sitting numbers cannot be reissued, and the concurrent-tab behaviour is stated.
  - **R7:** code line numbers are dated, with the function names as the reference.

No finding was rejected. None needs a new maintainer decision: the corrections use the approved decisions and proposals, or are editorial.

---

## Appendix B — Sources consulted in the repository

`README.md`; `CLAUDE.md` (working copy); `.claude/skills/trusslab-architecture/SKILL.md`; `.claude/skills/trusslab-engineering-rules/SKILL.md` and `references/design-conventions.md`, `references/analysis-math.md`; `.claude/skills/trusslab-ui-design/SKILL.md`; `education.js` (complete); `lessons.js` (complete); `design.js` (complete); `model.js` (load cases, self-weight, combinations, examples, `toAnalysisInput`); `fea-core.js` (complete); `script.js` §19 (Learn workspace) and §20 (Design workspace); `test/education.test.js`, `test/lessons.test.js`, `test/design.test.js` (scope); `docs/development/progress.md`; `docs/design/tokens.md` (header).

The verification during this investigation consisted of:

- headless suites: education 157/157, lessons 58/58 and design 61/61 passing (jsc);
- the browser smoke test passing in headless Chrome (314 passed, 1 expected skip);
- probe scripts (outside the repository) that:
  - ran every lesson's worked example on its model;
  - ran the method-of-joints sequence on every example (finding E3);
  - checked the zero-force rule coverage on every example (finding E6).
