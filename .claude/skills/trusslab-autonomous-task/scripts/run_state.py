#!/usr/bin/env python3
"""State, limits and stop gate for a TrussLab autonomous run (see ../SKILL.md).

    python3 -I .claude/skills/trusslab-autonomous-task/scripts/run_state.py <command> ...

Each run lives in .claude/work/<slug>/ (gitignored): state.json (machine state, written
only by this script) and log.md (the plan, evaluations and findings, written by Claude;
this script appends to its event log). One run at a time may be unfinished.

Commands
  init SLUG --task-file FILE|- [--max-iterations 8] [--session ID]
  status [--slug SLUG]
  plan --phase TITLE ... --criterion TEXT ... [--revise --reason TEXT]
  approve [--note TEXT]                 after the maintainer approves the plan
  add-phase --title TITLE --reason TEXT  a phase within the approved scope
  begin-iteration --phase P --kind phase|fix|fix-minor --approach TEXT
  record-tests --result pass|fail --summary TEXT [--bundle PATH]
  end-iteration --outcome completed|attempted|failed|blocked|unverified --summary TEXT
  criterion ID --status met|open|failed --evidence TEXT
  record-review --bundle PATH --agents LIST
  set-next TEXT
  set-status blocked|abandoned --reason TEXT
  resume [--session ID] [--max-iterations N]
  complete
  stop-gate                             Stop hook: reads the hook input on stdin

Exit codes: 0 done, 1 refused (the message says why), 2 usage error,
3 iteration cap reached (the run is now 'capped').
"""
import argparse
import datetime
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
WORK = os.path.join(ROOT, ".claude", "work")
ACTIVE = ("planning", "running")             # the stop gate acts only on these
WAITING = ("awaiting-approval", "blocked")   # waiting for the maintainer
FINISHED = ("complete", "capped", "stalled", "abandoned")
PHASE_OUTCOMES = ("completed", "attempted", "failed", "blocked", "unverified")
KINDS = ("phase", "fix", "fix-minor")
PLAN_PLACEHOLDER = "_Write the plan here"
CLEARED = ("fixed", "false-positive", "pre-existing")
SCRIPT = "python3 -I .claude/skills/trusslab-autonomous-task/scripts/run_state.py"


class Refused(Exception):
    pass


def now():
    return datetime.datetime.now().isoformat(timespec="seconds")


def run_dir(slug):
    return os.path.join(WORK, slug)


def load(slug):
    with open(os.path.join(run_dir(slug), "state.json")) as f:
        return json.load(f)


def save(st, bump=True):
    if bump:
        st["seq"] += 1
    path = os.path.join(run_dir(st["slug"]), "state.json")
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(st, f, indent=2, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, path)


def event(st, text):
    st["history"].append({"seq": st["seq"] + 1, "time": now(), "event": text})
    with open(os.path.join(run_dir(st["slug"]), "log.md"), "a") as f:
        f.write("- %s  %s\n" % (now(), text))


def all_runs():
    if not os.path.isdir(WORK):
        return []
    runs = []
    for d in sorted(os.listdir(WORK)):
        if os.path.isfile(os.path.join(WORK, d, "state.json")):
            try:
                runs.append(load(d))
            except (OSError, ValueError):
                pass
    return runs


def current(slug=None):
    if slug:
        if not os.path.isfile(os.path.join(run_dir(slug), "state.json")):
            raise Refused("no run named %r" % slug)
        return load(slug)
    unfinished = [r for r in all_runs() if r["status"] not in FINISHED]
    if unfinished:
        return unfinished[0]
    runs = all_runs()
    if not runs:
        raise Refused("no autonomous run exists under .claude/work/")
    return max(runs, key=lambda r: r["created"])


def need(st, *statuses):
    if st["status"] not in statuses:
        raise Refused("run %r is %s; this needs status %s" % (st["slug"], st["status"], " or ".join(statuses)))


def find(items, ident, what):
    for it in items:
        if it["id"] == ident:
            return it
    raise Refused("no %s %r (have: %s)" % (what, ident, ", ".join(i["id"] for i in items) or "none"))


