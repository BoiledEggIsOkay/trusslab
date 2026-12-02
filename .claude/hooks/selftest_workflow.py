#!/usr/bin/env python3
"""Self-test for the TrussLab workflow scripts. Changes nothing in the repository.

    python3 -I .claude/hooks/selftest_workflow.py

Checks the reviewer Bash guard (allowed and blocked commands), the autonomous-run state
machine (plan gate, evidence gates, repeated-failure block, iteration cap, the completion
gate and the Stop hook) and the review-bundle script, running copies of the scripts in
temporary folders.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
GUARD = os.path.join(HERE, "reviewer_bash_guard.py")
RUN_STATE_REL = os.path.join(".claude", "skills", "trusslab-autonomous-task", "scripts", "run_state.py")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print("%s  %s%s" % ("ok  " if ok else "FAIL", name, "" if ok else "  [%s]" % detail))


def guard(role, command):
    data = json.dumps({"tool_name": "Bash", "tool_input": {"command": command}})
    p = subprocess.run([sys.executable, "-I", GUARD, role], input=data, universal_newlines=True,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=dict(os.environ, CLAUDE_PROJECT_DIR=ROOT))
    return p.returncode


def test_guard():
    allowed = ['grep -n "analyze(" design.js', "git diff HEAD -- model.js | head -50",
               "git -C . show HEAD:fea-core.js | grep -n elong", 'find . -name "*.js" -not -path "./.git/*"',
               'grep -rn "fetch(" --include=*.js . 2>/dev/null | wc -l', 'git grep -n "a|b; c" -- "*.js"',
               "ls -la test && wc -l test/*.js", "git log -L 10,20:model.js --oneline 2>&1"]
    blocked = ["touch x", "rm -rf test", "echo hi > model.js", "echo hi >> model.js", "grep x a; rm a",
               'find . -name "*.js" -delete', "find . -exec rm {} ;", "git diff --output=x.patch",
               "git -c core.pager=sh diff", "git commit -m x", "git checkout -- model.js", "git stash",
               "sort -o model.js model.js", "sort -omodel.js model.js", "rg --pre ./evil x", "echo $(rm a)",
               "echo `rm a`", "ls &", "GIT_EXTERNAL_DIFF=sh git diff", "python3 -c 1", "sed -i s/a/b/ a",
               "xargs rm < f", "cat a | sh", "/bin/rm x", "(rm x)", "ls\nrm x", "tee a < x", "cp a b",
               ".claude/skills/trusslab-testing/scripts/check.sh"]
    for c in allowed:
        check("guard allows (engineering): %s" % c, guard("engineering", c) == 0)
    for c in blocked:
        check("guard blocks (engineering): %s" % c.replace("\n", "\\n"), guard("engineering", c) == 2)
    check("guard allows check.sh for the regression auditor",
          guard("regression", ".claude/skills/trusslab-testing/scripts/check.sh") == 0)
    check("guard blocks check.sh followed by another command",
          guard("regression", ".claude/skills/trusslab-testing/scripts/check.sh; rm x") == 2)
    p = subprocess.run([sys.executable, "-I", GUARD, "engineering"], input="not json", universal_newlines=True,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    check("guard fails closed on unreadable input", p.returncode == 2)


class Sandbox:
    def __init__(self):
        self.dir = tempfile.mkdtemp(prefix="trusslab-workflow-")
        dst = os.path.join(self.dir, RUN_STATE_REL)
        os.makedirs(os.path.dirname(dst))
        shutil.copy(os.path.join(ROOT, RUN_STATE_REL), dst)
        self.script = dst

    def run(self, *args, stdin=""):
        p = subprocess.run([sys.executable, "-I", self.script] + list(args), input=stdin, universal_newlines=True,
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return p.returncode, p.stdout + p.stderr

    def state(self, slug):
        with open(os.path.join(self.dir, ".claude", "work", slug, "state.json")) as f:
            return json.load(f)

    def log_append(self, slug, text):
        with open(os.path.join(self.dir, ".claude", "work", slug, "log.md"), "a") as f:
            f.write(text)

    def write_plan(self, slug):
        path = os.path.join(self.dir, ".claude", "work", slug, "log.md")
        text = open(path).read()
        start = text.index("_Write the plan here")
        end = text.index("_", start + 1) + 1
        open(path, "w").write(text[:start] + "Goal: demo plan." + text[end:])

    def evaluation(self, slug, n):
        self.log_append(slug, "\n### Iteration %d evaluation\n1. ... 7. no revision.\n" % n)

    def stop(self, session):
        return self.run("stop-gate", stdin=json.dumps({"session_id": session, "hook_event_name": "Stop"}))

    def cleanup(self):
        shutil.rmtree(self.dir, ignore_errors=True)


def test_run_state():
    sb = Sandbox()
    try:
        S, slug, sid = sb.run, "demo-task", "session-123"
        code, out = S("init", slug, "--session", sid, "--task-file", "-", stdin="Add X.\nSecond line.")
        check("init creates a run", code == 0, out)
        code, out = S("init", "other", "--task-file", "-", stdin="Y")
        check("a second unfinished run is refused", code == 1, out)
        code, out = S("init", "bad slug", "--task-file", "-", stdin="Y")
        check("a bad slug is refused", code == 1, out)
        check("init stores the task verbatim", sb.state(slug)["task"] == "Add X.\nSecond line.")

        code, out = S("stop-gate", stdin=json.dumps({"session_id": "another-session"}))
        check("stop gate ignores other sessions", code == 0 and out.strip() == "", out)
        code, out = S("stop-gate", stdin="garbage")
        check("stop gate fails open on unreadable input", code == 0 and out.strip() == "", out)
        code, out = sb.stop(sid)
        check("stop gate blocks a silent stop while planning", code == 0 and json.loads(out)["decision"] == "block", out)
        code, out = sb.stop(sid)
        check("a second stop without progress marks the run stalled",
              code == 0 and "stalled" in out and sb.state(slug)["status"] == "stalled", out)
        code, out = S("resume", "--session", sid)
        check("resume from stalled", code == 0 and sb.state(slug)["status"] == "running", out)
        code, out = S("set-status", "blocked", "--reason", "back to planning for the test")
        st = sb.state(slug)
        st["status"] = "planning"
        json.dump(st, open(os.path.join(sb.dir, ".claude", "work", slug, "state.json"), "w"))

        code, out = S("plan", "--phase", "P one", "--criterion", "C one")
        check("plan is refused while log.md still has the placeholder", code == 1, out)
        sb.write_plan(slug)
        many = sum((["--phase", "p%d" % i] for i in range(7)), [])
        code, out = S("plan", *many, "--criterion", "c")
        check("a plan with more than 6 phases is refused", code == 1, out)
        code, out = S("plan", "--phase", "Model change", "--phase", "UI", "--criterion", "AC one", "--criterion", "AC two")
        check("plan registered, awaiting approval", code == 0 and sb.state(slug)["status"] == "awaiting-approval", out)
        code, out = sb.stop(sid)
        check("stop gate lets Claude stop while awaiting approval", code == 0 and out.strip() == "", out)
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "phase", "--approach", "a")
        check("no iteration before approval", code == 1, out)
        code, out = S("approve", "--note", "go")
        check("approve sets running", code == 0 and sb.state(slug)["status"] == "running", out)

        code, out = S("begin-iteration", "--phase", "P1", "--kind", "phase", "--approach", "direct approach")
        check("iteration 1 begins", code == 0, out)
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "phase", "--approach", "x")
        check("a second open iteration is refused", code == 1, out)
        code, out = S("end-iteration", "--outcome", "attempted", "--summary", "s")
        check("end-iteration refused without a written evaluation", code == 1, out)
        sb.evaluation(slug, 1)
        code, out = S("end-iteration", "--outcome", "completed", "--summary", "s")
        check("'completed' refused without a passing test record", code == 1, out)
        S("record-tests", "--result", "fail", "--summary", "model 3 failed")
        code, out = S("end-iteration", "--outcome", "failed", "--summary", "tests failed")
        check("iteration 1 ends as failed", code == 0, out)
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "fix", "--approach", "Direct approach!")
        check("repeating a failed approach is refused", code == 1, out)
        S("begin-iteration", "--phase", "P1", "--kind", "fix", "--approach", "second idea")
        sb.evaluation(slug, 2)
        S("end-iteration", "--outcome", "failed", "--summary", "still failing")
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "fix", "--approach", "third idea")
        check("two failed attempts on one phase block the run",
              code == 1 and sb.state(slug)["status"] == "blocked", out)
        code, out = sb.stop(sid)
        check("stop gate lets Claude stop when blocked", code == 0 and out.strip() == "", out)

        S("resume", "--session", sid)
        st = sb.state(slug)
        for it in st["iterations"]:
            it["outcome"] = "attempted"  # simulate the maintainer clearing the failures after a decision
        json.dump(st, open(os.path.join(sb.dir, ".claude", "work", slug, "state.json"), "w"))
        n = 2
        for phase in ("P1", "P2"):
            n += 1
            S("begin-iteration", "--phase", phase, "--kind", "phase", "--approach", "approach %d" % n)
            S("record-tests", "--result", "pass", "--summary", "all pass")
            sb.evaluation(slug, n)
            code, out = S("end-iteration", "--outcome", "completed", "--summary", "done")
            check("%s completed with a passing test record" % phase, code == 0, out)
        code, out = S("criterion", "AC1", "--status", "met")
        check("'met' refused without evidence", code == 1, out)
        S("criterion", "AC1", "--status", "met", "--evidence", "check.sh model 730/730")
        S("criterion", "AC2", "--status", "met", "--evidence", "smoke PASS")
        code, out = S("complete")
        check("complete refused without an independent review", code == 1 and "review" in out, out)
        bundle = os.path.join(".claude", "work", slug, "reviews", "round-1")
        os.makedirs(os.path.join(sb.dir, bundle))
        open(os.path.join(sb.dir, bundle, "MANIFEST.md"), "w").write("# Review bundle\n")
        S("record-review", "--bundle", bundle, "--agents", "engineering,regression")
        sb.log_append(slug, "")
        path = os.path.join(sb.dir, ".claude", "work", slug, "log.md")
        text = open(path).read().replace("|---|---|---|---|---|\n",
                                         "|---|---|---|---|---|\n| R1-E1 | engineering | High | confirmed | wrong sign |\n"
                                         "| R1-R1 | regression | Medium | deferred | doc count |\n", 1)
        open(path, "w").write(text)
        code, out = S("complete")
        check("complete refused with an open High finding", code == 1 and "R1-E1" in out, out)
        open(path, "w").write(text.replace("| High | confirmed |", "| High | fixed |"))
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "fix", "--approach", "fix the sign")
        S("record-tests", "--result", "pass", "--summary", "all pass")
        sb.evaluation(slug, n + 1)
        S("end-iteration", "--outcome", "completed", "--summary", "fixed")
        code, out = S("complete")
        check("a significant fix needs a follow-up review", code == 1 and "review" in out, out)
        S("record-review", "--bundle", bundle, "--agents", "engineering")
        code, out = S("complete")
        check("complete accepted when every gate is met", code == 0 and sb.state(slug)["status"] == "complete", out)
        code, out = sb.stop(sid)
        check("stop gate is silent after completion", code == 0 and out.strip() == "", out)
        code, out = S("status")
        check("status reports the finished run", code == 0 and "complete" in out, out)
    finally:
        sb.cleanup()


def test_cap():
    sb = Sandbox()
    try:
        S, slug = sb.run, "cap-test"
        S("init", slug, "--session", "s", "--task-file", "-", "--max-iterations", "3", stdin="T")
        sb.write_plan(slug)
        S("plan", "--phase", "only", "--criterion", "c")
        S("approve")
        for n in range(1, 4):
            S("begin-iteration", "--phase", "P1", "--kind", "fix" if n > 1 else "phase", "--approach", "try %d" % n)
            sb.evaluation(slug, n)
            S("end-iteration", "--outcome", "attempted", "--summary", "partial")
        code, out = S("begin-iteration", "--phase", "P1", "--kind", "fix", "--approach", "try 4")
        check("the iteration after the cap is refused with exit 3", code == 3, out)
        check("the run is marked capped", sb.state(slug)["status"] == "capped")
        code, out = S("resume")
        check("a capped run cannot resume without a higher cap", code == 1, out)
        code, out = S("init", "x", "--task-file", "-", "--max-iterations", "9", stdin="T")
        check("init refuses a cap above 8", code == 1, out)
        st = sb.state(slug)
        code, out = S("resume", "--max-iterations", "5")
        check("the maintainer can raise the cap explicitly", code == 0 and sb.state(slug)["status"] == "running", out)
        check("stop-gate continuations are bounded by the cap", st["max_iterations"] == 3)
    finally:
        sb.cleanup()


def test_gate_bound():
    sb = Sandbox()
    try:
        S, slug, sid = sb.run, "gate-bound", "sid"
        S("init", slug, "--session", sid, "--task-file", "-", "--max-iterations", "2", stdin="T")
        blocks = 0
        for i in range(10):
            code, out = sb.stop(sid)
            if out.strip() and json.loads(out).get("decision") == "block":
                blocks += 1
                S("set-next", "progress %d" % i)  # recorded progress changes the state each time
        check("the stop gate forces at most max_iterations continuations even with progress", blocks == 2,
              "blocks=%d" % blocks)
        check("then the run is stalled", sb.state(slug)["status"] == "stalled")
        S("set-status", "abandoned", "--reason", "test")
        code, out = S("init", "no-session", "--session", "${CLAUDE_SESSION_ID}", "--task-file", "-", stdin="T")
        check("an unsubstituted session id leaves the gate inactive", code == 0 and "WARNING" in out, out)
        code, out = sb.stop("${CLAUDE_SESSION_ID}")
        check("an inactive gate never blocks", out.strip() == "", out)
    finally:
        sb.cleanup()


def test_prepare_review():
    rel = os.path.join(".claude", "skills", "trusslab-review", "scripts", "prepare_review.py")
    d = tempfile.mkdtemp(prefix="trusslab-review-")
    try:
        os.makedirs(os.path.dirname(os.path.join(d, rel)))
        shutil.copy(os.path.join(ROOT, rel), os.path.join(d, rel))
        open(os.path.join(d, ".gitignore"), "w").write(".claude/work/\n")
        open(os.path.join(d, "model.js"), "w").write("// model\n")
        g = lambda *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid"] + list(a),
                                      cwd=d, stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
        g("init", "-q"); g("add", "-A"); g("commit", "-qm", "base")

        def prep(*a):
            p = subprocess.run([sys.executable, "-I", os.path.join(d, rel), "--no-tests"] + list(a), cwd=d,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
            return p.returncode, p.stdout + p.stderr
        code, out = prep("--intent", "x")
        check("prepare_review refuses when nothing changed", code == 1 and "nothing to review" in out, out)
        open(os.path.join(d, "model.js"), "a").write("// change\n")
        open(os.path.join(d, "new.js"), "w").write("// new file\n")
        code, out = prep("--intent", "first")
        folder = out.splitlines()[0] if out else ""
        patch = open(os.path.join(d, folder, "diff.patch")).read() if code == 0 else ""
        check("the bundle holds tracked changes and untracked new files", "// change" in patch and "new.js" in patch, out)
        check("a page-facing change warns that the browser smoke test is required", "WARNING" in out, out)
        code, out2 = prep("--intent", "again")
        check("an identical diff gets its own folder and an IDENTICAL warning",
              code == 0 and out2.splitlines()[0] != folder and "IDENTICAL DIFF" in out2, out2)
        g("checkout", "-q", "--", "model.js"); os.remove(os.path.join(d, "new.js"))
        open(os.path.join(d, "notes.md"), "w").write("docs\n")
        code, out = prep("--intent", "docs")
        check("a documentation-only change does not ask for the browser smoke test", code == 0 and "WARNING" not in out, out)
        code, out = prep("--intent", "x", "--run", "missing")
        check("--run with an unknown run is refused", code != 0, out)
        check("prepare_review writes nothing outside .claude/work", g("status", "--short").stdout.strip() == "?? notes.md")
    finally:
        shutil.rmtree(d, ignore_errors=True)


if __name__ == "__main__":
    test_guard()
    test_run_state()
    test_cap()
    test_gate_bound()
    test_prepare_review()
    failed = results.count(False)
    print("%d passed, %d failed" % (len(results) - failed, failed))
    sys.exit(1 if failed else 0)
