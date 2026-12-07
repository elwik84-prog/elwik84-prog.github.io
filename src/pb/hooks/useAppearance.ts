import { useSyncExternalStore } from 'react';
import { BASE_PHASE_EVENT, basePhase, isNightPhase, startDayPhaseClock, syncDayPhase } from '@/lib/dayPhase';

export type AppFontFamily =
    | 'standard'
    | 'system'
    | 'readable'
    | 'inter'
    | 'geist'
    | 'manrope'
    | 'ibm-plex-sans'
    | 'source-sans-3'
    | 'roboto'
    | 'plus-jakarta-sans'
    | 'dm-sans'
    | 'outfit'
    | 'lato';
export type AppTextSize = 'default' | 'large';
export type AppDensity = 'comfortable' | 'compact';
export type AppAccent = 'emerald' | 'blue' | 'slate';
export type AppRadius = 'soft' | 'crisp';
export type AppMotion = 'standard' | 'reduced';
export type AppNavigationStyle = 'comfortable' | 'condensed';
export type AppTableStyle = 'standard' | 'zebra';
export type AppTheme = 'auto' | 'light' | 'dark';
export type AppAppearancePreferences = {
    fontFamily: AppFontFamily;
    textSize: AppTextSize;
    density: AppDensity;
    accent: AppAccent;
    radius: AppRadius;
    motion: AppMotion;
    navigationStyle: AppNavigationStyle;
    tableStyle: AppTableStyle;
    theme: AppTheme;
};

const appPreferencesStorageKey = 'base-app-preferences';
const themeRuleVersion = 5;
const defaultPreferences: AppAppearancePreferences = {
    fontFamily: 'standard',
    textSize: 'default',
    density: 'comfortable',
    accent: 'blue',
    radius: 'soft',
    motion: 'standard',
    navigationStyle: 'comfortable',
    tableStyle: 'standard',
    theme: 'auto',
};

const listeners = new Set<() => void>();
let currentPreferences: AppAppearancePreferences = defaultPreferences;

const validFontFamily = (value: unknown): value is AppFontFamily =>
    value === 'standard' ||
    value === 'system' ||
    value === 'readable' ||
    value === 'inter' ||
    value === 'geist' ||
    value === 'manrope' ||
    value === 'ibm-plex-sans' ||
    value === 'source-sans-3' ||
    value === 'roboto' ||
    value === 'plus-jakarta-sans' ||
    value === 'dm-sans' ||
    value === 'outfit' ||
    value === 'lato';

const validTextSize = (value: unknown): value is AppTextSize =>
    value === 'default' || value === 'large';

const validDensity = (value: unknown): value is AppDensity =>
    value === 'comfortable' || value === 'compact';

const validAccent = (value: unknown): value is AppAccent =>
    value === 'emerald' || value === 'blue' || value === 'slate';

const validRadius = (value: unknown): value is AppRadius =>
    value === 'soft' || value === 'crisp';

const validMotion = (value: unknown): value is AppMotion =>
    value === 'standard' || value === 'reduced';

const validNavigationStyle = (value: unknown): value is AppNavigationStyle =>
    value === 'comfortable' || value === 'condensed';

const validTableStyle = (value: unknown): value is AppTableStyle =>
    value === 'standard' || value === 'zebra';

const validTheme = (value: unknown): value is AppTheme =>
    value === 'auto' || value === 'light' || value === 'dark';

