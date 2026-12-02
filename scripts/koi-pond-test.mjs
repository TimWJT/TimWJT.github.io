import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  MAX_JOINT_BEND,
  MAX_PELLETS,
  MAX_RIPPLES,
  POND_THEMES,
  THEME_DURATION,
  createPondState,
  dropPellet,
  endDrag,
  getThemeCycle,
  hitTestPond,
  leavePointer,
  moveDrag,
  movePointer,
  resizePondState,
  startDrag,
  stepPond,
  wrapAngle,
} from '../src/motion/koiSim.js';
import { createSynth } from '../src/motion/pondAudio.js';

// 1. Pure simulation tests: bounds, feeding, startle, caps, resize.
const sim = createPondState(480, 260, 12345);
assert.equal(sim.fish.length, 6, 'Desktop pond spawns six koi');
assert.ok(sim.pads.length >= 4, 'Pond includes botanical lily pads');
assert.ok(sim.pebbles.length >= 10, 'Pond includes submerged pebbles');

for (let i = 0; i < 600; i += 1) {
  stepPond(sim, 1 / 60);
  for (const koi of sim.fish) {
    assert.ok(koi.x >= 10 && koi.x <= sim.width - 10, 'Koi x stays within pond bounds');
    assert.ok(koi.y >= 10 && koi.y <= sim.height - 10, 'Koi y stays within pond bounds');
    assert.ok(Number.isFinite(koi.x) && Number.isFinite(koi.y), 'Koi coordinates remain finite');
  }
}

// Feeding: drop a pellet directly near the first koi and verify it swims to eat it and grows.
const feeder = sim.fish[0];
const initialSizes = sim.fish.map((k) => k.size);
const targetX = Math.min(sim.width - 24, Math.max(24, feeder.x + 28));
const targetY = Math.min(sim.height - 24, Math.max(24, feeder.y));
dropPellet(sim, targetX, targetY);
assert.equal(sim.pellets.length, 1, 'Dropping food adds one pellet');
assert.ok(sim.ripples.length >= 1, 'Dropping food spawns surface ripples');
let eaten = false;
let eatenEvent = null;
for (let i = 0; i < 240; i += 1) {
  const step = stepPond(sim, 1 / 60);
  if (step?.eaten?.length > 0) eatenEvent = step.eaten[0];
  if (sim.pellets.length === 0) {
    eaten = true;
    break;
  }
}
assert.equal(eaten, true, 'Nearby koi swim to and consume dropped food pellets');
assert.ok(eatenEvent && eatenEvent.sizeRatio >= 0 && eatenEvent.sizeRatio <= 1, 'stepPond emits eaten event with normalized sizeRatio');
// Step a little more so smooth size easing settles visibly.
for (let i = 0; i < 40; i += 1) stepPond(sim, 1 / 60);
const grownFish = sim.fish.find((k, idx) => k.size > initialSizes[idx]);
assert.ok(grownFish, 'Eating a pellet grows the koi smoothly');
assert.ok(grownFish.eatenCount >= 1, 'Eaten count increments');
assert.ok(grownFish.size <= grownFish.maxSize, 'Growth stays within maxSize cap');

// Repeated feeding caps cleanly at maxSize without exploding, and giant koi spines never fold.
for (let bite = 0; bite < 30; bite += 1) {
  dropPellet(sim, feeder.x, feeder.y);
  stepPond(sim, 1 / 60);
}
for (let i = 0; i < 240; i += 1) {
  // Drop pellets behind the giant koi periodically to force tight turns.
  if (i % 45 === 0) {
    const behindX = feeder.x - Math.cos(feeder.heading) * 40;
    const behindY = feeder.y - Math.sin(feeder.heading) * 40;
    dropPellet(sim, behindX, behindY);
  }
  stepPond(sim, 1 / 60);
  for (const koi of sim.fish) {
    assert.ok(koi.size <= koi.maxSize + 1e-6, 'Heavy feeding stays cleanly capped at maxSize');
    let prevDir = wrapAngle(koi.heading + Math.PI);
    for (let s = 1; s < koi.spine.length; s += 1) {
      const a = koi.spine[s - 1];
      const b = koi.spine[s];
      const dir = Math.atan2(b.y - a.y, b.x - a.x);
      const bend = Math.abs(wrapAngle(dir - prevDir));
      assert.ok(bend <= MAX_JOINT_BEND + 0.02, `Spine joint ${s} must not fold (got ${bend.toFixed(3)} rad)`);
      prevDir = dir;
    }
  }
}

