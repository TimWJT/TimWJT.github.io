/**
 * The koi pond simulation, with no drawing in here.
 * Koi have 12-node spines that never fold, grow when they eat, and the pond
 * cycles through spring, summer, rain, autumn, winter and night. You can drag
 * koi, lily pads and the water itself.
 */

export const POND_THEMES = ['calm', 'sakura', 'sunbeam', 'rain', 'autumn', 'winter', 'night'];
// Seconds per season. About 10.8s holding, then about 7.2s fading into the next one.
export const THEME_DURATION = 18;
const THEME_HOLD_FRAC = 0.60;

export const KOI_VARIETIES = [
  {
    // Kohaku: white with red patches
    name: 'kohaku-large',
    size: 58,
    baseSpeed: 33,
    outline: '#566d5e',
    bodyColor: '#fdfaf3',
    bodyShadow: '#dedad0',
    bodyHi: '#ffffff',
    finColor: 'rgba(252, 248, 240, 0.68)',
    finEdge: 'rgba(220, 224, 214, 0.45)',
    dorsalColor: 'rgba(255, 252, 245, 0.62)',
    barbelColor: '#e6b89c',
    patches: [
      { t: 0.14, side: 0.0, rx: 0.16, ry: 0.42, color: '#df4a2e', dark: '#bd3620', light: '#f06848' },
      { t: 0.42, side: 0.12, rx: 0.22, ry: 0.46, color: '#df4a2e', dark: '#bd3620', light: '#f06848' },
      { t: 0.70, side: -0.08, rx: 0.14, ry: 0.34, color: '#e45638', dark: '#c23c24', light: '#f37455' },
    ],
  },
  {
    // Yamabuki Ogon: gold
    name: 'yamabuki',
    size: 52,
    baseSpeed: 30,
    outline: '#6a6a44',
    bodyColor: '#f0bc42',
    bodyShadow: '#cc9124',
    bodyHi: '#fbe08a',
    finColor: 'rgba(248, 218, 128, 0.68)',
    finEdge: 'rgba(214, 174, 82, 0.45)',
    dorsalColor: 'rgba(255, 236, 168, 0.65)',
    barbelColor: '#d99c32',
    patches: [
      { t: 0.28, side: 0.0, rx: 0.24, ry: 0.38, color: '#e2a32e', dark: '#be801c', light: '#f7cf6a' },
      { t: 0.60, side: 0.0, rx: 0.18, ry: 0.30, color: '#f6cb5c', dark: '#d69c2c', light: '#fce396' },
    ],
  },
  {
    // Tancho: white with a red spot on the head
    name: 'tancho',
    size: 48,
    baseSpeed: 32,
    outline: '#586f60',
    bodyColor: '#fefcf7',
    bodyShadow: '#dfdcd2',
    bodyHi: '#ffffff',
    finColor: 'rgba(254, 252, 247, 0.70)',
    finEdge: 'rgba(218, 224, 214, 0.45)',
    dorsalColor: 'rgba(255, 254, 250, 0.66)',
    barbelColor: '#e2c2b2',
    patches: [
      { t: 0.11, side: 0.0, rx: 0.10, ry: 0.24, color: '#d43626', dark: '#ae261a', light: '#ec5644' },
    ],
  },
  {
    // Taisho Sanke: white with red patches and black flecks
    name: 'sanke',
    size: 50,
    baseSpeed: 29,
    outline: '#4f6256',
    bodyColor: '#fcf8ef',
    bodyShadow: '#dcd6c8',
    bodyHi: '#ffffff',
    finColor: 'rgba(252, 248, 238, 0.65)',
    finEdge: 'rgba(205, 212, 200, 0.45)',
    dorsalColor: 'rgba(252, 248, 240, 0.58)',
    barbelColor: '#dfb89e',
    patches: [
      { t: 0.20, side: -0.1, rx: 0.19, ry: 0.42, color: '#df5032', dark: '#bc3a22', light: '#f16d4c' },
      { t: 0.54, side: 0.12, rx: 0.20, ry: 0.40, color: '#df5032', dark: '#bc3a22', light: '#f16d4c' },
      { t: 0.34, side: 0.22, rx: 0.09, ry: 0.22, color: '#333932', dark: '#222621', light: '#4a5248' },
      { t: 0.68, side: -0.18, rx: 0.08, ry: 0.18, color: '#333932', dark: '#222621', light: '#4a5248' },
    ],
  },
  {
    // Showa: black with red and white markings
    name: 'showa',
    size: 46,
    baseSpeed: 31,
    outline: '#272e29',
    bodyColor: '#3a413b',
    bodyShadow: '#282e29',
    bodyHi: '#566058',
    finColor: 'rgba(246, 242, 234, 0.64)',
    finEdge: 'rgba(72, 82, 74, 0.45)',
    dorsalColor: 'rgba(246, 242, 232, 0.52)',
    barbelColor: '#768077',
    patches: [
      { t: 0.16, side: 0.10, rx: 0.16, ry: 0.38, color: '#e45638', dark: '#c03c22', light: '#f47456' },
      { t: 0.40, side: -0.14, rx: 0.17, ry: 0.38, color: '#fbf6ec', dark: '#dcd6c8', light: '#ffffff' },
      { t: 0.64, side: 0.08, rx: 0.15, ry: 0.34, color: '#e45638', dark: '#c03c22', light: '#f47456' },
    ],
  },
  {
    // Ochiba Shigure: orange-brown over pale grey
    name: 'ochiba-gold',
    size: 41,
    baseSpeed: 34,
    outline: '#5b6c63',
    bodyColor: '#e8ece6',
    bodyShadow: '#c7d0c7',
    bodyHi: '#f7faf6',
    finColor: 'rgba(238, 242, 234, 0.64)',
    finEdge: 'rgba(186, 198, 188, 0.45)',
    dorsalColor: 'rgba(244, 247, 242, 0.58)',
    barbelColor: '#c8a07a',
    patches: [
      { t: 0.24, side: -0.08, rx: 0.22, ry: 0.42, color: '#dc8d42', dark: '#b96e2c', light: '#eea962' },
      { t: 0.58, side: 0.12, rx: 0.18, ry: 0.34, color: '#d27c38', dark: '#ae6024', light: '#e89956' },
    ],
  },
  {
    // A smaller Kohaku
    name: 'kohaku-small',
    size: 42,
    baseSpeed: 36,
    outline: '#586f60',
    bodyColor: '#fcf8f0',
    bodyShadow: '#ded9ce',
    bodyHi: '#ffffff',
    finColor: 'rgba(252, 248, 240, 0.64)',
    finEdge: 'rgba(216, 222, 212, 0.44)',
    dorsalColor: 'rgba(255, 252, 245, 0.58)',
    barbelColor: '#e6b89c',
    patches: [
      { t: 0.22, side: 0.08, rx: 0.22, ry: 0.42, color: '#e85d3c', dark: '#c44226', light: '#f77b5a' },
      { t: 0.58, side: -0.10, rx: 0.17, ry: 0.34, color: '#de4d30', dark: '#ba3820', light: '#f06b4e' },
    ],
  },
  {
    // Hariwake: white and gold
    name: 'hariwake',
    size: 45,
    baseSpeed: 33,
    outline: '#5e6f5c',
    bodyColor: '#fdfaf1',
    bodyShadow: '#dfd9ca',
    bodyHi: '#ffffff',
    finColor: 'rgba(252, 246, 226, 0.66)',
    finEdge: 'rgba(218, 212, 186, 0.44)',
    dorsalColor: 'rgba(255, 250, 232, 0.60)',
    barbelColor: '#e2bd74',
    patches: [
      { t: 0.24, side: 0.10, rx: 0.22, ry: 0.40, color: '#ebb640', dark: '#c89226', light: '#f8d274' },
      { t: 0.60, side: -0.10, rx: 0.16, ry: 0.32, color: '#e2a432', dark: '#bf841e', light: '#f4c45c' },
    ],
  },
];

