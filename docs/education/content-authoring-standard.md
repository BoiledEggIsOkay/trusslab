# TrussLab Content-Authoring Standard

*Phase 0 deliverable. Written 2026-12-02 against `main` at `802901b` (revision 4 of the Phase 0 specification). It changes no code and authorises no milestone.*

This standard says how TrussLab's educational content is written, calculated, assessed, sourced, reviewed and approved. A future author, human or Claude Code, should be able to write a unit from this standard and the sources listed below, without rebuilding the educational philosophy from the whole blueprint.

## How this standard relates to the other documents

| Document | What it decides | What this standard takes from it |
|---|---|---|
| `educational-blueprint.md` | What is taught and why: units, prerequisites, experiments, archetypes, mastery semantics, scope, decisions | The unit's entry (§4), prerequisites (§5.3), archetype (§6.3), experiments (§7), notation policy (§8.5), assessment principles (§9), mastery (§10), decisions (§14) |
| `educational-architecture.md` | How content is represented: records, fields, validation, assessment and evidence rules | Every field named here is defined there (§4.2, §6, §9). The schema is authoritative; this standard says how to fill it |
| `education-roadmap.md` | When each unit is written, and with which tests, reviews and acceptance | The content-batch standard CB (§0.4), the milestone that schedules the unit (§11) |
| `.claude/skills/trusslab-engineering-rules/` | The engineering and mathematical rules of TrussLab | Every engineering statement in content must follow it |
| `.claude/skills/trusslab-ui-design/` | Interface and accessibility rules | §I below applies them to content |

**Rule markers.** A rule marked † is checked mechanically by the content lint (architecture §12.1). All other rules are checked by the reviewers in §K. "Must" is a requirement; "should" is the default, and the author states a reason when departing from it.

**Before writing a unit, read:**

1. its entry in blueprint §4, including the objectives, content, misconceptions and revisits;
2. its row in blueprint §5.3, and the units that it requires and recommends;
3. its archetype in blueprint §6.3;
4. its experiments in blueprint §7;
5. the glossary terms and equation cards that its prerequisites have already introduced, in their content files;
6. its milestone in the roadmap, including whether the unit is split-tier (roadmap §11.4).

---

## A. Intended learner and voice

**The reader** is a complete beginner: an adult or older teenager who reads fluently and can do arithmetic, but has no physics, statics or engineering knowledge (blueprint §2.4). They may have forgotten algebra. The course teaches the mathematics it needs, when it needs it (blueprint §4.11). Nothing outside the unit's prerequisites can be assumed.

**Voice.**

- Write clear, accessible prose at high-school level, without becoming childish. Address the learner as "you" where it helps. Never use baby talk, jokes that hide content, or exclamation marks for praise.
- Use plain words, short sentences and the active voice, with one idea per sentence. Write in sentence case.
- Name the body *on* which a force acts ("the force the support exerts on joint B"), not pronoun chains.
- Be precise. A definition says exactly what the word means in this course.
- Put a unit on every number, and use the real minus sign (−).
- Do not use "obviously", "simply", "just", "clearly" or "of course". What is obvious to an engineer is the lesson for a beginner.

**No unexplained jargon.** Every technical word is defined where it is first needed, and is marked up as a glossary term (§D). A word must never be used before its term is introduced in the course (†, for marked-up terms; reviewers check unmarked uses).

**No misleading simplifications** (blueprint principle P10).

- Simplify by limiting the scope, never by saying something false. The plain explanation may be less complete than the formal one, but never wrong.
- When a statement holds only within an idealisation, say so: "in an ideal pin-jointed truss…", "in TrussLab's linear model…".
- Distinguish "in TrussLab's model" from "in real structures" wherever they differ. Examples: restraints work in both directions; Euler buckling with K = 1; no resistance factors; loads only at nodes.

**Engineering restrictions** that content must never break (`CLAUDE.md`, the engineering-rules skill):

- The model is 2D, linear-elastic, small-displacement and pin-jointed. Members carry axial force only: never suggest bending in a truss member, or a 3D model.
- Euler buckling is pin-ended, K = 1.
- An unstable model has no results. Say "unstable: no solution"; never show numbers for it.
- Safety factors, utilisations and classifications are never added or combined across load cases or combinations.
- There is no universal deflection limit. The span / maximum-displacement ratio is not a criterion (unit D9).
- λ is the "load multiplier" (DEC-09). It is never called a load factor, a safety factor or γ.
- TrussLab is an educational tool, not a code-compliant design application (DEC-13).

