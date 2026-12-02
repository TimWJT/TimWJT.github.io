# Easter eggs: audit and expansion plan

**Created:** 2026-09-27 02:14 +1000 (AUSEST)
**Plan status:** Needs decisions
**Implementation status:** Complete, with T10 removed at the owner's request on 2026-10-01; see the dated implementation records at the end of this document
**Git HEAD inspected:** `8000c0584fbe3da41ccb5040637f5f9845ff9596` ("only count stomps after scrolling back up, untrack .claude")
**Uncommitted changes at inspection time:** none — `git status --porcelain` returned empty.

> **Read this first — this plan lives in a folder the build deletes.**
> `vite.config.js:7-10` sets the build output folder to `docs` with `emptyOutDir: true`. Every `npm run build` **empties `docs/`**. This document is therefore at risk. Task T0 moves it somewhere safe before any build runs. It is not a question, just a hazard.

---

## 1. Scope and goal

**What was asked for:** an audit of what is already here, and a prioritised plan for additional easter eggs ("anything more you can make and suggest"), grounded in evidence.

**What this document is:** a findings-and-plan record only. No code, configuration, content or data was changed. The project tree is exactly as it was found.

**What was actually inspected:**

- `src/` (49 files, ~4,300 lines), `index.html`, `vite.config.js`, `package.json`, `public/`, `docs/`, `design/hero-art.md`, `.github/workflows/deploy.yml`, all nine files in `scripts/`, and 40 Git commits.
- Nine read-only investigations in parallel (reachability, input surface, test harness, styling layer, content/build surface, accessibility review, physics-engine review, constraints/risks, Git history), then four independent reviewer passes that re-opened every cited line and returned Confirmed / Corrected / Rejected / Unresolved.
- All six test suites were executed. See section 5.

**Constraints that shape everything below** (all verified, not assumed):

1. The live site is a single self-contained file. `src/main.jsx` renders `<App />` and nothing else; `src/App.jsx` imports only `src/data/content.js` and eight files from `src/motion/`. **19 files are reachable; 26 are dead.**
2. `matter-js` and the `motion` library are in `package.json` but are **not in the shipped bundle** — nothing reachable imports them. Grep of the built `docs/assets/index-DPIUcSAb.js` for `matter-js`, `motion`, `Matter`, `localStorage`, `URLSearchParams` returns zero hits.
3. `npm run build` writes into `docs/`, which is also committed to Git. Every feature commit in history ships a fresh build (`docs/assets/index-*.js` hashes churn in the same diff as the source).
4. `design/hero-art.md` is the real design-intent document. It is written per easter egg, in the same commit as the code, and it records the author's reduced-motion decisions explicitly. The README is not the place to look.

**Author's working style, reconstructed from history** (relevant because the plan should fit it):

- One commit = one feelable gesture, 500–2,600 lines. Small eggs are bundled: `fdef8f9` "add stomp effect and rainbow effect" actually added four separate eggs and 1,246 lines of tests.
- **A new egg ships with a new test file in the same commit.** Verified for 4 of 5 recent eggs; `SpinningTop` is the exception.
- Commit subjects are single lowercase lines with no body, e.g. `fdef8f9` "add stomp effect and rainbow effect", `df4f3cb` "add spinning top fire feature". Only one egg-adjacent commit explains *why*: `c4e9a4e` "Perf: optimize TiltCard - only apply to featured projects, use CSS transitions instead of motion springs…".
- Code comments are dense, prose-like and edge-case obsessed. `src/motion/collapseGesture.js` has 19 comment lines in 122 lines of code.
- Bundle discipline is strict. New eggs are self-contained under `src/motion/`, not wired through the old `src/components/*` tree, precisely because that tree drags in `motion/react`.

---

## 2. What is already on the site

Eight live interactions. All eight are documented in `design/hero-art.md`.

