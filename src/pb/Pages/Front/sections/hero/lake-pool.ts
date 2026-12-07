import { canvasPool } from "./canvas-pool";
import { startLakeWater } from "./lake-water";

type Sky = "night" | "day";

const lakes = canvasPool<Sky>((sky, onReady) => {
    const canvas = document.createElement("canvas");
    canvas.className = "hba-lake-gl";
    canvas.dataset.sky = sky;
    canvas.setAttribute("aria-hidden", "true");
    return { canvas, stop: startLakeWater(canvas, sky, onReady) };
});

/** Whether this plate's water is already alive this visit, so a new hero can show it from its first paint. */
export const lakeIsLive = lakes.isLive;

/** Puts the plate's lake in the sky box straight after `marker`, and returns the hand-back. */
export const attachLake = lakes.attach;
