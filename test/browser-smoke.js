/*
 * test/browser-smoke.js - browser smoke test for TrussLab.
 *
 * Run it by opening index.html?smoke (open index.html, then add ?smoke to the address).
 * index.html?smoke=selftest also runs one deliberately failing scenario, to show that the
 * clean-up still restores everything when a test fails. Keep the tab in the foreground:
 * the app solves and draws on animation frames, which browsers pause in background tabs.
 *
 * What it does
 *   Drives the real application through its real event handlers (synthetic pointer,
 *   keyboard, click and change events) and observes the outcome through
 *   window.TrussLabTest, a small adapter that script.js installs only in smoke mode.
 *   It does not use window.TrussLab, the older hook that exposes internal state.
 *
 * Isolation
 *   - In smoke mode the app reads and writes its own storage keys, so the user's sessions
 *     (trusslab.session.v2, trusslab.session.v1 and backups of unreadable sessions) are never
 *     loaded or written. The test checks at the end that every one is byte-for-byte unchanged.
 *   - The whole application state is captured before the first scenario and restored in a
 *     finally block, whatever happened; pending autosaves are cancelled.
 *   - Each scenario runs in its own try/catch, so one failure does not stop the run.
 *
 * What synthetic events cannot verify
 *   - canvas.setPointerCapture() is replaced by a no-op during the run, because browsers
 *     reject pointer capture for synthetic pointers. Native pointer capture is not tested.
 *   - Synthetic events have no default actions: a synthetic Enter does not press a button
 *     and a synthetic arrow key does not move a slider. The test checks that the app leaves
 *     those keys alone (no preventDefault, no app action), not what the browser does next.
 *   - Only one branch of the side-panel button runs, chosen by the layout (one panel at a time at 1100 px or less).
 */