export const SPINE_SEGMENTS = 12;
export const MAX_PELLETS = 12;
export const MAX_RIPPLES = 28;
export const MAX_JOINT_BEND = 0.28;

const TWO_PI = Math.PI * 2;

export function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= TWO_PI;
  while (a < -Math.PI) a += TWO_PI;
  return a;
}

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function createRng(seed = 202604) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createKoi(variety, x, y, heading, phaseOffset = 0) {
  const segLen = variety.size / (SPINE_SEGMENTS - 0.5);
  const spine = [];
  for (let i = 0; i < SPINE_SEGMENTS; i += 1) {
    spine.push({
      x: x - Math.cos(heading) * segLen * i,
      y: y - Math.sin(heading) * segLen * i,
    });
  }
  return {
    variety,
    baseSize: variety.size,
    maxSize: variety.size * 2.25,
    targetSize: variety.size,
    size: variety.size,
    eatenCount: 0,
    segLen,
    x,
    y,
    heading,
    speed: variety.baseSpeed,
    targetSpeed: variety.baseSpeed,
    turnRate: 0,
    wanderAngle: heading,
    wanderTimer: 1.5 + phaseOffset * 0.6,
    phase: phaseOffset * 2.1,
    dartTimer: 0,
    spine,
  };
}

export function createLilyPads(width, height) {
  const minDim = Math.min(width, height);
  const scale = clamp(minDim / 300, 0.68, 1.18);
  const wide = width > 720;
  const specs = wide
    ? [
        { rx: 0.08, ry: 0.22, r: 30 * scale, notch: 0.55, hasFlower: true, tone: 0, phase: 0.2 },
        { rx: 0.14, ry: 0.13, r: 20 * scale, notch: 2.3, hasFlower: false, tone: 1, phase: 1.7 },
        { rx: 0.13, ry: 0.84, r: 19 * scale, notch: 5.4, hasFlower: false, tone: 2, phase: 2.9 },
        { rx: 0.92, ry: 0.76, r: 31 * scale, notch: 3.7, hasFlower: true, tone: 0, phase: 3.1 },
        { rx: 0.85, ry: 0.86, r: 19 * scale, notch: 5.1, hasFlower: false, tone: 2, phase: 4.5 },
        { rx: 0.91, ry: 0.21, r: 22 * scale, notch: 2.8, hasFlower: false, tone: 1, phase: 2.4 },
      ]
    : [
        { rx: 0.14, ry: 0.19, r: 28 * scale, notch: 0.55, hasFlower: true, tone: 0, phase: 0.2 },
        { rx: 0.23, ry: 0.11, r: 19 * scale, notch: 2.3, hasFlower: false, tone: 1, phase: 1.7 },
        { rx: 0.87, ry: 0.79, r: 30 * scale, notch: 3.7, hasFlower: false, tone: 0, phase: 3.1 },
        { rx: 0.77, ry: 0.88, r: 18 * scale, notch: 5.1, hasFlower: false, tone: 2, phase: 4.5 },
        ...(width > 420 ? [{ rx: 0.89, ry: 0.21, r: 21 * scale, notch: 2.8, hasFlower: false, tone: 1, phase: 2.4 }] : []),
      ];
  return specs.map((spec) => ({
    baseX: spec.rx * width,
    baseY: spec.ry * height,
    x: spec.rx * width,
    y: spec.ry * height,
    radius: spec.r,
    notch: spec.notch,
    hasFlower: spec.hasFlower,
    tone: spec.tone,
    phase: spec.phase,
    offsetX: 0,
    offsetY: 0,
    vx: 0,
    vy: 0,
    driftVx: 0,
    driftVy: 0,
  }));
}

export function createPebbles(width, height, seed = 4192) {
  const rng = createRng(seed);
  const clusters = width > 720
    ? [
        { rx: 0.05, ry: 0.14, kind: 0, tone: 0 },
        { rx: 0.09, ry: 0.25, kind: 3, tone: 1 },
        { rx: 0.17, ry: 0.12, kind: 2, tone: 2 },
        { rx: 0.07, ry: 0.78, kind: 1, tone: 1 },
        { rx: 0.12, ry: 0.87, kind: 3, tone: 0 },
        { rx: 0.23, ry: 0.86, kind: 2, tone: 0 },
        { rx: 0.44, ry: 0.89, kind: 2, tone: 2 },
        { rx: 0.48, ry: 0.85, kind: 3, tone: 1 },
        { rx: 0.78, ry: 0.12, kind: 2, tone: 1 },
        { rx: 0.84, ry: 0.16, kind: 3, tone: 0 },
        { rx: 0.94, ry: 0.30, kind: 1, tone: 2 },
        { rx: 0.75, ry: 0.83, kind: 0, tone: 1 },
        { rx: 0.80, ry: 0.76, kind: 3, tone: 2 },
        { rx: 0.93, ry: 0.88, kind: 2, tone: 0 },
      ]
    : [
        { rx: 0.09, ry: 0.15, kind: 1, tone: 0 },
        { rx: 0.18, ry: 0.26, kind: 3, tone: 1 },
        { rx: 0.11, ry: 0.82, kind: 0, tone: 1 },
        { rx: 0.20, ry: 0.88, kind: 3, tone: 2 },
        { rx: 0.36, ry: 0.90, kind: 2, tone: 0 },
        { rx: 0.64, ry: 0.11, kind: 2, tone: 2 },
        { rx: 0.73, ry: 0.16, kind: 3, tone: 0 },
        { rx: 0.88, ry: 0.28, kind: 1, tone: 1 },
        { rx: 0.79, ry: 0.82, kind: 2, tone: 1 },
        { rx: 0.89, ry: 0.89, kind: 3, tone: 0 },
      ];

  const radii = [
    { rx: 19, ry: 13 },
    { rx: 15, ry: 10 },
    { rx: 13, ry: 9 },
    { rx: 9, ry: 7 },
  ];

  return clusters.map((item) => {
    const dim = radii[item.kind % radii.length];
    return {
      x: clamp(item.rx * width + (rng() - 0.5) * 10, 18, Math.max(20, width - 18)),
      y: clamp(item.ry * height + (rng() - 0.5) * 8, 16, Math.max(18, height - 16)),
      rx: dim.rx,
      ry: dim.ry,
      kind: item.kind,
      tone: item.tone,
      angle: 0,
      color: 'rgba(154, 165, 148, 0.36)',
    };
  });
}

