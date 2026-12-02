# Performance report: personal website (lag check)

- Date: 2 December 2026
- Checked by: Claude (Opus 5.5)
- What was tested: the local build in `docs/` (built 2 Dec 17:40, includes the uncommitted work) served with `vite preview`, and the live site at https://timwjt.github.io/ (last deployed 5 Oct 2026).
- How: headless Chrome on this PC driven over the DevTools protocol, viewport 1440×900 at 1.5× pixel ratio. Each phase recorded frame times, main-thread busy time and a CPU profile. Then repeated with Chrome's 4× CPU slowdown to stand in for a weaker laptop or phone. Script: `perf.mjs` (scratchpad, not kept in the repo).
- No application code was changed.

## In short

- **One real lag source: the koi pond.** While it is on screen it redraws about 6,200 single-pixel rectangles every frame, at whatever rate the screen refreshes (165 times a second on this PC). That uses about a quarter of the main thread on this fast PC, and almost all of it (88%) on a 4× slower CPU.
- **Everything else is light.** The top of the page, the hero and scrolling past the other sections barely register.
- **The live site has no lag issue today.** It is the October build, which has no koi pond. The problem arrives when the current local work is deployed.
- **Load speed is fine.** Live site first paint was 160 ms on a cold load. Google Fonts blocks the first paint, but only briefly.

## Measurements

Main-thread script time is out of the length of each phase (4 s, or 5 s for the scroll).

| Phase | CPU | Frames/sec | Slowest frame | Script time | Share of main thread |
| --- | --- | --- | --- | --- | --- |
| Idle at top (hero) | normal | 164 | 12 ms | 13 ms / 4 s | <1% |
| Scroll the whole page | normal | 165 | 12 ms | 829 ms / 5 s | 17% |
| Idle with koi pond in view | normal | 165 | 9 ms | 963 ms / 4 s | 24% |
| Idle at the bottom (pond still in view) | normal | 165 | 6 ms | 879 ms / 4 s | 22% |
| Idle at top (hero) | 4× slower | 163 | 12 ms | 33 ms / 4 s | 1% |
| Scroll the whole page | 4× slower | 140 | 18 ms | 2,621 ms / 5 s | 52% |
| Idle with koi pond in view | 4× slower | 138 | 12 ms | 3,518 ms / 4 s | 88% |
| Idle at the bottom | 4× slower | 129 | 24 ms | 3,499 ms / 4 s | 87% |

Where that time goes (CPU profile, pond in view, normal CPU): `fillRect` 407 ms, `drawImage` 320 ms, then the pond's own drawing and simulation functions (minified `B0`, `es`, `dt`, `L0`, about 40–60 ms each). Nothing outside the pond shows up in the top eight.

Draw calls counted per frame with the pond in view: **6,228 `fillRect`, 15 `drawImage`, 254 `fillStyle` changes**, at 165 frames per second. That is roughly a million canvas calls a second.

Frames stayed smooth here because this PC is fast (22 threads, 165 Hz screen). The 88% figure is the warning: on a slower laptop, a phone, or a laptop on battery saver, the pond will use all the main thread it can get. Then scrolling, clicks and the other easter eggs near the bottom of the page stutter, and the fan and battery take the hit. The 4× setting slows the CPU only, not the graphics chip, so a real phone could be worse.

## Why the pond is expensive

The drawing loop is `tick` → `drawPondFrame` in `src/motion/KoiPond.jsx:1082`.

1. **No frame cap.** `tick` (`KoiPond.jsx:1222`) runs on every `requestAnimationFrame`, so the pond does 2.75× more work on a 165 Hz screen than on a 60 Hz one. Low-resolution pixel art does not need more than 30 frames a second.
2. **Pixels are drawn one rectangle at a time.** `drawPixelDisc` (`KoiPond.jsx:300`), `drawPixelCircle` (`:315`, eight 1×1 rectangles per point, used for every ripple) and `drawPixelLine` (`:342`) call `fillRect` per pixel. Each koi body, its spots (`:700–739`), fins and shadow are rebuilt from those every frame.
3. **Lots of colour switches.** 254 `fillStyle` changes a frame, many building `rgba(...)` strings with `toFixed`, which also makes garbage for the collector.

