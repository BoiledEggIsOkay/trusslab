#!/usr/bin/env python3
"""Prepare a review bundle for the TrussLab review agents.

    python3 -I .claude/skills/trusslab-review/scripts/prepare_review.py \
        --intent "one sentence on what the change does" [--criteria-file FILE] \
        [--base HEAD] [--paths FILE ...] [--run SLUG] [--no-tests] [--browser]

Writes a folder under .claude/work/ (gitignored) holding:
  MANIFEST.md        scope, base commit, diff hash, changed files, intent, criteria, test runs
  diff.patch         working tree against --base, including untracked files as new files
  tests-headless.txt verbatim output of check.sh, with its exit code (unless --no-tests)
  tests-browser.txt  verbatim output of browser_check.py (only with --browser)
With --run SLUG it goes to .claude/work/SLUG/reviews/round-N/, otherwise to
.claude/work/reviews/<timestamp>/. Prints the folder path, and warns when the diff is
identical to an earlier bundle's, so the same review is not run twice. Changes nothing
outside .claude/work/.
"""
import argparse
import datetime
import hashlib
import os
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
WORK = os.path.join(ROOT, ".claude", "work")
CHECK = os.path.join(ROOT, ".claude", "skills", "trusslab-testing", "scripts", "check.sh")
BROWSER = os.path.join(ROOT, ".claude", "skills", "trusslab-testing", "scripts", "browser_check.py")


def page_facing(path):
    """Files the page loads: the root .js/.html/.css files, fonts/, and the smoke test."""
    return ("/" not in path and path.endswith((".js", ".html", ".css"))) or path.startswith("fonts/") \
        or path == "test/browser-smoke.js"


def git(*args, ok=(0,)):
    p = subprocess.run(("git",) + args, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                       universal_newlines=True)
    if p.returncode not in ok:
        sys.exit("git %s failed: %s" % (" ".join(args), p.stderr.strip()))
    return p.stdout


