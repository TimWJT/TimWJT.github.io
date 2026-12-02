# Audit report: personal website (timwjt)

- Auditor: Grok 4.7
- Date: Thursday 12 November 2026
- Time: 3:23 AM Australia/Sydney (UTC+11)
- Kind: read-only code audit. No application code was changed.
- Scope: `src/`, `scripts/`, `public/`, `index.html`, `package.json`, `package-lock.json` (names and versions only), `vite.config.js`, `README.md`. `plans/` and `docs/` were opened only to check a finding. `node_modules/`, `dist/`, and `.git` were not audited. `Web Development/TimWJT` was not audited.
- Method: files were read and searched. The minified markdown viewer was sliced locally to locate strings; those strings were then checked against line numbers in `public/markdown-viewer/index.html`. The already-built file `docs/assets/index-CbP-_Lke.js` was searched for Matter.js identifiers. npm install, the test suite, Vite, a browser, and npm audit were not run. No application file was edited.

## Summary

The published page is the tree under `src/main.jsx` → `src/App.jsx`. React renders fixed copy as text. The hidden terminal looks up a fixed command name and prints strings. It does not evaluate input. The only HTML sink fed by document content is the separate markdown viewer, and that path assigns `innerHTML` only after DOMPurify.

Nothing in normal use of the portfolio rises to script execution or account theft. Six limited issues are recorded: the terminal biography does not match the About section, Google Fonts is contacted on every visit, the web manifest theme is the dark palette, the page-stomp easter egg has no pieces to move when the physics hero is on, Matter.js is in the default script, and the hosted markdown viewer keeps the opened document in `localStorage`. Three notes record intentional reduced-motion exemptions, an unmounted older component tree, and the lack of a test around the viewer's HTML sink.

## Owner request (not implemented)

Tim asked for the scroll-up reconstruction after the stomp to feel a little different and slower than the fall. This audit did not change any code.

Current values in `src/motion/PageCollapse.jsx`:

- The fall/stomp duration is 1100ms. That is the `duration` passed to `piece.animate()` inside `collapse()`, at line 157.
- The rebuild uses `RISE_MS = 750` (line 18) and `RISE_STAGGER_MS = 360` (line 19). The comment at lines 14–17 says the stagger is shared across however many pieces fell, so a long page is no slower than a short one.
- A piece caught mid-fall is rewound with `REWIND_RATE = 1.8` (line 21), which plays the existing fall backwards faster than realtime.

A later agent should treat the exact new duration as still open. The request is "a little slower" and a little different from the fall, not a specified millisecond value.

## Finding counts

| Severity | Count |
| --- | --- |
| Critical | 0 |
| High | 0 |
| Medium | 0 |
| Low | 6 |
| Note | 3 |

Critical = script execution or account/data theft in normal use. High = serious security or correctness with a plausible path. Medium = real bug or hardening gap. Low = limited impact. Note = observation, not a defect.

## Findings

### [L1] Terminal biography does not match the About section

- Severity: Low
- Category: Correctness
- Confidence: High
- Location: `src/motion/terminalCommands.js:49`, `src/App.jsx:107`, `src/data/content.js:57`
- Evidence: `about` is registered with help text "Who Tim is, in his own words from the About section." The comment at lines 51–52 says the command prints "the same three paragraphs the About section renders," and `run` returns `about.paragraphs` from `src/data/content.js`. `src/App.jsx` imports `profile, education, experience, projects, leadership, skills` and does not import `about`. The visible About copy is hardcoded on line 107 and is two different paragraphs, starting "I’m Tim, a computing student based in Sydney." The content-file paragraphs start "Penultimate-year Bachelor of Advanced Computing student" and include the NZ-citizen sentence, the Godot/Optuna paragraph, and the "54 executives and 5,000+ members" paragraph. `scripts/easter-terminal-test.mjs:210` asserts that the command includes `about.paragraphs[0]` and labels that "site copy verbatim," so the suite locks the command to the content file rather than to the rendered section.
- Impact: A visitor who opens the terminal with `;` and runs `about` reads a different biography from the one on the page. Later edits to either copy can drift further without a failing test.
- Suggested direction: Pick one source for the About paragraphs and have both the page and the command read it. Point the existing assertion at that shared source.
- Verify: Compare `about.paragraphs` in `src/data/content.js:57-62` with the two `<p>` strings inside `About()` at `src/App.jsx:107`. Confirm `App.jsx` line 2 does not import `about`.

