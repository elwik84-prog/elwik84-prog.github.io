
/** The horizon, as a share of the plate's height (scripts/front-art/sky-mask.py's SHORELINE). */
export const SHORELINE = 0.863;
const PLATES = { night: "/images/front/hero/aurora-wide.webp", day: "/images/front/hero/day-land.webp" } as const;
const PLATE_WIDTH = 3072;
const FRAME_MS = 24; // at most ~40 fps, as the aurora
const RISE_MS = 2600;
const risenAt = new Map<"night" | "day", number>();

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
uniform float t;
uniform float rise;
uniform vec2 texel;
uniform float shore;
uniform float night;
uniform vec2 view;
varying vec2 uv;

// The water's surface, in perspective: Z is the distance out, X*Z the distance across.
float Z;
float dZ;
float X;

// Gradient noise with its derivatives (value in x, slope in yz). Cells are hashed modulo 289 so the
// sine hash keeps its precision however far the drift has carried the coordinates.
vec2 hash(vec2 c) {
    c = mod(c, 289.0);
    c = vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(c) * 43758.5453);
}
vec3 noised(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    vec2 ga = hash(i);
    vec2 gb = hash(i + vec2(1.0, 0.0));
    vec2 gc = hash(i + vec2(0.0, 1.0));
    vec2 gd = hash(i + vec2(1.0, 1.0));
    float va = dot(ga, f);
    float vb = dot(gb, f - vec2(1.0, 0.0));
    float vc = dot(gc, f - vec2(0.0, 1.0));
    float vd = dot(gd, f - vec2(1.0, 1.0));
    float k = va - vb - vc + vd;
    return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k,
                ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va));
}

// One octave of ripples: noise at frequency f, turned by m and drifting along dir, a its steepness.
// Returns its slope across and along. Ripples too fine for the pixels they land on fade out instead of aliasing.
vec2 ripples(vec2 P, float f, mat2 m, vec2 dir, float a, float foot) {
    vec2 g = noised(m * P * f + dir * t * sqrt(f) * 0.22).yz;
    float fade = 1.0 - smoothstep(0.22, 0.5, f * foot);
    return (g * m) * a * fade;
}

