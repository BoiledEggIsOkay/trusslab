# TrussLab Education Roadmap

*Phase 0 planning document. Written 2026-11-30 against `main` at `3791c09`. It sequences the work described in `educational-blueprint.md` (what is taught) and `educational-architecture.md` (how it is built). **Writing this roadmap authorises nothing.** Every milestone below starts only when the maintainer approves its plan under `trusslab-milestone-workflow` (inspect → plan with acceptance criteria → implement → test → review → report → stop). No dates are given.*

*Revision 3 (final Phase 0 review, 2026-12-02, against `main` at `802901b`, Rev 11, clean working tree). Changes made:*

- *Gate 1 now admits Provisional decisions. DEC-10 is Provisional, and 2.4 depends on it.*
- *Milestone 1.1 uses the corrected determinacy classification.*
- *Phase 2 is validated against the O1/O2/F1 vertical slice through checks VS1–VS10.*
- *2.5–2.8 carry the legacy-evidence, sandbox-lifecycle and phone checks.*
- *DEC-04 has an explicit fallback.*
- *The settlement statements in 5.3 and 6.5 were corrected.*
- *SP11 was added.*

*Revision 4 (Phase 0 completion, 2026-12-02, against `main` at `802901b`). Changes made:*

- *Decisions were renamed `DEC-01` … `DEC-15`; unit IDs are unchanged.*
- *SP1–SP11 are approved.*
- *Phase 0 gained its exit criteria and a fourth document, `content-authoring-standard.md` (§2).*
- *The split-tier units are scheduled in full (§11.4).*
- *A3 is a soft prerequisite of A4 (3.6).*
- *The MVP capstone uses MVP concepts only (3.8).*
- *Milestones 2.4–2.6 carry the assessment sittings and dependent-unit evidence.*

## 0. Rules that apply to every milestone

**Identifier conventions** (blueprint §14.1):

- maintainer decisions are `DEC-01` … `DEC-15`;
- curriculum units keep their stable IDs, so D1–D14 are always the units of the loads, safety and design domain;
- SP1–SP11 are the Phase 0 proposals, all approved;
- T1–T8 are the lesson archetypes.

### 0.1 Gates

1. **Dependencies first.** A milestone starts only when every listed prerequisite milestone is committed and every decision it depends on is **Adopted** or **Provisional** in the blueprint's register (§14). *(Revision 3: the earlier text required Adopted only, which would have blocked 2.4: it depends on DEC-10, which is Provisional by the maintainer's decision.)* Building on the existing architecture needs no new decision. For DEC-04, this means milestone 2.8 may proceed with option A (the Learn UI stays in `script.js` §19). Only the creation of `learn-ui.js` (option C) waits for DEC-04. SP1–SP11 are approved (revision 4), so no milestone waits for a proposal. A milestone that depends on an **Outstanding** decision waits, unless its plan in this roadmap gives an explicit fallback, in which case it proceeds with the fallback. The fallbacks are:
   - DEC-04 (outstanding): 2.8 proceeds with option A. `learn-ui.js` is created only after explicit approval of option C;
   - DEC-11 (outstanding): nothing is built; no milestone except C1 depends on it, and 3.9 uses a manual progress extraction;
   - SP11 (approved): a milestone that cannot implement parameter controls safely presents only the initial experiment state, and every unit stays completable (SP7).

   *(Revision 3: added after the regression review. Revision 4: proposals approved; DEC-11 listed.)*
2. **Scope discipline.** One milestone, one purpose. Problems found outside the scope go under "Found, not fixed" in the report.
3. **Stable IDs.** Unit, concept, item, experiment and term IDs from the blueprint and the content files are never reused or renumbered. A change of meaning creates a new ID and retires the old one with `supersededBy`.
4. **Prerequisite consistency.** A unit becomes `ready` only when every hard prerequisite is `ready`, or is a legacy unit that covers it (SP3). The content lint enforces this.
5. **The engineering scope is fixed.** There are no beam or frame analysis, structural dynamics, 3D, nonlinear analysis, code-compliant design, AI tutor, grading of written reasoning or gamification (`CLAUDE.md`, "Not planned"). Motion content is limited by DEC-01.
6. **The engine is untouched.** `fea-core.js` does not change in any milestone here. Every milestone's acceptance includes `git diff --stat -- fea-core.js` being empty.
7. **Novice gate (DEC-15).** Phase 4 does not start until milestone 3.9 (the novice walkthrough of the MVP path) is complete and its blocking findings are fixed.
8. **Stop after each milestone** and wait for review (milestone workflow §10). An approved `/trusslab-autonomous-task` may chain *approved* milestones within its caps.

### 0.2 Independent review policy (`trusslab-review`)

| Change type | Engineering reviewer | Regression auditor |
|---|---|---|
| New or changed DOM-free logic that computes, checks or stores (curriculum, physics, assessment, mastery, persistence, education extensions) | required | required |
| Page code, storage, the smoke test, `index.html` script tags | when it presents engineering results | required |
| Content batches (units, items, glossary, equation cards) | required (accuracy and engineering rules) | required if page code or tests changed, otherwise optional |
| Any milestone that retires a legacy lesson (3.6, 3.7, 3.8, 5.2) | required | **required** (lesson tests, smoke scenario and contract wording change) |
| Documentation only | not run (skill rule; the report says so) | not run |

A milestone is not complete while a confirmed Critical or High finding is unresolved.

### 0.3 Standard checks referenced below

| Code | Check | Expected result |
|---|---|---|
| **HC** | `.claude/skills/trusslab-testing/scripts/check.sh` | Exits 0. Every suite prints `N passed, 0 failed`. Existing counts are unchanged except as the milestone states |
| **BC** | `python3 -I .claude/skills/trusslab-testing/scripts/browser_check.py` | `normal: PASS` and `selftest: PASS` (exactly the deliberate failure) |
| **FE** | `git diff --stat -- fea-core.js test/fixtures/examples-baseline.js` | Empty |
| **SR** | Curriculum seal report (from 2.1 on), headless and in smoke mode | 0 errors |
| **DC** | Double-click `index.html` from Finder (`docs/development/local-testing.md`) | Styled page, IBM Plex fonts, no console errors. Manual; reported only if performed |
| **XB** | Manual `?smoke` in Safari and Firefox | PASS. Manual; reported only if performed, otherwise listed as unverified |

### 0.4 Content-batch standard (CB)

Phase 3–7 milestones that add curriculum units follow this standard in addition to their specific fields. **Work:**

- full unit records (`status: 'ready'`);
- the concepts, misconceptions, glossary terms and equation cards they introduce;
- items (`content-authoring-standard.md` §G; architecture §9.1);
- experiments listed;
- `TrussPhysics` or `TrussEducation` functions they need, with tests;
- sources (DEC-12) and illustrative-code labelling (DEC-13) where relevant.

**Tests:** HC (curriculum lint covers every new record; new physics and education functions have closed-form tests); BC when page code or experiments changed; the smoke scenario of the batch's flagship unit.

**Review:** engineering reviewer (accuracy against `trusslab-engineering-rules`); regression auditor when page code or tests changed.

**Acceptance:**

- HC, SR, FE;
- every new unit passes the review procedure of `content-authoring-standard.md` §K, with `review.engineering` and `review.maintainer` set;
- the unit count of status `ready` equals the plan;
- every hard prerequisite of every new unit is `ready` or covered by a legacy unit.

**Exclusions:** no units outside the batch, no infrastructure changes beyond the functions the batch needs, and no changes to thresholds (DEC-10).

---

## 1. Phase overview

```mermaid
graph LR
  P0[Phase 0 Standards & decisions] --> P1[Phase 1 Fix & prepare]
  P1 --> P2[Phase 2 Minimal infrastructure]
  P2 --> P3[Phase 3 MVP beginner path]
  P3 -->|3.9 novice gate| P4[Phase 4 Core structural depth]
  P4 --> P5[Phase 5 Stiffness method]
  P5 --> P6[Phase 6 Loads, safety & design]
  P3 --> P7[Phase 7 Enrichment & tuning]
  P6 --> P7
```

| Phase | Milestones | Delivers |
|---|---|---|
| 0 | 0.1 | This specification (four documents: blueprint, architecture, roadmap, content-authoring standard) |
| 1 | 1.1–1.4 | Accuracy fixes to existing education; λ wording; documentation |
| 2 | 2.1–2.8 | Registry, glossary, physics core, assessment, progress v2, legacy units, sandbox, Learn shell |
| 3 | 3.1–3.9 | 37 MVP units, in a vertical slice and 7 batches, then the novice gate |
| 4 | 4.1–4.5 | 12 core units of structural depth; the comparison environment; case-study selection |
| 5 | 5.1–5.3 | 11 units of the stiffness method (K1–K11) |
| 6 | 6.1–6.6 | 11 units of loads, safety and design |
| 7 | 7.1–7.2 | 5 enrichment units (F9, S9, B12, K12, D13); threshold tuning |
| — | C1, C2 | Conditional on the outstanding decisions DEC-11 and DEC-04 |

Total units: 37 (Phase 3) + 12 (Phase 4) + 11 (Phase 5) + 11 (Phase 6) + 5 (Phase 7) = **76** (coverage table §11).

---

## 2. Phase 0 — Standards and decisions

### 0.1 Educational standards and decision register (this task)

1. **Purpose:** turn the blueprint into an implementable specification without architectural reinterpretation, so that a new session can start Phase 1 from the documents alone.
2. **Scope:**
   - `educational-blueprint.md` (curriculum, decision register, consistency fixes);
   - `educational-architecture.md` (software design and schemas);
   - this roadmap;
   - `content-authoring-standard.md` (new in revision 4).
3. **Prerequisites:** the blueprint (done).
4. **Affected files:** the four documents in `docs/education/` only.
5. **Work:**
   - reinvestigate the code;
   - record the maintainer's decisions DEC-01–DEC-15 and approve SP1–SP11;
   - specify the architecture and the schemas;
   - plan the milestones;
   - write the authoring standard;
   - run the consistency checks.