### [L2] Every page view requests Google Fonts

- Severity: Low
- Category: Privacy
- Confidence: High
- Location: `index.html:40`
- Evidence: The document head preconnects to `https://fonts.googleapis.com` and `https://fonts.gstatic.com` (lines 40–41) and loads a render-blocking stylesheet (lines 42–44) for DM Sans, Manrope, and Instrument Serif. `src/index.css:26` and `:39-40` name those families, with Arial and Georgia as fallbacks. Searches of `src/` and `index.html` found no analytics, tag manager, or other third-party script. Links in `src/data/content.js` are ordinary navigation targets, not embeds.
- Impact: A first-party page load also contacts Google. The browser sends the connection metadata for that request, including the site origin under the default referrer policy. The stylesheet blocks first paint until it returns or fails. No page content is posted to an analytics endpoint.
- Suggested direction: Self-host the three families, or accept the request and keep the existing fallbacks.
- Verify: Open `index.html:40-44`. Search `src/` for `gtag`, `analytics`, and `fetch(`. The only `fetch` in application code found by this audit is the dev-only CDP client in `scripts/easter-browser-check.mjs`.

### [L3] Manifest theme color is the dark palette

- Severity: Low
- Category: Correctness
- Confidence: High
- Location: `public/site.webmanifest:7`, `index.html:14`, `src/index.css:31`
- Evidence: `index.html:14` sets `theme-color` to `#f5f4ed`. `src/index.css:31` sets the default `--paper` to `#f5f4ed`. `public/site.webmanifest:7-8` sets both `background_color` and `theme_color` to `#0a0a0c`. That value is the moonlit palette's `--paper` at `src/index.css:52`, not the default cream page. `index.html:39` links this manifest.
- Impact: A browser that paints the toolbar or install splash from the manifest uses a near-black chrome on a cream page. The in-page meta tag and the manifest disagree.
- Suggested direction: Make the manifest colors match the default cream tokens, or document that the manifest intentionally uses moonlit.
- Verify: Read the three locations above. `#0a0a0c` appears as moonlit `--paper` and as the manifest colors; the default page token is `#f5f4ed`.

### [L4] The page stomp has no pieces when the physics hero is on

- Severity: Low
- Category: Correctness
- Confidence: High
- Location: `src/App.jsx:184`, `src/motion/PhysicsHero.jsx:263`, `src/motion/PageCollapse.jsx:237`
- Evidence: `Site` sets `physics` from `version === 'physics'` and, in that mode, omits `id="top"` on the page wrapper (`src/App.jsx:184-188`). The comment there says `PageCollapse` is remounted so its effect runs against the current `#top`. `usePageCollapse` always does `installPageCollapse(document.getElementById('top'))` (`PageCollapse.jsx:237`). Both the static and live physics heroes put `id="top"` on their own `<section>` (`PhysicsHero.jsx:256` and `:263`). `selectPieces` only queries inside that root (`PageCollapse.jsx:33`). The physics section contains no `[data-collapse-piece]` and does not contain `.footer-landing .landing-tile`. Those markers live on the work, about, experience, community, and contact markup, which stay outside the section. `collapse()` then hits `if (!pieces.length) { reset(); return; }` at line 136. The default version is `classic` (`src/context/VersionContext.jsx:21` and `:31`), so this is the `?v2`, `?hero=physics`, or design-panel path.
- Impact: In physics mode the backslash shortcut and the bottom-of-page gesture still install window listeners, then clear themselves because nothing inside `#top` qualifies. The rest of the page does not fall. Classic mode, where `#top` wraps the page, is unaffected.
- Suggested direction: Give the physics mode a root that still contains the marked pieces, or skip installing the gesture when the hero section is `#top`.
- Verify: With `version === 'physics'`, confirm a single `#top` and that it is the physics `<section>`. Confirm `querySelectorAll('[data-collapse-piece], .footer-landing .landing-tile')` from that section is empty. Classic mode keeps `id="top"` on the wrapper at `App.jsx:188`.

