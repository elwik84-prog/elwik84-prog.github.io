import type { CSSProperties } from "react";

let origin: number | null = null;
let played = false;

/** Seconds since this visit's first sky. */
export function skyAge(): number {
    origin ??= performance.now();
    return (performance.now() - origin) / 1000;
}

/** --sky-age for a board's style; read once per mount (a changing delay would jump a running loop). */
export function skyAgeStyle(): CSSProperties {
    return { "--sky-age": `${skyAge().toFixed(3)}s` } as CSSProperties;
}

/**
 * Whether a board's sky plays: once one has this visit, the next plays from
 * its first render rather than after the in-view check, so a page switch
 * never shows the resting sky for a frame.
 */
export function skyPlays(motion: boolean, inView: boolean): boolean {
    if (!motion) return false;
    if (inView) played = true;
    return inView || played;
}
