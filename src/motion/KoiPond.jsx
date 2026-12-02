import { useEffect, useRef } from 'react';
import {
  KOI_VARIETIES,
  POND_THEMES,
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
} from './koiSim';
import { createSynth } from './pondAudio';
import './KoiPond.css';

const PIXEL_SCALE = 3;
const WIDTH_PROFILE = [0.23, 0.42, 0.50, 0.48, 0.43, 0.37, 0.30, 0.23, 0.17, 0.12, 0.08, 0.045];

// The pond only draws at 30 fps, which is plenty for pixel art and saves a lot
// on high refresh rate screens. It goes up to 60 fps while you're dragging.
const IDLE_FRAME_MS = 1000 / 30 - 1;
const DRAG_FRAME_MS = 1000 / 60 - 1;

const BAYER_2X2 = [
  [0.18, 0.68],
  [0.82, 0.32],
];

const IS_LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;

function packRgba(r, g, b, a = 255) {
  return (
    IS_LITTLE_ENDIAN
      ? ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)
      : ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)
  ) >>> 0;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseColor(str) {
  if (!str) return null;
  if (str[0] === '#') {
    const [r, g, b] = hexToRgb(str);
    return { r, g, b, a: 255, packed: packRgba(r, g, b, 255) };
  }
  const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return { r: 0, g: 0, b: 0, a: 255, packed: packRgba(0, 0, 0, 255) };
  const r = Math.round(Number(m[1]));
  const g = Math.round(Number(m[2]));
  const b = Math.round(Number(m[3]));
  const a = m[4] === undefined ? 255 : Math.max(0, Math.min(255, Math.round(Number(m[4]) * 255)));
  return { r, g, b, a, packed: packRgba(r, g, b, a) };
}

function lerpRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbCss(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

// The 7 pond palettes. It starts on the calm one, then slowly cycles through the seasons.
const THEME_PALETTES = {
  calm: {
    border: '#9eae8d',
    water: ['#dde7d7', '#cce0c8', '#bad0ba', '#a7bfab'],
    rocks: [
      { o: '#8ba192', H: '#c8d6c7', h: '#b3c3b4', s: '#9eb1a1', d: '#8fa394', m: '#84a386' },
      { o: '#8f9e8f', H: '#d0d7c7', h: '#bcc3b2', s: '#a8b1a0', d: '#97a191', m: '#87a385' },
      { o: '#83998b', H: '#bfd0c2', h: '#a9bcad', s: '#94a89a', d: '#869a8d', m: '#7c9a80' },
    ],
    frond: '#809b86',
    frondLeaf: '#8aa68f',
    padFills: ['#74946b', '#82a278', '#6a8a63'],
    padHi: ['#91b086', '#9ebc94', '#86a67e'],
    padRim: '#536f4f',
    padVein: '#aac49d',
    ripple: '#f6fbf2',
    shadow: '#30483a',
    shadowAlpha: 0.21,
    glint: '#f8fcf2',
  },
  sakura: {
    border: '#a9ab93',
    water: ['#e3e8db', '#d3e1cc', '#c0d2be', '#adc2af'],
    rocks: [
      { o: '#8da194', H: '#cdd8ca', h: '#b7c5b6', s: '#a2b3a3', d: '#91a496', m: '#87a588' },
      { o: '#919e90', H: '#d4d9ca', h: '#c0c5b5', s: '#acb3a3', d: '#9aa393', m: '#8aa587' },
      { o: '#85998d', H: '#c4d2c5', h: '#adbfb0', s: '#98ab9d', d: '#899c90', m: '#7f9c82' },
    ],
    frond: '#829c87',
    frondLeaf: '#8ca790',
    padFills: ['#77966d', '#85a47a', '#6d8c65'],
    padHi: ['#94b289', '#a1be96', '#89a880'],
    padRim: '#557051',
    padVein: '#aec6a0',
    ripple: '#fff6f8',
    shadow: '#34493d',
    shadowAlpha: 0.21,
    glint: '#fff2f6',
  },
  sunbeam: {
    border: '#8caea8',
    water: ['#d2e7e2', '#bce0d8', '#a4cec7', '#8dbbb4'],
    rocks: [
      { o: '#749894', H: '#bad5d0', h: '#a2c2bc', s: '#8cafaa', d: '#7da19c', m: '#72a392' },
      { o: '#7b9992', H: '#c4d8cf', h: '#adc5bc', s: '#96b1a8', d: '#85a198', m: '#77a390' },
      { o: '#6d918e', H: '#b1cec9', h: '#99bab5', s: '#83a6a1', d: '#749893', m: '#6a9a8b' },
    ],
    frond: '#6f978f',
    frondLeaf: '#7ba49b',
    padFills: ['#689474', '#76a382', '#5e8a6b'],
    padHi: ['#87b292', '#95bf9f', '#7ca788'],
    padRim: '#476e56',
    padVein: '#a5ccad',
    ripple: '#f0fcf9',
    shadow: '#274945',
    shadowAlpha: 0.21,
    glint: '#f4fffc',
  },
  rain: {
    border: '#879e96',
    water: ['#cddbd3', '#b9ccc4', '#a3bab4', '#8ea8a2'],
    rocks: [
      { o: '#768f89', H: '#b2c7c0', h: '#9db4ae', s: '#89a09b', d: '#7b938e', m: '#729486' },
      { o: '#7c8f88', H: '#bcc7bf', h: '#a7b4ac', s: '#93a29a', d: '#83938b', m: '#759484' },
      { o: '#6f8782', H: '#a8beb8', h: '#93aba5', s: '#7f9893', d: '#728b86', m: '#6b8c80' },
    ],
    frond: '#6f8e84',
    frondLeaf: '#7b9a8f',
    padFills: ['#608368', '#6e9174', '#56795f'],
    padHi: ['#7d9f83', '#8aac90', '#73957a'],
    padRim: '#415d4a',
    padVein: '#97b89c',
    ripple: '#eaf6f2',
    shadow: '#263c38',
    shadowAlpha: 0.24,
    glint: '#e2f2ee',
  },
  autumn: {
    border: '#b59d86',
    water: ['#ebd8bf', '#ddc4aa', '#cca992', '#b88f7d'],
    rocks: [
      { o: '#8d7367', H: '#d3baa7', h: '#be9f8e', s: '#aa8a7b', d: '#987a6d', m: '#8e8d68' },
      { o: '#917a6b', H: '#d9c3ac', h: '#c4aa94', s: '#b09581', d: '#9d8372', m: '#92916c' },
      { o: '#856b60', H: '#cab19f', h: '#b49686', s: '#a08172', d: '#8f7265', m: '#858562' },
    ],
    frond: '#8b7e66',
    frondLeaf: '#998b70',
    padFills: ['#7d8858', '#8c9562', '#707b4f'],
    padHi: ['#9ea672', '#abb37e', '#929a68'],
    padRim: '#585f3e',
    padVein: '#c4c890',
    ripple: '#fff4df',
    shadow: '#4c352d',
    shadowAlpha: 0.23,
    glint: '#fff5d6',
  },
  winter: {
    border: '#98aebd',
    water: ['#dce6ee', '#cad9e5', '#b4c8d8', '#9db4c7'],
    rocks: [
      { o: '#798e9e', H: '#d7e3ec', h: '#b9cad7', s: '#9fb4c4', d: '#899fb0', m: '#94b2bc' },
      { o: '#8093a0', H: '#dfe8ef', h: '#c2d0db', s: '#a7b8c7', d: '#90a3b2', m: '#98b4bd' },
      { o: '#728798', H: '#cedce6', h: '#b0c3d1', s: '#95abba', d: '#8097a8', m: '#8caab5' },
    ],
    frond: '#7c96a2',
    frondLeaf: '#8ba5b0',
    padFills: ['#6f8c8c', '#7d9b9a', '#648181'],
    padHi: ['#9cb7b8', '#acc6c7', '#8faaad'],
    padRim: '#4d686b',
    padVein: '#c2d9dc',
    ripple: '#f4fbff',
    shadow: '#2b4052',
    shadowAlpha: 0.23,
    glint: '#ffffff',
  },
  night: {
    border: '#354c5c',
    water: ['#274152', '#1e3444', '#162836', '#0f1d28'],
    rocks: [
      { o: '#152531', H: '#3c5666', h: '#2e4655', s: '#243947', d: '#1b2d39', m: '#274a44' },
      { o: '#182833', H: '#415a68', h: '#334a58', s: '#283d4a', d: '#1f313d', m: '#2a4d46' },
      { o: '#12212c', H: '#354e5e', h: '#29404f', s: '#1f3340', d: '#172732', m: '#23443f' },
    ],
    frond: '#1e3c42',
    frondLeaf: '#26494e',
    padFills: ['#2b5446', '#33604f', '#24493d'],
    padHi: ['#3e6e5c', '#477a66', '#366353'],
    padRim: '#163028',
    padVein: '#4f826d',
    ripple: '#a4d4e0',
    shadow: '#060d14',
    shadowAlpha: 0.42,
    glint: '#c8e6f5',
  },
};

// Parse the palettes once at load so blending colours later doesn't allocate anything.
const PARSED_THEMES = POND_THEMES.map((name) => {
  const p = THEME_PALETTES[name];
  return {
    name,
    border: hexToRgb(p.border),
    water: p.water.map(hexToRgb),
    rocks: p.rocks.map((r) => ({
      o: hexToRgb(r.o),
      H: hexToRgb(r.H),
      h: hexToRgb(r.h),
      s: hexToRgb(r.s),
      d: hexToRgb(r.d),
      m: hexToRgb(r.m),
    })),
    frond: hexToRgb(p.frond),
    frondLeaf: hexToRgb(p.frondLeaf),
    padFills: p.padFills.map(hexToRgb),
    padHi: p.padHi.map(hexToRgb),
    padRim: hexToRgb(p.padRim),
    padVein: hexToRgb(p.padVein),
    ripple: hexToRgb(p.ripple),
    shadow: hexToRgb(p.shadow),
    shadowAlpha: p.shadowAlpha,
    glint: hexToRgb(p.glint),
  };
});

// Same for the koi colours, packed into 32-bit ints and RGBA arrays.
const PARSED_VARIETIES = new Map();
for (const v of KOI_VARIETIES) {
  PARSED_VARIETIES.set(v, {
    outline: parseColor(v.outline).packed,
    bodyColor: parseColor(v.bodyColor).packed,
    bodyShadow: parseColor(v.bodyShadow).packed,
    bodyHi: parseColor(v.bodyHi).packed,
    finColor: parseColor(v.finColor),
    finEdge: parseColor(v.finEdge),
    dorsalColor: parseColor(v.dorsalColor),
    barbelColor: parseColor(v.barbelColor).packed,
    patches: v.patches.map((p) => ({
      t: p.t,
      side: p.side || 0,
      rx: p.rx,
      ry: p.ry,
      color: parseColor(p.color).packed,
      dark: parseColor(p.dark || p.color).packed,
      light: p.light ? parseColor(p.light).packed : 0,
    })),
  });
}

function getParsedVariety(variety) {
  let cached = PARSED_VARIETIES.get(variety);
  if (!cached) {
    cached = {
      outline: parseColor(variety.outline).packed,
      bodyColor: parseColor(variety.bodyColor).packed,
      bodyShadow: parseColor(variety.bodyShadow).packed,
      bodyHi: parseColor(variety.bodyHi).packed,
      finColor: parseColor(variety.finColor),
      finEdge: parseColor(variety.finEdge),
      dorsalColor: parseColor(variety.dorsalColor),
      barbelColor: parseColor(variety.barbelColor).packed,
      patches: variety.patches.map((p) => ({
        t: p.t,
        side: p.side || 0,
        rx: p.rx,
        ry: p.ry,
        color: parseColor(p.color).packed,
        dark: parseColor(p.dark || p.color).packed,
        light: p.light ? parseColor(p.light).packed : 0,
      })),
    };
    PARSED_VARIETIES.set(variety, cached);
  }
  return cached;
}

function blendTheme(fromIdx, toIdx, blend) {
  const A = PARSED_THEMES[fromIdx];
  const B = PARSED_THEMES[toIdx];
  const t = blend;
  const shadowRgb = lerpRgb(A.shadow, B.shadow, t);
  const shadowAlpha = A.shadowAlpha + (B.shadowAlpha - A.shadowAlpha) * t;
  const shadowA255 = Math.round(shadowAlpha * 255);
  const rippleRgb = lerpRgb(A.ripple, B.ripple, t);
  const glintRgb = lerpRgb(A.glint, B.glint, t);
  const waterRgbs = A.water.map((c, i) => lerpRgb(c, B.water[i], t));
  const packRgb = (rgb) => packRgba(rgb[0], rgb[1], rgb[2], 255);

  return {
    border: rgbCss(lerpRgb(A.border, B.border, t)),
    waterCss1: rgbCss(waterRgbs[1]),
    waterPacked: waterRgbs.map(packRgb),
    rocks: A.rocks.map((r, i) => ({
      o: packRgb(lerpRgb(r.o, B.rocks[i].o, t)),
      H: packRgb(lerpRgb(r.H, B.rocks[i].H, t)),
      h: packRgb(lerpRgb(r.h, B.rocks[i].h, t)),
      s: packRgb(lerpRgb(r.s, B.rocks[i].s, t)),
      d: packRgb(lerpRgb(r.d, B.rocks[i].d, t)),
      m: packRgb(lerpRgb(r.m, B.rocks[i].m, t)),
    })),
    frond: packRgb(lerpRgb(A.frond, B.frond, t)),
    frondLeaf: packRgb(lerpRgb(A.frondLeaf, B.frondLeaf, t)),
    padFills: A.padFills.map((c, i) => packRgb(lerpRgb(c, B.padFills[i], t))),
    padHi: A.padHi.map((c, i) => packRgb(lerpRgb(c, B.padHi[i], t))),
    padRim: packRgb(lerpRgb(A.padRim, B.padRim, t)),
    padVein: packRgb(lerpRgb(A.padVein, B.padVein, t)),
    rippleRgb,
    glintRgb,
    shadowRgb,
    shadowA255,
    shadowPacked: packRgba(shadowRgb[0], shadowRgb[1], shadowRgb[2], shadowA255),
  };
}

const LOTUS_SPRITE = [
  '...p.p...',
  '.ppwwwpp.',
  '.pwwwwwp.',
  'pwwgggwwp',
  '.wwgggww.',
  'pwwgggwwp',
  '.pwwwwwp.',
  '.ppwwwpp.',
  '...p.p...',
];

const LOTUS_PACKED = {
  p: parseColor('#ecc2b8').packed,
  w: parseColor('#fcf7ee').packed,
  g: parseColor('#e6b23c').packed,
};

const PELLET_BASE = parseColor('#cf8d32').packed;
const PELLET_HI = parseColor('#fae5a8').packed;
const EYE_PUPIL = parseColor('#1e241d').packed;

const SAKURA_COLORS = [
  [[238, 138, 168], [255, 214, 228]],
  [[246, 162, 188], [255, 228, 238]],
  [[228, 118, 152], [252, 198, 216]],
];

const MAPLE_COLORS = [
  [[204, 62, 42], [236, 102, 68]],
  [[222, 114, 46], [246, 158, 76]],
  [[226, 168, 52], [248, 208, 102]],
];

const GLINTS = [
  { x: 0.24, y: 0.28, p: 0.0 },
  { x: 0.52, y: 0.22, p: 1.9 },
  { x: 0.72, y: 0.38, p: 3.4 },
  { x: 0.36, y: 0.72, p: 4.8 },
  { x: 0.64, y: 0.76, p: 2.6 },
];

const ROCK_SPRITES = [
  [
    '....ooooo....',
    '..ooHHhhhso..',
    '.oHHhhhhssso.',
    '.oHhhsssssso.',
    'oohhhsssssddo',
    'oohssssssdddo',
    '.ossssssdddo.',
    '..oodddddoo..',
    '....ooooo....',
  ],
  [
    '...oooo...',
    '.ooHHhhmo.',
    'oHHhhsmmmo',
    'oHhssssddo',
    'osssssdddo',
    '.ooddddoo.',
    '...oooo...',
  ],
  [
    '..ooooo..',
    '.oHHhhho.',
    'oHhssssdo',
    'ossssdddo',
    '.oodddoo.',
    '..ooooo..',
  ],
  [
    '.oooo.',
    'oHhsho',
    'osssdo',
    '.oddo.',
    '..oo..',
  ],
];

// Blend a colour onto an opaque pixel in the buffer, using integer maths.
function blendIdx(buf, idx, r, g, b, a255) {
  if (a255 <= 0) return;
  if (a255 >= 255) {
    buf[idx] = packRgba(r, g, b, 255);
    return;
  }
  const dst = buf[idx];
  const inv = 255 - a255;
  if (IS_LITTLE_ENDIAN) {
    const dr = dst & 255;
    const dg = (dst >>> 8) & 255;
    const db = (dst >>> 16) & 255;
    const nr = ((r * a255 + dr * inv + 128) * 257) >>> 16;
    const ng = ((g * a255 + dg * inv + 128) * 257) >>> 16;
    const nb = ((b * a255 + db * inv + 128) * 257) >>> 16;
    buf[idx] = (0xff000000 | (nb << 16) | (ng << 8) | nr) >>> 0;
  } else {
    const dr = (dst >>> 24) & 255;
    const dg = (dst >>> 16) & 255;
    const db = (dst >>> 8) & 255;
    const nr = ((r * a255 + dr * inv + 128) * 257) >>> 16;
    const ng = ((g * a255 + dg * inv + 128) * 257) >>> 16;
    const nb = ((b * a255 + db * inv + 128) * 257) >>> 16;
    buf[idx] = ((nr << 24) | (ng << 16) | (nb << 8) | 255) >>> 0;
  }
}

function setPixelOpaque(buf, w, h, x, y, packed) {
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  buf[y * w + x] = packed;
}

function blendPixel(buf, w, h, x, y, r, g, b, a255) {
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  blendIdx(buf, y * w + x, r, g, b, a255);
}

function fillRectOpaque(buf, w, h, x, y, rw, rh, packed) {
  const x0 = x < 0 ? 0 : x;
  const y0 = y < 0 ? 0 : y;
  const x1 = x + rw > w ? w : x + rw;
  const y1 = y + rh > h ? h : y + rh;
  if (x0 >= x1 || y0 >= y1) return;
  for (let py = y0; py < y1; py += 1) {
    const row = py * w;
    for (let px = x0; px < x1; px += 1) {
      buf[row + px] = packed;
    }
  }
}

function fillRectBlend(buf, w, h, x, y, rw, rh, r, g, b, a255) {
  if (a255 <= 0) return;
  if (a255 >= 255) {
    fillRectOpaque(buf, w, h, x, y, rw, rh, packRgba(r, g, b, 255));
    return;
  }
  const x0 = x < 0 ? 0 : x;
  const y0 = y < 0 ? 0 : y;
  const x1 = x + rw > w ? w : x + rw;
  const y1 = y + rh > h ? h : y + rh;
  if (x0 >= x1 || y0 >= y1) return;
  const inv = 255 - a255;
  const ra = r * a255 + 128;
  const ga = g * a255 + 128;
  const ba = b * a255 + 128;
  for (let py = y0; py < y1; py += 1) {
    const row = py * w;
    for (let px = x0; px < x1; px += 1) {
      const idx = row + px;
      const dst = buf[idx];
      if (IS_LITTLE_ENDIAN) {
        const nr = ((ra + (dst & 255) * inv) * 257) >>> 16;
        const ng = ((ga + ((dst >>> 8) & 255) * inv) * 257) >>> 16;
        const nb = ((ba + ((dst >>> 16) & 255) * inv) * 257) >>> 16;
        buf[idx] = (0xff000000 | (nb << 16) | (ng << 8) | nr) >>> 0;
      } else {
        const nr = ((ra + ((dst >>> 24) & 255) * inv) * 257) >>> 16;
        const ng = ((ga + ((dst >>> 16) & 255) * inv) * 257) >>> 16;
        const nb = ((ba + ((dst >>> 8) & 255) * inv) * 257) >>> 16;
        buf[idx] = ((nr << 24) | (ng << 16) | (nb << 8) | 255) >>> 0;
      }
    }
  }
}

function drawDiscOpaque(buf, w, h, cx, cy, r, packed) {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.max(0, Math.round(r));
  if (ir === 0) {
    setPixelOpaque(buf, w, h, ix, iy, packed);
    return;
  }
  const r2 = ir * ir + ir * 0.4;
  const dyMin = Math.max(-ir, -iy);
  const dyMax = Math.min(ir, h - 1 - iy);
  for (let dy = dyMin; dy <= dyMax; dy += 1) {
    const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    const x0 = Math.max(0, ix - span);
    const x1 = Math.min(w - 1, ix + span);
    if (x0 > x1) continue;
    const row = (iy + dy) * w;
    for (let px = x0; px <= x1; px += 1) {
      buf[row + px] = packed;
    }
  }
}

function drawDiscBlend(buf, w, h, cx, cy, r, rC, gC, bC, a255) {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.max(0, Math.round(r));
  if (ir === 0) {
    blendPixel(buf, w, h, ix, iy, rC, gC, bC, a255);
    return;
  }
  const r2 = ir * ir + ir * 0.4;
  const dyMin = Math.max(-ir, -iy);
  const dyMax = Math.min(ir, h - 1 - iy);
  for (let dy = dyMin; dy <= dyMax; dy += 1) {
    const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    fillRectBlend(buf, w, h, ix - span, iy + dy, span * 2 + 1, 1, rC, gC, bC, a255);
  }
}

function drawCircleBlend(buf, w, h, cx, cy, r, rC, gC, bC, a255) {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(r);
  if (ir <= 0) return;
  let x = ir;
  let y = 0;
  let err = 1 - ir;
  while (x >= y) {
    blendPixel(buf, w, h, ix + x, iy + y, rC, gC, bC, a255);
    blendPixel(buf, w, h, ix - x, iy + y, rC, gC, bC, a255);
    if (y !== 0) {
      blendPixel(buf, w, h, ix + x, iy - y, rC, gC, bC, a255);
      blendPixel(buf, w, h, ix - x, iy - y, rC, gC, bC, a255);
    }
    if (x !== y) {
      blendPixel(buf, w, h, ix + y, iy + x, rC, gC, bC, a255);
      blendPixel(buf, w, h, ix + y, iy - x, rC, gC, bC, a255);
      if (y !== 0) {
        blendPixel(buf, w, h, ix - y, iy + x, rC, gC, bC, a255);
        blendPixel(buf, w, h, ix - y, iy - x, rC, gC, bC, a255);
      }
    }
    y += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x) + 1;
    }
  }
}

