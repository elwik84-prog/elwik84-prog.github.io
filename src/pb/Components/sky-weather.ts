import type { SkyWeather } from "@/lib/skyWeather";

const MASK = "/images/front/hero/sky-mask.webp";
const PLATES = ["cumulus", "broken", "overcast", "storm"] as const;
const plateSrc = (name: string) => `/images/front/hero/clouds/${name}.webp`;
// The box is wider than the screen (the plate is 3:1); past this many device
// pixels across, the canvas is drawn smaller and scaled up.
const MAX_WIDTH = 2400;
const FRAME_MS = 32; // ~30 fps: the clouds drift and the rain falls; more is waste

const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D mask;
uniform sampler2D cumulus;
uniform sampler2D broken;
uniform sampler2D overcast;
uniform sampler2D storm;
uniform vec4 layers; // how much of each plate: cumulus, broken, overcast, storm
uniform float t;
uniform float scale;
uniform float cover;
uniform float rain;
uniform float snow;
uniform float fog;
uniform float thunder;
uniform float wind;
uniform float night;
uniform float dusk; // light mode after sunset (skyClock's --sky-dusk)
varying vec2 uv;

float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = m * p;
        a *= 0.5;
    }
    return v;
}

// Premultiplied "over".
vec4 over(vec4 dst, vec3 color, float alpha) {
    return vec4(color * alpha + dst.rgb * (1.0 - alpha), alpha + dst.a * (1.0 - alpha));
}

// A premultiplied plate sample over what is below, scaled by amount.
vec4 layerOver(vec4 dst, vec4 src, float amount) {
    src *= amount;
    return src + dst * (1.0 - src.a);
}

// Streaks of rain in CSS pixels, one layer: cell is the drop's box, speed px/s.
float rainLayer(vec2 px, vec2 cell, float speed, float slant, float seed, float amount) {
    vec2 p = px;
    p.x += p.y * slant;
    p.y += t * speed;
    vec2 g = p / cell;
    vec2 id = floor(g);
    vec2 f = fract(g);
    float h = hash(id + seed);
    if (h > amount) return 0.0;
    float x = abs(f.x - (0.15 + 0.7 * hash(id + seed + 3.7))) * cell.x;
    float width = smoothstep(1.1, 0.0, x);
    float len = 0.35 + 0.45 * hash(id + seed + 9.1);
    float along = smoothstep(0.0, 0.08, f.y) * smoothstep(len, len * 0.55, f.y);
    return width * along;
}

// Snow, one layer: a soft flake per cell, swaying as it falls.
float snowLayer(vec2 px, float cellSize, float speed, float radius, float seed, float amount) {
    vec2 p = px;
    p.y += t * speed;
    p.x += sin(t * 0.7 + p.y * 0.012 + seed) * 10.0 + t * wind * 2.0;
    vec2 g = p / cellSize;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    if (hash(id + seed) > amount) return 0.0;
    vec2 at = (vec2(hash(id + seed + 1.3), hash(id + seed + 2.9)) - 0.5) * 0.6;
    float r = radius * (0.6 + 0.6 * hash(id + seed + 5.1));
    float d = length((f - at) * cellSize);
    return smoothstep(r, r * 0.25, d);
}

// One cloud plate (2048x512, so 4:1) across a band of the 3:1 box, from
// top to bottom down it, at its own proportions, drifting speed
// tiles a second. Premultiplied, as uploaded.
vec4 plate(sampler2D tex, float top, float bottom, float speed, float offset) {
    float y = 1.0 - uv.y;
    if (y < top || y > bottom) return vec4(0.0);
    float tiles = 3.0 / (4.0 * (bottom - top));
    return texture2D(tex, vec2(uv.x * tiles + offset - t * speed, 1.0 - (y - top) / (bottom - top)));
}

