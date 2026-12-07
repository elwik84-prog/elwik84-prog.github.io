import { ChevronDown } from "lucide-react";
import { useEffect, useRef, type MouseEvent } from "react";
import "./hero-scroll-cue.css";

/** The bands a cue can sit in: PublicHero's, and the home page's aurora hero. */
const HERO = ".sky-hero, .hero-aurora-band";

export default function HeroScrollCue({ label = "Scroll" }: { label?: string }) {
    const cue = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const button = cue.current;
        const hero = button?.closest<HTMLElement>(HERO);
        if (!button || !hero) return;
        let frame = 0;
        const paint = () => {
            frame = 0;
            const { top, height } = hero.getBoundingClientRect();
            const shown = height ? Math.min(Math.max(1 - -top / (height * 0.2), 0), 1) : 1;
            button.style.opacity = shown.toFixed(3);
            button.style.visibility = shown === 0 ? "hidden" : "";
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(paint); };
        paint();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    const onClick = (event: MouseEvent<HTMLButtonElement>) => {
        const hero = event.currentTarget.closest(HERO);
        if (!hero) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: hero.getBoundingClientRect().bottom + window.scrollY, behavior: still ? "auto" : "smooth" });
    };

    return (
        <button ref={cue} type="button" className="hero-scroll-cue" onClick={onClick} aria-label="Scroll to the rest of the page">
            <span className="hero-scroll-cue-label" aria-hidden="true">{label}</span>
            <span className="hero-scroll-cue-ring" aria-hidden="true"><ChevronDown /></span>
        </button>
    );
}