function drawLineOpaque(buf, w, h, x0, y0, x1, y1, packed) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    if (ix0 >= 0 && ix0 < w && iy0 >= 0 && iy0 < h) {
      buf[iy0 * w + ix0] = packed;
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

function drawLineBlend(buf, w, h, x0, y0, x1, y1, rC, gC, bC, a255) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    if (ix0 >= 0 && ix0 < w && iy0 >= 0 && iy0 < h) {
      blendIdx(buf, iy0 * w + ix0, rC, gC, bC, a255);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

// Shapes get drawn into a mask first so shadows and fins have one even alpha,
// and koi markings only land on the body.
function stampDiscMask(mask, bw, bh, cx, cy, r, val) {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.max(0, Math.round(r));
  if (ir === 0) {
    if (ix >= 0 && ix < bw && iy >= 0 && iy < bh) mask[iy * bw + ix] = val;
    return;
  }
  const r2 = ir * ir + ir * 0.4;
  const dyMin = Math.max(-ir, -iy);
  const dyMax = Math.min(ir, bh - 1 - iy);
  for (let dy = dyMin; dy <= dyMax; dy += 1) {
    const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
    const x0 = Math.max(0, ix - span);
    const x1 = Math.min(bw - 1, ix + span);
    if (x0 > x1) continue;
    const row = (iy + dy) * bw;
    for (let px = x0; px <= x1; px += 1) {
      mask[row + px] = val;
    }
  }
}

function stampLineMask(mask, bw, bh, x0, y0, x1, y1, val) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    if (ix0 >= 0 && ix0 < bw && iy0 >= 0 && iy0 < bh) {
      mask[iy0 * bw + ix0] = val;
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

function stampFanMask(mask, bw, bh, ox, oy, baseAngle, spread, len, steps, baseOffset, val) {
  const count = Math.max(3, Math.round(steps));
  for (let i = 0; i < count; i += 1) {
    const frac = count === 1 ? 0.5 : i / (count - 1);
    const a = baseAngle + (frac - 0.5) * spread;
    const lobe = 0.78 + 0.22 * Math.sin(frac * Math.PI);
    const r = len * lobe;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    stampLineMask(mask, bw, bh, ox + cos * baseOffset, oy + sin * baseOffset, ox + cos * r, oy + sin * r, val);
  }
}

function stampDiscMaskedColor(pixels, mask, bw, bh, cx, cy, r, packed, setMask) {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.max(0, Math.round(r));
  if (ir === 0) {
    if (ix >= 0 && ix < bw && iy >= 0 && iy < bh) {
      const idx = iy * bw + ix;
      if (setMask) {
        mask[idx] = 1;
        pixels[idx] = packed;
      } else if (mask[idx]) {
        pixels[idx] = packed;
      }
    }
    return;
  }
  const r2 = ir * ir + ir * 0.4;
  const dyMin = Math.max(-ir, -iy);
  const dyMax = Math.min(ir, bh - 1 - iy);
  if (setMask) {
    for (let dy = dyMin; dy <= dyMax; dy += 1) {
      const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
      const x0 = Math.max(0, ix - span);
      const x1 = Math.min(bw - 1, ix + span);
      if (x0 > x1) continue;
      const row = (iy + dy) * bw;
      for (let px = x0; px <= x1; px += 1) {
        const idx = row + px;
        mask[idx] = 1;
        pixels[idx] = packed;
      }
    }
  } else {
    for (let dy = dyMin; dy <= dyMax; dy += 1) {
      const span = Math.floor(Math.sqrt(Math.max(0, r2 - dy * dy)));
      const x0 = Math.max(0, ix - span);
      const x1 = Math.min(bw - 1, ix + span);
      if (x0 > x1) continue;
      const row = (iy + dy) * bw;
      for (let px = x0; px <= x1; px += 1) {
        const idx = row + px;
        if (mask[idx]) pixels[idx] = packed;
      }
    }
  }
}

function stampSpineOpaque(buf, w, h, pts, len, halfScale, radiusDelta, packed) {
  for (let i = 0; i < len; i += 1) {
    const p = pts[i];
    const r = Math.max(0.4, WIDTH_PROFILE[i] * halfScale + radiusDelta);
    drawDiscOpaque(buf, w, h, p.x, p.y, r, packed);
    if (i < len - 1) {
      const next = pts[i + 1];
      const mr = Math.max(0.4, ((WIDTH_PROFILE[i] + WIDTH_PROFILE[i + 1]) * 0.5) * halfScale + radiusDelta);
      drawDiscOpaque(buf, w, h, (p.x + next.x) * 0.5, (p.y + next.y) * 0.5, mr, packed);
    }
  }
}

function stampSpineToMask(mask, bw, bh, pts, len, halfScale, radiusDelta, ox, oy, widthMul, val) {
  for (let i = 0; i < len; i += 1) {
    const p = pts[i];
    const r = Math.max(0.4, WIDTH_PROFILE[i] * halfScale * widthMul + radiusDelta);
    stampDiscMask(mask, bw, bh, p.x + ox, p.y + oy, r, val);
    if (i < len - 1) {
      const next = pts[i + 1];
      const mr = Math.max(0.4, ((WIDTH_PROFILE[i] + WIDTH_PROFILE[i + 1]) * 0.5) * halfScale * widthMul + radiusDelta);
      stampDiscMask(mask, bw, bh, (p.x + next.x) * 0.5 + ox, (p.y + next.y) * 0.5 + oy, mr, val);
    }
  }
}

function stampSpineMaskedColor(pixels, mask, bw, bh, pts, len, halfScale, radiusDelta, ox, oy, widthMul, packed, setMask) {
  for (let i = 0; i < len; i += 1) {
    const p = pts[i];
    const r = Math.max(0.4, WIDTH_PROFILE[i] * halfScale * widthMul + radiusDelta);
    stampDiscMaskedColor(pixels, mask, bw, bh, p.x + ox, p.y + oy, r, packed, setMask);
    if (i < len - 1) {
      const next = pts[i + 1];
      const mr = Math.max(0.4, ((WIDTH_PROFILE[i] + WIDTH_PROFILE[i + 1]) * 0.5) * halfScale * widthMul + radiusDelta);
      stampDiscMaskedColor(pixels, mask, bw, bh, (p.x + next.x) * 0.5 + ox, (p.y + next.y) * 0.5 + oy, mr, packed, setMask);
    }
  }
}

// Work out the dithered water band (0 to 3) for each pixel once per resize,
// so repainting the background during a theme fade is cheap.
function buildDepthMap(gw, gh) {
  const map = new Uint8Array(gw * gh);
  const cx = gw * 0.42;
  const cy = gh * 0.36;
  const maxDist = Math.hypot(gw * 0.65, gh * 0.72) || 1;
  let ptr = 0;
  for (let y = 0; y < gh; y += 1) {
    const rowThreshold = BAYER_2X2[y & 1];
    for (let x = 0; x < gw; x += 1) {
      const dist = Math.hypot((x - cx) * 0.85, (y - cy) * 1.15) / maxDist;
      const wave = (Math.sin(x * 0.055 + y * 0.03) + Math.cos(y * 0.08 - x * 0.02)) * 0.04;
      const level = Math.max(0, Math.min(2.999, (dist + wave) * 2.85));
      const band = Math.floor(level);
      const frac = level - band;
      map[ptr++] = Math.min(3, frac > rowThreshold[x & 1] ? band + 1 : band);
    }
  }
  return map;
}

function paintPixelBackground(bgPixels, state, theme, cycle, depthMap, gw, gh) {
  const total = gw * gh;
  if (depthMap.length === total) {
    const wp = theme.waterPacked;
    for (let i = 0; i < total; i += 1) {
      bgPixels[i] = wp[depthMap[i]];
    }
  } else {
    bgPixels.fill(theme.waterPacked[1]);
  }

  // Autumn sunset reflection.
  if (cycle.sunsetWeight > 0.04) {
    const sx = Math.round(gw * 0.66);
    const sy = Math.round(gh * 0.34);
    drawDiscBlend(bgPixels, gw, gh, sx, sy, 15, 255, 232, 186, Math.round(0.18 * cycle.sunsetWeight * 255));
    drawDiscBlend(bgPixels, gw, gh, sx, sy, 8, 255, 244, 212, Math.round(0.22 * cycle.sunsetWeight * 255));
  }

  // Winter frost and ice along the corners.
  if (cycle.winterWeight > 0.04) {
    const w = cycle.winterWeight;
    const outerA = Math.round(0.32 * w * 255);
    const innerA = Math.round(0.48 * w * 255);
    const rimA = Math.round(0.55 * w * 255);
    const drawIceCorner = (cx, cy, rOuter, rInner) => {
      drawDiscBlend(bgPixels, gw, gh, cx, cy, rOuter, 232, 245, 255, outerA);
      drawDiscBlend(bgPixels, gw, gh, cx, cy, rInner, 246, 252, 255, innerA);
      drawCircleBlend(bgPixels, gw, gh, cx, cy, rOuter, 255, 255, 255, rimA);
    };
    drawIceCorner(3, 3, 22, 13);
    drawIceCorner(18, 2, 11, 6);
    drawIceCorner(gw - 4, gh - 4, 24, 14);
    drawIceCorner(gw - 22, gh - 2, 12, 6);
    drawIceCorner(gw - 4, 3, 15, 8);
    drawIceCorner(4, gh - 3, 14, 7);
  }

  // Moon reflection at night.
  if (cycle.moonWeight > 0.04) {
    const mx = Math.round(gw * 0.28);
    const my = Math.round(gh * 0.32);
    drawDiscBlend(bgPixels, gw, gh, mx, my, 12, 182, 214, 232, Math.round(0.14 * cycle.moonWeight * 255));
    drawDiscBlend(bgPixels, gw, gh, mx, my, 7, 218, 238, 250, Math.round(0.18 * cycle.moonWeight * 255));
    drawDiscBlend(bgPixels, gw, gh, mx - 1, my - 1, 3, 240, 248, 255, Math.round(0.22 * cycle.moonWeight * 255));
  }

  // 2. Stones under the water, with a bit of snow on them in winter.
  const [sr, sg, sb] = theme.shadowRgb;
  const sA = theme.shadowA255;
  const snowRockA = cycle.winterWeight > 0.15 ? Math.round(0.55 * cycle.winterWeight * 255) : 0;
  for (let idx = 0; idx < state.pebbles.length; idx += 1) {
    const pebble = state.pebbles[idx];
    const sprite = ROCK_SPRITES[(pebble.kind ?? idx) % ROCK_SPRITES.length];
    const pal = theme.rocks[(pebble.tone ?? idx) % theme.rocks.length];
    const ox = Math.round(pebble.x / PIXEL_SCALE - sprite[0].length / 2);
    const oy = Math.round(pebble.y / PIXEL_SCALE - sprite.length / 2);

    for (let row = 0; row < sprite.length; row += 1) {
      const line = sprite[row];
      for (let col = 0; col < line.length; col += 1) {
        if (line[col] !== '.') blendPixel(bgPixels, gw, gh, ox + col + 1, oy + row + 1, sr, sg, sb, sA);
      }
    }

    for (let row = 0; row < sprite.length; row += 1) {
      const line = sprite[row];
      for (let col = 0; col < line.length; col += 1) {
        const ch = line[col];
        if (ch === '.') continue;
        setPixelOpaque(bgPixels, gw, gh, ox + col, oy + row, pal[ch]);
        if (snowRockA && ch === 'H') {
          blendPixel(bgPixels, gw, gh, ox + col, oy + row, 248, 252, 255, snowRockA);
        }
      }
    }
  }

  // 3. Underwater plants.
  const drawFrond = (sx, sy, dirX, dirY, steps) => {
    for (let k = 0; k < steps; k += 1) {
      const fx = Math.round(sx + dirX * k * 1.4);
      const fy = Math.round(sy + dirY * k * 1.4);
      setPixelOpaque(bgPixels, gw, gh, fx, fy, theme.frond);
      if (k > 1 && k % 3 === 0) {
        fillRectOpaque(bgPixels, gw, gh, Math.round(fx - dirY * 2), Math.round(fy + dirX * 2), 2, 1, theme.frondLeaf);
        fillRectOpaque(bgPixels, gw, gh, Math.round(fx + dirY * 2), Math.round(fy - dirX * 2), 2, 1, theme.frondLeaf);
      }
    }
  };
  drawFrond(Math.round(gw * 0.06), gh - 3, 0.7, -0.8, 15);
  drawFrond(Math.round(gw * 0.09), gh - 2, 0.4, -0.9, 11);
  if (gw > 200) {
    drawFrond(Math.round(gw * 0.94), 3, -0.7, 0.8, 13);
  }

  // 4. 1px shaded inner border.
  fillRectBlend(bgPixels, gw, gh, 0, 0, gw, 1, 20, 36, 30, Math.round(0.24 * 255));
  fillRectBlend(bgPixels, gw, gh, 0, 1, 1, gh - 1, 20, 36, 30, Math.round(0.24 * 255));
  fillRectBlend(bgPixels, gw, gh, 0, gh - 1, gw, 1, 240, 246, 234, Math.round(0.14 * 255));
  fillRectBlend(bgPixels, gw, gh, gw - 1, 0, 1, gh - 1, 240, 246, 234, Math.round(0.14 * 255));
}

// Lily pad templates. The shape is worked out once per resize, not on every theme step.
const PAD_EMPTY = 0;
const PAD_SHADOW = 1;
const PAD_RIM = 2;
const PAD_HI = 3;
const PAD_FILL = 5;
const PAD_VEIN = 6;
const PAD_LOTUS_P = 7;
const PAD_LOTUS_W = 8;
const PAD_LOTUS_G = 9;

function buildLilyPadTemplate(pad) {
  const r = Math.max(4, Math.round(pad.radius / PIXEL_SCALE));
  const half = r + 4;
  const dim = half * 2 + 3;
  const codes = new Uint8Array(dim * dim);
  const cx = half;
  const cy = half;
  const notch = pad.notch;
  const notchSpan = 0.36;

  const inNotch = (dx, dy) => {
    if (dx === 0 && dy === 0) return false;
    let diff = Math.atan2(dy, dx) - notch;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) < notchSpan;
  };

  const r2 = r * r + r * 0.35;
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (dx * dx + dy * dy <= r2 && !inNotch(dx, dy)) {
        const sx = cx + dx + 2;
        const sy = cy + dy + 2;
        if (sx >= 0 && sx < dim && sy >= 0 && sy < dim) {
          codes[sy * dim + sx] = PAD_SHADOW;
        }
      }
    }
  }

  const innerR2 = (r - 1.15) * (r - 1.15);
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r2 || inNotch(dx, dy)) continue;
      const isEdge = d2 > innerR2 || inNotch(dx + 1, dy) || inNotch(dx - 1, dy) || inNotch(dx, dy + 1) || inNotch(dx, dy - 1);
      let code;
      if (isEdge) code = PAD_RIM;
      else if (dx + dy < -r * 0.35) code = PAD_HI;
      else code = PAD_FILL;

      if (!isEdge && dx + dy < -r * 0.25 && ((dx * 3 + dy * 5) & 3) === 0) {
        // Bit 0x10 marks highlight pixels so frost can tell them apart from the fill.
        code |= 0x10;
      }
      codes[(cy + dy) * dim + (cx + dx)] = code;
    }
  }

  for (let v = 0; v < 5; v += 1) {
    const a = notch + notchSpan + 0.45 + (v / 4) * (Math.PI * 2 - notchSpan * 2 - 0.9);
    stampLineMask(codes, dim, dim, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), PAD_VEIN);
  }

  // Lotus pixels are kept separate so snow and moon glow can go on top of them.
  let lotusGlowMask = null;
  if (pad.hasFlower) {
    lotusGlowMask = new Uint8Array(dim * dim);
    stampDiscMask(lotusGlowMask, dim, dim, cx - 1, cy - 1, 6, 1);
    const ox = cx - Math.floor(LOTUS_SPRITE[0].length / 2) - 1;
    const oy = cy - Math.floor(LOTUS_SPRITE.length / 2) - 1;
    for (let row = 0; row < LOTUS_SPRITE.length; row += 1) {
      const line = LOTUS_SPRITE[row];
      for (let col = 0; col < line.length; col += 1) {
        const ch = line[col];
        if (ch === '.') continue;
        const px = ox + col;
        const py = oy + row;
        if (px >= 0 && px < dim && py >= 0 && py < dim) {
          codes[py * dim + px] = ch === 'p' ? PAD_LOTUS_P : ch === 'w' ? PAD_LOTUS_W : PAD_LOTUS_G;
        }
      }
    }
  }

  return {
    dim,
    half,
    cx,
    cy,
    tone: pad.tone,
    hasFlower: pad.hasFlower,
    codes,
    lotusGlowMask,
    // These buffers get reused so theme changes don't allocate.
    pixels: new Uint32Array(dim * dim),
    alpha: new Uint8Array(dim * dim),
    rBuf: new Uint8Array(dim * dim),
    gBuf: new Uint8Array(dim * dim),
    bBuf: new Uint8Array(dim * dim),
  };
}

