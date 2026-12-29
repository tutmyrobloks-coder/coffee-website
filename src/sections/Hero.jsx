import { live, goTo } from '../story';
import { useDrag } from './useDrag';

export default function Hero() {
  const ref = useDrag({
    onStart: () => { live.spin.held = true; live.spin.v = 0; },
    onMove: (dx) => {
      if (live.pour.w > 0.02) return; live.spin.a += dx * 0.009; live.spin.v = dx * 0.35; },
    onEnd: () => (live.spin.held = false),
  });
  return (
    <section id="hero" className="hero">
      {/* The headline sits behind the canvas, so the cup hangs in front of it and the coffee swallows it. */}
      <div className="hero__back sticky">
        <h1><span>Hello,</span> <span>client.</span></h1>
      </div>
      <div className="hero__front">
        <div className="sticky" ref={ref} data-grab>
          <p className="hero__lead">I'm dwdimk — a developer creating unique digital experiences.</p>
          <button className="hero__hint" onClick={() => goTo('about')} onPointerDown={(e) => e.stopPropagation()}>
            <span className="drop" aria-hidden="true" />
            Scroll to pour
          </button>
        </div>
      </div>
    </section>
  );
}