void main() {
    float sky = texture2D(mask, uv).r;
    float y = 1.0 - uv.y; // down the plate, 0 at the top
    float wet = max(rain, snow);
    float dark = clamp(wet * 0.75 + thunder * 0.35 + smoothstep(0.8, 1.0, cover) * 0.25, 0.0, 1.0);
    vec4 col = vec4(0.0);

    // An overcast sky goes grey behind the clouds; under rain the land dims too.
    vec3 wash = night > 0.5 ? vec3(0.03, 0.05, 0.09) : mix(mix(vec3(0.80, 0.84, 0.89), vec3(0.52, 0.57, 0.64), dark), vec3(0.62, 0.65, 0.77), dusk * 0.7);
    col = over(col, wash, sky * pow(cover, 1.6) * (night > 0.5 ? 0.22 : 0.45));
    col = over(col, night > 0.5 ? vec3(0.0, 0.01, 0.04) : vec3(0.30, 0.35, 0.43), dark * (night > 0.5 ? 0.35 : 0.22));

    // Clouds: the photographed plates, back to front, behind the peaks.
    float drift = 0.0025 + wind * 0.0009;
    float flash = 0.0;
    float flashX = 0.5;
    if (thunder > 0.0) {
        // Lightning lights the clouds from inside, now and then.
        float k = floor(t / 6.5);
        float local = t - k * 6.5 - hash(vec2(k, 1.7)) * 4.5;
        float strike = step(0.3, hash(vec2(k, 8.3)));
        flash = thunder * strike * (exp(-max(local, 0.0) * 14.0) * step(0.0, local) + 0.7 * exp(-max(local - 0.2, 0.0) * 18.0) * step(0.2, local));
        flashX = 0.3 + 0.4 * hash(vec2(k, 4.1));
    }
    vec3 tint = night > 0.5
        ? vec3(0.30, 0.34, 0.44)
        : mix(mix(vec3(1.0), vec3(0.84, 0.87, 0.91), dark), vec3(0.80, 0.80, 0.90), dusk * 0.6);
    float low = mix(0.18, 1.0, smoothstep(0.25, 0.72, y));
    float keep = sky * smoothstep(0.0, 0.03, y) * low * (night > 0.5 ? 0.3 : 0.62 - 0.12 * smoothstep(0.7, 1.0, cover));
    vec4 deck = vec4(0.0);
    if (layers.z > 0.0) {
        deck = layerOver(deck, plate(overcast, 0.22, 0.96, drift * 0.6, 0.37), layers.z);
        deck = layerOver(deck, plate(overcast, -0.26, 0.48, drift * 0.7, 0.0), layers.z);
    }
    if (layers.w > 0.0) {
        deck = layerOver(deck, plate(storm, 0.12, 0.86, drift * 0.9, 0.61), layers.w);
        deck = layerOver(deck, plate(storm, -0.24, 0.46, drift, 0.15), layers.w);
    }
    if (layers.y > 0.0) deck = layerOver(deck, plate(broken, -0.08, 0.80, drift * 1.1, 0.23), layers.y);
    if (layers.x > 0.0) deck = layerOver(deck, plate(cumulus, -0.04, 0.80, drift * 1.3, 0.0), layers.x);
    if (deck.a > 0.0) {
        vec3 lit = deck.rgb * tint + deck.a * (night > 0.5 ? vec3(0.02, 0.03, 0.05) : vec3(0.0));
        lit += deck.a * flash * (0.35 + 0.65 * smoothstep(0.35, 0.0, abs(uv.x - flashX))) * vec3(0.85, 0.88, 1.0);
        col = vec4(lit * keep, deck.a * keep) + col * (1.0 - deck.a * keep);
    }

    // Fog: a haze that thickens to the horizon, drifting slowly, over the land too.
    if (fog > 0.0) {
        float bank = 0.3 + 0.7 * smoothstep(0.25, 0.85, y);
        float roll = 0.65 + 0.35 * fbm(vec2(uv.x * 9.0 - t * 0.02, y * 5.0));
        vec3 mist = night > 0.5 ? vec3(0.26, 0.31, 0.4) : vec3(0.9, 0.92, 0.94);
        col = over(col, mist, fog * bank * roll * 0.88);
    }

    vec2 px = gl_FragCoord.xy / scale;
    // Rain: three depths of streaks, slanted by the wind.
    if (rain > 0.0) {
        float slant = -0.08 - wind * 0.018;
        float r = rainLayer(px, vec2(14.0, 70.0), 900.0, slant, 1.0, rain) * 0.5;
        r += rainLayer(px, vec2(10.0, 52.0), 700.0, slant, 7.0, rain) * 0.32;
        r += rainLayer(px, vec2(7.0, 36.0), 520.0, slant, 13.0, rain * 0.9) * 0.2;
        vec3 drop = night > 0.5 ? vec3(0.62, 0.7, 0.82) : vec3(0.93, 0.95, 0.98);
        col = over(col, drop, clamp(r, 0.0, 1.0) * (night > 0.5 ? 0.55 : 0.75));
    }
    // Snow: three depths of flakes, the nearest the largest.
    if (snow > 0.0) {
        float s = snowLayer(px, 46.0, 70.0, 3.2, 2.0, snow);
        s += snowLayer(px, 34.0, 48.0, 2.2, 11.0, snow) * 0.75;
        s += snowLayer(px, 24.0, 30.0, 1.4, 23.0, snow * 0.9) * 0.5;
        col = over(col, vec3(1.0), clamp(s, 0.0, 1.0) * 0.9);
    }

    gl_FragColor = col;
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
}