function recolorLilyPadSprite(sprite, theme, moonWeight = 0, winterWeight = 0) {
  const { dim, cx, cy, tone, hasFlower, codes, lotusGlowMask, pixels, alpha, rBuf, gBuf, bBuf } = sprite;
  const fillColor = theme.padFills[tone % theme.padFills.length];
  const hiColor = theme.padHi[tone % theme.padHi.length];
  const rimColor = theme.padRim;
  const veinColor = theme.padVein;
  const [sr, sg, sb] = theme.shadowRgb;
  const sA = theme.shadowA255;
  const frostA = winterWeight > 0.12 ? Math.round(0.72 * winterWeight * 255) : 0;
  const total = dim * dim;

  for (let i = 0; i < total; i += 1) {
    const raw = codes[i];
    if (raw === PAD_EMPTY) {
      alpha[i] = 0;
      continue;
    }
    if (raw === PAD_SHADOW) {
      alpha[i] = sA;
      rBuf[i] = sr;
      gBuf[i] = sg;
      bBuf[i] = sb;
      continue;
    }
    const base = raw & 0x0f;
    let packed;
    if (base === PAD_RIM) packed = rimColor;
    else if (base === PAD_HI) packed = hiColor;
    else if (base === PAD_FILL) packed = fillColor;
    else if (base === PAD_VEIN) packed = veinColor;
    else if (base === PAD_LOTUS_P) packed = LOTUS_PACKED.p;
    else if (base === PAD_LOTUS_W) packed = LOTUS_PACKED.w;
    else packed = LOTUS_PACKED.g;

    pixels[i] = packed;
    alpha[i] = 255;

    if (frostA && (raw & 0x10)) {
      blendIdx(pixels, i, 246, 252, 255, frostA);
    }
  }

  if (hasFlower) {
    if (moonWeight > 0.05 && lotusGlowMask) {
      const glowA = Math.round(0.24 * moonWeight * 255);
      for (let i = 0; i < total; i += 1) {
        if (!lotusGlowMask[i]) continue;
        const base = codes[i] & 0x0f;
        if (base >= PAD_LOTUS_P) continue; // The lotus sits on top of its glow.
        if (alpha[i] === 255) {
          blendIdx(pixels, i, 252, 226, 186, glowA);
        } else {
          // Moon glow over open water and shadow.
          alpha[i] = glowA;
          rBuf[i] = 252;
          gBuf[i] = 226;
          bBuf[i] = 186;
        }
      }
    }
    if (winterWeight > 0.2) {
      const snowA = Math.round(0.65 * winterWeight * 255);
      const pts = [
        [cx - 2, cy - 3],
        [cx - 1, cy - 3],
        [cx + 1, cy - 2],
      ];
      for (let p = 0; p < pts.length; p += 1) {
        const px = pts[p][0];
        const py = pts[p][1];
        if (px >= 0 && px < dim && py >= 0 && py < dim) {
          const idx = py * dim + px;
          if (alpha[idx] === 255) blendIdx(pixels, idx, 248, 252, 255, snowA);
        }
      }
    }
  }
}

