// Gold music flowing over the galaxy, drawn on one canvas.
const TURN = Math.PI * 2, { sin, max, min, abs, round } = Math;
// The opening of Ode to Joy: place on the stave (0 top line, 4 bottom line) and beats.
const tune = [[3, 1], [3, 1], [2.5, 1], [2, 1], [2, 1], [2.5, 1], [3, 1], [3.5, 1], [4, 1], [4, 1], [3.5, 1], [3, 1], [3, 1.5], [3.5, .5], [3.5, 2]];
const ribbons = [
  { at: .9, speed: -.3, phase: 2, colour: '#a88a4c', strength: .5, sheen: '14' },
  { at: .13, speed: .34, phase: .6, colour: '#f0d08a', strength: 1, sheen: '30' },
  { at: .87, speed: .28, phase: 4, colour: '#f0d08a', strength: 1, sheen: '30' },
];
const sparkle = Array.from({ length: 90 }, (_, i) => ({ x: (i * .6180339) % 1, y: (i * .7548777 + .13) % 1, size: .5 + (i * 7 % 10) / 9, speed: .5 + (i * 3 % 7) / 5, gold: i % 4 === 0 }));

function note(c, x, y, s, angle, beats) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.beginPath(); c.ellipse(0, 0, s, s * .7, -.35, 0, TURN);
  if (beats === 2) { c.lineWidth = s * .3; c.stroke(); } else c.fill();
  c.fillRect(s * .78, -s * 3.7, s * .2, s * 3.5);
  if (beats === .5) { c.beginPath(); c.moveTo(s * .9, -s * 3.7); c.quadraticCurveTo(s * 1.2, -s * 2.6, s * 2.1, -s * 2.1); c.quadraticCurveTo(s * 1.5, -s * 2.7, s * .95, -s * 2.8); c.fill(); }
  if (beats === 1.5) { c.beginPath(); c.arc(s * 1.6, 0, s * .25, 0, TURN); c.fill(); }
  c.restore();
}

export function paintMusicHero(c, w, h, time) {
  c.clearRect(0, 0, w, h);
  for (const s of sparkle) {
    c.globalAlpha = .12 + .8 * abs(sin(time * .55 * s.speed + s.x * 40)) ** 3;
    c.fillStyle = s.gold ? '#ffe3a8' : '#ffffff';
    c.beginPath(); c.arc(s.x * w, s.y * h, s.size, 0, TURN); c.fill();
  }
  // A shooting star now and then.
  const beat = time % 9, run = beat / .9, turn = Math.floor(time / 9);
  if (run < 1) {
    const x = w * (.15 + (turn * .37) % .6) + run * w * .22, y = h * (.05 + (turn * .23) % .25) + run * h * .16, tail = c.createLinearGradient(x, y, x - w * .09, y - h * .065);
    tail.addColorStop(0, '#ffffff'); tail.addColorStop(1, '#ffffff00');
    c.globalAlpha = sin(run * Math.PI); c.strokeStyle = tail; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * .09, y - h * .065); c.stroke();
  }
  const gap = max(7.5, h * .0165), swing = w < 768 ? .052 : .08;
  for (const r of ribbons) {
    const mid = x => h * r.at + sin(x / w * 4.4 + time * r.speed + r.phase) * h * swing + sin(x / w * 9 - time * r.speed * .6) * h * .015;
    const space = x => gap * (.35 + .75 * abs(sin(x / w * 2.6 + time * .16 + r.phase)));
    const sheen = c.createLinearGradient(0, 0, w, 0);
    sheen.addColorStop(0, '#d6ae5805'); sheen.addColorStop(.5, '#d6ae58' + r.sheen); sheen.addColorStop(1, '#d6ae5805');
    c.globalAlpha = 1; c.fillStyle = sheen; c.beginPath();
    for (let x = -20; x <= w + 20; x += 10) c.lineTo(x, mid(x) - space(x) * 3);
    for (let x = w + 20; x >= -20; x -= 10) c.lineTo(x, mid(x) + space(x) * 3);
    c.fill();
    c.strokeStyle = c.fillStyle = r.colour; c.lineWidth = 1.4; c.globalAlpha = r.strength * .7;
    for (let line = -2; line <= 2; line++) { c.beginPath(); for (let x = -20; x <= w + 20; x += 10) c.lineTo(x, mid(x) + line * space(x)); c.stroke(); }
    const count = max(5, round(w / 92));
    for (let i = 0; i < count; i++) {
      const along = (((i / count + time * r.speed * .08) % 1) + 1) % 1, x = along * (w + 40) - 20, [place, beats] = tune[i % tune.length], size = space(x) * .62;
      if (size < 2.2) continue;
      c.globalAlpha = r.strength * min(1, along * 8, (1 - along) * 8);
      note(c, x, mid(x) + (place - 2) * space(x), size, Math.atan2(mid(x + 6) - mid(x - 6), 12), beats);
    }
  }
}

export function startMusicHero(hero, menu) {
  const canvas = hero.querySelector('canvas'), c = canvas.getContext('2d');
  if (!c) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 12, last = 0, frame = 0, visible = true;
  const paint = () => {
    const ratio = min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== round(w * ratio) || canvas.height !== round(h * ratio)) { canvas.width = round(w * ratio); canvas.height = round(h * ratio); }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintMusicHero(c, w, h, time);
  };
  const tick = now => { time += min(.05, (now - last) / 1000); last = now; paint(); frame = requestAnimationFrame(tick); };
  // Nothing moves while the hero is off screen, covered by the menu or in a hidden tab.
  const sync = () => {
    cancelAnimationFrame(frame);
    const moving = visible && !document.hidden && !menu?.open && !calm.matches;
    hero.toggleAttribute('data-moving', moving);
    if (moving) { last = performance.now(); frame = requestAnimationFrame(tick); } else paint();
  };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(hero);
  new ResizeObserver(() => paint()).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  menu?.addEventListener('toggle', sync);
  calm.addEventListener('change', sync);
}
