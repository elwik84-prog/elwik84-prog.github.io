import SkyWeatherCanvas from "@/Components/SkyWeatherCanvas";
import type { ReactNode } from "react";
import "./sky-bodies.css";
import "./sky-phases.css";

export default function SkyBodies({ children, weather = false }: {
    /** The moving aurora (HeroAuroraCanvas); the caller mounts it only at night. */
    children?: ReactNode;
    weather?: boolean;
}) {
    return (
        <>
            <span className="sky-dusk" aria-hidden="true" />
            <span className="sky-warm" aria-hidden="true" />
            <span className="sky-sun" aria-hidden="true" />
            {children}
            <span className="sky-moon" aria-hidden="true" />
            <span className="sky-land" aria-hidden="true" />
            {weather ? <SkyWeatherCanvas /> : null}
        </>
    );
}