def open_iteration(st):
    its = st["iterations"]
    return its[-1] if its and its[-1]["outcome"] is None else None


def log_text(st):
    with open(os.path.join(run_dir(st["slug"]), "log.md")) as f:
        return f.read()


def open_severe_findings(st):
    """Rows of the log's findings table with severity Critical/High and an uncleared status."""
    text = log_text(st)
    m = re.search(r"^## Review findings\s*$(.*?)(?=^## |\Z)", text, re.S | re.M)
    rows = []
    for line in (m.group(1) if m else "").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 4 or not line.strip().startswith("|") or set(cells[0]) <= set("-: ") or cells[0].lower() == "id":
            continue
        if cells[2].lower() in ("critical", "high") and cells[3].lower() not in CLEARED:
            rows.append("%s (%s, %s)" % (cells[0], cells[2], cells[3]))
    return rows


LOG_TEMPLATE = """# Autonomous run: {slug}

Created {created}. Machine state is in `state.json` beside this file; run
`{script} status` to read it. This folder is gitignored: carry the outcome into the final
report (and into `docs/development/progress.md` for a milestone).

## Task (verbatim)

{task}

## Plan

{placeholder} (template in the skill, section "Plan"), then register it with `plan`._

## Decisions needing approval

## Iterations

<!-- One "### Iteration N evaluation" section per iteration, written before end-iteration. -->

## Test results

## Review findings

| ID | Source | Severity | Status | Disposition |
|---|---|---|---|---|

## Blockers

## Event log (appended by run_state.py)

"""


def cmd_init(a):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,47}", a.slug) or a.slug == "reviews":
        raise Refused("slug must be 2-48 characters of a-z, 0-9 and '-', and not 'reviews'")
    for r in all_runs():
        if r["status"] not in FINISHED:
            raise Refused("run %r is still %s: resume it, or end it with `set-status abandoned --reason ...` first"
                          % (r["slug"], r["status"]))
    if os.path.exists(run_dir(a.slug)):
        raise Refused("folder .claude/work/%s already exists: choose another slug" % a.slug)
    task = sys.stdin.read() if a.task_file == "-" else open(a.task_file).read()
    if not task.strip():
        raise Refused("the task text is empty")
    if not 1 <= a.max_iterations <= 8:
        raise Refused("--max-iterations must be between 1 and 8 at creation (the maintainer can raise it with resume)")
    session = a.session if a.session and "$" not in a.session and "{" not in a.session else None
    os.makedirs(run_dir(a.slug))
    st = {
        "version": 1, "slug": a.slug, "created": now(), "task": task.strip(), "session_id": session,
        "status": "planning", "status_reason": "investigating and writing the plan",
        "max_iterations": a.max_iterations, "iteration": 0, "phases": [], "criteria": [],
        "iterations": [], "tests": [], "reviews": [], "next": "write the plan",
        "seq": 0, "stop_gate": {"forced": 0, "last_key": None}, "history": [],
    }
    with open(os.path.join(run_dir(a.slug), "log.md"), "w") as f:
        f.write(LOG_TEMPLATE.format(slug=a.slug, created=st["created"], script=SCRIPT,
                                    task=st["task"], placeholder=PLAN_PLACEHOLDER))
    event(st, "init: max %d iterations; stop gate %s" % (
        a.max_iterations, "bound to session " + session if session else "INACTIVE (no session id)"))
    save(st)
    print("Created .claude/work/%s/ (state.json, log.md). Status: planning." % a.slug)
    if not session:
        print("WARNING: no session id, so the stop gate will not act for this run.")