// Pellet and ripple caps never grow unboundedly.
for (let i = 0; i < 40; i += 1) {
  dropPellet(sim, 100 + i * 3, 120);
}
assert.equal(sim.pellets.length, MAX_PELLETS, 'Active pellets remain capped');
assert.ok(sim.ripples.length <= MAX_RIPPLES, 'Active ripples remain capped');

// Fast pointer swipe startles nearby koi; pointer leave clears active pointer.
const targetKoi = sim.fish[0];
movePointer(sim, targetKoi.x - 20, targetKoi.y, 700);
assert.ok(targetKoi.dartTimer > 0, 'Fast swipe startles nearby koi');
leavePointer(sim);
assert.equal(sim.pointer.active, false, 'Pointer leave clears active tracking');

// Resize keeps all koi and pellets inside the new dimensions.
resizePondState(sim, 280, 190);
for (const koi of sim.fish) {
  assert.ok(koi.x >= 0 && koi.x <= 280 && koi.y >= 0 && koi.y <= 190, 'Resized koi stay inside new pond bounds');
}

// Continuous slow seasonal cycle starting clean in calm, then cycling through all 7 phases.
const moodSim = createPondState(900, 320, 777);
assert.equal(POND_THEMES.length, 7, 'Pond starts calm then cycles through six seasonal themes');
assert.equal(moodSim.mood, 'calm', 'Pond opens in clean calm state with no blossoms yet');
assert.equal(getThemeCycle(moodSim).sakuraWeight, 0, 'Cherry blossoms are not shown on first sight');
const lotusPad = moodSim.pads.find((p) => p.hasFlower);
assert.ok(lotusPad, 'Pond has a lotus blossom pad');
assert.equal(hitTestPond(moodSim, lotusPad.x, lotusPad.y).kind, 'lotus', 'Lotus blossom hit-test succeeds');
startDrag(moodSim, lotusPad.x, lotusPad.y);
const tapLotus1 = endDrag(moodSim);
assert.equal(tapLotus1.action, 'lotus', 'Tapping a lotus ripples & chimes gently');
assert.equal(moodSim.mood, 'calm', 'Tapping lotus does not abruptly snap the theme');

// 1. Sakura spring arrives next and animates falling & floating cherry blossom petals.
moodSim.themeTime = THEME_DURATION * 1 + 2; // sakura
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'sakura', 'Transitions smoothly from calm into sakura spring');
const petalBefore = { x: moodSim.petals[0].x, y: moodSim.petals[0].y };
for (let i = 0; i < 45; i += 1) stepPond(moodSim, 1 / 60);
assert.ok(
  moodSim.petals[0].x !== petalBefore.x || moodSim.petals[0].y !== petalBefore.y,
  'Sakura theme drifts cherry blossom petals across the pond',
);

// 2. Summer sunbeam animates free-roaming pixel dragonflies (unrestricted, can move off-screen).
moodSim.themeTime = THEME_DURATION * 2 + 2; // sunbeam
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'sunbeam', 'Advances smoothly into summer sunbeam theme');
const dfBefore = { x: moodSim.dragonflies[0].x, y: moodSim.dragonflies[0].y };
let sawOffscreenBug = false;
for (let i = 0; i < 240; i += 1) {
  stepPond(moodSim, 1 / 60);
  if (moodSim.dragonflies.some((d) => d.x < 0 || d.x > moodSim.width || d.y < 0 || d.y > moodSim.height)) {
    sawOffscreenBug = true;
  }
}
assert.ok(
  moodSim.dragonflies[0].x !== dfBefore.x || moodSim.dragonflies[0].y !== dfBefore.y,
  'Summer sunbeam theme animates hovering and darting dragonflies',
);
assert.equal(sawOffscreenBug, true, 'Dragonflies roam freely on and off screen without edge clamping');

