import { useLayoutEffect, useRef } from "react";
import { attachLake } from "./lake-pool";

export default function HeroLakeCanvas({ sky }: { sky: "night" | "day" }) {
    const marker = useRef<HTMLSpanElement | null>(null);

    useLayoutEffect(() => (marker.current ? attachLake(marker.current, sky) : undefined), [sky]);

    return <span ref={marker} hidden />;
}