function createFireflies(width, height, rng) {
  const count = width > 720 ? 11 : 7;
  const list = [];
  for (let i = 0; i < count; i += 1) {
    // Spawn over a wide area so fireflies can wander on and off screen.
    const x = width * (-0.35 + rng() * 1.7);
    const y = height * (-0.4 + rng() * 1.8);
    const angle = rng() * TWO_PI;
    list.push({
      x,
      y,
      angle,
      speed: 14 + rng() * 20,
      turnTimer: 1 + rng() * 2.5,
      phase: rng() * TWO_PI,
    });
  }
  return list;
}

function createRaindrops(width, height, rng) {
  const count = width > 720 ? 18 : 11;
  const drops = [];
  for (let i = 0; i < count; i += 1) {
    const targetY = 18 + rng() * Math.max(40, height - 34);
    drops.push({
      x: rng() * width,
      y: targetY - rng() * (height + 90),
      targetY,
      vy: 230 + rng() * 90,
      vx: -34 - rng() * 16,
    });
  }
  return drops;
}

function createPetals(width, height, rng) {
  const count = width > 720 ? 18 : 11;
  const petals = [];
  for (let i = 0; i < count; i += 1) {
    const floating = i < Math.floor(count * 0.45);
    petals.push({
      x: rng() * width,
      y: floating ? 16 + rng() * Math.max(30, height - 32) : rng() * height,
      vx: floating ? -4 - rng() * 5 : -18 - rng() * 16,
      vy: floating ? 1 + (rng() - 0.5) * 4 : 18 + rng() * 16,
      z: floating ? 0 : 0.15 + rng() * 0.95,
      state: floating ? 'floating' : 'falling',
      age: floating ? rng() * 5 : 0,
      life: 5.5 + rng() * 4.5,
      phase: rng() * TWO_PI,
      sway: 12 + rng() * 14,
      tone: i % 3,
      size: rng() > 0.55 ? 1 : 0,
    });
  }
  return petals;
}

function createMapleLeaves(width, height, rng) {
  const count = width > 720 ? 11 : 7;
  const leaves = [];
  for (let i = 0; i < count; i += 1) {
    const floating = i < Math.floor(count * 0.45);
    leaves.push({
      x: rng() * width,
      y: floating ? 18 + rng() * Math.max(30, height - 36) : rng() * height,
      vx: floating ? -3 - rng() * 4 : -14 - rng() * 12,
      vy: floating ? (rng() - 0.5) * 3 : 16 + rng() * 12,
      z: floating ? 0 : 0.2 + rng() * 0.9,
      state: floating ? 'floating' : 'falling',
      age: floating ? rng() * 5 : 0,
      life: 6.5 + rng() * 5.0,
      phase: rng() * TWO_PI,
      sway: 14 + rng() * 14,
      tone: i % 3,
      flip: i % 2,
    });
  }
  return leaves;
}

function createSnowflakes(width, height, rng) {
  const count = width > 720 ? 30 : 18;
  const flakes = [];
  for (let i = 0; i < count; i += 1) {
    const targetY = 14 + rng() * Math.max(36, height - 28);
    flakes.push({
      x: rng() * width,
      y: rng() * height,
      targetY,
      vy: 20 + rng() * 22,
      vx: -6 - rng() * 8,
      phase: rng() * TWO_PI,
      swayFreq: 1.4 + rng() * 1.4,
      swayAmp: 10 + rng() * 14,
      crystal: i % 4 === 0,
    });
  }
  return flakes;
}

function createDragonflies(width, height, _pads, rng) {
  const count = width > 720 ? 3 : 2;
  const list = [];
  for (let i = 0; i < count; i += 1) {
    // Can start anywhere, on screen or off.
    const startX = width * (-0.45 + rng() * 1.9);
    const startY = height * (-0.55 + rng() * 2.1);
    const tx = width * (-0.45 + rng() * 1.9);
    const ty = height * (-0.55 + rng() * 2.1);
    list.push({
      x: startX,
      y: startY,
      tx,
      ty,
      heading: Math.atan2(ty - startY, tx - startX),
      mode: rng() < 0.45 ? 'hover' : 'dart',
      timer: 0.8 + rng() * 2.8,
      wingPhase: rng() * TWO_PI,
      tone: i % 2,
    });
  }
  return list;
}

function createStarReflections(width, height, rng) {
  const count = width > 720 ? 15 : 9;
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: width * (0.08 + rng() * 0.84),
      y: height * (0.1 + rng() * 0.8),
      phase: rng() * TWO_PI,
      speed: 1.3 + rng() * 1.6,
    });
  }
  return stars;
}

export function createPondState(width, height, seed = 202604) {
  const rng = createRng(seed);
  const w = Math.max(120, width);
  const h = Math.max(120, height);
  const count = w < 300 ? 4 : w < 420 ? 5 : w < 740 ? 6 : KOI_VARIETIES.length;
  const fish = [];
  for (let i = 0; i < count; i += 1) {
    const variety = KOI_VARIETIES[i % KOI_VARIETIES.length];
    const angle = (i / count) * TWO_PI + rng() * 0.6;
    const rx = w * (0.24 + rng() * 0.52);
    const ry = h * (0.24 + rng() * 0.52);
    fish.push(createKoi(variety, rx, ry, angle, i + rng()));
  }
  const pads = createLilyPads(w, h);
  return {
    width: w,
    height: h,
    time: 0,
    themeTime: 0,
    mood: POND_THEMES[0],
    rng,
    fish,
    pellets: [],
    ripples: [],
    pads,
    pebbles: createPebbles(w, h, seed + 97),
    petals: createPetals(w, h, rng),
    dragonflies: createDragonflies(w, h, pads, rng),
    raindrops: createRaindrops(w, h, rng),
    mapleLeaves: createMapleLeaves(w, h, rng),
    snowflakes: createSnowflakes(w, h, rng),
    fireflies: createFireflies(w, h, rng),
    stars: createStarReflections(w, h, rng),
    drag: null,
    pointer: { active: false, x: 0, y: 0, speed: 0, lastRippleTime: -1 },
  };
}

/**
 * Work out where we are in the theme cycle from `state.themeTime`.
 * Each theme holds for a while, then eases into the next one.
 */
export function getThemeCycle(state) {
  const count = POND_THEMES.length;
  const total = count * THEME_DURATION;
  const wrapped = ((state.themeTime % total) + total) % total;
  const rawIndex = Math.floor(wrapped / THEME_DURATION);
  const localFrac = (wrapped - rawIndex * THEME_DURATION) / THEME_DURATION;

  let blend = 0;
  if (localFrac > THEME_HOLD_FRAC) {
    const t = (localFrac - THEME_HOLD_FRAC) / (1 - THEME_HOLD_FRAC);
    // Cosine ease in and out
    blend = 0.5 - 0.5 * Math.cos(t * Math.PI);
  }

  const fromIndex = rawIndex % count;
  const toIndex = (fromIndex + 1) % count;

  const weightOf = (name) => {
    let w = 0;
    if (POND_THEMES[fromIndex] === name) w += 1 - blend;
    if (POND_THEMES[toIndex] === name) w += blend;
    return w;
  };

  const sakuraWeight = weightOf('sakura');
  const sunbeamWeight = weightOf('sunbeam');
  const rainWeight = weightOf('rain');
  const autumnWeight = weightOf('autumn');
  const winterWeight = weightOf('winter');
  const nightWeight = weightOf('night');

  return {
    fromIndex,
    toIndex,
    fromTheme: POND_THEMES[fromIndex],
    toTheme: POND_THEMES[toIndex],
    blend,
    sakuraWeight,
    sunbeamWeight,
    rainWeight,
    autumnWeight,
    sunsetWeight: autumnWeight,
    winterWeight,
    snowWeight: winterWeight,
    nightWeight,
    fireflyWeight: nightWeight,
    moonWeight: nightWeight,
  };
}