6. **Engineering risks:** a specification that contradicts the code or the engineering rules (mitigated by measured code facts and the reviewer agents' review).
7. **Tests:** none (documentation). Mechanical consistency checks of the documents (units, experiments, prerequisites, coverage, decision statuses) were run with scripts outside the repository. They are not reproducible from the repository until milestone 2.1 turns them into the permanent curriculum lint. The regression auditor independently recounted the units and experiments in revisions 2 and 3.
8. **Review:** the two reviewer agents, at the maintainer's request (the review skill would otherwise skip a documentation-only change). Revision 4 had one authorised final review pass, whose findings were fixed once without a further round (blueprint Appendix A.4).
9. **Exit criteria.** Phase 0 is complete only when all twelve hold. Status at the end of revision 4:

   | # | Criterion | Where it is met |
   |---|---|---|
   | 1 | The curriculum and educational direction are documented | Blueprint §2, §4, §6, §12 |
   | 2 | All 76 units and 49 experiments remain accounted for | Blueprint §4, §7; coverage tables §11.1, §11.2 |
   | 3 | The 37-unit MVP path is clear and closed under its hard prerequisites | Blueprint §4.10b, §5.2, §5.3; §11.1 (Phase 3 = the MVP set) |
   | 4 | The architectural schemas are detailed enough to implement | Architecture §4.2, §6.1, §6.2, §6.5, §8.3, §9.1, §9.4, §10.2 |
   | 5 | The assessment sitting and evidence-attribution rules are defined | Architecture §9.4; blueprint §10.1, §10.2 |
   | 6 | The legacy migration and retirement rules are consistent | Blueprint §11.5, §11.7; architecture §4.2 (legacy record), §9.4.4, §9.7, §10.4; §11.3 here |
   | 7 | The prerequisite graph and the split-tier roadmap agree | Blueprint §5.3; §11.4 here |
   | 8 | SP1–SP11 have approved status | Blueprint §14.3; architecture §13 |
   | 9 | The outstanding (DEC-04, DEC-11) and provisional (DEC-10) decisions keep their status, and neither outstanding decision is an implementation dependency | Blueprint §14.2; gate 1 |
   | 10 | The content-authoring standard exists | `content-authoring-standard.md` |
   | 11 | The engineering accuracy-review procedure is defined | Authoring standard §K; CB (§0.4) |
   | 12 | All four documents cross-reference one another consistently | Each document's opening section; blueprint Appendix A.4 |

10. **Exclusions:** no application code, tests, skills, `CLAUDE.md`, agents, hooks or configuration. The `git status` at the start of revision 4 showed only the three earlier documents modified (uncommitted revision 3 work), and no other file.

**Completing Phase 0 authorises no implementation.** Phase 1 and Phase 2 milestones each still need their own plan and approval under `trusslab-milestone-workflow`, and the maintainer's approval of these documents.

---

## 3. Phase 1 — Fix and prepare

### 1.1 Accuracy fixes in existing lessons and activities (E2, E3, E7)

1. **Purpose:** remove three verified inaccuracies before any restructuring.
2. **Scope:**
   - **E2:** lesson 3 says a roller "can only push"; TrussLab's restraints are two-way.
   - **E3:** the method-of-joints panel says reactions follow from whole-truss equilibrium; false for externally indeterminate trusses (the settlement example).
   - **E7:** lesson 4's quiz on doubling A needs the qualifier "without self-weight".
3. **Prerequisites:** Phase 0 approved.
4. **Affected files:**
   - `lessons.js` (lesson 3 and lesson 4 text);
   - `education.js` (`staticDeterminacy`);
   - `script.js` §19 (joints reaction text, using it);
   - `test/lessons.test.js`, `test/education.test.js`, `test/browser-smoke.js` (only if the joints scenario reads that text; it does not today).
5. **Work:**
   - Rewrite the lesson 3 roller sentence: a roller restrains one direction; in TrussLab the restraint works both ways; check the reaction's sign for lift-off.
   - Add `TrussEducation.staticDeterminacy(result)` (architecture §2.6, revision 3), which returns `reactionsFrom`:
     - stable with r = 3: `'whole-truss'`;
     - stable with degree 0 and r > 3: `'statics'` (joint equations needed as well);
     - stable with degree > 0 and r > 3: `'stiffness'`;
     - unstable: not applicable.

     It also returns `forcesFromStatics = (degree === 0)`.
   - The joints panel states which applies. In the `'stiffness'` case it says that the reactions shown come from the stiffness solution, and that statics alone determines them only where internal hinges supply extra equations. It never says that statics *cannot* find them (blueprint §4.12, item 6).
   - Add the E7 qualifier.
6. **Engineering risks:**
   - The rule must use the solver's `result.determinacy` (degree and r, active nodes only), and must not be applied to an unstable result.
   - A rule based on r alone misclassifies determinate trusses with four restraints (A-frame, cantilever).
   - A rule based on r and the degree cannot separate external from internal indeterminacy when r > 3 (it would need c, blueprint §4.12), so its wording must not claim to.
7. **Tests:**
   - regression tests written first and seen failing (testing skill);
   - `staticDeterminacy` on all nine examples:
     - settlement example (r = 4, degree 1): `'stiffness'`;
     - A-frame and cantilever (r = 4, degree 0): `'statics'`;
     - Pratt, Howe, Warren, Fink and inclined (r = 3, degree 0): `'whole-truss'`;
     - mechanism: not applicable;
   - two synthetic trusses (architecture §12.1):
     - a square with both diagonals on a pin and a roller: `'whole-truss'`, `forcesFromStatics: false`;
     - a three-hinged truss with an internally redundant half: `'stiffness'`, with a reason that does not deny a statics solution;
   - a text check that lesson 3 no longer contains "so it can only push across that surface" (the correct member sentence in lesson 2, "Each member can only push or pull along its own line", `lessons.js:104`, must stay);
   - HC, BC.
8. **Review:** engineering reviewer; regression auditor.
9. **Acceptance:** HC with the new checks; BC; FE; `grep -n "so it can only push across that surface" lessons.js` returns nothing and `lessons.js` still contains "can only push or pull along its own line"; on the settlement example the joints panel text says the reactions come from the stiffness solution (smoke check or manual screenshot).
10. **Exclusions:** no new lessons, no restructuring, no zero-force changes (1.2), no λ wording (1.3).

### 1.2 Zero-force explanations beyond the joint rules (E6)

1. **Purpose:** explain zero-force members that are zero because of the loading (for example symmetry), not a joint rule.
2. **Scope:** `TrussEducation.zeroForceReason(model, result, k)` with the types `two-members`, `collinear-pair`, `load-specific`, `symmetric-pair` (only where exact) and `none`; prediction feedback uses it.
3. **Prerequisites:** 1.1.
4. **Affected files:** `education.js`, `script.js` §19 (prediction feedback text), `test/education.test.js`.
5. **Work:** implement the classifier. Define `symmetric-pair` strictly (architecture §2.6):
   - the truss is stable with degree 0;
   - geometry, sections and loads are mirror-symmetric about a vertical line;
   - the solver's reactions are mirror-symmetric (restraint types may differ, as the Warren example's pin and roller do, when the horizontal reaction is zero);
   - the member and its mirror partner meet at an unloaded joint on the axis;
   - the solver classifies both as zero.

   *(The first text required symmetric supports, which contradicted its own Warren test case.)* Otherwise use `load-specific` ("zero under this loading; it carries force under other loads"), never an invented rule.
6. **Engineering risks:** stating a symmetry argument that does not hold (rounding; asymmetric reactions; indeterminate trusses, where symmetry of the result also needs symmetric stiffness and restraints); the tolerance for geometric symmetry must be relative to model size and documented.
7. **Tests:** the Warren example (members M14 and M15 become `symmetric-pair`); the Pratt and cantilever examples keep their joint rules; an asymmetric variant of the Warren example gives `load-specific` or `none`; mutation check; HC; BC.
8. **Review:** engineering reviewer; regression auditor.
9. **Acceptance:** HC; BC; FE; every `zeroForceReason` result on the nine examples agrees with the solver's zero classification.
10. **Exclusions:** no new prediction exercises; no change to `zeroForceRule` (kept for compatibility).

### 1.3 "Load multiplier (λ)" terminology (DEC-09)