def cmd_status(a):
    st = current(a.slug)
    it = open_iteration(st)
    print("Run: %s   status: %s (%s)" % (st["slug"], st["status"], st["status_reason"]))
    print("Task: %s" % st["task"].splitlines()[0][:160])
    print("Iterations: %d of %d used%s" % (st["iteration"], st["max_iterations"],
          "; open: #%d %s %s, approach: %s" % (it["n"], it["phase"], it["kind"], it["approach"]) if it else ""))
    print("Phases: " + ("; ".join("%s %s [%s]" % (p["id"], p["title"], p["status"]) for p in st["phases"]) or "none yet"))
    print("Criteria: " + ("; ".join("%s [%s]%s" % (c["id"], c["status"], " " + c["evidence"] if c["evidence"] else "")
                                    for c in st["criteria"]) or "none yet"))
    t = st["tests"][-1] if st["tests"] else None
    print("Last tests: " + ("%s at iteration %d: %s" % (t["result"], t["iteration"], t["summary"]) if t else "none recorded"))
    r = st["reviews"][-1] if st["reviews"] else None
    print("Last review: " + ("%s by %s at iteration %d" % (r["bundle"], r["agents"], r["iteration"]) if r else "none recorded"))
    severe = open_severe_findings(st)
    print("Open Critical/High findings in log.md: " + (", ".join(severe) if severe else "none"))
    failed = [i for i in st["iterations"] if i["outcome"] == "failed"]
    if failed:
        print("Failed attempts: " + "; ".join("#%d %s: %s" % (i["n"], i["phase"], i["approach"]) for i in failed))
    print("Stop gate: %s (continuations forced: %d of at most %d)" % (
        "bound to this run's session" if st["session_id"] else "inactive (no session id)",
        st["stop_gate"]["forced"], st["max_iterations"]))
    print("Next: %s" % (st["next"] or "(not set)"))
    print("Files: .claude/work/%s/log.md and state.json" % st["slug"])


def cmd_plan(a):
    st = current()
    if a.revise:
        need(st, "running", "blocked", "awaiting-approval")
        if not a.reason:
            raise Refused("--revise needs --reason")
    else:
        need(st, "planning")
    if open_iteration(st):
        raise Refused("end the open iteration first")
    if PLAN_PLACEHOLDER in log_text(st):
        raise Refused("write the plan into log.md (replace the placeholder under '## Plan') before registering it")
    if not a.phase or not a.criterion:
        raise Refused("a plan needs at least one --phase and one --criterion")
    if len(a.phase) > st["max_iterations"] - 2:
        raise Refused("%d phases leave no room for corrections within %d iterations: split the task"
                      % (len(a.phase), st["max_iterations"]))
    old = {p["title"]: p for p in st["phases"]}
    st["phases"] = [dict(old.get(t, {"title": t, "status": "pending"}), id="P%d" % (i + 1), title=t)
                    for i, t in enumerate(a.phase)]
    oldc = {c["text"]: c for c in st["criteria"]}
    st["criteria"] = [dict(oldc.get(t, {"text": t, "status": "open", "evidence": ""}), id="AC%d" % (i + 1), text=t)
                      for i, t in enumerate(a.criterion)]
    st["status"], st["status_reason"] = "awaiting-approval", (
        "plan revised: " + a.reason if a.revise else "plan written; waiting for the maintainer")
    st["next"] = "present the plan and wait for the maintainer's approval"
    event(st, "plan%s: %d phases, %d criteria%s" % (" revised" if a.revise else "", len(st["phases"]),
          len(st["criteria"]), "; " + a.reason if a.revise else ""))
    save(st)
    print("Plan registered; status awaiting-approval. Present it and stop until the maintainer approves.")


def cmd_approve(a):
    st = current()
    need(st, "awaiting-approval")
    st["status"], st["status_reason"] = "running", "plan approved" + (": " + a.note if a.note else "")
    st["stop_gate"]["last_key"] = None
    st["next"] = "begin the first pending phase"
    event(st, "approved" + (": " + a.note if a.note else ""))
    save(st)
    print("Status running.")


def cmd_add_phase(a):
    st = current()
    need(st, "running")
    if len(st["phases"]) + 1 > st["max_iterations"] - 2:
        raise Refused("too many phases for the iteration budget: revise the plan with the maintainer instead")
    pid = "P%d" % (len(st["phases"]) + 1)
    st["phases"].append({"id": pid, "title": a.title, "status": "pending"})
    event(st, "phase %s added: %s (%s)" % (pid, a.title, a.reason))
    save(st)
    print("Added %s." % pid)