const readPreferences = (): AppAppearancePreferences => {
    if (typeof window === 'undefined') {
        return defaultPreferences;
    }

    const storedPreferences = localStorage.getItem(appPreferencesStorageKey);

    if (!storedPreferences) {
        return defaultPreferences;
    }

    try {
        const parsed = JSON.parse(storedPreferences) as Partial<AppAppearancePreferences> & { themeV?: number };

        return {
            fontFamily: validFontFamily(parsed.fontFamily) ? parsed.fontFamily : defaultPreferences.fontFamily,
            textSize: validTextSize(parsed.textSize) ? parsed.textSize : defaultPreferences.textSize,
            density: validDensity(parsed.density) ? parsed.density : defaultPreferences.density,
            accent: validAccent(parsed.accent) ? parsed.accent : defaultPreferences.accent,
            radius: validRadius(parsed.radius) ? parsed.radius : defaultPreferences.radius,
            motion: validMotion(parsed.motion) ? parsed.motion : defaultPreferences.motion,
            navigationStyle: validNavigationStyle(parsed.navigationStyle) ? parsed.navigationStyle : defaultPreferences.navigationStyle,
            tableStyle: validTableStyle(parsed.tableStyle) ? parsed.tableStyle : defaultPreferences.tableStyle,
            theme: parsed.themeV === themeRuleVersion && validTheme(parsed.theme) ? parsed.theme : defaultPreferences.theme,
        };
    } catch {
        return defaultPreferences;
    }
};

/*
 * Who is choosing. A signed-in account's choice is saved on the account
 * (users.preferences.theme) and wins; app.blade.php writes it to <html> as
 * data-account-theme before first paint, and syncAccountTheme keeps it current
 * across Inertia visits (a sign-in or sign-out does not reload the page).
 * Anyone else wears what they picked in this browser (the demo's account
 * menu), else 'auto'.
 */
const accountTheme = (): AppTheme | null => {
    if (typeof document === 'undefined') {
        return null;
    }

    const value = document.documentElement.dataset.accountTheme;

    return validTheme(value) ? value : null;
};

const signedIn = () =>
    typeof document !== 'undefined' && document.documentElement.dataset.signedIn === 'true';

/** The choice in force: the account's when signed in and saved, else this browser's, else 'auto'. */
const effectiveTheme = (theme: AppTheme): AppTheme => (signedIn() ? accountTheme() ?? theme : theme);

/*
 * 'auto' is dark when the time of day -- a picked one, else the visitor's
 * clock -- is Evening or Night, and light the rest of the day; Light and Dark
 * hold whatever the time (lib/dayPhase.ts). The dashboards' navy
 * (night-dashboard.css) is their dark theme. theme-boot.blade.php resolves the
 * same choice before first paint; keep the two in step.
 */
const onNightDashboard = () =>
    typeof document !== 'undefined' && document.documentElement.dataset.nightDashboard === 'true';

/*
 * The home page's embedded demo (EmbeddedDemoBridge) wears the host page's
 * theme, whatever this frame's own choice says: the dashboard re-resolves the
 * theme as it mounts (useNightDashboard), which used to undo the host's dark.
 */
let hostTheme: 'light' | 'dark' | null = null;

export const setHostTheme = (theme: 'light' | 'dark') => {
    hostTheme = theme;
    refreshColorScheme();
};

export const resolveTheme = (theme: AppTheme): 'light' | 'dark' => {
    if (hostTheme) {
        return hostTheme;
    }

    const choice = effectiveTheme(theme);

    return choice === 'auto' ? (isNightPhase(basePhase()) ? 'dark' : 'light') : choice;
};

/*
 * Four things have to move together or the theme is only half applied: the
 * class Tailwind's dark variant keys off, `sky-day` that every sky surface
 * keys its day look off (the hero, the sign-in and form pages on the sky),
 * `color-scheme` so the UA paints form controls and scrollbars to match --
 * the one part of a theme CSS cannot fix -- and the meta colour the mobile
 * browser bar reads.
 */
const applyColorScheme = (theme: AppTheme) => {
    if (typeof document === 'undefined') {
        return;
    }

    const resolved = resolveTheme(theme);
    const root = document.documentElement;

    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('sky-day', resolved === 'light');
    root.style.colorScheme = resolved;
    root.dataset.baseTheme = effectiveTheme(theme);

    // Keep this in step with --canvas in resources/css/app.css; it is painted
    // by the browser chrome, which cannot read a CSS variable.
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', resolved === 'dark' ? (onNightDashboard() ? '#000d22' : '#101010') : '#ffffff');

    // Dark shows a daytime sky as the evening, and a dashboard's markers follow the theme (lib/dayPhase.ts).
    syncDayPhase();
};