// 3. Rain theme produces water surface ripples.
moodSim.themeTime = THEME_DURATION * 3 + 2; // rain
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'rain', 'Advances smoothly into rain theme');
assert.ok(getThemeCycle(moodSim).rainWeight > 0.9, 'Rain weight is active in rain theme');
for (let i = 0; i < 60; i += 1) stepPond(moodSim, 1 / 60);
assert.ok(moodSim.ripples.length > 0, 'Rain theme produces water surface ripples');

// 4. Autumn theme animates falling & floating crimson/gold maple leaves.
moodSim.themeTime = THEME_DURATION * 4 + 2; // autumn
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'autumn', 'Advances smoothly into autumn maple theme');
assert.ok(getThemeCycle(moodSim).autumnWeight > 0.9, 'Autumn weight is active');
const leafBefore = { x: moodSim.mapleLeaves[0].x, y: moodSim.mapleLeaves[0].y };
for (let i = 0; i < 45; i += 1) stepPond(moodSim, 1 / 60);
assert.ok(
  moodSim.mapleLeaves[0].x !== leafBefore.x || moodSim.mapleLeaves[0].y !== leafBefore.y,
  'Autumn theme drifts falling and floating maple leaves',
);

// 5. Winter snow theme animates falling snowflakes & cross-fades cleanly into night.
moodSim.themeTime = THEME_DURATION * 5 + 2; // winter
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'winter', 'Advances smoothly into winter snow theme');
assert.ok(getThemeCycle(moodSim).winterWeight > 0.9, 'Winter snow weight is active');
const flakeBefore = { x: moodSim.snowflakes[0].x, y: moodSim.snowflakes[0].y };
for (let i = 0; i < 45; i += 1) stepPond(moodSim, 1 / 60);
assert.ok(
  moodSim.snowflakes[0].x !== flakeBefore.x || moodSim.snowflakes[0].y !== flakeBefore.y,
  'Winter theme animates swaying falling snowflakes',
);

moodSim.themeTime = THEME_DURATION * 5 + THEME_DURATION * 0.85; // blending winter -> night
const blendState = getThemeCycle(moodSim);
assert.equal(blendState.fromTheme, 'winter', 'Cross-fades smoothly from winter');
assert.equal(blendState.toTheme, 'night', 'Cross-fades smoothly into night');
assert.ok(blendState.blend > 0 && blendState.blend < 1, 'Theme cross-fade blend stays smoothly between 0 and 1');

// 6. Night theme animates free-roaming fireflies, then full cycle wraps smoothly back to calm.
moodSim.themeTime = THEME_DURATION * 6 + 2; // night
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'night', 'Advances smoothly into night theme');
const flyBefore = { x: moodSim.fireflies[0].x, y: moodSim.fireflies[0].y };
for (let i = 0; i < 30; i += 1) stepPond(moodSim, 1 / 60);
assert.ok(
  moodSim.fireflies[0].x !== flyBefore.x || moodSim.fireflies[0].y !== flyBefore.y,
  'Night theme animates free-roaming glowing fireflies',
);

moodSim.themeTime = THEME_DURATION * 7 + 1; // wraps back to calm
stepPond(moodSim, 1 / 60);
assert.equal(moodSim.mood, 'calm', 'Full cycle wraps smoothly back to calm');