export type WeatherLayer = { set: (weather: SkyWeather, night: boolean) => void; stop: () => void };

/**
 * Starts drawing the weather into the canvas. `animate: false` draws one
 * frame per change and nothing more. Without WebGL it does nothing, and the
 * sky stays clear, as it was before there was weather.
 */
export function startSkyWeatherLayer(canvas: HTMLCanvasElement, { animate, onReady }: { animate: boolean; onReady: () => void }): WeatherLayer {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    const none: WeatherLayer = { set: () => {}, stop: () => {} };
    if (!gl) return none;

    let disposed = false;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let ready = false;
    let uniforms: Record<string, WebGLUniformLocation | null> | null = null;
    let weather: SkyWeather | null = null;
    let night = false;
    const start = performance.now();
    // A still sky still needs a moment for the rain to be mid-fall.
    const STILL_T = 37.0;

    const resize = () => {
        const box = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.min(Math.round(box.width * dpr), MAX_WIDTH));
        const height = Math.max(1, Math.round(width * (box.height / (box.width || 1))));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            gl.viewport(0, 0, width, height);
        }
        if (uniforms) gl.uniform1f(uniforms.scale, width / Math.max(1, box.width));
    };

    const draw = (time: number) => {
        if (!uniforms || !weather) return;
        gl.uniform1f(uniforms.t, time);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!ready) {
            ready = true;
            onReady();
        }
    };

    const frame = (now: number) => {
        raf = 0;
        if (disposed || !onScreen || document.hidden || !uniforms) return;
        raf = requestAnimationFrame(frame);
        if (now - last < FRAME_MS) return;
        last = now;
        draw((now - start) / 1000);
    };
    const run = () => {
        if (!animate) {
            draw(STILL_T);
            return;
        }
        if (!raf && !disposed && onScreen && !document.hidden && uniforms) raf = requestAnimationFrame(frame);
    };

    const observer = new IntersectionObserver(([entry]) => {
        onScreen = Boolean(entry?.isIntersecting);
        run();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    const onResize = () => {
        resize();
        if (!animate) draw(STILL_T);
    };
    window.addEventListener("resize", onResize);
    const lost = (event: Event) => {
        event.preventDefault();
        disposed = true;
    };
    canvas.addEventListener("webglcontextlost", lost);

    // The four cloud plates, on texture units 1-4, each fetched the first
    // time the weather asks for it; until then it is one clear pixel.
    const plates: { texture: WebGLTexture | null; state: "none" | "loading" | "ready" }[] = PLATES.map(() => ({ texture: null, state: "none" }));
    const smooth = (from: number, to: number, value: number) => {
        const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
        return x * x * (3 - 2 * x);
    };
    // How much of each plate a weather shows: cumulus for a fair sky, broken
    // cloud as it fills, the grey mass under overcast, rain clouds in a storm.
    const amounts = (w: SkyWeather) => {
        const wet = Math.max(w.rain, w.snow);
        return [
            smooth(0.04, 0.3, w.cover) * (1 - 0.7 * smooth(0.75, 0.95, w.cover)),
            smooth(0.35, 0.65, w.cover) * (1 - 0.35 * wet),
            smooth(0.7, 0.95, w.cover),
            smooth(0.55, 1.0, w.rain + w.thunder) * 0.8,
        ];
    };
    const loadPlate = (index: number) => {
        const slot = plates[index];
        if (slot.state !== "none") return;
        slot.state = "loading";
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
            if (disposed) return;
            gl.activeTexture(gl.TEXTURE1 + index);
            gl.bindTexture(gl.TEXTURE_2D, slot.texture);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            slot.state = "ready";
            if (!animate) draw(STILL_T);
        };
        img.onerror = () => {
            slot.state = "ready"; // stays clear; the rest of the weather still draws
        };
        img.src = plateSrc(PLATES[index]);
    };

    const push = () => {
        if (!uniforms || !weather) return;
        const amount = amounts(weather);
        amount.forEach((value, index) => {
            if (value > 0) loadPlate(index);
        });
        gl.uniform4f(uniforms.layers, amount[0], amount[1], amount[2], amount[3]);
        gl.uniform1f(uniforms.cover, weather.cover);
        gl.uniform1f(uniforms.rain, weather.rain);
        gl.uniform1f(uniforms.snow, weather.snow);
        gl.uniform1f(uniforms.fog, weather.fog);
        gl.uniform1f(uniforms.thunder, weather.thunder);
        gl.uniform1f(uniforms.wind, weather.wind);
        gl.uniform1f(uniforms.night, night ? 1 : 0);
        gl.uniform1f(uniforms.dusk, Number(getComputedStyle(document.documentElement).getPropertyValue("--sky-dusk")) || 0);
        run();
    };

    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
        if (disposed) return;
        try {
            const program = gl.createProgram()!;
            gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
            gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
            gl.useProgram(program);

            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            const position = gl.getAttribLocation(program, "p");
            gl.enableVertexAttribArray(position);
            gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.uniform1i(gl.getUniformLocation(program, "mask"), 0);

            PLATES.forEach((name, index) => {
                gl.activeTexture(gl.TEXTURE1 + index);
                plates[index].texture = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, plates[index].texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); // 2048 wide: tiles as it drifts
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.uniform1i(gl.getUniformLocation(program, name), index + 1);
            });

            uniforms = Object.fromEntries(
                ["t", "scale", "layers", "cover", "rain", "snow", "fog", "thunder", "wind", "night", "dusk"].map((name) => [name, gl.getUniformLocation(program, name)]),
            );
            resize();
            push();
        } catch {
            disposed = true;
        }
    };
    image.onerror = () => {
        disposed = true;
    };
    image.src = MASK;

    return {
        set: (next, isNight) => {
            weather = next;
            night = isNight;
            push();
        },
        stop: () => {
            disposed = true;
            if (raf) cancelAnimationFrame(raf);
            observer.disconnect();
            document.removeEventListener("visibilitychange", run);
            window.removeEventListener("resize", onResize);
            canvas.removeEventListener("webglcontextlost", lost);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
