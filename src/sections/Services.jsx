import { live } from '../story';
import { services } from '../content';
import { useDrag } from './useDrag';

const Title = ({ of }) => <h3>{of.title.map((t) => <span key={t}>{t} </span>)}</h3>;
const Copy = ({ of }) => <div className="copy"><p>{of.body}</p><p className="hint">{(live.coarse && of.hintTouch) || of.hint}</p></div>;

export default function Services() {
  const { web, interactive, spatial, custom } = services;
  const moka = useDrag({
    onStart: () => (live.moka.held = true),
    onMove: (dx, dy) => {
      const m = live.moka;
      m.yaw += dx * 0.01;
      m.vy = dx * 0.35;
      m.pitch = Math.max(-0.5, Math.min(0.8, m.pitch + dy * 0.006));
    },
    onEnd: () => (live.moka.held = false),
    onTap: () => (live.moka.open = live.moka.open ? 0 : 1),
  });
  const key = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
  const nextShape = () => {
    const s = live.shape;
    if (s.mix < 0.6) return;
    Object.assign(s, { from: s.to, to: (s.to + 1) % 4, mix: 0 });
  };
  return (
    <section id="services" className="services">
      <h2 className="sr">Services</h2>
      <article className="svc svc--web">
        <div className="stage" data-stage="web" role="button" tabIndex={0} aria-label="Take the page apart"
          onPointerEnter={(e) => e.pointerType === 'mouse' && (live.webHover = 1)} onPointerLeave={() => (live.webHover = 0)}
          onClick={(e) => { if (e.nativeEvent.pointerType !== 'mouse') live.webHover = live.webHover ? 0 : 1; }}
          onKeyDown={key(() => (live.webHover = live.webHover ? 0 : 1))} />
        <Title of={web} />
        <Copy of={web} />
      </article>
      <article className="svc svc--interactive">
        <Title of={interactive} />
        <div className="stage" data-stage="interactive" onPointerDown={() => live.ripples.push({})} />
        <Copy of={interactive} />
      </article>
      <article className="svc svc--spatial">
        <div className="stage" data-stage="spatial" data-grab ref={moka} role="button" tabIndex={0} aria-label="Open or close the moka pot"
          onKeyDown={key(() => (live.moka.open = live.moka.open ? 0 : 1))} />
        <Title of={spatial} />
        <Copy of={spatial} />
      </article>
      <article className="svc svc--custom" data-hold="blob">
        <div className="pin">
          <Title of={custom} />
          <div className="stage" data-stage="blob" role="button" tabIndex={0} aria-label="Change the shape of the coffee" onClick={nextShape} onKeyDown={key(nextShape)} />
          <Copy of={custom} />
        </div>
      </article>
    </section>
  );
}