### [L5] Matter.js is in the script every visitor downloads

- Severity: Low
- Category: Performance
- Confidence: High
- Location: `src/motion/PhysicsHero.jsx:2`, `src/App.jsx:12`, `docs/assets/index-CbP-_Lke.js`
- Evidence: `App.jsx:12` statically imports `PhysicsHero`, and `PhysicsHero.jsx:2` statically imports `matter-js`. There is no dynamic `import()`. The committed GitHub Pages script `docs/assets/index-CbP-_Lke.js` (353,937 bytes) contains the identifiers `matter-js`, `velocityIterations`, `MouseConstraint`, and `chamfer`. The simulation itself is gated: `useState(prefersReducedMotion)` plus `if (reduced) return` at `PhysicsHero.jsx:68` skips the engine under reduced motion, and `VersionContext` starts on `classic`, so the default hero never calls `Runner.run`. When the engine does start, `SETTLE_MS` is 14,000 (line 23) and `pause()` stops the runner (lines 190–194 and 209). Cleanup removes the Matter listeners, cancels the frame, and calls `Engine.clear` (lines 220–234).
- Impact: The default classic visit downloads and parses Matter.js even though no physics world is created. This is extra bytes on the main chunk, not an always-on animation loop.
- Suggested direction: Load `PhysicsHero` only after the version is `physics`.
- Verify: Confirm the static imports at the two source lines. Search `docs/assets/index-CbP-_Lke.js` for `velocityIterations`. Confirm `readInitial` in `VersionContext.jsx` returns `'classic'` when the query string has neither `hero` nor `v2`.

### [L6] The hosted markdown viewer stores the opened document

- Severity: Low
- Category: Privacy
- Confidence: High
- Location: `public/markdown-viewer/index.html:330`, `public/markdown-viewer/index.html:83`
- Evidence: Line 330 is one minified application script. It defines `He.get` / `He.set` with `localStorage.getItem("mdv."+e)` and `localStorage.setItem`. After a render it executes `!(ht&&K.path)&&e.length<9e5&&(He.set("lastText",e),He.set("lastName",K.name))`. `ht` is `!!window.__TAURI_INTERNALS__`, so on the public site that condition is true for any document under 900,000 characters. The non-Tauri startup path then does `He.get("lastText",null)` and, when a value exists, renders it again. The empty state at line 83 says the file stays on the machine and that nothing is uploaded. The same line 330 renders with `T.doc.innerHTML=Ra.sanitize(t,{ADD_ATTR:["target","id"]})` after `be.parse`. This finding is the storage, not that sanitizer. The same origin is `https://timwjt.github.io/`.
- Impact: A markdown file opened or pasted in the hosted viewer is written into origin storage and shown again on a later visit. That is local persistence, not an upload. Any later script on this origin can read `mdv.lastText`. The portfolio pages do not read that key.
- Suggested direction: On the hosted page, keep the document in memory only, or say in the empty state that the last file is kept in this browser.
- Verify: Search `public/markdown-viewer/index.html` for `He.set("lastText"` and `localStorage.setItem("mdv."`. Confirm the restore `He.get("lastText"` sits in the branch that runs when `ht` is false.

### [N1] Several motion effects are specified to ignore reduced motion

