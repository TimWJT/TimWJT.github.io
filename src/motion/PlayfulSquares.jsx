import { useEffect, useRef } from 'react';
import { notifyBlockMotion, registerBlock } from './blockWorld';
import { containSquare, localDelta } from './squareBounds';

const squares = [
  { color: 'blue', x: 435, y: 56, size: 195 },
  { color: 'outline', x: 504, y: 153, size: 220 },
  { color: 'orange', x: 651, y: 279, size: 109 },
  { color: 'yellow', x: 380, y: 325, size: 74 },
];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export default function PlayfulSquares() {
  const svgRef = useRef(null);
  const api = useRef({});

  useEffect(() => {
    const svg = svgRef.current;
    const nodes = [...svg.querySelectorAll('.play-square')];
    const hero = svg.closest('.hero-stage');
    const parentMatrix = index => {
      const matrix = nodes[index].parentElement.getScreenCTM?.();
      if (matrix) return matrix;
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / 900, rect.height / 600) || 1;
      return { a: scale, b: 0, c: 0, d: scale, e: rect.left + (rect.width - 900 * scale) / 2, f: rect.top + (rect.height - 600 * scale) / 2 };
    };
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const states = squares.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, drag: null }));
    let frame = 0;
    let previousTime = null;
    let previousScroll = window.scrollY;
    const draw = index => {
      const state = states[index];
      const square = squares[index];
      const transform = `translate(${state.x} ${state.y}) rotate(${state.angle} ${square.x + square.size / 2} ${square.y + square.size / 2})`;
      if (nodes[index].getAttribute('transform') !== transform) {
        nodes[index].setAttribute('transform', transform);
        notifyBlockMotion();
      }
    };
    const bound = (index, state = states[index], heroRect = hero?.getBoundingClientRect()) => {
      if (hero && heroRect) containSquare(state, squares[index], parentMatrix(index), heroRect);
    };
    const tick = time => {
      frame = 0;
      const dt = Math.min(0.032, previousTime === null ? 1 / 60 : (time - previousTime) / 1000);
      previousTime = time;
      let moving = false;
      const heroRect = hero?.getBoundingClientRect();
      states.forEach((state, index) => {
        if (state.drag) return;
        // Return home, or its nearest contained position at this layout size.
        const home = { x: 0, y: 0, angle: 0 };
        bound(index, home, heroRect);
        state.vx += ((home.x - state.x) * 9 - state.vx * 4.8) * dt;
        state.vy += ((home.y - state.y) * 9 - state.vy * 4.8) * dt;
        state.spin += (-state.angle * 12 - state.spin * 5) * dt;
        state.x += state.vx * dt;
        state.y += state.vy * dt;
        state.angle += state.spin * dt;
        bound(index, state, heroRect);
        if (Math.abs(state.x - home.x) + Math.abs(state.y - home.y) + Math.abs(state.vx) + Math.abs(state.vy) + Math.abs(state.angle) + Math.abs(state.spin) > 0.2) moving = true;
        else Object.assign(state, { ...home, vx: 0, vy: 0, spin: 0 });
        draw(index);
      });
      if (moving && !preference.matches && !document.hidden) frame = window.requestAnimationFrame(tick);
      else previousTime = null;
    };
    const wake = () => {
      if (!frame && !preference.matches && !document.hidden) frame = window.requestAnimationFrame(tick);
    };
    const unregister = squares.map((square, index) => registerBlock(nodes[index], {
      sample() {
        const matrix = nodes[index].getScreenCTM?.();
        const parent = nodes[index].parentElement.getScreenCTM?.();
        if (!matrix || !parent) return null;
        const transform = (x, y) => ({ x: matrix.a * x + matrix.c * y + matrix.e, y: matrix.b * x + matrix.d * y + matrix.f });
        const center = transform(square.x + square.size / 2, square.y + square.size / 2);
        const state = states[index];
        return {
          vertices: [[square.x, square.y], [square.x + square.size, square.y], [square.x + square.size, square.y + square.size], [square.x, square.y + square.size]].map(([x, y]) => transform(x, y)),
          cx: center.x, cy: center.y,
          vx: parent.a * state.vx + parent.c * state.vy,
          vy: parent.b * state.vx + parent.d * state.vy,
          omega: state.spin * Math.PI / 180,
          inverseMass: state.drag || preference.matches ? 0 : 1 / 5,
        };
      },
      impulse(x, y, contact) {
        const state = states[index];
        if (state.drag || preference.matches) return;
        const parent = nodes[index].parentElement.getScreenCTM?.();
        const matrix = nodes[index].getScreenCTM?.();
        if (!parent || !matrix) return;
        const determinant = parent.a * parent.d - parent.b * parent.c;
        if (Math.abs(determinant) < 0.00001) return;
        state.vx = clamp(state.vx + (parent.d * x - parent.c * y) / determinant / 5, -800, 800);
        state.vy = clamp(state.vy + (-parent.b * x + parent.a * y) / determinant / 5, -800, 800);
        const cx = matrix.a * (square.x + square.size / 2) + matrix.c * (square.y + square.size / 2) + matrix.e;
        const cy = matrix.b * (square.x + square.size / 2) + matrix.d * (square.y + square.size / 2) + matrix.f;
        const size = square.size * Math.hypot(matrix.a, matrix.b);
        const torque = (contact.x - cx) * y - (contact.y - cy) * x;
        state.spin = clamp(state.spin + torque / (5 * size * size / 6) * 180 / Math.PI, -180, 180);
        wake();
      },
    }));
    // The one and only tap-to-toss impulse: a short flick up and to the
    // right, with spin. Shared by the pointer release path below and the
    // non-pointer activation path in api.toss, so a tap that arrives as a
    // click and a tap that arrives as a pointerup cannot drift apart.
    const launchToss = state => Object.assign(state, { vx: 65, vy: -190, spin: 110 });
    const release = (index, pointerId, cancel = false) => {
      const state = states[index];
      if (!state.drag || state.drag.id !== pointerId) return;
      const tapped = state.drag.distance < 5;
      state.drag = null;
      nodes[index].classList.remove('is-dragging');
      if (nodes[index].hasPointerCapture?.(pointerId)) nodes[index].releasePointerCapture(pointerId);
      if (cancel) Object.assign(state, { x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0 });
      else if (tapped && !preference.matches) launchToss(state);
      bound(index);
      draw(index);
      wake();
    };
    api.current = {
      enter(index) {
        if (preference.matches || states[index].drag) return;
        states[index].vy -= 35;
        states[index].spin += 18;
        wake();
      },
      down(index, event) {
        if (event.button !== 0 || states[index].drag) return;
        const state = states[index];
        state.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, distance: 0 };
        state.vx = state.vy = state.spin = 0;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        event.currentTarget.focus({ preventScroll: true });
        nodes[index].classList.add('is-dragging');
      },
      move(index, event) {
        const state = states[index];
        if (state.drag?.id !== event.pointerId) return;
        const screenX = event.clientX - state.drag.x;
        const screenY = event.clientY - state.drag.y;
        const delta = localDelta(parentMatrix(index), screenX, screenY);
        if (!delta) return;
        const { x: dx, y: dy } = delta;
        const dt = Math.max(0.008, (event.timeStamp - state.drag.time) / 1000);
        state.x += dx;
        state.y += dy;
        state.vx = clamp(dx / dt, -600, 600);
        state.vy = clamp(dy / dt, -600, 600);
        if (!preference.matches) {
          state.angle = clamp(state.angle + dx * 0.045, -18, 18);
          state.spin = state.vx * 0.12;
        }
        state.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, distance: state.drag.distance + Math.hypot(screenX, screenY) };
        bound(index);
        draw(index);
      },
      up: (index, event) => release(index, event.pointerId),
      cancel: (index, event) => release(index, event.pointerId, true),
      key(index, event) {
        const state = states[index];
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Home', 'Escape'].includes(event.key)) return;
        // Only the four arrows are swallowed, because the square genuinely
        // owns them: design/hero-art.md has the header rainbow keep its hands
        // off focused controls (and RainbowBar already lists .play-square),
        // which only makes sense if the control keeps them. Home and Space are
        // different - both belong to the page, and eating them here means a
        // reader who tabs onto a square can no longer scroll the way they
        // arrived. Home still resets the square; it just no longer cancels
        // the browser's own jump to the top. Enter and Escape are let through
        // too, since nothing on the page acts on them once a square has focus.
        if (event.key.startsWith('Arrow')) event.preventDefault();
        if (event.key === 'Escape' || event.key === 'Home') {
          if (state.drag) release(index, state.drag.id, true);
          Object.assign(state, { x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0 });
        } else {
          state.x += event.key === 'ArrowLeft' ? -24 : event.key === 'ArrowRight' ? 24 : 0;
          state.y += event.key === 'ArrowUp' ? -24 : event.key === 'ArrowDown' ? 24 : 0;
          if (event.key === 'Enter' || event.key === ' ') {
            state.y -= 18;
            if (!preference.matches) { state.vy = -150; state.spin = 95; }
          }
        }
        bound(index);
        draw(index);
        wake();
      },
      // A role="button" that cannot be activated is a lie to assistive
      // technology, and the tap-to-toss was previously reachable only from
      // pointer events. Browsers fire click again after a genuine tap, so a
      // plain onClick would toss twice. event.detail is the click count:
      // 0 for a click synthesised by Enter, Space or a screen reader, and 1
      // or more for a real pointer tap - which has already been handled by
      // release(). Guarding on detail === 0 keeps the two paths separate and
      // leaves the pointer behaviour exactly as it was.
      toss(index, event) {
        if (event.detail !== 0) return;
        const state = states[index];
        // Nothing to toss if a drag is still live, or if the reader has asked
        // for reduced motion: release() honours the same preference.
        if (state.drag || preference.matches) return;
        launchToss(state);
        bound(index);
        draw(index);
        wake();
      },
    };
    const scroll = () => {
      const delta = clamp(window.scrollY - previousScroll, -100, 100);
      previousScroll = window.scrollY;
      const bounds = svg.getBoundingClientRect();
      if (preference.matches || document.hidden || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      states.forEach((state, index) => {
        if (!state.drag) {
          state.vy += delta * (index + 1) * 0.23;
          state.spin += delta * (index % 2 ? -0.14 : 0.14);
        }
      });
      wake();
    };
    const configure = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = null;
      if (preference.matches || document.hidden) {
        states.forEach((state, index) => {
          if (state.drag) release(index, state.drag.id, true);
          state.vx = state.vy = state.spin = 0;
        });
      } else wake();
    };
    const layout = () => {
      const heroRect = hero?.getBoundingClientRect();
      states.forEach((state, index) => bound(index, state, heroRect));
      states.forEach((_state, index) => draw(index));
      wake();
    };
    // The scroll choreography changes each square's parent transform after
    // scroll/resize. Recheck even held or sleeping squares once that happens.
    const observer = new window.MutationObserver(layout);
    nodes.forEach(node => observer.observe(node.parentElement, { attributes: true, attributeFilter: ['transform'] }));
    const resizeObserver = window.ResizeObserver ? new window.ResizeObserver(layout) : null;
    if (hero) resizeObserver?.observe(hero);
    window.addEventListener('resize', layout);
    preference.addEventListener('change', configure);
    document.addEventListener('visibilitychange', configure);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      api.current = {};
      unregister.forEach(remove => remove());
      observer.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', layout);
      window.cancelAnimationFrame(frame);
      preference.removeEventListener('change', configure);
      document.removeEventListener('visibilitychange', configure);
      window.removeEventListener('scroll', scroll);
    };
  }, []);

  return <div className="hero-art">
    <svg ref={svgRef} className="hero-geometry" viewBox="0 0 900 600" role="group" aria-label="Play with the squares">
      {squares.map((square, index) => <g key={square.color} className="square-scroll" data-cx={square.x + square.size / 2} data-cy={square.y + square.size / 2}>
        <g className="play-square" role="button" tabIndex="0"
        aria-label={`${square.color === 'outline' ? 'Outlined' : square.color} square. Drag or click to move and toss, arrow keys to nudge, Enter or Space to toss, Escape or Home to reset. The arrow keys are used here; Space and Home still scroll the page.`}
        onPointerEnter={() => api.current.enter?.(index)} onPointerDown={event => api.current.down?.(index, event)} onPointerMove={event => api.current.move?.(index, event)}
        onPointerUp={event => api.current.up?.(index, event)} onPointerCancel={event => api.current.cancel?.(index, event)}
        onLostPointerCapture={event => api.current.cancel?.(index, event)} onKeyDown={event => api.current.key?.(index, event)}
        onClick={event => api.current.toss?.(index, event)}>
        <rect className={`square-${square.color}`} x={square.x} y={square.y} width={square.size} height={square.size} />
      </g></g>)}
    </svg>
  </div>;
}
