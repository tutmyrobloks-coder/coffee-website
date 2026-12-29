import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { live } from '../story';
import { contacts } from '../content';

// One click is all it takes: scene/Cubes.jsx throws the cube in and then calls onDrop.
function Cube({ i, contact, onDrop }) {
  const cube = live.cubes[i], ref = useRef();
  useEffect(() => { cube.el = ref.current; return () => (cube.el = null); }, []);
  cube.onDrop = () => onDrop(contact);
  // Without the 3D scene there is nothing to throw, so the button works directly.
  const act = () => (document.querySelector('.canvas') ? (cube.toss = true) : onDrop(contact));
  return <button className="cube" ref={ref} aria-label={`${contact.label}: drop the sugar cube in the cup`} onClick={act} />;
}

export default function Contact() {
  const [full, setFull] = useState(false);
  const [status, setStatus] = useState('');

  // The headline describes the cup as it is.
  useEffect(() => {
    let was = false;
    const tick = () => {
      if (live.s < 3.95) return;
      const now = was ? live.cupFill > 0.45 : live.cupFill > 0.8;
      if (now !== was) setFull((was = now));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const open = (c) => {
    const mail = c.href.startsWith('mailto:');
    if (mail) setStatus(c.href.slice(7)); // shown as text too, for visitors without a mail app
    const tab = window.open(c.href, '_blank');
    if (!tab) { location.href = c.href; return; } // the browser blocked the new tab
    tab.opener = null;
    // A mail app leaves its tab empty: clear it away when the visitor comes back.
    if (mail) addEventListener('focus', () => { try { if (tab.location.href === 'about:blank') tab.close(); } catch { /* a web mail is open there */ } }, { once: true });
  };
  return (
    <section id="contact" className="contact">
      <div className="sticky">
        {/* Both versions are always there; one melts away before the other comes in. */}
        <h2 className="swap" aria-hidden={full}><span>That was</span> <span>the last drop.</span></h2>
        <h2 className="swap" aria-hidden={!full}><span>Fresh cup.</span> <span>Your turn.</span></h2>
        <div className="stage" data-stage="saucer" />
        <div className="contact__side">
          <p className="swap" aria-hidden={full}>Another one is on its way.</p>
          <p className="swap" aria-hidden={!full}>Tell me what you want to build. Pick a sugar cube to choose how we talk.</p>
        </div>
        <button className="spoon" ref={(el) => (live.stir.el = el)} aria-label="Stir the coffee with the spoon" onClick={() => (live.stir.want = true)} />
        <div className="cubes">
          {contacts.map((c, i) => (
            <div key={c.id}><div className="home" data-stage={`cube${i}`}><Cube i={i} contact={c} onDrop={open} /></div><span aria-hidden="true">{c.label}</span></div>
          ))}
        </div>
        <p className="status" role="status">{status}</p>
      </div>
    </section>
  );
}
