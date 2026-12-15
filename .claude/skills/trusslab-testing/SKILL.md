---
name: trusslab-testing
description: How to test TrussLab. Covers running every headless check (syntax plus all test/*.test.js suites, under Node or macOS JavaScriptCore) with the bundled check.sh, writing headless tests in the repository's style, extending the browser smoke test (index.html?smoke) through the TrussLabTest adapter, proving that a regression test catches its bug, and reporting results honestly. Use it before and after every code change in this repository, when adding or fixing tests, when a test fails, when a tolerance seems wrong, and whenever the user asks whether something works or was verified.
---

# Testing TrussLab

## Run everything headless

```sh
.claude/skills/trusslab-testing/scripts/check.sh
```

The script syntax-checks every `.js` file in the repository, then runs every `test/*.test.js` suite. It uses Node if it is installed, otherwise macOS JavaScriptCore. It prints one line per file and exits non-zero if anything fails. Run it from anywhere.

### Engines

- Without Node, use the JavaScript engine built into macOS, at `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`. The maintainer's machine setup is described in `docs/development/local-testing.md`.
- In jsc, `load()` resolves paths from the current folder, so run suites from the repository root. Use `print` (there is no `console`). An uncaught error exits with code 3.
- Syntax check of one file in jsc: `jsc -e 'new Function(readFile("script.js"))'`. With Node: `node --check script.js`.
- If the shell is zsh (the macOS default), note that `$PIPESTATUS` is a bash variable and is empty there. Avoid pipes when you need an exit code, or use `${pipestatus[1]}`.

## Headless suites

Follow `test/fea-core.test.js`:

```js
'use strict';
const FEA = typeof require === 'function' ? require('../fea-core.js') : (load('fea-core.js'), globalThis.FEA);
const out = typeof console !== 'undefined' && console.log ? console.log.bind(console) : print;
// check(name, ok, detail), near(name, got, want, relTol), testCase(title, fn)
// End: print "N passed, M failed"; on failure set process.exitCode = 1 (Node) or throw (jsc).
```

- Load extra DOM-free files the same way: `require('../model.js')` under Node, `load('model.js')` under jsc, after `fea-core.js`.
- Suites: `test/fea-core.test.js` (engine), `test/model.test.js` (`model.js`), `test/education.test.js` (`education.js`: guided build, worked calculations, predictions, free-body diagrams, method of joints, Solver Explorer), `test/design.test.js` (`design.js`: catalogue, checks, sizing, deflection), `test/lessons.test.js` (`lessons.js`: lesson format, worked examples, challenges, v1 progress storage, and since 2.5 version 2 progress: normalisation, the failure matrix, numbered backups, the v1 merge, seeds, run counters, the size budget, VS9; since 2.6 the legacy units L1–L6: registration, the reviewed tags pinned exactly, legacy-check sittings and practice-only evidence, `completed-v1`, evidence surviving the pending → registered transition, and a static storage spy on `script.js`), `test/curriculum.test.js` (`curriculum.js` and the eight `content/*.js` files: registry, queries, prerequisite graph, visibility, the content lint on mutated copies of the packs built with `TrussCurriculum.create()`, the outlines against `educational-blueprint.md`, the script order in `index.html`), `test/glossary.test.js` (`glossary.js` and the glossary, equation-card and notation rules of the registry, with VS3), `test/physics.test.js` (`physics.js`: vectors, exact unit factors, gravity, scenes, the cross-check of `vec.resultant` against the solver's reactions, VS5 for F-X8). `test/assessment.test.js` (`assessment.js`: rng, generation, checking, sittings, attribution, the evidence-source table, transitions, review scheduling, unit status, the 50-seed item lint, VS5–VS7). Content functions are run with the real `TrussPhysics` in `ctx`; there is no stub. Each new DOM-free file gets its own suite, loading its dependencies in the `index.html` order.
- `test/model.test.js` covers `model.js`. Its example checks compare against `test/fixtures/examples-baseline.js`, the results captured from the code before milestone 2. That file is a regression baseline: never regenerate it to make a test pass. A deliberate change to an example or to the analysis updates it in the same commit, with the reason.
- Compare with closed-form or hand-statics references, and write the reference down in a comment. Use relative tolerances: about 1e-14 for direct closed forms, looser only with a stated reason, such as cancellation in a small reaction.
- Wrap each group of checks in `testCase`, so a crash counts as a failure instead of ending the run.
- Name a check by what it proves ("member 1 carries -62.5 kN (closed form)"), not by how it is computed.
- Label a test that records current behaviour, which a later milestone will change on purpose, as "TEMPORARY characterisation test", and name the milestone that replaces it.

### Seeds, clocks and evidence rules (milestone 2.4)

- No test reads the clock or `Math.random`. Every seed and every time is a fixed constant (`T0` plus offsets in whole days or milliseconds); DOM-free code takes `now` and seeds as parameters, so time boundaries are tested exactly (1 ms before and at a due time or the mastery delay).
- Determinism is shown by repetition (same seed, same sequence or item) and by pinned values of the generator, never by statistics alone; a distribution check is only a sanity check.
- Run generators across a documented seed sample (`TrussAssessment.lintItems` uses seeds 1–50) and check each instance against a reference written from the definition (1 mm² = 10⁻⁶ m²), not against the item's own answer function.
- Threshold rules are tested just below and at the boundary, and again with a `config` override to show the value is read from the config (DEC-10). Rules that need slot counts the shipped content lacks use a small stand-in curriculum in the test file; vertical-slice checks use the real sealed registry, and any test-only variant of a real unit is labelled as such.
- Every progress function is called on a deep-frozen record to prove it returns a new record and never mutates its input.

### Storage and other browser state in headless tests

Code that touches browser storage takes the storage object as a parameter (`loadStoredSession(storage, keys)`), so a headless test can pass a stand-in. `test/model.test.js` has `fakeStorage`, whose switches make `getItem` or `setItem` (for every key or chosen keys) or `removeItem` throw, or truncate what is written (`corrupt`) or rewrite it into other valid text (`rewrite`) so that the read-back checks fail: use it to prove that no failure path deletes the only recoverable copy of a session.

For learning progress (milestone 2.5), `test/lessons.test.js` has `store2`, a stand-in that logs every call and can, per key, refuse reads or writes, throw on reads once a key has been written (`failGetAfterSet`), truncate (`corrupt`) or replace (`rewrite`) what is written, enforce a total `quota`, or go `down` entirely. The rules for progress tests:
- **Failure matrix**: every failure case is a named `[matrix] …` check that asserts preservation, not just an error: the stored v1 text and the last good v2 text (or the numbered backup holding it) are still there byte-for-byte, and a retry afterwards is safe. Cover read throws (v1 and v2 separately), write throws, quota, corrupt and rewritten read-back, a read-back that throws, backup collisions up to 20, newer versions (at start-up and appearing later), unreadable text appearing after start-up (backed up before it is written over, or the write refused), storage going down mid-session, and the size limit.
- **Isolation**: the stand-ins' logs prove that no v2 function writes or removes a v1 key; smoke-mode keys are checked the same way.
- **Idempotence**: merge twice (and save twice) and compare the whole record; a second save of the same record must not call `setItem`.
- **Round trips**: a record with unknown fields at every level must come back byte-equal; normalisation must be idempotent and must not mutate a deep-frozen input.
- **Sandboxes (milestone 2.7)**: the smoke scenarios "Sandbox isolation" and "Sandbox lifecycle" drive I1–I13, SP4–SP6 and SP11 through real events. They must keep failing on scratch copies with `sessionToSave()` reading `state.model`, `loadFactor` removed from `CONTEXT_FIELDS`, the tool reset on install removed, and the panel rebuild on install removed. Test a typed but uncommitted field with `document.execCommand('insertText')`, which sets the field's edited flag, never with a bare `.value` assignment, which fires no `change` on blur. Capture with the project on screen (`restore()` refuses a capture taken inside an experiment).
- **Learn shell and the vertical slice (milestone 2.8)**: the smoke scenarios "Course map", "Glossary", "Vertical slice (VS10, normal/phone mode)" and "Guided and Technical show the same F1 content (VS4)". Drafts are reached only through `T.setCourseDrafts(true)` and `T.openUnit(id, { allowDraft: true })`. `answerSitting` answers the open slots with the page's own `TrussAssessment.generate(item, slot.seed)`. Learning progress persists across scenarios until the final `restore()`, so never assume a fresh record (count with `\d of 6`). Wrap anything that forces view-only in `try`/`finally`, or a failure leaves later scenarios in phone mode. `browser_check.py --shots` takes the five review widths (1440, 1280, 1024, 820, 390).
- **Progress unavailable, focus, review**: the smoke scenarios "Lesson 2's challenge still works when version 2 progress is unavailable" (a newer record on the smoke key, then `simulateReload()`; it must keep failing on a scratch copy without `metThisSession.add(id)`), "Learn keeps the keyboard focus …", "Lesson 4's challenge …", "An unreadable answer …" and "Review: …". The two that replace the stored record (lesson 2 and "Review") put the smoke keys back in `finally`.
- **Size budget**: a synthetic full-use record with every optional field, plus boundary records at limit − 1, limit and limit + 1 bytes (UTF-8, not characters).
- **Seeds and counters**: save and reload must keep presentation and slot seeds and the run counters unchanged; a regenerated item (`generate(item, seed)`) must equal the stored instance, and a stored verdict is never re-judged.
- Records for merge tests come from a stand-in curriculum with legacy units (`legacyWorld()`), because the real L1–L6 records arrive in milestone 2.6; a test of the shipped registry's current behaviour is labelled TEMPORARY.

### Prove that a test can fail

A test that has never been seen to fail has not been shown to detect anything.
- For a bug fix, run the new test on the unfixed code first.
- For a suite, run it against a deliberately broken copy (in the scratchpad, never the working tree). Milestones 6–11 were checked this way: a wrong member-force sign in the free-body diagram, Euler with L instead of L², the chord reference removed from the deflection, progress written after a failed read, the zero-force rule applied at a loaded joint, and, for milestone 2.5, the progress read-back verification removed, a write allowed after a failed read, and `mergeV1` not recording what it absorbed, and, in the browser, the view-only Inspector guard and the result hiding of the prediction removed; each was caught. A mutation that a stable truss cannot observe (for example two collinear members at an unloaded joint, which is always a mechanism) is equivalent, not a gap.
- A recipe for the engine: copy `fea-core.js` into the scratchpad with `sed 's/const N = e.k \* elong;/const N = e.k * elong * (1 + 1e-9);/'`, run the suite from that folder, and confirm that it fails and exits non-zero.

## Browser smoke test

- Two modes:
  - `index.html?smoke` runs every scenario and must end with PASS.
  - `index.html?smoke=selftest` adds one deliberately failing scenario. It ends with PASS only if exactly that scenario fails and every clean-up check still passes.
- Results go to the on-page panel, the console (`[smoke]` lines) and `window.TrussLabSmokeResult`.
- **Headless Chrome**: `python3 -I .claude/skills/trusslab-testing/scripts/browser_check.py` runs both modes in headless Google Chrome (throwaway profile, stdlib-only DevTools client) and exits 1 unless both are PASS; `--shots DIR` also saves screenshots at 1440, 1280, 1024, 820 and 390 px (phone emulation). Report it as "headless Chrome". It does not cover Safari or Firefox, real touch, or native pointer capture.
- Report browser verification only when it has actually been performed in a browser, whether by you through a connected browser tool, through `browser_check.py`, or by the user. If no browser is available, say so, list the smoke test as unverified, and give the user the manual verification steps in `docs/development/local-testing.md`.
- If the page loads without its styles, or a local server is needed, see `docs/development/local-testing.md`. A local server is a testing workaround only: never make the app or a test depend on one.

### How it works

- `script.js` installs `window.TrussLabTest` (version 2) only in smoke mode. Tests observe through it and drive the app with real DOM events. They never use `window.TrussLab`.
- Isolation:
  - smoke mode stores its sessions under its own keys (`T.storageKeys`), so the user's sessions are never read or written; the test compares every key in `T.userStorageKeys` before and after the run;
  - a scenario that simulates storage failures patches `Storage.prototype.getItem`/`setItem`/`removeItem` for the smoke-test keys only, and restores them in `finally`;
  - a scenario that loads a stored session with other settings calls `applyTestSettings()` afterwards, so later scenarios keep the test settings;
  - the whole application state is captured before the run and restored in a `finally` block, with pending autosaves cancelled;
  - every scenario has its own try/catch.

### Adding a scenario

- `scenario('name', async () => { ... })`. Start with `must(...)` for the preconditions it relies on. `must` stops the scenario; `check` records the result and carries on.
- Helpers:
  - `click(x, y)` and `drag(x0, y0, x1, y1)` take model coordinates in metres;
  - `key(k, target, mods)` returns the event, so `ev.defaultPrevented` shows whether the app handled the key; `ctrl(k, shift)`;
  - `setValue` and `setChecked` dispatch `change`; `press` clicks;
  - `loadExample(key)`, `openFile(text, name)`, `noAutosavePending()`, `savedSettings()`.
- Call `await settle()` after anything that triggers a solve (solves run on the next animation frame).
- Never trigger downloads, `confirm()` (the New button) or real file pickers. Leave the app in a state the next scenario's precondition accepts.

### What synthetic events cannot verify

- Native pointer capture: `canvas.setPointerCapture` is stubbed during the run and restored afterwards.
- Default browser actions: a synthetic Enter does not press a button, and a synthetic arrow key does not move a slider.
- The side-panel button branch that does not match the current window width.
- Opening files in browsers without `DataTransfer`, and the saved-session scenario in browsers that do not expose `Storage` (both reported as SKIP).

## Reporting results

- Give exact counts, and say where each check ran (jsc, Node, a stand-in page, or the user's browser).
- A run with any failure is not a pass. Explain every failure, even one you believe is an artefact of the environment.
- Never loosen a tolerance or delete a check to make a run pass. If a tolerance is genuinely wrong, say why and change it as a visible, reviewed decision.
