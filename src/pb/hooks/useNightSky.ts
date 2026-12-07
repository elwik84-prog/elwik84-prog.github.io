import { useSyncExternalStore } from "react";

const isNight = () => !document.documentElement.classList.contains("sky-day");

function subscribe(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
}

export function useNightSky(): boolean {
    return useSyncExternalStore(subscribe, isNight, () => false);
}

const isHeroNight = () => document.documentElement.dataset.heroSky === "night";

function subscribeHeroSky(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-hero-sky"] });
    return () => observer.disconnect();
}

export function useHeroNightSky(): boolean {
    return useSyncExternalStore(subscribeHeroSky, isHeroNight, () => false);
}