function rebuildSpineStraight(koi) {
  for (let i = 0; i < koi.spine.length; i += 1) {
    koi.spine[i].x = koi.x - Math.cos(koi.heading) * koi.segLen * i;
    koi.spine[i].y = koi.y - Math.sin(koi.heading) * koi.segLen * i;
  }
}

export function resizePondState(state, width, height) {
  const w = Math.max(120, width);
  const h = Math.max(120, height);
  const sx = w / state.width;
  const sy = h / state.height;
  state.width = w;
  state.height = h;
  for (const koi of state.fish) {
    koi.x = clamp(koi.x * sx, 24, w - 24);
    koi.y = clamp(koi.y * sy, 24, h - 24);
    rebuildSpineStraight(koi);
  }
  for (const pellet of state.pellets) {
    pellet.x = clamp(pellet.x * sx, 12, w - 12);
    pellet.y = clamp(pellet.y * sy, 12, h - 12);
  }
  state.pads = createLilyPads(w, h);
  state.pebbles = createPebbles(w, h, 4192);
  state.petals = createPetals(w, h, state.rng);
  state.dragonflies = createDragonflies(w, h, state.pads, state.rng);
  state.raindrops = createRaindrops(w, h, state.rng);
  state.mapleLeaves = createMapleLeaves(w, h, state.rng);
  state.snowflakes = createSnowflakes(w, h, state.rng);
  state.fireflies = createFireflies(w, h, state.rng);
  state.stars = createStarReflections(w, h, state.rng);
  state.drag = null;
}

export function spawnRipple(state, x, y, maxRadius = 44, strength = 0.42, lineWidth = 1.25) {
  if (state.ripples.length >= MAX_RIPPLES) state.ripples.shift();
  state.ripples.push({
    x,
    y,
    radius: 3,
    maxRadius,
    alpha: strength,
    initialAlpha: strength,
    speed: 30 + maxRadius * 0.45,
    lineWidth,
  });
}

export function dropPellet(state, x, y) {
  const px = clamp(x, 16, state.width - 16);
  const py = clamp(y, 16, state.height - 16);
  if (state.pellets.length >= MAX_PELLETS) state.pellets.shift();
  state.pellets.push({
    x: px,
    y: py,
    vx: (state.rng() - 0.5) * 6,
    vy: (state.rng() - 0.5) * 6,
    age: 0,
    radius: 2.6 + state.rng() * 0.8,
  });
  spawnRipple(state, px, py, 46, 0.48, 1.35);
  spawnRipple(state, px, py, 26, 0.34, 1.0);
}

/** Work out what was clicked. Checks lotus, then koi, then lily pad, then open water. */
export function hitTestPond(state, x, y) {
  // 1. The lotus sits on top of its pad.
  for (const pad of state.pads) {
    if (!pad.hasFlower) continue;
    const d = Math.hypot(x - pad.x, y - pad.y);
    if (d <= Math.max(14, pad.radius * 0.62)) {
      return { kind: 'lotus', pad };
    }
  }

  // 2. Koi, biggest first, checked along their body.
  const ordered = [...state.fish].sort((a, b) => b.size - a.size);
  for (const koi of ordered) {
    const grabRadius = Math.max(14, koi.size * 0.28);
    for (let s = 0; s <= 7 && s < koi.spine.length; s += 1) {
      if (Math.hypot(x - koi.spine[s].x, y - koi.spine[s].y) <= grabRadius) {
        return { kind: 'koi', koi };
      }
    }
  }

  // 3. Lily pads.
  for (const pad of state.pads) {
    if (Math.hypot(x - pad.x, y - pad.y) <= pad.radius + 4) {
      return { kind: 'pad', pad };
    }
  }

  return { kind: 'water' };
}

export const KOI_PICKUP_HOLD_S = 0.2;
export const DRAG_THRESHOLD_PX = 8;

export function startDrag(state, x, y) {
  const px = clamp(x, 0, state.width);
  const py = clamp(y, 0, state.height);
  const hit = hitTestPond(state, px, py);

  if (hit.kind === 'koi') {
    const { koi } = hit;
    // Don't grab anything until it's held for KOI_PICKUP_HOLD_S or dragged DRAG_THRESHOLD_PX,
    // so a quick click over a bunch of fish drops food instead of picking one up.
    state.drag = {
      kind: 'koi',
      koi,
      engaged: false,
      baseHeading: koi.heading,
      holdTime: 0,
      dripTimer: 0.08,
      offsetX: koi.x - px,
      offsetY: koi.y - py,
      startX: px,
      startY: py,
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      moved: false,
      lastRipple: state.time,
    };
    return state.drag;
  }

  if (hit.kind === 'lotus' || hit.kind === 'pad') {
    const { pad } = hit;
    pad.driftVx = 0;
    pad.driftVy = 0;
    state.drag = {
      kind: 'pad',
      pad,
      isLotus: hit.kind === 'lotus',
      offsetX: pad.baseX - px,
      offsetY: pad.baseY - py,
      startX: px,
      startY: py,
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      moved: false,
      lastRipple: state.time,
    };
    return state.drag;
  }

  state.drag = {
    kind: 'water',
    startX: px,
    startY: py,
    x: px,
    y: py,
    vx: 0,
    vy: 0,
    moved: false,
    lastRipple: state.time,
  };
  return state.drag;
}

function engageKoiPickup(state, drag) {
  if (drag.engaged) return;
  drag.engaged = true;
  drag.baseHeading = drag.koi.heading;
  drag.offsetX = drag.koi.x - drag.x;
  drag.offsetY = drag.koi.y - drag.y;
  spawnRipple(state, drag.koi.x, drag.koi.y, 34, 0.48, 1.2);
}