1. **Purpose:** stop calling λ a "load factor", which design codes use for γ-type factors.
2. **Scope:** user-visible text and documentation only; internal identifiers (`loadFactor`, `#rngLoadFactor`, `#numLoadFactor`) stay.
3. **Prerequisites:** Phase 0 approved. Independent of 1.1 and 1.2.
4. **Affected files:**
   - `index.html` (5 occurrences found 2026-11-30);
   - `script.js` (5);
   - `README.md` (2);
   - `model.js` (1, in a comment);
   - `.claude/skills/trusslab-architecture/SKILL.md`, `.claude/skills/trusslab-engineering-rules/SKILL.md`, `references/analysis-math.md` (1 each; skill edits need explicit approval in this milestone's plan, SP10).
5. **Work:** replace the wording. Keep the λ notice's contract phrase "scales nodal loads and prescribed support settlements alike" exactly. Check the smoke contract list in `trusslab-ui-design`.
6. **Engineering risks:** none to calculations. Risk of breaking the smoke contract; `browser-smoke.js` contains no "load factor" wording today.
7. **Tests:** HC; BC; `grep -rni "load factor" index.html script.js README.md` returns nothing.
8. **Review:** regression auditor.
9. **Acceptance:** HC, BC, FE; the grep above is empty; the λ notice is still found by the smoke test.
10. **Exclusions:** no renaming of identifiers, settings keys or file-format fields (`loadFactor` in reports stays; README documents it).

### 1.4 Educational documentation corrections (E12 and drift)

1. **Purpose:** make the documentation match the code.
2. **Scope:**
   - the `lessons.js` header comment (claims challenges on mass and deflection);
   - the statement in `docs/development/progress.md` that nothing was committed (it was committed as Rev 10);
   - the README Learn section, checked against current behaviour.
3. **Prerequisites:** none.
4. **Affected files:** `lessons.js` (comment only), `docs/development/progress.md`, `README.md`.
5. **Work:** correct the text.
6. **Engineering risks:** none.
7. **Tests:** HC (syntax).
8. **Review:** none (documentation only; the report says so).
9. **Acceptance:** HC; `git diff` shows only comment and documentation lines.
10. **Exclusions:** `CLAUDE.md` (the maintainer's uncommitted edits are left alone). *(Revision 3: those edits were committed in `802901b`; `CLAUDE.md` stays outside this milestone.)*

---

## 4. Phase 2 — Minimal educational infrastructure

Phase 2 builds on these approved proposals (all approved in revision 4):

- **SP1** (files and globals) and **SP8** (as revised: drafts hidden) for 2.1;
- **SP9** for 2.2;
- **SP2** for 2.4 and 2.5;
- **SP3** for 2.6;
- **SP4–SP6** and **SP11** for 2.7;
- **SP7** for 2.4 (item schema) and 2.8.

**DEC-04** (outstanding) matters only if 2.8 is to create `learn-ui.js`. Option A needs no decision (gate 1). **DEC-11** (outstanding) is not needed by any Phase 2 milestone. **DEC-10** (provisional) is used by 2.4 as configurable values. *(Revision 3: SP8 moved to 2.1, because the prototype slice records are `draft` from 2.1; SP11 was added.)*

### Vertical-slice validation (revision 3)

Phase 2 is validated against the intended O1, O2 and F1 experience, not built in isolation.

- From 2.1, the orientation and physics-foundations content files carry **prototype `draft` records** for O1, O2 and F1 (architecture §12.4). These records:
  - use the real schema, ids, prerequisites, concepts, terms, one equation card, the F-X8 stage 1 experiment, a prediction, a few items and an O2 test-out;
  - have placeholder prose and no accuracy review;
  - are hidden from learners (SP8).
- Each milestone extends the prototype only as far as its own infrastructure needs, and passes the checks listed for it:

| Check | Property | Milestone |
|---|---|---|
| VS1 | The registry loads the slice's units and prerequisite relationships | 2.1 |
| VS2 | Content registers through the final content schema (0 seal errors, lint passes) | 2.1 |
| VS3 | Glossary terms link correctly; a premature link fails the lint | 2.2 |
| VS4 | Guided and Technical modes present the same technical content | 2.8 |
| VS5 | An objective assessment evaluates real learner responses (including a unit-error answer) | 2.3, 2.4 |
| VS6 | Evidence updates per-concept progress | 2.4, 2.8 |
| VS7 | Mastery follows the defined rules (threshold, level, test-out, prediction excluded) | 2.4 |
| VS8 | The course interface displays the units (and hides drafts in normal mode) | 2.8 |
| VS9 | Progress survives navigation and a re-read from storage; a real reload is checked manually | 2.5, 2.8 |
| VS10 | One smoke scenario walks the integrated pathway, in normal and phone mode | 2.8 |

Exact checks: architecture §12.4.

- Production content stays in Phase 3. No other unit gets more than its 2.1 outline.
- Phase 2 is complete only when VS1–VS10 pass.

### 2.1 Curriculum registry, content files and lint

1. **Purpose:** represent the curriculum in software and validate it mechanically.
2. **Scope:**
   - `curriculum.js` (`TrussCurriculum`, architecture §2.1, §4);
   - the eight `content/*.js` files holding domain records and **outlines** of all 76 units (`status: 'planned'`: ids, titles, tiers, archetypes, prerequisites; no lesson text). *Maintainer decision E4 (2026-12-07):* taught concept ids are not pre-generated; each content batch adds the concept records it first teaches, so outlines start with `teaches: []` (architecture §4.2);
   - the prototype `draft` records of O1, O2 and F1 (vertical slice; architecture §12.4), as far as the registry needs them;
   - script tags;
   - the lint.
3. **Prerequisites:** Phase 1 complete; SP1 and SP8 (approved).
4. **Affected files:** new `curriculum.js`, `content/*.js` (8), `test/curriculum.test.js`; `index.html` (script tags); `script.js` (`init` calls `seal()`, keeps the report; the adapter exposes it).
5. **Work:** registry, validation, queries; outline data transcribed from the blueprint (§4, §5.3); the wrapper pattern; the missing-module behaviour (architecture §3.3).
6. **Engineering risks:** a transcription error in prerequisites (mitigated by a test comparing the registry graph with a fixture of blueprint §5.3); script-order errors on `file://`.
7. **Tests:**
   - the curriculum suite (registration, duplicates, sealing, queries, the graph checks of architecture §12.1: acyclic, MVP closure, 76 units, tiers 37/27/7/5);
   - HC; BC (the smoke test asserts the seal report has 0 errors); DC.
8. **Review:** both agents.
9. **Acceptance:** HC (new suite passes; existing counts unchanged); BC; FE; SR = 0 errors; VS1, VS2; `units({ learnerVisible: true })` excludes the drafts (headless; there is no learner UI yet); the registry reports 76 units with tier counts 37/27/7/5; the lint is seen to fail on a scratchpad copy with an injected prerequisite cycle and with one MVP unit's hard prerequisite changed to a Core unit.
10. **Exclusions:** no UI change visible to learners (planned units are hidden, SP8); no glossary or assessment; no lesson text.

### 2.2 Glossary, equation cards and notation

1. **Purpose:** the term and equation system, with prerequisite-aware linking.
2. **Scope:** `glossary.js` (`TrussGlossary`); record schemas for terms, equation cards and symbols in the registry; the notation registry (architecture §6.5); `QUANTITY_KINDS`; lint rules.
3. **Prerequisites:** 2.1; SP9 (approved: explicit `[[term]]` markup).
4. **Affected files:** new `glossary.js`, `test/glossary.test.js`; `curriculum.js` (term, equation and symbol registration and validation); `index.html` (script tag).
5. **Work:** parsing, first-occurrence linking, search and filter, equation-card resolution, symbol disambiguation, dimension algebra on kinds; seed records for the notation registry (N, M, K, k, R, r, δ, λ, γ).
6. **Engineering risks:** wrong units or dimensions on a card (mitigated by dimension checks in the lint).
7. **Tests:** the glossary suite; HC; BC (script order).
8. **Review:** both agents.
9. **Acceptance:** HC, BC, FE, SR; VS3 on the slice's prototype terms and equation card; every symbol in the notation registry with more than one meaning has distinct `notationId`s; lint rejects a deliberately mislinked term (negative test).
10. **Exclusions:** no learner UI (popovers come in 2.8); no unit text.

### 2.3 `TrussPhysics` core

1. **Purpose:** the tested closed-form module for non-structural experiments (DEC-02).
2. **Scope:** `physics.js` with `vec`, `units`, `gravity` and `scenes` for F-X1, F-X2 and F-X8 (the slice and the first batch); the result and scene contracts (architecture §7).
3. **Prerequisites:** Phase 1 complete; independent of 2.1 and 2.2.
4. **Affected files:** new `physics.js`, `test/physics.test.js`; `index.html`.
5. **Work:** the functions with input validation; scene builders with descriptions; sourced gravity values flagged approximate; the DEC-01 motion guard (only from 3.2/4.1, but the lint rule is added now).
6. **Engineering risks:** inexact special angles (use `FEA.util.cosSinDeg`); unit-power mistakes in `units`.
7. **Tests:** closed forms; invariants; validation; dimension checks; scene geometry finite; mutation check; HC; BC.
8. **Review:** both agents.
9. **Acceptance:** HC, BC, FE; the F-X8 stage 1 part of VS5; `units.factor('mm^2', 'm^2') === 1e-6` and `units.factor('mm^4', 'm^4') === 1e-12` exactly; `vec.components` exact at 30°, 45° and 60° (as `cosSinDeg`).
10. **Exclusions:** no functions for later batches; no UI.

### 2.4 Assessment and mastery rules

1. **Purpose:** objective checking, generation, evidence and mastery transitions (DEC-08; thresholds DEC-10, provisional and configurable).
2. **Scope:** `assessment.js` (`TrussAssessment`, architecture §9).
3. **Prerequisites:** 2.1; SP2 (mastery rules in `assessment.js`) and SP7 (`phoneAlternative` in the item schema), both approved; DEC-10 (provisional values, configurable).
4. **Affected files:** new `assessment.js`, `test/assessment.test.js`; `index.html`.
5. **Work:** `rng`, `generate`, `check` (numeric tolerance, sign, unit-error recognition, signatures, choice, order, diagram, model task, prediction, unscored explain), `recordIntroduced`, `startSitting`, `recordAttempt`, `closeSitting`, `abandonSitting` (the sitting rules of architecture §9.4.1, test-out included), the attribution of primary, `uses` and signature evidence (§9.4.3), `conceptState`, `unitStatus`, `dueReviews`, `reviewSet`, `skip`, `DEFAULT_CONFIG` with profile id.
6. **Engineering risks:**
   - tolerance mistakes that accept wrong answers or reject right ones, especially near zero (use `absShare` with a reference magnitude, as `checkJointAnswers` does);
   - unit-error detection false positives.
7. **Tests:** every transition just below and just above each threshold; config overrides; determinism; unit-error recognition for k = ±3, ±6, ±9, ±12; no unit suspicion inside tolerance; the "Sittings" and "Dependent evidence" rows of architecture §12.1 (sitting identity, first submission per slot, per-sitting share, no combination across sittings, abandonment, test-out; dependent records never demonstrate, mastery only after the delay, failures only through signatures); review scheduling with fixed timestamps; HC.
8. **Review:** both agents.
9. **Acceptance:** HC, FE; VS5–VS7 headless on the slice's prototype items; one named check per row of the evidence-source table (architecture §9.4.4), showing that `v1`, `legacy`, `prediction` and `practice` evidence never reaches *demonstrated* or *mastered*, and `dependent` evidence never reaches *demonstrated*; two sittings of 50 % each never demonstrate a concept; changing `DEFAULT_CONFIG` values through an override changes the transitions as tested (configurability shown); no use of `Math.random` or `Date` in `assessment.js` (grep); the suite is seen to fail on scratchpad copies with `demonstratedMinShare` compared with `>` instead of `≥`, with the sign check removed, and with the per-sitting grouping of the share removed (attempts pooled across sittings).
10. **Exclusions:** no storage (2.5); no UI.

### 2.5 Progress v2 persistence and v1 merge (DEC-07)

1. **Purpose:** store evidence safely under `trusslab.learn.v2`, leaving v1 untouched.
2. **Scope:** `lessons.js` additions (architecture §2.7, §10); `TrussLabTest.userStorageKeys` extended; smoke keys.
3. **Prerequisites:** 2.1, 2.4; SP2 (approved).
4. **Affected files:** `lessons.js`, `test/lessons.test.js`, `script.js` (§17 adapter keys; §19 start-up reading of v2 and merging, no UI change yet), `test/browser-smoke.js` (user-key list), `docs/development/local-testing.md` (the `file://` storage-origin finding), `README.md` (the Learn section describes only `trusslab.learn.v1`), and the architecture skill's storage paragraph (SP10).
5. **Work:**
   - `loadProgressV2`, `saveProgressV2` with numbered backups (reusing `TrussModel.backupUnreadable`), newer-version refusal, verified write, `mergeV1` (additive and idempotent), `normaliseProgressV2`;
   - verify in Chrome, Safari and Firefox whether `file://` pages share a storage origin, and document it (architecture §10.5);
   - the stored reinforcement run counters `ConceptProgress.runs = { fail, ok }` (maintainer decision on review E3 of milestone 2.4, 2026-12-07; definition in architecture §9.5): updated once per record by `assessment.js`, derived once by `normaliseProgressV2` for records without them, never changed by saving or merging, never shown to learners;
   - *(revision 3)* until 2.6, the existing lesson UI keeps writing `trusslab.learn.v1` exactly as today. It is the only progress the UI shows. The start-up merge absorbs those facts. The new code never calls the v1 `saveProgress`, and never passes a v2 key to a v1 function (architecture §10.4).
6. **Engineering risks:**
   - data loss on failure paths;
   - writing v1 (forbidden);
   - merge not idempotent;
   - quota.
7. **Tests:**
   - fake-storage failure matrix: read throws, write throws, corrupt read-back, rewrite, backup collisions up to 20, newer version;
   - v1 bytes equal before and after every operation;
   - merge twice gives the same result;
   - rollback scenario;
   - size budget ≤ 512 KB at full synthetic use, with sitting records and every optional field present (architecture §10.2);
   - an open sitting survives a write and re-read, and the sitting counters never decrease;
   - the run counters (review E3): a record without `runs` is migrated once; reload, save and merge never change them; one correct review, seven practice answers and a second correct review clear the flag; the `clearAfterCorrect` and `reinforceAfterFailures` boundaries;
   - HC; BC (user keys unchanged, including `trusslab.learn.v2` and its backups).
8. **Review:** both agents.
9. **Acceptance:** HC, BC, FE; every case of the failure matrix is a named check that passes (each asserts that the stored v1 text and the last good v2 text, or its numbered backup, still exist byte-for-byte); the suite is seen to fail on scratchpad copies with (a) the read-back verification removed, (b) a write after a failed read allowed, and (c) `mergeV1` not recording what it absorbed (non-idempotent); the smoke test lists `trusslab.learn.v2` among the user keys it checks; the headless part of VS9 (a v2 record written, read back and normalised to the same state).
10. **Exclusions:** no export, import or reset (C1, DEC-11 outstanding); no UI beyond a failure note.

### 2.6 The six existing lessons as legacy units L1–L6 (SP3)

1. **Purpose:** keep every existing lesson working inside the new structure until new units replace it.
2. **Scope:** `registerLegacyUnits` (`lessons.js`); concept tags for each lesson's quiz items and challenges; aliases (`predict:pratt`, challenge ids); lesson evidence recorded to v2.
3. **Prerequisites:** 2.1, 2.4, 2.5; SP3 (approved).
4. **Affected files:** `lessons.js`, `test/lessons.test.js`, `script.js` §19 (record v2 evidence from quizzes and challenges; v1 is no longer written), `test/browser-smoke.js` (the lessons scenario now asserts the v2 smoke key; the v1 smoke key assertion is changed on purpose and named in the plan).
5. **Work:**
   - registration; tagging; the evidence path; the mapping table of blueprint §11.7 as data (`legacy.coversWith`);
   - *(revision 3; revision 4)* each opening of a lesson's check starts a `legacy-check` sitting (architecture §9.4.1), and each answer is recorded as a `legacy` attempt with that `sittingId` and `first` (the first submission of the slot in the sitting);
   - the legacy records carry `lessonId`, `covers`, `coversWith`, `aliases` and `itemTags` (architecture §4.2), with the coverage of blueprint §11.7;
   - while the existing Mark as complete button remains (until 2.8), a click records the self-declared status `completed-v1` in v2 and nothing else. It never records `complete` (architecture §9.7).
6. **Engineering risks:** breaking the lesson 2 challenge (`predict:pratt`); smoke-contract wording.
7. **Tests:** `TrussLessons.LESSONS` still has six lessons (existing test unchanged); *(revision 3)* each legacy quiz item and challenge has concept tags limited to what it tests (reviewed); legacy and v1 evidence never reaches *demonstrated* or *mastered* (architecture §9.4); a v1 completed lesson becomes `completed-v1` with its covered concepts only *introduced*; a storage spy shows that no path writes a v1 key and that no v1 function receives a v2 key; legacy units appear in the registry with `teaches: []` and the right `covers` concepts (architecture §4.2), and the curriculum lint still passes with both legacy units and the 76 outlines registered; v2 evidence from a quiz answer and a challenge; HC; BC.
8. **Review:** both agents.
9. **Acceptance:** HC, BC, FE, SR; all six legacy lessons open and work in the browser exactly as before (smoke); the v1 key is never written by the new code (smoke and headless); the legacy evidence checks above pass, and are seen to fail on a scratchpad copy in which a legacy attempt is recorded with `via: 'unit'`.
10. **Exclusions:** evidence-based legacy completion is applied in 2.8 ("Mark as complete" stays here, recording only the self-declared status); no content edits.

### 2.7 Sandbox contexts (DEC-05)

1. **Purpose:** isolate experiments from the learner's project (architecture §8).
2. **Scope:**
   - context manager in `script.js` §4 (`CONTEXT_FIELDS`, `parkContext`, `installContext`, `enterSandbox`, `leaveSandbox`, `resetSandbox`, `transferToAnalyze`, `projectContext`);
   - `sessionToSave` reads the project only (I1);
   - global-action policy (SP6);
   - the sandbox banner;
   - adapter additions;
   - migrate the model-editing Learn activities (guided build "start from an empty model", prediction exercises, lesson "Open the model") to sandboxes.
3. **Prerequisites:** Phase 1 complete; SP4–SP6 and SP11 (approved; the sandbox package, blueprint §14.3). SP11's fallback: if the plan finds that parameter controls cannot be implemented safely, 2.7 is built without them, and phones see the initial state of each experiment. Independent of 2.1–2.6.
4. **Affected files:** `script.js` (§4, §15 file actions, §17 adapter, §19 activities), `index.html` (banner markup), `style.css` (banner tokens), `test/browser-smoke.js`.
5. **Work:**
   - implement invariants I1–I13 and the complete lifecycle (architecture §8.4, revision 3): sandbox keys, resume with notice, reset, return to Learn without automatic reinstall, the tool reset to Select, pending input committed before a switch;
   - experiment builders for the existing activities (using `buildExample` and `emptyModel`, not modifying `EXAMPLES`);
   - update the smoke scenarios whose activities now run in sandboxes (named in the plan: lessons, prediction, guided build).
6. **Engineering risks (high):**
   - a per-context field missed in `CONTEXT_FIELDS`, leaking state;
   - an autosave writing the sandbox;
   - stale caches (`predictKeyCache`, design report) after a switch;
   - stale panels whose handlers hold the parked context's objects (material cards, group rows, Inspector fields), editing the project silently (architecture I10);
   - Design proposals applied to the wrong model.
7. **Tests:**
   - new smoke scenarios (architecture §12.1 "Sandbox isolation");
   - capture and diff before and after a sandbox session;
   - material-name and Inspector-field edits immediately after entering and after leaving change only the visible context (I10); this scenario is seen to fail when the panel rebuild on install is removed from a scratchpad copy;
   - transfer and undo;
   - phone refusal in a sandbox;
   - Analyze shows the project while a sandbox is parked;
   - the lifecycle scenarios of architecture §12.1:
     - I11: a pending edit in a *focused* field, and the tool reset;
     - I12: resume, different entry parameters, reset scope;
     - return to Learn;
     - I13: `simulateReload()`.
   - a manual check that a real click on "Back to my project" commits a typed but uncommitted field value to the sandbox;
   - HC; BC; DC; XB recommended.
8. **Review:** both agents.
9. **Acceptance:**
   - BC with the new scenarios;
   - `T.diff(before, afterLeave)` lists no project fields;
   - the stored smoke session's model equals the project model throughout a sandbox session;
   - transfer adds exactly one project undo entry;
   - the isolation scenarios are seen to fail on a scratchpad copy of `script.js` with `sessionToSave()` reading `state.model` instead of the project, and with `s.loadFactor` removed from `CONTEXT_FIELDS`;
   - `window.TrussLab` keeps its eight members and its `state` identity while a sandbox is active (smoke assertion);
   - the I11 scenario is seen to fail on a scratchpad copy in which the tool reset on install is removed;
   - HC; FE.
10. **Exclusions:** no comparison environment (4.2); no new experiments; no change to Analyze or Design behaviour.

### 2.8 Learn shell: course map, unit pages, evidence-based completion, phone learning

1. **Purpose:** the learner-facing curriculum interface, with DEC-08 completion and DEC-06 phone rules.
2. **Scope:**
   - course map; unit-page renderer (section kinds); item renderers; prediction gate; glossary popovers and glossary view; mastery display; review entry; skip and test-out;
   - the sitting flow (architecture §9.4.1): start the check, resume an open sitting, start again (abandons the open one), and the per-concept outcome when it completes;
   - replace "Mark as complete" with evidence-based completion for legacy units too;
   - phone rules.
3. **Prerequisites:** 2.1–2.7; SP7, SP8 (approved). DEC-04 only if `learn-ui.js` is to be created; otherwise option A, which needs no decision (gate 1).

   **DEC-04 fallback (revision 3).** If DEC-04 is still outstanding when the 2.8 plan is written, or is decided against option C:
   - 2.8 is built with option A: the same views in `script.js` §19, registered through `LEARN_VIEWS` and calling the page functions directly (architecture §11.8);
   - the scope, tests and acceptance criteria are the same, apart from the file location;
   - no `learn-ui.js` and no `TrussLearnUI` global are created;
   - C2 is not started.

   If DEC-04 later approves option C, moving the new curriculum shell (and only that) into `learn-ui.js` is a separate behaviour-neutral milestone, with BC and screenshots unchanged.
4. **Affected files:** `learn-ui.js` (new, option C) or `script.js` §19 (option A); `script.js` (page interface, `init`); `index.html`; `style.css`; `test/browser-smoke.js`; `README.md` (the Learn section); the `trusslab-ui-design` smoke-contract list (SP10).
5. **Work:**
   - the UI per architecture §11;
   - the `trusslab-ui-design` process (tokens, screenshots at review widths, keyboard walk-through);
   - smoke-contract updates for "Mark as complete", "0 of 6 complete" and the lessons scenario, named in the plan.
6. **Engineering risks:**
   - presenting a mastery state that the evidence does not support;
   - phone guards bypassed by new forms (all new editing forms inside `fieldset.edit`; items are not edits, DEC-06).
7. **Tests:**
   - smoke scenarios: course map, a unit flow on a legacy unit, a test-out, a skip, the glossary keyboard path, phone mode (items and physics allowed, model tasks refused, a legacy unit completed through its check alone);
   - the vertical-slice walk on the prototype drafts (VS4, VS6, VS8–VS10): O1 → O2 test-out → F1 (prediction gate → F-X8 → items → evidence → demonstrated → one-bar sandbox and back), in normal and phone mode; F1 rendered in Guided and Technical mode with identical content; the states unchanged after Learn → Analyze → Learn and after re-reading the v2 smoke key;
   - HC; BC; DC; XB; screenshots at 1440, 1280, 1024, 820 and 390 px.
8. **Review:** both agents.
9. **Acceptance:** HC, BC, FE, SR; **VS1–VS10 all pass** (Phase 2 exit); a real page reload keeps the slice states (manual, reported only if performed); no remaining "Mark as complete" control (`grep`); a legacy unit becomes complete only after its check is passed in one sitting, and never through a challenge or a click alone (smoke); phone-mode scenario passes; keyboard walk-through checklist (every new control reachable, Esc closes popovers, focus returns) recorded in the report; screenshots reviewed or listed as unverified.
10. **Exclusions:** no new curriculum units (Phase 3); no DEC-11 controls.

---

## 5. Phase 3 — MVP beginner path (37 units)

### 3.1 Vertical slice: O1, O2, F1

**Why these units.** They are the only prerequisite-closed start of the graph: O1 and O2 have no prerequisites, and F1 requires only O2. They begin where a true novice begins: how to learn here, number sense, quantities and units. Together they exercise every part of the architecture on real content:

| Element | Where |
|---|---|
| Beginner-friendly concept | F1: a quantity is a number times a unit |
| Glossary entries | `quantity`, `si-unit`, `prefix`, `scientific-notation`, `area`, `newton-unit` (preview) |
| Interactive experiment | F-X8 stage 1, the Units lab (`TrussPhysics.units`, area-scaling scene: a 1 m square made of 1,000 × 1,000 squares of 1 mm²) |
| Prediction | "How many mm² are in 1 m²? 1,000 or 1,000,000?" (gated) |
| Explanation | Plain and formal: area scales with the square of length |
| Equation | (10⁻³ m)² = 10⁻⁶ m², as an equation card |
| Quantitative example | A worked conversion computed by `TrussPhysics.units` |
| Objective practice | Parametrised numeric items, with unit-error signatures (the 10³ vs 10⁶ confusion) |
| Progress and mastery | Evidence to v2; F1 concepts reach "demonstrated"; reviews scheduled |
| Sandbox | The "TrussLab connection" step opens a one-bar sandbox: the Inspector shows A in mm²; the solver's SI value is shown through the Explorer's member stage. The learner's project is untouched |
| Test-out | O2 placement check |

1. **Purpose:** prove the architecture end to end on real content before scaling.
2. **Scope:** O1, O2, F1 (CB standard); F-X8 stage 1. The prototype `draft` records from Phase 2 are rewritten as reviewed content and set to `ready`. Their ids, concepts, terms and items are kept or retired with `supersededBy`, never reused. The infrastructure was already validated against them (VS1–VS10), so schema gaps found here should be small.
3. **Prerequisites:** Phase 2 complete; the progress storage capacity evaluation of architecture §10.2 (bounded history, compact representation, browser quota) done and its result decided by the maintainer (2026-12-13, after the milestone 2.5 readiness audit).
4. **Affected files:** `content/orientation.js`, `content/physics-foundations.js`, `physics.js` (if functions are missing), tests, `test/browser-smoke.js`.
5. **Work:** CB, plus a smoke scenario walking O1 → O2 (test-out) → F1 (predict → explore → items → evidence).
6. **Engineering risks:** the first real content exposes schema gaps. Fix them in the infrastructure with tests, in a separate commit inside the milestone, and record them.
7. **Tests:** CB; the walk-through scenario.
8. **Review:** both agents.
9. **Acceptance:** CB; the walk-through scenario passes; VS4–VS10 rerun on the `ready` content in normal mode, without the drafts option; the reviewer completes this checklist without consulting the documents: open the course map; start O1; take the O2 test-out; in F1 commit a prediction, run the Units lab, answer the check, and see F1's concepts shown as demonstrated. A recommended (not gating) light novice check of the slice may be run; its findings feed 3.2.
10. **Exclusions:** no further units.

### 3.2 Physics foundations batch: F3, F5, F6, F7, F8

1. **Purpose:** what a force is, mass and weight, Newton's laws and equilibrium, forces in structures.
2. **Scope:** F3, F5, F6, F7, F8. Experiments F-X1, F-X2, F-X4, F-X6 (★★★); F-X5 (★★) optional.
3. **Prerequisites:** 3.1.
4. **Affected files:** `content/physics-foundations.js`, `physics.js` (`newton`, `spring`), `assessment.js` (the diagram item type for F-X4, if not complete), tests.
5. **Work:** CB. F7 states the quasi-static assumption and the static/dynamic distinction. Motion is limited by DEC-01; F4 itself comes in 4.1, so F7 carries the short summary of F4 that its soft prerequisite allows.
6. **Engineering risks:** third-law pair statements; mass vs weight wording; g values (sourced and flagged approximate).
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 8 MVP units `ready` (cumulative).
10. **Exclusions:** F2, F4 and F9 (later phases); friction (F-X7 is Core, 4.1).

### 3.3 Mathematical tools batch: M1, M2, M3, M4

1. **Purpose:** coordinates, geometry, trigonometry, components and resultants.
2. **Scope:** M1–M4. Experiments M-X2, M-X3 (★★★); M-X1 (★★, guidance) optional.
3. **Prerequisites:** 3.2.
4. **Affected files:** `content/mechanics.js`, `physics.js` (`vec` extensions), tests.
5. **Work:** CB, with faded worked examples; the expression parser's degree trigonometry is explained as TrussLab's own input convention.
6. **Engineering risks:** the angle convention (anticlockwise from +x, degrees) used inconsistently.
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 12 MVP units `ready`.
10. **Exclusions:** M8, M10, M11.

### 3.4 Equilibrium batch: M5, M6, M7, M9

1. **Purpose:** particle equilibrium, free-body diagrams, moments, rigid-body equilibrium.
2. **Scope:** M5, M6, M7, M9. Experiments M-X4, M-X5, M-X6 (FBD builder), M-X8 (★★★).
3. **Prerequisites:** 3.3.
4. **Affected files:** `content/mechanics.js`, `physics.js` (`moments`), `assessment.js` (diagram checking for the FBD builder), page experiment views, tests.
5. **Work:** CB. M-X5 and M-X8 are structural sandboxes (real solver). The M-X5 text states that real cables cannot push. Their bar angle and loaded node are SP11 parameter controls (approved). Under SP11's fallback, they have the phone routes listed in architecture §11.6.
6. **Engineering risks:** FBD builder rules (which forces are required, and where a direction is determined); the moment sign convention.
7. **Tests:** CB; FBD-builder checking tests; smoke for M-X6.
8. **Review:** CB, plus the regression auditor (new page view).
9. **Acceptance:** CB; 16 MVP units `ready`.
10. **Exclusions:** M8.

### 3.5 Structures batch: S1, S2, S3, S4, S6, S7

1. **Purpose:** what structures do, loads, supports, axial force, triangulation, the ideal truss.
2. **Scope:** S1–S4, S6, S7. Experiments S-X1, S-X2, S-X7, S-X8 (★★★); S-X10 (★★) optional.
3. **Prerequisites:** 3.4; 1.2 (zero-force reasons used by S-X8).
4. **Affected files:** `content/structural-systems.js`, tests.
5. **Work:**
   - CB; S3 uses the corrected roller text (1.1);
   - retirement assessment for L1 (covered by S6, S7, A3) and L2 (S4, A5) after 3.6, and L3 (S3, A2) after 3.6;
   - load-path text must avoid travelling-load language (blueprint §11.9, C10).
6. **Engineering risks:** idealisation statements (two-way restraints; truss assumptions).
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 22 MVP units `ready`.
10. **Exclusions:** S5, S8, S9.

### 3.6 Hand-analysis batch: A1–A5

1. **Purpose:** two-force members, reactions, determinacy, method of joints, zero-force members.
2. **Scope:** A1–A5, with A3's MVP part only (the count m + r − 2j, "necessary, not sufficient", improper supports, stability decided by the solver's rank; its Core extension is in 4.3, §11.4). A4 states only the three cases that `staticDeterminacy` reports (blueprint §4.7). A3 is a soft prerequisite of A4 (blueprint §5.3, revision 4): the batch teaches A3 before A4 in the recommended order, but A4's content and lint must not assume A3 as a hard prerequisite. Experiments A-X1 (existing, with the 1.1 fix), A-X3 (reactions first, new). L1, L2 and L3 retired when their concepts are all `ready` (SP3).
3. **Prerequisites:** 3.5.
4. **Affected files:** `content/hand-analysis.js`, `education.js` (`reactionCheck`), page view for A-X3, `lessons.js` (retire L1–L3: status `retired`, aliases kept), `test/browser-smoke.js` (lesson-count expectations change on purpose), tests.
5. **Work:** CB; legacy retirement.
6. **Engineering risks:** determinacy wording (necessary, not sufficient; improper supports); reactions from statics only when determinate (1.1).
7. **Tests:** CB; `reactionCheck` against solver reactions on the determinate examples; retirement keeps `predict:pratt` and challenge aliases resolving.
8. **Review:** CB, plus the regression auditor (retirement and smoke changes).
9. **Acceptance:** CB; 27 MVP units `ready`; L1–L3 retired with their aliases and evidence preserved (tested).
10. **Exclusions:** A6 and A7 (Phase 4).

### 3.7 Materials batch I: B1–B5

1. **Purpose:** deformation, stress, strain, Hooke's law, axial stiffness.
2. **Scope:** B1–B5. Experiments B-X2, B-X3 (★★★); F-X8 stage 2 (the stress consequence of unit errors, B2).
3. **Prerequisites:** 3.6.
4. **Affected files:** `content/materials.js`, tests.
5. **Work:** CB. Lesson 4 content is reused where accurate (with the E7 qualifier). L4 is retired when its concepts are covered. Retirement edits `lessons.js` (legacy registration), `test/lessons.test.js` (the six-lesson check at line 51 is changed on purpose and named in the plan), `test/browser-smoke.js` (the lessons scenario opens lesson 4 and expects "Lesson 4: Stress, strain and deformation" and "Check Hooke") and the smoke-contract list in `trusslab-ui-design` (SP10). The scenario is moved to a legacy unit that is still active, or to the new B4 unit.
6. **Engineering risks:** stress-uniformity caveat (Saint-Venant); the self-weight caveat for "forces unchanged when A doubles".
7. **Tests:** CB; L4 retirement as in 3.6.
8. **Review:** CB.
9. **Acceptance:** CB; 32 MVP units `ready`; L4 retired.
10. **Exclusions:** B6, B8, B11, B12.

### 3.8 Materials II, first design and MVP capstone: units B7, B9, B10, D2, D10

1. **Purpose:** strength, buckling, member checks, demand and capacity, sizing a member; the MVP capstone.
2. **Scope:**
   - B7 (yield part), B9 (intuition and formula), B10, D2 (basic), D10 (single member, choice from a short given catalogue). Their Core extensions are scheduled in 4.4, 6.2 and 6.4 (§11.4). Experiment B-X4 (buckling lab, ★★★);
   - the MVP capstone (blueprint §4.10, revised in revision 4): the final `apply` section of D10, on the Pratt example in a sandbox, using MVP concepts only: reactions (A2), member forces by joints (A4), the yield and buckling check (B7, B9, B10), and sizing from a short catalogue (D2, D10). The method of sections (A6, Core) appears only as an optional extension, offered to learners who have completed A6, and is never required or assessed here;
   - L5 retired when its concepts are covered (mechanism: S6; buckling: B9).
3. **Prerequisites:** 3.7.
4. **Affected files:** `content/materials.js`, `content/loads-design.js`, `physics.js` (`buckling`), tests.
5. **Work:** CB. L5 retirement edits `lessons.js`, `test/lessons.test.js` and, if the lessons scenario still uses legacy lessons, `test/browser-smoke.js` and the smoke-contract list (SP10). `buckling.euler` is cross-checked against `FEA.analyze` `Pcr`. D2 introduces the factor of safety without code factors; D10 reuses the lesson 4 challenge idea.
6. **Engineering risks:**
   - presenting Euler's load as a design capacity (must not);
   - SF wording ("this member, this check, this model");
   - the timber limit stress caveat.
7. **Tests:** CB; capstone criteria tested on a correct and an incorrect model; a lint check that no required capstone item has a primary or `uses` concept outside the MVP units; the D10 and capstone sizing steps have their non-editing route (a choice of catalogue section checked with `TrussDesign` without changing the model, architecture §11.6), tested in phone mode (smoke).
8. **Review:** CB.
9. **Acceptance:** CB; **37 MVP units `ready`**; the capstone scenario passes; L5 retired.
10. **Exclusions:** D3–D14 beyond the MVP parts; TrussLab's catalogue families and group sizing (D10's Core extension, 6.4); the Core extensions of B7, B9 and D2 (§11.4).

