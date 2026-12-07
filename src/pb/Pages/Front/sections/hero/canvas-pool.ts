/*
 * One living canvas per key for the whole visit, handed from hero to hero
 * (lake-pool.ts, aurora-pool.ts). Each public page mounts its own hero, and a
 * new canvas meant a new WebGL context, the plate uploaded again and the still
 * image on show until its first frame. Instead the canvas is kept when a hero
 * unmounts and moved into the next one, still showing its last frame and with
 * its clock running on.
 */
export type PooledRunner = (() => void) & { resize: () => void; wake: () => void };
type Entry = { canvas: HTMLCanvasElement; stop: PooledRunner; ready: boolean; owner: object | null; release: number };

/** A canvas no hero takes back within this long is stopped, so a page without one frees the GPU. */
const KEEP_MS = 30_000;

export function canvasPool<K extends string>(build: (key: K, onReady: () => void) => { canvas: HTMLCanvasElement; stop: PooledRunner }) {
    const entries = new Map<K, Entry>();

    function create(key: K): Entry {
        const entry = { ready: false, owner: null, release: 0 } as Entry;
        const { canvas, stop } = build(key, () => {
            entry.ready = true;
            canvas.dataset.ready = "";
        });
        entry.canvas = canvas;
        entry.stop = stop;
        canvas.addEventListener("webglcontextlost", () => entries.get(key) === entry && entries.delete(key));
        return entry;
    }

    return {
        /** Whether this key's canvas is already alive this visit, so a new hero can show it from its first paint. */
        isLive: (key: K): boolean => entries.get(key)?.ready === true,

        /**
         * Puts the key's canvas straight after `marker`, and returns the
         * hand-back. A second hero showing the same key at once gets a canvas
         * of its own, stopped when it goes.
         */
        attach(marker: Element, key: K): () => void {
            const owner = {};
            let entry = entries.get(key);
            const shared = !entry || !entry.owner;
            if (!entry || !shared) entry = create(key);
            if (shared) {
                window.clearTimeout(entry.release);
                entries.set(key, entry);
                entry.owner = owner;
            }
            marker.after(entry.canvas);
            entry.stop.resize();
            entry.stop.wake();
            const mine = entry;

            return () => {
                if (!shared) {
                    mine.stop();
                    mine.canvas.remove();
                    return;
                }
                if (mine.owner !== owner) return;
                mine.owner = null;
                mine.release = window.setTimeout(() => {
                    if (mine.owner || entries.get(key) !== mine) return;
                    entries.delete(key);
                    mine.stop();
                    mine.canvas.remove();
                }, KEEP_MS);
            };
        },
    };
}
