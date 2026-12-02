---
name: trusslab-autonomous-task
description: Bounded autonomous execution of one complex TrussLab task, started only by the maintainer. Investigate, write a phased plan with acceptance criteria, wait for approval, then implement phase by phase with a progress evaluation after every iteration, independent reviews, corrections and verification, within a hard cap of 8 iterations, with persistent state that survives context compaction. Stops for approval, blockers, repeated failure or the cap. Never commits.
disable-model-invocation: true
argument-hint: "<task description> | status | resume | stop"
hooks:
  Stop:
    - hooks:
        - type: command
          command: python3 -I "$CLAUDE_PROJECT_DIR/.claude/skills/trusslab-autonomous-task/scripts/run_state.py" stop-gate
          timeout: 10
---

# TrussLab autonomous task

The maintainer started this with: `$ARGUMENTS`

This skill adds a bounded loop on top of `trusslab-milestone-workflow`; it never replaces it. Everything in that workflow and in `CLAUDE.md` still holds: scope discipline, inspect before planning, tests, diff review, documentation, an honest report, **no commit**, and stop at the end. What changes is that, once the maintainer has approved the plan, you carry the approved phases through without waiting for review between them.

`S` below stands for `python3 -I .claude/skills/trusslab-autonomous-task/scripts/run_state.py`.

## Arguments

- `status`: run `S status` and summarise it. Change nothing.
- `resume`: run `S resume --session ${CLAUDE_SESSION_ID}`, read the run's `log.md`, then continue from "Next". If the maintainer raised the cap in their message, add `--max-iterations N` (never on your own initiative).
- `stop`: run `S set-status abandoned --reason "<the maintainer's words>"` and report where the work stands.
- Anything else is a new task: start at "1. Set up".

If at any point the maintainer tells you to pause or stop, record it (`set-status blocked` or `abandoned`) before you reply.

## Limits

