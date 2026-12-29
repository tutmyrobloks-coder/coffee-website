import { useEffect, useRef } from 'react';
import { live, goTo, clamp, SECTIONS } from '../story';

const LINKS = [['about', 'About'], ['services', 'Services'], ['pricing', 'Pricing'], ['projects', 'Projects'], ['contact', 'Contact']];

export default function Nav() {
  const nav = useRef(), level = useRef();
  useEffect(() => {
    let id, tone, here, last = scrollY, hidden = false;
    const tick = () => {
      const s = live.s;
      // The cup in the corner empties as you read down the page.
      level.current.setAttribute('transform', `translate(0 ${(clamp(s / 5.5) * 17).toFixed(2)})`);
      const t = s > 1.74 && s < 3.55 ? 'light' : 'dark';
      if (t !== tone) document.documentElement.dataset.tone = tone = t;
      const h = SECTIONS[Math.min(5, Math.floor(s + 0.25))];
      if (h !== here) {
        here = h;
        nav.current.querySelectorAll('a').forEach((a) => (a.hash === `#${h}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      }
      // Out of the way while pouring down the page, back as soon as you turn around.
      const y = scrollY;
      if (Math.abs(y - last) > 6) {
        const hide = y > last && y > innerHeight * 0.4;
        if (hide !== hidden) nav.current.classList.toggle('is-away', (hidden = hide));
        last = y;
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, []);
  const go = (id) => (e) => { e.preventDefault(); goTo(id); };
  return (
    <header className="nav" ref={nav}>
      <a className="nav__home" href="#hero" onClick={go('hero')} aria-label="dwdimk, back to the top">
        <svg viewBox="0 0 40 32" width="40" height="32" aria-hidden="true">
          <clipPath id="cup"><path d="M4 5h24v12a10 10 0 0 1-10 10h-4A10 10 0 0 1 4 17z" /></clipPath>
          <g clipPath="url(#cup)"><rect ref={level} x="0" y="9" width="32" height="24" className="nav__coffee" /></g>
          <path d="M4 5h24v12a10 10 0 0 1-10 10h-4A10 10 0 0 1 4 17zM28 9h2.500a5 5 0 0 1 0 10H28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </a>
      <nav aria-label="Sections">
        {LINKS.map(([id, label]) => <a key={id} href={`#${id}`} onClick={go(id)}>{label}</a>)}
      </nav>
    </header>
  );
}