/** Re-resolve after the page's markers change; the stored choice is untouched. */
export const refreshColorScheme = () => {
    applyColorScheme(currentPreferences.theme);
    notify();
};

type ThemePage = { props?: object };
type ThemeUser = { id?: unknown; email?: unknown; preferences?: { theme?: unknown } | null } | null | undefined;

/** Who the theme was last resolved for: the account's id, null for a guest, undefined before the first page. */
let themeAccount: string | null | undefined;

export const syncAccountTheme = (page: ThemePage) => {
    if (typeof document === 'undefined') {
        return;
    }

    const root = document.documentElement;
    const user = (page.props as { auth?: { user?: ThemeUser } } | undefined)?.auth?.user;
    const account = user ? String(user.id ?? user.email ?? 'signed-in') : null;
    const unchanged = themeAccount === undefined || themeAccount === account;
    themeAccount = account;

    if (unchanged) {
        return;
    }

    const saved = user?.preferences?.theme;

    if (user) {
        root.dataset.signedIn = 'true';
    } else {
        delete root.dataset.signedIn;
    }

    if (user && validTheme(saved)) {
        root.dataset.accountTheme = saved;
    } else {
        delete root.dataset.accountTheme;
    }

    adoptAccountTheme();
    refreshColorScheme();
};

/** The pickers show this browser's copy, so it mirrors the account's saved choice. */
const adoptAccountTheme = () => {
    const saved = signedIn() ? accountTheme() : null;

    if (saved && saved !== currentPreferences.theme) {
        currentPreferences = { ...currentPreferences, theme: saved };
        writePreferences(currentPreferences);
    }
};

/** Save a signed-in account's choice on the account, so it follows them to every device. */
const saveAccountTheme = (theme: AppTheme) => {
    if (!signedIn()) {
        return;
    }

    document.documentElement.dataset.accountTheme = theme;
    window.axios?.patch('/profile/theme', { theme }).catch(() => {
        // The choice still holds in this browser; the account copy catches up on the next change.
    });
};

/*
 * The optional families are self-hosted (public/fonts/optional/<key>.css, copied
 * from Google Fonts at 400-700), so picking one sends nothing to a font host.
 */
const optionalFontFamilyNames: Partial<Record<AppFontFamily, string>> = {
    inter: 'Inter',
    geist: 'Geist',
    manrope: 'Manrope',
    'ibm-plex-sans': 'IBM Plex Sans',
    'source-sans-3': 'Source Sans 3',
    roboto: 'Roboto',
    'plus-jakarta-sans': 'Plus Jakarta Sans',
    'dm-sans': 'DM Sans',
    outfit: 'Outfit',
    lato: 'Lato',
};

const loadFontFamily = (fontFamily: AppFontFamily) => {
    if (typeof document === 'undefined') {
        return;
    }

    if (!optionalFontFamilyNames[fontFamily]) {
        return;
    }

    const linkId = `base-font-${fontFamily}`;

    if (document.getElementById(linkId)) {
        return;
    }

    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `/fonts/optional/${fontFamily}.css?v=1`;
    document.head.appendChild(link);
};

const applyPreferences = (preferences: AppAppearancePreferences) => {
    applyColorScheme(preferences.theme);
    loadFontFamily(preferences.fontFamily);

    if (typeof document === 'undefined') {
        return;
    }

    document.documentElement.dataset.baseFont = preferences.fontFamily;
    document.documentElement.dataset.baseTextSize = preferences.textSize;
    document.documentElement.dataset.baseDensity = preferences.density;
    document.documentElement.dataset.baseAccent = preferences.accent;
    document.documentElement.dataset.baseRadius = preferences.radius;
    document.documentElement.dataset.baseMotion = preferences.motion;
    document.documentElement.dataset.baseNavigation = preferences.navigationStyle;
    document.documentElement.dataset.baseTable = preferences.tableStyle;
};