| # | Easter egg | Source | Entry point | Notes |
|---|---|---|---|---|
| 1 | **Spinning top** | `src/motion/SpinningTop.jsx` (272 lines) + `topPhysics.js`, `blockWorld.js`, `blockCollision.js`, `topAura.js`, `woodClick.js` | Four presses on the nav spinner deploy it into the hero; then push, swipe, or steer with arrows. Burns with a golden aura above 55 spin-speed. | Canvas 2D, hand-rolled physics. Confined to `.hero-stage`; returns to the dock when the hero scrolls away. Makes a wood-click sound, docked position only. |
| 2 | **Playful squares** | `src/motion/PlayfulSquares.jsx` + `squareBounds.js` | Drag, toss or arrow-nudge the four hero squares. They collide with the deployed top and transfer momentum. | SVG `getScreenCTM` based. Best reduced-motion handling in the codebase. |
| 3 | **Name letters** | `src/motion/NameLetters.jsx` + `.css` | Click any letter of "Tim Wang" to cycle it through three typefaces with a flip. | Real `<button>`s, width reserved so nothing reflows. |
| 4 | **Page collapse** | `src/motion/PageCollapse.jsx` + `collapseGesture.js` | Three hard downward scroll pushes at the bottom of the page drop the whole page. `\` also triggers it. | Web Animations, `composite: 'add'`. Intentionally runs under reduced motion ("as requested", `design/hero-art.md:18`). |
| 5 | **Rainbow bar** | `src/motion/RainbowBar.jsx` + `.css` | Hold Left/Right anywhere on the page. A rainbow sweeps the header in that direction. | Intentionally runs under reduced motion via a scoped CSS override ("as requested", `design/hero-art.md:16`). |
| 6 | **Footer landing** | `src/motion/FooterLanding.jsx` | Scroll hard to the bottom. The 12 footer bars dip and rebound, harder the faster you arrive. | No sound, no reduced-motion handling (see F5). |
| 7 | **Touch word** | `src/motion/TouchWord.jsx` | The word "touch." in the footer heading leans toward your cursor. | Springs the word within a fixed wrapper. |
| 8 | **Copy email** | `src/motion/CopyEmail.jsx` + `.css` | The contact email is a copy button with a legacy clipboard fallback. | Live region, focus restore, deterministic fake-clock test. |

### 2.1 The biggest finding: most of the "secret" layer is already written and switched off

Commit `1975451` "redesign front end" inlined every `src/components/*` section into `src/App.jsx` and deleted the provider tree and the debug panel. Its own README said: *"The older design components and contexts remain in source for reference but are no longer bundled or active."* Dead code was kept, not deleted.

The consequence, verified by grepping the built bundle (`docs/assets/index-DPIUcSAb.js`):

- `?design` does nothing. `?v2` does nothing. `?hero=physics` does nothing.
- Typing the word "design" does nothing.
- The localStorage keys `timwang-debug`, `timwang-motion`, `timwang-palette`, `timwang-hero` are never read or written. **The shipped bundle contains zero occurrences of the string `localStorage`.**
- Nothing reachable reads `window.location.search` at all.

Also unreachable: `src/motion/PhysicsHero.jsx` (the only `matter-js` importer), `CursorGlow`, `AmbientLattice`, `FilmGrain`, `ScrollProgress`, `ScrollRail`, `MagneticLink`, `SmartLink`, `TiltCard`, `ProjectCard`, `SectionHeader`, `SplitHeading`, `HeroCopy`, `HeroTitle`, `MotionLayer`, and eight files in `src/components/`.

This matters for the "what more can we add" question in two ways:

1. **The cheapest possible easter egg is already sitting in the repo unreferenced.** See T6.
2. **Reviving most of the dead tree would be expensive.** Every dead file that imports `motion/react` (`CursorGlow`, `AmbientLattice`, `ScrollProgress`, `ScrollRail`, `MagneticLink`, `TiltCard`, `ProjectCard`, `SectionHeader`, `SplitHeading`, `HeroCopy`, `HeroTitle`) would add roughly 140 KB to a 247 KB bundle. A new egg that wants any of those effects should hand-roll a `requestAnimationFrame` version, the way the eight live eggs do, rather than import `motion/react`.

---

## 3. Findings

Confidence is about the *finding*, not about whether it matters. Check status says what was actually run.

### P1 — blocks or shapes the plan

**F1. The design panel and its three secret entries are dead code, not features.**
Evidence: `src/App.jsx:1-11` imports no `context/`, `hooks/` or `components/` file. `src/main.jsx:30-34` mounts no provider. `useDebugUnlock` is called only from `src/components/StylePanel.jsx:35`, which nothing imports. `docs/assets/index-DPIUcSAb.js` contains 0 hits for `localStorage`, `URLSearchParams` or `motion/react`. Reviewer verdict: **Confirmed.**
Impact: the single largest "already built, currently invisible" opportunity in the repo. Closure is 7 files, ~16.7 KB of source, ~1.5–2.5 KB minified, **no new dependency** (the only npm import in the closure is `react`).
Confidence: high. Check: code inspection only (reviewer corrected the original "zero bytes" claim to "1.5–2.5 KB").

**F2. The colour-palette variable contract does not match the CSS, so palette switching could not work even if it were wired up.**
Evidence: `src/data/palettes.js` defines `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-soft`, `--border` for each of 6 palettes. `src/index.css:7-13` defines `--paper`, `--ink`, `--muted`, `--line`, `--accent`, `--serif`, `--display`. Only `--muted` and `--accent` are read by the stylesheet at `:root` scope. `--bg`, `--surface`, `--text`, `--accent-soft` and `--border` are read by nothing anywhere in the project. `src/index.css:4` sets the page background as a literal `background:#f5f4ed`, not `var(--paper)`. `.experience-section` (`index.css:656-659`) and `.community-section` (`index.css:716-719`) locally redefine all four of `--ink/--muted/--line/--accent`, so any `:root` write is shadowed there.
Reviewer verdict: **Corrected** — the original "completely broken" claim overstated it. All 6 palettes *would* produce a partial visible change (accent and muted text colour only). What never changes: page background, surfaces, text colour, borders, and the two dark/blue sections.
Additional: `src/context/PaletteContext.jsx:55` runs `applyPalette()` at **module import time**, touching `document` and `localStorage` as a side effect of merely importing the file.
Impact: this is the blocker for T6's palette rows and for any future theme easter egg. Confidence: high. Check: code inspection only.

**F3. `PlayfulSquares` declares `role="button"` but has no click handler, so assistive technology cannot activate it.**
Evidence: `src/motion/PlayfulSquares.jsx:233-237` — the `<g className="play-square" role="button" tabIndex="0">` carries `onPointerEnter/Down/Move/Up/Cancel`, `onLostPointerCapture` and `onKeyDown`. No `onClick` anywhere in the file. The tap-to-toss behaviour lives in `release()` at `PlayfulSquares.jsx:115` and is only reachable from pointer events.
Reviewer verdict: **Confirmed**, and a real functional gap rather than a semantic quibble — but keyboard users are fully served, because the eight keys in the `aria-label` work.
Confidence: high. Check: code inspection only.

**F4. `PlayfulSquares` unconditionally prevents `Home` and `Space`, so the page no longer scrolls normally while a square has focus.**
Evidence: `src/motion/PlayfulSquares.jsx:161-162` allow-lists `ArrowLeft/Right/Up/Down, Enter, ' ', Home, Escape` and then calls `event.preventDefault()` before any branching. No other live handler does this: `PageCollapse.jsx:143` and `RainbowBar.jsx:31-46` never preventDefault, and `SpinningTop.jsx` only preventDefaults in focus-scoped React handlers.
Reviewer verdict: **Confirmed.** Existing tests do not assert `defaultPrevented` anywhere, so a fix breaks nothing. `scripts/easter-rainbow-test.mjs:102` relies on `.play-square` appearing in `RainbowBar.jsx`'s `controls` list, not on this `preventDefault()`.
Impact: low severity, but it is the only place in the codebase that swallows these keys. Confidence: high. Check: code inspection only.

**F5. The footer landing band animates with no reduced-motion check and no documented exemption.**
Evidence: `grep matchMedia src/motion/FooterLanding.jsx` returns nothing. The effect (`FooterLanding.jsx:10-83`) runs a `requestAnimationFrame` loop writing inline `transform: scaleY(...)` (`:49`). `design/hero-art.md` documents an "as requested" reduced-motion exemption for the rainbow (`:16`) and the page collapse (`:18`), and says nothing at all about the landing band. The global CSS kill switch at `index.css:1093-1101` only sets `animation:none!important; transition:none!important`, which cannot touch a JS-written inline transform — the same reasoning is already documented in `PageCollapse.css:8-10`.
Reviewer verdict: **Confirmed.** Observable effect, computed from the source: at a 3,000 px/s arrival, `landingStrength` (`FooterLanding.jsx:7`) gives amplitude ≈ 72, and the bars compress to roughly 57% of height and recover over 1.1 s. Bounded, one-shot, `aria-hidden="true"`. Low severity — but it is an undocumented motion effect in a codebase that documents every other one.
Confidence: high. Check: code inspection only; the 57% figure is arithmetic from the source, not a rendered measurement.

**F6. The spinning top drags the reader to the top of the page from anywhere.**
Evidence: `src/motion/SpinningTop.jsx:178-181` — pressing the docked top while `window.scrollY > 2` sets `phase = 'returning'` and calls `window.scrollTo({ top: 0, behavior: preference.matches ? 'instant' : 'smooth' })`. The docked top lives in the sticky header (`src/App.jsx:18`), so it is visible and focusable at any scroll position. The `aria-label` at `SpinningTop.jsx:274` ("Wobble the top. Repeated presses release it into the hero.") does not mention the scroll.
Reviewer verdict: **Confirmed**, with the observation that under reduced motion it is *worse*: `'instant'` is a hard cut with no motion for the eye to track, which is the opposite of what that setting asks for. A keyboard user can cancel with one of seven keys; a pointer user can cancel with a wheel or touch.
Confidence: high. Check: code inspection only.

**F7. Escape closes the mobile menu and drops keyboard focus to the top of the document.**
Evidence: `src/App.jsx:17` registers a `window` keydown listener that sets `open = false` on Escape. There is no `ref` on `.nav-toggle` and no `.focus()` call anywhere in `Navigation`. `src/index.css:904-906` makes the closed menu `display:none`, so its links leave both the tab order and the accessibility tree.
Reviewer verdict: **Confirmed.** Consequence: focus falls to `<body>`, and the next Tab lands on the skip link rather than back on the toggle. The toggle is reachable again, but only by tabbing from the top of the document. The same class of issue exists on link activation (`App.jsx:18`).
Confidence: high. Check: code inspection only; the "focus falls to body" behaviour is standard engine behaviour, not verified in this repo.

**F8. A crash is silent for screen-reader users and leaks a raw error string to visitors.**
Evidence: `src/main.jsx:15-22` — the `ErrorBoundary` fallback `<div>` has inline styles only: no `role="alert"`, no ref, no focus management, and `<pre>{this.state.error.message}</pre>` renders the raw message with no `import.meta.env.DEV` guard.
Reviewer verdict: **Confirmed** on all three sub-points, with an important correction: React error boundaries catch **render and lifecycle** errors only. The eggs run their risky work in `requestAnimationFrame` callbacks and event handlers (`PlayfulSquares.jsx:44-64`, `FooterLanding.jsx:36-50`, `SpinningTop.jsx:164-170`), where a throw becomes an uncaught global error and does **not** trip the boundary. So the boundary catches render-phase faults, not most animation-loop faults.
Confidence: high. Check: code inspection only.

**F9. `PageCollapse` passes `composite: 'add'` with no feature detection.**
Evidence: `src/motion/PageCollapse.jsx:67` feature-detects only `typeof node.animate === 'function'`. `:88` passes `composite: 'add'`, and there is no probe for additive compositing or for the individual `translate`/`rotate` animatable properties. `try/catch` spans `:71-94`.
Reviewer verdict: **Corrected** — the original "silent permanent no-op" claim was overstated. On a throw, `reset()` runs and `gestures.markCollapsed()` (`:90`) is *not* reached, so the counter does not advance and the next qualifying gesture retries from scratch. It degrades per-attempt, not permanently. Two residual points that *are* real: the catch has no `console.warn`, so a genuine failure leaves no diagnostic trace; and a UA that supports the individual properties but silently ignores `composite` would lose the additive behaviour the comment at `:76-77` is written to guarantee, without the catch firing.
Baseline browser support for `composite: 'add'` is **Unresolved** — the repository has no browserslist, no polyfill and no support note, so it cannot be settled from the code.
Confidence: high for the code facts, unresolved for the support question. Check: code inspection only.

**F10. The copy-email confirmation lives inside the button that has focus.**
Evidence: `src/motion/CopyEmail.jsx:89-94` — `<button aria-label={...}>` contains `<span role="status" aria-live="polite" aria-atomic="true">`. On success the region is visually hidden with `clip-path: inset(50%)` (`CopyEmail.css:32-46`), so it stays in the accessibility tree.
Reviewer verdict: **Confirmed** as a code fact. Whether the announcement actually fires is **Unresolved by inspection** — it depends on screen-reader behaviour, which cannot be verified from the repo. Settling it needs NVDA+Firefox, JAWS+Chrome and VoiceOver+Safari.
Confidence: high on structure, unresolved on behaviour. Check: code inspection only.

### P2 — real but smaller

**F11.** `SpinningTop` portals the deployed button to `document.body` (`SpinningTop.jsx:84`, `:276-278`), so while deployed the focused control sits at the end of the tab sequence rather than near the top of the page. **Corrected** from the original "breaks focus order" claim: `index.css:243` gives `.deployed-top[hidden] { display:none }`, so the portalled button is not focusable at all while docked, and nothing is reordered mid-interaction. This is a tab-position inconvenience during the deployed phase, not a defect. Code inspection only.

**F12.** `profile.links.syncs` (`src/data/content.js:17`) is never rendered anywhere. `App.jsx:162-163` uses only `.github` and `.linkedin`, and the JSON-LD block at `index.html:77-80` lists only those two. Code inspection only.

**F13.** `useDebugUnlock` has four guard gaps that matter if it is ever re-mounted: Escape is handled *before* the `isTyping` guard (`:60` vs `:65`), and there is no `isComposing`, `defaultPrevented` or `document.designMode` check — all three of which `RainbowBar.jsx:34-36` and `PageCollapse.jsx:135-139` do have. Also, `isTyping()` (`:31-40`) checks only `event.target`, not `composedPath()`. Currently harmless because the hook is dead. Code inspection only.

**F14.** `VersionContext.jsx:22-27` checks `?v2` before `?hero=`, so `?v2&hero=classic` still returns `physics`. Moot while unmounted. Code inspection only.

### P3 — environment, not project

**F15.** `npm test` **fails in this shell** with `'"node"' is not recognized as an internal or external command`. Running each suite directly with `./node_modules/.bin/vite-node scripts/<name>.mjs` works and all six pass. This looks like a Windows shim/quoting problem in the sandbox, not a project fault — but it is worth confirming on a normal shell, because `npm test` is the command the site documents (`design/hero-art.md:22`). **Execution-backed.**

---

## 4. Free input space (verified)

Any new easter egg needs input that nothing else has claimed. This is the full map of keys claimed by reachable code:

| Key | Owner | `preventDefault`? | Scope |
|---|---|---|---|
| `Escape` | `App.jsx:17`, `RainbowBar.jsx:32`, `SpinningTop.jsx:236` | no | global (three handlers) |
| `ArrowLeft` / `ArrowRight` | `RainbowBar.jsx:31-46` | no | global, focus-blocked |
| `ArrowUp` | `PageCollapse.jsx:143` (reset only) | no | global |
| `ArrowUp/Down/Left/Right`, `Enter`, `Space`, `Home`, `Escape` | `PlayfulSquares.jsx:161-162` | **yes** | focus-scoped |
| `ArrowUp/Down/Left/Right` | `SpinningTop.jsx:291-292` | **yes** | focus-scoped (deployed top) |
| `PageUp`, `PageDown`, `Home`, `End`, `Space` | `PageCollapse.jsx:143`, `SpinningTop.jsx:237` | no | reset only |
| `\` (backslash) | `PageCollapse.jsx:138` | no | global, guarded |
| `Space`, `Enter` (repeat only) | `SpinningTop.jsx:272`, `:290` | yes (repeat only) | focus-scoped |

**Genuinely free:** digits `0`–`9` (all ten — zero hits for `Digit0`..`Digit9` in `src/`, and `collapseGesture.js` is reached only from wheel and touch, never from a key); printable letters (no live handler consumes them, and **nothing anywhere calls `stopPropagation`**); `Tab`.

**Free but risky:** `F1`–`F12` (zero hits, but `preventDefault()`-ing an F-key removes a real browser function — F5 reload, F11 fullscreen, F12 devtools — and the last of those cannot be cancelled from a page).

**Viable with caveats:** an arrow-based Konami sequence. Neither `RainbowBar` nor `PageCollapse` ever calls `preventDefault()`, so a new global arrow handler would run *concurrently* with both — the rainbow would sweep on every Left/Right press and the page would spring upright on the first ArrowUp. Not a failure, but two effects fighting. **A digit-based sequence avoids this entirely.**

**Two selector lists a new egg must respect** if it adds a focusable control:

- `src/motion/RainbowBar.jsx:4-11` — the `controls` blocklist. Miss it and the rainbow steals Left/Right from the new control. Note `[role=button]` is *not* in the list; `.play-square` is there by class only.
- `src/motion/PageCollapse.jsx:7` — `PROTECTED`. Miss it and the new control falls over with the page.

**Overlay ceiling:** the topmost layer is `.skip-link` at `z-index: 100` (`index.css:98`), then `.deployed-top` at `60` (`index.css:232`), then `.site-header` at `20` (`index.css:113`). A new full-viewport overlay should use `z-index: 200`, be portalled to `document.body` (the pattern at `SpinningTop.jsx:84`), and **not** be mounted inside `.footer-landing`, which has `contain: layout paint` (`index.css:806`) and would crop it.

---

## 5. Check status

| Check | Result |
|---|---|
| `git status --porcelain` | Clean, no uncommitted changes at HEAD `8000c05` |
| `./node_modules/.bin/vite-node scripts/smoke-test.mjs` | **PASS** — "content, project links, assets, anchors, disclosures, mobile navigation, and React render." |
| `… scripts/easter-letters-test.mjs` | **PASS** — "independent name fonts, keyboard-origin clicks, stable layout structure and reduced-motion styles." |
| `… scripts/easter-collapse-test.mjs` | **PASS** — long summary; ends with an explicit NOTE that jsdom has no layout or Web Animations renderer, so real-device feel still needs a browser check. |
| `… scripts/easter-sound-test.mjs` | **PASS** — "lazy audio, hard bounded click synthesis (no spring), failure cleanup, docked-only clicks, silent deployed top, no pointer/click duplicates, and preserved two-click deployment." |
| `… scripts/easter-rainbow-test.mjs` | **PASS** — "rainbow holds/direction, all keyboard guards, focus-loss reset, both motion preferences, CSS sweep exception and fade and listener cleanup; no JS timers." |
| `… scripts/email-copy-test.mjs` | **PASS** — "idle icon + Copy, success-only action, persistent accessible live region, single visible failure, email clipboard success, denial fallback, exact selection, focus/textarea cleanup, repeat races, 2500ms timer and unmount cleanup." |
| `npm test` | **FAIL in this shell** — `'"node"' is not recognized`. Environment quoting problem, not a project bug (F15). |
| `npm run build` | **Not run** — would empty `docs/` and delete this document. |
| `node scripts/easter-browser-check.mjs` | **Not run** — needs a separately started Vite server *and* a manually launched Chromium/Edge on a debug port. Not available here. |
| Screen-reader checks (F10) | **Not run** — needs NVDA / JAWS / VoiceOver. |
| Runtime confirmation of any finding | **None.** Every finding above is code inspection only, except the six test-suite passes in this table. |

---

## 6. Considered and rejected

Recorded so a later run does not re-litigate them.

- **Make the project cards physical so the top can knock them around.** Reuse of `blockWorld.js` / `blockCollision.js` / `getBoundingClientRect()` is technically fine — the reviewer produced a working `sample()` body. But it cannot work as described: the top is hard-clamped to `.hero-stage` (`SpinningTop.jsx:151`, `topPhysics.js:92-94`) and is reset the instant the hero leaves the viewport, while the project cards sit in `#projects` hundreds of pixels further down. Making it work means rewriting the confinement model, which directly contradicts `design/hero-art.md` ("its world coordinates and lifetime remain confined to the hero").
- **An arrow-based Konami code.** Technically viable, but co-fires with the rainbow and the page collapse. A digit-based sequence is strictly better and uses entirely unclaimed keys.
- **An F-key trigger.** Unclaimed, but hijacks real browser functions, one of which cannot be cancelled from a page.
- **Reviving `CursorGlow` / `AmbientLattice` / `FilmGrain` / `ScrollProgress` / `ScrollRail` / `MagneticLink` / `TiltCard`.** All written, all dead, and every one of them imports `motion/react`, which would add roughly 140 KB to a 247 KB bundle. If any of these effects are wanted, hand-roll a `requestAnimationFrame` version the way the eight live eggs do.
- **A visible help / hints overlay.** `design/hero-art.md:7` states the rule plainly: *"Visible hints, arrows, move icons, drag text, and tooltip instructions are removed. Screen-reader names and keyboard controls remain available."* A visible "press these keys" panel would contradict a documented decision. A hidden, typed-in overlay would not.

---

## 7. Implementation tasks

Ownership note: **one writer per file per batch.** Where two tasks touch the same file, the dependency is stated and they go in different batches. Every implementer must re-verify each assumption against the current file before editing — line numbers here were correct at commit `8000c05` and nothing has changed since, but a worker should confirm rather than trust.

### Batch 0 — prerequisite

**T0 · Move this plan document out of `docs/`** — *P0, blocks everything*
- **Files:** this document only. No project code.
- **Change:** before any command that builds (`npm run build`, `npx vite build`), copy `docs/easter-eggs-expansion-plan.md` into a folder the build does not empty — a new `plans/` at the repository root is the obvious choice — and confirm `git ls-files docs` still lists only build artefacts. Tell the user the new path and use it for every later reference in this document.
- **Why:** `vite.config.js:7-10` sets `build.outDir: 'docs'` with `emptyOutDir: true`. One build and this file is gone.
- **Acceptance:** the file exists outside `docs/`; nothing else changed; `git status` shows only that one addition.
- **Depends on:** nothing. **Blocks:** T5, T6, T7, T8, T9 and final verification.

### Batch 1 — fix the live egg layer (independent of all decisions)

**T1 · Give the play squares a click path, and stop them stealing Home** — *P1*
- **Files:** `src/motion/PlayfulSquares.jsx`, `scripts/smoke-test.mjs` (append assertions only).
- **Change:** add an `onClick` that runs the same tap-to-toss path as a short pointer press (`PlayfulSquares.jsx:115`), so assistive technology can activate the `role="button"` (F3). Move `preventDefault()` off `Home` and `Space` (F4) while keeping it on the four arrows — the square legitimately owns the arrows, `design/hero-art.md:16` says "Focused controls keep their own arrows", and `RainbowBar.jsx:7` already lists `.play-square` in its blocklist. Update the `aria-label` at `:234` if the accepted keys change.
- **Interfaces:** none. No new exports, no changed public props.
- **Acceptance:** new smoke-test assertions that a synthetic `click` on a `.play-square` changes its `transform`; that `keydown` Home still resets the square position but leaves `defaultPrevented === false`; that arrow keys still preventDefault. All six existing suites still pass.
- **Depends on:** nothing.

**T2 · Give the footer landing band a reduced-motion decision** — *P1, PAUSED pending Q5*
- **Files:** `src/motion/FooterLanding.jsx`, NEW `scripts/easter-landing-test.mjs`.
- **Change:** follow the pattern at `PlayfulSquares.jsx:28, 196, 212` — read `window.matchMedia('(prefers-reduced-motion: reduce)')`, gate the rAF tick, and re-check on `change`. If the answer to Q5 is "exempt it like the other two", do not gate the loop; instead add the exemption to `design/hero-art.md` in the style of lines 16 and 18, and add a regression test that the band still animates under both settings.
- **Interfaces:** `landingStrength` is already exported and already covered by `smoke-test.mjs` — do not change its signature or values.
- **Acceptance:** the new test asserts no `requestAnimationFrame` is scheduled when the preference matches, and that one *is* scheduled when it does not (pattern from `easter-rainbow-test.mjs:12-14`). `smoke-test.mjs`'s `landingStrength` assertions unchanged.
- **Depends on:** **Q5.** Does not block T1, T3, T4 or T6.

**T3 · Stop the spinning top relocating the reader** — *P1*
- **Files:** `src/motion/SpinningTop.jsx`, NEW `scripts/easter-spinningtop-test.mjs`.
- **Change:** do not force `window.scrollTo({ top: 0 })` from an arbitrary scroll position (`SpinningTop.jsx:178-181`). Either only auto-return when the reader is already near the top, or make the return user-cancellable and state it in the `aria-label` at `:274` (F6). While there, reconsider `behavior: 'instant'` for reduced motion — a hard cut of a full page height is the opposite of what that setting asks for. Verify the focus-restore path at `:117-128` still holds in every branch.
- **Interfaces:** `createDockState`, `pokeDock`, `advanceDock`, `createFlight`, `advanceFlight`, `nudgeFlight`, `swipeFlight`, `RESTING_TILT` and `advanceDock`'s return contract are all consumed by `smoke-test.mjs` and `easter-sound-test.mjs`. **Do not change any of them.** The change is confined to `SpinningTop.jsx`'s own `poke`/`reset` control flow.
- **Note:** the reviewer found there is currently **no** `scripts/easter-spinningtop-test.mjs` in the repo — `SpinningTop`'s physics is only covered incidentally inside `smoke-test.mjs:10-96`. This task creates the first dedicated suite.
- **Acceptance:** the new test asserts `window.scrollTo` is not called when the reader is far down the page; asserts two clicks still deploy the top (`easter-sound-test.mjs` covers this and must keep passing); asserts focus is restored to `.top-toy` after the top returns.
- **Depends on:** nothing.

**T4 · Make the copy confirmation announceable, and make a crash visible** — *P1*
- **Files:** `src/motion/CopyEmail.jsx`, `src/motion/CopyEmail.css`, `scripts/email-copy-test.mjs`, `src/main.jsx`, `scripts/smoke-test.mjs` (append assertions only).
- **Change:** move the `role="status" aria-live="polite"` region out of the `<button>` (F10) so it is not a descendant of the focused control. This needs a wrapper in `src/App.jsx`'s `Contact` footer at `:161` — see the Batch 2 note, because `src/App.jsx` has a second writer. Add `role="alert"` plus focus management to the `ErrorBoundary` in `src/main.jsx:15-22`, and stop rendering raw `error.message` to visitors in production (F8) — log it to the console, show a plain message.
- **Interfaces:** `CopyEmail`'s props (`email`) and its visible states (`''`, `'Copied!'`, the failure string) are asserted by `email-copy-test.mjs`. **Do not change the state strings.** Moving the live region changes where it renders; the test's `assertPresentation()` helper at `:37-62` will need its selector updated to point at the new location.
- **Acceptance:** `email-copy-test.mjs` asserts the live region is **not** a descendant of the button and is still present when the message is `'Copied!'`; a new `smoke-test.mjs` case asserts the ErrorBoundary fallback renders and contains no raw error text. The `console.error` capture at `smoke-test.mjs:141-143` must still report zero React errors.
- **Depends on:** nothing. **Coordination:** `src/App.jsx` and `scripts/smoke-test.mjs` each have a second writer in Batch 2 (T6, T7). **These must be sequenced, not parallelised.**

### Batch 2 — revive the secret layer (PAUSED pending Q1, Q2, Q4)

**T5 · Repair the colour-palette variable contract** — *P1, PAUSED pending Q1 + Q2*
- **Files:** `src/data/palettes.js`, `src/index.css`, NEW `scripts/easter-palette-test.mjs`.
- **Change:** pick one direction and do it fully (F2). Either (a) rename the palette keys in `palettes.js` to the tokens the stylesheet actually uses — `--paper`, `--ink`, `--muted`, `--line`, `--accent` — and change `index.css:4` from the literal `background:#f5f4ed` to `background:var(--paper)`, or (b) add matching `var()` consumers for `--bg/--surface/--text/--accent-soft/--border` and leave the palette file alone. Either way, verify that the local section overrides at `index.css:656-659` and `:716-719` still win over a `:root` write, so the dark Experience section and the blue Community section are not repainted by a palette change. Also move `applyPalette()` out of module scope in `PaletteContext.jsx:55` into the provider's `useLayoutEffect`, so importing the file no longer has a side effect on `document`.
- **Interfaces:** `palettes[].vars` is a plain object read by `StylePanel.jsx:97` (swatch gradient) and `PaletteContext.jsx:8-14`. Whichever key names win, **both** call sites must be updated in the same commit. `src/index.css` also has exactly one writer in this batch — coordinate before editing.
- **Acceptance:** the new test mounts `PaletteProvider`, applies each of the 6 palettes, and asserts the computed `:root` background actually changes for at least one of them; asserts `.experience-section` still resolves to its own local tokens after a `:root` write; asserts importing `PaletteContext.jsx` alone does not mutate `document.documentElement`.
- **Depends on:** **Q1** (is the panel coming back at all?) and **Q2** (full token rename or minimal patch). **Note the ordering risk: if Q1 is "no", T5 is unnecessary and should be dropped, because nothing in the live site reads a palette.**

**T6 · Revive the hidden design panel and its three secret entries** — *P2, PAUSED pending Q1 + Q4*
- **Files:** `src/hooks/useDebugUnlock.js`, `src/components/StylePanel.jsx`, NEW `src/components/StylePanel.css`, `src/context/PaletteContext.jsx` (if T5 moved `applyPalette`), `src/App.jsx`, `src/motion/RainbowBar.jsx`, `src/motion/PageCollapse.jsx`, NEW `scripts/easter-debugunlock-test.mjs`, `design/hero-art.md`, `package.json`.
- **Change, in order:**
  1. Fix the four guard gaps in `useDebugUnlock.js` (F13): move the Escape branch *after* the `isTyping`/modifier guard at `:65`; add `e.isComposing`, `e.defaultPrevented` and `document.designMode` checks to match `RainbowBar.jsx:34-36`; consider `composedPath()` instead of `event.target` in `isTyping()` (`:31-40`).
  2. Write `src/components/StylePanel.css` from scratch. **No CSS for this component exists anywhere in the repo** — `style-panel`, `panel-head`, `panel-title`, `panel-close`, `panel-row`, `panel-row-label`, `panel-controls`, `panel-info`, `panel-count`, `motion-tag`, `panel-version`, `palette-swatches`, `swatch`, `panel-expand`, `motion-list`, `motion-option` are all undefined. Without this the panel renders as unstyled, unpositioned markup.
  3. Mount the providers and the panel in `src/App.jsx`: wrap the tree in `PaletteProvider` → `MotionProvider` → `VersionProvider` and add `<StylePanel />`. **Do not mount `MotionLayer`.** That component is what imports `motion/react` and would add roughly 140 KB to a 247 KB bundle. The panel's own closure (7 files, ~1.5–2.5 KB minified) imports nothing from `node_modules` except `react`.
  4. Register the panel in the two selector lists: add its focusable controls to `controls` at `RainbowBar.jsx:4-11` and to `PROTECTED` at `PageCollapse.jsx:7`. Miss either and the rainbow steals the panel's arrow keys, or the panel falls over with the page.
  5. Document it in `design/hero-art.md` in the voice of the existing entries, and update the `npm test` sentence at `:22`.
- **Interfaces:** `useDebugUnlock()` returns `[unlocked, setUnlocked]`; `useVersion()` returns `{ version, versions, setVersion, toggle }`; `usePalette()` returns `{ palette, index, total, next, prev, setById, palettes }`; `useMotionPreset()` returns `{ motion, index, total, next, prev, setById, motionPresets }`. `StylePanel.jsx` consumes all four shapes. **Preserve every one of them** — they are the panel's only contract. `MotionContext` and `PaletteContext` call bare `localStorage` **without** `try/catch` (`MotionContext.jsx:9,24,34`, `PaletteContext.jsx:17,33`), which throws in Safari Private Browsing and when storage is blocked; wrap every access, matching what `useDebugUnlock.js:26,46` already does correctly.
- **Bundle check:** after `npm run build`, `docs/assets/*.js` should grow by roughly 1–3 KB, not 140 KB. Grep the new bundle for `motion/react` and `matter-js`; both must still return zero.
- **Acceptance:** the new test types `d-e-s-i-g-n` and asserts unlock; asserts Escape pressed *inside* a text field does not lock; asserts `?design` unlocks on load; asserts the panel renders when unlocked and returns `null` when not; asserts `PALETTE` cycling calls `localStorage.setItem`. The existing rainbow test (which asserts `.play-square` blocks the rainbow) must still pass.
- **Depends on:** **Q1**, **Q4**, and on T5 landing first (the palette rows are useless without it). **Coordination:** `src/App.jsx` and `scripts/smoke-test.mjs` are also written by T4; sequence, do not parallelise.

**T7 · Build the chosen new easter egg** — *P2, PAUSED pending Q3*
- **Files:** determined by the answer. The established shape is `src/motion/<Name>.jsx` + a co-located `src/motion/<Name>.css` + a NEW `scripts/easter-<name>-test.mjs` + one `&&` entry in `package.json` + one import and one JSX slot in `src/App.jsx`, plus a paragraph in `design/hero-art.md`. This pattern held for 4 of the 5 recent eggs; a pure logic module is optional and only pays off when the behaviour is testable without React.
- **Change:** see the options in Q3 for the shape of each candidate. Whichever is chosen, it must satisfy the codebase's own stated rules: reduced motion respected by default; `Escape` always undoes; **no visible hint** (`design/hero-art.md:7`); no `requestAnimationFrame` requested while idle; simulation paused on a hidden tab; audio only on a deliberate user action; any focusable control registered in `RainbowBar.jsx:4-11` and `PageCollapse.jsx:7`; any full-viewport overlay at `z-index: 200` portalled to `document.body`.
- **Acceptance:** the new test suite passes; the full `npm test` chain (including every suite added in this plan) passes; `design/hero-art.md` is updated.
- **Depends on:** **Q3**, and on T8 for the `package.json` wiring.

**T8 · Wire every new test file into `npm test`, and update the design notes** — *P2*
- **Files:** `package.json` (single writer for this file in the whole plan), `design/hero-art.md` (single writer).
- **Change:** append one `&& vite-node scripts/easter-<name>-test.mjs` per new suite to the chain at `package.json:8`, matching the existing entries exactly. Leave `easter-browser-check.mjs` out of the chain — it needs a pre-launched browser and has never been in it. Update the sentence at `design/hero-art.md:22`, which currently says "four Easter egg suites" and will be wrong once more exist.
- **Acceptance:** `npm test` runs every new suite and reports `PASS:` from each. `design/hero-art.md` describes every shipped egg, including the reduced-motion decision for each, and the "four Easter egg suites" count is accurate.
- **Depends on:** T2, T5, T6, T7 (all of which add test files).

**T9 · Render `profile.links.syncs`, or drop it** — *P3, optional*
- **Files:** `src/data/content.js`, `src/App.jsx` (the `Contact` footer at `:162-163`).
- **Change:** `profile.links.syncs` is defined at `content.js:17` and rendered nowhere (F12). Either add it beside GitHub and LinkedIn in the contact footer, or delete the key. Note the `index.html:77-80` JSON-LD `sameAs` list does **not** include it; if it is added to the footer, consider adding it to `sameAs` too.
- **Acceptance:** if rendered, a `smoke-test.mjs` assertion that `a[href="https://syncs.org.au/"]` exists; if deleted, no `profile.links.syncs` reference remains.
- **Depends on:** nothing. **Coordination:** `src/App.jsx` is also written by T4, T6 and T7 — sequence last.

---

## 8. Parallel execution batches

| Batch | Tasks | File ownership | Dependencies |
|---|---|---|---|
| 0 | T0 | the plan document only | none |
| 1 | T1, T2, T3, T4 | T1 → `PlayfulSquares.jsx`, `smoke-test.mjs`. T2 → `FooterLanding.jsx`, new landing test. T3 → `SpinningTop.jsx`, new spinning-top test. T4 → `CopyEmail.jsx`, `CopyEmail.css`, `email-copy-test.mjs`, `main.jsx`, `smoke-test.mjs`, **plus a marked region of `App.jsx`**. | T1 and T4 both write `scripts/smoke-test.mjs` and T4 also touches `src/App.jsx`. **T1 must finish before T4 starts.** T1, T2, T3 are otherwise fully parallel. T2 is paused on Q5. |
| 2 | T5 → T6 → T7 → T9 | T5 → `palettes.js`, `index.css`, `PaletteContext.jsx`, new palette test. T6 → `useDebugUnlock.js`, `StylePanel.jsx`, new `StylePanel.css`, `RainbowBar.jsx`, `PageCollapse.jsx`, new debug-unlock test. T7 → `src/motion/<Name>.jsx` + `.css` + new test. T9 → `content.js`, `App.jsx`. | Sequential: T5 → T6 (the panel's palette rows need the token fix) → T7 → T9. All four also touch `src/App.jsx`, so they must run one after another. All four are paused on Q1/Q2/Q3/Q4. |
| 3 | T8 | `package.json`, `design/hero-art.md` | after every task that added a test file |

Across batches, `src/App.jsx` is written by T4, T6, T7 and T9; `scripts/smoke-test.mjs` by T1 and T4; `src/index.css` by T5 only; `package.json` by T8 only; `design/hero-art.md` by T6 and T8. **Where two tasks share a file, they run in sequence in the order listed above, never in parallel.**

---

## 9. Final combined verification, in dependency order

```bash
# 0. The plan document has been moved out of docs/ (T0). Verify first:
git ls-files docs            # should list build artefacts only, no .md plan

# 1. Every suite, one at a time. Run from the repository root.
./node_modules/.bin/vite-node scripts/smoke-test.mjs
./node_modules/.bin/vite-node scripts/easter-letters-test.mjs
./node_modules/.bin/vite-node scripts/easter-collapse-test.mjs
./node_modules/.bin/vite-node scripts/easter-sound-test.mjs
./node_modules/.bin/vite-node scripts/easter-rainbow-test.mjs
./node_modules/.bin/vite-node scripts/email-copy-test.mjs
./node_modules/.bin/vite-node scripts/easter-landing-test.mjs        # if T2 landed
./node_modules/.bin/vite-node scripts/easter-spinningtop-test.mjs   # if T3 landed
./node_modules/.bin/vite-node scripts/easter-palette-test.mjs       # if T5 landed
./node_modules/.bin/vite-node scripts/easter-debugunlock-test.mjs    # if T6 landed
./node_modules/.bin/vite-node scripts/easter-<name>-test.mjs         # if T7 landed

# 2. The documented entry point. NOTE: this failed in the audit shell with
#    '"node"' is not recognized. Confirm it works on a normal shell (F15).
npm test

# 3. Build LAST — it empties docs/ and deletes anything not rebuilt.
npx vite build
ls -la docs/assets/          # compare JS+CSS size against the 247 KB / 22 KB baseline
grep -c 'motion/react\|matter-js\|localStorage' docs/assets/index-*.js
#    Expected: 0 for motion/react and matter-js in every case.
#    localStorage should be 0 unless T5/T6 deliberately introduced storage.

# 4. Git hygiene — docs/ is tracked, so the build churns it. That is expected.
git status --short
```

**Not available in this environment, and must be done by hand:**

- `node scripts/easter-browser-check.mjs` — needs a separately started Vite server and a manually launched Chromium or Edge on a debug port. It writes screenshots and a JSON report to a temp folder. This is the only check that exercises real layout, real Web Animations and real touch gestures; `easter-collapse-test.mjs` says so in its own closing NOTE.
- A real keyboard pass: Tab order, focus visibility, whether the revived panel's controls are reachable and whether the rainbow still steals their arrow keys.
- A real screen-reader pass for F10 (NVDA + Firefox, JAWS + Chrome, VoiceOver + Safari).
- A real reduced-motion pass for every egg, at both settings.

**Remaining uncertainties carried forward:** baseline browser support for `composite: 'add'` (F9) and the individual `translate`/`rotate` animatable properties; whether the copy-email live region actually announces (F10); whether `npm test` works outside this shell (F15). None of these is settled by the repository.

---

## 10. Core work versus optional work

**Core (in scope for a `/implement-fast` run, no further approval needed):** T0, T1, T3, T4, T8. These are either a prerequisite, a confirmed defect in the live egg layer, or test/doc wiring. They change existing behaviour in three places, all of them bug fixes: the play squares gain a click path and give `Home` and `Space` back to the page; the spinning top stops relocating the reader; the copy confirmation and the crash page become announceable.

**Blocked pending your answers:** T2 (Q5), T5 and T6 (Q1, Q2, Q4), T7 (Q3). These do not block T0, T1, T3, T4 or T8 and can be finished while the questions are open.

**Optional, do not implement unless explicitly approved:** T9 (render or drop `profile.links.syncs`). And anything in section 6 — the physics rework, the arrow Konami, the F-key trigger, the `motion/react` revivals, and the visible hints overlay. Those were considered and rejected, with reasons.

**If a question is unanswered:** leave the task paused and continue everything else. Do not guess, and do not pick a "safe" default that still changes the site's shipped behaviour.

---

## 11. Your decisions (Questions and unanswered-decision policy)

Six questions are open. They are listed here as short titles, then explained in full below.

1. **Q1** — Bring the hidden design panel back to life?
2. **Q2** — Repair the whole colour system, or only the part that is broken?
3. **Q3** — Which new easter egg gets built first? *(Q1 and Q2 should be answered first — Q2 only matters if the answer to Q1 is yes.)*
4. **Q4** — May the site remember in your browser that you found a secret?
5. **Q5** — Should the footer landing band stop moving for people who ask for less motion?
6. **Q6** — Is the Markdown Viewer demo fair game for a hidden surprise?

---

### Q1 — Bring the hidden design panel back to life?

**What you are deciding**

Whether a floating developer panel — colour palette cycling, motion-style cycling and a hero switch — should reappear on your live site, reachable by typing the word "design", by adding `?design` to the URL, or by adding `?v2`. This was fully built and then deliberately switched off. The question is being asked now because it is by far the cheapest easter egg available: the code is already written, and it is currently invisible. It affects what a visitor can find on your site.

**What happens now**

Nothing happens. A visitor who types `design` sees nothing at all. Someone who visits `https://timwjt.github.io/?design` gets the ordinary page. Someone who opens the browser console and types `localStorage.setItem('timwang-debug', '1')` and reloads also gets the ordinary page.

The reason is simple and a bit sad. On 11 September 2026 you rewrote the whole front end in commit `1975451` "redesign front end". That commit inlined every section directly into `src/App.jsx` and deleted the provider tree and the debug panel along the way. Its own notes said the old pieces would "remain in source for reference but are no longer bundled or active". They did exactly that: they stayed on disk, and nothing points at them any more.

The evidence that this is real and not a guess: the built website file `docs/assets/index-DPIUcSAb.js` contains **zero** occurrences of the word `localStorage`, and zero occurrences of `URLSearchParams`. If the panel were wired up, those strings would be in there.

There is also a second, cheaper thing hiding behind the same question. The panel has rows for six colour palettes, and a switch between the old text hero and a physics hero. The physics hero is a 272-line file that is the only thing in the whole project importing the `matter-js` library. Turning it back on would put that library into your bundle, which today is 247 KB — so `matter-js` would roughly grow it by another 90 KB.

#### Option A — Leave it dead

**What would happen:** Nothing changes. The six files stay in `src/` as reference, exactly as they are today. T5, T6 and T7 do not happen. The site's bundle and its public behaviour are untouched.

**Example:** A visitor types `design`. Nothing appears. A visitor adds `?design`. They see the normal page. Both outcomes are the same as they are right now, and will be after this plan is run.

**Benefits:** You keep the small, clean website you have. The bundle stays at 247 KB. Nothing a visitor can stumble into changes. The 26 dead files stay as a reference library you can revive later in ten minutes if you change your mind, because deleting them has never been necessary.

**Downsides and consequences:** The three secret doors you built stay closed. If you already know about them — and you clearly do, because you built them — that is wasted work sitting on disk. It also means `matter-js` and the `motion` library stay in `package.json` forever, installed on every build in CI and never used. To get rid of those you would have to delete roughly 26 files rather than wire up 7.

**Changing your mind later:** Cheap. Because the code was never deleted, bringing it back later is exactly the work described here. Nothing is lost by choosing this.

#### Option B — Bring back the panel and the three secret doors, but not the physics hero

**What would happen:** The panel appears. Typing "design" anywhere unlocks it. `?design` in the URL unlocks it. So does the console command it already documents. The panel has three working rows: cycle the six colour palettes, cycle the motion styles, and the hero switch row is removed or greyed out. The physics hero file stays unreferenced and `matter-js` stays out of the bundle.

**Example:** A visitor types `d-e-s-i-g-n` over about one second. A small dark panel slides in at the top right of the screen with three rows. They click the arrows on the "Colours" row five times. Accent links change from olive green to teal to warm rust. The panel's own documentation, written in the original commit, calls this "one secret gesture away for me" — the audience is you, not the public.

**Benefits:** Three of the four secret doors work again for roughly 1–3 KB. No new library. The panel is the thing that was designed for exactly this purpose.

**Downsides and consequences:** The colour row will only change the accent colour and the grey text, **not** the page background, the card colours or the borders — because the palette file and the stylesheet disagree about what the colour variables are even called. That is question Q2, and this option does not fix it; you get a row of arrows that visibly does much less than it appears to. The panel also needs stylesheet written from scratch: it currently has **no** CSS anywhere in the repo, so it would appear as unstyled text until that is done. And the word "design" becomes triggerable by anyone on a site with no text fields — it is a low-value word that someone could hit by accident while reading.

**Changing your mind later:** Easy to reverse. The panel is reachable only by the secret word or the URL flag, and whether the unlock is remembered is a separate question (Q4). If you do not want it remembered, closing the browser forgets it.

#### Option C — Bring back everything, including the physics hero

**What would happen:** As Option B, plus the `?v2` and `?hero=physics` doors work, and the hero row in the panel switches between the plain text hero and a full Matter.js physics hero with fifteen falling word tokens.

**Example:** A visitor adds `?v2` to the URL. Instead of the name sitting still, words fall and settle under gravity. The bundle grows from about 247 KB to roughly 340 KB.

**Benefits:** Everything you built is alive at once. The `matter-js` dependency finally earns its place in `package.json`.

**Downsides and consequences:** This is the most expensive option and the one with the worst downside profile. Roughly 90 KB of extra JavaScript is downloaded by **every** visitor, including the overwhelming majority who will never find a hidden URL parameter, just so a secret mode exists. There is a second problem: the physics hero has never been reachable since `1975451`, so it has had months of no use and **no test of its own** — there is no `scripts/easter-physicshero-test.mjs` in the repo. You'd be switching on code that has never run. The physics hero also pulls in text from `content.js:25` that nothing currently renders. Expect this to need real debugging before it is safe, and expect that debugging to happen on the live site, because there is no preview environment — every push to `main` goes straight out.

**Changing your mind later:** The reverse is a one-line import removal, so reverting is easy. But the debugging cost is spent either way.

**My recommendation and why:** Option B. It is the largest gain for the smallest risk, and it respects the decision you already made in `1975451` to keep the bundle small. Option C re-introduces a dependency you deliberately stopped shipping, for a feature no ordinary visitor will find. If you no longer want the older palette and motion system at all, Option A is also perfectly reasonable — the code costs you nothing to keep.

**What is still uncertain:** I inspected the panel and its providers and confirmed they add about 1.5–2.5 KB and no new dependency. I did **not** run the panel, because it is not currently mounted and mounting it would have meant changing your code, which this audit is not allowed to do. So "it will render correctly and look right" is unverified. The panel's stylesheet does not exist, which is known and certain, but how it should look is entirely a design question I cannot answer from the code. The only lock on the hero row is `VersionContext.jsx:24-27`, which prefers `?v2` over `?hero=`; if you pick Option C, that ordering is probably worth reversing.

**If this is not answered:** Option B's tasks stay paused and nothing about the site's public behaviour changes. Q2, Q4, Q6 and Q7 are unaffected and can be answered separately. T1, T3, T4 and T8 — the bug fixes — proceed as normal.

---

### Q2 — Repair the whole colour system, or only the part that is broken?

**What you are deciding**

Whether the six colour palettes should be made to actually change the whole page, or whether the minimal fix is enough. This only matters if the answer to Q1 is yes, because nothing on the live site reads a palette today. It is asked now because the panel's colour row is one of the three things the revived panel would do, and right now that row would do far less than it looks like it does.

**What happens now**

The two halves of the colour system disagree about what the colour variables are even called.

The stylesheet defines seven variables at the top of `src/index.css:7-13`: `--paper`, `--ink`, `--muted`, `--line`, `--accent`, and two font names. The palette file `src/data/palettes.js` defines seven completely different ones for each of its six themes: `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-soft`, `--border`. Only two names appear on both lists: `--muted` and `--accent`.

So five of the seven things a palette sets — the background, the surface, the text colour, the soft accent and the border — are read by nothing anywhere in your project. I checked the whole stylesheet for every `var()` call.

There is a second, bigger problem underneath. The page background is not a variable at all. `src/index.css:4` hard-codes `background:#f5f4ed` as a literal colour. The variable `--paper` exists and is used in three places, but the actual page background ignores it entirely. So no palette could ever change the page background even with perfect naming.

A third wrinkle: the Experience section (`index.css:656-659`) and the Community section (`index.css:716-719`) each set their own local `--ink`, `--muted`, `--line` and `--accent` to make themselves dark and blue. Those local settings win over anything set at the top of the page. So a palette change would leave those two big sections looking exactly as they do now, while the rest of the page changed colour.

**Concretely, if the panel were revived today and someone cycled through the six palettes:** the accent-coloured links and the grey secondary text would change colour in the hero, the work section, the about section and the contact footer. The page background, the project cards, the dark Experience section and the blue Community section would not change at all. The "Parchment" theme, whose whole idea is a warm cream page, would leave the page cream.

#### Option A — Do not touch the colour system at all

**What would happen:** The panel's colour row stays as it is now: it changes the accent and the grey text in four of the six sections, and nothing else. The broken variable names stay in `palettes.js`. The hard-coded background stays.

**Example:** A visitor cycles to the "Tide" theme, which is a dark coastal teal. The link colours turn teal. The page background stays cream `#f5f4ed`. The Experience section stays near-black. The Community section stays blue. The dark theme is not dark.

**Benefits:** No risk at all. The site is not changed in any visible way. You are not committing to a visual direction you have not thought about.

**Downsides and consequences:** The panel ships a control that visibly under-delivers. Someone will cycle through six buttons and conclude most of them are broken, because the thing that most distinguishes a theme — is the page light or dark — never changes. This is the state today, and it is the reason the palette system is not simply working.

**Changing your mind later:** Doable, but it is a bigger job later, because by then you will have a live control depending on it and you would be changing the colours under people who had already bookmarked a palette in their browser.

#### Option B — Fix the naming only, and leave the dark themes partial

**What would happen:** Rename the variables in `palettes.js` to the ones the stylesheet already uses — `--paper`, `--ink`, `--muted`, `--line`, `--accent` — and change `src/index.css:4` so the page background reads from a variable instead of a hard-coded value. Add a fifth and sixth variable only if you want to keep the surface and border ideas. Leave the Experience and Community sections with their local overrides.

**Example:** The same visitor cycles to "Tide". The page background becomes dark teal, the text becomes pale, the accent links become aqua. The Experience section stays near-black, which on a dark page will look almost identical to it. The Community section stays blue.

**Benefits:** The four most obvious themes — Moonlit, Tide, Moss, Slate — would work properly, because they differ mainly in background and text colour. A relatively contained change: one data file, one line of the stylesheet, and the two call sites in `StylePanel.jsx` and `PaletteContext.jsx`.

**Downsides and consequences:** The two light themes, Parchment and Paper, will look wrong on the dark sections, because the Experience section's local dark background stays dark while the rest of the page goes light. That is a visible inconsistency, not a subtle one. It also does not introduce a separate idea for a "surface" colour, so cards and the footer would need to keep borrowing the page background. And you would still be editing `index.css` by hand to find every place that hard-codes a colour rather than using a variable.

**Changing your mind later:** The rename is mechanical and the variable names are internal, so going further later is a follow-on edit rather than a rework. The one thing that is genuinely hard to undo is a visitor who has already chosen a light palette and saved it — that choice would then look different after a later change.

#### Option C — Repair the whole colour system properly

**What would happen:** Every colour in the stylesheet comes from a variable, the six palettes each get a full set including a distinct surface and border colour, the hard-coded background and text colours in `index.css` are replaced, and the Experience and Community sections get their dark and blue treatments expressed as a deliberate override rather than as a set of hard-coded local values that happen to be there.

**Example:** The same visitor cycles to "Tide". Page background dark teal, project cards a slightly lighter teal, borders a translucent pale line, muted text a soft grey-teal, accent aqua. The Experience section stays deliberately darker, because it is now an intentional choice in the design rather than a leftover. Cycling to "Parchment" inverts all of it consistently.

**Benefits:** All six themes work as designed. The panel's colour row does what six buttons imply it does. Any future easter egg that changes colour — and there are several plausible ones — has a working colour system to build on. The "surface" and "border" ideas that are already written in `palettes.js` finally get used.

**Downsides and consequences:** This is by some distance the largest change in the plan. It touches most of `src/index.css`, which is 1,144 lines and currently mixes five hard-coded values with roughly forty literal hex colours. It is a visual redesign, not a fix, and it will affect every visitor on every page, not just people who find a secret. The two dark and blue sections are the highest-risk part: they are the sections with the most hand-tuned colours, and getting them wrong is immediately visible. It is also the change most likely to require several rounds of looking at it in a browser, which cannot be done from a command line. Realistically this is several evenings of work, not one session, and it is the one item here that I would not attempt without being able to see the result.

**Changing your mind later:** The hardest. Once a visitor has saved a palette in their browser and the palettes look different, their saved choice becomes a different-looking page. You would want to keep the old six palettes as a set and add new ones alongside, rather than redefine them, if you want an easy way back.

**My recommendation and why:** Option C, but sequenced, and only if you are also answering yes to Q1. The honest reason is that the palette file was clearly written with a fuller colour system in mind — it defines a surface and a border and a soft accent, and those are real design ideas, not placeholders. Half-fixing it (Option B) leaves you with a control that mostly works and two light themes that visibly break. The reason I would sequence it is that you should see it in a browser between steps, and this audit cannot show you any of it.

**What is still uncertain:** I could not render a single palette, because doing so would have meant editing your code, which this audit is not allowed to do. Everything above is derived from reading the variable names and counting the `var()` calls in the stylesheet. I am confident about which variables are read and which are not — that is a straight grep. I am **not** confident about how any of the six themes would actually look, particularly the two light ones against the two dark sections. That needs a browser and your eye. If the answer to Q1 is no, this question is moot and I would drop it entirely.

**If this is not answered:** T5 stays paused. T6 stays paused because it depends on T5. T7, T1, T3, T4 and T8 all continue.

---

### Q3 — Which new easter egg gets built first?

**What you are deciding**

Which genuinely new easter egg to build, from four candidates. I have scoped each one against the actual code and each is feasible. This is the core of what you asked for — "anything more you can make" — and I cannot choose it for you, because the answer depends on what you think is fun, and that is not something the code can tell me.

**What happens now**

The site has eight easter eggs, all listed in section 2. All eight are working, tested, and documented. There is no obvious gap: motion, sound, physics, keyboard input, a secret word, a hidden key and a clipboard trick are all already covered.

What is genuinely unused is the input space. I mapped every key the live site listens for. All ten digits, `0` through `9`, are completely unclaimed — not one handler in the whole project mentions a digit. All the printable letters are unclaimed too, and nothing anywhere in the site stops a keypress from travelling further up the page. The arrow keys are partly taken: holding left or right already sweeps the rainbow, so a new arrow-based code would set both effects off at once.

So all four options below use input that is genuinely free. They differ in what they do and how much work they are.

#### Option A — A digits-based code that sets the hero squares loose

**What would happen:** A short sequence of digits, typed anywhere on the page within a couple of seconds, does one thing and is immediately obvious once you find it. The four coloured squares in the hero, which currently sit almost still and only spring to life when you drag them, all get thrown at once.

**Example:** A visitor types `1-9-8-5` in about a second and a half. All four squares in the hero launch — the blue one, the outlined one, the orange one and the yellow one — tumbling and spinning into each other, and they settle back to their resting places. Nothing else on the page moves. Doing it again just does it again.

**Benefits:** The smallest and most reliable of the four, and the most in keeping with how the site already works. The digit keys are provably free, so there is no interference with the rainbow or anything else. It can be written almost entirely as plain arithmetic in its own file, which means it can be tested thoroughly with no browser at all — the same approach as `collapseGesture.js`, which is the best-tested part of the project. Roughly 150 to 300 lines including the test.

**Downsides and consequences:** It is small, and small means it may not be noticed. A visitor who does not try typing digits will never find it. It adds another permanent `keydown` listener to a page that already has about 34 of them, including four that listen for `Escape` — though this one would be a single digit matcher, not a new kind of listener. It needs the standard guards so it does not fire while someone is typing in a field, which matters because the clipboard fallback in `CopyEmail.jsx` briefly creates a real text box on the page.

**Changing your mind later:** Trivial. Delete one component, one test and one import. No stored data, no saved state, nothing a visitor would notice going away.

#### Option B — A hidden terminal-style panel

**What would happen:** Pressing a single unclaimed punctuation key — `;` or `~` — opens a full-screen dark panel that looks like a command line, styled to match the site's colours. It is entirely hidden: nothing on the page says it exists. You can type a few commands into it.

**Example:** A visitor presses `;`. A black panel fills the screen with a blinking prompt. They type `help` and it lists four or five commands. They type `whoami` and it prints your name, your university and the fact that you co-led the Sydney Computing Society. They type `fortune` and get a line of text. They press `Escape` and the panel closes and the page is exactly as it was.

**Benefits:** The most memorable of the four, and the one that most clearly says "this is a software developer's website". It can hold whatever you want to put in it later without touching anything else, so it grows rather than needing replacing. It needs no input that is already taken — `;` and `~` are free, and `Escape` is shared with three other handlers that all do non-destructive things, so pressing it to close the panel is safe.

**Downsides and consequences:** It is the largest of the four — realistically 400 to 700 lines including the test — and it introduces a new thing the site does not currently have: a full-screen overlay. I checked the layering and there is room for one, but it would need to sit at a specific height above the existing layers and be attached to the end of the page body so it is not trapped by the sticky header, and it must never contain a transform or a blur on the page container, because that would break the sticky navigation and the floating top. The `~` key is also the grave accent, which is dead on some keyboard layouts, so `;` would be the safer trigger. And it edges closest to the rule in your own notes that visible hints are removed — the panel itself is hidden, which keeps it on the right side of that rule, but it is worth being deliberate about it.

**Changing your mind later:** Easy to remove, but a larger deletion than Option A. If you keep it and later add commands, nothing needs to change structurally.

#### Option C — A one-versus-one bot battle on the project stat

**What would happen:** The block in your work section that currently just reads "SUSQUEHANNA × SYNCS / 01 / 94 / BOT BATTLE · 2026" becomes playable. Clicking it starts a small contest between a bot and the visitor, using the physics engine that already exists for the spinning top.

**Example:** A visitor clicks the "01 / 94" block. A small arena appears with your spinning top on one side and a simple bot opponent on the other. A round is a timing-and-power contest: the top bounces, and whoever's timing is better wins the exchange. You win a round, a counter goes up. The bot wins a few at first. Three rounds decide the match. Clicking away or pressing `Escape` closes it.

**Benefits:** The most personal of the four — it is a real memory from a real competition, in the place where you already display it. The physics it needs already exists and is already tested, and the existing `woodClick` sound can be reused for feedback, so it is built from proven parts rather than new ones. It is also the only one of the four that could be memorable enough that someone tells a friend about it.

**Downsides and consequences:** This is the biggest build of the four, and the only one where I would expect real design work rather than just careful coding — what the bot does, what winning looks like, how the arena is laid out. It has a conflict with your own written policy that needs resolving first: `design/hero-art.md` says audio comes only from the docked top in the navigation bar, deliberately, and says the deployed top is silent. A game needs sound. That is a change to a decision you made on purpose, not a bug. The reviewer also established that the physics engine is hard-confined to the hero area and resets itself the moment the hero scrolls out of view, so the arena would have to be self-contained inside the stat block rather than reuse the hero's arena — which means some of that work is not as reused as it first looks. And the stat block currently has no `data-collapse-piece` marker, so you would need to decide whether it should fall over with the rest of the page.

**Changing your mind later:** The hardest of the four to remove once people know about it, because it is a game attached to a piece of real content, not a decoration. It is still a self-contained component, so removal is possible.

#### Option D — A small one inside the Markdown Viewer demo

**What would happen:** The 528 KB single-file demo you host at `/markdown-viewer/`, linked from the Markdown Viewer project card, gets a small hidden surprise of its own.

**Example:** A visitor follows the "Try it in your browser" link on that project card. Inside the demo, something small and unexpected happens — a hidden command, a secret in the bundled sample document, a change when a particular piece of text is selected. It is entirely inside the demo; nothing changes on the main site.

**Benefits:** By far the safest of the four. It cannot break the main site, because the demo is a completely separate file that nothing in the React app imports and that the build copies byte for byte. If it breaks, only the demo breaks. And it costs the main site's bundle nothing at all — the main bundle stays exactly 247 KB.

**Downsides and consequences:** It is on a page almost nobody reaches. Visitors have to already be interested enough in a markdown tool to click through, and then still have to find the surprise. There are two mechanical traps: `docs/markdown-viewer/index.html` is committed to Git as a build artefact, so changing only the source copy leaves the live site unchanged until someone rebuilds — you must change both. And `scripts/smoke-test.mjs:164` hard-codes the path, so the file must stay where it is and the link must stay as it is. Most importantly, that demo is described in your project description as a copy of your real desktop app; adding a joke to the hosted copy makes it diverge from the real one, which may or may not be what you want.

**Changing your mind later:** Completely reversible, and nothing on the main site is affected either way. This is the lowest-regret option by a wide margin.

**My recommendation and why:** Option A first, then Option C if it lands well. Option A is the best value by a distance: it is the smallest, it is the most certain, it uses input that is provably free, and it matches the existing pattern almost exactly. It also gives you a chance to see whether people find the new eggs at all before you invest in the big one. Option C is the one that would make the site genuinely memorable, and it reuses more than it first appears to. I would not start with Option B, because it is the most new surface area and the least personal.

**What is still uncertain:** I have verified that the digits and the punctuation keys are unclaimed, and I have verified which existing effects would and would not interfere. I have **not** built any of them, so "fun" is entirely unverified — that is your judgement to make, not mine. For Option C specifically, I do not know how much of the existing physics can be reused inside a stat block rather than the hero arena, because that depends on design decisions about the arena that have not been made. I also do not know your visitors' devices; the site has never had analytics, and adding any would change that, so there is no way for me to find out.

**If this is not answered:** T7 stays paused. T1, T3, T4 and T8 continue unaffected, and Q1, Q4, Q5 and Q6 can still be answered separately. Note that this question does not block the bug fixes — it only blocks the new feature.

---

### Q4 — May the site remember in your browser that you found a secret?

**What you are deciding**

Whether finding a secret should be remembered, so it stays unlocked next time, or whether every visit should start from scratch. This is asked now because the code that would be revived in Q1 already does this, and because it would be the first time your site stores anything about a visitor in their own browser. It affects the privacy posture of a site that currently has none.

**What happens now**

The site stores nothing. This is not an assumption — the built website file was searched for the word `localStorage` and it appears **zero** times. There are no cookies, no analytics, no trackers, no pixels, no fingerprinting, and no `sessionStorage` either. Every visitor gets exactly the same experience, and nothing about you or them is written down anywhere.

There is code on disk that would change that. The hook behind the "design" secret reads and writes a browser storage key called `timwang-debug`, and sets it to `1` when the secret is found and removes it when it is hidden again. It is written defensively — every access is wrapped so that a browser with storage switched off, or someone in a private window, simply falls back to not remembering rather than breaking.

Nothing on the site is harmed by that. It is a single key holding the value `1`. It is not tied to a person, it cannot be read by any other site, and it never leaves the visitor's own machine. The genuine question is not safety, it is whether you want the site to be the first thing that writes down anything at all.

#### Option A — Remember nothing

**What would happen:** Nothing is ever written to the visitor's browser. Finding a secret works for that visit. Reload, and it is locked again. If the panel is revived, it appears when someone types the word and disappears when they reload.

**Example:** A visitor types `design` and the panel opens. They press `F5`. It is gone. They type `design` again and it is back.

**Benefits:** Your site keeps a genuinely clean bill of health. No storage, no consent question, nothing to explain, nothing to delete. The four existing dead storage keys stay dead. There is no edge case where a browser blocks storage and something breaks, because nothing is ever written.

**Downsides and consequences:** Every visitor has to rediscover the secret every time. For you, that is mildly annoying: you would be typing the word every time you want the panel. It also means the URL flag route is more useful, because `?design` survives a reload without anything being stored.

**Changing your mind later:** Easy. Turning storage on later is a small addition. Nothing a visitor did before is lost, because nothing was recorded.

#### Option B — Remember it, but only in that tab

**What would happen:** The unlock is remembered for the current tab only, using the browser's `sessionStorage` — the storage that is thrown away when the tab is closed. Reloading the page keeps the panel open. Closing the tab forgets it.

**Example:** A visitor types `design` and the panel opens. They press `F5` to reload — the panel is still there, because the tab is still open. They close the tab and open the site again tomorrow — the panel is locked again.

**Benefits:** You get most of the convenience without anything persisting. It is still technically storage, so it is not a perfect answer to "stores nothing", but it disappears as soon as the tab does, which is a much smaller footprint. It also means the browser's private-window case is a non-issue, because private windows discard this storage routinely.

**Downsides and consequences:** It does not survive closing the tab, so it barely helps you across a working session. It still means a small write. And `sessionStorage` is the one storage area that can throw an error in a blocked-storage browser, so it would still need the same careful wrapping the existing code already does.

**Changing your mind later:** Easy in both directions. Moving between "remember" and "forget" is a one-line change, and no visitor has meaningful data to lose either way.

#### Option C — Remember it permanently

**What would happen:** Exactly what the existing code already does. Once someone types `design`, the panel stays unlocked in that browser until they type it again to hide it or press `Escape`. This is the current design of the code sitting on disk.

**Example:** A visitor types `design` once, ever. Every visit after that has the panel available, for weeks, until they hide it. Your own browser would behave the same way, so you would never type the word again after the first time.

**Benefits:** The best experience for the person who found it, which is the whole point of a secret. It is what the original code intends, and it needs no changes at all. It also means the console route — typing one line into the browser's developer tools — stays meaningful, because that command writes the same key.

**Downsides and consequences:** Your site would write to a visitor's browser. Still a single key, still the value `1`, still not identifying anyone, still not leaving their machine — but it is a genuine change in posture from "stores absolutely nothing" to "stores one bit about this visitor", and that is the kind of thing worth choosing deliberately rather than inheriting. The three other dead storage keys in the codebase — for motion style, colour palette and hero version — would also become live if the whole panel comes back, so the total is four keys, not one. If you ever want to change how a palette looks, anyone who saved a palette will have their saved choice reinterpreted after the change, which is worth knowing about before you redefine anything.

**Changing your mind later:** Possible, but the clean way is not to just stop writing — it is to leave the keys and add a version number, so a browser holding an old-format value is recognised and discarded rather than misinterpreted. Not hard, but it needs doing on purpose.

**My recommendation and why:** Option C if the answer to Q1 is yes, and Option A if the answer to Q1 is no. The reason is that the code is already written that way, it is the experience the secret was designed for, and the privacy cost is genuinely minimal — one key, one value, no personal information, no network. I would not choose B, because it is the weakest of the three: it does the extra work of writing storage without delivering much of the convenience.

**What is still uncertain:** I confirmed the shipped bundle contains no `localStorage`, and I read exactly what the existing hook writes. I do not know whether you have a view about site analytics or tracking that would make a single key a line you would rather not cross — that is a preference, not something I can find in the code. If the revived panel is not happening, this question is moot and the answer should simply be Option A.

**If this is not answered:** T6 stays paused, because it cannot be built without settling whether it writes storage. T1, T3, T4 and T8 continue, and Q1, Q2, Q3, Q5 and Q6 are unaffected.

---

### Q5 — Should the footer landing band stop moving for people who ask for less motion?

**What you are deciding**

Whether the twelve coloured bars at the bottom of the page should stop bouncing for visitors whose device is set to "reduce motion", or whether it should be left as it is and written down as a deliberate exception, like the other two. This is asked now because it is the one place where the site's own written policy has a hole in it, and because the fix is small and the alternative is to record the gap on purpose.

**What happens now**

When someone scrolls hard to the very bottom of the page, the twelve coloured bars in the footer dip and rebound. A fast arrival makes them squash harder, and then they settle back. The bar itself is hidden from screen readers, so nobody is told about it and nothing is read out.

Your site has a setting for people who have asked their device for less movement, and the code handles it in most places. The hero squares stop bouncing. The cursor-following word stops wobbling. The name letters stop flipping. The whole stylesheet switches off its animations. And you have made **two** deliberate exceptions, both written down in your own notes in the words "as requested": the rainbow sweep in the header keeps working, and the page collapse keeps working. Those two decisions are documented, so in a year's time nobody has to guess whether the omission was an oversight or a choice.

The footer bars are the gap. Nobody asked for them either way, and nothing anywhere says so. Looking at the code, they do not check the setting at all — they run the same way for everyone. The reason the site-wide stylesheet switch does not stop them is worth knowing: that switch only turns off animations written in the stylesheet, and these bars are moved by a script that writes a moving position directly onto them each frame, so the stylesheet switch cannot reach them.

The effect is bounded and small. Working from the numbers in the code, on a very fast arrival the bars compress to roughly 57% of their height and recover over about one second. It happens once per arrival, not repeatedly.

#### Option A — Stop the bars for people who ask for less motion

**What would happen:** The footer bars stop dipping and rebounding when the device is set to reduce motion. The other eight eggs are unaffected, including the two you deliberately exempted. On a normal device nothing changes at all — this only affects the small group who have asked for less movement.

**Example:** A visitor with reduced motion on scrolls to the bottom of the page. The bars stay perfectly still. The footer looks like a static row of colour, which is exactly what it looks like at rest anyway. On a normal visitor's browser, scrolling hard to the bottom still squashes and rebounds the bars exactly as it does today.

**Benefits:** It follows the same pattern the rest of the codebase already uses for its other motion effects, so it is consistent and unsurprising. It is a small, contained change in one component plus a test. It means the site's reduced-motion policy can be stated as a simple rule — everything respects it except the two things you named — rather than as a list with an unexplained third item.

**Downsides and consequences:** The bands lose their best moment for the visitors who can see it. The bounce is the only reward in the footer, and for someone on a reduced-motion device the bottom of the page becomes entirely static. It is a change to an existing working effect, so someone who knows the site might notice it is gone. And it is a judgement about a group of visitors whose preferences are not uniform — some people set reduced motion for headaches and motion sickness, some set it simply because they prefer calmer pages, and a few set it without knowing why.

**Changing your mind later:** Easy. The setting is read live, so turning it back on is a small change plus a test update, and no visitor has anything stored that would be affected. There is no migration.

#### Option B — Leave it as it is and write down that it was a choice

**What would happen:** Nothing changes in the code. You add a line to your design notes in the same voice as the two existing exceptions, saying the footer landing band also works under reduced motion, and why. The effect keeps running for everyone.

**Example:** Exactly what happens today. A visitor with reduced motion on scrolls hard to the bottom and the bars still dip and rebound. But now the notes say: "The footer landing band also works under reduced motion." A year from now, nobody has to work out whether it was a decision.

**Benefits:** The effect is preserved for everyone who can enjoy it. The documentation matches the code, which is the thing that actually matters here — right now the notes describe two exceptions and the code has three, and that gap is the real problem. The change is a sentence in a notes file, not a code change, so there is nothing to test and nothing to break.

**Downsides and consequences:** It records an exemption you may not have actually wanted to make. The bands are the one effect on the page that is both noticeable and completely unmentioned, so choosing to keep it is a choice about a group of visitors made by omission rather than intent. And if you later decide you would rather gate it, you would be editing the note as well as the code, which is a small extra cost.

**Changing your mind later:** Easy in both directions. The note is one sentence, and the code change in Option A is small and has no stored state.

**My recommendation and why:** Option A, with the caveat that the decision is genuinely yours and the evidence does not settle it. The code gives no sign that you meant to exempt this one. You were explicit about the other two — "as requested", twice — which reads like you were asked and said yes. Nothing suggests you were asked about the footer bands. The honest thing to do with an undocumented effect is either to change it or to document it deliberately, and if you are documenting it, you should be sure you actually meant it.

**What is still uncertain:** The 57% figure is arithmetic done from the source code, not a measured rendering — I have not run the page in a browser, so I cannot confirm how it actually looks or how fast it actually is. I am confident that the code does not check the setting, because that is a straight search, and I am confident the site-wide stylesheet switch cannot stop it, because that switch only affects animation and transition properties while this is a direct position write. Whether it is worth changing is a design preference I have no evidence for.

**If this is not answered:** T2 stays paused and the footer bands keep behaving exactly as they do today, because that is the existing behaviour and leaving it alone is the safe default. Nothing else waits on this, and the bug fixes proceed.

---

### Q6 — Is the Markdown Viewer demo fair game for a hidden surprise?

**What you are deciding**

Whether the hosted Markdown Viewer demo at `/markdown-viewer/` can be given a small hidden easter egg, or whether it should stay a faithful copy of your real desktop app. This is asked now because it is the one place a surprise can be added with genuinely no risk to the main site, and because the demo's purpose — being an honest copy of your app — may rule it out regardless of the technical ease.

**What happens now**

The demo is a single self-contained HTML file of about 528 KB, sitting in your `public` folder and copied byte for byte into the build output. A visitor reaches it by clicking "Try it in your browser" on the Markdown Viewer project card. Nothing in the main site's code imports it or knows it exists; it is a separate page that happens to live on the same domain.

It is a real application, not a toy. It has tabs, find-in-page, mathematical typesetting, footnotes, and it keeps your preferences — theme, width, font, outline, zoom speed — in the browser under storage keys prefixed so they cannot clash with the main site's. It also remembers the last file you opened. It loads a separate scripting file for diagrams, but only if the document you are viewing contains a diagram.

Your project description for it says it is a copy of the desktop app, and the commit that refreshed the hosted version says so too: the whole point was to bring the hosted demo up to the current build.

Two things to know before changing it. First, the deployed copy is committed to Git, so changing only the source copy leaves the live site unchanged until someone rebuilds — you would need to change both. Second, the main site's test suite checks that the demo file exists at that exact path, so the file must stay where it is and the link must stay as it is.

#### Option A — Leave the demo alone

**What would happen:** Nothing changes. The demo stays a faithful copy of the desktop app. Anyone who uses it sees exactly what your real app does.

**Example:** A visitor clicks through from the project card, opens a markdown file, changes the theme, opens a second tab, closes the browser. Next week they do the same on their laptop. Identical behaviour in both places.

**Benefits:** The hosted demo keeps telling the truth about your app, which is the only reason it is on your site. If you ship a bug fix to the desktop app, the hosted demo can be refreshed to match without anyone wondering why the hosted version has a joke in it that the app does not. Nothing to build, nothing to test, nothing to keep in sync in two places.

**Downsides and consequences:** You give up the safest possible place to put a surprise. This is the one surface where a hidden surprise literally cannot affect the main site, and choosing not to use it means every future easter egg has to be built on the main site, where the risk is real.

**Changing your mind later:** Easy, but note the other direction is not. Once someone has found a surprise in the hosted demo, taking it out later is a visible removal.

#### Option B — Add a small hidden surprise inside the demo

**What would happen:** One contained addition inside that single HTML file, reachable only by doing something specific — a hidden command, a particular piece of text, a particular key sequence. Nothing about the demo's normal behaviour changes.

**Example:** A visitor opens the demo and, in the find-in-page box, searches for a word that does not exist. Instead of "no results", a single line appears. Or: a specific sequence of keys typed with no focus in a text box produces a small response. The tabs, the maths, the footnotes, everything else behaves exactly as it does now.

**Benefits:** Zero risk to the main site — this is the important part. The main site's JavaScript bundle is completely untouched and stays exactly the same size, because nothing in the React app imports this file and the build copies it through unchanged. If the surprise has a bug, only the demo is affected, and only for people who found the secret. It can be as ambitious or as silly as you like without affecting anything else.

**Downsides and consequences:** The hosted demo stops being a faithful copy, so it will drift from the desktop app, and every future refresh has to re-add it or accept losing it. It needs editing in two places, because the deployed copy is a committed build artefact and forgetting the second one means the surprise does not appear on the live site. The path is hard-coded in a test, so the file must not be renamed or moved. And practically: almost nobody reaches that page. It is linked from one project card near the bottom of a list of eight projects, so the audience is a fraction of a fraction of your visitors.

**Changing your mind later:** Easy. The change is self-contained in one file that nothing else depends on. If the demo is later refreshed from the desktop app's build, the surprise will be overwritten, so it is worth keeping a note of what it was so you can put it back.

**My recommendation and why:** Option B, and of everything in this plan it is the one I would most encourage. The technical case is overwhelming — literally nothing on your main site can be affected — and it solves a real creative problem: you clearly want more easter eggs, and every other option on this list either changes what visitors already see on the main site or takes a long time. The drift concern is real but smaller than it sounds, because you already refresh this file by hand whenever the app changes, and one extra note to yourself costs nothing. If the answer is no because the demo has to stay honest, that is a perfectly good reason and I would accept it.

**What is still uncertain:** I verified that nothing in the main site imports the demo, that the build copies it through unchanged, that its storage keys cannot clash with the main site's, and exactly which test would break if the path changed. I have not read all 528 KB of the file, so I do not know what would be a natural fit inside it, or whether it has an existing command or shortcut mechanism that a surprise could hook into. What the surprise would actually be is entirely up to you; I have deliberately not specified one, because the choice of joke matters more than the mechanics.

**If this is not answered:** nothing is blocked. This is an optional extra with no tasks waiting on it, and the bug fixes and the other eggs all continue.

---

## Document handling

This file is the single record. A later implementation run must:

- **Preserve** the original findings, tasks, creation metadata, questions and this handling note. Do not rewrite the original diagnosis to match whatever the fix turned out to be.
- **Update only** the `Implementation status` line in the header.
- **Append** a short dated Implementation record at the end of this document when a run ends — including partial or blocked outcomes. Later runs append; they do not replace.
- **Leave the optional items out** unless explicitly approved, and **pause** any task blocked by an unanswered question rather than guessing.

Decision records from `/decisions` runs are appended at the end of this document with the actual date and time, the question IDs, the chosen options, the source of the answer, and the affected tasks. They do not replace the questions above. This header describes the original audit; the records at the end establish the current decision state.

---

# Decision record — 2026-09-27 02:30 +1000 (AUSEST)

**Answer source:** the user, in conversation with the plan author. Explicit answers only.
**Still open after this record:** Q2, Q6, Q7.
**Status of the plan after this record:** T1, T3, T4 and T8 are unblocked and should run. T2 is unblocked and reduces to a documentation change. T7 is unblocked and re-scoped below. T5 and T6 remain paused on Q2 (and T6 additionally on Q7).

## Answers recorded

### Q1 — Answer: **Option C** — bring back the design panel, all three secret doors, *and* the physics hero.

**Affected tasks:** T5, T6, T7 (all previously paused on Q1 — unblocked by this question).
**What this means in practice, recorded so it is not lost:**

- `matter-js` enters the shipped bundle for **every** visitor. The bundle goes from roughly 247 KB to roughly 340 KB. This was the stated cost of Option C and it is accepted.
- The physics hero (`src/motion/PhysicsHero.jsx`) has been unreachable since commit `1975451` and has **never been run and has no test**. T6 must therefore create a first test for it, not just a panel test. This is now a required part of T6, not optional.
- `?v2` takes priority over `?hero=` at `src/context/VersionContext.jsx:24-27`, so `?v2&hero=classic` currently still returns physics. Worth reversing while that file is being touched.
- `design/hero-art.md` must gain a paragraph describing the physics hero alongside the panel, in the same voice as the existing entries.
- **Access note raised by the user and answered in conversation:** the typed word `design` is a weak door, because the word appears in the site's own visible copy at `src/data/content.js:195` ("object-oriented game design"). See the conversation note appended below the decision record.

### Q3 — Answer: **Option B** — a hidden terminal-style panel.

**Affected tasks:** T7 (re-scoped below; no longer paused).
**Re-scoped T7, replacing the four candidate shapes in the original T7:** a full-screen command-line panel, entirely hidden (no visible hint, per `design/hero-art.md:7`), opened by an unclaimed punctuation key. `;` is the trigger, not `~` (the grave accent is dead on some keyboard layouts). The panel is portalled to `document.body`, sits at `z-index: 200` (above `.skip-link` at 100, `.deployed-top` at 60 and `.site-header` at 20), and must **never** put a `transform`, `filter` or `contain` on `#top`, because that breaks the sticky header and the fixed deployed top. It is closed with `Escape`, which three existing handlers already consume for non-destructive resets. Its commands are not specified by this record — the choice of what the terminal says is a design decision for the implementation run, not a technical one. No new input, no new storage, no new dependency.
**Dependency change:** T7 no longer waits on T5 or T6. It can run in parallel with them, as long as it does not write `src/App.jsx` at the same time as they do.

### Q4 — Answer: **Option A** — remember nothing. No `localStorage`.

**Affected tasks:** T6.
**What this means in practice, recorded so it is not lost:**

- `localStorage.setItem('timwang-debug', '1')` in `useDebugUnlock.js:48` must be removed. The unlock lives in React state for the current page view only. Reload hides the panel again.
- The console door described in the file's own docblock stops being useful across reloads, because nothing is written. `?design` becomes the practical way back in, since a URL survives a reload and writes nothing.
- This is a cleaner privacy story than Option C, and it also removes the four `timwang-*` keys from the picture entirely.
- The user additionally asked whether `sessionStorage` could be an easter egg in its own right. That is now **Q7** below, and T6 must wait for it, because it decides whether the panel writes anything at all.

### Q5 — Answer: **Option B** — leave the footer landing band as it is, and write the decision down.

**Affected tasks:** T2 (no longer paused).
**Re-scoped T2:** the code is **unchanged**. `src/motion/FooterLanding.jsx` keeps no reduced-motion check, and this is now a documented, deliberate exemption rather than a gap. T2 reduces to:

1. Add the exemption to `design/hero-art.md` in the same voice and the same "as requested" phrasing used for the rainbow (`design/hero-art.md:16`) and the page collapse (`:18`).
2. Add `scripts/easter-landing-test.mjs` as a **regression** test, not a fix: it asserts the band still animates under *both* motion preferences, so a future change cannot silently remove the exemption. Pattern from `scripts/easter-rainbow-test.mjs:12-14`.
3. Add the file to the `package.json:8` chain (owned by T8).

**Note recorded for accuracy:** finding F5 in section 3 described this as an undocumented gap. It is now recorded as a documented, intended exemption. The underlying code facts in F5 are unchanged.

### Q2 — **Still open.** The user's Q1 answer ("Option C") makes this question live rather than moot.

**Affected tasks:** T5, and T6 (which depends on T5). Both stay paused until Q2 is answered.

### Q6 — **Still open.** The user did not choose an option; they asked what "a hidden surprise" meant.

**Affected tasks:** none. Q6 was always optional and blocks nothing. Re-asked in plain terms below.

## Question added by this record

**Q7 — Should `sessionStorage` become an easter egg in its own right?** Raised by the user in answering Q4. Full explanation appended below.

---

# Conversation note — how the design door is activated, and how private it can be

**Recorded 2026-09-27 02:30 +1000.** The user asked how to open the panel and whether anyone else can reach it.

**How the three doors work, from `src/hooks/useDebugUnlock.js`:**

1. **Type the word "design"** on the page. All six letters must land within 2 seconds of each other (`SEQUENCE_TIMEOUT_MS = 2000`, line 21), with no Ctrl, Alt or Cmd held, and not while a text field has focus. The buffer keeps only the last 6 characters (line 68), so you can type it mid-sentence.
2. **Add `?design` to the URL**, for example `https://timwjt.github.io/?design`. Checked at line 24.
3. **Open the browser console and run** `localStorage.setItem('timwang-debug','1')`, then reload. This one **stops working** if the Q4 answer (no `localStorage`) is implemented, because nothing would be written.

**Hiding it: what is actually possible.** On a public static website, nothing in the browser code is genuinely secret. Anyone determined can read the shipped JavaScript and find the trigger in seconds. That is a property of the web, not of this implementation, and no amount of obfuscation changes it.

What can be made harder, in order of how much effort is involved:

- **Pick a word that does not appear in your own copy.** The word `design` appears in visible project text at `src/data/content.js:195` ("object-oriented game design"), so a reader could type it by accident. A word that appears nowhere on the page is materially harder to hit.
- **Require the exact sequence with no pause tolerance**, or add a second condition such as a modifier key.
- **Drop the `?design` URL door** in favour of the typed one only, so there is nothing to guess in a link.

**What is not a problem.** The panel exposes things that already shipped on this site before `1975451` — colour palettes and hero variations. It does not unlock a capability, an admin function, or anything private. The realistic worst case is a visitor changes the colours for their own session and nothing happens to anyone else. That is worth saying plainly: the risk here is embarrassment-free.

---

# Remaining open decisions — 2026-09-27 02:30 +1000 (AUSEST)

Three questions are still open. **Q2** should be answered first: it blocks the two tasks that bring the design panel back, and the user has now chosen to bring it back.

1. **Q2** — Repair the whole colour system, or only the part that is broken? *(blocks T5 and T6)*
2. **Q6** — Add anything hidden inside the Markdown Viewer demo, or keep it a plain copy of your app?
3. **Q7** — Should `sessionStorage` become an easter egg in its own right? *(blocks T6)*

---

### Q2 — Repair the whole colour system, or only the part that is broken?

*(The original Q2 in section 11 above stands in full. The only new fact is that the user has answered Q1 with Option C, so this question is now live rather than moot.)*

**What you are deciding**

Whether the six colour palettes should be made to actually change the whole page, or whether the minimal fix is enough. It is asked now because the panel's colour row is one of the three things the revived panel will do, and right now that row would do far less than it looks like it does.

**What happens now**

The two halves of the colour system disagree about what the variables are even called.

The stylesheet defines seven variables at `src/index.css:7-13`: `--paper`, `--ink`, `--muted`, `--line`, `--accent`, and two font names. The palette file `src/data/palettes.js` defines seven completely different ones for each of its six themes: `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-soft`, `--border`. Only two names appear on both lists.

So five of the seven things a palette sets — background, surface, text, soft accent, border — are read by nothing anywhere in the project.

Underneath that, a bigger problem: the page background is not a variable at all. `src/index.css:4` hard-codes `background:#f5f4ed` as a literal. `--paper` exists and is used in three places, but the actual page background ignores it. No palette could change the background even with perfect naming.

A third wrinkle: the Experience section (`index.css:656-659`) and the Community section (`index.css:716-719`) each set their own local `--ink`, `--muted`, `--line` and `--accent` to make themselves dark and blue. Those win over anything set at the top of the page.

**Concretely, with the panel now coming back:** cycling through the six palettes would change accent-coloured links and grey secondary text in the hero, work, about and contact sections. The page background, the project cards, the dark Experience section and the blue Community section would not change at all. The "Parchment" theme, whose whole idea is a warm cream page, would leave the page cream.

#### Option A — Do not touch the colour system at all

**What would happen:** The colour row stays as it is: accent and grey text change in four of six sections, nothing else. The broken names stay in `palettes.js`.

**Example:** Someone cycles to "Tide", a dark coastal teal. Link colours turn teal. The page background stays cream. The Experience section stays near-black. The dark theme is not dark.

**Benefits:** No risk. You are not committing to a visual direction you have not thought about.

**Downsides and consequences:** The panel ships a control that visibly under-delivers. Someone will cycle through six buttons and conclude most are broken, because the thing that most distinguishes a theme — light or dark — never changes.

**Changing your mind later:** Doable, but by then you have a live control depending on it, and you would be changing colours under people who had bookmarked a palette.

#### Option B — Fix the naming only, leave the dark themes partial

**What would happen:** Rename the palette variables to the ones the stylesheet uses — `--paper`, `--ink`, `--muted`, `--line`, `--accent` — and change `index.css:4` so the background reads from a variable. Leave the Experience and Community sections with their local overrides.

**Example:** The visitor cycles to "Tide". Page background dark teal, text pale, accent links aqua. The Experience section stays near-black, which on a dark page looks almost identical to it. The Community section stays blue.

**Benefits:** The four most obvious themes — Moonlit, Tide, Moss, Slate — would work, because they differ mainly in background and text colour. A contained change: one data file, one line of the stylesheet, two call sites.

**Downsides and consequences:** Parchment and Paper will look wrong on the dark sections — a visible inconsistency, not a subtle one. It does not introduce a separate surface colour, so cards and the footer keep borrowing the page background. And you would still be hunting hard-coded hex values by hand.

**Changing your mind later:** The rename is mechanical and internal, so going further is a follow-on edit, not a rework. The one hard thing is a visitor who already saved a light palette.

#### Option C — Repair the whole colour system properly

**What would happen:** Every colour comes from a variable, the six palettes each get a full set including distinct surface and border colours, the hard-coded values in `index.css` are replaced, and the two dark and blue sections express their treatment as a deliberate override rather than a set of hard-coded locals that happen to be there.

**Example:** The visitor cycles to "Tide". Page background dark teal, project cards a slightly lighter teal, borders a translucent pale line, accent aqua. The Experience section stays deliberately darker, because it is now an intentional choice. Cycling to "Parchment" inverts all of it consistently.

**Benefits:** All six themes work as designed. The colour row does what six buttons imply. Any future egg that changes colour has a working system to build on. The "surface" and "border" ideas already written in `palettes.js` finally get used.

**Downsides and consequences:** By some distance the largest change in the plan. It touches most of `src/index.css`, which is 1,144 lines mixing five variables with roughly forty literal hex colours. It is a visual redesign, not a fix, and it affects every visitor on every page. The two dark and blue sections are highest risk — they carry the most hand-tuned colours, and getting them wrong is immediately visible. It is also the change most likely to need several rounds of looking at in a browser, which cannot be done from a command line. Realistically several evenings, and the one item here I would not attempt without being able to see the result.

**Changing your mind later:** The hardest. A visitor who saved a palette would find their choice looking different. Keep the old six and add new ones alongside if you want an easy way back.

**My recommendation and why:** Option C, but sequenced. The palette file was clearly written with a fuller system in mind — surface, border and soft accent are real design ideas, not placeholders. Half-fixing it leaves a control that mostly works with two light themes that visibly break. I would sequence it because you should see it in a browser between steps, and this audit cannot show you any of it.

**What is still uncertain:** I could not render a single palette, because that would have meant editing your code. Everything above is derived from reading variable names and counting `var()` calls. I am confident about which variables are read and which are not. I am **not** confident about how any theme would actually look, particularly the light ones against the dark sections. That needs a browser and your eye.

**If unanswered:** T5 stays paused and T6 stays paused because it depends on T5. T1, T2, T3, T4, T7 and T8 all continue unaffected.

---

### Q6 — Add anything hidden inside the Markdown Viewer demo, or keep it a plain copy of your app?

**What you are deciding**

Whether to put one small hidden thing inside the Markdown Viewer demo you host at `/markdown-viewer/`, or to leave that file exactly as it is — an unaltered copy of the real app on your laptop. You said it should just be your app. This is re-asked because the phrase "a hidden surprise" was not clear, so here is what it would actually mean, concretely.

**What happens now**

The demo at `/markdown-viewer/` is a single 528 KB HTML file — your markdown reader, running in a browser. A visitor reaches it by clicking "Try it in your browser" on the Markdown Viewer project card. Nothing on the main site imports it; it is a completely separate page.

Right now it behaves identically to the app on your laptop. Same tabs, same find-in-page, same maths, same footnotes.

"A hidden surprise" would mean changing exactly one small thing inside that file, in a way that cannot be noticed unless someone does a specific thing. Here are four concrete examples, not abstractions:

- In the demo's find-in-page box, search for a word that is not in the document. Instead of "0 results", one extra line of text appears.
- Press one specific combination of keys while nothing is focused. The demo prints one line of text.
- Type one specific word into the demo's own search box. Something small happens.
- Open the bundled `sample.md` file and click one particular word in it.

That is the whole idea. Nothing about normal use changes; the demo still works exactly as your app does.

**If your instinct is "it should just be my app", Option A below is a perfectly good answer and I would accept it without reservation.** The only thing worth knowing is that it costs nothing to keep it that way and nothing to change it later, in either direction.

#### Option A — Keep it as a plain copy of your app

**What would happen:** Nothing changes. The hosted demo behaves identically to your laptop app, always.

**Example:** A visitor clicks through from the project card, opens a markdown file, changes the theme, opens a second tab, closes the browser. Next week they do the same on their laptop. Identical, both times.

**Benefits:** The demo keeps telling the truth about your app, which is the only reason it is on the site. When you ship a desktop fix, you can refresh the hosted copy without anyone wondering why the hosted version has something the app does not. Nothing to build, nothing to test, nothing to keep in sync in two places.

**Downsides and consequences:** You pass up the one surface where a hidden thing genuinely cannot affect your main site. Every other easter egg in this plan has to be built on the main site, where there is a real (if small) risk of breaking something.

**Changing your mind later:** Easy. The other direction is not: once someone has found something, taking it out is a visible removal.

#### Option B — Put one hidden thing inside the demo

**What would happen:** One contained addition inside that single file, reachable only by doing a specific thing, as described in the four examples above. Normal use does not change at all.

**Example:** A visitor opens the demo, presses the find-in-page box, and searches for "xyzzy". Instead of "0 results", the demo prints a single line. They reload — gone. They open the demo on their laptop — also nothing, because the hosted file is the only one changed.

**Benefits:** Zero risk to the main site, and this is the important part. The main JavaScript bundle is completely untouched and stays the same size, because nothing in the React app imports this file and the build copies it through unchanged. If your addition has a bug, only the demo breaks, and only for people who found it. You can be as silly as you like without affecting anything else.

**Downsides and consequences:** The hosted demo stops being an exact copy, so it drifts from your laptop app, and every future refresh has to either re-add it or accept losing it. Two mechanical traps: `docs/markdown-viewer/index.html` is a committed build artefact, so changing only the source copy leaves the live site unchanged until someone rebuilds — you would need to change both files. And `scripts/smoke-test.mjs:164` hard-codes the path, so the file must not be renamed or moved. Practically: very few people reach that page at all — it is one link on one project card near the bottom of eight.

**Changing your mind later:** Easy. The change is self-contained in one file nothing else depends on. If the demo is later refreshed from your laptop's build, the addition is overwritten, so it is worth keeping a note of what it was.

**My recommendation and why:** Given that you have said it should just be your app, Option A. I raised this only because it is the one place a hidden thing is free of consequences, and I did not want to leave an option unexplored. If your reason for keeping it faithful is that the demo is a portfolio piece and should be honest, that is a good reason and I would not push back on it.

**What is still uncertain:** I verified that nothing in the main site imports the demo, that the build copies it through unchanged, that its storage keys cannot clash with the main site's, and exactly which test breaks if the path changes. I have not read all 528 KB of the file, so I do not know whether it has an existing shortcut or command mechanism that a hidden thing could plug into, and I do not know which of the four examples above would even be natural in that application. That is genuinely unknown, not assumed.

**If unanswered:** nothing is blocked. This is optional and has no tasks waiting on it.

---

### Q7 — Should `sessionStorage` become an easter egg in its own right?

**What you are deciding**

You answered Q4 with "don't remember anything", then asked whether `sessionStorage` could be an easter egg instead. That is a good question, and the answer is yes — it can. This decides whether anything at all is written to a visitor's browser, and if so, what.

**What happens now**

Nothing is written to a visitor's browser at all. The built website file was searched for `localStorage` and `sessionStorage` and both appear **zero** times. No cookies, no analytics, no trackers.

There is a second storage area most people forget exists. `sessionStorage` is the browser's short-term memory: it works like `localStorage`, but everything in it is thrown away the moment you close that tab. It survives a page reload, because the tab is still open. Open a new tab and it starts empty.

**A worked comparison.** Say you find a secret. With permanent storage, the site can never forget you found it — it will be there for months, on that device, until you clear your browsing data by hand. With session storage, the site remembers only until you close the tab. Reload the page: still remembered. Close the tab and come back tomorrow: it has no idea who you are.

That middle ground is genuinely useful, and it is a different feel from either extreme. It is not "permanent", and it is not "nothing".

The four ideas below are all built on the same small helper — a read and a write, both wrapped so a browser with storage blocked does not break. They differ in what is written and what the visitor sees.

#### Option A — A "found it, this tab only" tally

**What would happen:** Every easter egg you trigger records its name for the rest of that tab. The hidden terminal (Q3, Option B) gains one command that prints the tally. Nothing else on the page changes.

**Example:** You open the terminal with `;` and type `found`. It prints:

```
found 2 of 6
  · terminal
  · rainbow
  close the tab and this resets
```

Tomorrow you come back, open the terminal, type `found`, and it prints `found 0 of 6`.

**Benefits:** It makes the hunt replayable forever, which is the one thing permanent progress ruins — once you have found all six, there is nothing left to do. The terminal already exists from Q3, so this is a small addition on top of it. It needs no new input, no new dependency, and nothing appears anywhere on the visible page.

**Downsides and consequences:** It is invisible unless you open the terminal, so on its own it does almost nothing for a visitor who never finds it. It is a garnish on the terminal, not a show in itself. It also means the "this site stores nothing" statement is no longer literally true, and you would want the terminal to say so honestly rather than quietly.

**Changing your mind later:** Trivial. Remove the helper and the command. Nothing persists past the tab, so no one can be left with a stale state.

#### Option B — Palette and motion choices stick for the tab

**What would happen:** Cycling a colour palette or a motion style remembers the choice for the current tab instead of forever. Reload and it is still there. Close the tab and it is gone.

**Example:** You pick the Tide palette in the panel. You press F5. The site is still teal. You close the tab, open the site tomorrow, and it is cream again.

**Benefits:** This is the one use of session storage a real visitor would actually notice, and it makes the revived panel feel finished rather than fiddly — currently a palette choice is lost on every reload, which is why a permanent save was tempting in the first place. It gives you the convenience of Q4 Option C with none of the permanence, and it directly settles the "which storage" half of T5 and T6.

**Downsides and consequences:** This is a convenience feature rather than an easter egg, and you asked for easter eggs. It is still a write to the visitor's browser, so the zero-storage claim is gone. And it only helps people who find the panel in the first place, so it is a small closed audience.

**Changing your mind later:** Easy in both directions. It is a different storage key, so switching to permanent or to nothing is a small edit. Because the tab-scoped value is discarded on close, no visitor can be left with a broken state.

#### Option C — "The site is counting, and it tells you so"

**What would happen:** The count of things you have triggered this tab is kept, and the terminal exposes it on purpose — including a `forget` command that wipes it on demand and says so. The privacy rule becomes the content rather than something hidden.

**Example:** You type `forget` into the terminal. It prints `cleared — nothing about you was kept, and now nothing is even in this tab.` The panel closes, and a single line appears where it was, confirming it.

**Benefits:** The most in-voice option for a software developer's website, because it turns your actual design decision into a joke rather than hiding it. It is honest in a way most easter eggs are not: it tells the visitor exactly what is stored, in what form, and how to remove it. It makes the zero-tracking posture something a visitor can see and appreciate.

**Downsides and consequences:** It makes the tracking explicit, and some people find that more unsettling than not knowing — you cannot be creeped out by something you have not noticed, but you can be creeped out by a counter you can see. It is the most work of the four, because it needs a real command set and a visible "cleared" confirmation rather than just a write. And it needs Option A or B underneath it, or the count has nothing to count.

**Changing your mind later:** Possible, but the `forget` command is the part that must not be removed casually — if the site keeps a tally, it owes the visitor a way to wipe it. Dropping the whole thing is fine; dropping the command while keeping the tally is not.

#### Option D — One line, once per tab

**What would happen:** The first time in a tab that you reach the bottom of the page, one line prints in the terminal unasked. Every later page load in that same tab prints nothing.

**Example:** First visit today, you scroll to the bottom. The terminal has a single line: `first time this tab.` You reload and scroll to the bottom again. Nothing.

**Benefits:** Cheap, slightly eerie, and it uses the session as a natural boundary without inventing one. It needs almost no new code.

**Downsides and consequences:** On its own it is the weakest of the four — one line, once, and only if the visitor has found the terminal. It needs a partner to mean anything, and used alone it is not worth building.

**Changing your mind later:** Trivial. Nothing stored, so nothing to clean up.

**My recommendation and why:** Options A and B together, written in the tone of C. They use the same few lines of code, they answer two different needs, and together they make the terminal feel like it has a memory without the site having a permanent one. Option A gives the hunt a reason to end and a reason to replay; Option B is the only one here that improves something a visitor would notice without knowing it is an easter egg. I would skip D entirely, and I would only do C if you want the joke to be explicitly about tracking — it is the strongest line of writing available here, but it is also the one that makes the most people think.

**What is still uncertain:** I have not built any of this, so whether it is funny is entirely unjudged. I also do not know your visitors' devices or settings: session storage behaves slightly differently again when a browser blocks it, and that case must be handled by simply carrying on without it, which I would build in from the start. Whether "2 of 6" is a good number depends on how many eggs actually exist once the panel and the terminal are in, which is not settled until the rest of this plan is built.

**If unanswered:** T6 stays paused on this, because it decides whether the panel writes anything at all. Everything else — T1, T2, T3, T4, T7, T8, and T5 once Q2 is answered — continues unaffected.

---

# Decision record — 2026-09-27 02:50 +1000 (AUSEST)

**Answer source:** the user, in conversation with the plan author. Explicit answers only.
**Still open after this record:** Q8, Q9 (both new, both introduced below).
**Status of the plan after this record:** T1, T2, T3, T4, T5, T6, T7 and T8 are all unblocked and should run. A new task, **T10** (the coming-back reward) is introduced below and is paused on Q8 and Q9.

## Answers recorded

### Q2 — Answer: **Option C** — repair the whole colour system properly.
**Affected tasks:** T5, and T6 (which depends on T5). Both are now unblocked.
**What this means in practice, recorded so it is not lost:**

- T5 becomes the large job described in section 7: every colour in `src/index.css` comes from a variable, the six palettes each get a full set including a real surface and border, `src/index.css:4` stops being a hard-coded `background:#f5f4ed`, and `.experience-section` (`index.css:656-659`) and `.community-section` (`index.css:716-719`) express their dark and blue treatment as a deliberate override rather than as hard-coded locals.
- **Sequencing is now required, not optional.** T5 is a visual redesign that cannot be judged from a command line. Split it into steps with a build and a browser look between them, starting with: (a) rename the palette keys to the tokens the stylesheet already uses, (b) replace the hard-coded background and text colours with `var()` calls, (c) give the palettes a real `--surface` and `--border`, (d) convert the two local section overrides last, once everything else is stable.
- `src/context/PaletteContext.jsx:55` still runs `applyPalette()` at module-import time and must move into the provider's `useLayoutEffect`.
- The page background is a single value, so a dark palette such as "Tide" is now reachable in a way it never has been. The Experience and Community sections are the highest-risk part of this change and must be checked by eye, not by test.

### Q6 — Answer: **Option A** — keep the Markdown Viewer demo as a plain copy of the real app.
**Affected tasks:** none. No task is created, and no existing task is changed. `public/markdown-viewer/index.html` and `docs/markdown-viewer/index.html` are left exactly as they are.
**Recorded for future runs:** the hosted demo is a portfolio piece and is meant to be an honest copy of the app. Do not add anything to it, and do not spend effort on it.

### Q7 — Answer: **A custom rule**, not one of the four options. The user wants a coming-back reward: a secret that, once you have had your first session, makes something small about the website different.

**Affected tasks:** T6 (partially — see below), and a new task T10.

**A technical correction that has to be recorded, because it changes the shape of the idea.**

`sessionStorage` cannot do this. It is the browser's short-term memory: it survives a page reload, but **it is erased when the tab is closed.** A visitor who comes back tomorrow opens a new tab, and the browser has forgotten everything. So "after the first session, something is different" cannot be detected with `sessionStorage`, because by the time there is a second session there is nothing left to compare against.

This is a property of the browser, not a limitation of the code. It was verified: `sessionStorage` has zero uses anywhere in `src/`, and nothing reachable from `src/main.jsx` reads or writes any web storage today.

To notice a returning visitor, something has to survive the tab closing. That means `localStorage` or a cookie. A cookie is not the better option here: GitHub Pages serves static files with no server, so there is no way to set a cookie properly — it would have to be written from JavaScript with `document.cookie`, which is functionally the same as `localStorage` but shows up in the visitor's cookie list, and can be blocked wholesale by privacy settings. **On a static site, `localStorage` is the cleaner mechanism.** Recorded so a later run does not spend time re-deriving this.

**This narrows the Q4 decision rather than reversing it.** The two things are separate and should stay separate:

- The **design panel unlock** stays session-only, exactly as Q4 Option A decided. Finding the panel is not recorded. Reload hides it. The `localStorage.setItem` call at `useDebugUnlock.js:48` is still removed.
- A **second, single, contentless flag** records one fact: has this browser loaded this page before. It does not record what you did, how long you stayed, what you clicked, or any preference. It answers exactly one question.

Q8 below asks where that one flag should live, because it is a genuine reversal of the "remember nothing" answer and it deserves its own decision. Q9 asks what the change should actually be.

## Task status after this record

| Task | Status | Note |
|---|---|---|
| T0 | Ready | Move the plan out of `docs/` before any build. |
| T1 | Ready | Play squares: click path and `Home`/`Space` release. |
| T2 | Ready | Documentation only: record the footer landing exemption + regression test. |
| T3 | Ready | Spinning top must not relocate the reader. |
| T4 | Ready | Copy confirmation announceable; crash page visible. |
| T5 | Ready, **large** | Q2 Option C. Sequence it with browser checks. |
| T6 | Ready, **large** | Q1 Option C. Now includes a first-ever test for the physics hero, the guard fixes in `useDebugUnlock.js`, `StylePanel.css` written from scratch, the `?v2`/`?hero=` ordering, and the removal of the `localStorage` unlock. |
| T7 | Ready | Hidden terminal panel, `;` to open. |
| T8 | Ready | Wire every new test into `package.json:8`; update `design/hero-art.md:22`. |
| T9 | Optional, unchanged | Render or drop `profile.links.syncs`. |
| **T10** | **New, paused on Q8 and Q9** | The coming-back reward. |

### T10 — Coming-back reward (new task, introduced by this record)
**Files:** determined by the Q9 answer. Minimum likely set: one new pure logic module, one read in `src/main.jsx` or `src/App.jsx`, one write helper, the terminal or panel integration, one new test file, `design/hero-art.md`, and `package.json` (owned by T8).
**Shape (fixed by this record):** on the first visit the site is exactly as it is today. Once a single flag is set, one small visible thing about the page is different. The panel unlock itself is **not** what is recorded — that stays session-only per Q4 Option A.
**Constraints that apply regardless of the Q8 and Q9 answers:**
- The flag must be written and read inside `try/catch`, exactly as `useDebugUnlock.js:26` and `:46` already do, because storage access throws in Safari Private Browsing and when a browser blocks it. The site must behave exactly as it does today when the write fails.
- It must never gate or hide anything. It is a bonus, not a licence check.
- The secret word in `useDebugUnlock.js:19` is a separate concern; see the conversation note in the previous record.
**Acceptance:** a test asserts the site renders unchanged on a first visit; asserts the change appears on a second visit with the flag set; asserts it renders unchanged when storage throws.

---

# Remaining open decisions — 2026-09-27 02:50 +1000 (AUSEST)

Two questions are open, both new, both about the coming-back reward. **Q8** should be answered first: it decides where the "you have been here before" flag is kept, and Q9's options all depend on that answer working at all.

1. **Q8** — Where should the "you have been here before" flag live? *(blocks T10)*
2. **Q9** — What should actually be different about the site when you come back? *(blocks T10)*

---

### Q8 — Where should the "you have been here before" flag live?

**What you are deciding**

How the site should know it has seen this browser before. You have already decided the site should not remember what you did, and that still stands. This question is only about the one extra fact needed for a coming-back reward: *has this page been loaded here before?* It is asked now because that fact has to outlive the tab, and on a static website that means writing to the visitor's browser.

**What happens now**

Nothing is written to a visitor's browser at all. The built website file was searched for `localStorage` and `sessionStorage` and both appear **zero** times. No cookies, no analytics, no trackers, no pixel. The site has no name for you, no email, no identifier of any kind.

The reward you described needs one bit of information that survives you closing the tab. A visitor today opens the site, sees it, and closes it. The browser throws the day's state away. Tomorrow they come back, and the site has exactly the same information as it had the first time: none.

**A worked comparison, so the size of this is clear.** The Q4 Option C answer you replaced would have stored "this person found the design panel" — a record of what someone did, kept until they cleared their browsing data by hand. This stores "this page has been loaded here before" — no action, no name, no preference, no timestamp, no count. The difference in size is roughly the difference between writing a sentence in a notebook and ticking a box.

**The technical floor, which inspection settled.** `sessionStorage` cannot do this, because it is erased when the tab closes. A cookie is not the better alternative: this site is static files on GitHub Pages with no server, so there is no way to set a cookie the proper way — it would have to be written by JavaScript, which behaves the same as `localStorage` but appears in the visitor's cookie list and can be blocked outright by privacy settings. So the real choice is between `localStorage` and not doing it at all.

#### Option A — One flag in localStorage, and nothing else

**What would happen:** The site writes a single value — something like the text `1` under a key like `timwang-seen`. That is the whole thing. It answers one question and stores nothing else: no tally, no preferences, no record of what was clicked or found, no timestamp, no identifier. It never leaves the visitor's machine, and no third party can see it. If they clear their browsing data, the site forgets and behaves as if it had never seen them.

**Example:** First visit on a Tuesday. Nothing is written until the page loads, at which point `timwang-seen = 1` appears. From then on the site always shows the small change. The visitor opens their browser's storage tools and sees one entry, `timwang-seen`, value `1`. There is nothing else. It tells them nothing about who they are or what they did.

**Benefits:** The smallest possible footprint of anything that can outlive a tab. It cannot be used to build a profile, because it contains no profile. It is one line of code in a `try/catch`. A visitor who dislikes it can remove it in about ten seconds from their browser settings without opening developer tools at all.

**Downsides and consequences:** It does contradict the "remember nothing" answer you gave earlier, and that is a real reversal rather than a technicality — the site will now write to a visitor's browser. It is a permanent write: the flag does not expire on its own, only when browsing data is cleared. And a determined visitor could find it by reading the shipped JavaScript, in the same way they could find the secret word. It is also worth being honest that most visitors will never know it is there, so "we store nothing" stops being strictly true even though the amount stored is trivially small.

**Changing your mind later:** Easy. Delete one write and one read and the site goes back to storing nothing. No visitor is left with anything, and nothing is lost, because a flag carries no information worth keeping.

#### Option B — The same flag, but the site tells you it exists and lets you erase it

**What would happen:** Identical storage to Option A, with two additions. The site says somewhere quiet that it is doing this, and there is a way to wipe it that does not involve opening browser settings — most naturally a command in the hidden terminal. Turning the privacy rule into something the visitor can see and act on, rather than something they have to trust.

**Example:** You come back to the site after a week. The page looks subtly different, so you open the terminal and type `seen`. It prints: `this tab remembers one thing: that you have been here. type 'forget' to remove it.` You type `forget`, it prints `done. nothing about you is kept, and now nothing is even in this tab.`

**Benefits:** It is honest in a way almost no easter egg is, which fits the tone of a personal site that clearly cares about this. It converts a small privacy compromise into a moment of trust, and it reuses the terminal you have already chosen, so the extra work is small. A visitor who would object to storage can find and remove it without any technical knowledge, which means nobody is ever quietly tracked without a route out.

**Downsides and consequences:** It is slightly more work than Option A, and the disclosure line has to be written well or it will read as an apology, which would spoil the joke. It also makes the tracking explicit, and some people find an explicit counter more unsettling than a silent one they never notice. And the disclosure cannot be visible on the page, because the whole design rule is that hints are hidden — so it has to live inside the terminal, which means a visitor who never finds the terminal never learns it exists.

**Changing your mind later:** You can drop the disclosure and the command later and keep the flag, but that is the wrong order to do it in: if the site keeps a tally or a flag, the removal route must not be the thing that goes. Dropping both together is fine.

#### Option C — No storage at all; the change happens inside the session instead

**What would happen:** Nothing is written, ever. Instead, the reward fires the first time you trigger the secret in a tab, and the site is subtly different for the rest of that tab. Reload and it is back to normal. It is not a "coming back" reward; it is a "you just did the thing" reward, and it stops the moment you refresh.

**Example:** First ever visit. You find the terminal. The moment it opens, one letter of your name drops into a different typeface. You play with the site for twenty minutes — it stays different the whole time. You press F5 to reload, and it is back to how it always was.

**Benefits:** It honours the "remember nothing" answer completely, with no compromise at all. The site keeps its genuinely clean bill of health: no storage, no cookies, nothing to explain, no edge case where a browser blocks storage and something breaks. It costs the least code of the three. And it still gives the "wait, that was different" moment, just inside a single visit.

**Downsides and consequences:** It is not what you asked for. You wanted the change to be there *after* the first session, and this version is gone before the session ends. A visitor who reloads — and plenty do — loses it entirely. It also cannot be described as a returning-visitor reward, and it makes the secret less valuable, because the reward is the thing you just did rather than a reason to come back.

**Changing your mind later:** Trivial in the direction of forgetting, and the jump to Option A later is small, because the same trigger is already in place. Nothing a visitor has done is recorded either way, so there is no migration.

**My recommendation and why:** Option B. The gap between it and Option A is one disclosure line and one command, and what that buys is the ability to say honestly what the site does. The reason I favour it over Option A is not moral — it is that your site has made a point of storing nothing, and an undisclosed bit undermines that in a way that is hard to walk back once people have noticed. The reason I would not go further, to something that tracked more, is that the moment you record a second fact, the "one bit" argument stops being true.

I would not choose Option C, not because it is bad but because it does not deliver what you asked for, and you will be disappointed by it.

**What is still uncertain:** I have not built any of this, and I do not know how many visitors would be bothered by a single stored flag, or whether any would notice it at all. I also do not know your own browsing habits — if you are the kind of person who clears site data routinely, the reward would almost never fire for you personally, which would make it hard to judge. I am confident about the technical facts: that `sessionStorage` dies with the tab, that a static site cannot set a cookie properly, and that nothing is currently stored. I cannot tell you how people will feel about it.

**If unanswered:** T10 stays paused. Nothing else waits on it — T1 through T8 all proceed, including the terminal in T7, which exists either way.

---

### Q9 — What should be different about the site when you come back?

**What you are deciding**

Which single small change marks you as someone who has been here before. This is the creative half of the reward, and it is genuinely yours to choose — I can tell you what each one costs and what it will actually look like, but I cannot tell you which one is good. It is asked now because the implementation is trivial for all four, and the only real difference between them is whether you like it.

**What happens now**

Nothing marks a returning visitor, because nothing knows one exists. The hero name always renders in the same two typefaces, the page is always the same cream, the spinner in the navigation bar always starts perfectly upright, and the footer always ends at the same line. Every visitor gets the identical first five seconds.

All four options below reuse something the site already has. None of them needs a new library, a new input, or new artwork.

**A word on scale.** "Small" is doing real work in your request, and there is a reason. The first time a returning visitor arrives, they have no context for comparing — they cannot tell you what is different, and neither can they. So a change that is too small is missed entirely, and a change that is too large reads as a broken page rather than a gift. The sweet spot is a change that produces a flicker of "huh?" rather than a clear statement.

#### Option A — One letter of your name starts in a different typeface

**What would happen:** The name "Tim Wang" is already built out of individually clickable letters that each cycle through three related typefaces. On a first visit every letter starts on the default face. On a returning visit, one letter — the "g", say — is already on its second face, as if you had clicked it once and left.

**Example:** A first-time visitor sees "Tim Wang" in the plain sans and the italic serif, as they do today. Someone who comes back a week later sees the same, except the final "g" is a different weight and shape. Almost nobody would consciously notice. Some people would feel it and go back to check.

**Benefits:** This is the smallest change that could possibly work, and it reuses existing structure exactly. The name letters already track a press count at `src/motion/NameLetters.jsx:5` and expose it as `data-font={presses % 3}` at line 11, with all three typefaces already styled at `NameLetters.css:41,44,47,51`. Changing the starting value for one letter is a few lines. It causes **no reflow**: `NameLetters.css:20-21` already reserves the original glyph's width in every state, precisely so that changing typeface mid-interaction moves nothing. It adds no new element, no new class, no new input, and nothing a screen reader would read differently.

**Downsides and consequences:** It is almost certainly too small for most people. And a visitor who *does* notice has no way to work out why, so it reads as a glitch rather than a deliberate change. One implementation detail to know about: the glyph span's React `key` is the press count (`NameLetters.jsx:15`), and the flip animation is triggered by `presses > 0` at the same line, so simply changing the initial state will also make that letter flip in on page load. That is arguably charming, but under reduced motion `NameLetters.css:71` kills the flip, so the two cases would look different. Changing both expressions together fixes it.

**Changing your mind later:** Trivial. It is one constant, and reverting it restores today's behaviour exactly.

#### Option B — One quiet line appears in the footer

**What would happen:** The footer currently ends with the contact links. For a returning visitor, one small line of muted text appears above them, in the same grey as the other secondary text. It says something. That is the entire change.

**Example:** First visit, the footer ends with the email button, GitHub, LinkedIn and the résumé. Coming back, there is one extra line above those links: something like *"You've been here before. Nothing else is remembered."* A visitor who scrolls past it without reading is unaffected by it forever.

**Benefits:** It is the only version that is a *message* rather than a look, so it can actually land — it can be funny, or warm, or can say the privacy thing out loud. It is one paragraph and one CSS rule. It does the same job as the Q8 Option B disclosure, so choosing this and that would be one piece of work serving two purposes.

**Downsides and consequences:** Text takes up room, and that has a mechanical consequence worth knowing: it changes the page's total height, which shifts where the footer landing band triggers and slightly changes how many elements the page-collapse effect considers (`PageCollapse.jsx:8` caps the piece count at 48). Neither is a problem, but both would need re-checking after the change. It is also less of an easter egg and more of a note to self left on the page — if you wanted a joke rather than a message, this is the wrong shape.

**Changing your mind later:** Trivial. Delete the paragraph.

#### Option C — The site opens in a different palette

**What would happen:** First visit: the page opens cream, as it does now. Coming back: the page opens dark, in the "Tide" palette, before you have touched anything. The panel is no longer the only way to change the colour.

**Example:** Tuesday, first visit, cream page. A week later, same browser, the page loads and it is dark teal from the very first pixel — no flash of the old colour, because the write has to happen before the first paint. Close the tab, come back tomorrow, still dark.

**Benefits:** It is by far the most *obvious* possible "something changed" — the entire page is a different colour, and the first five seconds after returning are unmistakably different. It also gives the palette system you are now repairing in T5 a real audience, because returning visitors would be living in one of the six themes rather than cycling through them deliberately.

**Downsides and consequences:** This is not "small" — it is the whole page. And there is a real risk it reads as a bug rather than a gift, because a returning visitor has no way to know it is intentional. It also depends entirely on T5 landing properly: until the Experience and Community sections are reworked, a dark page would leave those two sections looking broken, because they are hard-coded to their own colours. It is the option most likely to need a second pass.

**Changing your mind later:** Easy. One read at startup, and removing it restores today's behaviour.

#### Option D — The spinner is already leaning when you arrive

**What would happen:** The small spinning top in the navigation bar currently starts perfectly upright and only moves when you press it. For a returning visitor it starts with a small tilt and a slow spin already underway, as if you had just spun it and walked away.

**Example:** First visit: the top sits dead upright in the nav. Coming back: it is tilted a few degrees and turning slowly the moment the page appears, and it keeps turning until you press it. Scrolling away and back brings it upright again, exactly as it does today.

**Benefits:** It is a *physical* change rather than a cosmetic one, in the one object on the page that already exists to be played with. It suggests someone was just here, which is a nice implication to plant. It reuses the existing physics almost entirely — the docked state at `topPhysics.js:12` already has a starting angle of `0.4`, so this is roughly one line plus waking the animation loop once on mount.

**Downsides and consequences:** Almost nobody looks at the nav spinner for long enough, and the effect is subtle enough that it may just look like a page that loaded oddly. It also has to respect reduced motion, and the top currently only honours that setting for one behaviour out of several (finding F6 in section 3) — so this would land on a component that needs the T3 fix first. It is the option most likely to be missed, and the least likely to be understood if seen.

**Changing your mind later:** Trivial. It is a starting value and a single loop wake.

**My recommendation and why:** Option A, with Option B alongside it if you want the change to actually be understood. Together they are about fifteen lines and they do two different jobs: A produces the "huh, that was different" flicker, and B is the one line that turns that flicker into something the visitor actually understands. On its own, A is a genuinely elegant easter egg that almost nobody will consciously catch, which is exactly the register the rest of your site works in. I would not choose C, because "small" was the brief and C is the opposite of small; and I would not choose D on its own, because it is the least likely to register and it depends on a component that needs fixing first.

**What is still uncertain:** I have not built any of these, so "does it land" is entirely unjudged, and I am guessing at your taste rather than measuring it. I have verified the mechanism for each — the typeface hooks at `NameLetters.jsx:11` and `NameLetters.css:41-51`, the width-reservation behaviour at `NameLetters.css:20-21`, the docker's starting angle at `topPhysics.js:12`, and the height dependency in `FooterLanding.jsx:14` — but I have not seen any of them rendered. I also do not know how long a "session" is for your visitors, so I cannot tell you whether the reward would arrive after one visit or after someone has browsed the site for ten minutes and come back. If it only appears to people who already spend time here, that is a different audience than if it appears to everyone on their second visit.

**If unanswered:** T10 stays paused. Nothing else waits on it — T1 through T8 all proceed.

---

# Decision record — 2026-09-27 03:00 +1000 (AUSEST)

**Answer source:** the user, in conversation with the plan author. Explicit answers only.
**Still open after this record:** Q10 (new, below).
**Status of the plan after this record:** T1 through T8 are unblocked. T10 is unblocked and fully re-specified below. **The entire plan now proceeds with no outstanding questions except Q10, which is small.**

## Answers recorded

### Q9 — Answer: **Option C, modified by the user.** The colour palette changes — but the trigger is a page refresh, not a returning visit.

**Affected tasks:** T10, which is fully re-specified below.

**The mechanism, as the user described it, stated precisely so it cannot drift:**

- The site's colour palette is a **cycle**. Every page load in a tab moves one step along it.
- The step is remembered in `sessionStorage`, which survives a page refresh.
- **Closing the tab forgets it.** The next visit starts from the beginning again.
- The user contrasted this with storing a "been here before" flag and preferred this: nothing is kept that outlives the tab.

**Worked example.** A visitor opens the site and sees the current cream design. They press F5. The page comes back dark teal. They press F5 again. It comes back in a different theme. They press F5 a sixth time and they are back on the cream design they know. They close the tab. They open the site tomorrow, and it is cream again. A reload is the whole trigger; there is no counter to find, no word to type, and nothing to discover except that it keeps happening.

**Verified technical facts behind this design:**

- `sessionStorage` survives a reload and is erased when the tab closes. That is exactly the lifetime the user described, and it is why this design needs no `localStorage` and no cookie. Verified: `sessionStorage` has zero uses anywhere in `src/` today, and nothing reachable from `src/main.jsx` touches web storage.
- The absence of the key *is* the "first load of this tab" signal, so **no second flag is needed**. If the key is missing, the site shows position 0 and writes `0`. If the key is present, the site increments it before rendering. That is the entire mechanism.
- **The current cream design is not one of the six palettes.** `src/index.css:7-11` defines `--paper:#f5f4ed`, `--ink:#282a24`, `--muted:#686a60`, `--line:#d4d5c8`, `--accent:#64704e`. The six accents in `src/data/palettes.js` are `#6b9fff`, `#c45d3e`, `#5ec4b6`, `#8fad6e`, `#e8917a` and `#2563eb`. None of them is the site's dark olive `#64704e`. **So position 0 of the cycle must be the existing cream design itself, kept as the `:root` values in `index.css` and deliberately not replaced by any palette.** This is what makes "close the tab and it goes back to normal" literally true.
- **A reset path has to be written.** `applyPalette` (`src/context/PaletteContext.jsx:8-14`) only ever *sets* custom properties; it never removes them. Cycling back to position 0 therefore needs a new function that clears the properties previously written to `document.documentElement`, not merely new values.
- **The palette must be applied before the first paint, or the easter egg looks broken.** The entry script is at `index.html:94`, which is *after* `</head>` at line 83, so anything React does on mount happens after the page has already been painted in the previous theme. On a refresh the visitor would see a flash of the old colour and then a snap to the new one. The module-scope `applyPalette` call at `PaletteContext.jsx:55` exists to try to beat this and cannot, because of where the script tag sits. The fix is a small classic (non-module, non-deferred) inline script in `<head>`, placed **before** the stylesheet link at `index.html:44`, that sets a `data-palette` attribute on `<html>`. The theme values then live in `index.css` as `[data-palette="tide"] { … }` blocks, so the palette data is not duplicated into the HTML. **Trade-off recorded:** this changes the shape of T5's output from "JavaScript sets inline styles" to "CSS blocks keyed by an attribute". It is the only way to avoid the flash, and the flash is the difference between a charming easter egg and a broken-looking page.
- **Reduced motion is already handled correctly, by accident.** A colour change is not motion, and the global `*{transition:none!important}` rule at `index.css:1098` means the change is instant rather than faded for visitors who have asked for less movement. That is the right outcome; nothing needs to be added.

**One honest risk, recorded so it is not a surprise:** to a visitor who does not know the site works this way, a refresh that changes every colour on the page is indistinguishable from a bug or from having accidentally changed a setting. That is part of the charm of the genre, and it is the same trade the existing page-collapse effect already makes, but it is real and it will generate a few confused visitors.

**Dependency recorded, and it is a hard one:** T10 cannot work until T5 (Q2 Option C) lands. All six palettes have to be complete, real, full-page themes first, or cycling through them shows a page that only changes its accent colour. **This changes the batch ordering: T10 moves after T5.**

### Q8 — **Withdrawn, and answered in the strongest available way.**

Q8 asked where a "you have been here before" flag should be stored. The user's redesign removes the need for that flag entirely: there is no record of having been here, so there is nothing to store about it. The only stored value is the palette step for the current tab, and it dies with the tab.

**Recorded for accuracy:** this is not Option A, B or C from Q8. It is better than all three. Q8's Option C said "store nothing at all"; the chosen design stores one integer, for the length of one tab, about which colour the visitor is currently looking at. Nothing about the visitor is recorded, and nothing survives the tab.

**Q4 is therefore fully honoured, and the tension noted in the previous record dissolves.** The design panel unlock remains session-only with no storage at all (`localStorage.setItem` at `useDebugUnlock.js:48` stays removed), and the site again never writes anything that outlives a tab.

## Task re-specification: T10 — refresh-cycling palette

**Files:** `index.html` (small classic inline script in `<head>`, before the stylesheet link at line 44), `src/index.css` (one `[data-palette="…"]` block per theme), `src/data/palettes.js`, `src/context/PaletteContext.jsx`, `src/components/StylePanel.jsx` (see Q10), NEW `scripts/easter-palette-cycle-test.mjs`, `design/hero-art.md`, and `package.json` (owned by T8).

**Mechanism, in order:**

1. Position 0 is the existing cream design, unchanged, kept in `:root` in `src/index.css:7-11`. Positions 1 to 6 are the six palettes.
2. The inline head script reads `sessionStorage` for one key. **Missing** means this is the first load of the tab: set the key to `0`, and leave the page on the cream design. **Present** means a refresh: increment it, wrapping from 6 back to 0, and write it back.
3. Both the read and the write are inside `try/catch`, because storage access throws in Safari Private Browsing and when a browser blocks it. **On any failure the site must render exactly as it does today**, with no error and no visible difference. That is a hard acceptance criterion, not a nice-to-have.
4. The script sets `data-palette="<id>"` on `document.documentElement` (or removes the attribute entirely at position 0). `src/index.css` then supplies the values for that attribute. Position 0 has no attribute, so the `:root` values in `index.css:7-11` apply unchanged — which is exactly what "back to normal" means.

**Interfaces other tasks must not break:** `palettes[].vars` is read by `StylePanel.jsx:97` and `PaletteContext.jsx:8-14`, and `PaletteContext.jsx:55` runs `applyPalette()` at import time. T5 rewrites all of this; T10 must be built *on top of* whatever T5 settles, not alongside it, or the two will fight over who owns the palette.

**Documentation:** `design/hero-art.md` gains an entry in the "Hidden Easter eggs" section describing the cycle in the same voice as the existing ones, and the `npm test` sentence at `:22` is corrected for the added suite.

**Acceptance checks:**

- First load of a tab renders identical to today's build (a byte-for-byte comparison of the computed `--paper`, `--ink`, `--muted`, `--line` and `--accent` values against `index.css:7-11`).
- Six consecutive simulated reloads walk positions 1 through 6 and land back on position 0.
- Cycling back to position 0 **removes** any properties previously written to `document.documentElement`; it does not merely overwrite them. Assert the inline style attribute on `<html>` is empty afterwards.
- When `sessionStorage` throws on read and on write, the page still renders in full and no console error is produced.
- Cycling past position 0 does not change the *height* of the page, so the footer landing band and the page-collapse piece count are unaffected. (Not true of the Q9 Option B idea, which added a line of text; that option is not being taken.)
- The existing six test suites still pass, and the palette is applied with no flash in a real browser (manual check; see the verification section).

---

# Remaining open decisions — 2026-09-27 03:00 +1000 (AUSEST)

One question is open. It is small, it is a genuine conflict between two features that are both being built, and every task proceeds without it.

1. **Q10** — You pick a colour in the design panel, then you press F5. Which one wins?

---

### Q10 — You pick a colour in the design panel, then you press F5. Which one wins?

**What you are deciding**

The design panel (Q1, Option C) has a row of six colour swatches you can click. The new refresh easter egg (Q9) changes the colour every time you reload. Those two things both want to control the page's colour, and they will disagree. This asks which one gets its way. It is asked now because both features are being built and they touch the same code, so the rule has to be decided before they are written rather than discovered afterwards.

**What happens now**

Neither feature exists yet, so nothing to conflict over today. The current page is always cream, always the same, on every load.

**The situation in concrete terms.** The panel is a secret — you type `design` and it appears. It has a "Colours" row with six swatches and arrow buttons. You click through them and the page changes colour as you go. You have now made a deliberate choice, and you like the page the way it looks.

Then you press F5, because everyone presses F5 eventually. With the refresh egg in place, the page comes back in a different colour — the one *after* whatever you picked.

That is not a crash and nothing is broken. But the person who just spent a minute finding and using the panel did not expect their choice to be undone by a habit as ordinary as reloading.

#### Option A — The refresh cycle always wins

**What would happen:** Every reload advances the colour, without exception. A click on a panel swatch is treated as a preview: it changes the page immediately, and it goes away on the next refresh like any other.

**Example:** You type `design`, click the teal swatch, and the page goes dark teal. You close the panel, press F5, and the page comes back in the next theme along. You press F5 again, another theme. You never get to keep teal by clicking it — teal is simply one of the stops on the ride.

**Benefits:** The easter egg behaves identically every time, with no special cases to explain or test. Refresh always means the same thing, so it is easy to describe, easy to document, and easy to reason about. The rule is one sentence long: "reloading changes the colour, always." It also means the panel's swatches stay useful for what they are — a quick way to see all six themes side by side without waiting six reloads.

**Downsides and consequences:** A deliberate choice is silently discarded, which is mildly rude. Someone who spent time choosing a theme finds it gone with no explanation, and because the easter egg is hidden by design they will never know why. It also means the panel's colour row is a bit of a lie: it looks like a setting, and it behaves like a preview. That is a real usability wrinkle, and it is the reason the existing panel stores the choice — the original design assumed it would persist, which is precisely why Q4 became a question in the first place.

**Changing your mind later:** Easy, as long as it is changed before the panel ships. Once visitors know that reloading gives a fresh colour, changing the behaviour later will be noticed as a change of rules rather than a change of setting.

#### Option B — A deliberate pick wins, and the cycle stops for that tab

**What would happen:** Until you use the panel, reloading cycles the colour as described. The moment you click a swatch, the cycling stops and that colour sticks — for the rest of that tab. Reloading does not undo it. Close the tab and the cycling is back on for next time.

**Example:** You type `design`, click the teal swatch, and the page goes dark teal. You press F5, and it is still dark teal. You press F5 ten more times, and it is still dark teal. You close the tab. Tomorrow you open the site and it is cream, and refreshing starts cycling again.

**Benefits:** It is the most respectful behaviour: the site never undoes something the visitor did on purpose. The panel's colour row finally means what it looks like it means. It also creates a nice small story — the site is playful until you take control, and then it gets out of the way. Because the choice still dies with the tab, this does not reintroduce the permanence that Q4 ruled out.

**Downsides and consequences:** Someone who clicks a swatch once, by accident or curiosity, silently switches the easter egg off and will never see it again in that tab. That is a real loss for the egg, and it is the main argument against this option. It is also a slightly more complicated rule to describe and to test: the cycle's behaviour depends on a second piece of stored state, not just the position.

**Changing your mind later:** Slightly harder than Option A, because both states have to be present and both paths have to work. Still not difficult — it is one more key in the same `sessionStorage` block — but it is more surface area than a single counter.

**My recommendation and why:** Option A. The deciding factor is that the easter egg is hidden by design, and a hidden feature that quietly switches itself off when the visitor interacts with the site is worse than one that is slightly impolite. With Option A, a reload always does the same visible thing, which means the site is consistent and the rule is honest. The panel's swatches being a preview rather than a setting is a small cost, and it can be made obvious by one line of text in the panel itself saying so — which costs nothing and does not violate the no-visible-hints rule, because the panel is already a secret.

I would choose Option B only if you expect people who find the panel to be the people most likely to enjoy the easter egg, and want the panel to win with them.

**What is still uncertain:** I do not know how likely the panel is to be used at all. It requires typing a word, so the audience is small by construction, and I have no idea whether a visitor who finds it is the sort who would enjoy the refresh egg or not. Both options are safe in the sense that neither loses data or breaks anything; the difference is purely which person is mildly disappointed.

**If unanswered:** T10 is built with Option A, because it is the simpler default and the plan should not stall a one-sentence detail. T1 through T9 all proceed regardless. If the answer later turns out to be Option B, the change is confined to T10 and the panel swatch handler.

---

# Decision record — 2026-09-27 03:16 +1000 (AUSEST)

**Answer source:** the user, in conversation with the plan author. Explicit answers only.
**Still open after this record:** none.
**Status of the plan after this record:** **every task is unblocked and no decisions remain.** T0 through T10 can all be implemented. The plan status in the header still reads "Needs decisions" because that line describes the original audit; this record is what establishes the current state.

## Answer recorded

### Q10 — Answer: **A custom rule.** Option B, plus a `reset` command. The refresh cycle does not win.

**Affected tasks:** T7 and T10, and their relative shipping order.

**The rule, stated precisely so it cannot drift:**

- Clicking a colour swatch in the design panel **stops** the refresh cycle for the rest of that tab. The chosen colour sticks. Reloading does not undo it.
- Until a swatch is clicked, reloading cycles the palette as specified in the previous record.
- **Closing the tab still wipes everything.** Both the cycle position and the swatch choice live in `sessionStorage` and neither survives the tab. The "remember nothing" decision from Q4 is unaffected.
- A **`reset` command in the hidden terminal** clears the swatch choice and hands the cycle back. After `reset`, the page stays as it is until the next refresh, and that refresh advances the cycle normally.

**Worked example.** You type `design`, click the teal swatch, and the page goes dark teal. You press F5 ten times and it stays dark teal. You open the terminal with `;` and type `reset`. It prints a line confirming the colour will start cycling again. You press F5 and the page comes back in the next theme. You close the tab, and tomorrow the site is cream again.

**What `reset` returns, decided here so the implementer does not have to guess:** the current colour on screen is **not** changed by `reset`. The panel choice is cleared; the page is still whatever colour it is right now; the *next* refresh advances the cycle. This keeps the command honest and keeps the surprise. An implementation that snapped the page back to cream on `reset` would be doing something the user did not ask for and would give away the next colour.

**Naming risk recorded, because it is real and cheap to avoid:** the user chose the word `reset`. If the terminal later grows a command that should reset *everything* rather than just the palette, it cannot also be called `reset`. Two safe ways out, for whoever hits that: the palette command becomes `cycle`, or the broader one becomes `reset all`. Recorded now so the clash is a decision later rather than a bug now.

## New interface contract between T7 and T10

The user's answer makes the terminal the home of the reset command, so T7 and T10 are no longer independent. They can still be built in parallel, but only against a fixed contract. This contract is part of the plan, and a worker on either task must follow it.

**T7 owns the registry. T10 owns only its own state.**

T7 creates a small module exporting one function:

```js
// src/motion/terminalCommands.js  — owned by T7
export function registerCommand(name, { help, run }) { /* … */ }
```

- `name` — the word the visitor types, lower case, no arguments required.
- `help` — one line of plain text shown in the terminal's `help` output.
- `run` — called with no arguments, returns an array of lines to print, or throws an `Error` whose message is printed to the visitor. Throwing is how a command reports a friendly failure, so the terminal does not have to know anything about the palette.

T10 then registers one command against that signature:

```js
import { registerCommand } from './terminalCommands';
registerCommand('reset', {
  help: 'let the colour cycle again on your next refresh',
  run: () => resumePaletteCycle(),   // T10's own exported function
});
```

**Rules that keep the two tasks from colliding:**

- T10 must not edit the terminal's own files. It imports the registry and registers into it. If `terminalCommands.js` does not exist yet, T10 waits for T7 rather than creating it.
- T7 must not import anything from T10. The dependency runs one way only.
- Both tasks must add at least one test that exercises the contract, so the signature cannot drift silently: T7 tests `registerCommand` and the `help` output shape, T10 tests that registering and running `reset` clears the swatch choice and leaves the current colour alone.
- The name `reset` is registered exactly once. If T7 ships a command list, `reset` belongs to T10 and only to T10.

## Shipping order, and why it matters

**T10 must not reach the live site before T7 does.** Between them there is a window where a visitor can click a swatch, have the cycle stop, and have no way to undo it. That window is the whole downside of Option B, and the reset command is the thing that closes it. Shipping the cycle first would mean shipping a trap with no escape.

The full chain for this part of the plan is therefore **T5 → T7 → T10**: the colour system has to be real before it can be cycled, the terminal has to exist before the escape hatch does. T1, T2, T3, T4, T6, T8 and T9 have no such ordering and can run in parallel with any of it.

## Plan is complete

No questions remain. T0 through T10 are all unblocked, with the ordering above. The one open craft question left in the whole plan is the text of the terminal's other commands, which was always left to the implementation run and is not a decision this audit needs from the user.

---

# Implementation record — 2026-09-27 04:19 +1000 (AUSEST)

**Run ended:** 2026-09-27 04:19 +1000 (AUS Eastern Standard Time), read from the machine clock at the end of the run. That is when the run stopped, not a claim that anything is finished in the product sense.

**Overall implementation status: Complete.** Every required, approved task shipped. T9 was skipped, as the plan itself marks it optional and never approved.

## Tasks

| Task | Outcome | Note |
|---|---|---|
| T0 | Done | This document now lives at `plans/easter-eggs-expansion-plan.md`, outside the folder the build empties. The copy in `docs/` was removed, so `git ls-files docs` lists build artefacts only. |
| T1 | Done | `PlayfulSquares.jsx`: a `detail === 0` click (keyboard or screen reader) runs the same tap-to-toss a pointer press does, and `preventDefault()` is off `Home` and `Space` while the four arrows keep it. The `aria-label` matches the keys now accepted. |
| T2 | Done | Documentation plus a regression suite, exactly as the re-scoped task said. `FooterLanding.jsx` is unchanged; `design/hero-art.md` records the landing band as a third "as requested" reduced-motion exemption. |
| T3 | Done | The docked top never calls `window.scrollTo` any more. Two presses release it only near the top of the page; further down they are a plain wobble. The `returning` phase and its listeners are gone, the `aria-label` says so, and `scripts/easter-spinningtop-test.mjs` is the first dedicated suite for the component. |
| T4 | Done | The live region is portalled to `document.body`, so it is no longer a descendant of the focused button, and `src/App.jsx` needed no change. The `ErrorBoundary` fallback is a `role="alert"`, moves focus, logs the error and shows a plain sentence instead of the raw message. |
| T5 | Done | The whole colour system is tokenised: `--paper, --surface, --ink, --muted, --line, --accent, --accent-soft, --border`. The hard-coded page background is gone, the Experience and Community bands are documented deliberate overrides, and `PaletteContext` no longer runs `applyPalette` at import time. |
| T6 | Done | The panel is back: `StylePanel.css` written from scratch, the four guard gaps in `useDebugUnlock.js` closed, all `localStorage` removed from the hook and both providers, `?v2`/`?hero=` precedence reversed, `.style-panel` registered in both selector lists, and the first-ever test for the physics hero. |
| T7 | Done | The terminal: `;` opens it, Escape, an outside click or leaving it closes it, `terminalCommands.js` exports `registerCommand` and `getCommands`, and the name `reset` is left to T10 as the record required. |
| T8 | Done | `package.json` chains all thirteen suites; `design/hero-art.md` describes the panel, the physics hero, the terminal, the refresh cycle and the play-square change, and its suite count is right. |
| T9 | **Skipped, not required** | Optional in the plan and never approved. `profile.links.syncs` is still defined in `src/data/content.js` and still rendered nowhere, exactly as the audit found it. |
| T10 | Done | The refresh cycle: a classic inline script in the head sets `data-palette` before the first paint, `sessionStorage` only and always in `try/catch`; position 0 is the cream `:root` design with no attribute; a deliberate pick in the panel stops the cycle for the tab; `reset` hands it back without changing the colour on screen. |

## Main changes and affected files

- Egg layer: `src/motion/PlayfulSquares.jsx`, `src/motion/SpinningTop.jsx`, `src/motion/CopyEmail.jsx`, `src/motion/CopyEmail.css`, `src/main.jsx`, `src/motion/RainbowBar.jsx`, `src/motion/PageCollapse.jsx`. `src/motion/FooterLanding.jsx` is unchanged by design.
- New components: `src/motion/Terminal.jsx`, `src/motion/Terminal.css`, `src/motion/terminalCommands.js`, `src/motion/paletteCycle.js`, `src/components/StylePanel.css`.
- Colour system: `src/index.css`, `src/data/palettes.js`, `src/context/PaletteContext.jsx`, `index.html`.
- Secret layer: `src/hooks/useDebugUnlock.js`, `src/components/StylePanel.jsx`, `src/context/MotionContext.jsx`, `src/context/VersionContext.jsx`, `src/motion/PhysicsHero.jsx`, `src/App.jsx`.
- Tests: `scripts/smoke-test.mjs`, `scripts/email-copy-test.mjs`, `scripts/easter-browser-check.mjs` (one selector), and seven new suites — `easter-landing-test.mjs`, `easter-spinningtop-test.mjs`, `easter-palette-test.mjs`, `easter-debugunlock-test.mjs`, `easter-physicshero-test.mjs`, `easter-terminal-test.mjs`, `easter-palette-cycle-test.mjs`.
- Docs and wiring: `design/hero-art.md`, `package.json`, and this document's move to `plans/`.

## Checks actually run

- All thirteen suites, one at a time from the repository root, `./node_modules/.bin/vite-node scripts/<name>.mjs`, each under a 180-second wall-clock timeout: **all thirteen PASS.** That is the six pre-existing suites plus the seven new ones, run together in one pass so the interactions between them are covered, not one area at a time.
- `scripts/smoke-test.mjs` three consecutive times: **PASS, PASS, PASS.** It was flaky at HEAD (below); it is now deterministic.
- `scripts/easter-debugunlock-test.mjs` and `scripts/easter-physicshero-test.mjs`, run twice more after their fixes: **PASS, PASS.**
- Build: `./node_modules/.bin/vite build` **PASS** (66 modules, 1.21s). The built `docs/index.html` confirms the inline palette script (line 63) runs before both stylesheet links (lines 99 and 139), so the refresh cycle cannot flash the previous theme. The built CSS carries the six `[data-palette]` blocks and the physics-hero rules.
- Bundle: `docs/assets/index-tuSVsckS.js` 354 KB (gzip 115 KB) and `docs/assets/index-mD5UeWBQ.css` 32 KB, against a 247 KB / 22 KB baseline. The increase is the accepted cost of Q1 Option C: `matter-js` now ships. Grep of the built JS: `motion/react` **0**, `localStorage` **0**, `turtle` **0**, `sessionStorage` **1**, `data-palette` **1**. The Q4 decision ("remember nothing") therefore holds in the shipped bundle, and the only storage is the tab-scoped palette cycle.
- `git ls-files docs` after the move: build artefacts only, no plan document.

## Failures found and fixed during the run

- **`scripts/smoke-test.mjs:386` was flaky at HEAD**, before any of this work: "Actual left-side pointer press steers right" failed on roughly one run in eight. The cause is unseeded `Math.random` in `createFlight` (`topPhysics.js:29-37`), which can leave the toy within a pixel or two of the hero's right clamp, where it rebounds on the next frame and finishes further left than it started. The assertion was made deterministic without changing any physics export.
- **`scripts/easter-debugunlock-test.mjs` exhausted the V8 heap** — "RangeError: Array buffer allocation failed", with no stack and no test output. Two causes: a real 2.1-second sleep inside `act()`, and a second full provider stack mounted alongside the first. Replaced with a fake clock, in the same style as `scripts/email-copy-test.mjs`, and with one stack instead of two. The suite now finishes in a second or two.
- **`scripts/easter-physicshero-test.mjs`** had three defects of its own: an arrow function installed as `Element.prototype.getBoundingClientRect`, so the measured element was always `undefined`; pointer work outside `act()`, so state updates were never committed before the next assertion read them; and frame-count assertions that assumed a paused loop recalls frames already in flight. All three are fixed, and the suite no longer asserts anything derived from invented geometry.
- **`scripts/easter-palette-test.mjs`** asserted an exact key set on `usePalette()`. The contract legitimately gained `isBase` and `BASE_PALETTE`, so the assertion was rewritten to require every key the panel consumes, plus the new behaviour, instead of an exact list.
- Workers left seven `scripts/tmp-*.mjs` probe files behind during this run. All were deleted; `git status` shows no temporary files.

## Checks not run, and why

- `npm test` and `npx vite build` both fail in this shell with `'"node"' is not recognized`. This is F15, recorded as a pre-existing environment problem before any of this work, and it is unchanged by it. Every suite was therefore run directly through `./node_modules/.bin/vite-node` and the build through `./node_modules/.bin/vite`, which is the same code path. **Confirming `npm test` on a normal shell is still outstanding.**
- `node scripts/easter-browser-check.mjs` needs a separately started Vite server and a manually launched Chromium or Edge on a debug port, neither available here. Its `.contact-email [role="status"]` selector was updated for the portalled live region, but the file is not in the `npm test` chain and could not be executed.
- No real browser, no real keyboard pass, no screen-reader pass, no reduced-motion pass. Everything about appearance, focus order, whether the rainbow steals the panel's arrow keys, whether the copy confirmation actually announces, and how the six themes look against the two dark bands is unverified by machine and needs a human with a browser.
- The physics hero has no preview history: it was unreachable since `1975451`, has now been switched on for the first time, and its stylesheet was written from scratch in this run. It needs a real browser before anyone relies on it.

## Decisions applied

No new question was asked in this run, and no existing question was re-asked or reinterpreted. Every decision came from the Decision records above and was applied as written:

- **Q1 Option C** — the panel, all three doors, and the physics hero, with `matter-js` shipped. Implemented, including the first test for the physics hero and the `?v2`/`?hero=` ordering fix.
- **Q2 Option C** — the whole colour system repaired, not a minimal patch. Implemented.
- **Q3 Option B** — the hidden terminal on `;`. Implemented.
- **Q4 Option A** — no `localStorage` anywhere. Implemented: the unlock lives in React state, and the built bundle contains zero occurrences of `localStorage`.
- **Q5 Option B** — the footer landing band unchanged and documented. Implemented.
- **Q6 Option A** — the Markdown Viewer demo left exactly as it is. Neither `public/markdown-viewer/index.html` nor `docs/markdown-viewer/index.html` was touched.
- **Q7, Q8, Q9, Q10** — implemented as the final Decision record specifies: one tab-scoped integer, no flag about the visitor, a deliberate pick wins, `reset` clears it without changing the current colour, and `reset` is registered exactly once from T10's side.

One judgement call worth naming, because it is visible and no record spelled it out: the physics hero ships with its own line, "Drag the tags. Throw them." That is a visible instruction, which the site's usual rule avoids. It was kept because it belongs to the component the Q1 answer chose to revive, it is inside a secret opt-in mode, and removing it would mean editing a component whose behaviour the new test now pins. It is written down here and in `design/hero-art.md` rather than left as a surprise.

## Git

HEAD is unchanged at `8000c0584fbe3da41ccb5040637f5f9845ff9596` ("only count stomps after scrolling back up, untrack .claude"). **None of this work is committed.** 42 paths differ from HEAD: the source and test files listed above, the rebuilt `docs/` output (the two old hashed assets deleted and two new ones added, which is normal for this repository), and the untracked `plans/` directory holding this document. Nothing was pushed anywhere.

---

# Decision record — 2026-09-27 07:58 +1000 (AUSEST)

**Answer source:** the user, in conversation, answering the one question left open by the implementation run. Explicit answer, not an inferred one.
**Still open after this record:** none.
**Status of the plan after this record:** unchanged from the implementation record below. No task is affected.

## Answer recorded

### V1 — Answer: **Option A** — keep the physics hero's own instruction line.

**Question as asked:** the physics hero (`src/motion/PhysicsHero.jsx`, the `?v2` / `?hero=physics` mode revived under Q1 Option C) renders the line "Drag the tags. Throw them." in its `.physics-hint` element. `design/hero-art.md` states the site's rule as "Visible hints, arrows, move icons, drag text, and tooltip instructions are removed", and all eight live easter eggs follow it. V1 asked whether this one line should stay, given that the hero is a secret mode reached only through a URL flag or the hidden panel's Hero row.

**The user's answer, in their own words:** "yeah just keep it".

**What this means in practice, recorded so it is not lost:**

- No code changes. The line is already in the component, already styled, and already covered by `scripts/easter-physicshero-test.mjs`, which asserts the hint is offered before anything is touched and retires after the first drag or shake.
- The line is a documented, deliberate exception to the no-visible-instructions rule, and it is scoped to one secret mode. Nothing anywhere else on the site gains an instruction.
- `design/hero-art.md` already says so in the physics-hero entry: its own "Drag the tags. Throw them." line is the one visible instruction on the site, and it lives inside that opt-in mode.
- If the line is ever removed later, remove the `.physics-hint` markup and its two assertions in `scripts/easter-physicshero-test.mjs` together. Nothing else depends on it.

**Affected tasks:** none. T6 and T7 are unaffected and stay as implemented.

**Not decided by this record:** anything about the unverified-by-machine work — the appearance of the six palette themes, the physics hero in a real browser, focus order, or the screen-reader behaviour of the copy confirmation. Those remain for a human with a browser, as recorded in the implementation record.

---

## Implementation record — 2026-09-27 08:05 +1000 (AUSEST)

**Run ended:** 2026-09-27 08:05:31 +10:00 (AUS Eastern Standard Time), read from the machine clock at the end of the run. That is when this run stopped, not a claim that the product is finished beyond what the earlier records already establish.

**Overall implementation status: Complete.** This was a verification run against an already-implemented plan. Every task in the plan is still in the state the previous record describes: T0 through T8 and T10 complete, T9 skipped as optional and never approved, no question open. **No source file needed changing.** Two small clean-ups were made, both recorded below.

## Tasks

| Task | Outcome | Note |
|---|---|---|
| T0 | Complete, re-verified | The document lives at `plans/easter-eggs-expansion-plan.md`. `git ls-files docs` lists build artefacts only. |
| T1–T8, T10 | Complete, re-verified | The thirteen suites pass, the build reproduces the same assets, and the bundle still holds the Q1 Option C, Q4 Option A and Q9 decisions. |
| T9 | **Skipped, not required** | Unchanged. Optional in the plan and never approved; `profile.links.syncs` is still defined in `src/data/content.js` and still rendered nowhere. |

## Main changes and affected files

- Deleted two leftover probe files that the previous record said had been removed: `scripts/tmp-repro.mjs` and `scripts/zz-probe-debugunlock.mjs`. Both were untracked, neither was referenced by any file in the repository, and both were worker's scratch scripts. No tracked file was touched.
- Corrected one inaccurate sentence in `design/hero-art.md` (see the documentation section below). That is the only content change of this run.
- `git status --porcelain` went from 42 entries to 40, both of them the deleted probes.

## Checks actually run

Every Node check was run through the guarded runner at `C:/Users/Tim/.pi/agent/extensions/subagent/guard-run.mjs` (180-second wall clock, 3072 MB) in one execution slot, sequentially.

- All thirteen suites, one at a time: `node node_modules/vite-node/vite-node.mjs scripts/<suite>.mjs` — **all thirteen PASS.** Eleven print a `PASS:` line; `easter-sound-test.mjs` and `easter-spinningtop-test.mjs` print a `... tests passed: ...` summary and exit 0 instead, and both were confirmed individually. This is the combined pass, so it covers the interactions between the panel, the terminal, the palette cycle and the eight original eggs in one run rather than area by area.
- `scripts/smoke-test.mjs` twice more, since the earlier run reported it as previously flaky: **PASS, PASS.**
- Build: `node node_modules/vite/bin/vite.js build` — **PASS**, 66 modules, 1.14 s. It reproduced the previous run's asset hashes exactly (`docs/assets/index-tuSVsckS.js`, `docs/assets/index-mD5UeWBQ.css`), which is the build being deterministic and `docs/` matching what was recorded.
- Built `docs/index.html`: the inline palette script is at line 61, the module script at 138 and the stylesheet at 139, so the refresh cycle still applies its theme before the first paint and cannot flash the previous colour.
- Bundle, `docs/assets/index-tuSVsckS.js`, 354.14 kB (114.77 kB gzipped), CSS 32.08 kB: `motion/react` **0**, `localStorage` **0**, `turtle` **0**, `matter-js` **1**, `sessionStorage` **1**, `data-palette` **1**. Q4 Option A therefore still holds in the shipped bundle, and the only storage is the tab-scoped cycle.

## Failure found and fixed during the run

- **`design/hero-art.md:30` said "ten Easter egg suites" and the chain holds eleven.** The `npm test` script has thirteen entries: the smoke test, the email-copy suite, and eleven `easter-*` suites. T8's acceptance criteria require that count to be accurate, so it is now "eleven Easter egg suites". Counted directly from `package.json` rather than assumed.

## Checks not run, and why

- `npm test` and `npm run build` still fail in this shell with `'"node"' is not recognized`, which is F15 and unchanged by this run. New evidence, however, that it is not a project fault: `npm exec -- node -e ...` fails the same way, and the `cmd.exe` npm spawns has no entry at all for the node directory in its `PATH`, while a direct `cmd /d /s /c` chain of the same shims (`node_modules\.bin\vite-node.cmd ... && ...`) works and finds node. So npm's own process launch is what loses the path on this machine, not this project's script line and not the `&&` chain. **Confirming `npm test` on a normal shell is still outstanding.** Every suite was therefore run directly through `vite-node`'s JavaScript entry point and the build through `vite`'s, which is the same code path npm would take.
- A harness note for whoever runs this next: the guarded runner will not launch a bare `node` on this machine — `Process.StartInfo` with `UseShellExecute = $false` cannot resolve it, and the guard reports only `guard-run: cleanup failure`. Passing the absolute path, `C:/Users/Tim/AppData/Local/hermes/node/node.exe`, works. This cost several minutes of the run and is not recorded anywhere else.
- `node scripts/easter-browser-check.mjs` still needs a separately started Vite server and a manually launched Chromium or Edge on a debug port. Unavailable here, and it is not in the `npm test` chain.
- No real browser, keyboard pass, screen-reader pass or reduced-motion pass. The appearance of the six themes, the physics hero, focus order and whether the copy confirmation announces are still unverified by machine and still need a human with a browser, exactly as the previous record said.

## Decisions applied

No question was asked, re-asked or reinterpreted in this run, and no new decision was made. Every answer already recorded was applied as written and re-verified through the checks above: Q1 Option C (`matter-js` ships, the panel and physics hero are back), Q2 Option C (every colour is a token), Q3 Option B (the terminal on `;`), Q4 Option A (no `localStorage` anywhere, confirmed by the bundle grep), Q5 Option B (the landing band documented, not gated), Q6 Option A (the Markdown Viewer demo untouched), Q7–Q10 as the final Decision records specify (one tab-scoped integer, a deliberate pick wins, `reset` returns the cycle without changing the colour on screen). The later V1 answer — keep the physics hero's "Drag the tags. Throw them." line — is unchanged and still in place; the physics-hero suite passes.

## Git

HEAD is unchanged at `8000c0584fbe3da41ccb5040637f5f9845ff9596` ("only count stomps after scrolling back up, untrack .claude"). **Nothing from this run is committed, and none of the earlier implementation work is committed either.** 40 paths differ from HEAD: the source, test and documentation files listed in the previous record, the rebuilt `docs/` output, the untracked `plans/` directory holding this document, and the seven new test files. Nothing was pushed anywhere.

## Documentation updates made in this run

- `design/hero-art.md`: the suite count in the `npm test` sentence, corrected from ten to eleven, which is the only way this run made the file wrong, and a dated `## Suite count correction record` section appended to the same file with `**Applied:** 2026-09-27 08:05:31 +10:00`.
- Nothing under `docs/` and no tracked-path or command list in `README.md` was made inaccurate by this run, and this record is the only other file written. No new documentation file and no log file was created.