def run_capture(cmd, path, timeout):
    started = datetime.datetime.now().isoformat(timespec="seconds")
    try:
        p = subprocess.run(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           universal_newlines=True, timeout=timeout)
        out, code = p.stdout, p.returncode
    except subprocess.TimeoutExpired as e:
        out, code = (e.output or "") + "\nTIMED OUT after %ss\n" % timeout, "timeout"
    with open(path, "w") as f:
        f.write("$ %s\n# started %s\n%s\n# exit code: %s\n" % (" ".join(cmd), started, out.rstrip(), code))
    return code, started


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--intent", required=True, help="one sentence: what the change is meant to do")
    ap.add_argument("--criteria-file", help="file with the acceptance criteria to copy into MANIFEST.md")
    ap.add_argument("--base", default="HEAD", help="commit to diff against (default HEAD)")
    ap.add_argument("--paths", nargs="*", default=[], help="limit the diff to these paths")
    ap.add_argument("--run", help="autonomous run slug: bundle goes under .claude/work/SLUG/reviews/")
    ap.add_argument("--no-tests", action="store_true", help="do not run check.sh")
    ap.add_argument("--browser", action="store_true", help="also run browser_check.py (headless Chrome)")
    a = ap.parse_args()

    base_sha = git("rev-parse", "--verify", a.base + "^{commit}").strip()
    paths = ["--"] + a.paths if a.paths else ["--", ".", ":(exclude).claude/work"]
    diff = git("diff", "--no-color", "--no-ext-diff", base_sha, *paths)
    stat = git("diff", "--stat=120", "--no-color", base_sha, *paths)
    names = [n for n in git("diff", "--name-only", base_sha, *paths).splitlines() if n]
    untracked = [u for u in git("ls-files", "--others", "--exclude-standard", *paths).splitlines() if u]
    for u in untracked:
        diff += git("diff", "--no-color", "--no-index", "--", "/dev/null", u, ok=(0, 1))
    if not diff.strip():
        sys.exit("No changes against %s%s: nothing to review." % (a.base, " in " + " ".join(a.paths) if a.paths else ""))
    digest = hashlib.sha256(diff.encode()).hexdigest()[:16]

    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    if a.run:
        parent = os.path.join(WORK, a.run, "reviews")
        if not os.path.isdir(os.path.join(WORK, a.run)):
            sys.exit("No autonomous run named %r under .claude/work/." % a.run)
        n = 1
        while os.path.exists(os.path.join(parent, "round-%d" % n)):
            n += 1
        out = os.path.join(parent, "round-%d" % n)
    else:
        parent = os.path.join(WORK, "reviews")
        out, n = os.path.join(parent, stamp), 1
        while os.path.exists(out):
            n += 1
            out = os.path.join(parent, "%s-%d" % (stamp, n))

    duplicates = []
    if os.path.isdir(parent):
        for d in sorted(os.listdir(parent)):
            m = os.path.join(parent, d, "MANIFEST.md")
            if os.path.isfile(m) and ("Diff hash: `%s`" % digest) in open(m).read():
                duplicates.append(os.path.relpath(os.path.join(parent, d), ROOT))
    os.makedirs(out)
    with open(os.path.join(out, "diff.patch"), "w") as f:
        f.write(diff)

    tests = []
    if not a.no_tests:
        code, when = run_capture(["sh", CHECK], os.path.join(out, "tests-headless.txt"), 600)
        tests.append("- Headless (`check.sh`), run by prepare_review.py at %s: exit code %s, output in `tests-headless.txt`" % (when, code))
    else:
        tests.append("- Headless (`check.sh`): not run for this bundle")
    if a.browser:
        code, when = run_capture(["python3", "-I", BROWSER], os.path.join(out, "tests-browser.txt"), 900)
        tests.append("- Browser smoke test (`browser_check.py`, headless Chrome, `?smoke` and `?smoke=selftest`) at %s: exit code %s, output in `tests-browser.txt`" % (when, code))
    else:
        page = [p for p in names + untracked if page_facing(p)]
        tests.append("- Browser smoke test: not run for this bundle%s" % (
            " (WARNING: page-facing files changed, so it is required before completion)" if page else ""))

    criteria = open(a.criteria_file).read().strip() if a.criteria_file else "(none supplied: judge against the intent and the project rules)"
    lines = diff.count("\n")
    manifest = """# Review bundle

- Created: {now}
- Repository: {root}
- Base: `{base}` ({base_sha})  Diff hash: `{digest}`  Diff size: {lines} lines
- Scope: {scope}

## Intent (the requester's claim, to be checked, not trusted)

{intent}

## Acceptance criteria

{criteria}

## Changed files

```
{stat}```
{untracked}
## Test runs captured in this bundle

{tests}

The runs above were made by the same prepare_review.py invocation that captured diff.patch, so they tested
exactly the working tree in the diff. Anything not listed here was not run for this bundle.
""".format(now=datetime.datetime.now().isoformat(timespec="seconds"), root=ROOT, base=a.base,
           base_sha=base_sha, digest=digest, lines=lines,
           scope=" ".join(a.paths) if a.paths else "whole working tree (excluding .claude/work/)",
           intent=a.intent, criteria=criteria, stat=stat,
           untracked=("\nUntracked (new) files included in the diff: " + ", ".join("`%s`" % u for u in untracked) + "\n") if untracked else "",
           tests="\n".join(tests))
    with open(os.path.join(out, "MANIFEST.md"), "w") as f:
        f.write(manifest)

    print(os.path.relpath(out, ROOT))
    print("\n".join(tests))
    if lines > 4000:
        print("NOTE: the diff has %d lines; consider --paths to give each reviewer a narrower scope." % lines)
    if duplicates:
        print("IDENTICAL DIFF to earlier bundle(s): %s. Nothing changed since then: reuse those "
              "review results instead of running the reviewers again." % ", ".join(duplicates))
    return 0


if __name__ == "__main__":
    sys.exit(main())