---

## B. Teaching sequence

Every unit covers the ten stages below. The archetype (blueprint §6.3) decides their order. This turns the blueprint's eleven-step core sequence (§6.1) into a checklist.

| # | Stage | What it does | Section kind (architecture §4.2) |
|---|---|---|---|
| 1 | Establish the physical situation | A real, concrete situation that needs the idea: a shelf, a bridge, a rope on a crate | `situation` |
| 2 | Predict | The learner commits to what will happen before seeing it (POE) | `predict` |
| 3 | Introduce terminology | Name what the learner has met, where it is first needed (§D) | `name`, plus `[[term]]` markup at first use |
| 4 | Explain the physical principle | Why it happens, in plain words first, then precisely (§C) | `explain` |
| 5 | Develop the mathematics | The equation, after its quantities are explained, with its card (§E) | `formalise`, `explain.formal` |
| 6 | Work through an example | A complete solved problem with the solver's or `TrussPhysics` numbers (§F) | `worked` |
| 7 | Experiment or practise | Explore an experiment (§H), then faded practice | `explore`, `practice` |
| 8 | Explain the observed result | Address the learner's own prediction, right or wrong | `explain` (after the reveal) |
| 9 | Connect to engineering | Where the idea matters in real structures and in TrussLab; what it builds on; where it is revisited | `apply`, `connect` |
| 10 | Assess understanding | The unit check, taken as a sitting (§G) | `check` |

**Order by archetype.** Stages that an archetype marks as minor may be brief, but none is omitted without a stated reason in the unit's review notes.

| Archetype | Order of stages | Notes |
|---|---|---|
| T1 Phenomenon / conceptual | 1, 2, 7 (explore), 8, 3, 4, 9, 10 | Little or no mathematics; stages 5–6 only if the unit has an equation |
| T2 Quantity-building | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 | The default order. Include unit-error traps in practice |
| T3 Mathematical tool | 1 (a problem that needs the tool), 3, 5, 6, 7 (faded practice), 9 (apply to a physical problem), 10 | Stage 2 where the tool's result can be predicted |
| T4 Procedural method | 1, 4 (why this method), 3, 5, 6, 7, 9 (a "when not to use it" case), 10 | Check each step against the solver |
| T5 Predict–observe–explain | 1, 2, 7 (explore, results gated), 8, 3, 4, 5, 6, 7 (practice), 9, 10 | The prediction must come before the observation |
| T6 Computational glass-box | 1, 6 (a small model by hand), 7 (the same in the Explorer), 8, 5, 9 (scale up; limits), 10 | Every number traced to the result object |
| T7 Design studio | 1 (the brief), 3, 7 (attempt, check, revise), 8, 9 (alternatives), 10 | An unscored reflection replaces graded reasoning |
| T8 Synthesis / review | 1 (a scenario), 7 (mixed retrieval), 8, 9, 10 | A misconception audit across units |

**Predict–observe–explain (POE).**

- In every T5 unit, and wherever an observable result and a known misconception exist (P7), the prediction comes before the observation. The prediction is a `prediction` item (†). The results stay hidden until it is committed, by the prediction gate (architecture §11.4).
- The explanation addresses the learner's actual prediction. If it was right, say why it is right. If it was wrong, say what would have to be true for it to be right, and why that is not so.
- A prediction measures prior belief. It is never scored towards demonstration (architecture §9.4.4).

**Fading.** Practice goes from a full worked example, to one with a blank, to an independent problem (the worked-example effect; blueprint §6.1).