- Severity: Note
- Category: Accessibility
- Confidence: High
- Location: `src/motion/PageCollapse.css:9`, `src/motion/RainbowBar.css:67`, `scripts/easter-landing-test.mjs:1`, `scripts/easter-spinningtop-test.mjs:21`
- Evidence: `PageCollapse.css:9-10` says the stomp is intentionally available under reduced motion and that Web Animations stay independent of the CSS `animation: none` reset at `src/index.css:1216`. `installPageCollapse` never reads `prefers-reduced-motion`; `scripts/easter-collapse-test.mjs:533-538` asserts that no motion-preference subscription is installed, and `scripts/easter-browser-check.mjs:244-252` expects the scroll gesture and the backslash key to collapse while reduced motion is emulated. `RainbowBar.css:67-82` re-enables the held-arrow sweep with `!important` under `prefers-reduced-motion: reduce`. `easter-landing-test.mjs:1-3` says the footer band is not gated and that the suite fails if a later change gates it. `easter-spinningtop-test.mjs:21` says the toy no longer asks about motion. The classic hero scroll (`App.jsx:33-70`), the squares (`PlayfulSquares.jsx:28` and `:66`), the touch word (`TouchWord.jsx:10` and `:40`), and the physics hero (`PhysicsHero.jsx:25-28` and `:254`) do consult the preference.
- Impact: A visitor who has asked the OS for reduced motion still gets the page stomp, the footer landing squash, the rainbow sweep while an arrow is held, and the spinning-top animation. That matches the comments and the tests. It is recorded so a later change does not treat it as an accidental omission.
- Suggested direction: Leave the exemptions unless the owner wants them revisited. A change that gates them will fail the suites named above.
- Verify: Read the comments and the assertions cited. Confirm `PageCollapse.jsx` has no `matchMedia` call.

### [N2] An older component tree is not what the site renders

- Severity: Note
- Category: Maintainability
- Confidence: High
- Location: `src/main.jsx:73`, `src/App.jsx:1`
- Evidence: `index.html` loads `/src/main.jsx`, and `main.jsx` renders `App`. `App.jsx` builds the page inline and imports `StylePanel` plus the motion modules it actually mounts (`SpinningTop`, `FooterLanding`, `TouchWord`, `PlayfulSquares`, `NameLetters`, `PageCollapse`, `RainbowBar`, `CopyEmail`, `Terminal`, `PhysicsHero`). `src/components/Hero.jsx`, `Nav.jsx`, `Projects.jsx`, `About.jsx`, `Contact.jsx`, `Experience.jsx`, and `Leadership.jsx` are not imported by `App.jsx` or `main.jsx`. Those files, plus `MotionLayer.jsx`, `AmbientLattice.jsx`, `CursorGlow.jsx`, `FilmGrain.jsx`, `MagneticLink.jsx`, `SmartLink.jsx`, `TiltCard.jsx`, `ProjectCard.jsx`, `HeroCopy.jsx`, `HeroTitle.jsx`, `SplitHeading.jsx`, `SectionHeader.jsx`, `ScrollRail.jsx`, and `ScrollProgress.jsx`, are the modules that import `motion/react`. `AmbientLattice.jsx:117` schedules the next frame at the end of every `step()`, and `MotionLayer.jsx` is the only importer of that component. `package-lock.json` still locks `motion` at 12.42.2.
- Impact: Editing the unused components does not change the published page. The continuous lattice loop is not mounted. `motion` is installed and locked, and the live import graph does not pull it into `App.jsx`.
- Suggested direction: Keep treating `App.jsx` as the page. If the unused files are historical, a later cleanup can remove them and the unused dependency together.
- Verify: From `src/main.jsx` and `src/App.jsx`, follow imports. Search for `from 'motion/react'` and confirm each hit is outside that graph.

### [N3] The markdown viewer's HTML sink is outside npm test

- Severity: Note
- Category: Testing
- Confidence: High
- Location: `package.json:10`, `public/markdown-viewer/index.html:330`
- Evidence: `npm test` runs the twelve `vite-node` scripts listed in `package.json:10`. None import or load `public/markdown-viewer/`. The viewer's document render on line 330 is `let t=be.parse(D0(e));T.doc.innerHTML=Ra.sanitize(t,{ADD_ATTR:["target","id"]})`. The same script later assigns mermaid SVG with `c.innerHTML=l` after `securityLevel:"strict"`. `public/markdown-viewer/` and `docs/markdown-viewer/` contain `index.html` and `sample.md` only, so the relative `mermaid.js` load has no file beside the page and the `catch` returns. Removing the `Ra.sanitize` call would not fail `npm test`.
- Impact: The one content-to-HTML path on the origin is untested by this repo's suite. The mermaid assignment is present and currently unreachable because the library file is not published.
- Suggested direction: If the viewer stays on this origin, add a fixture that asserts hostile markup is absent after `Qd`, and keep mermaid's SVG on the same sanitizer if `mermaid.js` is ever added.
- Verify: Read the `test` script in `package.json`. List `public/markdown-viewer/`. Search line 330 for `Ra.sanitize` and `c.innerHTML=l`.