const writePreferences = (preferences: AppAppearancePreferences) => {
    try {
        localStorage.setItem(appPreferencesStorageKey, JSON.stringify({ ...preferences, themeV: themeRuleVersion }));
    } catch {
        // Storage can throw in a private window; the choice holds for this page.
    }
};

const subscribe = (callback: () => void) => {
    listeners.add(callback);

    return () => listeners.delete(callback);
};

const notify = () => listeners.forEach((listener) => listener());

/*
 * 'auto' turns as the time of day crosses from dusk to evening and from night
 * to dawn, or a picked phase does, so a page left open turns with it. The
 * sky clock ticks every minute and when a sleeping tab comes back.
 */
let followingClock = false;

const followTheClock = () => {
    if (followingClock) {
        return;
    }

    followingClock = true;
    window.addEventListener(BASE_PHASE_EVENT, refreshColorScheme);
    startDayPhaseClock();
};

export const initializeAppearance = () => {
    if (typeof window === 'undefined') {
        return;
    }

    let hadStoredPreferences = false;

    try {
        hadStoredPreferences = localStorage.getItem(appPreferencesStorageKey) !== null;
    } catch {
        // Storage unavailable: nothing stored, the defaults apply.
    }

    currentPreferences = readPreferences();

    // The old switcher's key: its choice was made under the device rule, so it is dropped, not adopted.
    localStorage.removeItem('appearance');
    adoptAccountTheme();
    // Nothing is stored on a first visit: the defaults apply without a stored value,
    // and the key is written only when a setting is changed (updatePreferences, or
    // the account's saved theme above). A value this browser already holds is
    // rewritten so an older one moves onto the current rule (themeV).
    if (hadStoredPreferences) {
        writePreferences(currentPreferences);
    }
    applyPreferences(currentPreferences);
    followTheClock();

    // A choice made in another tab of this browser: wear it here too, at once,
    // since syncAccountTheme no longer re-reads the account on every visit.
    window.addEventListener('storage', (event) => {
        if (event.key !== appPreferencesStorageKey || event.newValue === null) {
            return;
        }

        currentPreferences = readPreferences();

        if (signedIn()) {
            document.documentElement.dataset.accountTheme = currentPreferences.theme;
        }

        applyPreferences(currentPreferences);
        notify();
    });
};

/** The theme in force right now: the account's or this browser's choice, with 'auto' resolved by the time of day. */
export const currentResolvedTheme = (): 'light' | 'dark' => resolveTheme(currentPreferences.theme);

/** The theme in force, kept current: for parts that cannot read the .dark class, such as Stripe's card form. */
export const useResolvedTheme = (): 'light' | 'dark' =>
    useSyncExternalStore(subscribe, currentResolvedTheme, () => 'light');

/*
 * Colour scheme only, for the Capacitor shell: it renders the same app but
 * boots through mobile/main.tsx, which does not run the full preference system
 * and has no need of the web font loader.
 */
export const initializeColorScheme = () => {
    if (typeof window === 'undefined') {
        return;
    }

    currentPreferences = readPreferences();
    adoptAccountTheme();
    applyColorScheme(currentPreferences.theme);
    followTheClock();
};

export const useAppAppearancePreferences = () => {
    const preferences = useSyncExternalStore(
        subscribe,
        () => currentPreferences,
        () => defaultPreferences,
    );

    const updatePreferences = (nextPreferences: AppAppearancePreferences) => {
        const themeChanged = nextPreferences.theme !== currentPreferences.theme;
        currentPreferences = nextPreferences;
        writePreferences(nextPreferences);
        if (themeChanged) {
            saveAccountTheme(nextPreferences.theme);
        }
        applyPreferences(nextPreferences);
        notify();
    };

    const resetPreferences = () => updatePreferences(defaultPreferences);

    return {
        preferences,
        updatePreferences,
        resetPreferences,
    };
};
