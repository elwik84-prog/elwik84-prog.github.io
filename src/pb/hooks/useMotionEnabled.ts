import { useAppAppearancePreferences } from "@/hooks/useAppearance";
import { useSyncExternalStore } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

const subscribeToSystemReducedMotion = (onStoreChange: () => void) => {
    if (typeof window === "undefined" || !window.matchMedia) {
        return () => {};
    }

    const query = window.matchMedia(reducedMotionQuery);
    query.addEventListener("change", onStoreChange);

    return () => query.removeEventListener("change", onStoreChange);
};

const readSystemReducedMotion = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.(reducedMotionQuery).matches);

/**
 * The OS-level `prefers-reduced-motion` setting, kept live.
 *
 * motion/react's `useReducedMotion` reads the media query once, during the
 * first render of the first component that calls it, and stores it in a
 * `useState` initial value — its own source carries a "TODO See if people miss
 * automatically updating shouldReduceMotion" note. In a long-lived SPA like the
 * dashboard that means someone who turns reduced motion on mid-session keeps
 * getting full-strength animation until a reload, even though the in-app motion
 * setting beside it updates immediately. Subscribing to the query instead keeps
 * both halves of the answer live, and removes the first-render timing
 * sensitivity that made the reduced-motion behaviour depend on exactly when the
 * preference was resolved relative to hydration.
 */
export function useSystemReducedMotion(): boolean {
    return useSyncExternalStore(
        subscribeToSystemReducedMotion,
        readSystemReducedMotion,
        () => false,
    );
}

/**
 * Whether animation may run, honouring *both* places the answer can live.
 *
 * The OS-level `prefers-reduced-motion` media query is only half of it.
 * Project Base also has its own in-app setting, which `useAppearance` writes to
 * `data-base-motion` and `app.css` enforces by flattening
 * `animation-duration` and `transition-duration`.
 *
 * That CSS reaches CSS animation only. motion/react animates inline styles
 * through rAF/WAAPI, which those declarations cannot touch — so a component
 * gating on the media query alone still animates at full strength for someone
 * who explicitly asked the app for less motion. Gate on this instead.
 */
export function useMotionEnabled(): boolean {
    const systemReducedMotion = useSystemReducedMotion();
    const { preferences } = useAppAppearancePreferences();

    return !systemReducedMotion && preferences.motion !== "reduced";
}
