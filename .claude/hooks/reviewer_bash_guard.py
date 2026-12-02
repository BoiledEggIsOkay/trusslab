#!/usr/bin/env python3
"""PreToolUse guard for the TrussLab review agents: allow read-only shell commands only.

Registered in the frontmatter of .claude/agents/trusslab-*.md, so it runs only while a
review agent is running. It reads the hook input (JSON) on stdin and exits 0 to allow the
Bash call or 2 to block it (the reason on stderr goes back to the agent). Anything it
cannot parse is blocked: the guard fails closed.

    python3 -I reviewer_bash_guard.py engineering|regression  < hook-input.json

The regression auditor may additionally run the headless checks (check.sh, no arguments),
which only read the repository and print results.
"""
import json
import os
import shlex
import sys

CHECK_SH = ".claude/skills/trusslab-testing/scripts/check.sh"

READ_ONLY = {
    "grep", "egrep", "fgrep", "rg", "ls", "wc", "head", "tail", "cat", "nl", "cut",
    "sort", "uniq", "tr", "stat", "diff", "cmp", "comm", "basename", "dirname", "pwd",
    "echo", "printf", "true", "cd", "find", "git",
}
GIT_READ = {
    "diff", "log", "show", "status", "grep", "ls-files", "blame", "rev-parse",
    "merge-base", "cat-file", "shortlog", "describe", "ls-tree", "name-rev",
}
# Options that make an otherwise read-only command write files or run other programs.
BAD_OPTIONS = {
    "find": ("-exec", "-execdir", "-ok", "-okdir", "-delete", "-fprint", "-fprint0", "-fprintf", "-fls"),
    "rg": ("--pre", "--pre-glob"),
    "sort": ("-o", "--output", "--compress-program"),
    "tail": ("-f", "-F", "--follow"),
    "git": ("-c", "--config-env", "--exec-path", "--output", "--ext-diff", "-O",
            "--open-files-in-pager", "--upload-pack", "--receive-pack"),
}
SEPARATORS = {"|", "||", "&&", ";"}
SAFE_REDIRECT_TARGETS = {"/dev/null"}


class Blocked(Exception):
    pass


def check_segment(words, role, project_dir):
    if not words:
        raise Blocked("empty command")
    first = words[0]
    if "=" in first and not first.startswith("-"):
        raise Blocked("environment assignments before a command are not allowed")
    if role == "regression" and len(words) == 1:
        path = first[2:] if first.startswith("./") else first
        if path in (CHECK_SH, os.path.join(project_dir, CHECK_SH)):
            return
    name = os.path.basename(first)
    if name not in READ_ONLY:
        raise Blocked("'%s' is not on the read-only list" % first)
    if first != name:
        raise Blocked("call '%s' by its bare name" % name)
    bad = BAD_OPTIONS.get(name, ())
    for w in words[1:]:
        opt = w.split("=", 1)[0]
        if opt in bad or (name == "sort" and w.startswith("-o")):
            raise Blocked("option %s of %s can write files or run programs" % (opt, name))
    if name == "git":
        rest = list(words[1:])
        while rest and rest[0].startswith("-"):
            opt = rest.pop(0)
            if opt in ("-C", "--git-dir", "--work-tree") and rest:
                rest.pop(0)
        if not rest or rest[0] not in GIT_READ:
            raise Blocked("only read-only git subcommands are allowed (%s)" % ", ".join(sorted(GIT_READ)))


def check_command(command, role, project_dir):
    if not command.strip():
        raise Blocked("empty command")
    for bad in ("\n", "\r", "`", "$(", "<(", ">("):
        if bad in command:
            raise Blocked("command substitution, process substitution and multi-line commands are not allowed")
    lexer = shlex.shlex(command, posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    tokens = list(lexer)
    words = []
    i = 0
    while i < len(tokens):
        t = tokens[i]
        if t in SEPARATORS:
            check_segment(words, role, project_dir)
            words = []
        elif t in (">", ">>", "&>", ">|"):
            target = tokens[i + 1] if i + 1 < len(tokens) else ""
            if target not in SAFE_REDIRECT_TARGETS:
                raise Blocked("output redirection is allowed only to /dev/null")
            if words and words[-1] in ("1", "2"):
                words.pop()
            i += 1
        elif t == ">&":
            target = tokens[i + 1] if i + 1 < len(tokens) else ""
            if target not in ("1", "2"):
                raise Blocked("only 2>&1 style duplication is allowed")
            if words and words[-1] in ("1", "2"):
                words.pop()
            i += 1
        elif t == "<":
            i += 1  # input redirection reads a file
            if i >= len(tokens):
                raise Blocked("incomplete redirection")
        elif t and set(t) <= set("();<>|&"):
            raise Blocked("shell operator '%s' is not allowed" % t)
        else:
            words.append(t)
        i += 1
    check_segment(words, role, project_dir)


def main():
    role = sys.argv[1] if len(sys.argv) > 1 else ""
    project_dir = os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd())
    try:
        data = json.load(sys.stdin)
        if data.get("tool_name") not in (None, "Bash"):
            return 0
        command = (data.get("tool_input") or {}).get("command")
        if not isinstance(command, str):
            raise Blocked("no command found in the hook input")
        check_command(command, role, project_dir)
        return 0
    except Blocked as e:
        reason = str(e)
    except Exception as e:  # fail closed
        reason = "guard error (%s)" % type(e).__name__
    allowed = "grep, rg, find (no -exec/-delete), ls, cat, head, tail, wc, sort, diff, read-only git"
    if role == "regression":
        allowed += ", " + CHECK_SH
    sys.stderr.write(
        "Blocked by the TrussLab reviewer guard: %s. Reviewers are read-only: use Read, or one "
        "of: %s; no output redirection except to /dev/null. Do not try to work around this; "
        "report what you could not check instead.\n" % (reason, allowed))
    return 2


if __name__ == "__main__":
    sys.exit(main())