def norm(text):
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def cmd_begin(a):
    st = current()
    need(st, "running")
    if open_iteration(st):
        raise Refused("iteration %d is still open: end it first" % st["iteration"])
    phase = find(st["phases"], a.phase, "phase")
    if phase["status"] == "completed" and a.kind == "phase":
        raise Refused("%s is already completed; use --kind fix or fix-minor for corrections" % a.phase)
    failed = [i for i in st["iterations"] if i["phase"] == a.phase and i["outcome"] == "failed"]
    if len(failed) >= 2:
        st["status"], st["status_reason"] = "blocked", "two failed attempts on %s; needs the maintainer" % a.phase
        event(st, "blocked: " + st["status_reason"])
        save(st)
        raise Refused(st["status_reason"] + ". Report both approaches and why they failed, then stop.")
    if any(norm(i["approach"]) == norm(a.approach) for i in failed):
        raise Refused("this approach already failed on %s; describe what is different this time" % a.phase)
    if st["iteration"] >= st["max_iterations"]:
        st["status"], st["status_reason"] = "capped", "iteration cap of %d reached" % st["max_iterations"]
        event(st, "capped at %d iterations" % st["max_iterations"])
        save(st)
        print("Iteration cap reached (%d). The run is capped: report what is done, what is not, and stop."
              % st["max_iterations"])
        return 3
    st["iteration"] += 1
    st["iterations"].append({"n": st["iteration"], "phase": a.phase, "kind": a.kind, "approach": a.approach,
                             "outcome": None, "summary": "", "seq_begin": st["seq"] + 1, "seq_end": None})
    if phase["status"] in ("pending", "failed", "attempted", "unverified", "blocked"):
        phase["status"] = "in-progress"
    st["stop_gate"]["last_key"] = None
    event(st, "iteration %d/%d begins: %s (%s) %s" % (st["iteration"], st["max_iterations"], a.phase, a.kind, a.approach))
    save(st)
    print("Iteration %d of %d open on %s." % (st["iteration"], st["max_iterations"], a.phase))
    return 0


def cmd_tests(a):
    st = current()
    need(st, "running")
    st["tests"].append({"seq": st["seq"] + 1, "iteration": st["iteration"], "result": a.result,
                        "summary": a.summary, "bundle": a.bundle})
    event(st, "tests %s at iteration %d: %s" % (a.result, st["iteration"], a.summary))
    save(st)
    print("Recorded.")


def cmd_end(a):
    st = current()
    need(st, "running")
    it = open_iteration(st)
    if not it:
        raise Refused("no open iteration")
    if not re.search(r"^### Iteration %d evaluation" % it["n"], log_text(st), re.M):
        raise Refused("write '### Iteration %d evaluation' in log.md first (the seven questions in the skill)" % it["n"])
    if a.outcome == "completed":
        passed = [t for t in st["tests"] if t["seq"] > it["seq_begin"] and t["result"] == "pass"]
        if not passed or st["tests"][-1]["result"] != "pass":
            raise Refused("'completed' needs a passing record-tests after the iteration's last change; "
                          "otherwise use 'unverified' or 'attempted'")
    it["outcome"], it["summary"], it["seq_end"] = a.outcome, a.summary, st["seq"] + 1
    phase = find(st["phases"], it["phase"], "phase")
    phase["status"] = a.outcome
    if a.outcome == "blocked":
        st["status"], st["status_reason"] = "blocked", a.summary
    event(st, "iteration %d ends: %s, %s" % (it["n"], a.outcome, a.summary))
    save(st)
    left = st["max_iterations"] - st["iteration"]
    print("Iteration %d closed as %s. %d iteration(s) left." % (it["n"], a.outcome, left))
    if st["status"] == "blocked":
        print("Run is blocked: report the blocker and stop.")


def cmd_criterion(a):
    st = current()
    need(st, "running")
    c = find(st["criteria"], a.id, "criterion")
    if a.status == "met" and not a.evidence.strip():
        raise Refused("'met' needs --evidence (a command and its result, or a file:line)")
    c["status"], c["evidence"] = a.status, a.evidence
    event(st, "%s %s: %s" % (a.id, a.status, a.evidence))
    save(st)
    print("Recorded.")


