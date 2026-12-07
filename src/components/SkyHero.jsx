import PublicHero from '@/Components/PublicHero';
import { initializeAppearance } from '@/hooks/useAppearance';
import { initializeLenisSmoothScroll } from '@/lib/lenisSmoothScroll';
import '../pb/tokens.css';
import '../pb/phase-accent.css';
import '../pb/hero-copy.css';
import '@/Pages/Front/front-tokens.css';

// Before React's effects run, so the parallax loop finds Lenis already scrolling.
if (typeof window !== 'undefined') {
  initializeAppearance();
  initializeLenisSmoothScroll();
}

export default function SkyHero({ eyebrow, title, lead, cta, more }) {
  return (
    <PublicHero as="section" bandId="top" id="hero-title" full eyebrow={eyebrow} line1={title} lead={lead}>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a className="btn" href="#enquire">{cta}</a>
        <a className="btn-ghost" href="#about">{more}</a>
      </div>
    </PublicHero>
  );
}