(function () {
  'use strict';

  const T = window.TrussLabTest;
  const SELFTEST = /[?&]smoke=selftest(?:&|$)/.test(location.search);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const canvas = $('#canvas');

  /* ------------------------------------------------------------------ report panel */
  const COLORS = { pass: '#34d399', fail: '#f87171', skip: '#fbbf24', head: '#38bdf8' };
  const panel = document.createElement('div');
  panel.setAttribute('role', 'log');
  panel.style.cssText = 'position:fixed;top:54px;right:12px;z-index:300;width:min(480px,calc(100vw - 24px));' +
    'max-height:calc(100vh - 80px);overflow:auto;padding:10px 12px;background:#0d141d;color:#d5dde8;' +
    'border:1px solid #2e3c51;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.6);' +
    'font:12px/1.45 ui-monospace,Menlo,Consolas,monospace';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600';
  const title = document.createElement('span');
  title.textContent = `TrussLab smoke test${SELFTEST ? ' (self-test mode)' : ''}: running. Please don't touch the page.`;
  const hideBtn = document.createElement('button');
  hideBtn.type = 'button';
  hideBtn.textContent = 'Hide';
  hideBtn.style.cssText = 'font:inherit;color:inherit;background:#1b2533;border:1px solid #2e3c51;border-radius:4px;padding:1px 8px;cursor:pointer';
  hideBtn.addEventListener('click', (e) => { e.stopPropagation(); panel.hidden = true; });
  const list = document.createElement('div');
  head.append(title, hideBtn);
  panel.append(head, list);
  document.body.appendChild(panel);

  const records = [];
  let scenarioName = '';
  function line(text, color, bold) {
    const d = document.createElement('div');
    d.textContent = text;
    if (color) d.style.color = color;
    if (bold) { d.style.fontWeight = '600'; d.style.marginTop = '8px'; }
    list.appendChild(d);
    panel.scrollTop = panel.scrollHeight;
  }
  function heading(name) {
    scenarioName = name;
    line(name, COLORS.head, true);
    console.log(`[smoke] ${name}`);
  }
  function record(status, name, detail) {
    records.push({ scenario: scenarioName, name, status, detail: detail || '' });
    const text = `${status.toUpperCase().padEnd(4)}  ${name}${detail ? ` (${detail})` : ''}`;
    line(text, COLORS[status]);
    (status === 'fail' ? console.error : console.log)(`[smoke] ${scenarioName} > ${text}`);
  }
  function check(name, ok, detail) { record(ok ? 'pass' : 'fail', name, ok ? '' : detail); return !!ok; }
  /** Like check(), but stops the scenario: later steps depend on this one. */
  function must(name, ok, detail) { if (!check(name, ok, detail)) throw new Error(`"${name}" failed, so the rest of this scenario was skipped`); }
  function near(name, got, want, tol) {
    const err = want === 0 ? Math.abs(got) : Math.abs(got / want - 1);
    return check(name, err <= tol, `got ${got}, expected ${want}`);
  }
  function skip(name, why) { record('skip', name, why); }

  /* ------------------------------------------------------------------ waiting */
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  /** Two animation frames: enough for a queued solve (one frame) and the redraw after it. */
  async function settle() { await frame(); await frame(); }
  async function waitFor(what, predicate, ms) {
    const t0 = performance.now();
    while (!predicate()) {
      if (performance.now() - t0 > (ms || 3000)) throw new Error(`timed out waiting for ${what}`);
      await sleep(25);
    }
  }

  /* ------------------------------------------------------------------ input */
  function el(sel) {
    const e = typeof sel === 'string' ? $(sel) : sel;
    if (!e) throw new Error(`element not found: ${sel}`);
    return e;
  }
  /** Dispatches a pointer event on the canvas at model coordinates (x, y), in metres. */
  function pointer(type, x, y) {
    const p = T.worldToClient(x, y);
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window,
      pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: p.x, clientY: p.y,
      button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
  }
  async function click(x, y) { pointer('pointerdown', x, y); pointer('pointerup', x, y); await settle(); }
  async function drag(x0, y0, x1, y1) {
    pointer('pointerdown', x0, y0);
    pointer('pointermove', (x0 + x1) / 2, (y0 + y1) / 2);
    pointer('pointermove', x1, y1);
    pointer('pointerup', x1, y1);
    await settle();
  }
  function blurAll() {
    const a = document.activeElement;
    if (a && a !== document.body && typeof a.blur === 'function') a.blur();
  }
  /** keydown on `target` (focused first), or on the page with nothing focused. Returns the
   *  event: ev.defaultPrevented shows whether the app handled the key. */
  function key(k, target, mods) {
    if (target) target.focus(); else blurAll();
    const ev = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, mods));
    (target || document.body).dispatchEvent(ev);
    return ev;
  }
  function keyUp(k, target) {
    (target || document.body).dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true, cancelable: true }));
  }
  const ctrl = (k, shift) => key(k, null, { ctrlKey: true, shiftKey: !!shift });
  function setValue(sel, value) { const e = el(sel); e.value = value; e.dispatchEvent(new Event('change', { bubbles: true })); }
  function setChecked(sel, on) {
    const e = el(sel);
    if (e.checked !== on) { e.checked = on; e.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  const press = (sel) => el(sel).click();

  /* ------------------------------------------------------------------ model helpers */
  const model = () => T.model();
  const text = (sel) => el(sel).textContent || '';
  /** How often the health report lists the import note about the pin settlement in V1_SETTLED_FIXTURE. */
  const importNoteCount = () => (text('#health').match(/was not applied/g) || []).length;
  const pairs = () => model().members.map((m) => `${Math.min(m.n1, m.n2)}-${Math.max(m.n1, m.n2)}`);
  function memberForce(pair) {
    const i = pairs().indexOf(pair), r = T.results();
    return i >= 0 && r && r.ok ? r.members[i].force : NaN;
  }
  const FORCE_UNIT = { N: 1, kN: 1e3, MN: 1e6 };
  /** Load { fx, fy } on node index i (0-based) in the active load case, read from the saved format (version 2). */
  function loadOf(i) {
    const m = model(), lc = m.loadCases[m.activeLoadCase - 1], e = lc.loads.find((x) => x.node === i + 1);
    return e ? { fx: e.fx, fy: e.fy } : { fx: 0, fy: 0 };
  }
  /** Every user storage key with its value, to prove that the test never touches them. */
  const userKeysSnapshot = () => JSON.stringify(T.userStorageKeys.map((k) => [k, readStorage(k)]));
  function readStorage(k) {
    try { return localStorage.getItem(k); } catch (e) { return `(storage unavailable: ${e.message})`; }
  }
  /** Settings in the session saved under the smoke-test key, or null. */
  function savedSettings() {
    const raw = readStorage(T.storageKey);
    try { return raw ? JSON.parse(raw).settings : null; } catch (e) { return null; }
  }
  /** Waits until no autosave is queued, so the next one can be traced to a single action. */
  async function noAutosavePending() { await waitFor('earlier autosaves to finish', () => !T.autosavePending(), 2000); }
  async function loadExample(key) {
    const tok = T.resultsToken();
    setValue('#selExample', key);
    await waitFor(`example "${key}" to load`, () => T.resultsToken() !== tok);
    await settle();
  }
  /** Opens `text` through the real Open… file input. Returns false if the browser cannot do that. */
  async function openFile(content, name) {
    const input = el('#fileInput');
    try {
      const dt = new DataTransfer();
      dt.items.add(new File([content], name, { type: 'application/json' }));
      input.files = dt.files;
    } catch (e) { return false; }
    const tok = T.resultsToken();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(`${name} to open`, () => T.resultsToken() !== tok);
    await settle();
    return true;
  }

  /** A model file in format version 1, written out by hand: the 3-4-5 A-frame. */
  const V1_FIXTURE = {
    format: 'trusslab-model', version: 1,
    units: { length: 'm', force: 'N', stress: 'Pa', area: 'm^2', inertia: 'm^4', angle: 'deg' },
    title: 'Smoke fixture: format version 1',
    materials: [{ id: 1, name: 'Structural Steel', preset: 'steel', E: 200e9, fy: 250e6, color: '#94a3b8' }],
    sections: [{ id: 1, name: 'Bar', material: 1, A: 1e-3, I: 1e-6, shape: { type: 'custom' }, color: '#38bdf8' }],
    nodes: [
      { id: 1, x: 0, y: 0, support: { type: 'pin', angle: 0, fixX: true, fixY: true, dx: 0, dy: 0 }, load: { fx: 0, fy: 0 } },
      { id: 2, x: 6, y: 0, support: { type: 'pin', angle: 0, fixX: true, fixY: true, dx: 0, dy: 0 }, load: { fx: 0, fy: 0 } },
      { id: 3, x: 3, y: 4, support: { type: 'none', angle: 0, fixX: false, fixY: false, dx: 0, dy: 0 }, load: { fx: 0, fy: -100000 } },
    ],
    members: [{ id: 1, n1: 1, n2: 3, section: 1 }, { id: 2, n1: 2, n2: 3, section: 1 }],
  };
  /** The same in version 1, with node 2 a custom support fixed along y′ that settles 10 mm, a tie 1-2, and a 5 mm
   *  settlement on the pin at node 1, which version 1 ignored: it is not applied, and an import note says so. */
  const V1_SETTLED_FIXTURE = Object.assign(JSON.parse(JSON.stringify(V1_FIXTURE)), { title: 'Smoke fixture: format version 1 with a settlement' });
  V1_SETTLED_FIXTURE.nodes[0].support = { type: 'pin', angle: 0, fixX: true, fixY: true, dx: 0, dy: -0.005 };
  V1_SETTLED_FIXTURE.nodes[1].support = { type: 'custom', angle: 0, fixX: false, fixY: true, dx: 0, dy: -0.01 };
  V1_SETTLED_FIXTURE.members.push({ id: 3, n1: 1, n2: 2, section: 1 });

  /* ------------------------------------------------------------------ scenarios */
  const scenarios = [];
  const scenario = (name, fn) => scenarios.push({ name, fn });
  let userKeysBefore = null; // every user storage key and its value, read before the first scenario
  let savedSession = null;      // written by the autosave scenario, opened by the Open… scenario

  scenario('Start-up', async () => {
    check('smoke mode stores its sessions under its own keys, never a user key',
      Object.values(T.storageKeys).every((k) => !T.userStorageKeys.includes(k)) && T.storageKey === T.storageKeys.v2, T.storageKey);
    // Phase 2 milestone 2.5: version 2 learning progress is among the user keys checked, and start-up used the smoke key only.
    check('the user keys checked include version 2 learning progress and its 20 numbered backups, as well as version 1',
      ['trusslab.learn.v2', 'trusslab.learn.v2.unreadable', 'trusslab.learn.v2.unreadable.20', 'trusslab.learn.v1', 'trusslab.learn.v1.unreadable'].every((k) => T.userStorageKeys.includes(k)));
    const lp2 = T.learnProgressV2 ? T.learnProgressV2() : null;
    check('version 2 progress was opened at start-up on the smoke-test key, never the user key',
      !!lp2 && lp2.key === 'trusslab.smoke-test.learn.v2' && lp2.source === 'missing' && !!lp2.progress && lp2.progress.format === 'trusslab-learn-progress' && lp2.progress.version === 2,
      JSON.stringify(lp2 && { key: lp2.key, source: lp2.source }));
    check('... with no version 1 facts to merge (smoke keys start empty), nothing was written to the version 2 smoke key',
      !!lp2 && lp2.saved === null && readStorage('trusslab.smoke-test.learn.v2') === null);
    must('the default example (Pratt truss) is loaded', /^Pratt truss/.test(model().title), `title "${model().title}"`);
    const r = T.results();
    must('the default example is solved', r && r.ok, r ? r.errors[0] : 'no results');
    check('the Select tool is active', T.tool() === 'select' && el('.tool[data-tool="select"]').classList.contains('on'), T.tool());
    check('the status bar counts the nodes', text('#sbCounts').startsWith(`${model().nodes.length} nodes`), text('#sbCounts'));
    check('the status pill reports a solved model', !/UNSTABLE|Cannot/.test(text('#statusPill')), text('#statusPill'));
  });

  scenario('Curriculum registry: sealed at start-up with no errors; drafts and outlines hidden from learners', async () => {
    const r = T.curriculumReport();
    must('start-up sealed the curriculum registry (curriculum.js and the content files loaded)', r && r.sealed, 'no seal report');
    check('the seal report has no errors (SR)', r.errors.length === 0, r.errors.slice(0, 3).map((e) => e.message).join(' / '));
    check('the registry holds the 76 curriculum units in 8 domains, plus the six legacy units L1–L6 (milestone 2.6)', r.stats.units === 82 && r.stats.legacyUnits === 6 && r.stats.domains === 8, JSON.stringify(r.stats));
    check('its only warnings are the pending reserved concept ids of the legacy tags (milestone 2.6)', r.warnings.every((w) => w.code === 'legacy-concept-pending') && r.stats.reservedConcepts === 17, r.warnings.filter((w) => w.code !== 'legacy-concept-pending').slice(0, 3).map((w) => w.message).join(' / '));
    check('physics.js loaded, so the seal also resolved every physics experiment\'s function and scene (milestone 2.3)', r.stats.physicsChecked === true);
    check('learners see only the active legacy units L1–L6: every curriculum unit is a planned outline or a draft (SP8)', T.curriculumUnitIds({ learnerVisible: true }).join() === 'L1,L2,L3,L4,L5,L6', T.curriculumUnitIds({ learnerVisible: true }).join(','));
    check('the prototype drafts O1, O2 and F1 are reachable through the explicit draft query', T.curriculumUnitIds({ statuses: ['draft'] }).join() === 'O1,O2,F1', T.curriculumUnitIds({ statuses: ['draft'] }).join());
    check('no prototype prose appears anywhere on the page', !/Prototype placeholder/.test(document.body.textContent));
  });

  scenario('Glossary: the slice\'s terms link on the page\'s own registry; draft and planned terms stay hidden from learners', async () => {
    const links = T.glossaryLinks('F1');
    must('glossary.js loaded (TrussGlossary is available)', links !== null, 'no TrussGlossary');
    const terms = [].concat(...links.map((b) => b.tokens)).filter((t) => t.t === 'term');
    check('every [[term]] of the F1 draft resolves (VS3, smoke access to a draft)', terms.length > 0 && terms.every((t) => !t.unknown), terms.filter((t) => t.unknown).map((t) => t.id).join(','));
    check('each term is linked once: only its first occurrence is marked first', new Set(terms.filter((t) => t.first).map((t) => t.id)).size === terms.filter((t) => t.first).length);
    check('a learner-visible glossary search finds nothing yet (SP8)', T.glossarySearch('', { learnerVisible: true }).length === 0, T.glossarySearch('', { learnerVisible: true }).join(','));
    check('the unfiltered search (smoke and authors only) reaches the draft term', T.glossarySearch('quantity')[0] === 'quantity');
    check('no seed or prototype glossary prose appears anywhere on the page', !/Seed placeholder|Prototype placeholder/.test(document.body.textContent));
  });

  // Milestone 2.4: the DOM-free assessment engine, run on the page's own sealed registry and TrussPhysics. It stores
  // nothing (progress v2 storage is milestone 2.5), so the check is that it loads in the classic-script order, gives
  // the same verdicts as headlessly, and writes no progress key.
  scenario('Assessment: assessment.js loads after the registry and evaluates the slice\'s items without storing anything', async () => {
    const TA = window.TrussAssessment, TC = window.TrussCurriculum, TP = window.TrussPhysics;
    must('assessment.js loaded (TrussAssessment is available, with the provisional DEC-10 profile)', !!TA && typeof TA.check === 'function' && TA.DEFAULT_CONFIG.profile === 'provisional-2026-11', 'no TrussAssessment');
    must('the registry and TrussPhysics are available to it', !!TC && TC.isSealed() && !!TP);
    const keysBefore = Object.keys(window.localStorage).sort().join('|');
    const q2 = TC.item('F1.q2'), p = TA.generate(q2, 12), ctx = { TP };
    const right = TA.check(q2, p, p.areaMm2 * 1e-6, null, ctx), slip = TA.check(q2, p, p.areaMm2 * 1e-3, null, ctx);
    check('F1.q2 accepts the right answer and flags a 10³ slip with unitSuspect and the linear-factor signature (VS5 on the page)', right.ok && !slip.ok && slip.unitSuspect === 3 && slip.signature === 'linear-factor');
    let s = TA.startSitting(null, { unit: 'O2', kind: 'test-out' }, TC, null, 1764547200000, 31);
    let prog = s.progress;
    s.progress.sittings[s.sittingId].slots.forEach((sl, i) => {
      const it = TC.item(sl.item);
      const v = TA.check(it, TA.generate(it, sl.seed), it.options.find((o) => o.correct).id, null, ctx);
      prog = TA.recordAttempt(prog, { item: it.id, sittingId: s.sittingId, ok: v.ok }, TC, null, 1764547200000 + (i + 1) * 60000);
    });
    const closed = TA.closeSitting(prog, s.sittingId, TC, null, 1764550800000);
    check('an O2 test-out sitting on the page\'s registry records O2 as tested-out (VS7 on the page)', closed.outcome.passed && TA.unitStatus(closed.progress, 'O2', TC) === 'tested-out');
    check('the engine wrote nothing to storage (no key added or removed; no progress v2 key exists)', Object.keys(window.localStorage).sort().join('|') === keysBefore && !Object.keys(window.localStorage).some((k) => /learn\.v2/.test(k)));
  });

  scenario('Examples menu', async () => {
    await loadExample('aframe');
    const m = model();
    must('the A-frame example is loaded', /A-frame/.test(m.title) && m.nodes.length === 3 && m.members.length === 2, m.title);
    const r = T.results();
    must('it solves', r.ok, r.errors[0]);
    near('member 1 carries -62.5 kN (closed form)', r.members[0].force, -62.5e3, 1e-12);
    near('member 2 carries -62.5 kN (closed form)', r.members[1].force, -62.5e3, 1e-12);
  });

  scenario('Tool shortcuts and toolbar buttons', async () => {
    for (const [k, tool] of [['n', 'node'], ['m', 'member'], ['s', 'support'], ['l', 'load'], ['h', 'pan'], ['v', 'select']]) {
      key(k);
      check(`key ${k.toUpperCase()} selects the ${tool} tool`, T.tool() === tool && el(`.tool[data-tool="${tool}"]`).classList.contains('on'), `tool is ${T.tool()}`);
    }
    press('.tool[data-tool="node"]');
    check('the Node toolbar button selects the node tool and shows its X/Y fields', T.tool() === 'node' && !!$('#toolOptions #toX'));
    key('v');
  });

  // The next six scenarios edit the A-frame step by step, like a user would.
  scenario('Node tool: a click adds a node, snapped to the grid', async () => {
    must('starting from the A-frame example', /A-frame/.test(model().title) && model().nodes.length === 3);
    key('n');
    await click(3.1, 0.12);
    const ns = model().nodes;
    must('a fourth node was added', ns.length === 4, `${ns.length} nodes`);
    check('it snapped to the grid point (3, 0) exactly', ns[3].x === 3 && ns[3].y === 0, `(${ns[3].x}, ${ns[3].y})`);
    check('the new node is selected', T.selection().nodes.join() === '3', T.selection().nodes.join());
    check('the status bar shows 4 nodes', text('#sbCounts').startsWith('4 nodes'), text('#sbCounts'));
    const r = T.results();
    check('the model was re-solved (an unconnected node is only a warning)', r.ok && !r.stale);
  });

  scenario('Member tool: chained clicks connect nodes, Esc ends the chain', async () => {
    must('starting from the A-frame plus a free node 4', model().nodes.length === 4 && model().members.length === 2);
    key('m');
    await click(0, 0);
    await click(3, 0);
    await click(3, 4);
    must('two members were added', model().members.length === 4, `${model().members.length} members`);
    check('they connect nodes 1-4 and 3-4', pairs().includes('1-4') && pairs().includes('3-4'), pairs().join(', '));
    const r = T.results();
    check('the structure solves and both new members are zero-force (node 4 is unloaded)',
      r.ok && r.members[pairs().indexOf('1-4')].state === 'zero' && r.members[pairs().indexOf('3-4')].state === 'zero');
    key('Escape');
    await click(5, 2.5);
    check('after Esc, the next click starts a new chain instead of adding a member', model().members.length === 4);
    key('Escape');
  });

  scenario('Load tool: the typed load is applied to the clicked node', async () => {
    must('starting from the A-frame with hanger members', model().members.length === 4);
    key('l');
    setValue('#toFx', '0');
    setValue('#toFy', '-20');
    setValue('#toLoadMode', 'set');
    await click(3, 0);
    const n4 = loadOf(3), unit = FORCE_UNIT[T.settings().forceUnit];
    check('node 4 now carries Fy = -20 kN in the active load case', n4.fx === 0 && n4.fy === -20 * unit, `(${n4.fx}, ${n4.fy}) N`);
    near('the hanger 3-4 carries +20 kN tension (statics)', memberForce('3-4'), 20e3, 1e-12);
    near('each rafter now carries -75 kN (the 120 kN total is shared)', memberForce('1-3'), -75e3, 1e-12);
    near('member 1-4 stays at zero force', memberForce('1-4'), 0, 1e-6);
  });

  scenario('Support tool: a misplaced roller is reported as unstable, then fixed', async () => {
    must('starting from the loaded hanger model', model().nodes.length === 4 && loadOf(3).fy < 0);
    key('s');
    setValue('#toSupType', 'rollerX');
    await click(6, 0);
    check('node 2 is now a roller', model().nodes[1].support.type === 'rollerX', model().nodes[1].support.type);
    let r = T.results();
    check('the analysis refuses to solve and reports a mechanism', !r.ok && !!r.mechanism && r.mechanism.nullity >= 1);
    check('the status pill says UNSTABLE', /UNSTABLE/.test(text('#statusPill')), text('#statusPill'));
    check('the warning banner is shown', !el('#banner').hidden);
    check('the health report says UNSTABLE', /UNSTABLE/.test(text('#health')));
    check('the inspector shows no results for the selected node', /unstable/i.test(text('#insResults')), text('#insResults'));
    setValue('#toSupType', 'pin');
    await click(6, 0);
    r = T.results();
    check('node 2 is a pin again and the structure solves', model().nodes[1].support.type === 'pin' && r.ok);
    check('the warning banner is gone', el('#banner').hidden);
  });

  scenario('Undo and redo: Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z and the toolbar buttons', async () => {
    const type = () => model().nodes[1].support.type;
    must('starting with node 2 pinned', type() === 'pin', type());
    ctrl('z'); await settle();
    check('Ctrl+Z restores the roller and the unstable result', type() === 'rollerX' && !T.results().ok, type());
    press('#btnRedo'); await settle();
    check('the Redo button brings the pin back', type() === 'pin' && T.results().ok, type());
    press('#btnUndo'); await settle();
    check('the Undo button restores the roller', type() === 'rollerX', type());
    ctrl('y'); await settle();
    check('Ctrl+Y redoes', type() === 'pin', type());
    ctrl('z'); await settle();
    ctrl('Z', true); await settle();
    check('Ctrl+Shift+Z redoes', type() === 'pin', type());
    check('the Redo button is disabled with nothing left to redo', el('#btnRedo').disabled && T.history().redo === 0);
  });

  scenario('Select tool: click, drag with snapping, Delete and box selection', async () => {
    must('starting from the hanger model with node 2 pinned', model().nodes.length === 4 && model().nodes[1].support.type === 'pin');
    key('v');
    await click(3, 0);
    check('clicking node 4 selects it', T.selection().nodes.join() === '3' && T.selection().members.length === 0);
    check('the inspector shows node N4', /Node N4/.test(text('#inspector')));
    await drag(3, 0, 3.4, -0.9);
    let n = model().nodes[3];
    check('dragging moves it to the nearest grid point (3.5, -1)', n.x === 3.5 && n.y === -1, `(${n.x}, ${n.y})`);
    ctrl('z'); await settle();
    n = model().nodes[3];
    must('Ctrl+Z puts it back at (3, 0)', n.x === 3 && n.y === 0, `(${n.x}, ${n.y})`);
    await click(3, 0);
    key('Delete'); await settle();
    check('Delete removes the node and its two members', model().nodes.length === 3 && model().members.length === 2);
    ctrl('z'); await settle();
    must('Ctrl+Z brings them back', model().nodes.length === 4 && model().members.length === 4);
    await drag(-1, 5, 7, -1.5);
    const s = T.selection();
    check('dragging a box on empty space selects everything inside it', s.nodes.length === 4 && s.members.length === 4, `${s.nodes.length} nodes, ${s.members.length} members`);
    key('Escape');
    check('Esc clears the selection', T.selection().nodes.length === 0 && T.selection().members.length === 0);
  });

  scenario('Arrow keys: nudge the selection, but leave focused sliders and radios alone', async () => {
    key('v');
    await click(3, 0);
    must('node 4 is selected at x = 3', T.selection().nodes.join() === '3' && model().nodes[3].x === 3);
    let ev = key('ArrowRight'); await settle();
    check('ArrowRight on the page nudges the node one grid step', ev.defaultPrevented && model().nodes[3].x === 3.5, `x = ${model().nodes[3].x}`);
    ctrl('z'); await settle();
    await click(3, 0);
    must('node 4 is back at x = 3 and selected', model().nodes[3].x === 3 && T.selection().nodes.join() === '3');
    ev = key('ArrowRight', el('#rngLoadFactor')); await settle();
    check('ArrowRight on a focused slider is left to the slider', !ev.defaultPrevented && model().nodes[3].x === 3);
    ev = key('ArrowDown', el('#groupsList input[type=radio]')); await settle();
    check('ArrowDown on a focused radio button is left to the radio group', !ev.defaultPrevented && model().nodes[3].x === 3);
    blurAll();
  });

  scenario('Enter and Space: shortcuts on the page, native behaviour on focused controls', async () => {
    let tok = T.resultsToken();
    let ev = key('Enter');
    check('Enter on the page runs Solve', ev.defaultPrevented && T.resultsToken() !== tok);
    tok = T.resultsToken();
    ev = key('Enter', el('#btnFit')); await settle();
    check('Enter on a focused button is left to the button (no Solve)', !ev.defaultPrevented && T.resultsToken() === tok);
    ev = key('Enter', el('#leftPanel summary'));
    check('Enter on a focused panel heading is left to the heading', !ev.defaultPrevented);
    ev = key(' '); keyUp(' ');
    check('Space on the page is taken for space-drag panning', ev.defaultPrevented);
    const snapBefore = T.settings().snap;
    ev = key(' ', el('#chkSnap')); keyUp(' ', el('#chkSnap'));
    check('Space on a focused checkbox is left to the checkbox', !ev.defaultPrevented && T.settings().snap === snapBefore);
    ev = key(' ', el('#btnFit')); keyUp(' ', el('#btnFit'));
    check('Space on a focused button is left to the button', !ev.defaultPrevented);
    blurAll();
  });

  // Regression checks: D used to leave the colour legend unchanged, and neither D nor G autosaved.
  scenario('Display and snapping shortcuts: D and G', async () => {
    must('starting from a solved model', T.results().ok);
    for (const press of ['first', 'second']) {
      await noAutosavePending();
      const before = T.settings().showDeformed;
      key('d');
      const after = T.settings().showDeformed;
      check(`D (${press} press) toggles the deformed shape and its checkbox`, after === !before && el('[data-show="showDeformed"]').checked === after);
      check(`D (${press} press) shows or hides the colour legend with it`, el('#legend').hidden === !after,
        `legend ${el('#legend').hidden ? 'hidden' : 'shown'}, deformed shape ${after ? 'shown' : 'hidden'}`);
      check(`D (${press} press) schedules an autosave`, T.autosavePending());
      await sleep(500);
      const saved = savedSettings();
      check(`D (${press} press) is recorded in the saved session`, !!saved && saved.showDeformed === after, saved ? `saved ${saved.showDeformed}` : 'nothing saved');
    }
    for (const press of ['first', 'second']) {
      await noAutosavePending();
      const before = T.settings().snap;
      key('g');
      const after = T.settings().snap;
      check(`G (${press} press) toggles grid snapping, its checkbox and the status bar`,
        after === !before && el('#chkSnap').checked === after && text('#sbSnap') === (after ? `snap ${T.settings().grid} m` : 'snap off'), text('#sbSnap'));
      check(`G (${press} press) schedules an autosave`, T.autosavePending());
      await sleep(500);
      const saved = savedSettings();
      check(`G (${press} press) is recorded in the saved session`, !!saved && saved.snap === after, saved ? `saved ${saved.snap}` : 'nothing saved');
    }
  });

  scenario('Section-group radios set the group used for new members', async () => {
    await loadExample('pratt');
    key('m');
    const radios = $$('#groupsList input[type=radio]');
    must('the Pratt example has two section groups', radios.length >= 2, `${radios.length} groups`);
    radios[1].checked = true;
    radios[1].dispatchEvent(new Event('change', { bubbles: true }));
    check("choosing group 2 updates the Member tool's Section list", el('#toGroup').value === '1', `value ${el('#toGroup').value}`);
    radios[0].checked = true;
    radios[0].dispatchEvent(new Event('change', { bubbles: true }));
    check('choosing group 1 switches it back', el('#toGroup').value === '0', `value ${el('#toGroup').value}`);
    key('v');
  });

  scenario('Help dialog: ? opens it, Esc closes it', async () => {
    key('?');
    check('? opens the help dialog', !el('#helpModal').hidden);
    key('Escape');
    check('Esc closes it', el('#helpModal').hidden);
  });

  scenario('Bottom panel: tables, matrix inspector and solver log', async () => {
    press('.tab[data-tab="members"]');
    const rows = $$('#tab-members tbody tr').length;
    check('the Members table has one row per member', rows === model().members.length, `${rows} rows`);
    press('.tab[data-tab="nodes"]');
    check('the Nodes table is shown with a row per node', !el('#tab-nodes').hidden && $$('#tab-nodes tbody tr').length >= model().nodes.length);
    press('.tab[data-tab="matrix"]');
    check('the matrix tab shows a matrix', !el('#tab-matrix').hidden && !!$('#mtxView table.mtx, #mtxView canvas'));
    press('#segMatrix button[data-mtx="reduced"]');
    check('the Reduced [Kff] button becomes the active view',
      el('#segMatrix button[data-mtx="reduced"]').classList.contains('on') && !el('#segMatrix button[data-mtx="global"]').classList.contains('on') && /Reduced/.test(text('#mtxView')));
    press('#segMtxMode button[data-mode="heatmap"]');
    check('Heatmap mode draws a canvas', !!$('#mtxView canvas') && el('#segMtxMode button[data-mode="heatmap"]').classList.contains('on'));
    press('#segMtxMode button[data-mode="table"]');
    check('Table mode draws a table', !!$('#mtxView table.mtx'));
    press('#segMatrix button[data-mtx="global"]');
    press('.tab[data-tab="log"]');
    check('the solver log shows the last analysis', /Analysis completed/.test(text('#logText')));
  });

  scenario('Export menu opens and closes (nothing is downloaded)', async () => {
    press('#btnExport');
    check('the Export button opens the menu', !el('#exportMenu').hidden);
    document.body.click();
    check('clicking elsewhere closes it', el('#exportMenu').hidden);
  });

  scenario('Side-panel button', async () => {
    const w = window.innerWidth, app = el('#app');
    const shown = (sel) => getComputedStyle(el(sel)).display !== 'none';
    if (T.layout() === 'phone') { skip('side-panel button', `the phone layout (${w} px) stacks both panels under the canvas`); return; }
    if (T.layout() === 'wide') { // milestone 6: one side panel at a time at 1100 px or less (T.layout() names the layout)
      press('#btnPanels');
      check(`wide window (${w} px): a click hides both side panels`, app.classList.contains('no-panels') && !shown('#leftPanel') && !shown('#rightPanel'));
      press('#btnPanels');
      check('a second click shows them again', !app.classList.contains('no-panels') && shown('#leftPanel') && shown('#rightPanel'));
      skip('narrow-window cycle (left, right, none)', `needs a window 1100 px wide or less; this one is ${w} px`);
    } else {
      press('#btnPanels');
      check(`narrow window (${w} px): the first click shows only the left panel`, shown('#leftPanel') && !shown('#rightPanel'));
      press('#btnPanels');
      check('the second click shows only the right panel', !shown('#leftPanel') && shown('#rightPanel'));
      press('#btnPanels');
      check('the third click hides both', !shown('#leftPanel') && !shown('#rightPanel'));
      skip('wide-window toggle', `needs a window wider than 1100 px; this one is ${w} px`);
    }
  });

  /* ------------------------------------------------------------------ milestone 6: workspaces, modes, layout */
  scenario('Workspaces and Guided/Technical change what is shown, never the model or the results', async () => {
    await loadExample('pratt');
    const modelBefore = JSON.stringify(model()), forces = () => JSON.stringify(T.results().members.map((m) => m.force));
    const res0 = forces();
    for (const ws of ['learn', 'design', 'analyze']) {
      press(`.ws-nav [data-ws="${ws}"]`); await settle();
      const pane = el(`#pane${ws[0].toUpperCase()}${ws.slice(1)}`);
      check(`the ${ws} workspace is selected and shows only its own panel`, T.settings().workspace === ws &&
        el(`.ws-nav [data-ws="${ws}"]`).getAttribute('aria-selected') === 'true' && !pane.hidden && $$('#leftPanel [data-pane]').filter((p) => !p.hidden).length === 1);
      check(`... and the model and its results are unchanged (${ws})`, JSON.stringify(model()) === modelBefore && forces() === res0);
    }
    const ev = key('ArrowLeft', el('.ws-nav [data-ws="analyze"]'));
    check('ArrowLeft on the workspace tabs moves to Learn (tabs keyboard pattern)', ev.defaultPrevented && T.settings().workspace === 'learn');
    press('.ws-nav [data-ws="analyze"]');
    press('#btnTechnical'); await settle();
    check('Technical is pressed, recorded and applied', T.settings().uiMode === 'technical' && el('#btnTechnical').getAttribute('aria-pressed') === 'true' && el('#app').classList.contains('mode-technical'));
    check('... and the stability diagnostics in Results are open', !!$('#health details.more[open]'));
    press('#btnGuided'); await settle();
    check('Guided closes them again', T.settings().uiMode === 'guided' && !$('#health details.more[open]') && el('#app').classList.contains('mode-guided'));
    check('switching modes changed neither the model nor the results', JSON.stringify(model()) === modelBefore && forces() === res0);
    press('#rtabResults');
    check('the Results tab shows the report and hides the Inspector', !el('#paneResults').hidden && el('#paneInspector').hidden && el('#rtabResults').getAttribute('aria-selected') === 'true');
    key('v'); await click(1.5, 0);
    check('selecting a member brings the Inspector back', T.selection().members.join() === '0' && !el('#paneInspector').hidden && /Member M1/.test(text('#inspector')));
    key('Escape');
    press('#btnView');
    check('View opens its settings', !el('#viewMenu').hidden && el('#btnView').getAttribute('aria-expanded') === 'true');
    el('#viewMenu').click();
    check('... a click inside keeps them open', !el('#viewMenu').hidden);
    key('Escape');
    check('... and Esc closes them', el('#viewMenu').hidden && el('#btnView').getAttribute('aria-expanded') === 'false');
    press('#btnFile');
    check('File opens its menu', !el('#fileMenu').hidden);
    document.body.click();
    check('... and clicking elsewhere closes it', el('#fileMenu').hidden);
  });

  scenario('View-only layout (phones): every edit is refused, inspecting still works', async () => {
    await loadExample('aframe');
    const before = JSON.stringify(model()), apex = model().nodes.findIndex((n) => n.x === 3 && n.y === 4);
    must('the A-frame has its apex at (3, 4)', apex >= 0);
    T.setViewOnlyForTest(true); await settle();
    check('the view-only note is shown and every edit form is disabled', !el('#phoneNote').hidden && $$('fieldset.edit').length > 0 && $$('fieldset.edit').every((f) => f.disabled));
    check('... but the case or combination can still be chosen', !el('#selLoadCase').disabled);
    key('n');
    check('N does not switch to the node tool', T.tool() === 'select');
    check('the drawing tools are disabled', el('.tool[data-tool="member"]').disabled && !el('.tool[data-tool="select"]').disabled);
    await click(3, 4);
    check('a tap selects the apex to inspect it', T.selection().nodes.join() === String(apex) && /Node N/.test(text('#inspector')) && !!$('#inspector fieldset[disabled]'));
    setValue('#inspector [data-f="x"]', '9');
    key('Delete'); await settle();
    key('ArrowRight'); await settle();
    ctrl('z'); await settle();
    await drag(3, 4, 5, 5);
    check('Inspector changes, Delete, arrow keys, Ctrl+Z and dragging changed nothing', JSON.stringify(model()) === before);
    T.setViewOnlyForTest(false); await settle();
    check('leaving view-only enables the forms and tools again', $$('fieldset.edit').every((f) => !f.disabled) && !el('.tool[data-tool="member"]').disabled && el('#phoneNote').hidden);
    key('Escape');
  });

  scenario('Learn: the guided first truss checks each step from the model', async () => {
    press('.ws-nav [data-ws="learn"]');
    if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]');
    press('#paneLearn [data-learn="build"]');
    must('the activity offers to start from an empty model', !!$('#paneLearn [data-learn-act="empty"]'));
    press('#paneLearn [data-learn-act="empty"]'); await settle();
    must('the model is empty, and the node tool is active', model().nodes.length === 0 && T.tool() === 'node');
    await click(0, 0); await click(4, 0); await click(2, 3);
    check('three nodes complete step 1', /Step 2 of 5/.test(text('#paneLearn')), text('#paneLearn').slice(0, 120));
    key('m'); await click(0, 0); await click(4, 0); await click(2, 3); await click(0, 0); key('Escape');
    check('a triangle of members completes step 2', model().members.length === 3 && /Step 3 of 5/.test(text('#paneLearn')));
    key('s'); setValue('#toSupType', 'pin'); await click(0, 0); setValue('#toSupType', 'rollerX'); await click(4, 0);
    check('a pin and a roller complete step 3', /Step 4 of 5/.test(text('#paneLearn')));
    key('l'); setValue('#toFx', '0'); setValue('#toFy', '-10'); setValue('#toLoadMode', 'set'); await click(2, 3); await settle();
    check('a load completes step 4, and the solved truss step 5', T.results().ok && /All five steps done/.test(text('#paneLearn')));
    // closed form, joint A (0, 0): R_A = 5 kN by symmetry; R_A + N_AC·3/√13 = 0 and N_AB + N_AC·2/√13 = 0
    near('... the bar to the apex carries N_AC = −5√13/3 kN (joint A, vertical equilibrium)', T.results().members[2].force, -5000 * Math.sqrt(13) / 3, 1e-12);
    near('... and the tie N_AB = +10/3 kN (joint A, horizontal equilibrium)', T.results().members[0].force, 10000 / 3, 1e-12);
    key('v');
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ milestone 7: worked calculations, prediction */
  scenario('Worked calculations: the Inspector shows the solver\'s numbers step by step', async () => {
    await loadExample('aframe'); // pins (0, 0) and (6, 0), apex (3, 4), 100 kN down: N = −62.5 kN in each bar
    key('v'); await click(1.5, 2);
    must('member M1 (N1 to the apex) is selected', T.selection().members.join() === '0');
    check('the headline is the solver\'s axial force, −62.5 kN, compression', /Axial force N\s*−62\.5\d* kN\s*compression/.test(text('#inspector')), text('#inspector').slice(0, 200));
    check('the calculation names each step: δ, then N = (E·A/L)·δ, σ = N/A, ε = δ/L',
      /How N is calculated/.test(text('#inspector')) && /δ = c·\(uxj − uxi\)/.test(text('#inspector')) && /N = \(E·A\/L\)·δ/.test(text('#inspector')) && /σ = N\/A/.test(text('#inspector')) && /ε = δ\/L/.test(text('#inspector')));
    check('... and the checks: σy/|σ|, Pcr = π²·E·I/(K·L)² with K = 1, and Pcr/|N| (subscripts typeset)', /SFyield = σy \/ \|σ\|/.test(text('#inspector')) && /K = 1/.test(text('#inspector')) && /SFbuckling = Pcr \/ \|N\|/.test(text('#inspector')));
    check('Guided opens the calculation', !!$('#inspector details.explain[open]'));
    press('#btnTechnical'); await settle();
    check('Technical closes it and opens the full list of values instead', !$('#inspector details.explain[open]') && !!$('#inspector details.more[open]'));
    press('#btnGuided'); await settle();
    await click(0, 0);
    check('at the pin, the reaction is explained by joint equilibrium', /R = −\(F \+ Σ member forces on the node\)/.test(text('#inspector')));
    key('Escape');
  });

  scenario('Prediction: results stay hidden until every member is answered, then the solver checks them', async () => {
    await loadExample('aframe');
    const before = JSON.stringify(model());
    press('.ws-nav [data-ws="learn"]');
    if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]'); // Learn reopens the last activity
    press('#paneLearn [data-learn="predict"]'); await settle();
    check('the results are hidden: verdict, Results tab and Inspector say so', /Predict first/.test(text('#statusPill')) && /Results hidden/.test(text('#health')) && el('#legend').hidden);
    check('"Check my predictions" waits for every member', el('#paneLearn [data-pact="check"]').disabled);
    key('v'); await click(1.5, 2);
    check('selecting a member shows no force in the Inspector while predicting', T.selection().members.join() === '0' && /Hidden until you check your predictions/.test(text('#inspector')) && !/−62\.5/.test(text('#inspector')));
    press('#paneLearn [data-pchoice="compression"][data-k="0"]');
    press('#paneLearn [data-pchoice="tension"][data-k="1"]');
    check('... and is enabled once both members have an answer', !el('#paneLearn [data-pact="check"]').disabled);
    press('#paneLearn [data-pact="check"]'); await settle();
    check('checking: 1 of 2 right (both bars are in compression), and the results appear', /1 of 2 right/.test(text('#paneLearn')) && !/Results hidden/.test(text('#health')) && /Governing SF/.test(text('#health')));
    check('the wrong answer is explained from the solver\'s δ: the bar gets shorter', /M2 gets shorter/.test(text('#paneLearn')));
    press('#paneLearn [data-pact="again"]'); await settle();
    check('"Try the wrong ones again" keeps the right answer and hides the results again',
      el('#paneLearn [data-pchoice="compression"][data-k="0"]').getAttribute('aria-pressed') === 'true' && el('#paneLearn [data-pchoice="tension"][data-k="1"]').getAttribute('aria-pressed') === 'false' && /Results hidden/.test(text('#health')));
    press('#paneLearn [data-pchoice="compression"][data-k="1"]');
    press('#paneLearn [data-pact="check"]'); await settle();
    check('second attempt: 2 of 2 right', /2 of 2 right/.test(text('#paneLearn')));
    press('.ws-nav [data-ws="analyze"]'); await settle();
    check('back in Analyze the results are shown, and the model was never changed', /Solved/.test(text('#statusPill')) && JSON.stringify(model()) === before);
    press('.ws-nav [data-ws="learn"]');
    // Phase 1 (E6): the Warren diagonals M14 and M15 are explained by symmetry together with joint equilibrium
    await loadExample('warren'); await settle();
    must('the Warren truss is open in the prediction activity', model().members.length === 19 && !!$('#paneLearn [data-pchoice="tension"][data-k="18"]'));
    for (let k = 0; k < 19; k++) press(`#paneLearn [data-pchoice="tension"][data-k="${k}"]`);
    press('#paneLearn [data-pact="check"]'); await settle();
    check('Warren: the zero diagonals are explained by symmetric loads plus equilibrium at the axis joint, not by symmetry alone',
      /M14 and its mirror image M15 meet at N9/.test(text('#paneLearn')) && /Symmetry alone would not prove this/.test(text('#paneLearn')));
    press('.ws-nav [data-ws="analyze"]'); await settle();
  });

  /* ------------------------------------------------------------------ milestone 8: free-body diagram, method of joints */
  const openLearn = (view) => {
    press('.ws-nav [data-ws="learn"]');
    if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]');
    press(`#paneLearn [data-learn="${view}"]`);
  };
  scenario('Free-body diagram: the isolated apex balances, with the solver\'s forces', async () => {
    await loadExample('aframe');
    openLearn('fbd'); await settle();
    await click(3, 4);
    check('the apex is drawn as a free body (SVG) with three forces: two bars and the load', !!$('#paneLearn .fbd svg') && $$('#paneLearn .comp-table tbody tr').length === 3);
    check('ΣFx and ΣFy are written out and found to be zero', /ΣFx=/.test(text('#paneLearn').replace(/\s+/g, '')) && /ΣFy=/.test(text('#paneLearn').replace(/\s+/g, '')) && /Both sums are zero/.test(text('#paneLearn')));
    check('the bars are listed in compression, −62.5 kN each in x and y components', /M1 \(compression\)/.test(text('#paneLearn')) && /M2 \(compression\)/.test(text('#paneLearn')));
    press('.ws-nav [data-ws="analyze"]');
    await click(0, 0);
    must('the left pin is selected in Analyze', T.selection().nodes.length === 1);
    press('#inspector [data-act="fbd"]'); await settle();
    check('the Inspector\'s link opens the free-body diagram of that node in Learn', T.settings().workspace === 'learn' && /Node N1/.test(text('#paneLearn')) && /Reaction R/.test(text('#paneLearn')));
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Method of joints: answers are checked joint by joint against the solver', async () => {
    await loadExample('aframe'); // N1 (0, 0) and N2 (6, 0) pinned, apex N3: N = −62.5 kN in M1 and M2
    openLearn('joints'); await settle();
    check('the solver\'s results are hidden while the exercise runs', /results are hidden/.test(text('#statusPill')) && /Results hidden/.test(text('#health')));
    check('the exercise starts at a joint with one unknown: N1, with M1', T.selection().nodes.join() === '0' && !!$('#paneLearn [data-jans="0"]'));
    setValue('#paneLearn [data-jans="0"]', '62.5'); press('#paneLearn [data-jact="check"]'); await settle();
    check('+62.5 kN: right size, wrong sign', /right size, wrong sign/.test(text('#paneLearn')));
    setValue('#paneLearn [data-jans="0"]', '-62.5'); press('#paneLearn [data-jact="check"]'); await settle();
    check('−62.5 kN is right: M1 is found, and the next solvable joint is selected', /1 of 2 member forces found/.test(text('#paneLearn')) && T.selection().nodes.length === 1 && T.selection().nodes[0] !== 0);
    const k = $('#paneLearn [data-jans]') ? $('#paneLearn [data-jans]').dataset.jans : null;
    must('the next joint asks for the other bar', k === '1');
    setValue('#paneLearn [data-jans="1"]', '-62.5'); press('#paneLearn [data-jact="check"]'); await settle();
    check('every member found: the exercise says so and the results are shown again', /Every member force is found/.test(text('#paneLearn')) && !/Results hidden/.test(text('#health')));
    // Phase 1 (E3): the reactions text follows staticDeterminacy; the two-pin A-frame (r = 4, degree 0) is determinate
    press('#paneLearn [data-jact="restart"]'); await settle();
    check('A-frame (two pins): the reactions follow from statics with the joint equations, not from the whole truss alone',
      /statically determinate/.test(text('#paneLearn')) && /equilibrium of the joints as well/.test(text('#paneLearn')) && !/the reactions follow from the equilibrium of the whole truss/.test(text('#paneLearn')));
    await loadExample('settlement'); await settle();
    check('settlement example (r = 4, degree 1): the reactions shown come from the stiffness solution, and a hand solution is not denied',
      /reactions shown come from the stiffness solution/.test(text('#paneLearn')) && /does not claim that a hand solution is impossible/.test(text('#paneLearn')));
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ milestone 9: Solver Explorer */
  scenario('Solver Explorer: fourteen stages over the solver\'s own matrices', async () => {
    await loadExample('aframe'); // E 200 GPa, A 1000 mm², L 5 m, c = ±0.6: E·A/L·c² = 14 400 kN/m per bar
    setValue('#selMtxUnit', 'kN/m');
    openLearn('explorer'); await settle();
    check('fourteen stages, starting with the model', $$('#paneLearn [data-xstage]').length === 14 && /1\. The structural model/.test(text('#paneLearn')));
    press('#paneLearn [data-xstage="5"]'); await settle();
    must('stage 6 is the global assembly, with the 6 × 6 K', /6\. Global stiffness assembly/.test(text('#paneLearn')) && $$('#paneLearn table.mtx tbody tr').length === 6);
    press('#paneLearn td[data-r="4"][data-c="4"]'); await settle();
    check('selecting K[3x, 3x] shows the sum of the two bars: 14400 + 14400 = 28800 kN/m (closed form 2·(E·A/L)·c²)', /K\[3x, 3x\] = 14400 \(M1\) \+ 14400 \(M2\) = 28800 kN\/m/.test(text('#paneLearn')), text('#paneLearn').slice(0, 400));
    press('#paneLearn [data-xnav="1"]'); await settle();
    check('Next goes to stage 7, the boundary conditions', /7\. Boundary conditions/.test(text('#paneLearn')));
    press('#paneLearn [data-xstage="10"]'); await settle();
    check('stage 11 gives the apex displacement u3y = −1.953 mm and a zero residual', /11\. Displacements/.test(text('#paneLearn')) && /−1\.953/.test(text('#paneLearn')) && /equations are satisfied/.test(text('#paneLearn')));
    await loadExample('mechanism'); await settle();
    check('for a mechanism, the stages after the reduced matrix are unavailable', $$('#paneLearn [data-xstage]').slice(10).every((b) => b.disabled) && !$$('#paneLearn [data-xstage]')[9].disabled);
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ milestone 10: design checks, deflection, sizing */
  scenario('Design: checks over every state, the reference-chord criterion, and a sizing proposal (undoable)', async () => {
    await loadExample('pratt'); // N1 (0, 0) pin, N7 (18, 0) roller, N4 (9, 0) mid-span; chords CHS 139.7×6.3, web CHS 88.9×5
    press('.ws-nav [data-ws="design"]'); await settle();
    // M8 and M9 are mirror images with exactly equal SF; rounding, which differs between browsers, decides which is named
    check('the checks state the verdict over every state: SF 2.44 at M8 or M9 (an exact tie) is the lowest', /Every member has SF ≥ 1\.50 in every state/.test(text('#designTools')) && /SF 2\.44 at M[89]\b/.test(text('#designTools')));
    check('without a criterion, deflection is "not configured" (no universal limit is assumed)', /Not configured/.test(text('#designTools')) && !('design' in model()));
    setValue('#dfA', '0'); setValue('#dfB', '6');
    press($$('#designTools [data-dfnode]')[3]);
    setValue('#dfValue', '1200');
    press('#dfSave'); await settle();
    check('the criterion is saved in the model with node ids: chord N1–N7, node N4, span/1200',
      JSON.stringify(model().design) === JSON.stringify({ deflection: { chordA: 1, chordB: 7, nodes: [4], limit: { type: 'ratio', value: 1200 } } }), JSON.stringify(model().design));
    check('... and the strength-sized truss fails it (δ above 18 m / 1200 = 15 mm)', /✕ Largest δ = /.test(text('#designTools')));
    ctrl('z'); await settle();
    check('Ctrl+Z removes the criterion', !('design' in model()));
    ctrl('z', true); await settle();
    check('Ctrl+Shift+Z brings it back', !!model().design);
    const areasBefore = JSON.stringify(model().sections.map((x) => x.A));
    press('#dsRun'); await settle();
    check('the proposal converges and meets the deflection limit', /Converged/.test(text('#designTools')) && !el('#dsApply').disabled, text('#designTools').slice(-500));
    check('... it explains each choice and shows the mass now and proposed', /Why these sections/.test(text('#designTools')) && /Mass proposed/.test(text('#designTools')));
    check('proposing changes nothing in the model', JSON.stringify(model().sections.map((x) => x.A)) === areasBefore);
    press('#dsApply'); await settle();
    check('Apply replaces the sections of the sized groups', JSON.stringify(model().sections.map((x) => x.A)) !== areasBefore && /Deflection.*✓ pass/.test(text('#designTools').replace(/\s+/g, ' ')));
    ctrl('z'); await settle();
    check('Ctrl+Z restores the original sections', JSON.stringify(model().sections.map((x) => x.A)) === areasBefore);
    setValue('#dfValue', '20000'); press('#dfSave'); await settle();
    press('#dsRun'); await settle();
    check('an impossible limit: not acceptable, and Apply stays disabled', /deflection limit cannot be met/.test(text('#designTools')) && el('#dsApply').disabled);
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ milestone 11: lessons */
  scenario('Lessons: a lesson with its worked example from the solver, a check, a challenge, and progress', async () => {
    press('.ws-nav [data-ws="learn"]');
    if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]');
    must('the Learn home lists six lessons', $$('#paneLearn .activity-list [data-lesson]').length >= 6 && /0 of 6 complete/.test(text('#paneLearn')));
    press('#paneLearn [data-lesson="stress"]'); await settle();
    check('lesson 4 opens with its objectives, equations and the variables table', /Lesson 4: Stress, strain and deformation/.test(text('#paneLearn')) && /σ = N\/A/.test(text('#paneLearn')) && !!$('#paneLearn table.vars'));
    press('#paneLearn [data-lact="model"]'); await settle();
    check('opening the lesson model shows the worked example with the solver\'s numbers: N = −62.5 kN', model().nodes.length === 3 && /−62\.5/.test(text('#paneLearn')) && /Check Hooke/.test(text('#paneLearn')));
    press('#paneLearn [data-quiz="0"][data-opt="0"]'); await settle();
    check('a wrong answer is marked and explained', /Not quite/.test(text('#paneLearn')) && /equilibrium/.test(text('#paneLearn')));
    press('#paneLearn [data-quiz="0"][data-opt="2"]'); await settle();
    check('the right answer is marked right', /✓ Right/.test(text('#paneLearn')));
    press('#paneLearn [data-lact="challenge"]'); await settle();
    check('the challenge is judged on the model: 62.5 MPa does not meet "at most 50 MPa"', /✕ every \|σ\| ≤ 50 MPa/.test(text('#paneLearn')) && !/Challenge met/.test(text('#paneLearn')));
    // Milestone 2.6: the lessons record to version 2 (the legacy units L1–L6); version 1 is no longer written.
    // These assertions replace, on purpose, the 2.5 ones on the v1 smoke key (roadmap 2.6, affected files).
    const v2 = () => { const t = readStorage('trusslab.smoke-test.learn.v2'); return t ? JSON.parse(t) : null; };
    let p2 = v2();
    const sit = p2 && p2.sittings['L4:legacy-check:1'];
    check('the quiz answers are recorded in a legacy-check sitting of L4: the first answer (wrong) fills the slot, the retry is a later submission',
      !!sit && sit.status === 'open' && sit.slots[0].answered === 'L4.q1' && sit.slots[0].ok === false
      && p2.concepts['static-determinacy'].attempts.map((a) => `${a.via}:${a.ok}:${a.first}`).join() === 'legacy:false:true,legacy:true:false', JSON.stringify(sit));
    check('... as practice evidence only: nothing demonstrated, the unit status unchanged', Object.keys(p2.concepts).every((c) => p2.concepts[c].demonstratedAt === null) && !p2.units.L4);
    // Milestone 2.8: no self-declared completion any more (roadmap 2.8: the "Mark as complete" contract is changed on
    // purpose); a lesson is complete only when its check is passed in one sitting (architecture §9.7).
    check('there is no Mark as complete control any more', !$('#paneLearn [data-lact="complete"]') && !/Mark as complete/.test(text('#paneLearn')));
    press('#paneLearn [data-quiz="1"][data-opt="0"]'); await settle();
    press('#paneLearn [data-quiz="2"][data-opt="0"]'); await settle();
    p2 = v2();
    check('with the first answer wrong, the finished check does not complete the lesson', p2.sittings['L4:legacy-check:1'].status === 'completed' && p2.sittings['L4:legacy-check:1'].outcome.passed === false && !p2.units.L4,
      JSON.stringify(p2.sittings['L4:legacy-check:1'] && p2.sittings['L4:legacy-check:1'].outcome));
    check('the lesson UI no longer writes version 1: the v1 smoke key stays empty', readStorage('trusslab.smoke-test.learn.v1') === null);
    press('#paneLearn [data-learn="home"]'); press('#paneLearn [data-lesson="dsm"]'); await settle();
    press('#paneLearn [data-quiz="0"][data-opt="1"]'); await settle();
    press('#paneLearn [data-quiz="1"][data-opt="1"]'); await settle();
    p2 = v2();
    check('lesson 6 with every question right the first time is complete (evidence-based), its covers introduced, nothing demonstrated', p2.units.L6 && p2.units.L6.status === 'complete'
      && ['stiffness-assembly', 'boundary-conditions'].every((c) => p2.concepts[c] && p2.concepts[c].state !== 'not-started' && p2.concepts[c].demonstratedAt === null) && /✓ Complete: every question right/.test(text('#paneLearn')));
    press('#paneLearn [data-learn="home"]'); press('#paneLearn [data-lesson="dsm"]'); await settle();
    check('reopening a lesson starts its questions afresh: no earlier answer or feedback is shown, and the lesson stays complete',
      $$('#paneLearn [data-quiz]').length > 0 && $$('#paneLearn [data-quiz]').every((b) => b.getAttribute('aria-pressed') === 'false' && !/right|wrong/.test(b.className)) && !$('#paneLearn .quiz .why') && /✓ Complete: every question right/.test(text('#paneLearn')));
    await loadExample('pratt');
    press('.ws-nav [data-ws="learn"]');
    if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]');
    must('the home counts the completed lesson: 1 of 6 complete', /1 of 6 complete/.test(text('#paneLearn')));
    press('#paneLearn [data-lesson="trusses"]'); await settle();
    press('#paneLearn [data-lact="challenge"]'); await settle();
    p2 = v2();
    check('a passed challenge (lesson 1 on the Pratt truss) keeps its alias and records legacy practice evidence on its tags only',
      /Challenge met/.test(text('#paneLearn')) && p2.aliases['challenge:stable-truss'] === true && !p2.units.L1 /* a challenge never completes a lesson (2.8) */
      && p2.concepts['geometric-stability'].attempts.some((a) => a.via === 'legacy' && a.item === 'challenge:stable-truss') && !p2.concepts.triangulation);
    check('no user storage key was written', userKeysSnapshot() === userKeysBefore);
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ Phase 2 milestone 2.7: experiment sandboxes */
  const toLearnHome = () => { press('.ws-nav [data-ws="learn"]'); if ($('#paneLearn [data-learn="home"]')) press('#paneLearn [data-learn="home"]'); };
  const storedModel = () => { const raw = readStorage(T.storageKey); return raw ? JSON.stringify(JSON.parse(raw).model) : null; };
  scenario('Sandbox isolation: an experiment never changes the project, its autosave, λ or history (I1, I3, I4, I9, I10, SP4)', async () => {
    await loadExample('pratt');
    T.saveNow();
    const proj = JSON.stringify(T.projectModel()), histBefore = T.history().undo, before = T.capture();
    const TL = window.TrussLab, tlKeys = Object.keys(TL).sort().join(), tlState = TL.state;
    toLearnHome();
    press('#paneLearn [data-lesson="supports"]'); await settle();
    press('#paneLearn [data-lact="model"]'); await settle();
    must('the lesson model opens as an experiment sandbox', T.context() === 'learn-lesson' && model().nodes.length === 3 && !el('#sandboxBar').hidden);
    check('the bar says what is on screen and that the project is not changed', /Experiment: Lesson model\./.test(text('#sandboxBar')) && /Your project is not changed/.test(text('#sandboxBar')) && !/Resumed/.test(text('#sandboxBar')));
    check('the project is untouched, with its own history (I3)', JSON.stringify(T.projectModel()) === proj && T.history().undo === 0);
    check('window.TrussLab keeps its eight members and its state object while a sandbox is active (I9)', Object.keys(TL).sort().join() === tlKeys && TL.state === tlState && Object.keys(TL).length === 8 && TL.state.model.nodes.length === 3);
    // edits act on the sandbox only
    key('n'); await click(6, 3); key('v');
    check('a node added in the experiment goes to the sandbox model and its history', model().nodes.length === 4 && T.history().undo === 1 && JSON.stringify(T.projectModel()) === proj);
    // I10: a material name edited right after entering changes the visible context only
    setValue('#materialsList .mat-card[data-mi="0"] [data-mf="name"]', 'Sandbox steel'); await settle();
    check('a material renamed in the experiment renames the sandbox material only (I10)', model().materials[0].name === 'Sandbox steel' && T.projectModel().materials[0].name !== 'Sandbox steel');
    // SP4: the experiment's own λ
    setValue('#numLoadFactor', '2'); await settle();
    check('λ set in the experiment is the experiment\'s own; the project keeps λ = 1 (SP4)', T.settings().loadFactor === 2 && T.projectSettings().loadFactor === 1 && /λ = 2/.test(text('#sandboxBar')));
    T.saveNow();
    check('autosave during the experiment writes exactly the project, with the project\'s λ (I1)', storedModel() === proj && savedSettings().loadFactor === 1);
    // leave, with a drawing tool active in the experiment
    key('n');
    must('the node tool is active in the experiment', T.tool() === 'node');
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    const after = T.capture();
    const projectFields = ['model', 'view', 'undo', 'redo', 'importNotes', 'projectModel', 'activeGroup', 'editGroup', 'mechMode', 'selection', 'tool'];
    check('"Back to my project": the project is on screen again and no project field differs from before (T.diff)', T.context() === 'project' && T.diff(before, after).filter((f) => projectFields.includes(f)).length === 0 && T.settings().loadFactor === 1 && T.history().undo === histBefore,
      T.diff(before, after).join(','));
    check('the tool is Select after the switch (I11) and the bar is hidden', T.tool() === 'select' && el('#sandboxBar').hidden);
    setValue('#materialsList .mat-card[data-mi="0"] [data-mf="name"]', 'Project steel'); await settle();
    check('a material renamed right after leaving renames the project material only (I10)', T.projectModel().materials[0].name === 'Project steel' && model().materials[0].name === 'Project steel');
    // resume
    toLearnHome(); press('#paneLearn [data-lesson="supports"]'); await settle();
    must('the lesson offers to resume the parked experiment', /Resume the experiment/.test(text('#paneLearn')));
    press('#paneLearn [data-lact="model"]'); await settle();
    check('reopening the same experiment resumes it exactly as left, and says so (I12)', T.context() === 'learn-lesson' && model().nodes.length === 4 && model().materials[0].name === 'Sandbox steel' && T.settings().loadFactor === 2 && T.history().undo === 2 && /Resumed: your earlier changes/.test(text('#sandboxBar')));
    check('... and the project kept its own renamed material', T.projectModel().materials[0].name === 'Project steel');
    // I11: a typed but uncommitted value is committed to the context it was typed in
    key('v'); await click(6, 3);
    must('a sandbox node is selected', T.selection().nodes.length === 1);
    // typed as a user types (insertText sets the field's edited flag), not committed: no change event yet
    const xIn = el('#inspector [data-f="x"]'); xIn.focus(); xIn.select(); document.execCommand('insertText', false, '7');
    must('the value is typed but not yet committed', xIn.value === '7' && !model().nodes.some((n) => n.x === 7));
    press('#sandboxBar [data-sbact="leave"]'); await settle(); // a synthetic click does not move the focus: leaving must commit it
    check('a value typed in a focused field is committed to the experiment, never to the project, when leaving (I11)', T.context() === 'project' && JSON.stringify(T.projectModel()).indexOf('"x":7') < 0 && T.tool() === 'select');
    press('#paneLearn [data-lact="model"]'); await settle();
    check('... the experiment holds the committed value', model().nodes.some((n) => n.x === 7));
    // reset
    press('#sandboxBar [data-sbact="reset"]'); await settle();
    check('Reset rebuilds only this experiment: the lesson model again, empty history, λ back to the experiment\'s 1', model().nodes.length === 3 && T.history().undo === 0 && T.settings().loadFactor === 1 && T.projectModel().materials[0].name === 'Project steel');
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Sandbox lifecycle: identity, Analyze, transfer and undo, global file actions, exports, phones, parameters, reload (I2, I5, I7, I12, I13, SP5, SP6, SP11)', async () => {
    await loadExample('pratt');
    const proj = JSON.stringify(T.projectModel());
    toLearnHome();
    press('#paneLearn [data-lesson="stress"]'); await settle(); press('#paneLearn [data-lact="model"]'); await settle();
    const keyStress = T.sandboxKeys().find((k) => /stress/.test(k));
    press('#sandboxBar [data-sbact="leave"]'); await settle(); // inside an A-frame experiment, an A-frame lesson would show its worked example right there
    toLearnHome(); press('#paneLearn [data-lesson="dsm"]'); await settle(); press('#paneLearn [data-lact="model"]'); await settle();
    check('the same experiment with other entry parameters is a separate sandbox (I12)', T.sandboxKeys().length >= 2 && T.sandboxKeys().some((k) => /dsm/.test(k)) && T.context() === 'learn-lesson' && keyStress);
    // I7: Analyze and Design show the project
    press('.ws-nav [data-ws="analyze"]'); await settle();
    check('switching to Analyze parks the experiment and shows the project (I7)', T.context() === 'project' && JSON.stringify(model()) === proj && el('#sandboxBar').hidden);
    press('.ws-nav [data-ws="learn"]'); await settle();
    check('returning to Learn does not reinstall the experiment by itself', T.context() === 'project');
    // exports are labelled (SP6)
    press('#paneLearn [data-lact="model"]'); await settle();
    check('exports of an experiment are named experiment-<id> and the report says so (SP6)', /^experiment-learn-lesson-/.test(T.exportBaseName()) && T.reportMeta().context === 'experiment learn-lesson');
    // transfer: cancel, then accept
    const realConfirm = window.confirm;
    try {
      window.confirm = () => false;
      press('#sandboxBar [data-sbact="transfer"]'); await settle();
      check('cancelling "Open in Analyze" changes nothing', T.context() === 'learn-lesson' && JSON.stringify(T.projectModel()) === proj);
      window.confirm = () => true;
      const undoBefore = (() => { press('#sandboxBar [data-sbact="leave"]'); return T.history().undo; })();
      press('#paneLearn [data-lact="model"]'); await settle();
      const sandboxModel = JSON.stringify(model());
      press('#sandboxBar [data-sbact="transfer"]'); await settle();
      check('"Open in Analyze" copies the experiment into the project as exactly one undo step, and shows Analyze (I3)', T.context() === 'project' && JSON.stringify(model()) === sandboxModel && T.history().undo === undoBefore + 1 && /Opened from the experiment/.test(text('#health')));
      ctrl('z'); await settle();
      check('Ctrl+Z brings the previous project back; the experiment is unchanged and still resumable', JSON.stringify(model()) === proj && T.sandboxKeys().length >= 2);
    } finally { window.confirm = realConfirm; }
    // global file actions leave the sandbox first (SP6)
    toLearnHome(); press('#paneLearn [data-lesson="dsm"]'); await settle(); press('#paneLearn [data-lact="model"]'); await settle();
    must('in the experiment again', T.context() === 'learn-lesson');
    setValue('#selExample', 'warren'); await settle();
    check('opening an example from the File menu leaves the experiment and loads the project (SP6, I2)', T.context() === 'project' && /^Warren/.test(model().title) && /^Warren/.test(T.projectModel().title));
    ctrl('z'); await settle();
    toLearnHome(); press('#paneLearn [data-lesson="dsm"]'); await settle(); press('#paneLearn [data-lact="model"]'); await settle();
    const realConfirm2 = window.confirm;
    try { window.confirm = () => true; press('#btnNew'); await settle(); } finally { window.confirm = realConfirm2; }
    check('File ▸ New leaves the experiment and empties the project, undoably (SP6)', T.context() === 'project' && T.projectModel().nodes.length === 0);
    ctrl('z'); await settle();
    check('... and Ctrl+Z restores the project', JSON.stringify(model()) === proj);
    // review E1 of 2.7: the Solver Explorer's example picker opens the example in the project, never inside an experiment
    const stage = () => (/Stage (\d+) of/.exec(text('#paneLearn')) || [])[1];
    toLearnHome(); press('#paneLearn [data-learn="explorer"]'); await settle(); press('#paneLearn [data-xstage="5"]'); await settle(); // the project's Explorer: stage 6
    toLearnHome(); press('#paneLearn [data-lesson="dsm"]'); await settle(); press('#paneLearn [data-lact="model"]'); await settle();
    const dsmKey = T.sandboxKeys().find((k) => /dsm/.test(k));
    toLearnHome(); press('#paneLearn [data-learn="explorer"]'); await settle();
    must('the Explorer offers its examples', !!$('#paneLearn [data-xexample]'));
    const exKey = el('#paneLearn [data-xexample]').dataset.xexample;
    press('#paneLearn [data-xexample]'); await settle();
    check('the Explorer example picker leaves the experiment and opens the example in the project (SP6)', T.context() === 'project' && T.sandboxKeys().includes(dsmKey) && JSON.stringify(T.projectModel()) !== proj && T.projectModel().nodes.length > 0, exKey);
    check('... at the first stage of the project\'s Explorer', stage() === '1', stage());
    ctrl('z'); await settle();
    check('... undoably', JSON.stringify(model()) === proj);
    // phones (I5) and parameters (SP11)
    T.openExperiment('smoke-bar', {}); await settle();
    must('the smoke-test experiment is open with its declared parameter', T.context() === 'smoke-bar' && !!$('#sandboxBar [data-sbparam="length"]'));
    check('the experiment starts with its own λ and target SF, never the project\'s (SP4)', T.settings().loadFactor === 2 && T.settings().targetSF === 2 && T.projectSettings().loadFactor === 1);
    T.setViewOnlyForTest(true);
    const nodesBefore = model().nodes.length;
    key('n'); key('Delete');
    check('on a phone, free editing is refused inside a sandbox as everywhere (I5)', T.tool() === 'select' && model().nodes.length === nodesBefore);
    const keysBefore = T.sandboxKeys().length, x0 = model().nodes[1].x;
    setValue('#sandboxBar [data-sbparam="length"]', '4'); await settle();
    check('a declared, bounded parameter rebuilds the same sandbox, also on a phone (SP11, I12)', model().nodes[1].x - model().nodes[0].x === 4 && T.sandboxKeys().length === keysBefore && T.history().undo === 1);
    check('an undeclared value is refused and changes nothing', T.setExperimentParam('length', 5) === false && model().nodes[1].x - model().nodes[0].x === 4);
    const realConfirm3 = window.confirm;
    try { window.confirm = () => true; press('#sandboxBar [data-sbact="transfer"]'); await settle(); } finally { window.confirm = realConfirm3; }
    check('on a phone, "Open in Analyze" is refused: it would replace the project (DEC-06; review R2 of 2.7)', T.context() === 'smoke-bar' && JSON.stringify(T.projectModel()) === proj);
    T.setViewOnlyForTest(null);
    ctrl('z'); await settle();
    check('the parameter change is one undoable step in the sandbox\'s own history', model().nodes[1].x === x0 && JSON.stringify(T.projectModel()) === proj);
    check('... and undo restores the parameter with the model: the control shows the old value again (review R1 of 2.7)', el('#sandboxBar [data-sbparam="length"]').value === '2');
    setValue('#sandboxBar [data-sbparam="length"]', '4'); await settle();
    check('... so choosing the new value again rebuilds it again', model().nodes[1].x - model().nodes[0].x === 4);
    ctrl('z'); await settle();
    // I13: a reload discards every sandbox
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    T.saveNow();
    const r = T.simulateReload(); await settle();
    check('after a reload no sandbox exists, and the project equals the stored project (I13, SP5)', r.sandboxes === 0 && T.sandboxKeys().length === 0 && T.context() === 'project' && JSON.stringify(T.projectModel()) === storedModel());
    toLearnHome(); press('#paneLearn [data-lesson="stress"]'); await settle();
    check('the lesson no longer offers to resume', !/Resume the experiment/.test(text('#paneLearn')));
    press('#paneLearn [data-lact="model"]'); await settle();
    check('opening the experiment again builds it fresh (not resumed)', T.context() === 'learn-lesson' && model().nodes.length === 3 && !/Resumed/.test(text('#sandboxBar')));
    check('no storage key was written for sandboxes, and no user key was touched (I8)', userKeysSnapshot() === userKeysBefore && !Object.keys(localStorage).some((k) => /sandbox|experiment/i.test(k)));
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    press('.ws-nav [data-ws="analyze"]');
  });

  /* ------------------------------------------------------------------ Phase 2 milestone 2.8: the Learn shell and the vertical slice */
  const v2now = () => T.learnProgressV2().progress;
  /** Answers every open slot of the sitting on screen; answer(item, params) gives { opt } or { num } (in the item's display unit). */
  async function answerSitting(answer) {
    for (let n = 0; n < 8; n++) {
      const box = $('#paneLearn .item[data-ikey^="sit:"]');
      if (!box) return;
      const key = box.dataset.ikey, m = /^sit:(.+):(\d+)$/.exec(key), sl = v2now().sittings[m[1]].slots[+m[2]];
      const it = TrussCurriculum.item(sl.item), params = it.generate ? TrussAssessment.generate(it, sl.seed) : {}, a = answer(it, params);
      if (a.opt) press(`#paneLearn [data-ikey="${key}"][data-iopt="${a.opt}"]`);
      else { el(`#paneLearn [data-inum="${key}"]`).value = String(a.num); press(`#paneLearn [data-isubmit="${key}"]`); }
      await settle();
    }
  }
  const SLICE_ANSWERS = (it, prm) => ({ 'F1.q4': { opt: 'b' }, 'F1.q5': { opt: 'b' }, 'F1.q6': { num: prm.forceKN * 1000 }, 'F1.q7': { num: prm.valueMm4 * 1e-12 } }[it.id] || { opt: 'a' });

  scenario('Course map: only ready and active legacy units for learners; drafts in smoke mode only (VS8, SP8); skip', async () => {
    toLearnHome();
    must('the Learn home shows the course map', /Course/.test(text('#paneLearn')) && !!$('#paneLearn .course-map'));
    check('in normal mode no planned or draft unit is listed: every domain says "Coming later"', !$('#paneLearn [data-unit]') && ($$('#paneLearn .course-map .note').filter((e) => /Coming later/.test(e.textContent)).length === 8));
    check('the six lessons are still listed, with their completion count', /\d of 6 complete/.test(text('#paneLearn')) && $$('#paneLearn [data-lesson]').length >= 6);
    check('a draft unit cannot be opened in normal use', T.openUnit('F1') === false && T.learnView() !== 'unit');
    T.setCourseDrafts(true); await settle();
    const ids = $$('#paneLearn [data-unit]').map((b) => b.dataset.unit).filter((x, i, a) => a.indexOf(x) === i);
    check('with drafts admitted (smoke mode only), the map lists O1, O2 and F1 in order, each with its state (VS8)', ids.join() === 'O1,O2,F1' && /Not started/.test(text('#paneLearn .course-map')), ids.join());
    check('"Next for you" offers the first unfinished lesson (active legacy units come first), as a lesson link', /Next for you: Lesson \d/.test(text('#paneLearn .course-map')) && !!$('#paneLearn .next-for-you [data-lesson]'));
    press('#paneLearn [data-unit="O2"]'); await settle();
    press('#paneLearn [data-ucheck="skip"]'); await settle();
    toLearnHome();
    check('skipping O2 shows it as Skipped, never as complete', /O2: Number sense[^]*?Skipped/.test(text('#paneLearn .course-map')) && v2now().units.O2.status === 'skipped');
    T.setCourseDrafts(false); await settle();
    check('turning the smoke-only draft option off hides the drafts again', !$('#paneLearn [data-unit]'));
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Glossary: term links open a dialog by keyboard, Esc closes it and returns the focus; the glossary view searches', async () => {
    T.setCourseDrafts(true);
    must('F1 opens (smoke access to a draft)', T.openUnit('F1', { allowDraft: true }) && T.learnView() === 'unit');
    await settle();
    const link = el('#paneLearn .term-link');
    link.focus(); link.click(); await settle();
    const pop = $('#termPopover');
    check('a term link is a button that opens a dialog with the definition, and says it is expanded', !!pop && pop.getAttribute('role') === 'dialog' && link.getAttribute('aria-expanded') === 'true' && document.activeElement === pop);
    pop.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await settle();
    check('Esc closes it and the focus returns to the link', !$('#termPopover') && document.activeElement === link && link.getAttribute('aria-expanded') === 'false');
    toLearnHome(); press('#paneLearn [data-learn="glossary"]'); await settle();
    const q = el('#paneLearn [data-gsearch]'); q.value = 'quantity'; q.dispatchEvent(new Event('input', { bubbles: true })); await settle();
    check('the glossary view finds the term and announces the count (aria-live)', /Quantity/.test(text('#paneLearn')) && /\d+ terms?/.test(text('#paneLearn [aria-live]')));
    T.setCourseDrafts(false);
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Lesson 2\'s challenge still works when version 2 progress is unavailable: a Pratt prediction met in this page session counts', async () => {
    // The progress key holds a record of a newer TrussLab (version 3), which is never parsed, merged into or written over:
    // the page runs with no version 2 record, so the challenge can read only what was met in this page session.
    const K = 'trusslab.smoke-test.learn.v2', kept = readStorage(K), session = readStorage(T.storageKey);
    const newer = JSON.stringify({ format: 'trusslab-learn-progress', version: 3, units: {} });
    const challenge = async () => { toLearnHome(); press('#paneLearn [data-lesson="axial"]'); await settle(); press('#paneLearn [data-lact="challenge"]'); await settle(); return text('#paneLearn'); };
    try {
      localStorage.setItem(K, newer);
      T.simulateReload(); await settle();
      must('version 2 progress is unavailable (a newer record is stored)', T.learnProgressV2().progress === null && T.learnProgressV2().newer === 3);
      toLearnHome();
      check('the Learn home says why nothing is recorded', /Your progress was saved by a newer TrussLab/.test(text('#paneLearn')));
      const before = await challenge();
      check('before the prediction the challenge is judged, and not met', /✕ all Pratt members predicted correctly/.test(before) && !/Challenge met/.test(before));
      toLearnHome(); press('#paneLearn [data-learn="predict"]'); await settle();
      press('#paneLearn [data-predict-ex="pratt"]'); await settle();
      const reference = FEA.analyze(TrussModel.toAnalysisInput(TrussModel.buildExample('pratt'), { loadFactor: 1 }));
      reference.members.forEach((m, k) => press(`#paneLearn [data-pchoice="${m.state}"][data-k="${k}"]`));
      press('#paneLearn [data-pact="check"]'); await settle();
      must('every Pratt member is predicted right', /21 of 21 right/.test(text('#paneLearn')), text('#paneLearn .score'));
      press('#sandboxBar [data-sbact="leave"]'); await settle();
      const after = await challenge();
      check('after it, lesson 2\'s challenge is met from this page session', /✓ all Pratt members predicted correctly/.test(after) && /Challenge met/.test(after));
      check('nothing was recorded: no version 2 record in memory, and the newer record is byte-for-byte unchanged', T.learnProgressV2().progress === null && readStorage(K) === newer);
      T.simulateReload(); await settle();
      check('a reload ends the page session: the challenge is not met any more', !/Challenge met/.test(await challenge()));
    } finally {
      if (T.context() !== 'project') press('#sandboxBar [data-sbact="leave"]');
      if (kept === null) localStorage.removeItem(K); else localStorage.setItem(K, kept);
      if (session === null) localStorage.removeItem(T.storageKey); else localStorage.setItem(T.storageKey, session);
      T.simulateReload(); await applyTestSettings(); await settle();
      press('.ws-nav [data-ws="analyze"]');
    }
    check('with the earlier record back, version 2 progress is available again', kept === null || JSON.stringify(T.learnProgressV2().progress) === kept);
  });

  scenario('Learn keeps the keyboard focus when its panel is rendered again, and announces verdicts', async () => {
    const active = () => document.activeElement, use = (sel) => { el(sel).focus(); press(sel); };
    const onHeading = () => !!active() && active().matches('#paneLearn .panel-head h2');
    toLearnHome();
    const row = $$('#paneLearn .activity-list [data-lesson="trusses"]').pop();
    row.focus(); T.openExperiment('smoke-bar'); await settle();
    check('a re-render of the Learn home keeps the focus on the same row, not on another button for the same lesson', active().matches('.activity-list [data-lesson="trusses"]'), active().outerHTML.slice(0, 90));
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    use('#paneLearn [data-lesson="stability"]'); await settle();
    check('opening a lesson moves the focus to its heading', onHeading() && /Lesson 5/.test(active().textContent), active().outerHTML.slice(0, 80));
    use('#paneLearn [data-quiz="0"][data-opt="0"]'); await settle(); await sleep(60);
    check('answering a lesson question keeps the focus on the answer and announces the verdict', active().matches('[data-quiz="0"][data-opt="0"]') && /Not quite/.test(text('#learnLive')), `${active().outerHTML.slice(0, 80)} / ${text('#learnLive')}`);
    use('#paneLearn [data-lact="model"]'); await settle();
    check('opening the lesson model moves the focus to the worked example', /Worked example/.test(active().textContent) && active().matches('#paneLearn h3'), active().outerHTML.slice(0, 80));
    use('#sandboxBar [data-sbact="reset"]'); await settle();
    check('Reset keeps the focus on Reset', active().matches('#sandboxBar [data-sbact="reset"]'));
    use('#sandboxBar [data-sbact="leave"]'); await settle();
    check('"Back to my project" returns the focus to the button that opened the experiment', active().matches('#paneLearn [data-lact="model"]'), active().outerHTML.slice(0, 80));
    const seen = active().getBoundingClientRect();
    check('... and it is in view', seen.top >= 0 && seen.bottom <= innerHeight, `${seen.top}, ${seen.bottom}`);
    T.openExperiment('smoke-bar'); await settle();
    el('#sandboxBar [data-sbparam="length"]').focus(); setValue('#sandboxBar [data-sbparam="length"]', '3'); await settle();
    check('changing a parameter keeps the focus on it', active().matches('#sandboxBar [data-sbparam="length"]'));
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    toLearnHome(); use('#paneLearn [data-learn="glossary"]'); await settle();
    el('#paneLearn [data-gmet]').focus(); setChecked('#paneLearn [data-gmet]', true); await settle();
    check('the "Terms I have met" box keeps the focus', active().matches('#paneLearn [data-gmet]'));
    setChecked('#paneLearn [data-gmet]', false);
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Lesson 4\'s challenge can be met by the route its text describes: the lesson model, Open in Analyze, then Design, Sections', async () => {
    const realConfirm = window.confirm;
    await loadExample('pratt');
    toLearnHome(); press('#paneLearn [data-lesson="stress"]'); await settle();
    check('the practice and the challenge name Open in Analyze: the section editor is in Design, which always shows the project (I7)',
      $$('#paneLearn p').filter((e) => /Open in Analyze[^]*Design, Sections/.test(e.textContent)).length === 2);
    press('#paneLearn [data-lact="model"]'); await settle();
    try { window.confirm = () => true; press('#sandboxBar [data-sbact="transfer"]'); await settle(); } finally { window.confirm = realConfirm; }
    press('.ws-nav [data-ws="design"]'); await settle();
    must('Design shows the A-frame, now the project', T.context() === 'project' && model().members.length === 2);
    press('#groupsList .grp-row'); await settle();
    setValue('#groupEditor [data-gf="shape"]', 'custom'); await settle();
    setValue('#groupEditor [data-gf="A"]', '2000'); await settle();
    must('the section area is 2000 mm²', Math.abs(model().sections[0].A - 2e-3) < 1e-12, String(model().sections[0].A));
    press('.ws-nav [data-ws="learn"]'); await settle();
    press('#paneLearn [data-lact="challenge"]'); await settle();
    check('with A = 2000 mm² (σ = −31.25 MPa) the challenge is met', /Challenge met/.test(text('#paneLearn')), text('#paneLearn .msg-list'));
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('An unreadable answer in a unit check is refused, never announced as recorded, and the typed text stays', async () => {
    T.setCourseDrafts(true);
    try {
      must('F1 opens', T.openUnit('F1', { allowDraft: true })); await settle();
      press('#paneLearn [data-ucheck="start"][data-kind="check"]'); await settle();
      const box = $('#paneLearn [data-inum^="sit:"]');
      must('the check has a numeric question', !!box);
      const before = JSON.stringify(v2now());
      box.focus(); box.value = 'abc'; key('Enter', box); await settle(); await sleep(60);
      check('nothing is recorded, and nothing says so', JSON.stringify(v2now()) === before && !/Answer recorded/.test(text('#learnLive')) && text('#learnLive').length > 0, text('#learnLive'));
      check('the field keeps the focus and the typed text', document.activeElement === box && box.isConnected && box.value === 'abc');
      press('#paneLearn [data-ucheck="leave"]'); await settle();
    } finally { T.setCourseDrafts(false); press('.ws-nav [data-ws="analyze"]'); }
  });

  scenario('Review: a numeric answer is submitted with Enter; with no question available the page says so', async () => {
    const K = 'trusslab.smoke-test.learn.v2', kept = readStorage(K), session = readStorage(T.storageKey);
    const DUE = { state: 'demonstrated', reinforce: false, runs: { fail: 0, ok: 0 }, introducedAt: 1, demonstratedAt: 1, demonstratedIn: 'F1:check:1', masteredAt: null, attempts: [], review: { step: 0, due: 2, lastReviewAt: 1 } };
    const open = async (concepts) => {
      const p = TrussLessons.emptyProgressV2(); concepts.forEach((c) => { p.concepts[c] = JSON.parse(JSON.stringify(DUE)); });
      localStorage.setItem(K, JSON.stringify(p));
      T.simulateReload(); await settle(); toLearnHome(); press('#paneLearn [data-learn="review"]'); await settle();
    };
    try {
      await open(['no-such-concept']); // due, but this copy holds no question for it (content of another version)
      check('with nothing to ask: the heading, the way back and the review intervals are shown', /Nothing due/.test(text('#paneLearn')) && /come back here after 1, /.test(text('#paneLearn')) && !/\$\{/.test(text('#paneLearn')) && !!$('#paneLearn [data-learn="home"]'), text('#paneLearn').slice(0, 120));
      let box = null;
      for (const c of ['si-units', 'squared-unit-conversion', 'unit-prefixes', 'quantity']) { if (!box) { await open([c]); box = $('#paneLearn [data-inum^="review:"]'); } }
      must('a numeric review question is offered', !!box);
      box.focus(); box.value = '5'; key('Enter', box); await settle();
      check('Enter submits a numeric review answer', el('#paneLearn [data-inum^="review:"]').disabled && /Right|Not quite/.test(text('#paneLearn .item .why')));
    } finally {
      if (kept === null) localStorage.removeItem(K); else localStorage.setItem(K, kept);
      if (session === null) localStorage.removeItem(T.storageKey); else localStorage.setItem(T.storageKey, session);
      T.simulateReload(); await applyTestSettings(); await settle();
      press('.ws-nav [data-ws="analyze"]');
    }
  });

  async function sliceWalk(phone) {
    await loadExample('pratt');
    const proj = JSON.stringify(T.projectModel());
    if (phone) T.setViewOnlyForTest(true);
    T.setCourseDrafts(true);
    // O1: the unit check
    must('O1 opens', T.openUnit('O1', { allowDraft: true })); await settle();
    press('#paneLearn [data-ucheck="start"][data-kind="check"]'); await settle();
    check('the check shows no feedback while open', !/Right|Not quite/.test(text('#paneLearn .u-check')));
    await answerSitting(SLICE_ANSWERS);
    check('O1: the check passed, the concept demonstrated, the unit Complete (VS10)', /Demonstrated: The predict/.test(text('#paneLearn')) && /Unit status: Complete/.test(text('#paneLearn')) && v2now().units.O1.status === 'complete');
    // O2: the placement check
    T.openUnit('O2', { allowDraft: true }); await settle();
    press('#paneLearn [data-ucheck="start"][data-kind="test-out"]'); await settle();
    await answerSitting(SLICE_ANSWERS);
    check('O2: the test-out passed and the unit is Tested out (VS10)', /Tested out/.test(text('#paneLearn')) && v2now().units.O2.status === 'tested-out');
    // F1: prediction gate, F-X8, items, evidence, demonstrated, the one-bar sandbox
    T.openUnit('F1', { allowDraft: true }); await settle();
    if (!v2now().concepts['squared-unit-conversion'] || !v2now().concepts['squared-unit-conversion'].attempts.some((a) => a.via === 'prediction')) {
      check('before the prediction, the Units lab shows no values (prediction gate, §11.4)', /Commit your prediction/.test(text('#paneLearn .u-explore')));
      press('#paneLearn [data-ikey="predict:F1.q1"][data-iopt="thousand"]'); await settle();
      check('the committed prediction is recorded as prediction evidence and the result is revealed, referring to it', /You predicted “1,000”/.test(text('#paneLearn')) && /Observed: “1,000,000”/.test(text('#paneLearn'))
        && v2now().concepts['squared-unit-conversion'].attempts.some((a) => a.via === 'prediction' && a.item === 'F1.q1'));
      await sleep(60);
      check('the observed outcome is announced, and the focus is on it', /You predicted “1,000”/.test(text('#learnLive')) && !!document.activeElement.closest('.u-predict'), text('#learnLive'));
    }
    check('after the prediction, the Units lab shows the computed values', !/Commit your prediction/.test(text('#paneLearn .u-explore')) && /1 mm/.test(text('#paneLearn .u-explore')));
    press('#paneLearn [data-ikey="practice:F1.q3"][data-iopt="b"]'); await settle(); await sleep(60);
    check('after an answer the focus is on its feedback, and the verdict is announced in the live region (review R1 of 2.8)',
      document.activeElement && document.activeElement.closest('.item[data-ikey="practice:F1.q3"]') && /Right/.test(text('#learnLive')), `${document.activeElement && document.activeElement.className} / ${text('#learnLive')}`);
    check('a practice answer is judged and written under the v2 smoke key (VS6)', /✓ Right/.test(text('#paneLearn .u-practice')) && JSON.parse(readStorage('trusslab.smoke-test.learn.v2')).concepts['squared-unit-conversion'].attempts.some((a) => a.via === 'practice' && a.item === 'F1.q3'));
    press('#paneLearn [data-ucheck="start"][data-kind="check"]'); await settle();
    check('starting the check puts the focus on its first question', !!document.activeElement && !!document.activeElement.closest('.item[data-ikey^="sit:"]'));
    await answerSitting(SLICE_ANSWERS);
    check('F1: the check demonstrates its four concepts, with the review due in 1 day (VS7, VS10)', ['quantity', 'si-units', 'unit-prefixes', 'squared-unit-conversion'].every((c) => ['demonstrated', 'mastered'].includes(v2now().concepts[c].state))
      && /Review in 1 day/.test(text('#paneLearn')) && v2now().units.F1.status === 'complete', text('#paneLearn .u-check').slice(0, 200));
    press('#paneLearn [data-xopen="F-X9"]'); await settle();
    check('"Open the experiment" opens the one-bar sandbox; the project is unchanged', T.context() === 'F-X9' && model().members.length === 1 && JSON.stringify(T.projectModel()) === proj);
    setValue('#sandboxBar [data-sbparam="areaMm2"]', '1000'); await settle();
    check('its section area is a bounded parameter, allowed on phones too (SP11)', Math.abs(model().sections[0].A - 1e-3) < 1e-12 && T.results().ok && Math.abs(T.results().members[0].force - 10000) < 1e-6);
    if (phone) { key('n'); check('on a phone the bar cannot be edited freely (I5)', T.tool() === 'select' && model().nodes.length === 2); }
    if (phone) { // roadmap 2.8: on a phone, a legacy unit is completed through its check alone
      press('#sandboxBar [data-sbact="leave"]'); await settle();
      toLearnHome(); press('#paneLearn [data-lesson="stability"]'); await settle();
      [0, 1, 2].forEach((k) => press(`#paneLearn [data-quiz="${k}"][data-opt="1"]`)); await settle();
      check('on a phone, lesson 5 is completed through its check alone (SP7, §9.7)', v2now().units.L5 && v2now().units.L5.status === 'complete');
      T.openUnit('F1', { allowDraft: true }); await settle(); press('#paneLearn [data-xopen="F-X9"]'); await settle();
    }
    press('#sandboxBar [data-sbact="leave"]'); await settle();
    check('back to the project: unchanged by the whole walk (VS10)', T.context() === 'project' && JSON.stringify(T.projectModel()) === proj);
    // VS9: navigation and a re-read from storage
    const states = JSON.stringify(v2now());
    press('.ws-nav [data-ws="analyze"]'); await settle(); press('.ws-nav [data-ws="learn"]'); await settle();
    const reread = TrussLessons.loadProgressV2(localStorage, 'trusslab.smoke-test.learn.v2', TrussCurriculum);
    check('the states are unchanged after Learn → Analyze → Learn, and re-reading the v2 smoke key gives them back (VS9)', JSON.stringify(v2now()) === states && JSON.stringify(reread.progress) === states);
    if (!phone) { // §8.4: a prediction committed before a reload stays committed and is not asked again
      const before = v2now().concepts['squared-unit-conversion'].attempts.filter((a) => a.via === 'prediction').length;
      T.saveNow(); T.simulateReload(); await settle(); T.setCourseDrafts(true);
      T.openUnit('F1', { allowDraft: true }); await settle();
      check('after a reload the stored prediction still opens the gate, and no second prediction is asked or recorded', !/Commit your prediction/.test(text('#paneLearn .u-explore'))
        && /You predicted/.test(text('#paneLearn .u-predict')) && !$('#paneLearn .u-predict [data-iopt]:not([disabled])')
        && v2now().concepts['squared-unit-conversion'].attempts.filter((a) => a.via === 'prediction').length === before);
    }
    if (phone) T.setViewOnlyForTest(null);
    T.setCourseDrafts(false);
    press('.ws-nav [data-ws="analyze"]');
  }
  const walk = async (phone) => { try { await sliceWalk(phone); } finally { T.setViewOnlyForTest(null); T.setCourseDrafts(false); if (T.context() !== 'project') press('#sandboxBar [data-sbact="leave"]'); } };
  scenario('Vertical slice (VS10, normal mode): O1 → O2 test-out → F1 (prediction gate → F-X8 → items → evidence → demonstrated → the one-bar sandbox and back)', async () => { await walk(false); });
  scenario('Vertical slice (VS10, phone mode): the same pathway on a phone, items and physics allowed, structures not editable', async () => { await walk(true); });

  scenario('Guided and Technical show the same F1 content (VS4)', async () => {
    T.setCourseDrafts(true);
    T.openUnit('F1', { allowDraft: true }); await settle();
    const snap = () => ({ p: $$('#paneLearn .unit-page p, #paneLearn .unit-page li, #paneLearn .unit-page dd').map((e) => e.textContent.trim()).sort().join('|'),
      terms: $$('#paneLearn .term-link').map((b) => b.dataset.term).sort().join(), q: $$('#paneLearn .unit-page .v').map((e) => e.textContent).sort().join() });
    const summary = () => $$('#paneLearn .u-explain summary').map((e) => e.textContent).join();
    press('#btnGuided'); await settle(); const g = snap(), sumG = summary(), openG = $$('#paneLearn .u-explain details[open]').length;
    press('#btnTechnical'); await settle(); const t = snap(), sumT = summary();
    check('the same text (collapsed parts included), the same term links and the same values in both modes', g.p === t.p && g.terms === t.terms && g.q === t.q && g.p.length > 0);
    check('... only which part is shown first differs: Guided collapses the formal statement, Technical the plain words', sumG === 'Formally' && sumT === 'In plain words' && openG === 0, `${sumG} / ${sumT} / ${openG}`);
    press('#btnGuided');
    T.setCourseDrafts(false);
    press('.ws-nav [data-ws="analyze"]');
  });

  scenario('Load cases: add, rename, switch and delete; undo keeps the case you are looking at', async () => {
    await loadExample('aframe');
    const cases = () => model().loadCases, active = () => model().activeLoadCase;
    must('one load case to start with, and Delete is disabled', cases().length === 1 && el('#btnDeleteCase').disabled);
    press('#btnAddCase'); await settle();
    check('+ New adds "Load case 2" and makes it active', cases().length === 2 && cases()[1].name === 'Load case 2' && active() === 2 && el('#selLoadCase').value === '1');
    check('the new case is empty: every member is zero-force', T.results().ok && T.results().members.every((m) => m.state === 'zero'));
    key('l');
    setValue('#toFx', '0'); setValue('#toFy', '-10'); setValue('#toLoadMode', 'set');
    await click(3, 4);
    check('the Load tool writes into the active case only', JSON.stringify(cases()[1].loads) === JSON.stringify([{ node: 3, fx: 0, fy: -10000 }]) && cases()[0].loads[0].fy === -100000);
    setValue('#txtCaseName', 'Wind'); await settle();
    check('the name field renames the active case, in the list too', cases()[1].name === 'Wind' && /<option value="1"[^>]*>Wind<\/option>/.test(el('#selLoadCase').innerHTML));
    const undoBefore = T.history().undo;
    setValue('#selLoadCase', '0'); await settle();
    check('switching to case 1 adds no undo step', active() === 1 && T.history().undo === undoBefore);
    near('case 1 is analysed: -62.5 kN in each rafter', T.results().members[0].force, -62.5e3, 1e-12);
    ctrl('z'); await settle();
    check('Ctrl+Z undoes the rename and keeps case 1 active', cases()[1].name === 'Load case 2' && active() === 1, `active ${active()}, name ${cases()[1].name}`);
    setValue('#selLoadCase', '1'); await settle();
    ctrl('z'); await settle();
    check('Ctrl+Z undoes the load in case 2 and keeps case 2 active', active() === 2 && cases()[1].loads.length === 0, `active ${active()}`);
    ctrl('z'); await settle();
    check('Ctrl+Z undoes adding case 2: it is gone, so a valid case (case 1) is active', cases().length === 1 && active() === 1);
    press('#btnAddCase'); await settle();
    press('#btnDeleteCase'); await settle();
    check('Delete removes the active case; with one case left Delete is disabled again', cases().length === 1 && el('#btnDeleteCase').disabled);
    key('v');
  });

  scenario('λ scales loads and settlements alike; λ = 0 is the zero-action state of a stable structure', async () => {
    await loadExample('settlement');
    // Phase 1 (DEC-09): λ is labelled "load multiplier", never "load factor"; the element ids stay
    check('λ is labelled "Load multiplier λ" in the context bar and the View settings, with no "load factor" wording',
      el('#numLoadFactor').getAttribute('aria-label') === 'Load multiplier λ' && /Load multiplier λ/.test(el('#numLoadFactor').closest('label').title)
      && /Load multiplier λ/.test(el('label[for="rngLoadFactor"]').textContent) && !/load factor/i.test(document.body.textContent));
    setValue('#numLoadFactor', '2'); await settle();
    const r2 = T.results();
    check('λ = 2: the settled support moves 2 × 10 mm', r2.ok && r2.nodes[4].uy === 2 * -0.01, `uy = ${r2.nodes[4].uy}`);
    setValue('#numLoadFactor', '0'); await settle();
    const r0 = T.results();
    check('λ = 0: no displacements, member forces or reactions', r0.ok && r0.nodes.every((n) => n.ux === 0 && n.uy === 0 && n.rx === 0 && n.ry === 0) && r0.members.every((m) => m.force === 0));
    await loadExample('mechanism');
    check('λ = 0 does not make a mechanism stable', !T.results().ok && !!T.results().mechanism && /UNSTABLE/.test(text('#statusPill')));
    setValue('#numLoadFactor', '1'); await settle();
  });

  scenario('A custom support that restrains nothing is kept, and warned about', async () => {
    await loadExample('aframe');
    key('v');
    await click(6, 0);
    must('node 2 is selected', T.selection().nodes.join() === '1');
    setValue('#inspector [data-f="stype"]', 'custom'); await settle();
    const s0 = model().nodes[1].support;
    check('choosing Custom fixes both axes (existing behaviour)', s0.type === 'custom' && s0.fixX && s0.fixY);
    setChecked('#inspector [data-f="sfixx"]', false); await settle();
    setChecked('#inspector [data-f="sfixy"]', false); await settle();
    const s = model().nodes[1].support;
    check('with both axes cleared the support stays custom and restrains nothing', s.type === 'custom' && s.fixX === false && s.fixY === false);
    check('the health report warns that it provides no restraint', /provides no restraint/.test(text('#health')));
    check('the Inspector warns about it too', /provides no restraint/.test(text('#inspector')));
  });

  scenario('Switching a support to Custom keeps its frame angle, 0° included, and its settlement direction', async () => {
    must('displacements are entered in mm', T.settings().dispUnit === 'mm');
    const settlements = () => JSON.stringify(model().loadCases[model().activeLoadCase - 1].settlements);
    await loadExample('aframe');
    key('v');
    await click(0, 0);
    must('node 1, a pin (α = 0°), is selected', T.selection().nodes.join() === '0' && model().nodes[0].support.type === 'pin');
    setValue('#inspector [data-f="sdy"]', '-10'); await settle();
    must('a 10 mm settlement along y′ is entered', settlements() === JSON.stringify([{ node: 1, dx: 0, dy: -10 * 1e-3 }]), settlements());
    let before = T.results();
    setValue('#inspector [data-f="stype"]', 'custom'); await settle();
    let s = model().nodes[0].support, after = T.results();
    check('pin → Custom: the frame stays at α = 0° (not 30°), with both axes fixed', s.type === 'custom' && s.angle === 0 && s.fixX && s.fixY, `α = ${s.angle}°`);
    check('... the settlement still acts straight down, u = (0, −10 mm), and every result is unchanged',
      settlements() === JSON.stringify([{ node: 1, dx: 0, dy: -10 * 1e-3 }]) && after.ok && after.nodes[0].ux === 0 && after.nodes[0].uy === -10 * 1e-3 && sameResults(before, after));
    await loadExample('inclined');
    await click(6, 0);
    must('node 2, the roller on the 30° surface, is selected', T.selection().nodes.join() === '1' && model().nodes[1].support.angle === 30);
    setValue('#inspector [data-f="sdy"]', '-5'); await settle();
    before = T.results();
    setValue('#inspector [data-f="stype"]', 'custom'); await settle();
    s = model().nodes[1].support; after = T.results();
    check('inclined roller at 30° → Custom: keeps α = 30° and the same fixed axis (y′ only)', s.type === 'custom' && s.angle === 30 && !s.fixX && s.fixY, JSON.stringify(s));
    check('... the 5 mm settlement along the surface normal is unchanged, and so is every result',
      settlements() === JSON.stringify([{ node: 2, dx: 0, dy: -5 * 1e-3 }]) && before.ok && sameResults(before, after));
    setValue('#inspector [data-f="stype"]', 'inclined'); await settle();
    check('Custom → inclined roller: keeps α = 30°', model().nodes[1].support.type === 'inclined' && model().nodes[1].support.angle === 30);
    setValue('#inspector [data-f="sangle"]', '0'); await settle();
    before = T.results();
    setValue('#inspector [data-f="stype"]', 'custom'); await settle();
    s = model().nodes[1].support; after = T.results();
    check('inclined roller at α = 0° → Custom: stays at 0° (not 30°)', s.type === 'custom' && s.angle === 0 && !s.fixX && s.fixY, `α = ${s.angle}°`);
    check('... the settlement still acts straight down, uy = −5 mm, and every result is unchanged',
      after.ok && after.nodes[1].uy === -5 * 1e-3 && sameResults(before, after));
  });

  scenario('Self-weight: a generated load case, W = ρ·A·L·g with half at each end node, recalculated after every change', async () => {
    await loadExample('aframe'); // two 5 m steel bars, A = 1000 mm²: each weighs 7850 · 0.001 · 5 · 9.80665 = 384.9110125 N
    const g = 9.80665, cases = () => model().loadCases, active = () => model().activeLoadCase;
    const sumRy = (r) => r.nodes.reduce((t, n) => t + n.ry, 0);
    const total = () => { // Σ ρ·A·L·g from the model on screen
      const f = model();
      return f.members.reduce((t, e) => {
        const a = f.nodes[e.n1 - 1], b = f.nodes[e.n2 - 1], sec = f.sections[e.section - 1];
        return t + f.materials[sec.material - 1].density * sec.A * Math.hypot(b.x - a.x, b.y - a.y) * g;
      }, 0);
    };
    must('one load case, no self-weight case yet, and "+ Self-weight case" is enabled', cases().length === 1 && !el('#btnAddSelfWeight').disabled && el('#selfWeightNote').hidden);
    const mi = model().sections[model().members[0].section - 1].material - 1, densitySel = `#materialsList .mat-card[data-mi="${mi}"] [data-mf="density"]`;
    must('the material card shows the steel density, 7850 kg/m³', !!el(densitySel) && el(densitySel).value === '7850');
    const before = T.results();
    press('#btnAddSelfWeight'); await settle();
    check('the button adds a generated case named "Self-weight" and makes it active; the button is then disabled',
      cases().length === 2 && cases()[1].generated === 'self-weight' && cases()[1].name === 'Self-weight' && active() === 2 && el('#btnAddSelfWeight').disabled);
    check('the case list marks it as generated, and a note explains it', /Self-weight \(generated\)/.test(el('#selLoadCase').innerHTML) && !el('#selfWeightNote').hidden);
    check('no loads are stored with it: they are computed from the members', cases()[1].loads.length === 0 && cases()[1].settlements.length === 0);
    near('the reactions carry the whole weight: ΣR_y = 2 × 384.9110125 N', sumRy(T.results()), 2 * 384.9110125, 1e-12);
    near('... and each rafter carries −W / (2 sin θ) = −240.569382813 N from the apex load W', T.results().members[0].force, -384.9110125 / 1.6, 1e-12);
    check('the health report says where the loads come from', /Self-weight \(generated\)/.test(text('#health')) && /ρ·A·L·g/.test(text('#health')));
    key('l'); setValue('#toFx', '0'); setValue('#toFy', '-10'); setValue('#toLoadMode', 'set');
    const stored = JSON.stringify(cases());
    await click(3, 4);
    check('the Load tool puts nothing into the generated case', JSON.stringify(cases()) === stored && cases()[1].loads.length === 0);
    key('v');
    await click(3, 4);
    check('the Inspector shows the apex load read-only, with where it comes from, and no load fields',
      /Self-weight load in/.test(text('#inspector')) && /Half the weight of each member/.test(text('#inspector')) && !/data-f="(fx|fy|fmag|fang|sdx|sdy)"/.test(el('#inspector').innerHTML));
    must('the apex Y field is shown', !!el('#inspector [data-f="y"]'));
    setValue('#inspector [data-f="y"]', '8'); await settle(); // geometry: both bars become √73 m long
    near('moving the apex recalculates the weight: ΣR_y = Σρ·A·L·g with the new lengths', sumRy(T.results()), total(), 1e-12);
    near('... which is 2 · 7850 · 0.001 · √73 · g', total(), 2 * 7850 * 0.001 * Math.sqrt(73) * g, 1e-12);
    ctrl('z'); await settle();
    near('Ctrl+Z moves it back, and the weight with it', sumRy(T.results()), 2 * 384.9110125, 1e-12);
    setValue(densitySel, '15700'); await settle();
    near('doubling the steel density doubles the self-weight (recalculated at once)', sumRy(T.results()), 4 * 384.9110125, 1e-12);
    ctrl('z'); await settle();
    check('Ctrl+Z restores the density', el(densitySel).value === '7850' && Math.abs(sumRy(T.results()) / (2 * 384.9110125) - 1) < 1e-12);
    setValue(densitySel, ''); await settle(); // no density: the case must say it is incomplete, never pass for the whole weight
    check('clearing the steel density leaves the members weightless: ΣR_y = 0', el(densitySel).value === '' && sumRy(T.results()) === 0);
    check('... and the case is marked incomplete in the health report, naming the members, and on the canvas',
      /Incomplete self-weight: members M1, M2/.test(text('#health')) && /from 0 of 2 members only/.test(text('#health')) && /Self-weight incomplete/.test(text('#hud')), text('#hud'));
    await click(3, 4);
    check('... and in the Inspector for the apex node', /Incomplete: M1, M2 have no density/.test(text('#inspector')));
    ctrl('z'); await settle();
    check('Ctrl+Z restores the density, and the case is no longer marked incomplete',
      el(densitySel).value === '7850' && !/Incomplete/.test(text('#health')) && !/incomplete/.test(text('#hud')) && Math.abs(sumRy(T.results()) / (2 * 384.9110125) - 1) < 1e-12);
    setValue('#numLoadFactor', '2'); await settle();
    near('λ = 2 doubles the self-weight reactions', sumRy(T.results()), 4 * 384.9110125, 1e-12);
    setValue('#numLoadFactor', '1'); await settle();
    await click(1.5, 2);
    check('selecting a member shows its weight with the numbers: W = ρ·A·L·g = 7850 kg/m³ × 1000 mm² × 5 m × 9.80665 m/s²',
      /W = ρ·A·L·g/.test(text('#inspector')) && /7850 kg\/m³/.test(text('#inspector')) && /9\.80665 m\/s²/.test(text('#inspector')));
    setValue('#selLoadCase', '0'); await settle();
    check('"Load case 1" is unchanged: the same 100 kN apex load and exactly the same results as before',
      active() === 1 && cases()[0].loads[0].fy === -100000 && T.results().members.every((m, i) => m.force === before.members[i].force) && el('#selfWeightNote').hidden);
    T.saveNow();
    const rr = T.reloadStoredSession(); await settle();
    check('after saving and reloading the session the case is still generated, and nothing was stored with it',
      rr.restored && cases().length === 2 && cases()[1].generated === 'self-weight' && cases()[1].loads.length === 0);
    setValue('#selLoadCase', '1'); await settle();
    near('... and it gives the same self-weight results', sumRy(T.results()), 2 * 384.9110125, 1e-12);
    press('#btnDeleteCase'); await settle();
    check('deleting it leaves "Load case 1", and the button is enabled again', cases().length === 1 && active() === 1 && !el('#btnAddSelfWeight').disabled);
  });

  scenario('Load combinations: factored load cases solved directly as one action state, with the worst case over combinations', async () => {
    await loadExample('aframe'); // two 5 m bars from pins at (0, 0) and (6, 0) to the apex (3, 4); Load case 1: 100 kN down at the apex
    // apex equilibrium with H to the right and P down: N_left = (−P/0.8 + H/0.6)/2, N_right = (−P/0.8 − H/0.6)/2
    const nLeft = (Hh, Pp) => (-Pp / 0.8 + Hh / 0.6) / 2, nRight = (Hh, Pp) => (-Pp / 0.8 - Hh / 0.6) / 2;
    const sum = (r, k) => r.nodes.reduce((t, n) => t + n[k], 0), combos = () => model().combinations, cf = (i) => `#comboEditor [data-cf="${i}"]`;
    must('one load case, no combination, and the factor editor hidden', model().loadCases.length === 1 && combos().length === 0 && model().activeCombination === null && el('#comboEditor').hidden);
    press('#btnAddCase'); await settle();
    key('l'); setValue('#toFx', '10'); setValue('#toFy', '0'); setValue('#toLoadMode', 'set');
    await click(3, 4); // Load case 2: 10 kN to the right at the apex
    must('Load case 2 holds 10 kN to the right at the apex', model().loadCases[1].loads.length === 1 && model().loadCases[1].loads[0].fx === 10e3);
    key('v');
    press('#btnAddCombination'); await settle();
    check('"+ Combination" adds "Combination 1" = 1 × the active load case, shows it, and opens its factors',
      combos().length === 1 && combos()[0].name === 'Combination 1' && JSON.stringify(combos()[0].terms) === JSON.stringify([{ loadCase: 2, factor: 1 }]) && model().activeCombination === 1 && !el('#comboEditor').hidden);
    check('the list shows it under "Combinations", marked as a combination', /<optgroup label="Combinations">/.test(el('#selLoadCase').innerHTML) && /Combination 1 \(combination\)/.test(el('#selLoadCase').innerHTML));
    near('1 × Load case 2 alone: ΣR_x = −10 kN', sum(T.results(), 'rx'), -10e3, 1e-12);
    setValue(cf(0), '1.5'); await settle();
    check('a factor of 1.5 on Load case 1 is stored, in load-case order', JSON.stringify(combos()[0].terms) === JSON.stringify([{ loadCase: 1, factor: 1.5 }, { loadCase: 2, factor: 1 }]));
    const r = T.results();
    near('1.5 × Load case 1 + 1 × Load case 2 solved directly: the left bar carries (−150/0.8 + 10/0.6)/2 kN (closed form)', r.members[0].force, nLeft(10e3, 150e3), 1e-12);
    near('... and the right bar (−150/0.8 − 10/0.6)/2 kN', r.members[1].force, nRight(10e3, 150e3), 1e-12);
    near('... and the reactions carry ΣR_y = 150 kN', sum(r, 'ry'), 150e3, 1e-12);
    check('the canvas names the combination and its factors', /Combination: Combination 1 = 1\.5 × Load case 1 \+ 1 × Load case 2/.test(text('#hud')), text('#hud'));
    check('the health report says it is solved directly as one action state, and lists every combination on its own',
      /Combination “Combination 1”/.test(text('#health')) && /solved directly as one action state/.test(text('#health')) && /All combinations, each solved on its own/.test(text('#health')) && /Governing: SF/.test(text('#health')));
    const stored = JSON.stringify(model().loadCases);
    key('l'); await click(3, 4);
    check('the Load tool enters nothing while a combination is shown, and says why', JSON.stringify(model().loadCases) === stored && /is a combination: its actions are the factored sum of its load cases/.test(text('#toast')), text('#toast'));
    key('v'); await click(3, 4);
    check('the Inspector shows the apex\'s combined actions read-only, with no load or settlement fields',
      /Combined actions in “Combination 1”/.test(text('#inspector')) && /F = Σ γᵢ·Fᵢ from/.test(text('#inspector')) && !/data-f="(fx|fy|fmag|fang|sdx|sdy)"/.test(el('#inspector').innerHTML));
    setValue('#txtCaseName', 'ULS 1'); await settle();
    check('the name field renames the combination on screen', combos()[0].name === 'ULS 1' && model().loadCases.every((c) => c.name !== 'ULS 1') && /ULS 1 \(combination\)/.test(el('#selLoadCase').innerHTML));
    setValue(cf(1), '-1'); await settle();
    near('a negative factor reverses Load case 2: ΣR_x = +10 kN', sum(T.results(), 'rx'), 10e3, 1e-12);
    setValue(cf(1), '0'); await settle();
    check('a zero factor keeps the case listed and adds nothing: ΣR_x = 0', combos()[0].terms.length === 2 && combos()[0].terms[1].factor === 0 && Math.abs(sum(T.results(), 'rx')) < 1e-9);
    setValue(cf(1), 'abc'); await settle();
    check('an invalid factor is refused and changes nothing', combos()[0].terms[1].factor === 0);
    setValue(cf(1), ''); await settle();
    check('an empty factor leaves the case out of the combination', JSON.stringify(combos()[0].terms) === JSON.stringify([{ loadCase: 1, factor: 1.5 }]));
    ctrl('z'); await settle();
    check('Ctrl+Z brings the factor back, and the combination stays on screen', combos()[0].terms.length === 2 && combos()[0].terms[1].factor === 0 && model().activeCombination === 1);
    setValue(cf(1), '1'); await settle();
    setValue('#numLoadFactor', '2'); await settle();
    near('λ = 2 multiplies the whole combination once: ΣR_y = 2 × 150 kN', sum(T.results(), 'ry'), 300e3, 1e-12);
    setValue('#numLoadFactor', '1'); await settle();
    press('#btnAddCombination'); await settle(); // "Combination 2" = 1 × Load case 2 (the active load case)
    setValue(cf(0), '3'); await settle(); // 3 × Load case 1 + 1 × Load case 2: the heavier one
    check('a second combination is listed, and both appear in the health report, each with its own result',
      combos().length === 2 && model().activeCombination === 2 && /ULS 1/.test(text('#health')) && /Combination 2 \(shown\)/.test(text('#health')));
    check('the governing value names the combination that produces it', /Governing: SF [^ ]+ at M\d \(\w+\) in “Combination 2”/.test(text('#health')), text('#health').slice(0, 400));
    setValue('#selLoadCase', '0'); await settle();
    check('choosing Load case 1 shows the case again, with its own 100 kN results', model().activeCombination === null && model().activeLoadCase === 1 && Math.abs(T.results().members[0].force / -62500 - 1) < 1e-12 && el('#comboEditor').hidden);
    setValue('#selLoadCase', 'c0'); await settle();
    T.saveNow();
    const rr = T.reloadStoredSession(); await settle();
    check('after saving and reloading the session, both combinations and the one on screen are restored',
      rr.restored && combos().length === 2 && combos()[0].name === 'ULS 1' && JSON.stringify(combos()[0].terms) === JSON.stringify([{ loadCase: 1, factor: 1.5 }, { loadCase: 2, factor: 1 }]) && model().activeCombination === 1);
    near('... with the same results', T.results().members[0].force, nLeft(10e3, 150e3), 1e-12);
    press('#btnDeleteCase'); await settle();
    check('Delete removes the combination on screen and shows the active load case', combos().length === 1 && combos()[0].name === 'Combination 2' && model().activeCombination === null);
    setValue('#selLoadCase', '1'); await settle();
    press('#btnDeleteCase'); await settle();
    check('deleting Load case 2 also removes its factor from the combination', model().loadCases.length === 1 && JSON.stringify(combos()[0].terms) === JSON.stringify([{ loadCase: 1, factor: 3 }]));
  });

  scenario('Opening version 1 files: the λ notice appears only with a settlement, and stays dismissed', async () => {
    if (typeof DataTransfer !== 'function') { skip('opening files', 'this browser cannot build a file list (no DataTransfer)'); return; }
    must('the notice is hidden to start with', el('#updateNotice').hidden);
    if (!(await openFile(JSON.stringify(V1_FIXTURE), 'smoke-no-settlement-v1.truss.json'))) { skip('opening files', 'this browser cannot set files on a file input'); return; }
    check('a version 1 file without a settlement: no notice', el('#updateNotice').hidden);
    await openFile(JSON.stringify({ meta: { loadFactor: 1 }, model: V1_SETTLED_FIXTURE, status: 'solved' }), 'smoke-settlement-v1-report.json');
    check('a version 1 report file (model nested under "model") opens, its settlement in Load case 1',
      model().title === V1_SETTLED_FIXTURE.title && JSON.stringify(model().loadCases[0].settlements) === JSON.stringify([{ node: 2, dx: 0, dy: -0.01 }]));
    check('... and the λ notice appears', !el('#updateNotice').hidden && /scales nodal loads and prescribed support settlements alike/.test(text('#updateNotice')));
    check('the settlement on the pin, which version 1 ignored, is listed once under "Import notes" in the health report',
      /Import notes/.test(text('#health')) && importNoteCount() === 1, text('#health').slice(0, 200));
    if (!T.saveNow().saved) skip('import notes after a restart', 'this browser did not store the session');
    else {
      T.reloadStoredSession(); await settle(); // as at the next start: the saved session is read back
      check('after the session is saved and read back, the import note is still listed, once', /Import notes/.test(text('#health')) && importNoteCount() === 1);
    }
    ctrl('z'); await settle();
    check('Ctrl+Z goes back to the model opened before, with its own import notes (none)', model().title === V1_FIXTURE.title && !/Import notes/.test(text('#health')));
    ctrl('y'); await settle();
    check('Ctrl+Y brings the report\'s model back, with its import note', model().title === V1_SETTLED_FIXTURE.title && importNoteCount() === 1);
    press('#btnDismissNotice'); await settle();
    check('"Got it" hides the notice and remembers it', el('#updateNotice').hidden && T.settings().lambdaNoticeDismissed === true);
    await openFile(JSON.stringify(V1_SETTLED_FIXTURE), 'smoke-settlement-v1.truss.json');
    check('once dismissed it does not come back', el('#updateNotice').hidden);
    await loadExample('pratt');
    check('loading another model clears the import notes', !/Import notes/.test(text('#health')) && importNoteCount() === 0);
  });

  scenario('Saved sessions in this browser: migration and failure notes (smoke-test keys only)', async () => {
    if (typeof Storage !== 'function' || !Storage.prototype) { skip('storage scenarios', 'this browser does not expose Storage'); return; }
    const K = T.storageKeys, realGet = Storage.prototype.getItem, realSet = Storage.prototype.setItem, realRemove = Storage.prototype.removeItem;
    try {
      localStorage.removeItem(K.v2);
      localStorage.setItem(K.v1, JSON.stringify({ model: V1_SETTLED_FIXTURE, settings: { grid: 1, forceUnit: 'MN' }, view: { cx: 2, cy: 1, zoom: 44 } }));
      const res = T.reloadStoredSession(); await settle();
      check('a version 1 session is loaded and migrated', res.restored && res.source === 'v1' && model().title === V1_SETTLED_FIXTURE.title);
      const v2 = readStorage(K.v2);
      check('it is written under the version 2 key, verified, and then the version 1 key is removed', v2 !== null && readStorage(K.v1) === null && JSON.parse(v2).model.version === 2);
      check('its settings and view are kept', T.settings().grid === 1 && T.settings().forceUnit === 'MN' && JSON.parse(v2).view.zoom === 44);
      check('its import note (the pin settlement version 1 ignored) is listed once', importNoteCount() === 1);
      T.reloadStoredSession(); await settle();
      check('at the next start, now from version 2, the import note is still listed, once', /Import notes/.test(text('#health')) && importNoteCount() === 1);
      Storage.prototype.setItem = function (k, v) { if (k === K.v2) throw new Error('QuotaExceededError (simulated)'); return realSet.call(this, k, v); };
      T.saveNow();
      check('a failed save shows a persistent note in the status bar: "Changes not saved — browser storage unavailable"',
        !el('#sbSave').hidden && text('#sbSave') === 'Changes not saved — browser storage unavailable', text('#sbSave'));
      Storage.prototype.setItem = realSet;
      T.saveNow();
      check('the next successful save clears it', el('#sbSave').hidden);
      localStorage.removeItem(K.v2);
      localStorage.setItem(K.v1, JSON.stringify({ model: V1_FIXTURE, settings: {}, view: {} }));
      Storage.prototype.removeItem = function (k) { if (k === K.v1) throw new Error('removal failed (simulated)'); return realRemove.call(this, k); };
      T.reloadStoredSession(); await settle();
      check('if only removing the old version 1 key fails, a different note says so, and the key is kept',
        !el('#sbSave').hidden && /^Saved\. The old version 1 session could not be removed yet/.test(text('#sbSave')) && readStorage(K.v1) !== null, text('#sbSave'));
      Storage.prototype.removeItem = realRemove;
      T.saveNow();
      check('the next save removes it and clears the note', readStorage(K.v1) === null && el('#sbSave').hidden);
      // a read that fails must not be taken for a missing session
      // the version 1 session holds a different model, so a migration over version 2 would show
      const v1Text = JSON.stringify({ model: V1_SETTLED_FIXTURE, settings: {}, view: {} }), v2Text = readStorage(K.v2), title = model().title;
      localStorage.setItem(K.v1, v1Text);
      Storage.prototype.getItem = function (k) { if (k === K.v2) throw new Error('read failed (simulated)'); return realGet.call(this, k); };
      const rf = T.reloadStoredSession(); await settle();
      check('if the version 2 key cannot be read, nothing is loaded in its place: the version 1 session is not migrated over it',
        !rf.restored && rf.source === 'none' && model().title === title, JSON.stringify(rf));
      check('... the status bar says "Changes not saved — browser storage unavailable"', !el('#sbSave').hidden && text('#sbSave') === 'Changes not saved — browser storage unavailable', text('#sbSave'));
      const rs = T.saveNow();
      Storage.prototype.getItem = realGet;
      check('... and saving writes nothing: both stored sessions are unchanged', !rs.saved && readStorage(K.v2) === v2Text && readStorage(K.v1) === v1Text);
      localStorage.removeItem(K.v1);
      T.reloadStoredSession(); await settle(); // reads work again, as after reloading the page
      const rr = T.saveNow();
      check('once the keys can be read again, saving resumes and the note clears', rr.saved && el('#sbSave').hidden, JSON.stringify(rr));
    } finally {
      Storage.prototype.getItem = realGet;
      Storage.prototype.setItem = realSet;
      Storage.prototype.removeItem = realRemove;
      await applyTestSettings(); // the stored sessions above carried other settings (1 m grid, MN)
    }
  });

  scenario('Autosave writes the current model (under the smoke-test key)', async () => {
    await loadExample('fink');
    check('an autosave is scheduled after the change', T.autosavePending());
    await sleep(700);
    check('the autosave has run', !T.autosavePending());
    savedSession = readStorage(T.storageKey);
    must('a session was saved under the smoke-test key', typeof savedSession === 'string' && savedSession.length > 0);
    check('the saved model matches the model on screen', JSON.stringify(JSON.parse(savedSession).model) === JSON.stringify(model()));
    // the page keeps names to the file reader's limits, so the saved session restores exactly the model on screen
    must('the model title field is shown when nothing is selected', !!el('#inspector [data-f="title"]'));
    setValue('#inspector [data-f="title"]', 'T'.repeat(130));
    check('a 130-character title is cut to the 120 characters a file keeps', model().title === 'T'.repeat(120), `${model().title.length} characters`);
    await sleep(700);
    check('... and the session still saves and verifies: no "not saved" note, and the stored title is the same',
      el('#sbSave').hidden && JSON.parse(readStorage(T.storageKey)).model.title === 'T'.repeat(120));
    check('no user storage key was written', userKeysSnapshot() === userKeysBefore);
  });

  scenario('Open…: a saved session and a format-version-1 model file', async () => {
    if (typeof DataTransfer !== 'function') { skip('opening files', 'this browser cannot build a file list (no DataTransfer)'); return; }
    must('the autosave scenario provided a saved session', !!savedSession);
    await loadExample('aframe');
    if (!(await openFile(savedSession, 'smoke-session.json'))) { skip('opening files', 'this browser cannot set files on a file input'); return; }
    check('opening the saved session restores its model', JSON.stringify(model()) === JSON.stringify(JSON.parse(savedSession).model), model().title);
    await openFile(JSON.stringify(V1_FIXTURE), 'smoke-fixture-v1.truss.json');
    const m = model(), r = T.results();
    check('the version 1 file opens with its title, nodes and members', m.title === V1_FIXTURE.title && m.nodes.length === 3 && m.members.length === 2, m.title);
    must('and it solves', r && r.ok, r ? r.errors[0] : 'no results');
    near('member 1 carries -62.5 kN', r.members[0].force, -62.5e3, 1e-12);
    near('member 2 carries -62.5 kN', r.members[1].force, -62.5e3, 1e-12);
  });

  if (SELFTEST) {
    scenario('Deliberately failing scenario (self-test mode only)', async () => {
      await loadExample('mechanism');
      key('n');
      await click(1.5, 1.5);
      check('(self-test) the model was changed before the failure', model().nodes.length === 9, `${model().nodes.length} nodes`);
      throw new Error('deliberate failure: the clean-up must still restore everything');
    });
  }

  /* ------------------------------------------------------------------ runner */
  function sameResults(a, b) {
    if (!a || !b || a.ok !== b.ok || a.members.length !== b.members.length || a.nodes.length !== b.nodes.length) return false;
    return a.members.every((m, i) => Object.is(m.force, b.members[i].force) && m.status === b.members[i].status) &&
      a.nodes.every((n, i) => Object.is(n.ux, b.nodes[i].ux) && Object.is(n.uy, b.nodes[i].uy));
  }

  /** The settings every scenario assumes. Also re-applied after a scenario loads a stored session with other settings. */
  async function applyTestSettings() {
    press('#segGrid button[data-grid="0.5"]');
    setChecked('#chkSnap', true);
    setChecked('#chkSnapNodes', true);
    setChecked('#chkLive', true);
    setChecked('[data-show="showDeformed"]', false); // picking then uses the model positions only
    setValue('#selForceUnit', 'kN');
    setValue('#numLoadFactor', '1');
    await settle();
  }

  async function main() {
    if (!T || T.version !== 2) {
      title.textContent = 'TrussLab smoke test: window.TrussLabTest (version 2) is missing. Open index.html?smoke.';
      title.style.color = COLORS.fail;
      return;
    }
    const t0 = performance.now();
    userKeysBefore = userKeysSnapshot();
    const start = T.capture();
    const startResults = T.results();
    const ownCapture = Object.prototype.hasOwnProperty.call(canvas, 'setPointerCapture');
    const nativeCapture = canvas.setPointerCapture;
    canvas.setPointerCapture = function () { /* synthetic pointers cannot be captured (see the header) */ };
    try {
      await settle();
      heading('Setup');
      await applyTestSettings();
      const s = T.settings();
      check('test settings applied: 0.5 m grid, snapping and live solve on, kN, λ = 1, deformed shape hidden',
        s.grid === 0.5 && s.snap && s.snapNodes && s.liveSolve && s.forceUnit === 'kN' && s.loadFactor === 1 && !s.showDeformed);
      for (const sc of scenarios) {
        heading(sc.name);
        try { await sc.fn(); } catch (err) { record('fail', 'scenario stopped', err && err.message ? err.message : String(err)); }
        finally {
          // leave nothing half-done for the next scenario
          canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' }));
          keyUp(' ');
          if (!el('#helpModal').hidden) key('Escape');
          blurAll();
        }
      }
    } finally {
      heading('Clean-up and isolation');
      let restoreError = null;
      try { T.restore(start); await settle(); } catch (err) { restoreError = err; }
      if (ownCapture) canvas.setPointerCapture = nativeCapture; else delete canvas.setPointerCapture;
      const diffs = restoreError ? [`restore() threw: ${restoreError.message}`] : T.diff(start, T.capture());
      check('the app is back exactly as it was before the test (model, settings, view, tool, selection, undo history, panels)', diffs.length === 0, `differs: ${diffs.join(', ')}`);
      check('re-solving the restored model gives the same results as at the start', sameResults(startResults, T.results()));
      check('no autosave is pending after the clean-up', !T.autosavePending());
      check('your saved sessions are unchanged (every user storage key, versions 2 and 1 and the backups)',
        userKeysSnapshot() === userKeysBefore, 'one changed during the test; was TrussLab open in another tab?');
      check("canvas.setPointerCapture is the browser's own method again",
        canvas.setPointerCapture === nativeCapture && (ownCapture || !Object.prototype.hasOwnProperty.call(canvas, 'setPointerCapture')));
      const smokeKeys = Object.values(T.storageKeys).concat(Array.from({ length: 19 }, (_, i) => `${T.storageKeys.backup}.${i + 2}`));
      for (const k of smokeKeys) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } }
      T.cancelAutosave();
      finish(performance.now() - t0);
    }
  }

  function finish(ms) {
    const failed = records.filter((r) => r.status === 'fail');
    const passed = records.filter((r) => r.status === 'pass').length;
    const skipped = records.filter((r) => r.status === 'skip').length;
    const isolationOk = records.filter((r) => r.scenario === 'Clean-up and isolation').every((r) => r.status === 'pass');
    let verdict;
    if (SELFTEST) {
      const expected = failed.filter((r) => r.scenario.startsWith('Deliberately failing') && r.name === 'scenario stopped');
      verdict = expected.length === 1 && failed.length === 1 && isolationOk ? 'PASS' : 'FAIL';
    } else {
      verdict = failed.length === 0 ? 'PASS' : 'FAIL';
    }
    title.textContent = `TrussLab smoke test${SELFTEST ? ' (self-test mode)' : ''}: ${verdict}`;
    title.style.color = verdict === 'PASS' ? COLORS.pass : COLORS.fail;
    line(`${passed} passed, ${failed.length} failed${SELFTEST ? ' (exactly 1 deliberate failure expected)' : ''}, ${skipped} skipped, ${(ms / 1000).toFixed(1)} s`, null, true);
    window.TrussLabSmokeResult = Object.freeze({ mode: SELFTEST ? 'selftest' : 'normal', verdict, passed, failed: failed.length, skipped, records: records.slice() });
    console.log(`[smoke] ${verdict}: ${passed} passed, ${failed.length} failed, ${skipped} skipped`);
  }

  main().catch((err) => {
    title.textContent = `TrussLab smoke test crashed: ${err && err.message ? err.message : err}`;
    title.style.color = COLORS.fail;
    console.error(err);
  });
})();