- **8 iterations at most** per task, counting every implementation pass: each phase attempt and each correction cycle after a failed test or a reviewer finding. `begin-iteration` refuses the ninth and marks the run `capped`. Only the maintainer can raise the cap.
- **Two failed attempts on the same phase** block the run; an attempt that repeats a failed approach is refused. Present both approaches and the evidence to the maintainer.
- **The stop gate** (this skill's Stop hook) acts only for this session's run while it is `planning` or `running`. If you end a turn there without recording a gate (plan registered, blocked, complete), it sends you back once with an instruction to evaluate; ending a turn again without recorded progress marks the run `stalled`. It never acts on other sessions or after the run ends. Claude Code's own limit on consecutive Stop-hook continuations also applies.
- No permission changes, no plugin installs, no global settings edits, no `fea-core.js` change unless the approved plan says so, no commit or push.

## 1. Set up

1. Choose a short slug (`a-z`, `0-9`, `-`). Write the task text exactly as given to the run:
   ```sh
   S init <slug> --session ${CLAUDE_SESSION_ID} --task-file - <<'EOF'
   <the maintainer's task, verbatim>
   EOF
   ```
   The run lives in `.claude/work/<slug>/` (gitignored): `state.json` (machine state; only the script writes it) and `log.md` (yours to write; the script appends events at the end).
2. Load the skills the task needs: always `trusslab-milestone-workflow` and `trusslab-testing`; `trusslab-architecture` for files, globals, formats; `trusslab-engineering-rules` (and the matching reference) for anything computed, stored or shown to learners; `trusslab-ui-design` for anything visible.

## 2. Plan (status `planning`)

Investigate first (milestone workflow §2): read the code the task touches and its callers, note current behaviour, hidden dependencies, existing tests and the architectural risks. Then replace the plan placeholder in `log.md` with:

```
## Plan
Goal: <one or two sentences>
Affected files and dependencies: <files; who calls them; globals, formats, storage keys involved>
Risks: <architectural and engineering risks found while inspecting>
Acceptance criteria (each objectively checkable: a command and its expected result, a test name, a file:line property):
- AC1 ...
Phases (at most 6, fewer is better: each needs room for corrections within 8 iterations):
### P1 <title>
- Objective / Files / Changes / Risks
- Criteria: AC1, AC3
- Tests: <new and existing checks; browser smoke if page-facing>
- Verification: <how completion will be shown>
Not verifiable here: <e.g. Safari, Firefox, a physical phone>
```

Write anything the maintainer must decide under "Decisions needing approval" (a format change, a new global or file, an engineering convention, anything the task leaves open without a sensible default). Then register the plan:

```sh
S plan --phase "<P1 title>" --phase "<P2 title>" --criterion "<AC1 text>" --criterion "<AC2 text>"
```

This sets `awaiting-approval`. Present the plan (goal, phases, criteria, risks, decisions) in your reply and **stop**. No edits to repository files before approval. When the maintainer approves (in their words, possibly with changes), apply the changes to the plan (`S plan --revise --reason ...` if phases or criteria change, which needs approval again), then `S approve --note "<what they said>"`.

## 3. Iterate (status `running`)

For each iteration:

1. `S begin-iteration --phase P<n> --kind phase|fix|fix-minor --approach "<what you will do, concretely>"`. Use `fix` for corrections after failed tests or confirmed findings that change logic, `fix-minor` only for comments, text or Low findings that change no behaviour. Exit code 3 means the cap is reached: go to "6. Stop".
2. Implement the phase as planned, following the milestone workflow §4 (tests first for a bug fix, characterisation for a refactor, DOM-free logic, `fea-core.js` untouched).
3. Run `check.sh`; for page-facing changes also `browser_check.py` (both smoke modes). Record the outcome as it is: `S record-tests --result pass|fail --summary "<counts, where it ran>"`. Copy the counts into "Test results" in `log.md`.
4. Write `### Iteration <n> evaluation` under "Iterations" in `log.md`, answering briefly:
   1. What was this iteration supposed to accomplish?
   2. What was actually accomplished (files, functions, tests)?
   3. Which acceptance criteria are now satisfied, with evidence?
   4. Which remain open?
   5. Any unexpected consequences (other callers, formats, UI, performance)?
   6. Was any established requirement violated (`CLAUDE.md` hard constraints, engineering restrictions, the approved plan)?
   7. Should the plan be revised? (Within scope: `S add-phase`. Changing criteria or scope: `S plan --revise`, which goes back to the maintainer.)
5. `S end-iteration --outcome <completed|attempted|failed|blocked|unverified> --summary "..."`. Use the words precisely: `completed` only with a passing test record after the change (the script refuses otherwise), `unverified` when the work is done but not yet shown to work, `attempted` when partly done, `failed` when the approach did not work, `blocked` when you cannot continue without the maintainer.
6. Update criteria with evidence: `S criterion AC2 --status met --evidence "check.sh: model 730/730 (jsc)"`.
7. `S set-next "<the single next action>"`, then continue.

When a test fails, the next iteration is a `fix` with a different, stated approach. When the same idea fails twice, stop and report.

## 4. Review gates

Use `trusslab-review` (both agents, `--run <slug>`) after each phase that changes calculations, the model or file format, storage, test infrastructure or page behaviour, and in any case once after the last phase. Never after every edit, and never twice on an unchanged diff (the bundle script warns). Then:

- `S record-review --bundle <folder> --agents engineering,regression`.
- Add every finding to the table under "Review findings" in `log.md`: `| R1-E2 | engineering | High | confirmed | <one line> |`, with the status vocabulary of `trusslab-review` §3 (`confirmed`, `fixed`, `false-positive`, `pre-existing`, `deferred`, `needs-decision`). Verify each finding yourself before classifying it.
- Fix confirmed findings in `fix` iterations (they count towards the 8). After significant corrections (Critical or High, or changes to calculations, storage or interfaces), run a follow-up review with SendMessage to the same reviewers.
- A `needs-decision` finding, or a Critical or High finding you cannot resolve, blocks the run: `S set-status blocked --reason ...`, present it, and stop.

## 5. Complete

`S complete` checks that every phase is `completed`, every criterion is `met`, a passing test run follows the last iteration, an independent review follows the last non-minor iteration, and no Critical or High finding in `log.md` is unresolved. If it refuses, do what it lists (within the cap) or stop as blocked.

Then do milestone workflow §6–§8: full diff review (`git status` must show no stray files; `.claude/work/` is ignored), documentation (`README.md`, `CLAUDE.md` roadmap when a milestone is done, the skills if a convention changed, `docs/development/progress.md` for a milestone), and the report in the workflow's format, plus a short "Autonomous run" section: iterations used of the cap, each phase with its status, each criterion with its evidence, and the review findings table with dispositions. Medium and Low findings that were deferred are listed with their reason.

## 6. Stop

Stop, with a report, in each of these cases, after recording the state with the script:

| Situation | Record | Report |
|---|---|---|
| Plan written | `plan` (sets `awaiting-approval`) | the plan and the decisions needed |
| Decision needed, blocker, environment problem | `set-status blocked --reason` | what blocks, what you tried, what you need |
| Two failed attempts | set by `begin-iteration` | both approaches and the evidence |
| Cap reached | set by `begin-iteration` (`capped`) | what is done, what is not, what to do next |
| Done | `complete` | the final report |

Never commit. The maintainer reviews and commits (milestone workflow §9).

## After compaction or in a new session

Run `S status` first and read `.claude/work/<slug>/log.md`; they hold the task, the approved plan, completed phases, test results, findings, blockers and the next action. In a new session, the maintainer resumes with `/trusslab-autonomous-task resume`, which rebinds the stop gate to the new session.
