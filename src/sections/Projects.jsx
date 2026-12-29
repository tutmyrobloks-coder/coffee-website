import { useEffect, useState } from 'react';
import { live } from '../story';
import { projects } from '../content';
import { useDrag } from './useDrag';

const STEP = (Math.PI * 2) / projects.length;

export default function Projects() {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    live.ring.onActive = setActive;
    return () => (live.ring.onActive = null);
  }, []);
  useEffect(() => { live.ring.focus = open ? 1 : 0; }, [open]);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    const from = scrollY;
    const away = () => Math.abs(scrollY - from) > innerHeight * 0.3 && setOpen(false);
    addEventListener('keydown', esc);
    addEventListener('scroll', away, { passive: true });
    return () => { removeEventListener('keydown', esc); removeEventListener('scroll', away); };
  }, [open]);

  let flick = 0;
  const turn = (d) => { setOpen(false); live.ring.offset -= d * STEP; };
  const stage = useDrag({
    onStart: () => { live.ring.drag = true; },
    onMove: (dx) => { if (Math.abs(dx)) { live.ring.offset += dx * 0.0042; flick = dx; live.ring.flick = dx; } },
    onEnd: (_, far) => {
      live.ring.drag = false;
      if (far > 7) { live.ring.offset += Math.max(-0.5, Math.min(0.5, (live.ring.flick || 0) * 0.03)); setOpen(false); }
      live.ring.flick = 0;
    },
    onTap: (e) => {
      const r = stage.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < 0.2) turn(-1);
      else if (x > 0.8) turn(1);
      else setOpen((o) => !o);
    },
  });
  const p = projects[active];
  return (
    <section id="projects" className={`projects${open ? ' is-open' : ''}`}>
      <div className="sticky">
        <h2>Projects</h2>
        <div className="stage" data-stage="ring" data-grab ref={stage}
          onPointerEnter={() => (live.ring.hover = true)} onPointerLeave={() => (live.ring.hover = false)} />
        <div className="projects__info" aria-live="polite">
          <h3 key={p.name}>{[...p.name].map((c, i) => <i key={i} style={{ '--i': i }}>{c === ' ' ? '\u00a0' : c}</i>)}</h3>
          <div className="projects__meta">
            <p>{p.kind}, demo project</p>
            <p className="projects__body">{p.body}</p>
            <div className="projects__ctl">
              <button onClick={() => turn(-1)} aria-label="Previous project"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8" /></svg></button>
              <button onClick={() => turn(1)} aria-label="Next project"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8" /></svg></button>
              <button className="wide" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Put it back' : 'Take a closer look'}</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
