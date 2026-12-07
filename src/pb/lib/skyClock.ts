
const RAD = Math.PI / 180;
/** London: every visitor's sky is the UK sky, wherever their device is. */
const LATITUDE = 51.5;
const LONGITUDE = -0.13;
/** The sun's elevation that counts as high overhead in the drawing (June noon is ~62 deg). */
const HIGH_SUN = 60;

type Sun = { elevation: number; sunrise: number; sunset: number; hour: number };

/** The sun for a moment, in UTC hours of that day (NOAA's low-precision formulae; minutes out at most). */
function sunAt(date: Date): Sun {
    const days = date.getTime() / 86_400_000 - 10_957.5; // since J2000.0
    const anomaly = (357.529 + 0.98560028 * days) * RAD;
    const meanLongitude = (280.459 + 0.98564736 * days) % 360;
    const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
    const obliquity = (23.439 - 0.00000036 * days) * RAD;
    const declination = Math.asin(Math.sin(obliquity) * Math.sin(longitude));
    const ascension = Math.atan2(Math.cos(obliquity) * Math.sin(longitude), Math.cos(longitude)) / RAD / 15;
    let equation = meanLongitude / 15 - ascension; // the equation of time, in hours
    equation -= 24 * Math.round(equation / 24);

    const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    const angle = (hour + LONGITUDE / 15 + equation - 12) * 15 * RAD;
    const lat = LATITUDE * RAD;
    const elevation = Math.asin(Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(angle)) / RAD;

    const noon = 12 - LONGITUDE / 15 - equation;
    const half = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(lat) * Math.sin(declination)) / (Math.cos(lat) * Math.cos(declination))) / RAD / 15;
    return { elevation, sunrise: noon - half, sunset: noon + half, hour };
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export type SkyPosition = { sunF: number; sunY: number; sunUp: number; sunWarm: number; sky: number; moonF: number; moonY: number };

export function skyPosition(date: Date): SkyPosition {
    const { elevation, sunrise, sunset, hour } = sunAt(date);
    // Before sunrise it is below where it will rise; after sunset, below where it set.
    const dayFraction = clamp((hour - sunrise) / (sunset - sunrise));
    const height = Math.max(elevation, 0);
    // Above the horizon it climbs; below, it sinks behind the peaks as it fades.
    const sunY = elevation >= 0
        ? 0.66 - 0.56 * clamp(height / HIGH_SUN) ** 0.8
        : 0.66 + 0.08 * clamp(-elevation / 4);
    const sunUp = clamp((elevation + 0.8) / 2.5);
    // Warm from a little below the horizon to 12 degrees up; gone once it is properly dark.
    const sunWarm = clamp(1 - height / 12) * clamp((elevation + 8) / 6);
    // Dusk deepens from just after sunset to the end of civil twilight (6-8 degrees down).
    const sky = clamp((-elevation - 1) / 7);

    // The moon: across the night from sunset to the next sunrise, waiting low at the left by day.
    const night = 24 - (sunset - sunrise);
    const sinceSunset = hour > sunset ? hour - sunset : hour < sunrise ? hour + 24 - sunset : 0;
    const nightFraction = clamp(sinceSunset / night);
    const moonY = 0.5 - 0.38 * Math.sin(Math.PI * nightFraction);

    return {
        sunF: 0.06 + 0.88 * dayFraction,
        sunY,
        sunUp,
        sunWarm,
        sky,
        moonF: 0.1 + 0.8 * nightFraction,
        moonY,
    };
}

/** Whether the sun is up over the UK at this moment: the 'auto' theme is light exactly while it is. */
export function isDaytime(date: Date = skyNow()): boolean {
    return sunAt(date).elevation > -0.833;
}

/** The next sunrise or sunset after this moment, to the minute, for a timer that flips the theme. */
export function nextSunChange(date: Date = skyNow()): Date {
    const day = isDaytime(date);
    const next = new Date(date.getTime());
    next.setSeconds(0, 0);
    // A minute at a time: at most a day and a half of steps, each a few dozen flops.
    for (let i = 0; i < 2160; i += 1) {
        next.setTime(next.getTime() + 60_000);
        if (isDaytime(next) !== day) {
            return next;
        }
    }
    return next;
}

/**
 * The moment to draw. `<html data-sky-time="HH:MM">` pins it to that local
 * time today, for screenshots and for checking the sky at any hour; `?sky-time=12:00`
 * in the address sets it before first paint (partials/theme-boot.blade.php).
 */
export function skyNow(): Date {
    const pinned = typeof document !== "undefined" ? document.documentElement.dataset.skyTime : undefined;
    const match = pinned?.match(/^(\d{1,2}):(\d{2})$/);
    const date = new Date();
    if (match) {
        date.setHours(Number(match[1]), Number(match[2]), 0, 0);
    }
    return date;
}
