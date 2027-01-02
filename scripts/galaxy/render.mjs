// Draws the home hero's space pictures: node scripts/galaxy/render.mjs
// Everything is computed here, so there is no stock photo or licence to track.
import sharp from 'sharp';
const out = new URL('../../public/images/galaxy/', import.meta.url).pathname;
const rand = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const r0 = rand(41), grid = Float32Array.from({ length: 65536 }, r0);
const g = (x, y) => grid[((y & 255) << 8) | (x & 255)], ease = t => t * t * (3 - 2 * t);
const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = ease(x - X), v = ease(y - Y); return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; };
const fbm = (x, y, n = 6) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); [x, y] = [x * 1.62 - y * 1.21 + 11.3, x * 1.21 + y * 1.62 + 5.7]; a *= .5; } return s; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), step = (a, b, v) => ease(clamp((v - a) / (b - a)));
const dot = (px, ch, w, h, x, y, r, col, k) => { const R = Math.ceil(r * 3); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const e = k * Math.exp(-((X - x) ** 2 + (Y - y) ** 2) / (r * r)), o = (Y * w + X) * ch; for (let c = 0; c < 3; c++) px[o + c] += col[c] * e; if (ch === 4) px[o + 3] += 255 * e; } };
const tints = [[255, 255, 255], [205, 222, 255], [255, 232, 196], [226, 208, 255]];

async function sky(name, w, h, seed) {
  const px = new Float32Array(w * h * 3), r = rand(seed), m = Math.max(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / m * 3.1 + seed, v = y / m * 3.1, q = fbm(u, v, 4), p = fbm(u + 2.4 * q + 3, v + 2.4 * q, 6), d = fbm(u * 1.7 + 9, v * 1.7 + p * 1.6, 5);
    const band = Math.exp(-(((y / h - .5) - (x / w - .5) * -.45) ** 2) / .07);
    const violet = step(.42, .8, p) * (.25 + band), blue = step(.38, .75, d) * (.3 + band * .8), rose = step(.56, .82, p * .6 + d * .45) * band, dust = 1 - .55 * step(.5, .7, fbm(u * 2.6 + 30, v * 2.6, 5)) * band, o = (y * w + x) * 3;
    px[o] = (7 + 78 * violet + 20 * blue + 120 * rose) * dust; px[o + 1] = (14 + 42 * violet + 62 * blue + 66 * rose) * dust; px[o + 2] = (33 + 128 * violet + 118 * blue + 74 * rose) * dust;
  }
  for (let i = 0; i < w * h / 620; i++) { const b = r() ** 7; dot(px, 3, w, h, r() * w, r() * h, .55 + b * 1.3, tints[Math.floor(r() * 4)], .22 + b * .85); }
  await sharp(Uint8ClampedArray.from(px), { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 74 }).toFile(out + name);
}
// Seen from above; the page tilts and turns it.
async function spiral(name, n) {
  const px = new Float32Array(n * n * 4), r = rand(7), c = n / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x - c) / c, dy = (y - c) / c, R = Math.hypot(dx, dy); if (R > 1) continue;
    const a = Math.atan2(dy, dx), wob = (fbm(dx * 5 + 20, dy * 5 + 20, 6) - .5) * 1.7, arm = Math.cos(2 * (a - 3.9 * Math.log(R + .09)) + wob * 3.4) * .5 + .5;
    const grain = fbm(dx * 15 + 50, dy * 15 + 50, 6), lane = Math.cos(2 * (a - 3.9 * Math.log(R + .09)) + 1.15 + wob * 3) * .5 + .5;
    const disk = Math.exp(-R * 3.1) * step(1, .55, R), arms = arm ** 1.7 * disk * (.12 + 2.5 * grain ** 1.6) * 2.1, core = Math.exp(-((R / .1) ** 1.25)), halo = Math.exp(-R * 7) * .75;
    const dark = 1 - .6 * lane ** 5 * step(.06, .2, R) * step(.9, .4, R), warm = Math.exp(-R * 4.2), o = (y * n + x) * 4, L = clamp((arms + halo + core + disk * .34) * dark, 0, 1.25);
    const hot = Math.exp(-((R / .065) ** 2)), pink = step(.56, .7, grain) * arm ** 4 * step(.12, .3, R);
    px[o] = 255 * clamp(.62 + .42 * warm + .2 * pink + hot * .3); px[o + 1] = 255 * clamp(.66 + .25 * warm - .08 * pink + hot * .32); px[o + 2] = 255 * clamp(1 - .42 * warm + hot * .5); px[o + 3] = 255 * clamp(L);
  }
  const keep = Float32Array.from(px);
  for (let i = 0; i < 5200; i++) { const R = r() ** .8 * .93, a = 3.9 * Math.log(R + .09) + Math.floor(r() * 2) * Math.PI + (r() + r() - 1) * .8, b = r() ** 5, x = c + Math.cos(a) * R * c, y = c + Math.sin(a) * R * c, rad = .6 + b * 1.2, k = (.25 + b * .75) * (1 - R * .5), col = tints[Math.floor(r() * 4)];
    for (let j = -3; j <= 3; j++) for (let l = -3; l <= 3; l++) { const X = Math.round(x) + l, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const e = k * Math.exp(-((X - x) ** 2 + (Y - y) ** 2) / (rad * rad)), o = (Y * n + X) * 4; for (let q = 0; q < 3; q++) keep[o + q] = keep[o + q] * (1 - e) + col[q] * e; keep[o + 3] = Math.max(keep[o + 3], 255 * e); } }
  await sharp(Uint8ClampedArray.from(keep), { raw: { width: n, height: n, channels: 4 } }).webp({ quality: 78, alphaQuality: 80 }).toFile(out + name);
}
await Promise.all([sky('sky-wide.webp', 2000, 1150, 3), sky('sky-tall.webp', 900, 1500, 12), spiral('spiral.webp', 1300)]);