function blitLilyPadSprite(framePixels, gw, gh, sprite, ox, oy) {
  const { dim, pixels, alpha, rBuf, gBuf, bBuf } = sprite;
  const sy0 = oy < 0 ? -oy : 0;
  const sx0 = ox < 0 ? -ox : 0;
  const sy1 = oy + dim > gh ? gh - oy : dim;
  const sx1 = ox + dim > gw ? gw - ox : dim;
  if (sx0 >= sx1 || sy0 >= sy1) return;

  for (let sy = sy0; sy < sy1; sy += 1) {
    const sRow = sy * dim;
    const dRow = (oy + sy) * gw + ox;
    for (let sx = sx0; sx < sx1; sx += 1) {
      const si = sRow + sx;
      const a = alpha[si];
      if (a === 0) continue;
      if (a === 255) {
        framePixels[dRow + sx] = pixels[si];
      } else {
        blendIdx(framePixels, dRow + sx, rBuf[si], gBuf[si], bBuf[si], a);
      }
    }
  }
}

const FIN_CONFIGS = [
  { idx: 2, lenMul: 0.27 / PIXEL_SCALE, sweep: 0.76, spread: 0.56, flutter: 0.14, rays: 6 },
  { idx: 6, lenMul: 0.15 / PIXEL_SCALE, sweep: 0.92, spread: 0.44, flutter: 0.10, rays: 4 },
];

function stampKoiFinsMask(mask, bw, bh, pts, len, size, phase, ox, oy, fillVal, edgeVal) {
  for (let c = 0; c < FIN_CONFIGS.length; c += 1) {
    const cfg = FIN_CONFIGS[c];
    const finLen = size * cfg.lenMul;
    const node = pts[cfg.idx];
    const ahead = pts[cfg.idx - 1];
    const heading = Math.atan2(ahead.y - node.y, ahead.x - node.x);
    const wave = Math.sin(phase * 0.85 - cfg.idx * 0.45) * cfg.flutter;
    const nx = node.x + ox;
    const ny = node.y + oy;
    for (let s = 0; s < 2; s += 1) {
      const side = s === 0 ? -1 : 1;
      const a = heading + side * (Math.PI * 0.5 + cfg.sweep + wave * side);
      stampFanMask(mask, bw, bh, nx, ny, a, cfg.spread, finLen, cfg.rays, 0.8, fillVal);
      if (edgeVal) {
        const leadA = a - side * cfg.spread * 0.42;
        stampLineMask(mask, bw, bh, nx, ny, nx + Math.cos(leadA) * finLen * 0.92, ny + Math.sin(leadA) * finLen * 0.92, edgeVal);
      }
    }
  }

  const last = pts[len - 1];
  const prev = pts[len - 2];
  const tailAngle = Math.atan2(last.y - prev.y, last.x - prev.x);
  const tailSway = Math.sin(phase - 4.2) * 0.18;
  const tailLen = Math.max(3.5, (size * 0.30) / PIXEL_SCALE);
  const lx = last.x + ox;
  const ly = last.y + oy;

  stampFanMask(mask, bw, bh, lx, ly, tailAngle + tailSway - 0.36, 0.34, tailLen, 5, 0, fillVal);
  stampFanMask(mask, bw, bh, lx, ly, tailAngle + tailSway + 0.36, 0.34, tailLen, 5, 0, fillVal);
  stampFanMask(mask, bw, bh, lx, ly, tailAngle + tailSway, 0.42, tailLen * 0.58, 3, 0, fillVal);
  if (edgeVal) {
    const rayL = tailAngle + tailSway - 0.46;
    const rayR = tailAngle + tailSway + 0.46;
    stampLineMask(mask, bw, bh, lx, ly, lx + Math.cos(rayL) * tailLen * 0.88, ly + Math.sin(rayL) * tailLen * 0.88, edgeVal);
    stampLineMask(mask, bw, bh, lx, ly, lx + Math.cos(rayR) * tailLen * 0.88, ly + Math.sin(rayR) * tailLen * 0.88, edgeVal);
  }
}

function createKoiScratch() {
  const maxSpine = 16;
  const basePts = Array.from({ length: maxSpine }, () => ({ x: 0, y: 0 }));
  const liftedPts = Array.from({ length: maxSpine }, () => ({ x: 0, y: 0 }));
  const localPts = Array.from({ length: maxSpine }, () => ({ x: 0, y: 0 }));
  const localBasePts = Array.from({ length: maxSpine }, () => ({ x: 0, y: 0 }));
  return {
    basePts,
    liftedPts,
    localPts,
    localBasePts,
    capacity: 128 * 128,
    mask: new Uint8Array(128 * 128),
    pixels: new Uint32Array(128 * 128),
    orderedFish: [],
    ensure(size) {
      if (size <= this.capacity) return;
      const next = Math.max(size, this.capacity * 2);
      this.capacity = next;
      this.mask = new Uint8Array(next);
      this.pixels = new Uint32Array(next);
    },
  };
}

function drawPixelKoi(framePixels, gw, gh, koi, theme, scratch, isHeld = false, time = 0) {
  const { spine, size, variety, phase } = koi;
  const pv = getParsedVariety(variety);
  const len = spine.length;
  const liftScale = isHeld ? 1.10 : 1;
  const liftOx = isHeld ? -3 : 0;
  const liftOy = isHeld ? -5 : 0;
  const drawSize = size * liftScale;
  const halfScale = (drawSize * 0.36) / PIXEL_SCALE;
  const baseHalfScale = (size * 0.36) / PIXEL_SCALE;

  const basePts = scratch.basePts;
  const pts = isHeld ? scratch.liftedPts : basePts;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < len; i += 1) {
    const bx = spine[i].x / PIXEL_SCALE;
    const by = spine[i].y / PIXEL_SCALE;
    basePts[i].x = bx;
    basePts[i].y = by;
    if (bx < minX) minX = bx;
    if (bx > maxX) maxX = bx;
    if (by < minY) minY = by;
    if (by > maxY) maxY = by;
    if (isHeld) {
      const lx = bx + liftOx;
      const ly = by + liftOy;
      pts[i].x = lx;
      pts[i].y = ly;
      if (lx < minX) minX = lx;
      if (lx > maxX) maxX = lx;
      if (ly < minY) minY = ly;
      if (ly > maxY) maxY = ly;
    }
  }

  const shadowOx = isHeld ? 6 : size > 74 ? 3 : 2;
  const shadowOy = isHeld ? 9 : size > 74 ? 4 : 3;

  // Bounding box around the body, fins, tail and shadow.
  const finMargin = Math.ceil(Math.max(halfScale * 0.7, (drawSize * 0.32) / PIXEL_SCALE)) + 5;
  const bx = Math.floor(minX) - finMargin;
  const by = Math.floor(minY) - finMargin;
  const bw = Math.max(8, Math.ceil(maxX + shadowOx) - bx + finMargin);
  const bh = Math.max(8, Math.ceil(maxY + shadowOy) - by + finMargin);
  const area = bw * bh;
  scratch.ensure(area);

  const localPts = scratch.localPts;
  const localBasePts = scratch.localBasePts;
  for (let i = 0; i < len; i += 1) {
    localBasePts[i].x = basePts[i].x - bx;
    localBasePts[i].y = basePts[i].y - by;
    localPts[i].x = pts[i].x - bx;
    localPts[i].y = pts[i].y - by;
  }

  const mask = scratch.mask;
  const sx0 = bx < 0 ? -bx : 0;
  const sy0 = by < 0 ? -by : 0;
  const sx1 = bx + bw > gw ? gw - bx : bw;
  const sy1 = by + bh > gh ? gh - by : bh;

  // 1. Shadow on the water, drawn through the mask so it has one even alpha.
  mask.fill(0, 0, area);
  stampKoiFinsMask(mask, bw, bh, localBasePts, len, size, phase, shadowOx, shadowOy, 1, 0);
  stampSpineToMask(mask, bw, bh, localBasePts, len, baseHalfScale, 0.2, shadowOx, shadowOy, 0.96, 1);
  if (sx0 < sx1 && sy0 < sy1) {
    const [sr, sg, sb] = theme.shadowRgb;
    const sA = theme.shadowA255;
    for (let sy = sy0; sy < sy1; sy += 1) {
      const sRow = sy * bw;
      const dRow = (by + sy) * gw + bx;
      for (let sx = sx0; sx < sx1; sx += 1) {
        if (mask[sRow + sx]) blendIdx(framePixels, dRow + sx, sr, sg, sb, sA);
      }
    }
  }

  // Water dripping off a koi you've picked up.
  if (isHeld) {
    const [rr, rg, rb] = theme.rippleRgb;
    for (let d = 0; d < 3; d += 1) {
      const cycle = (time * 3.8 + d * 0.37) % 1;
      const node = pts[Math.min(len - 1, 2 + d * 3)];
      const dx = Math.round(node.x + 2 + cycle * 4);
      const dy = Math.round(node.y + 2 + cycle * 8);
      fillRectBlend(framePixels, gw, gh, dx, dy, 1, cycle > 0.5 ? 2 : 1, rr, rg, rb, Math.round(0.75 * (1 - cycle * 0.6) * 255));
    }
  }

  // 2. See-through fins and tail, also through the mask.
  mask.fill(0, 0, area);
  stampKoiFinsMask(mask, bw, bh, localPts, len, drawSize, isHeld ? phase * 1.4 : phase, 0, 0, 1, pv.finEdge ? 2 : 0);
  if (sx0 < sx1 && sy0 < sy1) {
    const fc = pv.finColor;
    const fe = pv.finEdge;
    for (let sy = sy0; sy < sy1; sy += 1) {
      const sRow = sy * bw;
      const dRow = (by + sy) * gw + bx;
      for (let sx = sx0; sx < sx1; sx += 1) {
        const m = mask[sRow + sx];
        if (m === 0) continue;
        if (m === 1) {
          blendIdx(framePixels, dRow + sx, fc.r, fc.g, fc.b, fc.a);
        } else {
          blendIdx(framePixels, dRow + sx, fe.r, fe.g, fe.b, fe.a);
        }
      }
    }
  }

  // 3. Whiskers.
  const head = pts[0];
  const neck = pts[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  const noseX = head.x + Math.cos(headAngle) * (WIDTH_PROFILE[0] * halfScale + 0.6);
  const noseY = head.y + Math.sin(headAngle) * (WIDTH_PROFILE[0] * halfScale + 0.6);
  const barbelLen = Math.max(1.4, (drawSize * 0.085) / PIXEL_SCALE);
  const barbelWave = 0.68 + Math.sin(phase * 0.9) * 0.08;
  drawLineOpaque(framePixels, gw, gh, noseX, noseY, noseX + Math.cos(headAngle - barbelWave) * barbelLen, noseY + Math.sin(headAngle - barbelWave) * barbelLen, pv.barbelColor);
  drawLineOpaque(framePixels, gw, gh, noseX, noseY, noseX + Math.cos(headAngle + barbelWave) * barbelLen, noseY + Math.sin(headAngle + barbelWave) * barbelLen, pv.barbelColor);

  // 4. 1px outline.
  stampSpineOpaque(framePixels, gw, gh, pts, len, halfScale, 0.95, pv.outline);

  // 5. Shaded body and markings.
  const bodyPixels = scratch.pixels;
  mask.fill(0, 0, area);

  stampSpineMaskedColor(bodyPixels, mask, bw, bh, localPts, len, halfScale, 0, 0, 0, 1, pv.bodyShadow, true);
  stampSpineMaskedColor(bodyPixels, mask, bw, bh, localPts, len, halfScale, -0.1, -0.55, -0.55, 0.92, pv.bodyColor, false);

  for (let p = 0; p < pv.patches.length; p += 1) {
    const patch = pv.patches[p];
    const fIdx = patch.t * (len - 1);
    const idx = Math.min(len - 2, Math.floor(fIdx));
    const frac = fIdx - idx;
    const p0 = localPts[idx];
    const p1 = localPts[idx + 1];
    const px = p0.x + (p1.x - p0.x) * frac;
    const py = p0.y + (p1.y - p0.y) * frac;

    const tx = p0.x - p1.x;
    const ty = p0.y - p1.y;
    const tlen = Math.hypot(tx, ty) || 1;
    const nx = -ty / tlen;
    const ny = tx / tlen;

    const bodyR = WIDTH_PROFILE[idx] * halfScale;
    const sideShift = patch.side * bodyR * 1.15;
    const cx = px + nx * sideShift;
    const cy = py + ny * sideShift;
    const patchR = Math.max(1.2, (drawSize * patch.ry * 0.42) / PIXEL_SCALE);
    const hasSecond = patch.rx > 0.14 && idx + 1 < len - 1;
    const cx2 = hasSecond ? p1.x + nx * sideShift * 0.8 : 0;
    const cy2 = hasSecond ? p1.y + ny * sideShift * 0.8 : 0;

    stampDiscMaskedColor(bodyPixels, mask, bw, bh, cx + 0.5, cy + 0.5, patchR + 0.35, patch.dark, false);
    if (hasSecond) {
      stampDiscMaskedColor(bodyPixels, mask, bw, bh, cx2 + 0.5, cy2 + 0.5, patchR * 0.88, patch.dark, false);
    }

    stampDiscMaskedColor(bodyPixels, mask, bw, bh, cx, cy, patchR, patch.color, false);
    if (hasSecond) {
      stampDiscMaskedColor(bodyPixels, mask, bw, bh, cx2, cy2, patchR * 0.82, patch.color, false);
    }

    if (patch.light && patchR >= 2) {
      stampDiscMaskedColor(bodyPixels, mask, bw, bh, cx - 0.7, cy - 0.7, Math.max(1, patchR * 0.46), patch.light, false);
    }
  }

  if (halfScale >= 4.2) {
    const gNode = localPts[2];
    const gPrev = localPts[1];
    const gtx = gPrev.x - gNode.x;
    const gty = gPrev.y - gNode.y;
    const glen = Math.hypot(gtx, gty) || 1;
    const gnx = -gty / glen;
    const gny = gtx / glen;
    const gSpan = WIDTH_PROFILE[2] * halfScale * 0.72;
    const gillA = Math.round(0.24 * 255);
    for (let s = 0; s < 2; s += 1) {
      const side = s === 0 ? -1 : 1;
      const gx = Math.round(gNode.x + gnx * gSpan * side);
      const gy = Math.round(gNode.y + gny * gSpan * side);
      if (gx >= 0 && gx < bw && gy >= 0 && gy < bh) {
        const gi = gy * bw + gx;
        if (mask[gi]) blendIdx(bodyPixels, gi, 48, 62, 52, gillA);
      }
    }
  }

  for (let i = 1; i <= 5; i += 2) {
    const hx = Math.round(localPts[i].x - 0.5);
    const hy = Math.round(localPts[i].y - 0.5);
    if (hx >= 0 && hx < bw && hy >= 0 && hy < bh) {
      const hi = hy * bw + hx;
      if (mask[hi]) bodyPixels[hi] = pv.bodyHi;
    }
  }

  if (sx0 < sx1 && sy0 < sy1) {
    for (let sy = sy0; sy < sy1; sy += 1) {
      const sRow = sy * bw;
      const dRow = (by + sy) * gw + bx;
      for (let sx = sx0; sx < sx1; sx += 1) {
        const si = sRow + sx;
        if (mask[si]) framePixels[dRow + sx] = bodyPixels[si];
      }
    }
  }

  // 6. Dorsal fin.
  const dc = pv.dorsalColor;
  for (let i = 3; i < 9; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const tx = a.x - b.x;
    const ty = a.y - b.y;
    const slen = Math.hypot(tx, ty) || 1;
    const nx = -ty / slen;
    const ny = tx / slen;
    const wave = Math.sin(phase - i * 0.62) * (0.45 + (i - 3) * 0.14);
    drawLineBlend(framePixels, gw, gh, a.x + nx * wave, a.y + ny * wave, b.x + nx * wave, b.y + ny * wave, dc.r, dc.g, dc.b, dc.a);
  }

  // 7. Eyes.
  const hx = head.x - neck.x;
  const hy = head.y - neck.y;
  const hlen = Math.hypot(hx, hy) || 1;
  const nx = -hy / hlen;
  const ny = hx / hlen;
  const eyeDist = Math.max(1.2, WIDTH_PROFILE[1] * halfScale * 0.68);
  const specA = Math.round(0.72 * 255);
  for (let s = 0; s < 2; s += 1) {
    const side = s === 0 ? -1 : 1;
    const ex = Math.round(head.x + nx * eyeDist * side);
    const ey = Math.round(head.y + ny * eyeDist * side);
    if (drawSize > 68) {
      blendPixel(framePixels, gw, gh, ex - 1, ey, 248, 246, 238, specA);
    }
    setPixelOpaque(framePixels, gw, gh, ex, ey, EYE_PUPIL);
  }
}

