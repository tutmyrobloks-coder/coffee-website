import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import gsap from 'gsap';
import { live, cue, startScroll, buildTimeline, seek } from './story';
import { projects } from './content';
import Nav from './sections/Nav';
import Hero from './sections/Hero';
import About from './sections/About';
import Services from './sections/Services';
import Pricing from './sections/Pricing';
import Projects from './sections/Projects';
import Contact from './sections/Contact';

const Scene = lazy(() => import('./scene/Scene'));

const hasWebGL = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();

// If the 3D scene cannot run, the page stays readable on flat colours.
class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function App() {
  const [fonts, setFonts] = useState(false);
  const [flat, setFlat] = useState(!hasWebGL);
  const [ready, setReady] = useState(!hasWebGL);

  // The cup and the glass are printed with the site's typeface, so it has to load first.
  useEffect(() => {
    const go = () => setFonts(true);
    Promise.race([
      Promise.all([document.fonts.load('800 expanded 40px "Anybody Variable"', 'dwdimk'), document.fonts.load('700 expanded 40px "Anybody Variable"', 'Shot')]),
      new Promise((r) => setTimeout(r, 4000)),
    ]).then(go, go);
  }, []);

  useEffect(() => startScroll(), []);

  useEffect(() => {
    const move = (e) => {
      live.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      live.pointer.y = 1 - (e.clientY / innerHeight) * 2;
    };
    const down = (e) => { live.touching = true; move(e); };
    const up = () => (live.touching = false);
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', down, { passive: true });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
  }, []);

  // The 3D loop normally moves the story. Without it, a plain ticker keeps the text in step.
  useEffect(() => {
    if (!flat) return;
    buildTimeline(false);
    const n = projects.length, step = (Math.PI * 2) / n;
    const tick = () => {
      seek((live.s = live.target));
      const i = (((Math.round(cue.ring * (n - 1) - live.ring.offset / step) % n) + n) % n);
      if (i !== live.ring.active) live.ring.onActive?.((live.ring.active = i));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [flat]);

  const onReady = useCallback(() => {
    setReady(true);
    if (live.reduced) live.intro = 1;
    else gsap.to(live, { intro: 1, duration: 2.1, ease: 'expo.out', delay: 0.15 });
  }, []);

  return (
    <div className={`site${ready ? ' is-ready' : ''}${flat ? ' is-flat' : ''}`}>
      <div className="room" />
      {!flat && <canvas className="back" aria-hidden="true" />}
      {fonts && !flat && (
        <SceneBoundary onFail={() => { setFlat(true); setReady(true); }}>
          <Suspense fallback={null}><Scene onReady={onReady} /></Suspense>
        </SceneBoundary>
      )}
      <Nav />
      <main>
        <Hero />
        <About />
        <Services />
        <Pricing />
        <Projects />
        <Contact />
      </main>
      <div className="grain" aria-hidden="true" />
      <div className="wave" aria-hidden="true">
        {[0, 1].map((k) => <svg key={k} viewBox="0 0 1200 90" preserveAspectRatio="none"><path d="M0 90V46C120 8 230 10 350 38s210 44 330 12S900 2 1010 30s140 26 190 12v48z" /><path d="M0 46C120 8 230 10 350 38s210 44 330 12S900 2 1010 30s140 26 190 12" /></svg>)}
      </div>
      <div className="curtain" aria-hidden="true"><span>dwdimk</span></div>
    </div>
  );
}