---

## Implementation record — 2026-10-01 00:19 +1000 (AUSEST)

**Run ended:** 2026-10-01 00:19:18 +10:00 (AUS Eastern Standard Time), read from the machine clock at the end of the run.

**Overall implementation status: Complete, with T10 removed at the owner's request.** The site owner looked at the running site, did not like the refresh colour cycle, and asked for it to be taken out. That request has been carried out in full. Every other task keeps the state the earlier records describe. No question is open.

## What was removed, and what deliberately was not

Removed, in full:

- **The refresh cycle itself.** `index.html` no longer has the classic inline head script, so a page load never reads or writes storage and never advances a position. Every ordinary load now opens on the cream design.
- `src/motion/paletteCycle.js` and `scripts/easter-palette-cycle-test.mjs`, deleted. The first owned the two `sessionStorage` keys and registered the terminal's `reset` command; the second drove the cycle. Neither has another caller.
- The `reset` terminal command, which existed only to hand the cycle back (Q10). The terminal's own registry and every other command are untouched.
- The pinning in `src/context/PaletteContext.jsx`: `choose` is now a plain state change, the provider starts on the cream design instead of reading a stored id, and the theme is applied by a local `applyPalette` that sets or removes the `data-palette` attribute. The provider's public shape is unchanged — `palette`, `index`, `isBase`, `total`, `next`, `prev`, `setById`, `palettes` all behave as before.
- The `npm test` chain lost one entry and now holds twelve suites, ten of them Easter egg suites.

