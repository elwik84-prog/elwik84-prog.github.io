import Lenis from 'lenis';

declare global {
    interface Window {
        __siteLenis?: Lenis;
    }
}

const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NATIVE_SCROLL_SELECTOR = [
    '[data-lenis-prevent]',
    '[role="dialog"]',
    '.base-dashboard-shell',
    '.overflow-auto',
    '.overflow-y-auto',
    'textarea',
    'select',
    '[contenteditable="true"]',
].join(',');

/** A pane whose overflow comes from a stylesheet rather than a utility class still owns its wheel. */
const insideScrollingPane = (node: HTMLElement): boolean => {
    for (let element: HTMLElement | null = node; element && element !== document.body; element = element.parentElement) {
        const overflow = getComputedStyle(element).overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && element.scrollHeight > element.clientHeight) return true;
    }
    return false;
};

const shouldUseNativeScroll = (node: HTMLElement): boolean =>
    Boolean(node.closest(NATIVE_SCROLL_SELECTOR)) || insideScrollingPane(node);

export const initializeLenisSmoothScroll = () => {
    if (typeof window === 'undefined') {
        return;
    }

    const motionPreference = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
    );

    const destroy = () => {
        window.__siteLenis?.destroy();
        window.__siteLenis = undefined;
        document.documentElement.classList.remove('base-lenis-active');
    };

    const start = () => {
        if (window.__siteLenis || prefersReducedMotion()) {
            return;
        }

        window.__siteLenis = new Lenis({
            anchors: {
                offset: -80,
            },
            autoRaf: true,
            duration: 0.95,
            easing: (time) => Math.min(1, 1.001 - 2 ** (-10 * time)),
            prevent: shouldUseNativeScroll,
            smoothWheel: true,
            syncTouch: false,
        });

        document.documentElement.classList.add('base-lenis-active');
    };

    const sync = () => {
        if (prefersReducedMotion()) {
            destroy();
            return;
        }

        start();
    };

    sync();
    motionPreference.addEventListener('change', sync);
};
