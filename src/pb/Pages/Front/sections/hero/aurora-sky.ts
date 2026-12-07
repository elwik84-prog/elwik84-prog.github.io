import type { PooledRunner } from "./canvas-pool";
import { skyAge } from "./sky-clock";

const PLATE = "/images/front/hero/aurora-wide.webp";
const MASK = "/images/front/hero/aurora-mask.webp";
const PLATE_WIDTH = 3072;
const FRAME_MS = 24; // at most ~40 fps (30 on a 60 Hz screen): plenty for motion this slow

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
uniform sampler2D plate;
uniform sampler2D mask;
uniform float t;
uniform float warp;
uniform vec2 texel;
varying vec2 uv;
void main() {
    vec2 m = texture2D(mask, uv).rg;
    vec2 q = uv * vec2(3.0, 1.0);
    // The curtains sway, their tops more than their feet.
    float sway = 0.55 + 0.9 * uv.y;
    float w1 = sin(q.y * 6.0 + t * 0.6 + sin(q.x * 3.0 + t * 0.24) * 2.0);
    float w2 = sin(q.x * 5.0 - t * 0.48 + q.y * 4.0);
    float w3 = sin((q.x - q.y) * 11.0 + t * 0.85);
    vec2 d = vec2((w1 * 0.55 + w2 * 0.3 + w3 * 0.15) * sway, (w2 + w3) * 0.25) * 22.0 * warp * m.r;
    vec3 c = texture2D(plate, uv + d * texel).rgb;
    // Light runs up and along them.
    float rays = 0.5 + 0.5 * sin(q.x * 45.0 - t * 0.95 + sin(q.y * 4.0 + t * 0.34) * 2.5);
    float wave = 0.5 + 0.5 * sin(q.y * 7.0 - q.x * 1.5 + t * 0.75);
    c *= 1.0 + m.r * (0.2 * rays + 0.16 * wave - 0.18);
    gl_FragColor = vec4(c, 1.0);
}`;

function loadImage(src: string) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    return img.decode().then(() => img);
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
}

function texture(gl: WebGLRenderingContext, unit: number, img: HTMLImageElement) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * Starts drawing the sky into the canvas and returns the cleanup. Calls
 * onReady after the first frame; if WebGL or an image fails it quietly
 * does nothing, and the static image under the canvas stays the sky.
 */
/**
 * `warp` scales how far the curtains are pushed about (1, the hero's).
 * Pushing a band 22 texels with fast ripples smears its fine rays, so a place
 * that shows the aurora large and to one side (the closing band) asks for
 * less; the light running along the curtains still moves them.
 */
export function startAuroraSky(canvas: HTMLCanvasElement, onReady: () => void, { warp = 1 }: { warp?: number } = {}): PooledRunner {
    // failIfMajorPerformanceCaveat: no GPU (software rendering) keeps the still image.
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (!gl) return Object.assign(() => {}, { resize: () => {}, wake: () => {} });

    let disposed = false;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let ready = false;
    let timeUniform: WebGLUniformLocation | null = null;

    const resize = () => {
        const box = canvas.getBoundingClientRect();
        const width = Math.max(1, Math.min(Math.round(box.width * Math.min(window.devicePixelRatio || 1, 2)), PLATE_WIDTH));
        const height = Math.max(1, Math.round(width * (canvas.clientHeight / (canvas.clientWidth || 1))));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            gl.viewport(0, 0, width, height);
        }
    };

    const frame = (now: number) => {
        raf = 0;
        if (disposed || !onScreen || document.hidden || !timeUniform) return;
        raf = requestAnimationFrame(frame);
        if (now - last < FRAME_MS) return;
        last = now;
        // The visit's sky clock, so a canvas started on another page moves in step (sky-clock.ts).
        gl.uniform1f(timeUniform, skyAge());
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!ready) {
            ready = true;
            onReady();
        }
    };
    const run = () => {
        if (!raf && !disposed && onScreen && !document.hidden && timeUniform) raf = requestAnimationFrame(frame);
    };

    const observer = new IntersectionObserver(([entry]) => {
        onScreen = Boolean(entry?.isIntersecting);
        run();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("resize", resize);
    const lost = (event: Event) => {
        event.preventDefault();
        disposed = true;
    };
    canvas.addEventListener("webglcontextlost", lost);

    Promise.all([loadImage(PLATE), loadImage(MASK)]).then(([plate, mask]) => {
        if (disposed) return;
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

        texture(gl, 0, plate);
        texture(gl, 1, mask);
        gl.uniform1i(gl.getUniformLocation(program, "plate"), 0);
        gl.uniform1i(gl.getUniformLocation(program, "mask"), 1);
        gl.uniform2f(gl.getUniformLocation(program, "texel"), 1 / plate.naturalWidth, 1 / plate.naturalHeight);
        gl.uniform1f(gl.getUniformLocation(program, "warp"), warp);
        timeUniform = gl.getUniformLocation(program, "t");
        resize();
        run();
    }).catch(() => {
        disposed = true;
    });

    return Object.assign(() => {
        disposed = true;
        if (raf) cancelAnimationFrame(raf);
        observer.disconnect();
        document.removeEventListener("visibilitychange", run);
        window.removeEventListener("resize", resize);
        canvas.removeEventListener("webglcontextlost", lost);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
    }, {
        resize,
        // Moved into another page's hero: draw now, before that page paints, rather than after the observer catches up.
        wake: () => {
            onScreen = true;
            last = 0;
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            if (!disposed && timeUniform) frame(performance.now());
        },
    });
}
