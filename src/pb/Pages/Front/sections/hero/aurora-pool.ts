import { startAuroraSky } from "./aurora-sky";
import { canvasPool } from "./canvas-pool";

const auroras = canvasPool<string>((key, onReady) => {
    const [className, warp] = key.split("|");
    const canvas = document.createElement("canvas");
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    return { canvas, stop: startAuroraSky(canvas, onReady, { warp: Number(warp) }) };
});

const auroraKey = (className: string, warp: number) => `${className}|${warp}`;

/** Whether this aurora is already moving this visit, so a new hero can show it from its first paint. */
export const auroraIsLive = (className = "hba-aurora-gl", warp = 1) => auroras.isLive(auroraKey(className, warp));

export const attachAurora = (marker: Element, className: string, warp: number) => auroras.attach(marker, auroraKey(className, warp));
