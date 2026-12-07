export type DayPhase = "dawn" | "morning" | "noon" | "afternoon" | "dusk" | "evening" | "night";

/** Each phase and the local hour it starts at; night runs on past midnight to dawn. */
export const DAY_PHASES: ReadonlyArray<readonly [DayPhase, number]> = [
    ["dawn", 5],
    ["morning", 7],
    ["noon", 11],
    ["afternoon", 14],
    ["dusk", 17],
    ["evening", 19],
    ["night", 22],
];

export const PHASE_NAMES = DAY_PHASES.map(([phase]) => phase);

export const DAY_PHASE_LABELS: Record<DayPhase, string> = {
    dawn: "Dawn", morning: "Morning", noon: "Noon", afternoon: "Afternoon", dusk: "Dusk", evening: "Evening", night: "Night",
};

/** "5am", "2pm": when a phase starts, for the choosers. */
export const dayPhaseStart = (phase: DayPhase) => {
    const hour = DAY_PHASES.find(([p]) => p === phase)?.[1] ?? 0;
    return `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`;
};

export function dayPhaseAt(date: Date): DayPhase {
    const hour = date.getHours() + date.getMinutes() / 60;
    let current: DayPhase = "night";
    for (const [phase, from] of DAY_PHASES) {
        if (hour >= from) current = phase;
    }
    return current;
}

export const isNightPhase = (phase: DayPhase) => phase === "evening" || phase === "night";

/** The next moment the clock moves into another phase, for a timer that turns the theme. */
export function nextDayPhaseChange(date: Date): Date {
    const hour = date.getHours() + date.getMinutes() / 60;
    const next = new Date(date.getTime());
    const upcoming = DAY_PHASES.find(([, from]) => from > hour);
    if (upcoming) {
        next.setHours(upcoming[1], 0, 0, 0);
    } else {
        next.setDate(next.getDate() + 1);
        next.setHours(DAY_PHASES[0][1], 0, 0, 0);
    }
    return next;
}

/** Fired on window whenever the phase on show changes. */
export const DAY_PHASE_EVENT = "base:day-phase";

/** Fired on window whenever the underlying phase (picked, else the clock's) changes, so the 'auto' theme can turn with it. */
export const BASE_PHASE_EVENT = "base:base-phase";