function drawPixelWaterGlints(buf, state, theme, gw, gh) {
  const [gr, gg, gb] = theme.glintRgb;
  const brightA = Math.round(0.72 * 255);
  const softA = Math.round(0.42 * 255);
  for (let i = 0; i < GLINTS.length; i += 1) {
    const g = GLINTS[i];
    const pulse = Math.sin(state.time * 1.6 + g.p);
    if (pulse < 0.55) continue;
    const gx = Math.round(g.x * gw);
    const gy = Math.round(g.y * gh);
    const a = pulse > 0.82 ? brightA : softA;
    fillRectBlend(buf, gw, gh, gx, gy, 2, 1, gr, gg, gb, a);
    if (pulse > 0.82) {
      blendPixel(buf, gw, gh, gx + 1, gy - 1, gr, gg, gb, a);
      blendPixel(buf, gw, gh, gx + 1, gy + 1, gr, gg, gb, a);
    }
  }
}

function drawSakuraPetals(buf, gw, gh, state, theme, weight, mode) {
  const [sr, sg, sb] = theme.shadowRgb;
  const sA = theme.shadowA255;
  for (let i = 0; i < state.petals.length; i += 1) {
    const p = state.petals[i];
    if (p.state !== mode) continue;
    const fade = mode === 'floating'
      ? Math.min(1, p.age * 1.4, Math.max(0, (p.life - p.age) * 0.9))
      : 1;
    const alpha = fade * weight;
    if (alpha < 0.05) continue;

    const px = Math.round(p.x / PIXEL_SCALE);
    const py = Math.round(p.y / PIXEL_SCALE);
    const pair = SAKURA_COLORS[p.tone % SAKURA_COLORS.length];
    const [br, bg, bb] = pair[0];
    const [hr, hg, hb] = pair[1];

    if (mode === 'floating') {
      fillRectBlend(buf, gw, gh, px + 1, py + 1, 2, 2, sr, sg, sb, sA);
      const baseA = Math.round(0.95 * alpha * 255);
      fillRectBlend(buf, gw, gh, px, py, 2, 2, br, bg, bb, baseA);
      if (p.size) blendPixel(buf, gw, gh, px + 2, py, br, bg, bb, baseA);
      blendPixel(buf, gw, gh, px, py, hr, hg, hb, Math.round(0.98 * alpha * 255));
    } else {
      const shOff = Math.round(2 + p.z * 7);
      fillRectBlend(buf, gw, gh, px + shOff, py + shOff, 2, 1, 56, 78, 66, Math.round(0.16 * alpha * 255));
      const tumble = Math.sin(state.time * 4.5 + p.phase) > 0;
      const baseA = Math.round(0.96 * alpha * 255);
      if (tumble) {
        fillRectBlend(buf, gw, gh, px, py, 2, 2, br, bg, bb, baseA);
        blendPixel(buf, gw, gh, px + 2, py + 1, br, bg, bb, baseA);
      } else {
        fillRectBlend(buf, gw, gh, px, py, 2, 1, br, bg, bb, baseA);
        fillRectBlend(buf, gw, gh, px + 1, py + 1, 1, 2, br, bg, bb, baseA);
      }
      blendPixel(buf, gw, gh, px, py, hr, hg, hb, Math.round(alpha * 255));
    }
  }
}

function drawMapleLeaves(buf, gw, gh, state, theme, weight, mode) {
  const [sr, sg, sb] = theme.shadowRgb;
  const sA = theme.shadowA255;
  for (let i = 0; i < state.mapleLeaves.length; i += 1) {
    const leaf = state.mapleLeaves[i];
    if (leaf.state !== mode) continue;
    const fade = mode === 'floating'
      ? Math.min(1, leaf.age * 1.3, Math.max(0, (leaf.life - leaf.age) * 0.85))
      : 1;
    const alpha = fade * weight;
    if (alpha < 0.05) continue;

    const lx = Math.round(leaf.x / PIXEL_SCALE);
    const ly = Math.round(leaf.y / PIXEL_SCALE);
    const pair = MAPLE_COLORS[leaf.tone % MAPLE_COLORS.length];
    const [br, bg, bb] = pair[0];
    const [hr, hg, hb] = pair[1];

    if (mode === 'floating') {
      fillRectBlend(buf, gw, gh, lx, ly + 1, 3, 2, sr, sg, sb, sA);
    } else {
      const shOff = Math.round(3 + leaf.z * 8);
      fillRectBlend(buf, gw, gh, lx + shOff, ly + shOff, 2, 1, 76, 53, 45, Math.round(0.16 * alpha * 255));
    }

    const baseA = Math.round(0.95 * alpha * 255);
    fillRectBlend(buf, gw, gh, lx, ly, 3, 1, br, bg, bb, baseA);
    blendPixel(buf, gw, gh, lx + 1, ly - 1, br, bg, bb, baseA);
    blendPixel(buf, gw, gh, lx + 1, ly + 1, br, bg, bb, baseA);
    blendPixel(buf, gw, gh, lx + (leaf.flip ? 0 : 1), ly, hr, hg, hb, Math.round(alpha * 255));
  }
}

const SUNBEAM_SHAFTS = [0.22, 0.52, 0.78];