void main() {
    // d: 0 at the far shore, 1 at the viewer's feet. Z grows toward the shore, so far ripples crowd together.
    float d = 1.0 - uv.y;
    Z = 1.0 / (d + 0.15);
    dZ = Z * Z;
    X = (uv.x - 0.5) * view.x / view.y;
    // The surface: across and out. Stretched a little across, as wind-ruffled water is, but never into lines.
    vec2 P = vec2(X * Z * 0.6, Z);
    // How much surface one pixel spans, which grows toward the shore.
    float foot = (dZ * (1.0 + abs(X)) + Z) / view.y;
    // A slow, broad warp bends every crest, so none of them runs straight.
    P += 0.55 * vec2(noised(P * 0.45 + vec2(0.0, t * 0.03)).x, noised(P * 0.45 + vec2(5.2, 1.3) - vec2(t * 0.025, 0.0)).x);
    // Wind lands in patches (cat's-paws), so the ripples are stronger in some places than others.
    float gust = 0.6 + 0.7 * noised(P * 0.28 + vec2(t * 0.04, -t * 0.02)).x;
    // Octaves turned against each other and drifting different ways, so the pattern never reads as a grid.
    vec2 s = ripples(P, 1.6, mat2(1.0, 0.0, 0.0, 1.0), vec2(0.2, 1.0), 0.34, foot)
           + ripples(P, 3.3, mat2(0.8, 0.6, -0.6, 0.8), vec2(-0.6, 0.8), 0.30, foot)
           + ripples(P, 6.9, mat2(0.28, 0.96, -0.96, 0.28), vec2(0.7, 0.7), 0.24, foot)
           + ripples(P, 13.7, mat2(-0.6, 0.8, -0.8, -0.6), vec2(-0.3, 0.95), 0.17, foot)
           + ripples(P, 26.0, mat2(0.96, -0.28, 0.28, 0.96), vec2(0.9, -0.4), 0.10, foot);
    // The water comes to life from the still plate (rise 0 to 1), so its first frame is the plate's lake exactly.
    s *= gust * rise;
    // A tilted face reflects a different part of the scene: tilts toward or away from the viewer move the
    // reflection up and down (what cuts it into horizontal slivers), side tilts only nudge it across.
    float amp = mix(1.5, 11.0, d);
    vec2 off = vec2(s.x * amp * 0.35, s.y * amp) * texel;
    // The lake pixel this is in the plate (the texture is flipped, so the shore is at v = 1 - shore).
    vec2 base = vec2(uv.x, 1.0 - (shore + d * (1.0 - shore)));
    float top = 1.0 - shore - 2.0 * texel.y;
    // A slightly softer reflection nearer the viewer: three taps down it, kept tight so the slivers stay crisp.
    float spread = (0.4 + 1.2 * d) * texel.y * rise;
    vec4 c = vec4(0.0);
    for (int i = -1; i <= 1; i++) {
        vec2 q = base + off + vec2(0.0, float(i) * spread);
        q.y = min(q.y, top);
        c += texture2D(plate, q);
    }
    c /= 3.0;
    // Water reflects less looking down into it: toward the viewer it darkens into the lake's own colour.
    vec3 deep = night > 0.5 ? vec3(0.01, 0.035, 0.08) : vec3(0.04, 0.13, 0.26);
    // Faces tilted toward the viewer look down into the water; faces tilted away catch more of the sky.
    // The plate's reflection is already soft top to bottom, so this shading is most of what shows the ripples.
    float fresnel = clamp(0.2 * d * rise + s.y * 0.3, 0.0, 0.7);
    c.rgb = mix(c.rgb, deep, fresnel);
    c.rgb *= 1.0 - s.y * 0.16;
    // Faint glints where a face is steep enough to catch the light, brightest toward the far shore.
    float g = pow(clamp(-s.y * 1.6, 0.0, 1.0), 6.0) * (1.0 - 0.5 * d);
    c.rgb += (night > 0.5 ? vec3(0.5, 0.85, 0.92) * 0.12 : vec3(0.22)) * g;
    float alpha = night > 0.5 ? 1.0 : clamp(c.a + g * 0.25 + 0.12 * d * rise, 0.0, 1.0);
    gl_FragColor = vec4(c.rgb * alpha, alpha);
}`;

// Decoded once per visit, so each page's hero after the first starts its lake without waiting on a decode.
const decoded = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string) {
    let plate = decoded.get(src);
    if (!plate) {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        plate = img.decode().then(() => img);
        plate.catch(() => decoded.delete(src));
        decoded.set(src, plate);
    }
    return plate;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    return shader;
}

/**
 * Starts drawing the lake into the canvas (which covers the sky box from the
 * shoreline down) and returns the cleanup. Calls onReady after the first
 * frame; if WebGL or the image fails it quietly does nothing, and the plate's
 * still lake stays.
 */
export function startLakeWater(canvas: HTMLCanvasElement, sky: "night" | "day", onReady: () => void): (() => void) & { resize: () => void; wake: () => void } {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (!gl) return Object.assign(() => {}, { resize: () => {}, wake: () => {} });

    let disposed = false;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let ready = false;
    let timeUniform: WebGLUniformLocation | null = null;
    let viewUniform: WebGLUniformLocation | null = null;
    let riseUniform: WebGLUniformLocation | null = null;
    let risen = 0;
    const start = performance.now();

    const resize = () => {
        const box = canvas.getBoundingClientRect();
        const width = Math.max(1, Math.min(Math.round(box.width * Math.min(window.devicePixelRatio || 1, 2)), PLATE_WIDTH));
        const height = Math.max(1, Math.round(width * (canvas.clientHeight / (canvas.clientWidth || 1))));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            gl.viewport(0, 0, width, height);
        }
        if (viewUniform) gl.uniform2f(viewUniform, width, height);
    };

    const frame = (now: number) => {
        raf = 0;
        if (disposed || !onScreen || document.hidden || !timeUniform) return;
        raf = requestAnimationFrame(frame);
        if (now - last < FRAME_MS) return;
        last = now;
        gl.uniform1f(timeUniform, (now - start) / 1000);
        if (!risen) {
            risen = risenAt.get(sky) ?? now;
            risenAt.set(sky, risen);
        }
        const rise = Math.min(1, (now - risen) / RISE_MS);
        gl.uniform1f(riseUniform, rise * rise * (3 - 2 * rise));
        gl.clear(gl.COLOR_BUFFER_BIT);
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

    loadImage(PLATES[sky]).then((plate) => {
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

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        gl.uniform1i(gl.getUniformLocation(program, "plate"), 0);
        gl.uniform2f(gl.getUniformLocation(program, "texel"), 1 / plate.naturalWidth, 1 / plate.naturalHeight);
        gl.uniform1f(gl.getUniformLocation(program, "shore"), SHORELINE);
        gl.uniform1f(gl.getUniformLocation(program, "night"), sky === "night" ? 1 : 0);
        gl.clearColor(0, 0, 0, 0);
        timeUniform = gl.getUniformLocation(program, "t");
        viewUniform = gl.getUniformLocation(program, "view");
        riseUniform = gl.getUniformLocation(program, "rise");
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