export function moveDrag(state, x, y, rawDt = 1 / 60) {
  const drag = state.drag;
  if (!drag) return;
  const dt = clamp(rawDt, 0.008, 0.06);
  const px = clamp(x, 0, state.width);
  const py = clamp(y, 0, state.height);
  const dx = px - drag.x;
  const dy = py - drag.y;
  drag.vx = drag.vx * 0.55 + (dx / dt) * 0.45;
  drag.vy = drag.vy * 0.55 + (dy / dt) * 0.45;
  drag.x = px;
  drag.y = py;

  if (!drag.moved && Math.hypot(px - drag.startX, py - drag.startY) >= DRAG_THRESHOLD_PX) {
    drag.moved = true;
  }

  if (drag.kind === 'koi') {
    if (!drag.engaged) {
      if (!drag.moved) return;
      engageKoiPickup(state, drag);
    }
    const { koi } = drag;
    const edgePad = clamp(koi.size * 0.18, 10, 22);
    const nx = clamp(px + drag.offsetX, edgePad, state.width - edgePad);
    const ny = clamp(py + drag.offsetY, edgePad, state.height - edgePad);
    const mdx = nx - koi.x;
    const mdy = ny - koi.y;
    const moveDist = Math.hypot(mdx, mdy);
    koi.x = nx;
    koi.y = ny;
    if (moveDist > 1.2) {
      const targetAngle = Math.atan2(mdy, mdx);
      const diff = wrapAngle(targetAngle - drag.baseHeading);
      drag.baseHeading = wrapAngle(drag.baseHeading + clamp(diff, -0.32, 0.32));
    }
    koi.phase += dt * 18;
    koi.heading = wrapAngle(drag.baseHeading + Math.sin(koi.phase * 0.9) * 0.22);
    updateHeldSpine(koi, drag.baseHeading);
    if (state.time - drag.lastRipple > 0.08 && moveDist > 2) {
      drag.lastRipple = state.time;
      spawnRipple(state, koi.x + 6, koi.y + 8, 26, 0.36, 1.0);
    }
    return;
  }

  if (drag.kind === 'pad' && drag.moved) {
    const { pad } = drag;
    const padMargin = Math.max(16, pad.radius * 0.65);
    pad.baseX = clamp(px + drag.offsetX, padMargin, state.width - padMargin);
    pad.baseY = clamp(py + drag.offsetY, padMargin, state.height - padMargin);
    pad.offsetX = 0;
    pad.offsetY = 0;
    pad.x = pad.baseX;
    pad.y = pad.baseY;
    if (state.time - drag.lastRipple > 0.09 && Math.hypot(dx, dy) > 2) {
      drag.lastRipple = state.time;
      spawnRipple(state, pad.x, pad.y, pad.radius + 14, 0.32, 1.0);
    }
    return;
  }

  if (drag.kind === 'water' && drag.moved) {
    // Push a water current along the drag.
    const speed = Math.hypot(drag.vx, drag.vy);
    const impulseX = clamp(drag.vx, -360, 360);
    const impulseY = clamp(drag.vy, -360, 360);

    for (const pad of state.pads) {
      const dist = Math.hypot(pad.x - px, pad.y - py);
      if (dist < 110) {
        const falloff = 1 - dist / 110;
        pad.vx += impulseX * 0.14 * falloff * dt;
        pad.vy += impulseY * 0.14 * falloff * dt;
      }
    }
    for (const pellet of state.pellets) {
      const dist = Math.hypot(pellet.x - px, pellet.y - py);
      if (dist < 105) {
        const falloff = 1 - dist / 105;
        pellet.vx += impulseX * 0.42 * falloff * dt;
        pellet.vy += impulseY * 0.42 * falloff * dt;
      }
    }
    // The current pushes floating petals and leaves too.
    for (const group of [state.petals, state.mapleLeaves]) {
      for (const item of group) {
        if (item.state !== 'floating') continue;
        const dist = Math.hypot(item.x - px, item.y - py);
        if (dist < 110) {
          const falloff = 1 - dist / 110;
          item.vx += impulseX * 0.32 * falloff * dt;
          item.vy += impulseY * 0.32 * falloff * dt;
        }
      }
    }
    for (const koi of state.fish) {
      const dist = Math.hypot(koi.x - px, koi.y - py);
      if (dist < 120 && speed > 40) {
        const currentAngle = Math.atan2(impulseY, impulseX);
        koi.wanderAngle = wrapAngle(koi.wanderAngle + wrapAngle(currentAngle - koi.wanderAngle) * 0.35);
      }
    }

    if (state.time - drag.lastRipple > 0.065 && Math.hypot(dx, dy) > 2) {
      drag.lastRipple = state.time;
      spawnRipple(state, px, py, clamp(24 + speed * 0.04, 24, 46), 0.38, 1.1);
    }
  }
}

export function endDrag(state) {
  const drag = state.drag;
  state.drag = null;
  if (!drag) return { action: 'none' };

  if (drag.kind === 'koi') {
    if (!drag.engaged) {
      // Let go quickly without dragging, so it counts as feeding where you clicked.
      dropPellet(state, drag.x, drag.y);
      return { action: 'feed' };
    }
    const { koi } = drag;
    const speed = Math.hypot(drag.vx, drag.vy);
    if (speed > 45) {
      koi.heading = Math.atan2(drag.vy, drag.vx);
      koi.wanderAngle = koi.heading;
      koi.speed = clamp(speed * 0.42, koi.variety.baseSpeed * 1.4, koi.variety.baseSpeed * 2.8);
      koi.dartTimer = 0.65;
    } else {
      koi.dartTimer = 0.28;
    }
    spawnRipple(state, koi.x, koi.y, 44, 0.50, 1.25);
    return { action: 'release-koi', speed, sizeRatio: clamp((koi.size - 34) / 81, 0, 1) };
  }

  if (drag.kind === 'pad') {
    const { pad } = drag;
    if (!drag.moved && drag.isLotus) {
      // Lotus chime and two ripples. Themes change on their own now, so this doesn't switch them.
      pad.vx += (state.rng() - 0.5) * 14;
      pad.vy += (state.rng() - 0.5) * 14;
      spawnRipple(state, pad.x, pad.y, pad.radius + 30, 0.52, 1.3);
      spawnRipple(state, pad.x, pad.y, pad.radius + 14, 0.38, 1.0);
      return { action: 'lotus' };
    }
    if (!drag.moved) {
      pad.vx += (state.rng() - 0.5) * 18;
      pad.vy += (state.rng() - 0.5) * 18;
      spawnRipple(state, pad.x, pad.y, pad.radius + 18, 0.38, 1.1);
      return { action: 'tap-pad' };
    }
    // A dragged lily pad keeps gliding a bit after you let go.
    pad.driftVx = clamp(drag.vx * 0.24, -120, 120);
    pad.driftVy = clamp(drag.vy * 0.24, -120, 120);
    spawnRipple(state, pad.x, pad.y, pad.radius + 20, 0.36, 1.1);
    return { action: 'release-pad' };
  }

  if (drag.kind === 'water') {
    if (!drag.moved) {
      dropPellet(state, drag.x, drag.y);
      return { action: 'feed' };
    }
    return { action: 'stir' };
  }

  return { action: 'none' };
}

export function movePointer(state, x, y, speed = 0) {
  const px = clamp(x, 0, state.width);
  const py = clamp(y, 0, state.height);
  state.pointer.active = true;
  state.pointer.x = px;
  state.pointer.y = py;
  state.pointer.speed = speed;

  if (state.drag) return;

  if (state.time - state.pointer.lastRippleTime > 0.11 && speed > 45) {
    state.pointer.lastRippleTime = state.time;
    const rad = clamp(22 + speed * 0.04, 22, 48);
    spawnRipple(state, px, py, rad, clamp(0.18 + speed * 0.0003, 0.18, 0.38), 1.05);
  }

  // Fast swipes scare nearby koi and they dart away.
  if (speed > 380) {
    for (const koi of state.fish) {
      const dx = koi.x - px;
      const dy = koi.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 105 && dist > 1) {
        koi.wanderAngle = Math.atan2(dy, dx);
        koi.dartTimer = 0.75;
        koi.targetSpeed = koi.variety.baseSpeed * 2.3;
      }
    }
  }
}