### 3.9 MVP novice walkthrough (DEC-15 gate) and fixes

1. **Purpose:** validate the MVP path with a genuine novice before any advanced phase.
2. **Scope:**
   - at least one tester with no meaningful physics or statics background, working through O1 → the MVP capstone (in sessions);
   - a written protocol and findings;
   - a fix milestone (or milestones) for blocking findings.
3. **Prerequisites:** 3.8.
4. **Affected files:** a findings document `docs/education/pilot/mvp-walkthrough-<n>.md` (new; anonymised: no names or personal data); fixes as separate milestones.
5. **Work:** the protocol in §12; the maintainer observes or reviews recordings or notes. The maintainer's own engineering knowledge is not a substitute (DEC-15).
6. **Engineering risks:** none to calculations. The risk is mistaking expert ease for novice usability.
7. **Tests:** after fixes, HC, BC and CB checks for the touched units.
8. **Review:** fixes follow CB review; the findings document is not reviewed by the agents.
9. **Acceptance:**
   - the protocol's six questions (§12) are answered with evidence;
   - every finding is classified as blocking or non-blocking;
   - all blocking findings are fixed or accepted by the maintainer in writing;
   - the evidence log (attempt counts, first-attempt correctness) is extracted as described in §12 for DEC-10 tuning (7.2), anonymised.
