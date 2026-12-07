import { useScrollParallax } from "@/Components/useScrollParallax";
import { useEffect, useRef, useState } from "react";
import Artboard from "../../ui/Artboard";
import { useInView } from "../../ui/useInView";
import { HeroSkyBox } from "./HeroSkyBox";
import HeroSkyFx from "./HeroSkyFx";
import { skyAgeStyle, skyPlays } from "./sky-clock";
import "./hero-bento.css";
import "./hero-bento-motion.css";
import "./hero-sky-backdrop.css";

export default function HeroSkyBackdrop() {
    const box = useRef<HTMLDivElement>(null);

    // Marks the band data-sky-tall while it runs past the screen-tall sky (hero-sky-backdrop.css).
    useEffect(() => {
        const sky = box.current;
        const band = sky?.parentElement;
        if (!sky || !band) return;
        const check = () => band.toggleAttribute("data-sky-tall", band.offsetHeight > sky.offsetHeight + 1);
        const observer = new ResizeObserver(check);
        observer.observe(band);
        observer.observe(sky);
        check();
        return () => {
            observer.disconnect();
            band.removeAttribute("data-sky-tall");
        };
    }, []);

    return (
        <div ref={box} className="hero-sky-backdrop" aria-hidden="true">
            <Artboard desktop={<SkyBoard board="desktop" />} phone={<SkyBoard board="phone" />} />
        </div>
    );
}

function SkyBoard({ board }: { board: "desktop" | "phone" }) {
    const { ref, inView, motion } = useInView<HTMLDivElement>(0.2);
    // Played this visit already: from the first render, so the sky carries on across pages (sky-clock.ts).
    const play = skyPlays(motion, inView);
    const [age] = useState(skyAgeStyle);
    useScrollParallax(ref, play, { name: "hero" });

    return (
        <div ref={ref} className="hba" data-board={board} data-sky-only="" data-play={play || undefined} style={age}>
            <HeroSkyBox play={play} />
            <HeroSkyFx board={board} />
        </div>
    );
}