Good things already in place: the loop stops when the pond is off screen (IntersectionObserver, `:1290`) or the tab is hidden (`:1415`), the background and lily pads are baked into sprites and only repainted during theme changes (`:1203`), and the canvas is a small 146×40-ish grid scaled up.

## Fixes, in order of payoff

1. **Cap the pond at 30 fps.** In `tick`, skip drawing when less than ~33 ms has passed since the last drawn frame (keep stepping the simulation with the real `dt`). Expected cut: about 5× less work on a 165 Hz screen, 2× on 60 Hz. A few lines, no visual change for pixel art.
2. **Draw into a pixel buffer instead of rectangles.** Write pixels into one `Uint32Array` over an `ImageData` of the pond grid and `putImageData` once per frame, or cache each koi's body and spots as a sprite and only rebuild when its shape changes enough. This removes most of the 6,200 calls.
3. **Pre-build colour strings.** Make the `rgba(...)` strings once per theme change (like `blendTheme` already does for some colours) instead of every frame.
4. **Optional: lower the pond's work when the visitor isn't touching it**, for example 15 fps after a few seconds without the pointer over it.

Smaller items, not causing lag today:

- **Google Fonts blocks first paint** (`index.html`, the `fonts.googleapis.com` stylesheet). Cold load on the live site: 114 ms for that file, first paint at 160 ms. Self-hosting the three fonts would remove the extra connection. Already listed in `AUDIT-REPORT.md`.
- **The sticky header uses `backdrop-filter: blur(12px)`** (`src/index.css:223`). It re-blurs what scrolls under it each frame. It did not show up here, but it is the first thing to try turning off if a phone feels sluggish while scrolling.
- **The rainbow bar** (`src/motion/RainbowBar.css`) has blur, blend and hue filters but is paused unless active, so it costs nothing at rest.

## Follow-up: after the pond fix (same day)

Another agent rewrote the pond drawing. It is now a 30 fps cap (60 fps while dragging) plus software drawing into one pixel buffer, sent to the canvas with a single `putImageData` per frame (`src/motion/KoiPond.jsx:23-26`, `:1712`, `:1863`). Same test, same build settings:

| Phase | Before | After |
| --- | --- | --- |
| Pond in view, normal CPU | 963 ms script / 4 s (24%) | 78 ms / 4 s (2%) |
| Pond in view, 4× slower CPU | 3,518 ms / 4 s (88%) | 290 ms / 4 s (7%) |
| Whole-page scroll, 4× slower CPU | 2,621 ms / 5 s | 477 ms / 5 s |
| Canvas calls per frame | 6,228 `fillRect`, 15 `drawImage` | 0 `fillRect`, 0 `drawImage`, 1 `putImageData` |

`npm test` passes, `npm run build` gives the same output files, no console errors while dragging and feeding, and a screenshot of the calm theme looks right (koi, pads, pebbles, ripples). The fix works.

Not checked: the night, rain, autumn, winter and sakura themes after the rewrite (they only appear after the pond has run for a while), and a side-by-side against the old look, because the old `KoiPond.jsx` was never committed. Small notes: if `createImageData` ever fails the pond silently draws nothing (`KoiPond.jsx:1840-1843`, `:1636`). The pond files (`KoiPond.jsx`, `koiSim.js`, `pondAudio.js`, `KoiPond.css`, `scripts/koi-pond-test.mjs`) are still untracked in git.

## Limits of this check

- Measured on one fast Windows PC in headless Chrome. No real phone, Safari or Firefox was tested.
- The 4× CPU slowdown is a stand-in, not a real slow device; it does not slow the graphics side.
- The in-app browser pane showed ~12 fps at the bottom of the page, but the pane was hidden at the time, which throttles pages, so those numbers were thrown out.
- The physics hero (`?hero=physics`), the stomp collapse, the spinning top and the terminal were not exercised; only the default page at rest and while scrolling.

## How to re-run

A preview config was added to the workspace `Coding/.claude/launch.json` as `personal-website-build` (serves `docs/` on port 17332 via `npm run preview`). Build first with `npm run build`, start that preview, then open headless Chrome with `--remote-debugging-port` and drive it as above.