10. **Exclusions:** no threshold changes here (7.2).

---

## 6. Phase 4 — Core structural depth (requires 3.9)

### 4.1 Foundations and mechanics completion: F2, F4, M8, M10, M11

1. **Purpose:** dimensions, the motion needed for statics (DEC-01), couples, centre of gravity, distributed loads.
2. **Scope:** F2, F4, M8, M10, M11, and the Core extension of F8 (friction: |F_s| ≤ μ_s·F_N, static friction adjusting up to its limit, kinetic friction; §11.4). Experiments F-X3 (DEC-01: constant acceleration only, in service of equilibrium), F-X5, F-X7, M-X7, M-X9.
3. **Prerequisites:** 3.9.
4. **Affected files:** `content/physics-foundations.js`, `content/mechanics.js`, `physics.js` (`kinematics`, `friction`, `cg`), tests.
5. **Work:** CB. The DEC-01 lint restricts `kinematics` to F4 and F7 experiments. M10 justifies the lumping of F_g/2 at each end node and its limit (notation: blueprint §8.5).
6. **Engineering risks:** scope creep into dynamics (forbidden by DEC-01); friction taught as an equality instead of the inequality |F_s| ≤ μ_s·F_N.
7. **Tests:** CB; the DEC-01 lint rule.
8. **Review:** CB.
9. **Acceptance:** CB; 5 Core units `ready`; F8's `extension.status` is `ready`.
10. **Exclusions:** F9 (enrichment); any vibration, impact or resonance content.

