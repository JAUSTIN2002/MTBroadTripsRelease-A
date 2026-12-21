// A 3D picker wheel, seen edge-on like a real turning drum.
// - Drag, flick, mouse-wheel, arrow keys, or tap a number.
// - loop: the list repeats endlessly (1 → 12 → 11 …).
// - onStep(from, to) fires for every number that passes the centre, so the
//   time picker can flip AM/PM exactly when the hour passes 11 ↔ 12.
import { useCallback, useEffect, useRef, useState } from 'react';

const ROW = 40;              // height of one number
const STEP_DEG = 20;         // angle between numbers on the drum
const RADIUS = ROW / (2 * Math.tan((STEP_DEG * Math.PI) / 360));
const mod = (n, m) => ((n % m) + m) % m;
const ease = (t) => 1 - (1 - t) ** 3;

export default function Wheel({ items, value, onStep, loop = true, label, fmt = String }) {
  const n = items.length;
  const valueOf = (i) => items[loop ? mod(i, n) : Math.max(0, Math.min(n - 1, i))];
  const [pos, setPos] = useState(() => Math.max(0, items.indexOf(value)));
  const p = useRef(pos);           // live position (in numbers, can be fractional)
  const last = useRef(Math.round(pos));
  const anim = useRef(0);
  const drag = useRef(null);
  const busy = useRef(false);
  const el = useRef(null);
  const stepRef = useRef(onStep); stepRef.current = onStep;

  const clampPos = (x) => (loop ? x : Math.max(-0.35, Math.min(n - 1 + 0.35, x)));
  const set = useCallback((x) => {
    x = clampPos(x);
    p.current = x;
    const r = loop ? Math.round(x) : Math.max(0, Math.min(n - 1, Math.round(x)));
    while (last.current !== r) {           // report every number passed
      const dir = r > last.current ? 1 : -1;
      const from = valueOf(last.current);
      last.current += dir;
      stepRef.current?.(from, valueOf(last.current));
    }
    setPos(x);
  }, [loop, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const animateTo = useCallback((target, ms) => {
    cancelAnimationFrame(anim.current);
    const from = p.current; const t0 = performance.now();
    const dur = ms ?? Math.min(1100, 260 + Math.abs(target - from) * 70);
    busy.current = true;
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      set(from + (target - from) * ease(t));
      if (t < 1) anim.current = requestAnimationFrame(tick); else busy.current = false;
    };
    anim.current = requestAnimationFrame(tick);
  }, [set]);
  const settle = (x) => animateTo(loop ? Math.round(x) : Math.max(0, Math.min(n - 1, Math.round(x))));

  // Follow outside changes (e.g. AM/PM flipped by the hour wheel).
  useEffect(() => {
    if (busy.current || drag.current || valueOf(last.current) === value) return;
    const at = items.indexOf(value); if (at < 0) return;
    let target = at;
    if (loop) { const base = Math.round(p.current); target = base + mod(at - mod(base, n) + n / 2, n) - n / 2; }
    animateTo(target, 320);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mouse wheel / trackpad
  useEffect(() => {
    const node = el.current; let t = 0;
    const onWheel = (e) => {
      e.preventDefault(); cancelAnimationFrame(anim.current); busy.current = true;
      set(p.current + e.deltaY / ROW / (e.deltaMode ? 0.4 : 1.6));
      clearTimeout(t); t = setTimeout(() => settle(p.current), 110);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => { node.removeEventListener('wheel', onWheel); clearTimeout(t); };
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const down = (e) => {
    cancelAnimationFrame(anim.current); busy.current = true;
    el.current.setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, start: p.current, moved: 0, samples: [[performance.now(), e.clientY]], target: e.target };
  };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    d.moved = Math.max(d.moved, Math.abs(e.clientY - d.y));
    d.samples.push([performance.now(), e.clientY]); if (d.samples.length > 6) d.samples.shift();
    set(d.start - (e.clientY - d.y) / ROW);
  };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    if (d.moved < 5) return settle(p.current);      // a tap: the row's click turns the wheel
    // Speed over the last ~80 ms; a finger that stopped before lifting doesn't flick.
    const now = performance.now();
    const recent = d.samples.filter(([t]) => now - t < 80);
    let v = 0;
    if (recent.length >= 2) {
      const [t0, y0] = recent[0]; const [t1, y1] = recent[recent.length - 1];
      if (t1 > t0) v = -(y1 - y0) / ROW / (t1 - t0);   // numbers per ms
    }
    settle(p.current + v * 260);                      // flick carries on, then eases to a stop
  };
  const key = (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); animateTo(Math.round(p.current) + (e.key === 'ArrowDown' ? 1 : -1), 260);
    }
  };

  const centre = Math.round(pos);
  const rows = [];
  for (let k = centre - 5; k <= centre + 5; k++) {
    if (!loop && (k < 0 || k >= n)) continue;
    const a = (k - pos) * STEP_DEG;
    if (Math.abs(a) >= 90) continue;
    const near = Math.abs(k - pos) < 0.5;
    rows.push(
      <div key={k} data-k={k} className={`drum-row ${near ? 'on' : ''}`} onClick={() => animateTo(k)}
        style={{ transform: `rotateX(${-a}deg) translateZ(${RADIUS}px)`, opacity: Math.cos((a * Math.PI) / 180) ** 1.5 }}>
        {fmt(valueOf(k))}
      </div>,
    );
  }
  const cur = valueOf(Math.round(pos));
  return (
    <div className="drum" ref={el} tabIndex={0} role="spinbutton" aria-label={label}
      aria-valuetext={fmt(cur)} onKeyDown={key}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="drum-face" style={{ transform: `translateZ(${-RADIUS}px)` }}>{rows}</div>
    </div>
  );
}
