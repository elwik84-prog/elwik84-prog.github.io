import { useSyncExternalStore, type ReactNode } from "react";
import FitBox from "./FitBox";

/** The storyboard concept images are 1400x933; a phone artboard is designed at 390x844. */
export const ARTBOARD = { width: 1400, height: 933 } as const;
export const PHONE_ARTBOARD = { width: 390, height: 844 } as const;

const PHONE_QUERY = "(max-width: 767px)";
const subscribe = (onChange: () => void) => {
    if (typeof window === "undefined" || !window.matchMedia) return () => {};
    const query = window.matchMedia(PHONE_QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
};
const isPhone = () => typeof window !== "undefined" && Boolean(window.matchMedia?.(PHONE_QUERY).matches);

/** True below 768px: the width at which every artboard switches to its phone board. */
export const usePhoneBoard = () => useSyncExternalStore(subscribe, isPhone, () => false);

/**
 * A frame drawn exactly as its storyboard image: every element placed at the
 * concept's own coordinates on a fixed 1400x933 board (the top ~80px is left
 * for the fixed site nav, as in the images), then the whole board scaled to
 * fit the screen. Nothing reflows, so the frame cannot drift from the picture
 * on a wide or short screen; the band's own background runs out to the
 * edges. Below 768px the phone board (390x844) is drawn instead -- only one
 * of the two is ever in the DOM, so headings and ids are never duplicated.
 */
export default function Artboard({ desktop, phone }: { desktop: ReactNode; phone: ReactNode }) {
    const phoneView = usePhoneBoard();
    const board = phoneView ? PHONE_ARTBOARD : ARTBOARD;

    return (
        <FitBox width={board.width} height={board.height} grow={3} className="front-artboard" >
            <div className="front-artboard-board" data-board={phoneView ? "phone" : "desktop"} style={{ width: board.width, height: board.height }}>
                {phoneView ? phone : desktop}
            </div>
        </FitBox>
    );
}