Kept, because the request was about the refresh behaviour and not about colour:

- **The six colour palettes and the design panel's Colours row.** Typing `design` and clicking a swatch still repaints the whole page. The themes live in `[data-palette="…"]` blocks in `src/index.css`, which are unchanged, so Q2 Option C still holds in full.
- One behavioural consequence, stated so it is a decision and not a surprise: with no cycle there is nothing to freeze, so a chosen palette now lasts for the current page view and **a reload returns the cream design**. That is the only sensible way back, and it replaces the `reset` command the owner could have used.

## Checks actually run

Every Node check ran through the guarded runner, one execution slot, sequentially. The runner needs the absolute path to `node.exe` on this machine, as recorded in the previous entry.

- All twelve suites in the updated chain: **all twelve PASS.** `easter-palette-test.mjs` and `easter-debugunlock-test.mjs` are the two that would have caught a half-finished removal, and both pass with the cycle gone.
- Build: `node node_modules/vite/bin/vite.js build` — **PASS**, 65 modules (one fewer than before, which is `paletteCycle.js`), 1.21 s. New assets `docs/assets/index-CK4OR3Ur.js` (352.90 kB, 114.32 kB gzipped, down from 354.14 kB) and `docs/assets/index-mD5UeWBQ.css` (32.08 kB, byte-identical to before, because the theme blocks were not touched).
- Built `docs/index.html`: **zero** occurrences of `data-palette` or `twjt.palette`. The pre-paint script is gone, so there is no pre-paint theme to disagree with.
- Bundle greps, `docs/assets/index-CK4OR3Ur.js`: `localStorage` **0**, `sessionStorage` **0** (was 1), `twjt.palette` **0**, `motion/react` **0**, `matter-js` **1**, `data-palette` **1**. **The site now writes nothing to any web storage at all**, which is a stricter version of the Q4 Option A position rather than a departure from it.
- `git ls-files docs` still lists build artefacts only; this document is still outside `docs/`.