**Connect.** Every unit ends by naming what it built on and where it will be revisited (P8; the unit's `revisitedIn`).

---

## C. Explanation layers

Each concept is explained in up to six layers. Each layer has its own place in the unit:

| Layer | Purpose | Where it lives | Required |
|---|---|---|---|
| Intuitive physical explanation | What happens and why, in everyday words | `explain.plain` | Always |
| Formal physical explanation | The precise statement, with its idealisation | `explain.formal` | Always |
| Mathematical representation | The equation, with symbols, units and limits | `formalise` with an equation card (§E) | When the concept has an equation |
| Worked example | The idea applied to a concrete problem with real numbers | `worked` (§F) | Quantitative units |
| Engineering interpretation | What it means for a real structure and for a TrussLab result | `apply`, `connect`, `worked.interpretation` | Always |
| Common misconception or limitation | What learners wrongly believe, refuted; where the idea stops being valid | `misconception` sections; the card's `notValidWhen`; the term's `scope` | Each listed misconception; each limitation |

**Rules.**

- **No equation before its quantities.** Every quantity in an equation is explained, and its glossary term introduced, before the equation appears (P4, P5; †: the card's variables must be met terms).
- **Phenomenon before abstraction** (P2). A situation, picture or experiment comes before the first equation of the unit.
- **Misconceptions are always refuted.** State the misconception, then immediately refute it with the reason. Never state it alone: a bare misconception can reinforce itself (blueprint §6.2).
- **Guided and Technical modes carry the same facts** (DEC-14). Every layer exists in both modes, and the modes differ only in scaffolding:

  | | Guided (default) | Technical |
  |---|---|---|
  | Order of `explain` | Plain first, formal one click away | Formal first, plain one click away |
  | Worked examples | Fully expanded | Collapsed to the result, steps one click away |
  | Hints | Offered | On request |
  | Situation pictures | Shown | Collapsed |

  No information, number or assumption exists in only one mode. Assumptions, limitations and sources are never hidden in Technical mode (architecture §6.8).
- **Visual explanations.**
  - Every unit has at least one diagram or scene before its first equation.
  - Diagrams use the design tokens' colour meanings (tension, compression, load, reaction, selection), and never rely on colour alone (§I).
  - Scales are labelled. There are no travelling-load animations. Animations respect reduced motion (`design-conventions.md` §6).

---

## D. Terminology and glossary

The glossary schema (architecture §6.1) is authoritative. These rules say how to use it.

**Introduce a term when it is first needed.** The learner meets the thing first, and the name second (blueprint §6.1, modification 2). The unit's `name` section lists its new terms, and each has a complete glossary record (†).

**Markup** (SP9).

- Mark a term up explicitly with `[[term-id]]`, or `[[term-id|display text]]` for an inflected or shortened form. There is no automatic detection.
- Mark up every glossary term at its first occurrence in each unit; the system links only the first one (architecture §6.4). †: the lint flags a term listed in the unit's `name` section that has no marked-up occurrence.
- A unit may mark up only terms introduced in the unit itself or in an ancestor unit (†). If a term is needed earlier, either teach it in this unit or move the unit's prerequisites; do not link ahead.
- Content contains no HTML. Use `[[…]]` and the `_` subscript convention only (†).

**Writing a definition.**

- `plain`: 1–3 sentences, using only terms already introduced (†). Lead with what kind of thing it is, then what distinguishes it: "A *reaction* is a force that a support exerts on a structure to keep it in place." Avoid "X is when…".
- `formal`: the rigorous definition, with the idealisation it assumes.
- `meaning`: what it tells you about a structure. `example`: a concrete case, preferably a TrussLab model and the result field that shows it.
- **No circular definitions.** A definition never uses the term itself, and the graph of term prerequisites is acyclic (†). Two terms that are best understood together (stress and strain) are introduced in order, with the second defined in terms of the first.

**Synonyms.** Choose one preferred term as `term`, and list the others in `aliases` ("imposed load"; alias "live load"). In prose, use the preferred term. Mention a synonym once, when it is introduced ("also called live load"), and name the code or community that uses it.

**Abbreviations.** Write the full term at its first use in each unit, with the abbreviation in parentheses: "free-body diagram (FBD)". Record it in `abbreviation`. Use only abbreviations that engineers really use (FBD, DSM, SF, FoS).

**Everyday words with technical meanings** (load, stress, strain, moment, work, weight, stiff, strong) must be contrasted with their everyday sense where they are introduced: "In everyday speech *stress* means worry. Here it means force per unit area."

---

## E. Equations and notation

**Every equation shown to a learner is an equation card** (architecture §6.2; blueprint §8.3) (†). The card must explain:

- **the physical relationship**, in words (`plain`), and why it holds (`why`: a sketch, plus an optional derivation);
- **each symbol**: meaning, glossary term and unit (`variables`) (†: every variable resolves to a term with a unit kind);
- **units**: SI by default, with the TrussLab display units;
- **assumptions** (`assumptions`);
- **conditions of applicability** (`validWhen`);
- **limitations**, and where the equation misleads (`notValidWhen`);
- **dimensional consistency** (`dimensionCheck`), which is mandatory. The author writes the check, the lint verifies the dimension algebra on the variables' kinds (†), and the reviewer confirms it;
- **common errors** (`commonErrors`), linked to item signatures where one exists.

**Units.** SI base units in every calculation: m, N, Pa, kg, s, m², m⁴. Substitutions are written in SI base units, never mixed, and the result is shown in SI and in the display unit (`design-conventions.md` §6; blueprint §8.3). Conversions happen only at the boundary, and squared and fourth-power conversions are taught explicitly (F1).

**Notation.** Follow the notation policy in blueprint §8.5 and the notation registry (architecture §6.5). Do not invent a competing convention. In particular:

- the unit newton is upright N; axial force is italic *N*; the normal force is F_N;
- weight, the gravitational force, is **F_g = m·g**. **W** means work only. Learner-facing content writes a member's self-weight as F_g = ρ·A·L·g, with F_g/2 at each end node;
- static friction satisfies **|F_s| ≤ μ_s·F_N**. It takes the value equilibrium needs, up to that limit, and acts against the tendency to slide; kinetic friction is F_k = μ_k·F_N;
- λ is the load multiplier, and γ the combination factor; a code factor is named with its code ("γ_F in EN 1990");
- **K** (bold) is the stiffness matrix, and "K = 1 (effective-length factor)" is written out;
- r is the restraint count only in the Maxwell count; r_g is the radius of gyration where both appear;
- "change of length δ" and "chord deflection δ" are always named in full;
- σ_y is the yield stress. Code identifiers such as `fy` are never shown.

A symbol with more than one meaning names its `notationId` on every card (†).

**Signs.** x to the right, y upward, angles anticlockwise from +x in degrees. Loads and reactions are positive in +x and +y, and axial force is positive in tension. State the convention wherever a sign carries meaning.

**Writing equations.** Plain text with the middle dot for products (`σ = N/A`, `δ = N·L/(E·A)`), `_` for subscripts, and superscript characters for powers. An equation is never typed as an image.

---

## F. Worked examples

A worked example (schema: architecture §4.2, section kind `worked`) must contain:

| Element | Field | Rule |
|---|---|---|
| Physical problem statement | `problem` | A real situation, stated precisely |
| Diagram, or a precise description | `figure` with `alt` | The geometry, loads and supports, drawn or described fully enough to draw |
| Known values | `givens` (from `compute`) | Inputs may be typed as givens. Each has a symbol, a name and a unit kind |
| Unknown values | `unknowns` | What is to be found |
| Assumptions | `assumptions` | The idealisations used, for example "pin joints; loads at nodes; no self-weight" |
| Step-by-step derivation | `steps` | Each step states the principle or equation card it uses, then the substitution, then the result |
| Units throughout | q-tokens | Every number is a quantity with a kind, so the display units follow the learner's settings |
| Physical interpretation | `interpretation` | What the result means for the structure |
| Reasonableness check | `reasonableness` | A sign, order-of-magnitude, limiting-case or equilibrium check |

**Where numbers come from** (DEC-02).

- **Structural results** (reactions, member forces, displacements, stresses, safety factors) come from `FEA.analyze()` on the example's sandbox model (`model`), read from the result object. The example names the result field it reads, so that a reviewer can trace it (`members[k].force`, `reactions`).
- **Non-structural results** come from tested `TrussPhysics` functions, called in `compute`.
- **A computed number is never typed** into the text and presented as a calculation result. †: the lint flags numbers with more than three significant figures in text fields, and runs every `compute` on its model to confirm finite values.
- When a hand method is taught (the method of joints, sections, reactions), the example shows the hand calculation and then states that TrussLab's solver gives the same value. The hand values are computed in `compute` by the same steps, and a test compares them with the solver (roadmap CB).
- If the model has a self-weight case, or is statically indeterminate, member forces change when sections change. A sizing example on such a model must re-analyse (`design-conventions.md` §4); say so in the assumptions.

**Fading.** In practice, follow the example with a version with one blank (a `completion` item), then an independent problem.

---

## G. Assessment questions

The item schema is architecture §9.1. The sitting and evidence rules (architecture §9.4) decide what an answer proves. Authors must write items that fit them.

**Every item tests an identifiable objective.** Its `concepts` are concepts of one of the unit's objectives, and the reviewer maps each item to an objective. An item that tests nothing in the objectives is removed.

**Concept tags decide evidence**, so tag precisely:

- `concepts` lists what the item tests. For an item in a unit's check, these are concepts the unit teaches (†).
- `uses` lists the prerequisite concepts the item **genuinely requires**. The test: could a learner who lacks the concept answer correctly? If not, list it. A concept that is only mentioned in the wording, or that the learner could bypass, is **not** listed. A correct answer to the item becomes dependent evidence for every listed concept (architecture §9.4.3), so over-tagging inflates mastery.
- A `signature` or a misconception tag may name only a concept in `concepts` or `uses` (†).

**Difficulty levels** (blueprint §9.3): 1 recognition, 2 single-step application, 3 multi-step, 4 transfer. **Minimum per unit** (blueprint §9.4):

- one diagnostic item per listed misconception (†);
- at least four parametrised level-2 or level-3 items in a quantitative unit (†);
- at least one level-4 item or model task where meaningful;
- a unit check of 4–6 slots that covers every concept the unit teaches with at least one item at the required level: level 3, or the highest objective level of the concept if that is lower (†; architecture §9.5);
- a phone-compatible route for every check slot: a model task needs a `phoneAlternative` with the same concepts and level (SP7; †);
- no `prediction` or `explain` items in a check (†);
- for a split-tier unit, a separate extension check (`extension.check`, 2–6 items, all `part: 'extension'`) covering the extension's concepts. Extension items never go into the base check (†; architecture §4.2).

**Multiple-choice items.**

- Exactly one correct option for `choice` (†), and 3–4 options in total.
- Each wrong option is a plausible answer that a learner holding a specific misconception, or making a specific error, would choose. Tag it with that misconception (`misconception`), and give feedback that refutes it.
- No "all of the above" or "none of the above". Options are of similar length and form, so the right answer does not stand out.
- Diagnostic items follow the design principle of concept inventories (blueprint §6.4) but never copy their items.

**Numeric items.**

- The `answer` is a function of the parameters and `ctx`: the solver or `TrussPhysics`, never a typed constant (DEC-02).
- State the unit the learner answers in (`unit`), and accept answers within the tolerance, not exact digits. The defaults are 1 % of |answer| or 0.1 % of the reference magnitude, whichever is larger (architecture §9.2).
- Declare `ref` whenever the answer can be zero or comes from the solver (†), so that a correct 0 is accepted.
- **Signs.** Use `sign: 'signed'` when the sign carries meaning (tension or compression, a direction, a reaction's sense), so that "right size, wrong sign" gets its own feedback. State the sign convention in the prompt. Use `'magnitude'` only when the prompt asks for a size.
- Add signatures for the predictable errors: sin and cos swapped, a missing factor of 2, L instead of L², the strong-axis I, a 10³ or 10⁶ unit slip. The checker already recognises powers of ten (architecture §9.2).
- A signature is matched only after an incorrect verdict. Generators must avoid parameters for which a signature's value equals the correct answer (for example 45° for a sin/cos swap) (†).
- Parametrised items draw from physically sensible ranges. Avoid degenerate values, such as an angle that makes the asked component zero, unless that is the point (†: generators are run for 50 seeds).

**Predictions.** Write the prompt as a commitment ("Which members will be in compression?"), with options that cover the real misconceptions. The `outcome` comes from the solver or `TrussPhysics`. Predictions are practice evidence only.

**Hints.** At most three, in increasing help: a nudge, then the relevant equation card, then a worked step. Using the final hint makes the attempt ineligible for demonstration, so the final hint may show the method but not the answer.

**Feedback.** Correct: say briefly why it is right. Incorrect: refute the specific error (from the option or signature), then point to the section or card that teaches it. Feedback never only says "wrong".

**Written reasoning** is never graded automatically (`CLAUDE.md`). Use an `explain` item: the learner writes or thinks through an explanation, then compares it with the expert explanation (`expert`) and may rate themselves. It is unscored and gives no evidence.

**Sittings.** A unit check is taken as a sitting: one set of item instances, each answered once, with feedback shown only when the sitting closes (architecture §9.4.1). Write check items that are independent of each other: no item may reveal another's answer, and the order of items and options must not matter. Prefer parametrised items or several variants for check slots. A fixed multiple-choice item can be learned by elimination over repeated sittings, so a check should not consist only of fixed items.

---

## H. Experiments and simulations

The experiment schema is architecture §4.2. Every experiment must define:

| Requirement | Field |
|---|---|
| Learning objective | `objective` |
| Initial state | `physics.inputs` defaults (non-structural), or `build(ctx, params)` with the default parameters (structural) |
| Controls | `physics.inputs` with bounded ranges; `params` (SP11) for structural experiments; `editable` for the free edits it invites on larger screens |
| Prediction | `predict` (a prediction item), where an observable exists |
| Observed result | `observe` |
| Explanation | `conclusion`, and the unit's `explain` section after the reveal |
| Concepts | `concepts` |
| Structural or non-structural classification | `kind`: `'physics'`, `'structural'` or `'comparison'` |
| Phone compatibility | `phone`: `'full'`, `'view'` or `'unavailable'` |
| Existing or new application functionality | `basis`: E, E+, N-sim, N-ui or N-logic (blueprint §7.1). A new capability must be scheduled in the experiment's milestone |

**Numbers.** Structural results come from `FEA.analyze()` on a sandbox model. Non-structural calculations come from `TrussPhysics` (DEC-02). A simulation never imitates the truss solver; anything structural is solved by the solver (architecture §7.1).

**Isolation and phones.**

- Structural experiments run in a sandbox and never modify the learner's project (DEC-05). Exports from a sandbox are labelled as experiment output (SP6). λ and the target factor of safety belong to the experiment (SP4).
- Parameter controls must be declared and bounded, and they rebuild the sandbox from the builder (SP11). They are exploration, not editing.
- On phones, structural editing is refused (DEC-06). No unit may require a structural edit on a phone. Every check that uses an editing experiment has a non-editing route (SP7).
- Experiment models are built in the content file, and never added to `TrussModel.EXAMPLES` (architecture §2.9).

**Honest experiments.**

- Label deformation scales. Do not animate travelling loads (use discrete states). Show "unstable: no solution" for a mechanism. Provide a reduced-motion version of any animation.
- Motion appears only to explain statics and equilibrium (DEC-01).
- Illustrative data, such as an idealised stress–strain curve, is labelled as illustrative on screen, and its values are sourced (§J).

---

## I. Accessibility

Content is accessible by construction. The detailed interface work belongs to the milestones that build it (roadmap 2.8 and the content batches), under `trusslab-ui-design`.

- **Keyboard.** Every control an experiment or item needs can be operated from the keyboard. Instructions never say only "drag" or "click": give the keyboard route too, or use wording that fits both ("move the slider").
- **Labelled inputs.** Every input has a visible label with its unit ("Angle θ (degrees)"). Experiment sliders have a numeric field beside them (architecture §11.7).
- **Text alternatives.** Every meaningful figure has an `alt` text that conveys what the learner must learn from it, not just what it looks like (†: `figure.alt` is required). Scenes generated by `TrussPhysics` carry a description built from the same numbers (architecture §7.4).
- **Screen-reader descriptions.** Where a visual conveys a learning objective (a mode shape, a force pattern), the text or the description states the conclusion in words.
- **Readable typography and contrast.** Use the design tokens (minimum text size, WCAG 2.2 AA contrast). Keep paragraphs short, and use lists for steps.
- **Colour-independent instructions.** Never "the red member": write "member M3 (in compression, shown red)". Every colour meaning is paired with a sign, a label or a pattern.
- **Phone layouts.** Content must read in a single column at 390 px: no wide tables in unit text, and no instruction that depends on two panels side by side.
- **Reduced motion.** Content never depends on an animation to convey its point.

---

## J. Sources and engineering accuracy

**What needs a source** (DEC-12):

- factual and historical claims;
- material properties and empirical values (E, σ_y, ρ, g on other bodies);
- code provisions and combination factors;
- case studies;
- any number that does not come from TrussLab's own calculation on the stated model.

Definitions, derivations and values computed by TrussLab from stated inputs need no external source; their source is the equation card or the solver.

**How to cite.** Use a Source record (architecture §4.2): `citation`, `edition` (required for standards and handbooks), `date`, `locator` (clause, table or page), `kind` and `claim`. A term, card or item with an empirical value and no source fails the lint (†).

**Kinds of value.** Every empirical number says what kind of value it is, both in `kind` and in the text a learner reads:

| Kind | Meaning | How the text says it |
|---|---|---|
| `measured` | From a reported measurement | "measured as…" |
| `nominal` | A specified or catalogue value | "nominal…" |
| `approximate` | A representative value within a known range | "about…", "≈" |
| `estimated` | Derived by estimation, with its basis stated | "estimated at… (from…)" |
| `illustrative` | Chosen to show an idea, not a property of any real material or structure | "illustrative values" |
| `definition` | Exact by definition (g = 9.80665 m/s² standard gravity) | "by definition" |
| `code-provision` | Taken from a design code, edition stated | "EN 1990:… (illustrative)" |

**Reliable sources.** Standards and codes (edition verified when written), established textbooks, peer-reviewed papers, government or standards-body data, and manufacturer data sheets for products. An encyclopaedia or unattributed web page is never the only source of a value.

**Assumptions.** Every simplification of a real structure lists its assumptions: joints idealised as pins, loads lumped at nodes, self-weight lumped as F_g/2 per end, members straight and prismatic, linear elastic, 2D.

**Design codes** (DEC-13).

- EN 1990 and ASCE 7 combinations appear only as labelled illustrations, with the edition and provisions verified at writing time. They are never universal rules.
- Load factors and resistance factors are explained separately. TrussLab applies no resistance factors, and content says so.
- No text teaches a procedure that applies safety twice (unit D7; blueprint §8.4).
- A favourable permanent action is treated only as the cited standard, edition, combination and national provisions say.
- TrussLab is described as an educational tool, never as code-compliant.

**TrussLab's presets** are representative values, and content says so: steel 200 GPa, aluminium about 69 GPa, timber along the grain about 11 GPa, Douglas fir about 540 kg/m³ at 12 % moisture content (approximate). The Douglas fir limit stress is the clear-wood compressive strength, and graded design values are much lower (unit B7).

**Case studies.** Their selection is deferred to milestone 4.5 (DEC-12). Until then, real structures are named only in general terms ("a roof truss", "a railway bridge"), with no specific factual claims.

---

## K. Content review process

### Content states

A unit's `status` (architecture §4.2):

| State | Meaning | Learners see it | Who sets it |
|---|---|---|---|
| `planned` | Outline only: ID, title, tier, archetype, prerequisites. Taught concepts are added by the content batch that first teaches them (maintainer decision E4) | No | Milestone 2.1 (the outlines) |
| `draft` | Being written or reviewed; it may be incomplete, and it is not accuracy-reviewed | No. Smoke mode may open it for testing (SP8) | The author |
| `ready` | Passed every step below; approved | Yes | The author, only after step 9, in the milestone that the maintainer approves |
| `retired` | Replaced (`supersededBy`); kept so that IDs and evidence resolve | No (legacy units: shown until retired) | A retirement or correction milestone |

A split-tier unit's later part has its own `extension.status`, with the same meanings (roadmap §11.4).

### Workflow

Each unit goes through these steps inside its content-batch milestone (roadmap §0.4), which follows `trusslab-milestone-workflow`:

1. **Confirm the learning objectives and prerequisites** against blueprint §4 and §5.3. Every concept the unit uses is taught by an ancestor (†). The unit's hard prerequisites are `ready`, or are covered by an active legacy unit (†; roadmap gate 4).
2. **Draft the content** (`status: 'draft'`), following §A–§J.
3. **Review physical and mathematical accuracy.** The author self-checks against the engineering-rules skill and the checklist below.
4. **Review terminology and notation:** markup, definitions, the notation policy, symbols with more than one meaning (§D, §E).
5. **Validate the equations and worked examples:** dimension checks; every number traced to the solver or `TrussPhysics`; the hand values compared with the solver in a test (§E, §F).
6. **Validate the assessments and experiment metadata:** objectives covered, tags and `uses` justified, tolerances and signs, phone routes, experiment fields (§G, §H).
7. **Run the content lint:** `check.sh` (HC), with the curriculum lint over every content file and 0 seal errors (SR). Fix every error. Warnings are explained in the report.
8. **Obtain the engineering reviewer's approval.** The `trusslab-engineering-reviewer` agent reviews the batch through `trusslab-review`, with the regression auditor when page code or tests changed (roadmap §0.2). Every confirmed Critical or High finding is fixed, and Medium findings are fixed or justified. Set `review.engineering` to the date.
9. **Obtain the maintainer's approval** of the milestone report. Set `review.maintainer` to the date.
10. **Mark the unit `ready`** only after steps 1–9 have passed. For MVP units, the genuine novice walkthrough (DEC-15; roadmap 3.9) follows the batch, before Phase 4, and its blocking findings are corrected through this same workflow; set `review.novice` when the unit has been walked through.

**The engineering accuracy checklist** (steps 3 and 8):

- [ ] Every physical statement is true within its stated idealisation, and the idealisation is stated.
- [ ] The model's restrictions (§A) are respected: no bending in truss members, 2D, K = 1, no numbers for mechanisms, no SF combined across cases, no universal deflection limit, λ named correctly.
- [ ] Every equation is dimensionally consistent, and its assumptions and limits are stated.
- [ ] The notation follows blueprint §8.5 (F_g for weight, W for work, |F_s| ≤ μ_s·F_N, N and newton distinguished).
- [ ] Every structural number traces to `FEA.analyze()`, and every non-structural number to a tested `TrussPhysics` function.
- [ ] Determinacy and settlement statements follow blueprint §4.12.
- [ ] Every empirical value has a source and a kind; code examples are labelled illustrative, with the edition stated.
- [ ] Items: correct answers are correct; distractors are wrong for a stated reason; tolerances, `ref` and signs are right; `uses` lists only genuinely required concepts.
- [ ] Misconceptions are refuted, never only stated.
- [ ] Statements copied from the blueprint (experiment objectives, observations and conclusions, unit objectives) are re-verified against the solver or a stated formula, not trusted because the blueprint says them.

### Corrections to `ready` content

Corrections preserve stable identifiers and learners' progress (roadmap gate 3):

| Change | How | IDs | Review |
|---|---|---|---|
| Wording, typo or clarity, with no change of meaning | Edit in place; the unit stays `ready` | Unchanged | Maintainer; the engineering reviewer also, if a technical sentence changed |
| A factual or engineering error | Fix in a correction milestone; the unit stays `ready` unless the error is serious enough to mislead, in which case it returns to `draft` until fixed (progress is kept) | Unchanged | Steps 3–9 for the affected parts |
| An item whose correct answer, concepts or level change | Create a new item with a new ID; retire the old one (`supersededBy`) | Never reuse an ID | Steps 5–9 |
| A concept split, merged or renamed | New concept IDs, with an alias or `supersededBy` from the old ones | Old IDs keep resolving | Steps 1, 3–9 |
| Sections reordered, added or removed | Edit in place | Section indices may change; only the reopening position is affected (architecture §10.2) | As the content requires |
| A unit replaced | Retire it with `supersededBy` | The unit ID is never reused | As for a new unit |

Past evidence is never reinterpreted. Attempts record the item's level at the time they were made (architecture §9.4.2). A threshold change applies to future transitions only (DEC-10; architecture §9.5). Every correction milestone runs the progress-compatibility test: a record made before the change loads, and nothing in it is lost (architecture §9.7).

---

## Unit readiness checklist

A short form of the above, for a unit's report:

- [ ] Objectives, prerequisites, taught and used concepts match the blueprint (§K step 1).
- [ ] All ten stages are present, in the archetype's order (§B).
- [ ] Plain and formal explanations exist for every concept; a diagram comes before the first equation (§C).
- [ ] Every new term has a complete glossary record and is marked up at first use; no link points ahead (§D).
- [ ] Every equation has a complete card with a dimension check (§E).
- [ ] Every worked example has all nine elements, computed numbers and a reasonableness check (§F).
- [ ] Items meet the minimum composition; tags are justified; there is a phone route (§G).
- [ ] Experiments define every required field and respect sandbox and phone rules (§H).
- [ ] Accessibility: `alt` texts, labelled inputs, colour-independent wording (§I).
- [ ] Sources, kinds and assumptions are given; codes are labelled illustrative (§J).
- [ ] The lint passes; the engineering reviewer and the maintainer have approved; the `review` dates are set (§K).
