import { useLayoutEffect, useRef } from "react";
import { attachAurora } from "./aurora-pool";

/**
 * The moving aurora, drawn over the static sky in the same box
 * (hero-bento.css) and faded in once its first frame is up. Mounted only
 * while the frame plays, so with reduced motion the still image is the sky.
 * The closing band (MinimalClose.tsx) draws the same sky with its own class.
 * The canvas itself is kept across pages (aurora-pool.ts) and placed after
 * this marker before the page paints, so a page switch carries the aurora on
 * rather than starting it again.
 */
export default function HeroAuroraCanvas({ className = "hba-aurora-gl", warp = 1 }: {
    className?: string;
    /** How far the curtains move; less keeps their rays sharp (aurora-sky.ts). */
    warp?: number;
}) {
    const marker = useRef<HTMLSpanElement | null>(null);

    useLayoutEffect(() => (marker.current ? attachAurora(marker.current, className, warp) : undefined), [className, warp]);

    return <span ref={marker} hidden />;
}