## Checks not run, and why

- `npm test` and `npm run build` remain unrunnable on this machine for the F15 reason already characterised: npm's spawned `cmd.exe` has no node directory in its `PATH`. The suites were run through `vite-node`'s JavaScript entry point and the build through `vite`'s, which is npm's own code path.
- The browser check script still needs a separately started Vite server and a manually launched browser on a debug port. Not available here.
- **Still no real browser, keyboard, screen-reader or reduced-motion pass.** One thing the owner has now seen that no test can judge: how the six themes actually look against the dark Experience and blue Community bands. That remains as unverified as it was before, and the owner has asked for the refresh cycle to go rather than for a look at the themes — if they want the themes themselves gone too, that is a separate request.

## Decisions applied

No new question was asked and no existing question was reinterpreted. This run **narrows Q9 and withdraws the mechanism behind Q10**, on the owner's explicit instruction and nothing else:

- **Q9** — the refresh-cycling palette is removed. The mechanism the Q9 answer specified no longer exists, so no `sessionStorage` key, no counter and no `data-palette` write on load.
- **Q10** — its answer (a deliberate pick wins, plus a `reset` command) had no meaning left once the cycle was gone, so `reset` is removed with it. Nothing about the panel's own behaviour is changed by this beyond the pick no longer surviving a reload.
- **Q1 Option C, Q2 Option C, Q3 Option B, Q4 Option A, Q5 Option B, Q6 Option A, V1** — all unchanged and still implemented. Q4 is if anything better served: the previous record had to say "no `localStorage`, but `sessionStorage` for the cycle"; now there is no storage at all.

## Git

HEAD is unchanged at `8000c0584fbe3da41ccb5040637f5f9845ff9596`. **Nothing is committed and nothing was pushed**, here or in any earlier run. 37 paths differ from HEAD: the earlier implementation work, this removal, the rebuilt `docs/` output (the previous run's `index-tuSVsckS.js` replaced by `index-CK4OR3Ur.js`, which is normal for this repository), and the untracked `plans/` directory holding this document.

## Documentation updates made in this run

- `design/hero-art.md`: the paragraph describing the cycle was replaced with one describing what colour now does (chosen in the panel, lasting until a reload), the design-panel paragraph no longer claims an exception to "writes nothing to storage", the `npm test` sentence is back to ten Easter egg suites, and the dated suite-count record from the previous run was extended with this removal rather than replaced.
- Nothing under `docs/`, and no tracked-path or command list in `README.md`, was made inaccurate by this run. This record is the only other file written.
