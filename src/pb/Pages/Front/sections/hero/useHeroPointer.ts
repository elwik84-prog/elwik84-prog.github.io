import { useEffect, type RefObject } from "react";

/**
 * Pointer depth for the desktop hero board: the pointer's place over the
 * band, as --mx / --my from -1 to 1 on the board, and its place inside each
 * tile, as --sx / --sy in the tile's own (unscaled) pixels for the
 * spotlight. hero-bento-motion.css turns these into small shifts and a glow.
 * Only for a fine pointer with motion on; leaving the band puts it all back
 * at rest, which is the concept's own frame.
 */
export function useHeroPointer(ref: RefObject<HTMLElement | null>, enabled: boolean) {
    useEffect(() => {
        const board = ref.current;
        if (!enabled || !board || !window.matchMedia?.("(pointer: fine)").matches) return;
        const area = board.closest("section") ?? board;
        const tiles = Array.from(board.querySelectorAll<HTMLElement>(".hbt"));
        let frame = 0;
        let last: PointerEvent | null = null;

        const paint = () => {
            frame = 0;
            if (!last) return;
            const box = area.getBoundingClientRect();
            const mx = ((last.clientX - box.left) / box.width) * 2 - 1;
            const my = ((last.clientY - box.top) / box.height) * 2 - 1;
            board.style.setProperty("--mx", Math.max(-1, Math.min(1, mx)).toFixed(3));
            board.style.setProperty("--my", Math.max(-1, Math.min(1, my)).toFixed(3));
            for (const tile of tiles) {
                const rect = tile.getBoundingClientRect();
                const scale = rect.width / (tile.offsetWidth || 1);
                tile.style.setProperty("--sx", `${((last.clientX - rect.left) / scale).toFixed(1)}px`);
                tile.style.setProperty("--sy", `${((last.clientY - rect.top) / scale).toFixed(1)}px`);
            }
            board.dataset.pointer = "";
        };
        const move = (event: PointerEvent) => {
            last = event;
            if (!frame) frame = requestAnimationFrame(paint);
        };
        const leave = () => {
            last = null;
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            board.style.setProperty("--mx", "0");
            board.style.setProperty("--my", "0");
            delete board.dataset.pointer;
        };

        area.addEventListener("pointermove", move);
        area.addEventListener("pointerleave", leave);
        return () => {
            area.removeEventListener("pointermove", move);
            area.removeEventListener("pointerleave", leave);
            if (frame) cancelAnimationFrame(frame);
        };
    }, [ref, enabled]);
}
