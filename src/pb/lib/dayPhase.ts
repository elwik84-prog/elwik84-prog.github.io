import { useSyncExternalStore } from "react";
import { skyNow } from "./skyClock";
import {
    BASE_PHASE_EVENT, DAY_PHASE_EVENT, PHASE_NAMES, dayPhaseAt, isNightPhase, type DayPhase,
} from "./dayPhaseTable";

export * from "./dayPhaseTable";

/*
 * A phase someone picks (the account sheet's Time of day, the hero slider)
 * stays picked in this browser until they choose Auto again;
 * partials/theme-boot.blade.php reads it back before first paint.
 */
const PHASE_KEY = "base-sky-phase";

const root = () => document.documentElement;

/** The phase the owner holds the site at (Platform > Appearance), or null while it follows the time of day. */
export const fixedPhase = (): DayPhase | null => (typeof document === "undefined" ? null : (root().dataset.fixedPhase as DayPhase | undefined) ?? null);

/** Whether a phase is pinned (`?sky-phase=` or the preview slider) rather than following the clock. */
export const isDayPhasePinned = () => root().dataset.skyPhasePinned === "true";

/** The phase on show now: a pinned one (`?sky-phase=`, the preview slider), else the clock's. */
export function currentDayPhase(): DayPhase {
    if (typeof document !== "undefined" && isDayPhasePinned()) {
        const pinned = root().dataset.dayPhase as DayPhase | undefined;
        if (pinned && PHASE_NAMES.includes(pinned)) return pinned;
    }
    return dayPhaseAt(skyNow());
}



function show(phase: DayPhase, accent: DayPhase) {
    const el = root();
    // The colour ramp (phase-accent.css) follows the clock even where a dashboard holds its sky at noon.
    el.dataset.accentPhase = accent;
    if (el.dataset.dayPhase === phase) return;
    el.dataset.dayPhase = phase;
    el.dataset.heroSky = isNightPhase(phase) ? "night" : "day";
    window.dispatchEvent(new Event(DAY_PHASE_EVENT));
}

function readPhase(): DayPhase {
    const value = root().dataset.dayPhase as DayPhase | undefined;
    return value && PHASE_NAMES.includes(value) ? value : dayPhaseAt(skyNow());
}

function themePhase(base: DayPhase): DayPhase | null {
    if (root().classList.contains("dark")) return isNightPhase(base) ? base : "evening";
    return root().dataset.nightDashboard === "true" ? "noon" : null;
}

function accentPhase(base: DayPhase): DayPhase {
    const fixed = fixedPhase();
    if (fixed) return fixed;
    if (root().dataset.personalFocus === "true") return "noon";
    return root().classList.contains("dark") && !isNightPhase(base) ? "evening" : base;
}

/** A phase pinned by `?sky-phase=` or the preview slider, read back after a dashboard let go of the markers. */
function pinnedPhase(): DayPhase | null {
    const fromUrl = /[?&]sky-phase=(dawn|morning|noon|afternoon|dusk|evening|night)\b/.exec(location.search)?.[1];
    let stored: string | null = null;
    try {
        stored = localStorage.getItem(PHASE_KEY);
    } catch {
        // Storage can throw in a private window.
    }
    const phase = (fromUrl ?? stored) as DayPhase | null;
    return phase && PHASE_NAMES.includes(phase) ? phase : null;
}

/*
 * The homepage's embedded demo is an iframe with a clock of its own, so a
 * phase the host page shows (its clock, ?sky-phase=, the hero slider) is
 * posted in and held here (EmbeddedDemoBridge.tsx); the embed then turns with
 * the page around it. Never stored: it lasts as long as that frame.
 */
let hostPhase: DayPhase | null = null;

export function setHostDayPhase(phase: DayPhase) {
    if (!PHASE_NAMES.includes(phase)) return;
    hostPhase = phase;
    if (typeof document !== "undefined") tick();
}

/** The phase before the theme has its say: the host's, else a pinned one, else the clock's. The 'auto' theme reads this. */
export function basePhase(): DayPhase {
    const fixed = fixedPhase();
    if (fixed) return fixed;
    if (hostPhase) return hostPhase;
    if (typeof document !== "undefined" && root().dataset.skyPhasePinned) return pinnedPhase() ?? dayPhaseAt(skyNow());
    return dayPhaseAt(skyNow());
}

let lastBase: DayPhase | undefined;

/** Moves <html> on to the phase of this minute: the theme's fixed phase, else a pinned one, else the clock's. */
function tick() {
    const base = basePhase();
    show(themePhase(base) ?? base, accentPhase(base));
    // After show: the 'auto' theme turns on this, and its own tick then
    // re-resolves the phase under the new theme.
    if (base !== lastBase) {
        const first = lastBase === undefined;
        lastBase = base;
        if (!first) window.dispatchEvent(new Event(BASE_PHASE_EVENT));
    }
}

/** Re-resolve the phase markers now: after the theme changes or a page becomes, or stops being, a dashboard. */
export const syncDayPhase = () => {
    if (typeof document !== "undefined") tick();
};

/**
 * Shows a phase whatever the clock says (the account sheet's Time of day,
 * the hero's preview slider HeroPhaseControl.tsx) and remembers it; null
 * hands every sky back to the clock. Under 'auto' Evening and Night turn
 * the theme dark; under Dark a daytime pick shows as the evening.
 */
export function setDayPhase(phase: DayPhase | null) {
    if (fixedPhase()) return;
    const el = root();
    try {
        if (phase === null) localStorage.removeItem(PHASE_KEY);
        else localStorage.setItem(PHASE_KEY, phase);
    } catch {
        // Storage can throw in a private window; the pick then lasts until reload.
    }
    if (phase === null) {
        delete el.dataset.skyPhasePinned;
        tick();
        return;
    }
    el.dataset.skyPhasePinned = "true";
    // Through tick, so the theme still has its say over the pick.
    tick();
}


let clock: ReturnType<typeof setInterval> | undefined;

/**
 * Keeps <html> on the clock's phase on every page, once a minute and as soon
 * as a sleeping tab comes back (useAppearance starts it with the theme).
 */
export function startDayPhaseClock() {
    if (clock !== undefined || typeof window === "undefined") return;
    tick();
    clock = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") tick();
    });
}

function subscribe(onChange: () => void) {
    startDayPhaseClock();
    const observer = new MutationObserver(onChange);
    observer.observe(root(), { attributes: true, attributeFilter: ["data-day-phase"] });
    return () => observer.disconnect();
}

/** The hero's phase now, moving on by itself as the visitor's clock passes each boundary. */
export function useDayPhase(): DayPhase {
    return useSyncExternalStore(subscribe, readPhase, () => "noon");
}