def cmd_review(a):
    st = current()
    need(st, "running")
    if not os.path.isfile(os.path.join(ROOT, a.bundle, "MANIFEST.md")):
        raise Refused("no MANIFEST.md in %s" % a.bundle)
    st["reviews"].append({"seq": st["seq"] + 1, "iteration": st["iteration"], "bundle": a.bundle, "agents": a.agents})
    event(st, "review recorded: %s by %s" % (a.bundle, a.agents))
    save(st)
    print("Recorded. Triage every finding into the log's findings table.")


def cmd_next(a):
    st = current()
    st["next"] = a.text
    save(st)
    print("Next: " + a.text)


def cmd_set_status(a):
    st = current()
    if st["status"] in FINISHED:
        raise Refused("run %r is already %s" % (st["slug"], st["status"]))
    st["status"], st["status_reason"] = a.status, a.reason
    event(st, "%s: %s" % (a.status, a.reason))
    save(st)
    print("Status %s." % a.status)


def cmd_resume(a):
    st = current()
    if st["status"] in ("complete", "abandoned"):
        raise Refused("run %r is %s and cannot be resumed" % (st["slug"], st["status"]))
    if a.max_iterations is not None:
        if a.max_iterations <= st["max_iterations"]:
            raise Refused("--max-iterations must exceed the current %d" % st["max_iterations"])
        st["max_iterations"] = a.max_iterations
    if st["status"] == "capped" and st["iteration"] >= st["max_iterations"]:
        raise Refused("the run is capped: only the maintainer can raise the cap (resume --max-iterations N)")
    if a.session and "$" not in a.session and "{" not in a.session:
        st["session_id"] = a.session
    if st["status"] in ("blocked", "stalled", "capped"):
        st["status"], st["status_reason"] = "running", "resumed by the maintainer"
    st["stop_gate"] = {"forced": 0, "last_key": None}
    event(st, "resumed (status %s, cap %d)" % (st["status"], st["max_iterations"]))
    save(st)
    cmd_status(argparse.Namespace(slug=st["slug"]))


def cmd_complete(a):
    st = current()
    need(st, "running")
    problems = []
    if open_iteration(st):
        problems.append("iteration %d is still open" % st["iteration"])
    problems += ["%s is %s" % (p["id"], p["status"]) for p in st["phases"] if p["status"] != "completed"]
    problems += ["%s is %s" % (c["id"], c["status"]) for c in st["criteria"] if c["status"] != "met"]
    last_change = max([i["seq_begin"] for i in st["iterations"]] or [0])
    if not st["tests"] or st["tests"][-1]["result"] != "pass" or st["tests"][-1]["seq"] < last_change:
        problems.append("no passing test run recorded after the last iteration began")
    significant = max([i["seq_begin"] for i in st["iterations"] if i["kind"] != "fix-minor"] or [0])
    if not any(r["seq"] > significant for r in st["reviews"]):
        problems.append("no independent review recorded after the last phase or fix iteration")
    severe = open_severe_findings(st)
    if severe:
        problems.append("unresolved Critical/High findings: " + ", ".join(severe))
    if problems:
        raise Refused("not complete:\n  - " + "\n  - ".join(problems))
    st["status"], st["status_reason"] = "complete", "all phases completed, criteria met, tests passing, reviewed"
    st["next"] = "final report to the maintainer; no commit without approval"
    event(st, "complete after %d iteration(s)" % st["iteration"])
    save(st)
    print("Run complete. Write the final report; do not commit.")