### 4.2 Comparison environment and structural forms: S5, S8

1. **Purpose:** side-by-side structural comparisons; structural forms and truss types.
2. **Scope:**
   - comparison environment (architecture §8.7: `structureScene`, SVG thumbnails, variant table);
   - parametric builders (`TrussEducation.models`);
   - S5, S8. Experiments S-X3, S-X4, S-X5 stage 1 (support configurations; its settlement stage 2 comes with K10 in 5.3), S-X6 (discrete stepper, no travelling-load animation).
3. **Prerequisites:** 4.1 (sequence), 2.7.
4. **Affected files:** `education.js`, page code (comparison view), `content/structural-systems.js`, tests, `test/browser-smoke.js`.
5. **Work:** CB, plus the environment. S5 stays conceptual for beams, frames, arches and cables (no bending analysis).
6. **Engineering risks:** the comparison must hold span, depth, load and material equal where it claims to; scene roles must match solver states.
7. **Tests:** CB; `structureScene` roles; parametric geometry; a smoke comparison scenario.
8. **Review:** both agents.
9. **Acceptance:** CB, BC; 7 Core units `ready` (cumulative in Phase 4).
10. **Exclusions:** S9 (enrichment); bending analysis.

### 4.3 Method of sections and checking: A6, A7

1. **Purpose:** the method of sections; checking and estimating.
2. **Scope:** A6, A7, and the Core extension of A3 (external and internal indeterminacy, the role of c, blueprint §4.12; §11.4). Experiments A-X2 (section cut), A-X4, A-X5.
3. **Prerequisites:** 4.2.
4. **Affected files:** `education.js` (`sectionCut`), page view, `content/hand-analysis.js`, tests.
5. **Work:** CB. `sectionCut` validates cuts (at most three members; their lines neither all concurrent nor all parallel).
6. **Engineering risks:** an invalid cut presented as solvable.
7. **Tests:** CB; `sectionCut` against solver forces on the Pratt, Howe and Warren examples.
8. **Review:** both agents.
9. **Acceptance:** CB, BC; 9 Core units `ready`; A3's `extension.status` is `ready`.
10. **Exclusions:** —

### 4.4 Materials depth: B6, B8, B11

1. **Purpose:** truss deflection, section properties, material efficiency.
2. **Scope:** B6, B8, B11, and the Core extensions of B7 (the full stress–strain curve: proportional limit, ultimate strength, ductile versus brittle) and B9 (slenderness L/r, σ_cr, Euler validity, why real capacity is lower), which need B8's radius of gyration (§11.4). Experiments B-X1 (illustrative curve, labelled), B-X5, B-X6.
3. **Prerequisites:** 4.3.
4. **Affected files:** `content/materials.js`, `physics.js` (`materials.idealCurve`), tests.
5. **Work:** CB; every material value is sourced (DEC-12).
6. **Engineering risks:** illustrative curves mistaken for measured data (they must be labelled).
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; **12 Core units `ready` in Phase 4**; the `extension.status` of B7 and B9 is `ready`.
10. **Exclusions:** B12 (enrichment).

### 4.5 Case-study selection and sourcing (DEC-12)

1. **Purpose:** choose real structures for S9 and for examples across units, under the sourcing standard.
2. **Scope:** a selection document `docs/education/case-studies.md`: candidates, sources, the simplifications each needs, licensing of any images (preferably none, or self-drawn).
3. **Prerequisites:** 4.2.
4. **Affected files:** that document only.
5. **Work:** research and selection; the maintainer approves.
6. **Engineering risks:** unsourced or misattributed facts.
7. **Tests:** none (documentation).
8. **Review:** none (documentation); the maintainer decides.
9. **Acceptance:** the maintainer approves the list; every claim has a citation.
10. **Exclusions:** writing S9 (Phase 7).

---

## 7. Phase 5 — Computational structural analysis

