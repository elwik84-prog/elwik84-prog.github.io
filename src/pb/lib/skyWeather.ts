
export type SkyWeather = {
    kind: string;
    cover: number;
    rain: number;
    snow: number;
    fog: number;
    thunder: number;
    /** m/s, which slants the rain and drives the clouds. */
    wind: number;
};

const preset = (kind: string, cover: number, rain = 0, snow = 0, fog = 0, thunder = 0, wind = 4): SkyWeather => ({ kind, cover, rain, snow, fog, thunder, wind });

/** Every sky the layer can draw, for `?sky=` and tests. The server returns the same kinds. */
export const SKY_PRESETS: Record<string, SkyWeather> = {
    clear: preset("clear", 0),
    fair: preset("fair", 0.25),
    partly: preset("partly", 0.55),
    cloudy: preset("cloudy", 0.97),
    fog: preset("fog", 0.6, 0, 0, 0.85, 0, 2),
    drizzle: preset("drizzle", 0.95, 0.35),
    showers: preset("showers", 0.7, 0.65),
    rain: preset("rain", 0.95, 0.65, 0, 0, 0, 6),
    heavyrain: preset("heavyrain", 0.97, 1, 0, 0, 0, 9),
    sleet: preset("sleet", 0.95, 0.4, 0.4),
    snow: preset("snow", 0.95, 0, 0.65, 0, 0, 2),
    heavysnow: preset("heavysnow", 0.97, 0, 1, 0, 0, 5),
    thunder: preset("thunder", 0.97, 0.9, 0, 0, 1, 10),
};
export const SKY_KINDS = Object.keys(SKY_PRESETS);

const CLEAR = SKY_PRESETS.clear;
const STORE_KEY = "base-sky-weather";
const REFRESH_MS = 20 * 60_000;

let current: SkyWeather = CLEAR;
let fetched: SkyWeather | null = null;
const listeners = new Set<() => void>();

export const getSkyWeather = () => current;

export function subscribeSkyWeather(onChange: () => void): () => void {
    listeners.add(onChange);
    return () => listeners.delete(onChange);
}

const clamp = (value: unknown) => Math.min(1, Math.max(0, Number(value) || 0));

/** A server reading, defended: anything missing is clear. */
export function normalise(raw: unknown): SkyWeather {
    const value = (raw ?? {}) as Partial<Record<keyof SkyWeather, unknown>>;
    return {
        kind: typeof value.kind === "string" ? value.kind : "clear",
        cover: clamp(value.cover),
        rain: clamp(value.rain),
        snow: clamp(value.snow),
        fog: clamp(value.fog),
        thunder: clamp(value.thunder),
        wind: Math.min(30, Math.max(0, Number(value.wind) || 0)),
    };
}

/** How far the cloud hides the sun and the moon: nothing until a third covered, all of it under overcast. */
export const veilOf = (weather: SkyWeather) => Math.min(1, Math.max(0, (weather.cover - 0.3) / 0.6 + weather.fog * 0.5 + (weather.rain + weather.snow) * 0.3));

/** A weather picked by hand: `?sky=` first, then `<html data-sky-weather>`. */
function pinned(): SkyWeather | null {
    const asked = new URLSearchParams(window.location.search).get("sky") ?? document.documentElement.dataset.skyWeather;
    return asked && SKY_PRESETS[asked] ? SKY_PRESETS[asked] : null;
}

function apply() {
    const next = pinned() ?? fetched ?? CLEAR;
    const root = document.documentElement;
    const veil = veilOf(next);
    root.style.setProperty("--sky-veil", veil.toFixed(3));
    root.dataset.skyWeatherNow = next.kind;
    root.toggleAttribute("data-sky-grey", veil >= 0.5);
    if (next !== current) {
        current = next;
        listeners.forEach((listener) => listener());
    }
}

async function load() {
    try {
        const stored = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
        if (stored && Date.now() - stored.at < REFRESH_MS) {
            fetched = normalise(stored.weather);
            apply();
            return;
        }
    } catch {
        // Storage can be unavailable; ask the server.
    }
    try {
        const response = await fetch("/sky/weather", { headers: { Accept: "application/json" } });
        if (!response.ok) return;
        fetched = normalise(await response.json());
        try {
            sessionStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), weather: fetched }));
        } catch {
            // Not kept; the next page asks again.
        }
        apply();
    } catch {
        // No weather: the sky stays clear.
    }
}

let users = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let observer: MutationObserver | undefined;

/** Keep the weather current while anything shows a sky. Returns the stop. */
export function startSkyWeather(): () => void {
    if (typeof document === "undefined") {
        return () => {};
    }
    users += 1;
    if (users === 1) {
        apply();
        if (!pinned()) void load();
        timer = setInterval(() => void load(), REFRESH_MS);
        observer = new MutationObserver(apply);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sky-weather"] });
    }
    return () => {
        users -= 1;
        if (users === 0) {
            clearInterval(timer);
            observer?.disconnect();
        }
    };
}