def cmd_stop_gate(_a):
    """Stop hook. Never raises: any problem lets Claude stop (fail open)."""
    try:
        data = json.load(sys.stdin)
        sid = data.get("session_id")
        runs = [r for r in all_runs() if r["status"] in ACTIVE and sid and r.get("session_id") == sid]
        if not runs:
            return 0
        st = runs[0]
        gate = st["stop_gate"]
        key = "%s|%d|%d" % (st["status"], st["iteration"], st["seq"])
        if gate["last_key"] == key or gate["forced"] >= st["max_iterations"]:
            why = ("stopped again without any recorded progress" if gate["last_key"] == key
                   else "the stop gate's continuation limit was reached")
            st["status"], st["status_reason"] = "stalled", why
            event(st, "stalled: " + why)
            save(st)
            print(json.dumps({"systemMessage": "TrussLab autonomous run '%s' marked stalled (%s). "
                                               "Resume with /trusslab-autonomous-task resume." % (st["slug"], why)}))
            return 0
        gate["forced"] += 1
        gate["last_key"] = key
        save(st, bump=False)
        print(json.dumps({"decision": "block", "reason": (
            "TrussLab autonomous run '{slug}' is still {status} (iteration {it} of {mx}). Do not stop silently "
            "and do not just repeat your last action. Evaluate first: run `{script} status`, re-read the latest "
            "evaluation in .claude/work/{slug}/log.md, then either continue with the next step of the approved "
            "plan, or, if you need the maintainer (plan approval, a decision, a blocker, repeated failure), "
            "record it with `{script} set-status blocked --reason \"...\"` (or register the plan with `plan`) and "
            "then stop with a report. If you stop again without recording progress, the run is marked stalled."
        ).format(slug=st["slug"], status=st["status"], it=st["iteration"], mx=st["max_iterations"], script=SCRIPT)}))
        return 0
    except Exception:
        return 0


def main(argv=None):
    ap = argparse.ArgumentParser(prog="run_state.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("init"); p.add_argument("slug"); p.add_argument("--task-file", required=True)
    p.add_argument("--max-iterations", type=int, default=8); p.add_argument("--session")
    p = sub.add_parser("status"); p.add_argument("--slug")
    p = sub.add_parser("plan"); p.add_argument("--phase", action="append", default=[])
    p.add_argument("--criterion", action="append", default=[]); p.add_argument("--revise", action="store_true")
    p.add_argument("--reason")
    p = sub.add_parser("approve"); p.add_argument("--note")
    p = sub.add_parser("add-phase"); p.add_argument("--title", required=True); p.add_argument("--reason", required=True)
    p = sub.add_parser("begin-iteration"); p.add_argument("--phase", required=True)
    p.add_argument("--kind", choices=KINDS, required=True); p.add_argument("--approach", required=True)
    p = sub.add_parser("record-tests"); p.add_argument("--result", choices=("pass", "fail"), required=True)
    p.add_argument("--summary", required=True); p.add_argument("--bundle")
    p = sub.add_parser("end-iteration"); p.add_argument("--outcome", choices=PHASE_OUTCOMES, required=True)
    p.add_argument("--summary", required=True)
    p = sub.add_parser("criterion"); p.add_argument("id")
    p.add_argument("--status", choices=("met", "open", "failed"), required=True); p.add_argument("--evidence", default="")
    p = sub.add_parser("record-review"); p.add_argument("--bundle", required=True); p.add_argument("--agents", required=True)
    p = sub.add_parser("set-next"); p.add_argument("text")
    p = sub.add_parser("set-status"); p.add_argument("status", choices=("blocked", "abandoned"))
    p.add_argument("--reason", required=True)
    p = sub.add_parser("resume"); p.add_argument("--session"); p.add_argument("--max-iterations", type=int)
    sub.add_parser("complete")
    sub.add_parser("stop-gate")
    a = ap.parse_args(argv)
    handlers = {"init": cmd_init, "status": cmd_status, "plan": cmd_plan, "approve": cmd_approve,
                "add-phase": cmd_add_phase, "begin-iteration": cmd_begin, "record-tests": cmd_tests,
                "end-iteration": cmd_end, "criterion": cmd_criterion, "record-review": cmd_review,
                "set-next": cmd_next, "set-status": cmd_set_status, "resume": cmd_resume,
                "complete": cmd_complete, "stop-gate": cmd_stop_gate}
    if not a.cmd:
        ap.print_help()
        return 2
    try:
        return handlers[a.cmd](a) or 0
    except Refused as e:
        print("Refused: %s" % e, file=sys.stderr)
        return 1
    except (OSError, ValueError, KeyError) as e:
        print("Error: %s: %s" % (type(e).__name__, e), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
