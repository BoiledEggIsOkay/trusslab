# Local testing on a development machine

Notes for running TrussLab and its tests while developing it. Nothing here is a requirement for people who use TrussLab: the app runs by double-clicking `index.html`, with nothing installed.

The maintainer's machine is a Mac (MacBook Air M2) running Chrome, with the project in `~/Downloads/trusslab` and no Node installed. The notes below come from that setup, but apply to any Mac.

## Opening the app

Double-click `index.html`. If the page shows plain text and unstyled sliders on a white background, the browser loaded `index.html` but not the files beside it (`style.css`, `fonts/`, `fea-core.js`, `model.js`, `education.js`, `design.js`, `lessons.js`, `script.js`). If the page is styled but uses a system font instead of IBM Plex, the browser refused the font files in `fonts/` for the same reason.

### macOS protected folders

macOS protects the Downloads, Documents and Desktop folders. When you double-click a file in one of them, the browser gets access to that one file only. It can read the neighbouring files only if it has permission for the whole folder; otherwise Chrome refuses them.

To confirm, open Chrome's console (⌥⌘J). Each refused file shows `Failed to load resource: net::ERR_ACCESS_DENIED`. In Terminal, `ls -l@` shows a `com.apple.macl` attribute on the opened file only: that is how macOS records the single-file permission.

Fix it in either of these ways:

1. System Settings → Privacy & Security → Files & Folders → Google Chrome → turn on the folder (for example "Downloads Folder"). Quit Chrome completely (⌘Q), reopen it, and open `index.html` again.
2. Keep the project in a folder that is not protected, such as `~/Projects/trusslab`. If Claude Code is running in the old folder, restart it from the new one.

## Optional: a local HTTP server

```sh
cd ~/Downloads/trusslab && python3 -m http.server 8000
```

Then open `http://localhost:8000/index.html` (add `?smoke` for the smoke test), and stop the server with Ctrl+C.

This is a testing workaround only, not a way to run TrussLab, and it must never become a runtime requirement:

- Every feature must keep working from `file://`. Do not add code, documentation or tests that need a server.
- A server hides restrictions that apply to `file://` pages (for example on modules and `fetch()`). After any change to how files are loaded, also check the double-click route.
- Browser storage is kept per origin. `http://localhost:8000` has its own saved session, separate from the `file://` one, and neither affects the other.

## Headless checks

```sh
.claude/skills/trusslab-testing/scripts/check.sh
```

This runs from any folder. It uses Node if it is installed; otherwise it uses the JavaScript engine built into macOS, at `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc`.

## Browser smoke test: manual verification

1. Close any other TrussLab tabs. They write the saved session, which the smoke test checks is left untouched.
2. Open `index.html`, add `?smoke` to the end of the address, and press Enter. Keep the tab in front and don't touch it for about 10 seconds: browsers pause the animation frames that the app solves and draws on in background tabs.
3. Expected: the panel in the top-right corner ends with "TrussLab smoke test: PASS". One SKIP is normal, for the side-panel branch that doesn't match the window width. A browser without `DataTransfer` also skips the file-opening checks.
4. Open `index.html?smoke=selftest`. Expected: PASS, with exactly one failure, the deliberate one.
5. Optional: make the window 1100 px wide or less and run `?smoke` again, to cover the narrow-window panel branch.
6. Optional: open plain `index.html` on a phone, or in the browser's device mode at 390 px, and check the view-only layout: the note under the header, the canvas, then the Inspector and the workspace panel stacked; drawing tools and edit forms disabled.
7. Open plain `index.html`. Your previous session and your lesson progress should come back as before. In the browser's developer tools (Application or Storage → Local Storage), `trusslab.learn.v1` must be unchanged; `trusslab.learn.v2` is written at the first start that finds version 1 facts to merge, and whenever a lesson records something (since milestone 2.6 the lessons record only there).

To report the result, send the summary line from each run and any FAIL lines. The browser console shows the same lines, prefixed `[smoke]`.

## Browser smoke test in headless Chrome

```sh
python3 -I .claude/skills/trusslab-testing/scripts/browser_check.py               # both smoke modes
python3 -I .claude/skills/trusslab-testing/scripts/browser_check.py --shots /tmp/tl # and screenshots
```

The script starts Google Chrome headless with a throwaway profile (your Chrome profile and its storage are never touched), opens `index.html?smoke` and `index.html?smoke=selftest` as `file://` pages, waits for `window.TrussLabSmokeResult`, prints both verdicts and any FAIL lines, and exits with 1 unless both are PASS. With `--shots DIR` it also saves screenshots at 1440 × 900, 1280 × 800, 1024 × 768, 820 × 1180 and 390 × 844 (phone, with touch emulation). It uses only the Python standard library and talks to Chrome through its DevTools protocol; set `CHROME` to the browser binary if it is not at `/Applications/Google Chrome.app`.