export function leavePointer(state) {
  state.pointer.active = false;
  state.pointer.speed = 0;
}

/**
 * Makes a picked up koi wriggle.
 * Every joint stays within MAX_JOINT_BEND so even the biggest koi
 * never folds onto itself.
 */
function updateHeldSpine(koi, baseHeading) {
  const { spine, segLen, phase } = koi;
  // Small side to side tug around where it's held.
  const perpX = -Math.sin(baseHeading);
  const perpY = Math.cos(baseHeading);
  const headJitter = Math.sin(phase * 1.05) * 1.8;
  spine[0].x = koi.x + perpX * headJitter;
  spine[0].y = koi.y + perpY * headJitter;

  let prevDir = wrapAngle(koi.heading + Math.PI);
  for (let s = 1; s < spine.length; s += 1) {
    const prev = spine[s - 1];
    const curr = spine[s];
    const t = s / (spine.length - 1);
    const jointLimit = MAX_JOINT_BEND * (0.68 + 0.32 * t);
    // A wave that travels from the shoulders to the tail.
    const wave = Math.sin(phase * 1.15 - s * 0.68) * jointLimit * (0.65 + 0.35 * t);
    const dir = wrapAngle(prevDir + clamp(wave, -jointLimit, jointLimit));
    curr.x = prev.x + Math.cos(dir) * segLen;
    curr.y = prev.y + Math.sin(dir) * segLen;
    prevDir = dir;
  }
}

/**
 * Each spine node follows the one in front, with a limit on how far each joint
 * can bend. That way even the 2.25x size koi can turn sharply or be dragged
 * without folding onto itself.
 */
function updateConstrainedSpine(koi, dt) {
  const { spine, segLen, heading, phase } = koi;
  spine[0].x = koi.x;
  spine[0].y = koi.y;

  let prevDir = wrapAngle(heading + Math.PI);

  for (let s = 1; s < spine.length; s += 1) {
    const prev = spine[s - 1];
    const curr = spine[s];
    const t = s / (spine.length - 1);

    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy);
    const rawDir = dist > 0.001 ? Math.atan2(dy, dx) : prevDir;

    const swayOffset = Math.sin(phase - s * 0.56) * (0.04 + 0.13 * t * t);
    const targetDir = wrapAngle(rawDir + swayOffset * dt * 10);

    const jointLimit = MAX_JOINT_BEND * (0.62 + 0.38 * t);
    const delta = clamp(wrapAngle(targetDir - prevDir), -jointLimit, jointLimit);
    const constrainedDir = wrapAngle(prevDir + delta);

    curr.x = prev.x + Math.cos(constrainedDir) * segLen;
    curr.y = prev.y + Math.sin(constrainedDir) * segLen;
    prevDir = constrainedDir;
  }
}