## What looks solid

The portfolio does not build HTML from visitor input. A search of `src/` found no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, or `javascript:` URLs. Project, résumé, and profile links are constants in `src/data/content.js` or `mailto:` / hash links. `External` at `src/App.jsx:20` sets `target="_blank"` and `rel="noreferrer"`. `?hero=` is accepted only when it is `classic` or `physics` (`VersionContext.jsx:25-26`). `?design` is a flag, not a URL (`useDebugUnlock.js:23-30`).

The terminal (`src/motion/Terminal.jsx:71`) resolves a command with an equality check on the lowercased name and renders each line as a React text child (lines 167–172). Unknown commands and thrown errors are printed as text (lines 72–84). Output is capped at 120 blocks (line 9). The keydown listener is removed (line 119).

Email copy writes `profile.email` to the clipboard from a button (`CopyEmail.jsx:80-100`) and does not send it anywhere. The address is already public in `content.js:10`, the JSON-LD at `index.html:54`, and the noscript block at `index.html:89`. The résumé is the same-origin file `public/Tim_Wang_Resume.pdf`, joined as `` `${import.meta.env.BASE_URL}${profile.resume}` `` (`App.jsx:19`).

The markdown viewer parses with `be.setOptions({gfm:!0,breaks:!1,async:!1})` and assigns HTML only after DOMPurify. The bundle contains `t.version="3.4.14"` beside the DOMPurify factory, `Gh="11.12.0"` for highlight.js, and `i0="0.13.5"` for KaTeX. KaTeX output on the same line is passed through `Ra.sanitize` with the HTML and MathML profiles before `innerHTML`. `https?` links then get `target="_blank"` and `rel="noopener noreferrer"`. `?file=` is read only inside the `ht` (Tauri) branch, so the public site does not fetch a query-string path.

Keyboard and focus on the live page are largely real controls. The skip link is an `<a href="#main">` (`App.jsx:188`) shown on focus (`src/index.css:198-210`). The menu button is a `<button>` with `aria-expanded` and `aria-controls`. Below 640px the closed menu is `display: none` (`src/index.css:1026-1038`), so those links leave the tab order. The squares are `role="button"` with `tabIndex="0"` (`PlayfulSquares.jsx:266`). Name letters and the spinning top are `<button>` elements. Focus-visible outlines are set at `src/index.css:142`. The terminal is a labelled dialog, restores focus on close, and unlocks `body` overflow (`Terminal.jsx:122-131` and `:158-162`).

Live listeners found in the mounted tree are removed in effect cleanups (`PageCollapse.jsx:233`, `SpinningTop.jsx:249-258`, `FooterLanding.jsx:88-92`, `PlayfulSquares.jsx:250-260`, `RainbowBar.jsx:57-62`, `TouchWord.jsx:65-69`, `PhysicsHero.jsx:220-234`). Frame loops in the mounted tree run while something is moving, or for the physics hero until the 14-second settle, rather than for the whole visit. `src/main.jsx:48-64` keeps thrown render errors off the page and moves focus to a generic alert.

`vite.config.js` sets `base: '/'` and `build.outDir: 'docs'`, which matches a user site at `https://timwjt.github.io/`. The committed `docs/index.html:83-84` loads `/assets/index-CbP-_Lke.js` and `/assets/index-mD5UeWBQ.css`. `public/.nojekyll` is present so GitHub Pages will not run Jekyll over the published files. `public/favicon.svg`, `public/og-image.png`, `public/Tim_Wang_Resume.pdf`, and `public/markdown-viewer/index.html` are the assets the page links.

Direct dependencies in `package.json`, and the versions locked in `package-lock.json` (`lockfileVersion` 3), are:

| Package | Requested | Locked |
| --- | --- | --- |
| matter-js | ^0.20.0 | 0.20.0 |
| motion | ^12.23.12 | 12.42.2 |
| react | ^19.1.1 | 19.2.7 |
| react-dom | ^19.1.1 | 19.2.7 |
| @vitejs/plugin-react (dev) | ^5.0.2 | 5.2.0 |
| jsdom (dev) | ^25.0.1 | 25.0.1 |
| vite (dev) | ^7.1.3 | 7.3.6 |
| vite-node (dev) | ^3.2.4 | 3.2.4 |