// Quick click over a koi drops food instead of accidentally picking it up.
const grabTarget = moodSim.fish[0];
const pelletsBeforeQuickClick = moodSim.pellets.length;
const quickTap = startDrag(moodSim, grabTarget.x, grabTarget.y);
assert.equal(quickTap.kind, 'koi', 'Pointer down over a koi tracks potential grab');
assert.equal(quickTap.engaged, false, 'Koi pickup does not engage immediately on tap');
assert.equal(endDrag(moodSim).action, 'feed', 'Quick click over a koi drops food instead of grabbing');
assert.equal(moodSim.pellets.length, pelletsBeforeQuickClick + 1, 'Quick click over a koi spawns a pellet');

// Holding on a koi for >= 200ms engages pickup cleanly.
const holdStart = startDrag(moodSim, grabTarget.x, grabTarget.y);
for (let i = 0; i < 15; i += 1) stepPond(moodSim, 1 / 60);
assert.equal(holdStart.engaged, true, 'Holding on a koi engages pickup after hold threshold');
assert.equal(endDrag(moodSim).action, 'release-koi', 'Releasing a held koi launches it');

// Dragging a koi >= 8px engages pickup immediately without folding its spine.
const dragStart = startDrag(moodSim, grabTarget.x, grabTarget.y);
assert.equal(dragStart.kind, 'koi', 'Pointer down on a koi prepares drag');
for (let i = 1; i <= 12; i += 1) {
  moveDrag(moodSim, grabTarget.x + 12, grabTarget.y + 6, 1 / 60);
}
assert.equal(dragStart.engaged, true, 'Dragging a koi engages pickup immediately');
let prevDir = wrapAngle(grabTarget.heading + Math.PI);
for (let s = 1; s < grabTarget.spine.length; s += 1) {
  const dir = Math.atan2(grabTarget.spine[s].y - grabTarget.spine[s - 1].y, grabTarget.spine[s].x - grabTarget.spine[s - 1].x);
  assert.ok(Math.abs(wrapAngle(dir - prevDir)) <= MAX_JOINT_BEND + 0.02, 'Dragged koi spine never folds');
  prevDir = dir;
}
assert.equal(endDrag(moodSim).action, 'release-koi', 'Releasing a dragged koi launches it');

// Dragging a lily pad moves its anchor to the new location.
const padBefore = { x: lotusPad.baseX, y: lotusPad.baseY };
startDrag(moodSim, lotusPad.x, lotusPad.y);
moveDrag(moodSim, lotusPad.x + 80, lotusPad.y + 45, 1 / 60);
const padRelease = endDrag(moodSim);
assert.equal(padRelease.action, 'release-pad', 'Dragging a lotus pad moves it instead of toggling mood');
assert.ok(Math.hypot(lotusPad.baseX - padBefore.x, lotusPad.baseY - padBefore.y) > 40, 'Lily pad relocates cleanly');

// Dragging open water stirs currents without spawning a pellet; tapping drops a pellet.
let waterX = 450;
let waterY = 160;
for (let tx = 200; tx <= 700; tx += 30) {
  for (let ty = 80; ty <= 240; ty += 30) {
    if (hitTestPond(moodSim, tx, ty).kind === 'water') {
      waterX = tx;
      waterY = ty;
      break;
    }
  }
  if (hitTestPond(moodSim, waterX, waterY).kind === 'water') break;
}
const pelletsBeforeStir = moodSim.pellets.length;
startDrag(moodSim, waterX, waterY);
moveDrag(moodSim, waterX + 90, waterY + 15, 1 / 60);
assert.equal(endDrag(moodSim).action, 'stir', 'Dragging open water stirs currents');
assert.equal(moodSim.pellets.length, pelletsBeforeStir, 'Stirring water does not spam pellets');
startDrag(moodSim, waterX, waterY);
assert.equal(endDrag(moodSim).action, 'feed', 'Quick tap on open water drops food');
assert.equal(moodSim.pellets.length, pelletsBeforeStir + 1, 'Quick tap adds a pellet');

