// "Pick 3 words" (Figma: ride namer and namer title / rideNamePart).
// Each column shows only as many words as fit without scrolling, picked at
// random from the "ride naming words" table. A picked word always stays in view.
import { useEffect, useMemo, useRef, useState } from 'react';

const ROW = 30;   // height of one word button
const GAP = 14;   // space between buttons

export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export default function WordPicker({ columns, picked, onPick }) {
  const box = useRef(null);
  const [fit, setFit] = useState(6);
  // A fresh random order each time this step opens. Keyed on the words
  // themselves, so background data refreshes don't reshuffle the screen.
  const key = JSON.stringify(columns);
  const order = useMemo(() => JSON.parse(key).map(shuffle), [key]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setFit(Math.max(1, Math.floor((e.contentRect.height + GAP) / (ROW + GAP)))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="wordcols" ref={box}>
      {order.map((col, c) => {
        let shown = col.slice(0, fit);
        const p = picked[c];
        if (p && !shown.includes(p)) shown = [p, ...shown.slice(0, fit - 1)];
        return (
          <div key={c} className="wordcol" role="group" aria-label={`Word ${c + 1}`}>
            {shown.map((w) => {
              const on = p === w;
              return (
                <button key={w} className={`namepart ${on ? 'on' : ''}`} aria-pressed={on}
                  disabled={p != null && !on} onClick={() => onPick(c, w)}>{w}</button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
