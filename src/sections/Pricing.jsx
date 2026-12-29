import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { live, clamp, smooth } from '../story';
import { pricing } from '../content';
import { useDrag } from './useDrag';

const LAST = pricing[pricing.length - 1].at;
const nearest = (v) => pricing.reduce((b, p, i) => (Math.abs(p.at - v) < Math.abs(pricing[b].at - v) ? i : b), 0);
const priceAt = (v) => {
  if (v <= pricing[0].at) return pricing[0].price * (v / pricing[0].at);
  for (let i = 1; i < pricing.length; i++) {
    const a = pricing[i - 1], b = pricing[i];
    if (v <= b.at) return a.price + ((b.price - a.price) * (v - a.at)) / (b.at - a.at);
  }
  return pricing[pricing.length - 1].price;
};

export default function Pricing() {
  const [tier, setTier] = useState(1);
  const amount = useRef(), tag = useRef(), text = useRef();
  const settle = (i) => {
    setTier(i);
    gsap.to(live, { level: pricing[i].at, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
  };
  const stage = useDrag({
    onStart: () => gsap.killTweensOf(live, 'level'),
    onMove: (_, dy) => {
      const h = stage.current.clientHeight * 0.84;
      live.level = clamp(live.level - dy / h, 0.06, LAST + 0.03);
      setTier(nearest(live.level));
    },
    onEnd: () => settle(nearest(live.level)),
    onTap: (e) => {
      const r = stage.current.getBoundingClientRect();
      settle(nearest(clamp(1 - (e.clientY - r.top - r.height * 0.09) / (r.height * 0.84))));
    },
  });
  useEffect(() => {
    let id, shown = -1;
    const tick = () => {
      id = requestAnimationFrame(tick);
      if (live.s < 2.7 || live.s > 4.1) return;
      const count = document.querySelector('.canvas') ? live.pour.beaker : 1; // the price rises with the coffee
      const v = Math.round((priceAt(live.level) * count) / 50) * 50;
      if (v !== shown) amount.current.textContent = `$${(shown = v).toLocaleString('en-US')}`;
      const o = 1 - smooth(3.46, 3.56, live.s);
      text.current.style.opacity = o;
      text.current.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      const a = live.anchors.beaker;
      if (a && live.beakerY !== undefined) {
        const H = innerHeight, pxPer = H / 5.984;
        tag.current.style.transform = `translate(${innerWidth / 2 + live.beakerRight * pxPer}px, ${H / 2 - live.beakerY * pxPer}px)`;
        tag.current.style.opacity = live.pour.beaker > 0.97 && live.s < 3.48 ? 1 : 0;
      }
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  const p = pricing[tier];
  const key = (e) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); settle(clamp(tier + d, 0, pricing.length - 1)); }
  };
  return (
    <section id="pricing" className="pricing">
      <div className="sticky">
        <div className="pricing__text" ref={text}>
          <h2>How big is the pour?</h2>
          <p className="pricing__amount"><small>from</small> <span ref={amount}>$1,800</span></p>
          <div className="pricing__tier" key={tier}>
            <h3>{p.name}</h3>
            <p>{p.body} {p.time}.</p>
            <ul>{p.includes.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <div className="pricing__picks">
            {pricing.map((o, i) => <button key={o.mark} aria-pressed={i === tier} onClick={() => settle(i)}>{o.mark}</button>)}
          </div>
          <p className="note">Demo prices, for layout only.</p>
        </div>
        <div className="stage" data-stage="beaker" ref={stage} role="slider" tabIndex={0} aria-label="Project size" aria-orientation="vertical"
          aria-valuemin={0} aria-valuemax={pricing.length - 1} aria-valuenow={tier} aria-valuetext={`${p.name}, from $${p.price}`} onKeyDown={key} />
      </div>
      <div className="pricing__tag" ref={tag} aria-hidden="true"><span>Drag the level</span></div>
    </section>
  );
}
