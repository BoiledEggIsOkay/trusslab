---
name: trusslab-review
description: Independent review of a TrussLab change by the two read-only review agents, trusslab-engineering-reviewer (mathematics, engineering rules, architecture) and trusslab-regression-auditor (regressions, tests, file:// compatibility), followed by verification and triage of every finding. Use at the review gate of a milestone or other substantial change (milestone workflow step 6), at the review gate of an autonomous task, or when the maintainer asks for an engineering or regression review. Do not use it after minor edits, for documentation-only changes, or again when nothing has changed since the last review.
argument-hint: "[both|engineering|regression] [--base REF] [--paths FILE ...]"
---

# Independent review of a TrussLab change

Two agents in `.claude/agents/` review a change independently of you and of each other:

| Agent | Looks at | Model |
|---|---|---|
| `trusslab-engineering-reviewer` | Direct Stiffness Method, supports, loads, settlements, λ, cases, combinations, self-weight, design checks, units, numerical stability, DOM-free layering and the file:// architecture | opus, high effort |
| `trusslab-regression-auditor` | broken behaviour and interfaces, data and session compatibility, test adequacy and honesty, browser smoke runs, file:// compatibility | sonnet, medium effort |

Both have `Read` and a `Bash` that a guard hook (`.claude/hooks/reviewer_bash_guard.py`) limits to read-only commands; they cannot write, fix or commit. You stay responsible for the change: a reviewer's finding is evidence to check, not an order.

## When to review, and when not

- **Review**: after a meaningful implementation phase or before reporting a milestone or substantial change: anything that changes what TrussLab calculates, stores, imports or exports, page behaviour, storage, test infrastructure, or more than one file of logic.
- **Do not review**: after each small edit, for documentation-only or comment-only changes, or when `prepare_review.py` reports the diff is identical to an earlier bundle. At most one review round per phase; a follow-up round only after significant corrections.
- When invoked as `/trusslab-review engineering` or `/trusslab-review regression`, run only that agent; `--base` and `--paths` pass through to the bundle script.
- Pick the agent that matches the change when only one matters: an engineering-only formula change needs the engineering reviewer; a UI or storage change with no new mathematics needs the regression auditor. The default is both.

## 1. Prepare the bundle

Run the headless checks fresh and capture the diff in one step:

```sh
python3 -I .claude/skills/trusslab-review/scripts/prepare_review.py --intent "<one sentence>" \
    [--criteria-file <file>] [--run <slug>] [--browser] [--base <ref>] [--paths <files>]
```

- `--run <slug>` inside an autonomous task (the bundle goes under that run); otherwise it goes to `.claude/work/reviews/<timestamp>/`. `.claude/work/` is gitignored.
- `--browser` when anything the page loads changed (the root `.js`, `.html` and `.css` files, `fonts/`, `test/browser-smoke.js`): it runs both smoke modes in headless Chrome and captures the output. If headless Chrome is unavailable, the manifest says the smoke test was not run, and that is what the reviewers will see.
- `--criteria-file` copies the acceptance criteria into the manifest (in an autonomous task, write them to a file in the run folder first).
- `--paths` narrows a large diff (the script warns above 4000 lines).
- Read the script's output: it prints the folder, what ran, and whether the diff is identical to an earlier bundle.

## 2. Launch the reviewers

Launch both in one message so they run in parallel, each with the same short prompt. Do not paste the diff, test output or your own explanation of why the change is right: the bundle holds the evidence, and the reviewers must form their own view.

```
Review bundle: <folder printed by prepare_review.py> (read MANIFEST.md first).
Change in one sentence: <intent>.
Specific risks I want checked, if any: <one line each, or "none">.
Report in your standard format.
```

Note each agent's id from its result. For a follow-up round, send the new bundle path to the same agent with SendMessage ("Corrections since your review are in <folder>; check whether findings E1, E3 are resolved and whether the corrections introduced anything new"). That reuses its context instead of starting cold. If the id is gone (new session), launch a fresh agent with the full prompt.

## 3. Verify and triage every finding

For each finding, open the cited lines yourself and establish whether it is real: reproduce it with a headless test or a short jsc/Node check in the scratchpad, or trace the code path. Then classify it:

| Status | Meaning |
|---|---|
| `confirmed` | real; to be fixed (or `fixed` once done, with the test that proves it) |
| `false-positive` | not real; give the specific reason (the code or rule the reviewer misread) |
| `pre-existing` | real but not introduced by this change: report under "Found, not fixed" |
| `deferred` | real, Medium or lower, not worth fixing in this change: say why |
| `needs-decision` | depends on an architectural or engineering decision: present it to the maintainer |

Do not accept a recommendation just because a reviewer made it, and do not dismiss a finding just because your implementation looked right to you. A reviewer's severity can be wrong in either direction: say so and why.

## 4. Correct, retest, and decide on a follow-up round

- Fix confirmed findings as part of the same task. A fix of a real bug gets a regression test that was seen failing before the fix (`trusslab-testing`).
- Re-run the affected checks (always `check.sh`; the browser smoke test when page-facing files changed).
- Ask for a follow-up round only when the corrections were significant: a fix of a Critical or High finding, or a change to calculations, storage or interfaces. A corrected comment or a Low finding does not need one.

## Completion rule

A change is not complete while a confirmed Critical or High finding is unresolved. Medium and Low findings are fixed or documented with a reason according to their impact. Findings that need an architectural or engineering decision go to the maintainer, not into a silent choice.

## Recording the outcome

In the step report (milestone workflow §8), add an "Independent review" section: the bundle path, which agents ran, and a table of findings with source, severity, status and a one-line disposition. In an autonomous task, the same table lives in the run's `log.md` (see `trusslab-autonomous-task`).