### 5.1 When statics is not enough; springs and matrices: K1, K2, K3

1. **Purpose:** indeterminacy, stiffness matrices, linear systems and singularity.
2. **Scope:** K1–K3. Experiments K-X1, K-X2 (spring chain on the real solver).
3. **Prerequisites:** Phase 4 complete.
4. **Affected files:** `content/computational-analysis.js`, tests.
5. **Work:** CB, with matrix mathematics introduced in context (blueprint §4.11).
6. **Engineering risks:** the K-X2 spring chain must be a stable solver model (collinear bars with transverse restraints); confirm with the solver.
7. **Tests:** CB; the K-X2 model is stable and matches k-in-series closed forms.
8. **Review:** CB.
9. **Acceptance:** CB; 3 units `ready`.
10. **Exclusions:** —

### 5.2 The truss element, assembly, boundary conditions, solving: K4, K5, K6, K7

1. **Purpose:** the DSM taught through the real Solver Explorer.
2. **Scope:** K4–K7. Explorer entry points by unit (open at a given stage, in the visible context); K-X3. L6 retired when covered.
3. **Prerequisites:** 5.1.
4. **Affected files:** `content/computational-analysis.js`, `script.js` §19 (Explorer entry-point parameter), `lessons.js` (L6 retirement), tests, `test/browser-smoke.js`.
5. **Work:** CB. Every number traces to the result object (`K`, `Kt`, `Kff`, `bf`, `u`, `R`, `members[k].ke`).
6. **Engineering risks:** any teaching value computed outside the solver (forbidden); the 24-DOF size guidance kept.
7. **Tests:** CB; the Explorer entry point opens the stated stage (smoke); L6 aliases resolve.
8. **Review:** both agents.
9. **Acceptance:** CB, BC; 7 units `ready`; L6 retired.
10. **Exclusions:** —

### 5.3 Mechanisms, rotated frames, settlement, model limits: K8, K9, K10, K11

1. **Purpose:** advanced stiffness-method topics and the verification/validation distinction.
2. **Scope:** K8–K11. Experiments K-X4 and S-X5 stage 2 (settlement on the support configurations; revision 4).
3. **Prerequisites:** 5.2.
4. **Affected files:** `content/computational-analysis.js`, tests.
5. **Work:** CB. K8 explains the solver's tolerances qualitatively. K10 uses the existing settlement example, and teaches from blueprint §4.12.
6. **Engineering risks:** misdescribing the pivot tolerance and ill-conditioning thresholds (`FEA.DEFAULTS`); stating "r > 3 ⇒ settlement forces" without the internal-rigidity assumption (blueprint §4.12).
7. **Tests:** CB; *(revision 3)* a headless test with the settlement example's loads removed:
   - the middle-support settlement gives member forces;
   - equal settlement of all three supports, and settlements dy = θ·x (a small tilt), give none (to round-off);
   - a three-hinged truss with an internally redundant half on two pins gives none for any settlement.

   These cases were probed in Phase 0 (blueprint Appendix A.3).
8. **Review:** CB.
9. **Acceptance:** CB; **11 units `ready` in Phase 5**.
10. **Exclusions:** K12 (enrichment).

---

## 8. Phase 6 — Loads, safety and engineering design

### 6.1 Design process, load cases, self-weight: units D1, D3, D4

1. **Purpose:** design as iteration; separate actions; self-weight.
2. **Scope:** D1, D3, D4. Experiment D-X1.
3. **Prerequisites:** Phase 5 complete.
4. **Affected files:** `content/loads-design.js`, tests.
5. **Work:** CB. D4 explains incomplete self-weight and why TrussLab never guesses a density.
6. **Engineering risks:** self-weight lumping limits stated correctly.
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 3 units `ready`.
10. **Exclusions:** —

### 6.2 λ, γ, combinations and the four factors: units D5, D6, D7

1. **Purpose:** linearity and λ; combination factors; the synthesis that prevents double counting.
2. **Scope:**
   - D5, D6, D7, and the Core extension of D2 (allowable-stress versus limit-state or LRFD approaches, conceptually; §11.4). Experiments D-X2, D-X3, D-X7;
   - **decision required within this milestone's plan:** whether the Design workspace shows a double-counting notice when combination factors other than 1 meet a target SF above 1 (blueprint E9). Wording is an engineering-presentation decision.
3. **Prerequisites:** 6.1; DEC-13 adopted (illustrative codes).
4. **Affected files:** `content/loads-design.js`, tests; `script.js` §20 only if the notice is approved.
5. **Work:**
   - CB;
   - EN 1990 and ASCE 7 examples labelled illustrative, their editions verified at writing time (DEC-13); a favourable permanent action is treated only as the cited standard, edition, combination and national provisions say, never as a universal rule;
   - load factors and resistance factors explained separately.
6. **Engineering risks:**
   - presenting a code combination as universal;
   - teaching "SF at λ = 1 equals the first-member capacity multiplier" without its linear-ideal caveat.
7. **Tests:** CB; if the notice is approved: a headless test of its trigger condition and a smoke check.
8. **Review:** both agents.
9. **Acceptance:** CB; 6 units `ready`; D2's `extension.status` is `ready`; the DEC-13 verification of editions is recorded in the unit `sources`.
10. **Exclusions:** code-compliant design features.

### 6.3 Serviceability: unit D9

1. **Purpose:** deflection limits and the reference-chord measure.
2. **Scope:** D9. Experiment D-X4.
3. **Prerequisites:** 6.2.
4. **Affected files:** `content/loads-design.js`, tests.
5. **Work:** CB. The span/maximum-displacement ratio is explained as *not* a criterion (CLAUDE.md engineering restriction).
6. **Engineering risks:** implying a universal limit (forbidden).
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 7 units `ready`.
10. **Exclusions:** —

### 6.4 Sizing with catalogues, fully stressed design, trade-offs: units D10 (core part), D11, D12

1. **Purpose:** catalogues, iteration, efficiency.
2. **Scope:** D10's Core extension (the TrussLab catalogue families and section groups, A and I from nominal dimensions, the weak axis, why a candidate without I cannot be used in compression; the unit is `ready` since 3.8, §11.4), D11, D12. Experiments D-X5, D-X6.
3. **Prerequisites:** 6.3; 4.2 (parametric builders for D-X6).
4. **Affected files:** `content/loads-design.js`, tests.
5. **Work:** CB. Fully stressed design is described as a heuristic (blueprint, `design-conventions.md` §4).
6. **Engineering risks:** claiming optimality.
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 9 units `ready` (D11 and D12 new); D10's `extension.status` is `ready`.
10. **Exclusions:** optimisation algorithms (not planned).

### 6.5 Settlements in design: unit D8

1. **Purpose:** settlement cases in combinations; relation to the chord deflection.
2. **Scope:** D8.
3. **Prerequisites:** 6.4; K10 (5.3).
4. **Affected files:** `content/loads-design.js`, tests.
5. **Work:** CB.
6. **Engineering risks:** misstating when settlements cause forces. They never do in a determinate truss, nor in a stable truss with r = 3. With externally redundant supports, they do unless the truss can follow the settlement without strain; for an internally rigid truss, that means unless the pattern is a rigid-body movement. r > 3 alone is not enough: a three-hinged truss can have r = 4 and take none (blueprint §4.12). *(Revision 3 corrected the earlier "r > 3 and a non-rigid pattern" wording.)*
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; 10 units `ready`.
10. **Exclusions:** —

### 6.6 Design capstone: unit D14

1. **Purpose:** a complete design from a brief, with objective criteria only.
2. **Scope:** D14 with its model-task criteria and an unscored reflection.
3. **Prerequisites:** 6.5.
4. **Affected files:** `content/loads-design.js`, tests, `test/browser-smoke.js`.
5. **Work:** CB.
6. **Engineering risks:** criteria that a non-compliant design could pass.
7. **Tests:** CB; criteria tested on passing and failing designs.
8. **Review:** both agents.
9. **Acceptance:** CB; **11 units `ready` in Phase 6**.
10. **Exclusions:** grading of the reflection (not planned).

---

## 9. Phase 7 — Enrichment and tuning

### 7.1 Enrichment units: F9, S9, B12, K12, D13

