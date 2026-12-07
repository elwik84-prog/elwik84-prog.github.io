import { useEffect } from "react";

/*
 * Every band on a page shares one scroll loop. Each band reading its own box
 * and then writing its own variables, a frame per band, forced the whole page
 * to be laid out again for every band on every scroll frame (16 Oct 2026: the
 * home page scrolled at 8-10 fps, half of it in getBoundingClientRect). So the
 * loop reads every band's box first, then writes, and writes a variable only
 * when its value has changed, so bands off screen or at rest cost nothing.
 */
type Band = { measure: () => void; write: () => void };
const bands = new Set<Band>();
let frame = 0;

const paintAll = () => {
    frame = 0;
    bands.forEach((band) => band.measure());
    bands.forEach((band) => band.write());
};
const schedule = () => { if (!frame) frame = requestAnimationFrame(paintAll); };

/*
 * Under Lenis (lenisSmoothScroll.ts) the page is scrolled inside Lenis's own
 * frame, and the native scroll event for that fires a frame later, so layers
 * painted from it trailed the page by a frame on every step of a smooth
 * scroll: jitter (17 Oct 2026, /book-a-call's details step, where the
 * footer's parallax is on screen the whole way down). While Lenis runs, the
 * loop paints in Lenis's frame, straight after it scrolls.
 */
let followed: Window["__siteLenis"];
let unfollow: (() => void) | undefined;
const paintNow = () => {
    if (frame) cancelAnimationFrame(frame);
    paintAll();
};
const onScroll = () => {
    if (followed && window.__siteLenis === followed) return;
    schedule();
};

function join(band: Band) {
    if (!bands.size) {
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", schedule);
        followed = window.__siteLenis;
        unfollow = followed?.on("scroll", paintNow);
    }
    bands.add(band);
    schedule();
    return () => {
        bands.delete(band);
        if (bands.size) return;
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", schedule);
        unfollow?.();
        unfollow = followed = undefined;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
    };
}

export function useScrollParallax(ref: React.RefObject<HTMLElement | null>, on: boolean, { name, rest = 0, enter = false }: {
    name: string; rest?: number; enter?: boolean;
}) {
    useEffect(() => {
        const el = ref.current;
        if (!on || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const written = new Map<string, string>();
        const set = (key: string, value: string) => {
            if (written.get(key) === value) return;
            written.set(key, value);
            if (key === "scroll") el.dataset.scroll = value;
            else el.style.setProperty(`--${name}-${key}`, value);
        };
        let next: [string, string][] = [];
        const band: Band = {
            measure: () => {
                const { top, height } = el.getBoundingClientRect();
                const screen = window.innerHeight;
                const scale = height ? el.offsetHeight / height : 1;
                const still = rest * screen;
                const room = height - still;
                const away = Math.min(Math.max(-top - still, 0), room);
                next = [["shift", `${away * scale}px`], ["fade", room > 0 ? (away / room).toFixed(4) : "0"]];
                let below = 0;
                if (enter) {
                    const span = screen - still;
                    below = Math.min(Math.max(top - still, 0), span);
                    next.push(["rise", `${below * scale}px`], ["arrive", span > 0 ? (below / span).toFixed(4) : "0"]);
                }
                next.push(["scroll", away || below ? "move" : "rest"]);
            },
            write: () => next.forEach(([key, value]) => set(key, value)),
        };
        // The first values go in before paint, as before, so a band never shows a frame unplaced.
        band.measure();
        band.write();
        const leave = join(band);
        return () => {
            leave();
            for (const key of ["shift", "fade", "rise", "arrive"]) el.style.removeProperty(`--${name}-${key}`);
            delete el.dataset.scroll;
        };
    }, [ref, on, name, rest, enter]);
}
