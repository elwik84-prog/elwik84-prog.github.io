import SkyBodies from "@/Components/SkyBodies";
import { useHeroNightSky } from "@/hooks/useNightSky";
import { isNightPhase, useDayPhase } from "@/lib/dayPhase";
import { useMotionEnabled } from "@/hooks/useMotionEnabled";
import { auroraIsLive } from "./aurora-pool";
import HeroAuroraCanvas from "./HeroAuroraCanvas";
import HeroLakeCanvas from "./HeroLakeCanvas";
import { lakeIsLive } from "./lake-pool";
import "./hero-phases.css";

/**
 * The hero's sky box: the plate, the sun or the moon and the aurora, and the
 * living lake. Shared with the public pages' bands (HeroSkyBackdrop), so every
 * hero's sky is this one.
 */
export function HeroSkyBox({ play }: { play: boolean }) {
    const night = isNightPhase(useDayPhase());
    const lake = useHeroNightSky() ? "night" : "day";
    // Water already alive this visit goes in on the first render, not after the in-view check: the
    // still lake showing for that frame or two read as the water changing colour on each page.
    const motion = useMotionEnabled();
    const water = play || (motion && lakeIsLive(lake));
    const aurora = play || (motion && auroraIsLive());
    return (
        <div className="hba-sky sky-box" aria-hidden="true">
            <SkyBodies>{aurora && night ? <HeroAuroraCanvas /> : null}</SkyBodies>
            {water ? <HeroLakeCanvas key={lake} sky={lake} /> : null}
        </div>
    );
}

