/**
 * Sounds for the koi pond and the footer bars, all made with Web Audio, no
 * audio files. The AudioContext is only created after you interact with the
 * page. Each hit varies a bit, there's a cap on how many play at once, it
 * stays silent if audio is blocked, and dispose() cleans everything up.
 */

// C major from C4 to G5, the same as 12 white keys on a piano.
export const PIANO_FREQS = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  349.23, // F4
  392.00, // G4
  440.00, // A4
  493.88, // B4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  698.46, // F5
  783.99, // G5
];

// Lotus chime notes for each of the 7 pond themes
// (calm, sakura, sunbeam, rain, autumn, winter, night).
const LOTUS_POOLS = [
  [523.25, 587.33, 659.25, 783.99], // calm: C major pentatonic
  [523.25, 587.33, 659.25, 880.00], // sakura
  [587.33, 659.25, 783.99, 880.00], // sunbeam
  [392.00, 440.00, 493.88, 587.33], // rain
  [440.00, 523.25, 659.25, 739.99], // autumn: lydian
  [659.25, 783.99, 987.77, 1046.50], // winter: higher, like a celesta
  [329.63, 392.00, 493.88, 587.33], // night: Em9
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const randRange = (lo, hi) => lo + Math.random() * (hi - lo);

export function createSynth(getWindow = () => window) {
  let context = null;
  let noiseBuffer = null;
  let disposed = false;
  let resuming = false;
  const voices = new Set();
  const maxVoices = 12;

  // Remember the last variant of each sound so the same one never plays twice in a row.
  const lastVariant = {
    plop: -1,
    eat: -1,
    lotus: -1,
    pad: -1,
  };

  const pickVariant = (key, count) => {
    if (count <= 1) return 0;
    let next = Math.floor(Math.random() * count);
    if (next === lastVariant[key]) {
      next = (next + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    lastVariant[key] = next;
    return next;
  };

  const getNoiseBuffer = (ctx) => {
    if (noiseBuffer) return noiseBuffer;
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const rate = ctx.sampleRate || 44100;
      const len = Math.max(128, Math.ceil(rate * 0.25));
      const buf = ctx.createBuffer(1, len, rate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * 0.5;
      }
      noiseBuffer = buf;
      return buf;
    } catch {
      return null;
    }
  };

  const ensureContext = (onReady) => {
    if (disposed) return;
    try {
      if (!context) {
        const host = getWindow();
        const AudioCtx = host?.AudioContext || host?.webkitAudioContext;
        if (!AudioCtx) return;
        context = new AudioCtx();
      }
      if (context.state === 'running') {
        onReady(context);
      } else if (context.state === 'suspended' && !resuming) {
        resuming = true;
        Promise.resolve(context.resume())
          .then(() => {
            if (!disposed && context?.state === 'running') onReady(context);
          }, () => {})
          .finally(() => {
            resuming = false;
          });
      }
    } catch {
      resuming = false;
    }
  };

  // Sounds the pond makes on its own (like fish eating) only play once you've
  // interacted with the page, so the browser doesn't complain about autoplay.
  const ifRunning = (onReady) => {
    if (disposed || !context || context.state !== 'running') return;
    try {
      onReady(context);
    } catch { /* silent fallback */ }
  };

  const trackVoice = (sources, nodes) => {
    if (voices.size >= maxVoices) voices.values().next().value();
    const release = () => {
      voices.delete(release);
      for (const src of sources) {
        src.onended = null;
        try { src.stop(); } catch { /* already stopped */ }
      }
      for (const node of nodes) {
        try { node.disconnect(); } catch { /* already disconnected */ }
      }
    };
    voices.add(release);
    return release;
  };

  /** A short burst of filtered noise, used for splashes and the piano hammer. */
  const addNoiseBurst = (ctx, target, sources, nodes, opts) => {
    const buf = getNoiseBuffer(ctx);
    if (!buf || typeof ctx.createBufferSource !== 'function' || typeof ctx.createBiquadFilter !== 'function') {
      return null;
    }
    const {
      start,
      dur,
      peak,
      filterType = 'bandpass',
      freqStart = 1600,
      freqEnd = 900,
      q = 1.6,
      attack = 0.002,
    } = opts;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + dur);
    }
    if (filter.Q) filter.Q.setValueAtTime(q, start);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(attack, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(target);
    sources.push(src);
    nodes.push(src, filter, g);

    const maxOffset = Math.max(0, (buf.duration || 0.25) - dur - 0.01);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
    src.start(start, offset, dur + 0.01);
    src.stop(start + dur + 0.015);
    return src;
  };

  return {
    /** A "plop" when you drop food in. */
    playPlop(pitchScale = 1) {
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const now = ctx.currentTime;
          const variant = pickVariant('plop', 3);
          const bus = ctx.createGain();
          bus.gain.setValueAtTime(randRange(0.9, 1.1), now);
          bus.connect(ctx.destination);
          nodes.push(bus);

          let lastStop = now;
          let longestSrc = null;

          const spawnBubble = (start, baseFreq, ratio, dur, peak, type = 'sine', dip = 1) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(baseFreq, start);
            if (dip < 1) {
              osc.frequency.exponentialRampToValueAtTime(baseFreq * dip, start + dur * 0.2);
              osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio, start + dur * 0.88);
            } else {
              osc.frequency.exponentialRampToValueAtTime(baseFreq * ratio, start + dur * 0.85);
            }

            g.gain.setValueAtTime(0.0001, start);
            g.gain.linearRampToValueAtTime(peak, start + randRange(0.005, 0.01));
            g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

            osc.connect(g);
            g.connect(bus);
            sources.push(osc);
            nodes.push(osc, g);

            const stopAt = start + dur + 0.012;
            osc.start(start);
            osc.stop(stopAt);
            if (stopAt >= lastStop) {
              lastStop = stopAt;
              longestSrc = osc;
            }
          };

          if (variant === 0) {
            // Rising droplet with a soft hit.
            const base = randRange(255, 345) * pitchScale;
            const dur = randRange(0.072, 0.092);
            spawnBubble(now, base, randRange(1.85, 2.25), dur, randRange(0.058, 0.072), 'sine');
            addNoiseBurst(ctx, bus, sources, nodes, {
              start: now,
              dur: 0.014,
              peak: 0.016,
              freqStart: randRange(1500, 2300),
              freqEnd: randRange(900, 1300),
              q: 2.2,
            });
          } else if (variant === 1) {
            // Hollow drop that dips a little before rising, plus an overtone.
            const base = randRange(220, 295) * pitchScale;
            const dur = randRange(0.088, 0.112);
            spawnBubble(now, base, randRange(1.6, 1.92), dur, randRange(0.056, 0.07), 'sine', 0.86);
            spawnBubble(now + 0.004, base * 2.02, randRange(1.5, 1.75), dur * 0.55, 0.014, 'sine');
          } else {
            // "plip-plop", a drop and then a small bounce.
            const base = randRange(245, 325) * pitchScale;
            const dur1 = randRange(0.064, 0.078);
            const gap = randRange(0.036, 0.054);
            spawnBubble(now, base, randRange(1.75, 2.05), dur1, randRange(0.052, 0.066), 'sine');
            spawnBubble(
              now + gap,
              base * randRange(1.38, 1.65),
              randRange(1.45, 1.75),
              randRange(0.044, 0.058),
              randRange(0.024, 0.034),
              'sine',
            );
            addNoiseBurst(ctx, bus, sources, nodes, {
              start: now,
              dur: 0.012,
              peak: 0.014,
              freqStart: randRange(1800, 2600),
              freqEnd: 1100,
              q: 2.0,
            });
          }

          if (longestSrc) longestSrc.onended = release;
          else release();
        } catch {
          release();
        }
      });
    },

    /**
     * A "gulp" when a koi eats a pellet.
     * Small koi are higher pitched and big koi are deeper.
     * Only plays if the AudioContext has already been unlocked.
     */
    playEat(sizeRatio = 0.5, delaySec = 0) {
      ifRunning((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const s = clamp(sizeRatio, 0, 1);
          const start = ctx.currentTime + Math.max(0, delaySec);
          const variant = pickVariant('eat', 3);

          // Small koi around 460 Hz down to big koi around 245 Hz, with a bit of randomness.
          const sizePitch = 465 - s * 220;
          const base = sizePitch * randRange(0.88, 1.14);

          const bus = ctx.createGain();
          bus.gain.setValueAtTime(randRange(0.88, 1.08), start);
          bus.connect(ctx.destination);
          nodes.push(bus);

          let lastStop = start;
          let longestSrc = null;

          const registerStop = (src, stopAt) => {
            if (stopAt >= lastStop) {
              lastStop = stopAt;
              longestSrc = src;
            }
          };

          if (variant === 0) {
            // "blup-pop", a quick rising bubble and a small snap.
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const dur = randRange(0.058, 0.076);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * 0.82, start);
            osc.frequency.exponentialRampToValueAtTime(base * randRange(1.62, 1.92), start + dur * 0.72);
            osc.frequency.exponentialRampToValueAtTime(base * 1.4, start + dur);

            g.gain.setValueAtTime(0.0001, start);
            g.gain.linearRampToValueAtTime(randRange(0.052, 0.068), start + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

            osc.connect(g);
            g.connect(bus);
            sources.push(osc);
            nodes.push(osc, g);
            osc.start(start);
            osc.stop(start + dur + 0.012);
            registerStop(osc, start + dur + 0.012);

            addNoiseBurst(ctx, bus, sources, nodes, {
              start,
              dur: randRange(0.014, 0.022),
              peak: randRange(0.022, 0.032),
              freqStart: randRange(1500, 2400) * (1.1 - s * 0.25),
              freqEnd: randRange(750, 1200),
              q: 1.9,
            });
          } else if (variant === 1) {
            // "nom-bloop", a chew and then a small bubble.
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const dur = randRange(0.072, 0.09);
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(base * 0.92, start);
            osc.frequency.exponentialRampToValueAtTime(base * randRange(1.45, 1.7), start + dur * 0.45);
            osc.frequency.exponentialRampToValueAtTime(base * 1.12, start + dur);

            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.frequency.setValueAtTime(base * 3.1, start);

            g.gain.setValueAtTime(0.0001, start);
            g.gain.linearRampToValueAtTime(randRange(0.046, 0.06), start + 0.007);
            g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

            osc.connect(lpf);
            lpf.connect(g);
            g.connect(bus);
            sources.push(osc);
            nodes.push(osc, lpf, g);
            osc.start(start);
            osc.stop(start + dur + 0.012);
            registerStop(osc, start + dur + 0.012);

            // The small bubble after.
            const popAt = start + randRange(0.028, 0.044);
            const popDur = randRange(0.034, 0.046);
            const popOsc = ctx.createOscillator();
            const popG = ctx.createGain();
            popOsc.type = 'sine';
            popOsc.frequency.setValueAtTime(base * 1.25, popAt);
            popOsc.frequency.exponentialRampToValueAtTime(base * 2.05, popAt + popDur * 0.85);
            popG.gain.setValueAtTime(0.0001, popAt);
            popG.gain.linearRampToValueAtTime(0.028, popAt + 0.004);
            popG.gain.exponentialRampToValueAtTime(0.0001, popAt + popDur);
            popOsc.connect(popG);
            popG.connect(bus);
            sources.push(popOsc);
            nodes.push(popOsc, popG);
            popOsc.start(popAt);
            popOsc.stop(popAt + popDur + 0.01);
            registerStop(popOsc, popAt + popDur + 0.01);
          } else {
            // Hollow gulp with a brighter hit on top.
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const dur = randRange(0.064, 0.084);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * 1.05, start);
            osc.frequency.exponentialRampToValueAtTime(base * 0.72, start + dur * 0.22);
            osc.frequency.exponentialRampToValueAtTime(base * randRange(1.75, 2.1), start + dur * 0.9);

            g.gain.setValueAtTime(0.0001, start);
            g.gain.linearRampToValueAtTime(randRange(0.05, 0.064), start + 0.009);
            g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

            osc.connect(g);
            g.connect(bus);
            sources.push(osc);
            nodes.push(osc, g);
            osc.start(start);
            osc.stop(start + dur + 0.012);
            registerStop(osc, start + dur + 0.012);

            addNoiseBurst(ctx, bus, sources, nodes, {
              start: start + 0.004,
              dur: 0.018,
              peak: 0.02,
              freqStart: randRange(1200, 1900),
              freqEnd: randRange(2100, 2900),
              q: 2.4,
            });
          }

          if (longestSrc) longestSrc.onended = release;
          else release();
        } catch {
          release();
        }
      });
    },

    /** Sound for picking a koi up out of the water. */
    playPickup(sizeRatio = 0.5) {
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const s = clamp(sizeRatio, 0, 1);
          const now = ctx.currentTime;
          const bus = ctx.createGain();
          bus.gain.setValueAtTime(1.0, now);
          bus.connect(ctx.destination);
          nodes.push(bus);

          const base = (360 - s * 115) * randRange(0.92, 1.08);
          const dur = randRange(0.085, 0.108);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base, now);
          osc.frequency.exponentialRampToValueAtTime(base * randRange(1.85, 2.2), now + dur * 0.85);

          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.058, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          osc.connect(g);
          g.connect(bus);
          sources.push(osc);
          nodes.push(osc, g);
          osc.start(now);
          osc.stop(now + dur + 0.012);

          // Upward swoosh.
          addNoiseBurst(ctx, bus, sources, nodes, {
            start: now,
            dur: randRange(0.055, 0.075),
            peak: 0.032,
            freqStart: randRange(520, 720),
            freqEnd: randRange(1500, 2100),
            q: 1.5,
            attack: 0.012,
          });

          osc.onended = release;
        } catch {
          release();
        }
      });
    },

    /** Splash when you drop or flick a koi back in. */
    playSplash(intensity = 0.5, sizeRatio = 0.5) {
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const power = clamp(intensity, 0, 1);
          const s = clamp(sizeRatio, 0, 1);
          const now = ctx.currentTime;

          const bus = ctx.createGain();
          bus.gain.setValueAtTime(0.85 + power * 0.3, now);
          bus.connect(ctx.destination);
          nodes.push(bus);

          // 1. Low "kerplunk", deeper for bigger koi.
          const base = (240 - s * 70) * randRange(0.92, 1.08);
          const plunkDur = randRange(0.11, 0.14);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(base * 1.15, now);
          osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.025);
          osc.frequency.exponentialRampToValueAtTime(base * randRange(1.75, 2.05), now + plunkDur * 0.9);

          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.068 + power * 0.018, now + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, now + plunkDur);

          osc.connect(g);
          g.connect(bus);
          sources.push(osc);
          nodes.push(osc, g);
          osc.start(now);
          osc.stop(now + plunkDur + 0.012);

          // 2. Splash spray.
          addNoiseBurst(ctx, bus, sources, nodes, {
            start: now,
            dur: randRange(0.075, 0.11) + power * 0.035,
            peak: 0.038 + power * 0.026,
            freqStart: randRange(1600, 2400) + power * 400,
            freqEnd: randRange(480, 760),
            q: 1.15,
            attack: 0.004,
          });

          // 3. One or two bubbles after.
          let longestSrc = osc;
          let lastStop = now + plunkDur + 0.012;
          const beadCount = power > 0.35 ? 2 : 1;
          for (let b = 0; b < beadCount; b += 1) {
            const bStart = now + randRange(0.048, 0.072) + b * randRange(0.038, 0.056);
            const bDur = randRange(0.042, 0.058);
            const bFreq = base * randRange(1.45, 2.1) * (1 + b * 0.25);
            const bOsc = ctx.createOscillator();
            const bG = ctx.createGain();
            bOsc.type = 'sine';
            bOsc.frequency.setValueAtTime(bFreq, bStart);
            bOsc.frequency.exponentialRampToValueAtTime(bFreq * 1.65, bStart + bDur * 0.85);
            bG.gain.setValueAtTime(0.0001, bStart);
            bG.gain.linearRampToValueAtTime(0.024 + power * 0.01, bStart + 0.005);
            bG.gain.exponentialRampToValueAtTime(0.0001, bStart + bDur);
            bOsc.connect(bG);
            bG.connect(bus);
            sources.push(bOsc);
            nodes.push(bOsc, bG);
            const stopAt = bStart + bDur + 0.01;
            bOsc.start(bStart);
            bOsc.stop(stopAt);
            if (stopAt >= lastStop) {
              lastStop = stopAt;
              longestSrc = bOsc;
            }
          }

          longestSrc.onended = release;
        } catch {
          release();
        }
      });
    },

    /** Soft pat when you tap or drop a lily pad. */
    playPadTap() {
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const now = ctx.currentTime;
          const variant = pickVariant('pad', 2);
          const base = (variant === 0 ? randRange(195, 240) : randRange(165, 205));
          const dur = randRange(0.068, 0.088);

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(randRange(520, 740), now);

          const bus = ctx.createGain();
          bus.gain.setValueAtTime(1.0, now);
          filter.connect(bus);
          bus.connect(ctx.destination);
          nodes.push(filter, bus);

          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(base, now);
          osc.frequency.exponentialRampToValueAtTime(base * randRange(0.64, 0.76), now + dur);

          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(randRange(0.052, 0.066), now + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          osc.connect(g);
          g.connect(filter);
          sources.push(osc);
          nodes.push(osc, g);
          osc.start(now);
          osc.stop(now + dur + 0.012);

          addNoiseBurst(ctx, bus, sources, nodes, {
            start: now,
            dur: 0.018,
            peak: 0.015,
            freqStart: randRange(950, 1450),
            freqEnd: 620,
            q: 1.8,
          });

          osc.onended = release;
        } catch {
          release();
        }
      });
    },

    /** Chime when you tap a lotus. The notes depend on the current theme. */
    playLotus(themeIndex = 0) {
      const pool = LOTUS_POOLS[((themeIndex % LOTUS_POOLS.length) + LOTUS_POOLS.length) % LOTUS_POOLS.length];
      const noteIdx = pickVariant('lotus', pool.length);
      const freq = pool[noteIdx];
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const now = ctx.currentTime;
          const bus = ctx.createGain();
          bus.gain.setValueAtTime(randRange(0.058, 0.072), now);
          bus.connect(ctx.destination);
          nodes.push(bus);

          // Slight detune, and sometimes a fifth on top.
          const shimmer = 1 + randRange(-0.0025, 0.0025);
          const partials = [
            { mult: 1, peak: 0.72, dur: randRange(0.42, 0.54) },
            { mult: 2.0 * shimmer, peak: randRange(0.2, 0.28), dur: randRange(0.22, 0.3) },
          ];
          if (Math.random() < 0.55) {
            partials.push({ mult: 3.0 * shimmer, peak: 0.09, dur: 0.16 });
          }

          for (const p of partials) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq * p.mult, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(p.peak, now + randRange(0.009, 0.015));
            g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
            osc.connect(g);
            g.connect(bus);
            sources.push(osc);
            nodes.push(osc, g);
            osc.start(now);
            osc.stop(now + p.dur + 0.02);
          }
          sources[0].onended = release;
        } catch {
          release();
        }
      });
    },

    /** A piano note (C4 to G5) that varies a little each time. */
    playBarNote(index) {
      const freq = PIANO_FREQS[((index % PIANO_FREQS.length) + PIANO_FREQS.length) % PIANO_FREQS.length];
      ensureContext((ctx) => {
        const sources = [];
        const nodes = [];
        const release = trackVoice(sources, nodes);
        try {
          const now = ctx.currentTime;
          // Vary how hard and how bright each note is, like a person playing.
          const velocity = randRange(0.88, 1.12);
          const warmDetune = 1 + randRange(-0.0012, 0.0012);

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(Math.min(3400, freq * (3.8 + velocity * 0.6)), now);
          filter.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 1.4), now + randRange(0.38, 0.48));

          const bus = ctx.createGain();
          bus.gain.setValueAtTime(0.088 * velocity, now);
          filter.connect(bus);
          bus.connect(ctx.destination);
          nodes.push(filter, bus);

          // The soft hammer thump at the start.
          addNoiseBurst(ctx, bus, sources, nodes, {
            start: now,
            dur: 0.011,
            peak: 0.024 * velocity,
            filterType: 'lowpass',
            freqStart: Math.min(1800, freq * 2.6),
            freqEnd: Math.max(240, freq * 0.9),
            q: 0.8,
            attack: 0.0015,
          });

          // The main note plus a quiet 2nd and 3rd harmonic, so it sounds like a piano.
          const partials = [
            { type: 'triangle', mult: 1, peak: 0.85, attack: 0.006, decay: randRange(0.68, 0.78) },
            { type: 'sine', mult: 2 * warmDetune, peak: 0.25, attack: 0.004, decay: randRange(0.32, 0.38) },
            { type: 'sine', mult: 3 * warmDetune, peak: 0.075, attack: 0.003, decay: 0.16 },
          ];
          for (const p of partials) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = p.type;
            osc.frequency.setValueAtTime(freq * p.mult, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(p.peak, now + p.attack);
            g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
            osc.connect(g);
            g.connect(filter);
            sources.push(osc);
            nodes.push(osc, g);
            osc.start(now);
            osc.stop(now + p.decay + 0.02);
          }
          sources[sources.length - partials.length].onended = release;
        } catch {
          release();
        }
      });
    },

    dispose() {
      disposed = true;
      for (const release of voices) release();
      try {
        if (context && context.state !== 'closed') Promise.resolve(context.close()).catch(() => {});
      } catch { /* ignore */ }
      context = null;
      noiseBuffer = null;
    },
  };
}