function drawSunbeams(buf, state, weight, gw, gh) {
  const drift = Math.sin(state.time * 0.45) * 6;
  const a255 = Math.round(0.145 * weight * 255);
  for (let i = 0; i < SUNBEAM_SHAFTS.length; i += 1) {
    const sx = Math.round(gw * SUNBEAM_SHAFTS[i] + drift * (i % 2 === 0 ? 1 : -0.7));
    const width = i === 1 ? 16 : 11;
    for (let y = 0; y < gh; y += 2) {
      const ox = sx - Math.round(y * 0.42);
      fillRectBlend(buf, gw, gh, ox, y, width, 2, 255, 254, 240, a255);
    }
  }
}

function drawDragonflies(buf, state, weight, gw, gh) {
  const shA = Math.round(0.22 * weight * 255);
  const wingA = Math.round(0.82 * weight * 255);
  const bodyA = Math.round(weight * 255);
  const headA = Math.round(0.95 * weight * 255);
  for (let i = 0; i < state.dragonflies.length; i += 1) {
    const df = state.dragonflies[i];
    const dx = Math.round(df.x / PIXEL_SCALE);
    const dy = Math.round(df.y / PIXEL_SCALE);
    if (dx < -10 || dx > gw + 10 || dy < -10 || dy > gh + 10) continue;
    const cos = Math.cos(df.heading);
    const sin = Math.sin(df.heading);
    const px = -sin;
    const py = cos;

    fillRectBlend(buf, gw, gh, dx + 4, dy + 6, 3, 1, 26, 62, 58, shA);

    const flap = Math.sin(df.wingPhase) > 0 ? 4.2 : 2.6;
    drawLineBlend(buf, gw, gh, dx - px * flap, dy - py * flap, dx + px * flap, dy + py * flap, 244, 255, 252, wingA);
    drawLineBlend(
      buf,
      gw,
      gh,
      dx - cos * 1.2 - px * (flap * 0.75),
      dy - sin * 1.2 - py * (flap * 0.75),
      dx - cos * 1.2 + px * (flap * 0.75),
      dy - sin * 1.2 + py * (flap * 0.75),
      244,
      255,
      252,
      wingA,
    );

    if (df.tone === 0) {
      drawLineBlend(buf, gw, gh, dx - cos * 3.2, dy - sin * 3.2, dx + cos * 1.8, dy + sin * 1.8, 34, 138, 166, bodyA);
    } else {
      drawLineBlend(buf, gw, gh, dx - cos * 3.2, dy - sin * 3.2, dx + cos * 1.8, dy + sin * 1.8, 218, 122, 42, bodyA);
    }
    blendPixel(buf, gw, gh, Math.round(dx + cos * 1.8), Math.round(dy + sin * 1.8), 235, 254, 255, headA);
  }
}

function drawSnowOverlay(buf, gw, gh, state, weight) {
  const crispA = Math.round(0.9 * weight * 255);
  const softA = Math.round(0.55 * weight * 255);
  for (let i = 0; i < state.snowflakes.length; i += 1) {
    const flake = state.snowflakes[i];
    if (flake.y < -4) continue;
    const x = Math.round(flake.x / PIXEL_SCALE);
    const y = Math.round(flake.y / PIXEL_SCALE);
    if (flake.crystal) {
      blendPixel(buf, gw, gh, x - 1, y, 232, 246, 255, softA);
      blendPixel(buf, gw, gh, x + 1, y, 232, 246, 255, softA);
      blendPixel(buf, gw, gh, x, y - 1, 232, 246, 255, softA);
      blendPixel(buf, gw, gh, x, y + 1, 232, 246, 255, softA);
      blendPixel(buf, gw, gh, x, y, 255, 255, 255, crispA);
    } else {
      blendPixel(buf, gw, gh, x, y, 255, 255, 255, crispA);
    }
  }
}

function drawNightStars(buf, gw, gh, state, weight) {
  for (let i = 0; i < state.stars.length; i += 1) {
    const star = state.stars[i];
    const twinkle = 0.45 + 0.55 * Math.sin(state.time * star.speed + star.phase);
    const alpha = twinkle * weight * 0.58;
    if (alpha < 0.08) continue;
    blendPixel(buf, gw, gh, Math.round(star.x / PIXEL_SCALE), Math.round(star.y / PIXEL_SCALE), 220, 240, 255, Math.round(alpha * 255));
  }
}

function drawRainOverlay(buf, gw, gh, state, weight) {
  const headA = Math.round(0.58 * weight * 255);
  const tailA = Math.round(0.28 * weight * 255);
  for (let i = 0; i < state.raindrops.length; i += 1) {
    const drop = state.raindrops[i];
    if (drop.y < -6) continue;
    const x = Math.round(drop.x / PIXEL_SCALE);
    const y = Math.round(drop.y / PIXEL_SCALE);
    fillRectBlend(buf, gw, gh, x, y, 1, 2, 232, 244, 240, headA);
    fillRectBlend(buf, gw, gh, x + 1, y - 2, 1, 2, 232, 244, 240, tailA);
  }
}

function drawNightFireflies(buf, state, weight, gw, gh) {
  for (let i = 0; i < state.fireflies.length; i += 1) {
    const fly = state.fireflies[i];
    const glow = (0.5 + 0.5 * Math.sin(state.time * 2.4 + fly.phase * 1.7)) * weight;
    if (glow < 0.14) continue;
    const fx = Math.round(fly.x / PIXEL_SCALE);
    const fy = Math.round(fly.y / PIXEL_SCALE);
    if (fx < -4 || fx > gw + 4 || fy < -4 || fy > gh + 4) continue;
    fillRectBlend(buf, gw, gh, fx - 1, fy - 1, 3, 3, 250, 224, 130, Math.round(glow * 0.28 * 255));
    blendPixel(buf, gw, gh, fx, fy, 255, 245, 190, Math.round(Math.min(1, glow * 1.15) * 255));
  }
}

function drawPondFrame(ctx, frameImgData, framePixels, bgPixels, padSprites, scratch, state, theme, cycle, gw, gh) {
  if (!frameImgData || !framePixels) return;

  // 1. Copy in the background that was already painted.
  framePixels.set(bgPixels);

  if (cycle.moonWeight > 0.04) drawNightStars(framePixels, gw, gh, state, cycle.moonWeight);
  if (cycle.sunbeamWeight > 0.04) drawSunbeams(framePixels, state, cycle.sunbeamWeight, gw, gh);
  drawPixelWaterGlints(framePixels, state, theme, gw, gh);

  const heldKoi = state.drag?.kind === 'koi' && state.drag.engaged ? state.drag.koi : null;
  const ordered = scratch.orderedFish;
  ordered.length = 0;
  for (let i = 0; i < state.fish.length; i += 1) {
    const k = state.fish[i];
    if (k !== heldKoi) ordered.push(k);
  }
  // Small fish first. Insertion sort is fine for 8 fish and doesn't allocate.
  for (let i = 1; i < ordered.length; i += 1) {
    const cur = ordered[i];
    let j = i - 1;
    while (j >= 0 && ordered[j].size > cur.size) {
      ordered[j + 1] = ordered[j];
      j -= 1;
    }
    ordered[j + 1] = cur;
  }
  for (let i = 0; i < ordered.length; i += 1) {
    drawPixelKoi(framePixels, gw, gh, ordered[i], theme, scratch, false, state.time);
  }

  const [rr, rg, rb] = theme.rippleRgb;
  for (let i = 0; i < state.ripples.length; i += 1) {
    const r = state.ripples[i];
    const steppedA = r.alpha > 0.32 ? 166 : r.alpha > 0.16 ? 107 : 56;
    drawCircleBlend(framePixels, gw, gh, r.x / PIXEL_SCALE, r.y / PIXEL_SCALE, r.radius / PIXEL_SCALE, rr, rg, rb, steppedA);
  }

  // Petals and leaves floating on the surface go above the koi and ripples.
  if (cycle.sakuraWeight > 0.04) drawSakuraPetals(framePixels, gw, gh, state, theme, cycle.sakuraWeight, 'floating');
  if (cycle.autumnWeight > 0.04) drawMapleLeaves(framePixels, gw, gh, state, theme, cycle.autumnWeight, 'floating');

  const [sr, sg, sb] = theme.shadowRgb;
  const sA = theme.shadowA255;
  for (let i = 0; i < state.pellets.length; i += 1) {
    const pellet = state.pellets[i];
    const px = Math.round(pellet.x / PIXEL_SCALE);
    const py = Math.round(pellet.y / PIXEL_SCALE);
    fillRectBlend(framePixels, gw, gh, px + 1, py + 1, 2, 2, sr, sg, sb, sA);
    fillRectOpaque(framePixels, gw, gh, px, py, 2, 2, PELLET_BASE);
    setPixelOpaque(framePixels, gw, gh, px, py, PELLET_HI);
  }

  for (let i = 0; i < state.pads.length; i += 1) {
    const pad = state.pads[i];
    const sprite = padSprites[i];
    if (!sprite) continue;
    blitLilyPadSprite(
      framePixels,
      gw,
      gh,
      sprite,
      Math.round(pad.x / PIXEL_SCALE) - sprite.half,
      Math.round(pad.y / PIXEL_SCALE) - sprite.half,
    );
  }

  if (heldKoi) {
    drawPixelKoi(framePixels, gw, gh, heldKoi, theme, scratch, true, state.time);
  }

  // Things in the air go above the lily pads.
  if (cycle.sakuraWeight > 0.04) drawSakuraPetals(framePixels, gw, gh, state, theme, cycle.sakuraWeight, 'falling');
  if (cycle.sunbeamWeight > 0.04) drawDragonflies(framePixels, state, cycle.sunbeamWeight, gw, gh);
  if (cycle.rainWeight > 0.04) drawRainOverlay(framePixels, gw, gh, state, cycle.rainWeight);
  if (cycle.autumnWeight > 0.04) drawMapleLeaves(framePixels, gw, gh, state, theme, cycle.autumnWeight, 'falling');
  if (cycle.winterWeight > 0.04) drawSnowOverlay(framePixels, gw, gh, state, cycle.winterWeight);
  if (cycle.fireflyWeight > 0.04) drawNightFireflies(framePixels, state, cycle.fireflyWeight, gw, gh);

  // Send the whole frame to the canvas in one go.
  ctx.putImageData(frameImgData, 0, 0);
}

