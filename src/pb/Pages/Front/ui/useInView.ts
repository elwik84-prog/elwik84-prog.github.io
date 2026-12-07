import { useEffect, useRef, useState } from "react";
import { useMotionEnabled } from "@/hooks/useMotionEnabled";

/**
 * True once the element has been on screen, and immediately when motion is
 * off or IntersectionObserver is missing -- so every section's resting state
 * is its finished state, never an invisible "before".
 */
export function useInView<T extends Element>(threshold = 0.2, rootMargin?: string) {
    const ref = useRef<T | null>(null);
    const motion = useMotionEnabled();
    const [seen, setSeen] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!motion || typeof IntersectionObserver === "undefined") {
            setSeen(true);
            return;
        }
        if (!node || seen) return;
        // Already on screen (a jump link, a reload mid-page): show it now, not after a wait.
        const box = node.getBoundingClientRect();
        if (box.top < window.innerHeight && box.bottom > 0) {
            setSeen(true);
            return;
        }
        const observer = new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting) {
                setSeen(true);
                observer.disconnect();
            }
        }, { threshold: Math.min(threshold, 0.12), rootMargin });
        observer.observe(node);
        return () => observer.disconnect();
    }, [motion, seen, threshold, rootMargin]);

    return { ref, inView: seen, motion };
}
