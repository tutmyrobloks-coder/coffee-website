import { useEffect, useRef } from 'react';
import { live, damp, smooth, lerp } from '../story';
import { about } from '../content';

// Letters are liquid: they stretch in as you arrive and swell under the cursor.
export default function About() {
  const block = useRef(), body = useRef();
  useEffect(() => {
    const lines = [...block.current.querySelectorAll('.line')];
    const letters = lines.map((l) => [...l.querySelectorAll('i')].map((el) => ({ el, w: 50, last: 0 })));
    let id, prev = performance.now(), moved = 0, lx = 0, ly = 0;
    const tick = (now) => {
      id = requestAnimationFrame(tick);
      const dt = Math.min((now - prev) / 1000, 0.05), s = live.s;
      prev = now;
      const visible = s > 0.6 && s < 1.75;
      block.current.style.visibility = body.current.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      const out = 1 - smooth(1.47, 1.6, s);
      const mx = (live.pointer.x + 1) * 0.5 * innerWidth, my = (1 - live.pointer.y) * 0.5 * innerHeight;
      moved = damp(moved, Math.min(1, Math.hypot(mx - lx, my - ly) / 8), 3, dt);
      lx = mx; ly = my;
      lines.forEach((line, i) => {
        const inn = live.reduced ? 1 : smooth(0.7 + i * 0.09, 0.98 + i * 0.09, s);
        line.style.opacity = inn * out;
        line.style.transform = `translateY(${((1 - inn) * 0.5 - (1 - out) * 0.35).toFixed(3)}em)`;
        const base = lerp(50, i % 2 ? (innerWidth < innerHeight * 0.8 ? 104 : 118) : 84, inn);
        const box = letters[i].map(({ el }) => el.getBoundingClientRect());
        letters[i].forEach((l, k) => {
          const r = box[k];
          const near = live.coarse || live.reduced ? 0 : Math.exp(-((Math.hypot((r.left + r.width / 2 - mx) * 0.8, r.top + r.height / 2 - my) / 150) ** 2));
          l.w = damp(l.w, base + near * (i % 2 ? 32 : 60), 9, dt);
          if (Math.abs(l.w - l.last) > 0.25) {
            l.last = l.w;
            l.el.style.fontStretch = `${l.w.toFixed(1)}%`;
          }
        });
      });
      const b = smooth(1.05, 1.2, s) * out;
      body.current.style.opacity = b;
      body.current.style.transform = `translateY(${((1 - b) * 24).toFixed(1)}px)`;
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <section id="about" className="about">
      <div className="sticky">
        <h2 ref={block} aria-label={about.lines.join(' ')}>
          {about.lines.map((l) => (
            <span className="line" key={l} aria-hidden="true">
              {[...l].map((c, i) => <i key={i}>{c === ' ' ? '\u00a0' : c}</i>)}
            </span>
          ))}
        </h2>
        <p ref={body}>{about.body}</p>
      </div>
    </section>
  );
}
