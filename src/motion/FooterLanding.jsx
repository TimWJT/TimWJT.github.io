import { useEffect, useRef } from 'react';
import { createSynth } from './pondAudio';

const colors = ['#315cd5', '#e77743', '#dfc14e', '#64704e', '#315cd5', '#e77743', '#dfc14e', '#64704e', '#315cd5', '#e77743', '#dfc14e', '#64704e'];

// A soft approach stays lively; faster arrivals progressively deepen the impact.
export const landingStrength = velocity => 4 + 96 * (1 - Math.exp(-Math.max(0, velocity) / 2400));

const KEY_ANIM_SECONDS = 0.42;

export default function FooterLanding() {
  const bandRef = useRef(null);

  useEffect(() => {
    const band = bandRef.current;
    const tiles = [...band.querySelectorAll('.landing-tile')];
    const synth = createSynth();
    const remaining = () => Math.max(0, (document.scrollingElement || document.documentElement).scrollHeight - window.innerHeight - window.scrollY);
    let armed = true;
    let previousY = window.scrollY;
    let previousTime = window.performance.now();
    let frame = 0;
    let start = null;
    let amplitude = 0;
    let impacts = 0;
    let speed = 0;
    let speedTime = 0;
    // When each bar was last played (null if it's at rest).
    const keyHits = tiles.map(() => null);

    const rememberSpeed = (velocity, time) => {
      // Preserve approach momentum when the final scroll step is clipped by the floor.
      speed = Math.max(velocity, speed * Math.exp(-(time - speedTime) / 180));
      speedTime = time;
      return speed;
    };

    const reset = () => {
      window.cancelAnimationFrame(frame);
      frame = 0;
      start = null;
      amplitude = 0;
      for (let i = 0; i < keyHits.length; i += 1) keyHits[i] = null;
      tiles.forEach(tile => tile.style.removeProperty('transform'));
      band.style.removeProperty('--ground-shift');
    };

    const tick = time => {
      frame = 0;
      if (document.hidden) { reset(); return; }

      let impactActive = false;
      let elapsed = 0;
      if (amplitude > 0) {
        start ??= time;
        elapsed = (time - start) / 1000;
        if (elapsed <= 1.1) {
          impactActive = true;
        } else {
          start = null;
          amplitude = 0;
        }
      }

      let keyActive = false;
      tiles.forEach((tile, index) => {
        let scale = 1;
        if (impactActive) {
          // One dip and a small bump. Only the bar heights change, the bases stay put.
          const t = Math.max(0, elapsed - index * 0.018);
          const dip = t < 0.28 ? Math.sin(Math.PI * t / 0.28) ** 2 : 0;
          const crest = t >= 0.28 && t < 0.88
            ? Math.sin(Math.PI * (t - 0.28) / 0.6) ** 2 : 0;
          scale *= 1 - dip * amplitude * 0.006 + crest * amplitude * 0.0008;
        }

        const hitTime = keyHits[index];
        if (hitTime !== null) {
          const kt = (time - hitTime) / 1000;
          if (kt < KEY_ANIM_SECONDS) {
            keyActive = true;
            const dip = kt < 0.14 ? Math.sin(Math.PI * kt / 0.14) ** 2 : 0;
            const rebound = kt >= 0.14 ? Math.sin(Math.PI * (kt - 0.14) / (KEY_ANIM_SECONDS - 0.14)) ** 2 : 0;
            scale *= 1 - dip * 0.28 + rebound * 0.05;
          } else {
            keyHits[index] = null;
          }
        }

        if (impactActive || hitTime !== null) {
          tile.style.transform = `scaleY(${scale})`;
        } else if (tile.style.transform) {
          tile.style.removeProperty('transform');
        }
      });

      if (impactActive || keyActive) {
        frame = window.requestAnimationFrame(tick);
      } else {
        reset();
      }
    };

    const wake = () => {
      if (!frame && !document.hidden) frame = window.requestAnimationFrame(tick);
    };

    const impact = velocity => {
      const now = window.performance.now();
      if (document.hidden || !armed) return;
      armed = false;
      reset();
      amplitude = landingStrength(rememberSpeed(velocity, now));
      band.dataset.strength = String(amplitude);
      band.dataset.impacts = String(++impacts);
      wake();
    };

    const strikeKey = (index) => {
      if (document.hidden || index < 0 || index >= tiles.length) return;
      const now = window.performance.now();
      // Small debounce per bar so hovering on its edge doesn't keep retriggering it.
      if (keyHits[index] !== null && now - keyHits[index] < 110) return;
      keyHits[index] = now;
      synth.playBarNote(index);
      wake();
    };

    const scroll = () => {
      const time = window.performance.now();
      const delta = window.scrollY - previousY;
      const velocity = delta / Math.max(16, time - previousTime) * 1000;
      previousY = window.scrollY;
      previousTime = time;
      if (delta > 0) rememberSpeed(velocity, time);
      else if (delta < 0) speed = 0;
      const distance = remaining();
      if (distance > 80) armed = true;
      if (distance > window.innerHeight) reset();
      if (distance > 4 || delta <= 0 || !armed) return;
      impact(velocity);
    };

    const configure = () => {
      reset();
      previousY = window.scrollY;
      previousTime = window.performance.now();
      if (remaining() > 80) armed = true;
      speed = 0;
    };

    const tileCleanups = tiles.map((tile, index) => {
      const onDown = () => strikeKey(index);
      tile.addEventListener('pointerdown', onDown);
      return () => {
        tile.removeEventListener('pointerdown', onDown);
      };
    });

    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', configure);
    document.addEventListener('visibilitychange', configure);
    return () => {
      reset();
      synth.dispose();
      tileCleanups.forEach(fn => fn());
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', configure);
      document.removeEventListener('visibilitychange', configure);
    };
  }, []);

  return <div className="footer-landing" ref={bandRef} aria-hidden="true">
    <div className="landing-tiles">
      {colors.map((color, index) => <span key={index} className="landing-tile" style={{ backgroundColor: color }} />)}
    </div>
    <div className="landing-ground" />
  </div>;
}