// 2. React component lifecycle, reduced motion, off-screen auto-pause, and cleanup.
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'https://timwjt.github.io/',
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mediaListeners = new Set();
const motionPreference = {
  matches: false,
  addEventListener: (_, cb) => mediaListeners.add(cb),
  removeEventListener: (_, cb) => mediaListeners.delete(cb),
};
window.matchMedia = () => motionPreference;

let nextFrame = 0;
const frames = new Map();
window.requestAnimationFrame = (cb) => {
  const id = ++nextFrame;
  frames.set(id, cb);
  return id;
};
window.cancelAnimationFrame = (id) => {
  frames.delete(id);
};
let now = 0;
window.performance.now = () => now;
const flushFrame = () => {
  now += 16;
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((cb) => cb(now));
};

let ioCallback = null;
let ioDisconnected = false;
window.IntersectionObserver = class {
  constructor(cb) {
    ioCallback = cb;
  }
  observe() {}
  disconnect() {
    ioDisconnected = true;
  }
};

window.HTMLCanvasElement.prototype.getContext = () =>
  new Proxy(
    {},
    {
      get: (target, prop) =>
        target[prop] ??
        (String(prop).includes('Gradient') ? () => ({ addColorStop() {} }) : () => {}),
      set: (target, prop, value) => {
        target[prop] = value;
        return true;
      },
    },
  );

const React = (await import('react')).default;
const { act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: KoiPond } = await import('../src/motion/KoiPond.jsx');

// Give jsdom elements a real non-zero box for layout-measured canvas rendering.
window.HTMLElement.prototype.getBoundingClientRect = () => ({
  left: 0,
  top: 0,
  right: 440,
  bottom: 260,
  width: 440,
  height: 260,
});

const root = createRoot(document.getElementById('root'));
await act(async () => root.render(React.createElement(KoiPond)));

const canvas = document.querySelector('.koi-pond-canvas');
assert.ok(canvas, 'KoiPond renders canvas element');
assert.ok(canvas.getAttribute('aria-label').includes('koi pond'), 'Canvas has accessible description');
assert.equal(document.querySelector('.koi-pond-caption'), null, 'No visible caption text under pond');
assert.equal(frames.size, 1, 'Animation loop starts when pond is in view');

flushFrame();
assert.equal(frames.size, 1, 'Animation continues while in view');

// Scrolling out of view pauses the loop completely (0% background CPU).
ioCallback([{ isIntersecting: false }]);
assert.equal(frames.size, 0, 'Scrolling out of view cancels pending frame immediately');
ioCallback([{ isIntersecting: true }]);
assert.equal(frames.size, 1, 'Returning to view resumes animation');

// Clicking the pond feeds the koi without stacking frame loops.
canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 440, height: 260 });
await act(async () => {
  canvas.dispatchEvent(new window.MouseEvent('pointerdown', { clientX: 180, clientY: 120, button: 0, bubbles: true }));
});
assert.equal(frames.size, 1, 'Pointer feed keeps a single frame loop');

// Pond keeps animating cleanly even if OS reduced motion is enabled (matching SpinningTop & FooterLanding).
motionPreference.matches = true;
mediaListeners.forEach((cb) => cb());
assert.equal(frames.size, 1, 'Pond keeps swimming under reduced motion when in view');