export function stepPond(state, rawDt) {
  const dt = clamp(rawDt, 0.001, 0.05);
  const themeDt = clamp(rawDt, 0.001, 1.5);
  state.time += dt;
  state.themeTime += themeDt;
  const { width, height, fish, pellets, ripples, pads, pointer, drag } = state;
  const eaten = [];
  const cycle = getThemeCycle(state);
  state.mood = cycle.blend < 0.5 ? cycle.fromTheme : cycle.toTheme;

  // Food pellets drift on the surface.
  for (let i = pellets.length - 1; i >= 0; i -= 1) {
    const pellet = pellets[i];
    pellet.age += dt;
    pellet.vx *= Math.exp(-2.2 * dt);
    pellet.vy *= Math.exp(-2.2 * dt);
    pellet.x = clamp(pellet.x + pellet.vx * dt, 14, width - 14);
    pellet.y = clamp(pellet.y + pellet.vy * dt, 14, height - 14);
    if (pellet.age > 24) pellets.splice(i, 1);
  }

  // Used for both petals and maple leaves, which fall and then float.
  const stepFallingFloaters = (items, weight, driftVx, fallSpeed, rippleRadius) => {
    for (const item of items) {
      if (item.state === 'falling') {
        item.z -= dt * fallSpeed;
        const flutter = Math.sin(state.time * 2.4 + item.phase) * item.sway;
        item.x += (item.vx + flutter) * dt;
        item.y += item.vy * dt;
        if (item.z <= 0) {
          item.z = 0;
          item.state = 'floating';
          item.age = 0;
          item.vx = driftVx * (0.7 + state.rng() * 0.6);
          item.vy = (state.rng() - 0.5) * 4;
          item.x = clamp(item.x, 12, width - 12);
          item.y = clamp(item.y, 12, height - 12);
          if (state.rng() < 0.45 * weight) {
            spawnRipple(state, item.x, item.y, rippleRadius, 0.24 * weight, 1.0);
          }
        } else if (item.x < -18 || item.y > height + 18) {
          item.x = state.rng() * (width + 80);
          item.y = -12 - state.rng() * 40;
          item.z = 0.7 + state.rng() * 0.4;
        }
      } else {
        item.age += dt;
        item.vx += (driftVx - item.vx) * Math.min(1, dt * 1.4);
        item.vy *= Math.exp(-1.8 * dt);
        // Koi swimming underneath nudge floating petals and leaves.
        for (const koi of fish) {
          const dx = item.x - koi.x;
          const dy = item.y - koi.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 28 && dist > 1) {
            item.vx += (dx / dist) * 14 * dt;
            item.vy += (dy / dist) * 14 * dt;
          }
        }
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        if (item.age >= item.life || item.x < -14 || item.x > width + 14 || item.y < -14 || item.y > height + 14) {
          item.state = 'falling';
          item.z = 0.85 + state.rng() * 0.35;
          item.age = 0;
          item.x = width * (0.15 + state.rng() * 1.05);
          item.y = -10 - state.rng() * 35;
          item.vx = driftVx * 3.2 - state.rng() * 12;
          item.vy = 16 + state.rng() * 14;
        }
      }
    }
  };

  // 1. Spring: cherry blossom petals falling and floating.
  if (cycle.sakuraWeight > 0.04) {
    stepFallingFloaters(state.petals, cycle.sakuraWeight, -5.5, 0.24, 15);
  }

  // 2. Summer: dragonflies that fly around anywhere, on or off screen.
  if (cycle.sunbeamWeight > 0.04) {
    const minX = -width * 0.55;
    const maxX = width * 1.55;
    const minY = -height * 0.65;
    const maxY = height * 1.65;
    for (const df of state.dragonflies) {
      df.wingPhase += dt * 42;
      df.timer -= dt;
      // Dragonflies fly off if the pointer gets close.
      if (pointer.active && Math.hypot(pointer.x - df.x, pointer.y - df.y) < 64 && df.mode === 'hover') {
        df.timer = 0;
      }
      if (df.mode === 'hover') {
        df.x += Math.sin(state.time * 3.4 + df.wingPhase * 0.05) * 6 * dt;
        df.y += Math.cos(state.time * 2.8 + df.wingPhase * 0.04) * 5 * dt;
        if (df.timer <= 0) {
          df.mode = 'dart';
          // Pick a random spot to fly to. Off screen, open water, or sometimes near a lily pad.
          if (pads.length > 0 && state.rng() < 0.25) {
            const pad = pads[Math.floor(state.rng() * pads.length)];
            df.tx = pad.x + (state.rng() - 0.5) * pad.radius * 1.4;
            df.ty = pad.y + (state.rng() - 0.5) * pad.radius * 1.4;
          } else {
            df.tx = minX + state.rng() * (maxX - minX);
            df.ty = minY + state.rng() * (maxY - minY);
          }
          df.timer = 1.2 + state.rng() * 3.0;
        }
      } else {
        const dx = df.tx - df.x;
        const dy = df.ty - df.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 8 || df.timer <= 0) {
          df.mode = state.rng() < 0.55 ? 'hover' : 'dart';
          if (df.mode === 'dart') {
            df.tx = minX + state.rng() * (maxX - minX);
            df.ty = minY + state.rng() * (maxY - minY);
          }
          df.timer = 1.0 + state.rng() * 3.2;
        } else {
          const desired = Math.atan2(dy, dx);
          df.heading = wrapAngle(df.heading + wrapAngle(desired - df.heading) * Math.min(1, dt * 8));
          const speed = clamp(dist * 2.6, 55, 220);
          df.x += Math.cos(df.heading) * speed * dt;
          df.y += Math.sin(df.heading) * speed * dt;
        }
      }
    }
  }

  // 3. Rain: streaks, splash ripples and the pads bob a bit.
  if (cycle.rainWeight > 0.04) {
    for (const drop of state.raindrops) {
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.y >= drop.targetY) {
        if (state.rng() < cycle.rainWeight) {
          spawnRipple(state, drop.x, drop.targetY, 18 + state.rng() * 14, 0.34 * cycle.rainWeight, 1.0);
          for (const pad of pads) {
            if (Math.hypot(drop.x - pad.x, drop.targetY - pad.y) < pad.radius + 6) {
              pad.vx += (state.rng() - 0.5) * 6 * cycle.rainWeight;
              pad.vy += (state.rng() - 0.5) * 6 * cycle.rainWeight;
            }
          }
        }
        drop.targetY = 18 + state.rng() * Math.max(40, height - 34);
        drop.x = state.rng() * (width + 60);
        drop.y = -12 - state.rng() * 90;
      }
    }
  }

  // 4. Autumn: maple leaves falling and floating.
  if (cycle.autumnWeight > 0.04) {
    stepFallingFloaters(state.mapleLeaves, cycle.autumnWeight, -4.2, 0.2, 18);
  }

  // 5. Winter: snowflakes that melt into ripples when they land.
  if (cycle.winterWeight > 0.04) {
    for (const flake of state.snowflakes) {
      const sway = Math.sin(state.time * flake.swayFreq + flake.phase) * flake.swayAmp;
      flake.x += (flake.vx + sway) * dt;
      flake.y += flake.vy * dt;
      if (flake.y >= flake.targetY || flake.y > height + 8 || flake.x < -12) {
        if (flake.y >= flake.targetY && state.rng() < 0.28 * cycle.winterWeight) {
          spawnRipple(state, clamp(flake.x, 12, width - 12), flake.targetY, 13 + state.rng() * 8, 0.24 * cycle.winterWeight, 1.0);
        }
        flake.targetY = 16 + state.rng() * Math.max(36, height - 28);
        flake.x = state.rng() * (width + 40);
        flake.y = -8 - state.rng() * 50;
      }
    }
  }

  // 6. Night: fireflies wandering around, on and off screen.
  if (cycle.fireflyWeight > 0.04) {
    const padX = width * 0.45;
    const padY = height * 0.5;
    for (const fly of state.fireflies) {
      fly.turnTimer -= dt;
      if (fly.turnTimer <= 0) {
        fly.turnTimer = 0.9 + state.rng() * 2.4;
        fly.angle = wrapAngle(fly.angle + (state.rng() - 0.5) * 2.4);
      }
      fly.x += Math.cos(fly.angle) * fly.speed * dt;
      fly.y += Math.sin(fly.angle) * fly.speed * dt;
      // Wrap them around once they're well off screen so they don't get lost for good.
      if (fly.x < -padX) fly.x = width + padX;
      else if (fly.x > width + padX) fly.x = -padX;
      if (fly.y < -padY) fly.y = height + padY;
      else if (fly.y > height + padY) fly.y = -padY;
    }
  }

  // Ripples grow and fade.
  for (let i = ripples.length - 1; i >= 0; i -= 1) {
    const r = ripples[i];
    r.radius += r.speed * dt;
    const progress = r.radius / r.maxRadius;
    r.alpha = r.initialAlpha * (1 - progress) * (1 - progress);
    if (progress >= 1 || r.alpha < 0.008) ripples.splice(i, 1);
  }

  // Holding on a koi for KOI_PICKUP_HOLD_S picks it up.
  if (drag?.kind === 'koi' && !drag.engaged) {
    drag.holdTime += dt;
    if (drag.holdTime >= KOI_PICKUP_HOLD_S) {
      engageKoiPickup(state, drag);
    }
  }

  for (let i = 0; i < fish.length; i += 1) {
    const koi = fish[i];
    if (drag?.kind === 'koi' && drag.engaged && drag.koi === koi) {
      // A held koi flops around and drips water onto the pond.
      drag.holdTime += dt;
      koi.phase += dt * 21;
      koi.heading = wrapAngle(drag.baseHeading + Math.sin(koi.phase * 1.05) * 0.24);
      updateHeldSpine(koi, drag.baseHeading);
      drag.dripTimer -= dt;
      if (drag.dripTimer <= 0) {
        drag.dripTimer = 0.16 + state.rng() * 0.12;
        const dripNode = koi.spine[Math.min(koi.spine.length - 1, Math.floor(state.rng() * 8) + 2)];
        spawnRipple(state, dripNode.x + 8, dripNode.y + 11, 18 + state.rng() * 10, 0.36, 1.0);
      }
      continue;
    }

    if (koi.dartTimer > 0) koi.dartTimer = Math.max(0, koi.dartTimer - dt);

    const sizeScale = clamp(koi.baseSize / koi.size, 0.52, 1.05);
    const margin = clamp(Math.max(44, koi.size * 0.65), 36, Math.min(width, height) * 0.34);

    // 1. Go for the nearest food if not scared.
    let targetPellet = null;
    let targetPelletIndex = -1;
    let nearestDist = 280;
    if (koi.dartTimer <= 0 && pellets.length > 0) {
      for (let p = 0; p < pellets.length; p += 1) {
        const d = Math.hypot(pellets[p].x - koi.x, pellets[p].y - koi.y);
        if (d < nearestDist) {
          nearestDist = d;
          targetPellet = pellets[p];
          targetPelletIndex = p;
        }
      }
    }

    let desiredAngle = koi.wanderAngle;
    const seasonPace = 1 + cycle.sunbeamWeight * 0.1 - cycle.winterWeight * 0.28;
    let desiredSpeed = koi.variety.baseSpeed * (0.9 + 0.1 * sizeScale) * seasonPace;
    let turnStrength = 2.0 * sizeScale;

    if (koi.dartTimer > 0) {
      desiredSpeed = koi.variety.baseSpeed * (1.45 + koi.dartTimer * 1.05);
      turnStrength = 4.2 * sizeScale;
    } else if (targetPellet) {
      desiredAngle = Math.atan2(targetPellet.y - koi.y, targetPellet.x - koi.x);
      desiredSpeed = koi.variety.baseSpeed * clamp(1.3 + (nearestDist / 170) * 0.55, 1.3, 1.95);
      turnStrength = 3.6 * sizeScale;
      const eatRadius = 11 + koi.size * 0.15;
      if (nearestDist < eatRadius) {
        pellets.splice(targetPelletIndex, 1);
        koi.eatenCount += 1;
        const remaining = Math.max(0, koi.maxSize - koi.targetSize);
        const span = Math.max(1, koi.maxSize - koi.baseSize);
        const growth = remaining > 0 ? Math.min(remaining, 1.4 + 4.4 * (remaining / span)) : 0;
        koi.targetSize = Math.min(koi.maxSize, koi.targetSize + growth);
        spawnRipple(state, koi.x, koi.y, 26 + koi.size * 0.28, 0.42, 1.1);
        eaten.push({
          x: koi.x,
          y: koi.y,
          size: koi.size,
          sizeRatio: clamp((koi.size - 34) / 81, 0, 1),
        });
        koi.wanderAngle = koi.heading + (state.rng() - 0.5) * 0.9;
        koi.wanderTimer = 1.6;
      }
    } else {
      koi.wanderTimer -= dt;
      if (koi.wanderTimer <= 0) {
        koi.wanderTimer = 1.8 + state.rng() * 2.6;
        koi.wanderAngle = wrapAngle(koi.heading + (state.rng() - 0.5) * 1.15);
      }

      if (pointer.active && !drag && pointer.speed < 130) {
        const dx = pointer.x - koi.x;
        const dy = pointer.y - koi.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 34 && dist < 145) {
          const toPointer = Math.atan2(dy, dx);
          desiredAngle = wrapAngle(desiredAngle + wrapAngle(toPointer - desiredAngle) * 0.35);
          desiredSpeed = koi.variety.baseSpeed * 1.1;
        }
      }
    }

    // 2. Keep a bit of space from other koi.
    let sepX = 0;
    let sepY = 0;
    for (let j = 0; j < fish.length; j += 1) {
      if (i === j) continue;
      const other = fish[j];
      const dx = koi.x - other.x;
      const dy = koi.y - other.y;
      const dist = Math.hypot(dx, dy);
      const minGap = (koi.size + other.size) * 0.44;
      if (dist > 0.1 && dist < minGap) {
        const push = (minGap - dist) / minGap;
        sepX += (dx / dist) * push;
        sepY += (dy / dist) * push;
      }
    }

    // 3. Steer away from the pond edges.
    let wallX = 0;
    let wallY = 0;
    if (koi.x < margin) wallX += (margin - koi.x) / margin;
    if (koi.x > width - margin) wallX -= (koi.x - (width - margin)) / margin;
    if (koi.y < margin) wallY += (margin - koi.y) / margin;
    if (koi.y > height - margin) wallY -= (koi.y - (height - margin)) / margin;

    if (Math.abs(wallX) > 0.001 || Math.abs(wallY) > 0.001) {
      const steerX = Math.cos(desiredAngle) + wallX * 2.8 + sepX * 0.9;
      const steerY = Math.sin(desiredAngle) + wallY * 2.8 + sepY * 0.9;
      desiredAngle = Math.atan2(steerY, steerX);
      koi.wanderAngle = desiredAngle;
      turnStrength = Math.max(turnStrength, 3.1 * sizeScale);
    } else if (Math.abs(sepX) > 0.001 || Math.abs(sepY) > 0.001) {
      const steerX = Math.cos(desiredAngle) + sepX * 0.85;
      const steerY = Math.sin(desiredAngle) + sepY * 0.85;
      desiredAngle = Math.atan2(steerY, steerX);
    }

    if (koi.size !== koi.targetSize) {
      koi.size += (koi.targetSize - koi.size) * Math.min(1, dt * 4.5);
      if (Math.abs(koi.targetSize - koi.size) < 0.05) koi.size = koi.targetSize;
      koi.segLen = koi.size / (SPINE_SEGMENTS - 0.5);
    }

    const diff = wrapAngle(desiredAngle - koi.heading);
    const maxStep = turnStrength * dt;
    koi.heading = wrapAngle(koi.heading + clamp(diff, -maxStep, maxStep));
    koi.speed += (desiredSpeed - koi.speed) * Math.min(1, dt * 3.5);
    koi.phase += dt * (3.2 + koi.speed * 0.062) * (0.78 + 0.22 * sizeScale);

    const headSway = Math.sin(koi.phase) * 0.04;
    const edgePad = clamp(koi.size * 0.18, 10, 22);
    koi.x = clamp(koi.x + Math.cos(koi.heading + headSway) * koi.speed * dt, edgePad, width - edgePad);
    koi.y = clamp(koi.y + Math.sin(koi.heading + headSway) * koi.speed * dt, edgePad, height - edgePad);

    updateConstrainedSpine(koi, dt);

    for (const pad of pads) {
      if (drag?.kind === 'pad' && drag.pad === pad) continue;
      const dx = pad.x - koi.x;
      const dy = pad.y - koi.y;
      const dist = Math.hypot(dx, dy);
      if (dist < pad.radius + 10 && dist > 1) {
        pad.vx += (dx / dist) * 5 * dt;
        pad.vy += (dy / dist) * 5 * dt;
      }
    }
  }

  // Dragged lily pads glide, and all pads bob on the water.
  for (const pad of pads) {
    if (drag?.kind === 'pad' && drag.pad === pad && drag.moved) continue;
    if (Math.abs(pad.driftVx) + Math.abs(pad.driftVy) > 0.4) {
      const padMargin = Math.max(16, pad.radius * 0.65);
      pad.baseX = clamp(pad.baseX + pad.driftVx * dt, padMargin, width - padMargin);
      pad.baseY = clamp(pad.baseY + pad.driftVy * dt, padMargin, height - padMargin);
      pad.driftVx *= Math.exp(-3.4 * dt);
      pad.driftVy *= Math.exp(-3.4 * dt);
    } else {
      pad.driftVx = 0;
      pad.driftVy = 0;
    }
    pad.vx += (-pad.offsetX * 4.2 - pad.vx * 3.0) * dt;
    pad.vy += (-pad.offsetY * 4.2 - pad.vy * 3.0) * dt;
    pad.offsetX = clamp(pad.offsetX + pad.vx * dt, -10, 10);
    pad.offsetY = clamp(pad.offsetY + pad.vy * dt, -10, 10);
    pad.x = pad.baseX + pad.offsetX + Math.sin(state.time * 0.45 + pad.phase) * 1.4;
    pad.y = pad.baseY + pad.offsetY + Math.cos(state.time * 0.38 + pad.phase) * 1.1;
  }
  return { eaten };
}
