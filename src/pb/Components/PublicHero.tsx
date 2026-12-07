import HeroScrollCue from "@/Components/HeroScrollCue";
import { useScrollParallax } from "@/Components/useScrollParallax";
import { useMotionEnabled } from "@/hooks/useMotionEnabled";
import HeroBackdrop, { useHeroImage } from "@/Components/HeroBackdrop";
import { useHeroPointer } from "@/Pages/Front/sections/hero/useHeroPointer";
import { useRef, type CSSProperties, type ReactNode } from "react";
import "./aurora-sky.css";
import "./sky-hero.css";
import "./public-hero.css";

/**
 * `mainClassName` for a page that opens on PublicHero: the band runs edge to
 * edge under the nav, so main loses its top padding and width cap and the
 * content below sits in `.sky-hero-body` instead.
 */
export const PUBLIC_HERO_MAIN = "min-h-0! max-w-none! px-0! pt-0!";

export default function PublicHero({
    eyebrow,
    line1,
    line2,
    lead,
    before,
    width = "52.5rem",
    id,
    full = false,
    className,
    bandId,
    as: Band = "header",
    scrollCue = true,
    children,
}: {
    /** The small label over the heading; the home page has none. */
    eyebrow?: ReactNode;
    line1: ReactNode;
    line2?: ReactNode;
    lead?: ReactNode;
    /** Between the eyebrow and the heading. */
    before?: ReactNode;
    /** The widest the page's own content under the lead may run. */
    width?: string;
    /** The heading's id, for a page that labels a region by it. */
    id?: string;
    full?: boolean;
    /** A page's own class, for its own touches to the band. */
    className?: string;
    /** The band's own id (the home page's is "product", which the nav and the page's sections look for). */
    bandId?: string;
    /** "section" where the band is one of a page's sections (the home page). */
    as?: "header" | "section";
    /** Off where nothing follows the band (the error page draws the home hero behind its message). */
    scrollCue?: boolean;
    children?: ReactNode;
}) {
    const band = useRef<HTMLElement>(null);
    const motion = useMotionEnabled();
    useHeroParallax(band, full);
    useHeroPointer(band, full && motion);
    const photo = useHeroImage() !== null;

    return (
        <Band
            ref={band}
            id={bandId}
            data-front-section={Band === "section" ? bandId : undefined}
            aria-labelledby={Band === "section" && id ? id : undefined}
            className={["sky-hero aurora-panel", full ? "hero-full" : "", photo ? "has-photo" : "", className ?? ""].filter(Boolean).join(" ")}
            style={{ "--sky-hero-width": width } as CSSProperties}
            data-nav-tone={photo ? "dark" : undefined}
            data-play={(full && motion) || undefined} data-atlas-allow={full ? "spacing: top padding clears the fixed pill nav; the bottom keeps the hero's scene in view" : "band-height: a compact hero for a tool or detail page; full-height heroes are for landing pages; spacing: top padding clears the fixed pill nav"}
        >
            <HeroBackdrop />
            <div className="sky-hero-inner">
                {eyebrow ? <p className="sky-hero-eyebrow">{eyebrow}</p> : null}
                {before}
                {/* The space before the second line keeps the two apart in the
                    heading's accessible name. */}
                <h1 id={id} className="sky-hero-title" data-atlas-allow="title-size: hero display heading; text-scale: hero display heading">
                    <span className="sky-hero-line">{line1}</span>
                    {line2 ? <>{" "}<span className="sky-hero-glow">{line2}</span></> : null}
                </h1>
                {lead ? <div className="sky-hero-lead">{lead}</div> : null}
                {children ? <div className="sky-hero-extra">{children}</div> : null}
            </div>
            {scrollCue ? <HeroScrollCue /> : null}
        </Band>
    );
}

/**
 * How far the band has scrolled away, as --hero-shift (px) and --hero-fade
 * (0 to 1) on the band; public-hero.css turns them into the parallax. The
 * front page's hero (hero-bento-motion.css) and its other bands (MinSection)
 * share the same hook, useScrollParallax.
 */
export function useHeroParallax(ref: React.RefObject<HTMLElement | null>, on: boolean) {
    useScrollParallax(ref, on, { name: "hero" });
}