Each of those lockfile entries has an `integrity` hash. npm audit was not run.

`npm test` covers, from the script headers and their closing assertions: smoke rendering of `App` (sections, anchors, archive, mobile menu, square keyboard, email button, error-boundary text); name-letter fonts and reduced-motion styles; collapse gesture math, viewport selection, keyboard guards, rewind/rebuild, and listener cleanup; wood-click synthesis; rainbow keyboard guards and the reduced-motion CSS exception; email clipboard success, denial, fallback, and the live region; footer landing under both motion preferences; spinning-top deployment, Escape, and idle frames; palette tokens with no storage; the design-panel unlock and `?design`; the physics hero's single Matter loop, cleanup, and static reduced-motion fallback; the terminal's semicolon guards, registry, and text output. `scripts/easter-browser-check.mjs` is a CDP driver and is not part of `npm test`.

## Not verified

The test suite, Vite, and a browser were not run. Nothing here is a visual or device check of gesture feel, focus order, or color contrast. `npm audit` was not run, and transitive packages were not reviewed one by one.

`node_modules/` and `.git` exist and were not audited. `dist/` exists and contains `assets/`, `favicon.svg`, and `index.html`; it was not compared with `docs/`. `docs/` was used only for the published script path, the Matter.js identifier check, and the markdown-viewer file list. `plans/` were not treated as current behavior. The DOMPurify, marked, highlight.js, and KaTeX bundles were read as shipped source, not executed against hostile fixtures. `Web Development/TimWJT` was not opened.

## Files reviewed

`index.html`, `package.json`, `package-lock.json` (direct packages), `vite.config.js`, `README.md`, `public/site.webmanifest`, `public/robots.txt`, `public/sitemap.xml`, `public/markdown-viewer/index.html` (structure, and the security and storage strings on the minified script), `public/markdown-viewer/sample.md` (opening), `docs/index.html` (head and script tags), `docs/assets/index-CbP-_Lke.js` (identifier search only).

Source: `src/main.jsx`, `src/App.jsx`, `src/index.css` (skip link, nav, reduced-motion, theme tokens), `src/data/content.js`, `src/context/VersionContext.jsx`, `src/context/MotionContext.jsx`, `src/context/PaletteContext.jsx`, `src/hooks/useDebugUnlock.js`, `src/components/StylePanel.jsx` (through the unlock return), `src/motion/PageCollapse.jsx`, `src/motion/PageCollapse.css`, `src/motion/collapseGesture.js`, `src/motion/Terminal.jsx`, `src/motion/terminalCommands.js`, `src/motion/CopyEmail.jsx`, `src/motion/PhysicsHero.jsx`, `src/motion/SpinningTop.jsx`, `src/motion/FooterLanding.jsx`, `src/motion/RainbowBar.jsx`, `src/motion/RainbowBar.css`, `src/motion/PlayfulSquares.jsx`, `src/motion/TouchWord.jsx`, `src/motion/NameLetters.jsx`, `src/motion/woodClick.js`, `src/motion/SmartLink.jsx`, `src/motion/MagneticLink.jsx`, `src/motion/AmbientLattice.jsx` (loop only), `src/motion/MotionLayer.jsx` (imports).

Scripts: `package.json` test list, plus the imports and closing assertions of `scripts/smoke-test.mjs`, `scripts/easter-letters-test.mjs`, `scripts/easter-collapse-test.mjs`, `scripts/easter-sound-test.mjs`, `scripts/easter-rainbow-test.mjs`, `scripts/email-copy-test.mjs`, `scripts/easter-landing-test.mjs`, `scripts/easter-spinningtop-test.mjs`, `scripts/easter-palette-test.mjs`, `scripts/easter-debugunlock-test.mjs`, `scripts/easter-physicshero-test.mjs`, `scripts/easter-terminal-test.mjs`, and the reduced-motion checks in `scripts/easter-browser-check.mjs`.
