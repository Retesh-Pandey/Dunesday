import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';

type Props = { onComplete: () => void };

export default function OpeningIntro({ onComplete }: Props) {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(onComplete, reducedMotion ? 900 : 4600);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <main className="opening-intro" aria-label="Sietch Command introduction">
      <div className="intro-sky" aria-hidden="true">
        <div className="intro-stars" />
        <div className="intro-moon" />
        <div className="intro-shooting-star"><i /></div>
        <div className="intro-dune intro-dune-far" />
        <div className="intro-dune intro-dune-mid" />
        <div className="intro-dune intro-dune-near" />
        <div className="intro-horizon-glow" />
      </div>
      <div className="intro-copy">
        <div className="intro-eyebrow"><span /> ARRAKIS / COLONY 01</div>
        <h1>SIETCH <em>COMMAND</em></h1>
        <p>The desert is listening.</p>
        <div className="intro-rule"><span /></div>
        <div className="intro-caption">A new watch begins</div>
      </div>
      <button className="intro-skip" type="button" onClick={onComplete}>
        Enter command <ArrowRight size={15} />
      </button>
      <div className="intro-progress" aria-hidden="true"><span /></div>
    </main>
  );
}
