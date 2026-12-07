import type { CSSProperties } from "react";

/*
 * The sparkle over frame 1's sky (the aurora itself moves in
 * HeroAuroraCanvas): stars that twinkle, and now and then a shooting star
 * over the top left. Board pixels, clear of the copy and the tiles; the
 * desktop sky runs from x -700 to 2100, so stars sit past the board's
 * edges too. Nothing here
 * shows until the frame plays (hero-bento-motion.css), so the resting frame
 * stays the concept's own. Night only: the day sky (light mode, 4 Oct 2026)
 * hides it.
 */
type Star = [x: number, y: number, size: number];

const DESKTOP_STARS: Star[] = [
    [-560, 90, 2], [-420, 210, 3], [-300, 60, 2], [-180, 300, 2], [-80, 140, 3], [-250, 470, 2],
    [40, 40, 2], [150, 120, 2], [260, 190, 3], [380, 70, 2], [520, 150, 2], [610, 40, 3],
    [720, 110, 2], [860, 60, 2], [960, 140, 3], [1100, 30, 2], [1210, 120, 2], [1330, 70, 3],
    [1450, 160, 2], [1560, 50, 2], [1680, 230, 3], [1790, 110, 2], [1900, 300, 2], [2000, 80, 3],
    [1500, 420, 2], [1620, 560, 2],
];

const PHONE_STARS: Star[] = [
    [24, 40, 2], [90, 20, 2], [160, 56, 3], [230, 30, 2], [300, 62, 2], [360, 24, 3],
    [14, 300, 2], [376, 250, 2], [30, 420, 3], [362, 400, 2],
];

const star = ([x, y, size]: Star, i: number) =>
    ({ left: x, top: y, width: size, height: size, "--d": `${(3 + ((i * 7) % 4)).toFixed(1)}s`, "--i": i }) as CSSProperties;

export default function HeroSkyFx({ board }: { board: "desktop" | "phone" }) {
    const stars = board === "desktop" ? DESKTOP_STARS : PHONE_STARS;

    return (
        <div className="hba-fx" aria-hidden="true">
            {stars.map((s, i) => <span key={i} className="hba-star" style={star(s, i)} />)}
            <span className="hba-shoot" />
        </div>
    );
}