export default function KoiPond() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.imageSmoothingEnabled = false;

    const synth = createSynth();
    const scratch = createKoiScratch();

    const measureRaw = () => {
      const rect = wrap.getBoundingClientRect();
      return {
        w: Math.round(rect.width || wrap.clientWidth || 0),
        h: Math.round(rect.height || wrap.clientHeight || 0),
      };
    };

    const initialRaw = measureRaw();
    let hasBox = initialRaw.w > 0 && initialRaw.h > 0;
    const state = createPondState(Math.max(120, initialRaw.w || 440), Math.max(120, initialRaw.h || 260));
    stateRef.current = state;

    let gw = 0;
    let gh = 0;
    let syncedW = 0;
    let syncedH = 0;
    let depthMap = new Uint8Array(0);
    let bgPixels = new Uint32Array(0);
    let frameImgData = null;
    let framePixels = null;
    let lastBgKey = '';
    let activeTheme = blendTheme(0, 1, 0);
    let padSprites = [];
    let warmedUp = false;

    let frame = 0;
    let lastStepTime = null;
    const initialRect = wrap.getBoundingClientRect();
    let inView = initialRect.bottom > -200 && initialRect.top < (window.innerHeight || 800) + 200;

    const stopLoop = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      lastStepTime = null;
    };

    const shouldRun = () => hasBox && inView && !document.hidden;

    const refreshThemeIfNeeded = (cycle, force = false) => {
      // Theme fades are split into 28 steps, so the background and pads only get
      // recoloured a few times a second during a fade, and not at all otherwise.
      const step = Math.round(cycle.blend * 28);
      const key = `${cycle.fromIndex}:${cycle.toIndex}:${step}:${gw}x${gh}`;
      if (!force && key === lastBgKey) return;
      lastBgKey = key;
      activeTheme = blendTheme(cycle.fromIndex, cycle.toIndex, step / 28);
      wrap.dataset.mood = state.mood;
      wrap.style.borderColor = activeTheme.border;
      wrap.style.backgroundColor = activeTheme.waterCss1;
      if (bgPixels.length === gw * gh && gw > 0 && gh > 0) {
        paintPixelBackground(bgPixels, state, activeTheme, cycle, depthMap, gw, gh);
        for (let i = 0; i < padSprites.length; i += 1) {
          recolorLilyPadSprite(padSprites[i], activeTheme, cycle.moonWeight, cycle.winterWeight);
        }
      }
    };

    const koiSizeRatio = (koi) => Math.max(0, Math.min(1, ((koi?.size ?? 58) - 34) / 81));

    const ensureWarmedUp = () => {
      if (warmedUp) return;
      warmedUp = true;
      for (let i = 0; i < 36; i += 1) stepPond(state, 1 / 60);
      // Always start on the calm pond. The seasons only start cycling once
      // someone actually scrolls down to it.
      state.themeTime = 0;
      state.mood = POND_THEMES[0];
    };

    const syncCanvasSize = (force = false) => {
      const raw = measureRaw();
      hasBox = raw.w > 0 && raw.h > 0;
      if (!hasBox) {
        stopLoop();
        return;
      }
      const w = Math.max(120, raw.w);
      const h = Math.max(120, raw.h);
      const nextGw = Math.max(40, Math.round(w / PIXEL_SCALE));
      const nextGh = Math.max(40, Math.round(h / PIXEL_SCALE));
      if (!force && warmedUp && nextGw === gw && nextGh === gh && w === syncedW && h === syncedH) {
        startLoop();
        return;
      }

      ensureWarmedUp();
      syncedW = w;
      syncedH = h;
      gw = nextGw;
      gh = nextGh;

      if (canvas.width !== gw) canvas.width = gw;
      if (canvas.height !== gh) canvas.height = gh;
      ctx.imageSmoothingEnabled = false;

      if (state.width !== w || state.height !== h) {
        resizePondState(state, w, h);
      }

      depthMap = buildDepthMap(gw, gh);
      bgPixels = new Uint32Array(gw * gh);
      const candidate = typeof ctx.createImageData === 'function' ? ctx.createImageData(gw, gh) : null;
      if (candidate?.data?.buffer && candidate.data.length === gw * gh * 4) {
        frameImgData = candidate;
        framePixels = new Uint32Array(candidate.data.buffer);
      } else {
        frameImgData = null;
        framePixels = null;
      }
      padSprites = state.pads.map((pad) => buildLilyPadTemplate(pad));

      const cycle = getThemeCycle(state);
      refreshThemeIfNeeded(cycle, true);
      drawPondFrame(ctx, frameImgData, framePixels, bgPixels, padSprites, scratch, state, activeTheme, cycle, gw, gh);
      startLoop();
    };

    const tick = (now) => {
      frame = 0;
      if (!shouldRun()) {
        lastStepTime = null;
        return;
      }
      if (!warmedUp || gw === 0 || gh === 0) {
        syncCanvasSize(true);
        return;
      }

      const targetMs = state.drag ? DRAG_FRAME_MS : IDLE_FRAME_MS;
      if (lastStepTime !== null && now - lastStepTime < targetMs) {
        frame = window.requestAnimationFrame(tick);
        return;
      }

      const dt = lastStepTime === null ? 1 / 60 : (now - lastStepTime) / 1000;
      lastStepTime = now;

      const wasEngaged = Boolean(state.drag?.engaged);
      const stepResult = stepPond(state, dt);
      if (stepResult?.eaten?.length) {
        const limit = Math.min(stepResult.eaten.length, 3);
        for (let e = 0; e < limit; e += 1) {
          synth.playEat(stepResult.eaten[e].sizeRatio, e * 0.038);
        }
      }
      if (!wasEngaged && state.drag?.kind === 'koi' && state.drag.engaged) {
        setCursorState('grabbing');
        synth.playPickup(koiSizeRatio(state.drag.koi));
      }
      const cycle = getThemeCycle(state);
      refreshThemeIfNeeded(cycle, false);
      drawPondFrame(ctx, frameImgData, framePixels, bgPixels, padSprites, scratch, state, activeTheme, cycle, gw, gh);
      frame = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!frame && shouldRun()) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    if (inView) {
      syncCanvasSize(true);
    }

    const onVisibility = () => {
      if (shouldRun()) {
        if (!warmedUp) syncCanvasSize(true);
        else startLoop();
      } else {
        stopLoop();
      }
    };

    let observer = null;
    if (typeof window.IntersectionObserver === 'function') {
      observer = new window.IntersectionObserver(
        (entries) => {
          const latest = entries[entries.length - 1];
          inView = Boolean(latest?.isIntersecting);
          if (shouldRun()) {
            if (!warmedUp) syncCanvasSize(true);
            else startLoop();
          } else {
            stopLoop();
          }
        },
        { rootMargin: '200px 0px' },
      );
      observer.observe(wrap);
    }

    let resizeObserver = null;
    let resizeRaf = 0;
    if (typeof window.ResizeObserver === 'function') {
      resizeObserver = new window.ResizeObserver(() => {
        if (!inView && !warmedUp) return;
        if (resizeRaf) return;
        resizeRaf = window.requestAnimationFrame(() => {
          resizeRaf = 0;
          syncCanvasSize(false);
        });
      });
      resizeObserver.observe(wrap);
    }

    let lastPointer = null;
    let activePointerId = null;

    const toLocal = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const setCursorState = (mode) => {
      if (canvas.dataset.cursor !== mode) canvas.dataset.cursor = mode;
    };

    const onPointerDown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (!warmedUp) syncCanvasSize(true);
      const pos = toLocal(event);
      const drag = startDrag(state, pos.x, pos.y);
      activePointerId = event.pointerId ?? null;
      lastPointer = { x: pos.x, y: pos.y, time: event.timeStamp || window.performance.now() };
      if (drag.kind === 'koi' || drag.kind === 'pad') {
        if (activePointerId !== null) {
          try { canvas.setPointerCapture?.(activePointerId); } catch { /* ignore synthetic/inactive pointerId */ }
        }
      }
      setCursorState('water');
      startLoop();
    };

    const onPointerMove = (event) => {
      const pos = toLocal(event);
      const now = event.timeStamp || window.performance.now();
      const dtSec = lastPointer ? Math.max(0.008, (now - lastPointer.time) / 1000) : 1 / 60;
      const speed = lastPointer ? Math.hypot(pos.x - lastPointer.x, pos.y - lastPointer.y) / dtSec : 0;
      lastPointer = { x: pos.x, y: pos.y, time: now };

      if (state.drag) {
        const wasEngaged = Boolean(state.drag.engaged);
        moveDrag(state, pos.x, pos.y, dtSec);
        if (!wasEngaged && state.drag.kind === 'koi' && state.drag.engaged) {
          synth.playPickup(koiSizeRatio(state.drag.koi));
        }
        if ((state.drag.kind === 'koi' && state.drag.engaged) || (state.drag.kind === 'pad' && state.drag.moved)) {
          setCursorState('grabbing');
        }
        return;
      }

      movePointer(state, pos.x, pos.y, speed);
      const hit = hitTestPond(state, pos.x, pos.y);
      if (hit.kind === 'pad') setCursorState('grab');
      else setCursorState('water');
    };

    const finishPointer = (event) => {
      if (!state.drag) return;
      const pointerId = event?.pointerId ?? activePointerId;
      if (pointerId !== null && canvas.hasPointerCapture?.(pointerId)) {
        canvas.releasePointerCapture(pointerId);
      }
      activePointerId = null;
      const result = endDrag(state);
      if (result.action === 'feed') {
        synth.playPlop(1.0);
      } else if (result.action === 'release-koi') {
        const splashPower = Math.min(1, (result.speed || 0) / 380);
        synth.playSplash(splashPower, result.sizeRatio ?? 0.5);
      } else if (result.action === 'lotus') {
        synth.playLotus(Math.max(0, POND_THEMES.indexOf(state.mood)));
      } else if (result.action === 'tap-pad' || result.action === 'release-pad') {
        synth.playPadTap();
      }
      setCursorState('water');
      startLoop();
    };

    const onPointerLeave = () => {
      lastPointer = null;
      leavePointer(state);
      if (!state.drag) setCursorState('water');
    };

    const onKeyDown = (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!warmedUp) syncCanvasSize(true);
      const x = state.width * (0.28 + state.rng() * 0.44);
      const y = state.height * (0.28 + state.rng() * 0.44);
      dropPellet(state, x, y);
      synth.playPlop(1.0);
      startLoop();
    };

    const onResize = () => {
      if (!inView && !warmedUp) return;
      syncCanvasSize(false);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
    canvas.addEventListener('lostpointercapture', finishPointer);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      stopLoop();
      synth.dispose();
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      observer?.disconnect();
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', finishPointer);
      canvas.removeEventListener('pointercancel', finishPointer);
      canvas.removeEventListener('lostpointercapture', finishPointer);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      stateRef.current = null;
    };
  }, []);

  return (
    <div className="koi-pond-figure">
      <div className="koi-pond-frame" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="koi-pond-canvas"
          tabIndex="0"
          role="img"
          aria-label="Interactive pixel-art koi pond cycling slowly through sakura spring, summer sunbeams with dragonflies, monsoon rain, autumn maple leaves, winter snow, and firefly night. Click water to drop food, hold or drag koi or lily pads, or drag water to stir currents."
        />
      </div>
    </div>
  );
}