1. **Purpose:** optional depth.
2. **Scope:** F9, S9 (using 4.5's selection), B12, K12, D13. Experiment S-X9.
3. **Prerequisites:** the prerequisite units of each (F9 needs F8 and M4; S9 needs S8 and 4.5; B12 needs B5 and A3; K12 needs F9 and K7; D13 needs D11).
4. **Affected files:** the corresponding content files, `physics.js` (`funicular`), tests.
5. **Work:** CB.
6. **Engineering risks:** case-study facts (sourcing); energy-method derivations.
7. **Tests:** CB.
8. **Review:** CB.
9. **Acceptance:** CB; **5 units `ready`; 76 of 76 units `ready`**.
10. **Exclusions:** topics outside blueprint §12.4.

### 7.2 Threshold tuning from pilot evidence (DEC-10)

1. **Purpose:** replace the provisional thresholds with evidence-based ones.
2. **Scope:** analyse the anonymised evidence from 3.9 (and later pilots); propose a new `DEFAULT_CONFIG` profile; the maintainer decides.
3. **Prerequisites:** 3.9 evidence; ideally a second pilot after Phase 6.
4. **Affected files:** `assessment.js` (new profile), `test/assessment.test.js`, a pilot analysis document.
5. **Work:** analysis; the new profile applies to future transitions only (architecture §9.5).
6. **Engineering risks:** none to calculations. The risk is over-fitting to one tester.
7. **Tests:** transition tests for the new profile; old-profile progress remains valid.
8. **Review:** both agents.
9. **Acceptance:** HC; the maintainer approves the profile; the progress of earlier profiles reads and displays correctly.
10. **Exclusions:** gamified incentives.

---

## 10. Conditional milestones (only after the outstanding decision is approved)

### C1 Progress export, import and reset with recovery (DEC-11, outstanding)

1. **Purpose:** learner control over local progress (architecture §10.5).
2. **Scope:** export (download), import (validated, with backup), reset (with a recoverable copy), recovery menu.
3. **Prerequisites:** DEC-11 approved; 2.5, 2.8.
4. **Affected files:** `lessons.js`, page code, tests, README.
5. **Work:** per architecture §10.5, with the privacy note next to Export.
6. **Engineering risks:** data loss on import or reset.
7. **Tests:** the failure matrix extended to import and reset; smoke (no real download triggered, following the smoke rules).
8. **Review:** both agents.
9. **Acceptance:** HC, BC; no path loses the only copy of progress (headless failure matrix).
10. **Exclusions:** cloud sync or any network feature.

### C2 Extraction of the existing §19 activities into `learn-ui.js` (DEC-04 option B; not recommended)

Listed only so that the option has a defined shape.

1. **Purpose:** a single Learn UI file.
2. **Scope:** move the §19 activities behind the page interface.
3. **Prerequisites:** the maintainer chooses option B; 2.8.
4. **Affected files:** `script.js`, `learn-ui.js`.
5. **Work:** a behaviour-neutral refactor.
6. **Engineering risks:** high regression risk (canvas overlay hooks, Inspector hooks, Design `predictKey`).
7. **Tests:** BC unchanged and passing; screenshots before and after identical.
8. **Review:** both agents.
9. **Acceptance:** BC, HC with no test changes.
10. **Exclusions:** any behaviour change.

---

## 11. Coverage tables

### 11.1 Units → milestones (76)

| Milestone | Units | Count |
|---|---|---|
| 3.1 | O1, O2, F1 | 3 |
| 3.2 | F3, F5, F6, F7, F8 | 5 |
| 3.3 | M1, M2, M3, M4 | 4 |
| 3.4 | M5, M6, M7, M9 | 4 |
| 3.5 | S1, S2, S3, S4, S6, S7 | 6 |
| 3.6 | A1, A2, A3, A4, A5 | 5 |
| 3.7 | B1, B2, B3, B4, B5 | 5 |
| 3.8 | B7, B9, B10, D2, D10 | 5 |
| **Phase 3** | | **37** |
| 4.1 | F2, F4, M8, M10, M11 | 5 |
| 4.2 | S5, S8 | 2 |
| 4.3 | A6, A7 | 2 |
| 4.4 | B6, B8, B11 | 3 |
| **Phase 4** | | **12** |
| 5.1 | K1, K2, K3 | 3 |
| 5.2 | K4, K5, K6, K7 | 4 |
| 5.3 | K8, K9, K10, K11 | 4 |
| **Phase 5** | | **11** |
| 6.1 | D1, D3, D4 | 3 |
| 6.2 | D5, D6, D7 | 3 |
| 6.3 | D9 | 1 |
| 6.4 | D11, D12 | 2 |
| 6.5 | D8 | 1 |
| 6.6 | D14 | 1 |
| **Phase 6** | | **11** |
| 7.1 | F9, S9, B12, K12, D13 | 5 |
| **Total** | | **76** |

(D10 is counted in 3.8 and extended in 6.4.)

### 11.2 Experiments → milestones (49)

| Milestone | Experiments |
|---|---|
| 2.7 (existing activities moved to sandboxes) | S-X8, A-X1 (as existing activities; content units later) |
| 3.1 | F-X8 (stage 1) |
| 3.2 | F-X1, F-X2, F-X4, F-X6, F-X5 (optional) |
| 3.3 | M-X2, M-X3, M-X1 (optional) |
| 3.4 | M-X4, M-X5, M-X6, M-X8 |
| 3.5 | S-X1, S-X2, S-X7, S-X8, S-X10 (optional) |
| 3.6 | A-X1, A-X3 |
| 3.7 | B-X2, B-X3, F-X8 (stage 2) |
| 3.8 | B-X4 |
| 4.1 | F-X3, F-X5 (if not in 3.2), F-X7, M-X7, M-X9, M-X1 (if not in 3.3) |
| 4.2 | S-X3, S-X4, S-X5 (stage 1), S-X6, S-X10 (if not in 3.5) |
| 4.3 | A-X2, A-X4, A-X5 |
| 4.4 | B-X1, B-X5, B-X6 |
| 5.1 | K-X1, K-X2 |
| 5.2 | K-X3 |
| 5.3 | K-X4, S-X5 (stage 2: settlement) |
| 6.1 | D-X1 |
| 6.2 | D-X2, D-X3, D-X7 |
| 6.3 | D-X4 |
| 6.4 | D-X5, D-X6 |
| 7.1 | S-X9 |

All 49 are scheduled; the 20 ★★★ experiments all fall in Phase 3.

### 11.3 Legacy lessons → retirement

| Legacy unit (lesson) | New curriculum coverage | Retired when ready (`coversWith`) | Retired in |
|---|---|---|---|
| L1 Understanding trusses | S6, S7, A3 | S6, S7, A3 | 3.6 |
| L2 Tension and compression | S4, A5 | S4, A5 | 3.6 |
| L3 Supports and reactions | S3, A2 | S3, A2 | 3.6 |
| L4 Stress, strain and deformation | B2, B3, B4, B5 | B2, B3, B4, B5 | 3.7 |
| L5 Stability and buckling | S6, K8, B9 | S6 (mechanisms), B9 (buckling). K8 deepens the mechanism material in Phase 5 and is not a retirement condition | 3.8 |
| L6 The Direct Stiffness Method | K2–K6 | K2–K6 | 5.2 |

The lessons stay unchanged in `TrussLessons.LESSONS` until retirement. Their legacy records live in `TrussCurriculum` (architecture §4.2), and they are never converted into new-schema units (blueprint §11.7). A retired legacy unit keeps its ID, its aliases (`predict:pratt`, challenge ids), its status, its attempts and the learner's practice evidence. Its evidence is never transferred into demonstrated or mastered status: the replacing units run their own checks. From 2.8, the course map lists the legacy units still active under "Lessons" with evidence-based states. The v1-era wording "0 of 6 complete" disappears in 2.8 (its contract entry is replaced there). Each retirement removes one entry and updates the lesson-count checks in `test/lessons.test.js` and `test/browser-smoke.js` on purpose.

### 11.4 Split-tier units → scheduled completion (revision 4)

A split-tier unit first appears at its earliest tier, and is counted there (blueprint §4.10b). Its later material is an `extension` of the same unit (architecture §4.2), with the same unit ID. It is written and reviewed in the milestone below, and it never changes the unit's completion (architecture §9.7). No unit was added and none was moved: the totals stay 76 units and a 37-unit MVP.

| Unit | MVP content (milestone) | Later Core content | Scheduled completion |
|---|---|---|---|
| F8 Forces in structures | Normal force, tension and compression, springs and Hooke's law (3.2) | Friction: \|F_s\| ≤ μ_s·F_N, static friction adjusting up to its limit, kinetic friction; F-X7 | 4.1 |
| A3 Stability and determinacy | The count m + r − 2j; "necessary, not sufficient"; improper supports; stability decided by the solver's rank (3.6) | External versus internal indeterminacy; r − 3 − c; why r > 3 does not imply external redundancy (blueprint §4.12) | 4.3 |
| B7 Strength and yielding | The yield or limit stress σ_y used in TrussLab's check; yield is not fracture; the timber caveat (3.8) | The full stress–strain curve: proportional limit, ultimate strength, ductile versus brittle; B-X1 (illustrative, labelled) | 4.4 |
| B9 Buckling | Buckling as a loss of stability; P_cr = π²EI/L² with K = 1; the effect of doubling L; the short MVP summary of I (3.8) | Slenderness L/r and σ_cr; Euler validity (σ_cr ≤ σ_y, `eulerValid`); why real capacity is lower (needs B8's radius of gyration) | 4.4 |
| D2 Demand, capacity and the factor of safety | Demand, capacity, FoS = capacity/demand, why FoS > 1 (3.8) | Allowable-stress versus limit-state or LRFD approaches, conceptually, alongside λ, γ and the four factors (DEC-13) | 6.2 |
| D10 Sizing a member | Required A ≥ SF·\|N\|/σ_y and I ≥ SF·\|N\|·L²/(π²E) for one member; choosing the lightest adequate section from a short given catalogue; the MVP capstone (3.8) | TrussLab's catalogue families and section groups; A and I from nominal dimensions; the weak axis; why a candidate without I cannot be used in compression | 6.4 |

F4 and B8 contain optional enrichment material (calculus). This is not a split tier: it is written with the unit (4.1, 4.4) and marked optional.

The prerequisite graph agrees with this schedule in both directions (revision 4, after the engineering review). No MVP unit relies on extension material: inequalities are introduced in B10, not in F8's friction part (blueprint §4.11); A4 states only what `staticDeterminacy` reports, with the internal-hinge explanation in A3's extension; and S-X5's settlement stage moved to 5.3 with K10. Every extension is scheduled after the units its material needs: A3's extension after A6 and A7 (4.3), B9's after B8 (4.4), and D2's with D5–D7 (6.2).

---

## 12. Novice walkthrough protocol (DEC-15)

- **Tester:** at least one adult with no meaningful prior physics or statics (no physics course beyond compulsory schooling; not an engineering student). The maintainer does not count.
- **Setup:** a computer, Guided mode (DEC-14), a fresh browser profile (empty progress), no outside instruction. The observer answers only "please continue as you think best".
- **Sessions:** O1 → the MVP capstone, over as many sessions as needed. The tester thinks aloud. The observer notes stumbles, without coaching.
- **The six questions (DEC-15), each answered with evidence:**
  1. Is the terminology understandable? (unknown words met, glossary use)
  2. Are the prerequisites adequate? (where the tester lacked something the unit assumed)
  3. Is the mathematical progression reasonable? (items failed and why)
  4. Do experiments make sense without outside instruction? (tasks abandoned or misread)
  5. Can the learner complete exercises independently? (first-attempt correctness, hint use)
  6. Is the course comprehensible overall? (where the tester lost the thread, and the tester's own summary of what each domain was about; added in revision 4 to match DEC-15)
- **Data:** anonymised notes, plus the tester's v2 progress record (item ids, results and times only). While DEC-11 is outstanding there is no export control. The maintainer copies the value of `trusslab.learn.v2` from the tester's browser (Developer Tools → Application/Storage → Local Storage → the `file://` origin), with the tester's consent, into a local file outside the repository, and removes any timestamps the tester asks to remove. If C1 is approved first, its export is used instead. No names, recordings of faces or personal data are stored in the repository.
- **Outcome:** findings classified as blocking or non-blocking, and fix milestones planned. 7.2 uses the evidence for thresholds.