// Keyboard Enter drops food cleanly while keeping a single frame loop.
await act(async () => {
  canvas.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
assert.equal(frames.size, 1, 'Feeding never stacks duplicate frame loops');

// Unmount cleans up all listeners, frames, and observers.
await act(async () => root.unmount());
assert.equal(frames.size, 0, 'Unmount cancels all animation frames');
assert.equal(mediaListeners.size, 0, 'No dangling matchMedia listeners');
assert.equal(ioDisconnected, true, 'Unmount disconnects IntersectionObserver');

// 3. Procedural pond audio variations, fish eating sound, and cleanup.
class ParamStub {
  values = [];
  setValueAtTime(v, t) { this.values.push({ kind: 'set', v, t }); }
  linearRampToValueAtTime(v, t) { this.values.push({ kind: 'lin', v, t }); }
  exponentialRampToValueAtTime(v, t) { this.values.push({ kind: 'exp', v, t }); }
}
class NodeStub {
  constructor(ctx, kind) {
    this.ctx = ctx;
    this.kind = kind;
    this.gain = new ParamStub();
    this.frequency = new ParamStub();
    this.Q = new ParamStub();
    this.disconnected = false;
    ctx.nodes.push(this);
  }
  connect() {}
  disconnect() { this.disconnected = true; }
  start() { this.ctx.starts += 1; }
  stop() {}
}
class AudioCtxStub {
  constructor() {
    this.state = 'suspended';
    this.sampleRate = 48000;
    this.currentTime = 1;
    this.destination = {};
    this.nodes = [];
    this.starts = 0;
    this.closed = false;
    this.buffers = 0;
  }
  createBuffer(_ch, len) {
    this.buffers += 1;
    const arr = new Float32Array(len);
    return { duration: len / this.sampleRate, getChannelData: () => arr };
  }
  createGain() { return new NodeStub(this, 'gain'); }
  createOscillator() { return new NodeStub(this, 'osc'); }
  createBiquadFilter() { return new NodeStub(this, 'filter'); }
  createBufferSource() { return new NodeStub(this, 'noise'); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); }
}

let audioCtx = null;
const synth = createSynth(() => ({
  AudioContext: class extends AudioCtxStub {
    constructor() { super(); audioCtx = this; }
  },
}));

// Autonomous eat sound never unlocks AudioContext before a user gesture.
synth.playEat(0.4);
assert.equal(audioCtx, null, 'playEat stays silent before first user interaction');

// First user plop unlocks AudioContext and plays varied droplet sounds.
synth.playPlop(1.0);
for (let i = 0; i < 4; i += 1) await Promise.resolve();
assert.ok(audioCtx && audioCtx.state === 'running', 'playPlop unlocks AudioContext');
const startsAfterFirstPlop = audioCtx.starts;
assert.ok(startsAfterFirstPlop > 0, 'playPlop starts audio sources');

// Fish eating sound now plays once unlocked and scales pitch down as koi grow larger.
const eatStartsBefore = audioCtx.starts;
const sampleEatMean = (sizeRatio) => {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const before = audioCtx.nodes.length;
    synth.playEat(sizeRatio);
    const firstOsc = audioCtx.nodes.slice(before).find((n) => n.kind === 'osc');
    sum += firstOsc.frequency.values[0].v;
  }
  return sum / 12;
};
const smallMeanFreq = sampleEatMean(0.05);
const bigMeanFreq = sampleEatMean(0.95);
assert.ok(audioCtx.starts > eatStartsBefore, 'playEat starts sources once AudioContext is running');
assert.ok(smallMeanFreq > bigMeanFreq * 1.35, `Small koi gulp (${smallMeanFreq.toFixed(0)} Hz) is clearly higher than giant koi (${bigMeanFreq.toFixed(0)} Hz)`);

// Exercise all varied pond & piano sound triggers and verify cached noise buffer + clean disposal.
for (let k = 0; k < 6; k += 1) synth.playPlop(1.0);
synth.playPickup(0.6);
synth.playSplash(0.85, 0.7);
synth.playPadTap();
for (let m = 0; m < 6; m += 1) synth.playLotus(m);
synth.playBarNote(0);
synth.playBarNote(7);
assert.equal(audioCtx.buffers, 1, 'Noise buffer is created once and cached across all sounds');

synth.dispose();
assert.equal(audioCtx.closed, true, 'synth.dispose closes AudioContext cleanly');
assert.ok(audioCtx.nodes.every((n) => n.disconnected), 'synth.dispose disconnects all active audio nodes');

console.log('PASS: koi pond bounds, feeding, eating audio, sound variations, startle, caps, resize, off-screen auto-pause, continuous swim, and cleanup.');
window.close();