This is a development aid, like the local server: the app never depends on it. It does not replace a run in a visible browser for things a headless page cannot show (native pointer capture, real touch, font rendering on your screen), and it drives Chrome only: Safari and Firefox still need a manual run.

## Browser storage for `file://` pages (milestone 2.5)

TrussLab keeps sessions and learning progress in `localStorage`. Pages opened from `file://` do not have an ordinary web origin, and browsers disagree about which `file://` pages share one storage area. This was checked on 2026-12-08 on macOS with throwaway browser profiles: two probe pages in different folders wrote and read one test key, and the real `index.html` was opened at its `file://` address. No user profile or user progress was touched.

| Browser (version) | How it was checked | Same file, reopened | Another file, same folder | A file in another folder |
|---|---|---|---|---|
| Google Chrome 158.0.8127.108 | headless (`--headless=new --dump-dom`) | data kept | **shared** | **shared** (`location.origin` is `file://`) |
| Mozilla Firefox 158.0.1 | headless (`--headless --screenshot`) | data kept | separate | separate (`location.origin` is `null`; storage is kept per file) |
| Safari | **NOT TESTED** (it cannot be driven headless without changing its settings; the maintainer accepted this gap on 2026-12-13) | — | — | — |

What this means:

- **Chrome (and probably other Chromium browsers)**: every local HTML page shares one storage area. Two copies of TrussLab in different folders see the same session and the same progress, and so do an older and a newer copy, which is the case the version 1 → version 2 progress design protects (architecture §10.1, §10.4). Any other local HTML page could read the progress, which holds no names and no free text, only item ids, results and times (architecture §10.5).
- **Firefox**: storage belongs to the file. Moving or renaming the TrussLab folder, or opening another copy, starts with no saved session or progress. The old data is not lost: it is still there for the old path. Nothing in TrussLab writes over it.
- **Safari**: to check by hand, put a copy of `index.html` in two folders, open the first, do one lesson exercise, then open the second, and see whether the Learn home shows the same lesson progress. Report the result here. Until then Safari is **NOT TESTED**, and nothing about its `file://` storage is claimed.

The real page was checked at its `file://` address in headless Chrome, with a throwaway profile seeded by a probe page in another folder, which works because Chrome shares the storage:

- a stored version 2 record with unknown fields: left byte-for-byte unchanged by start-up;
- unreadable version 2 text: copied to `trusslab.learn.v2.unreadable`, and the original left in place;
- a record saved by a newer TrussLab (version 3): unchanged, and the Learn home shows "Your progress was saved by a newer TrussLab";
- `trusslab.learn.v1`: unchanged in every case.

Not checked: a real double-click from Finder, a visible-browser reload, and Safari (NOT TESTED, gap accepted by the maintainer on 2026-12-13).

Manual checks of Phase 2 (milestones 2.7 and 2.8), not automated because a synthetic page cannot do them:

- **A real reload keeps the learning states (VS9).** In a visible browser, open `index.html`, complete lesson 6's check (both questions right the first time), reload, and see "1 of 6 complete" on the Learn home.
- **A real click commits a typed value (I11).** Open a lesson's model ("Open “A-frame”"), select a node, type a new X in the Inspector without pressing Enter, then click "Back to my project". Reopen the lesson model: the node has the typed X, and the project has not changed.
- **A real reload discards experiments (I13).** Open an experiment, change it, reload: the lesson offers "Open", not "Resume the experiment".

Performed on 2026-12-14 on macOS, on the `file://` page in visible browser windows with throwaway profiles. The mouse and keyboard input was generated by the browser's own automation protocol (trusted events, not `dispatchEvent`), and the reloads were real:

| Check | Chrome 159.0.8154.59 | Firefox 162.0 | Safari 27.2 |
|---|---|---|---|
| VS9, I11 and I13 above | pass | pass | **NOT TESTED** |
| Keyboard only: course, lesson 6, glossary, experiment bar; and O1, O2, F1 with checks, test-out, definition dialog and review, in a scratch copy with the drafts set to `ready` | pass, after the focus corrections made that day | pass, after the same corrections | **NOT TESTED** |
| `?smoke` | pass (headless) | pass (headless), since the Design scenario accepts M8 or M9 of the Pratt truss: they are mirror images with the same SF 2.44, and rounding decides which is named | **NOT TESTED** |

Safari refuses automation unless "Allow remote automation" is turned on in its settings, so it needs a person: do the three checks above and one `?smoke` run. Firefox, like Chrome, needs permission for the Downloads folder when it is opened normally (see "macOS protected folders"). No screen reader was used. A typed experiment parameter (none is shipped yet) was checked by hand on a scratch copy: Tab commits it, the focus stays on the field, and the next Tab moves on. Add a smoke check when the first one ships.
