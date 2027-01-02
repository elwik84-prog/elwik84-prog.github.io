// UI atlas: pictures every page and screen at desktop and phone size and notes layout faults.
// Run: npm run atlas. It starts a throwaway portal with a temporary database and a fake sign-in,
// so nothing real is read, sent or saved. Output: output/ui-atlas/ (open index.html).
import { mkdir, rm, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { createPortal } from '../../portal/server.mjs';
import { fakeGoogle, testConfig, testLogin } from '../../portal/test-google.mjs';

const out = path.resolve('output/ui-atlas');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
execFileSync('npx', ['astro', 'build', '--outDir', 'dist'], { env: { ...process.env, PUBLIC_PORTAL_PREVIEW: '1' }, stdio: 'ignore' });

const data = await mkdtemp(path.join(tmpdir(), 'piano-atlas-'));
const port = 4890, base = `http://127.0.0.1:${port}`, google = fakeGoogle();
const portal = await createPortal({ databasePath: path.join(data, 'atlas.sqlite'), googleConfig: testConfig, googleClient: google, origin: base, staticRoot: path.resolve('dist') });
await new Promise((done) => portal.server.listen(port, '127.0.0.1', done));

const sizes = { desktop: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } };
const slugs = ['privacy', 'cookies', 'booking', 'safeguarding', 'business'];
const pages = ['', 'pl/'].flatMap((l) => ['', 'about/', 'contact/', 'pricing/', 'book/', ...slugs.map((s) => `legal/${s}/`)].map((p) => `/${l}${p}`));
const portalPages = ['/portal/', '/portal/?lang=pl', '/portal/book', '/portal/book?lang=pl', '/portal/member', '/portal/sign', '/portal/review', '/portal/owner', '/portal/legacy'];
const findings = [], shots = [];
const browser = await chromium.launch();

const probe = (page) => page.evaluate(() => {
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && !e.closest('[inert],.sr-only,details:not([open]) > :not(summary)'); };
  const name = (e) => (e.innerText || e.getAttribute('aria-label') || e.name || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const width = document.documentElement.clientWidth;
  return {
    sideways: document.documentElement.scrollWidth - width,
    brokenImages: [...document.images].filter((i) => i.complete && !i.naturalWidth && seen(i)).map((i) => i.src),
    smallTargets: innerWidth < 600 ? [...document.querySelectorAll('a,button,select,summary,input:not([type=radio]):not([type=checkbox]):not([type=hidden])')].filter((e) => seen(e) && e.getBoundingClientRect().height < 32).map(name) : [],
    h1: document.querySelectorAll('h1').length,
    disabled: [...document.querySelectorAll('fieldset[disabled]')].length,
    unlabelled: [...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter((e) => seen(e) && !e.labels?.length && !e.getAttribute('aria-label')).map((e) => e.name || e.type),
    links: [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin)),
  };
});

async function shoot(page, size, id) {
  await page.waitForTimeout(350);
  const result = await probe(page);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const view = page.viewportSize().height, files = [];
  for (let y = 0, n = 0; y < height && n < 14; y += view, n++) {
    await page.evaluate((at) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, at); }, y);
    await page.waitForTimeout(150);
    const file = `${size}--${id}--${String(n + 1).padStart(2, '0')}.jpg`;
    await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 70 });
    files.push(file);
  }
  await page.evaluate(() => scrollTo(0, 0));
  shots.push({ size, id, files, screens: +(height / view).toFixed(1) });
  const { links, ...rest } = result;
  findings.push({ size, id, ...rest });
  return links;
}
const slug = (u) => u.replace(/^\//, '').replace(/[/?=]+/g, '-').replace(/-$/, '') || 'home';

const allLinks = new Set(), errors = [];
for (const [size, options] of Object.entries(sizes)) {
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${size} ${page.url()} ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${size} ${r.status()} ${r.url()}`));
  const visit = async (url, id = slug(url)) => { await page.goto(base + url, { waitUntil: 'networkidle' }); (await shoot(page, size, id)).forEach((l) => allLinks.add(l)); };
  for (const url of [...pages, ...portalPages]) await visit(url);

  // Homepage: every slide of both carousels, and the open menu.
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  for (const id of ['lessons', 'how']) for (let i = 0; i < 3; i++) {
    await page.locator(`#${id} [data-slide-to="${i}"]`).click();
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const file = `${size}--slide-${id}--${i + 1}.jpg`;
    await page.locator(`#${id}`).screenshot({ path: path.join(out, file), type: 'jpeg', quality: 70 });
    shots.push({ size, id: `slide-${id}-${i + 1}`, files: [file] });
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('#menu summary').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, `${size}--menu--01.jpg`), type: 'jpeg', quality: 70 });
  shots.push({ size, id: 'menu', files: [`${size}--menu--01.jpg`] });

  // Booking wizard, step by step, with the built-in sample family.
  await page.goto(base + '/portal/book?sample=' + (size === 'phone' ? 'siblings' : 'individual'), { waitUntil: 'networkidle' });
  await page.locator('.booking-step:not([hidden]) input[type=radio]').nth(size === 'phone' ? 1 : 0).check();
  const fill = () => page.locator('.booking-step:not([hidden])').evaluate((step) => step.querySelectorAll('input[required]:not([type=checkbox]):not([type=radio]),textarea[required]').forEach((el) => {
    if (el.value) return;
    el.value = el.type === 'email' ? 'parent@example.invalid' : el.type === 'number' ? '10' : /customer/.test(el.name) ? 'Demo Parent' : 'Demo';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  for (let step = 1; step <= 5; step++) {
    if (await page.locator('.calendar-day:visible').count()) {
      await page.locator('.calendar-day:not([disabled]):visible').nth(step + (size === 'phone' ? 3 : 0)).click().catch(() => {});
      await page.waitForTimeout(400);
      await shoot(page, size, `wizard-${step}-times`);
      await page.locator('[data-hour]:not([disabled])').first().click().catch(() => {});
      await page.locator('[data-add]:not([disabled])').click().catch(() => {});
      await page.waitForTimeout(300);
    }
    await fill();
    await shoot(page, size, `wizard-${step}`);
    if (step < 5) await page.locator('#wizard-next').click();
  }
  await page.locator('#consent input').check();
  await page.locator('#wizard-submit').click();
  await page.waitForTimeout(700);
  await shoot(page, size, 'wizard-sent');

  // Tutor's side: sign in with the fake account, then the workspace with the request in it.
  const login = await testLogin(base, google);
  const [cookieName, cookieValue] = login.session.split('=');
  await context.addCookies([{ name: cookieName, value: cookieValue, domain: '127.0.0.1', path: '/' }]);
  await visit('/portal/owner', 'owner-signed-in');

  // A signing link from the portal's own sample, before and after signing.
  await page.goto(base + '/portal/', { waitUntil: 'networkidle' });
  const sample = await page.evaluate(async () => (await (await fetch('/portal/api/demo-invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json()));
  if (sample.invite) {
    await page.goto('about:blank');
    await page.goto(`${base}/portal/sign#token=${sample.invite}`, { waitUntil: 'networkidle' });
    await shoot(page, size, 'sign-sample');
  } else errors.push('no sample invitation: ' + JSON.stringify(sample));
  await context.close();
}

const dead = [];
for (const link of allLinks) { const res = await fetch(link, { redirect: 'manual' }); if (res.status >= 400) dead.push(`${res.status} ${link}`); }
await browser.close();
await new Promise((done) => portal.server.close(done));
portal.close();
await rm(data, { recursive: true, force: true });

await writeFile(path.join(out, 'findings.json'), JSON.stringify({ findings, errors, dead }, null, 1));
await writeFile(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>UI atlas</title><style>body{font:14px system-ui;margin:1rem}img{border:1px solid #ccc;vertical-align:top;margin:4px}.desktop img{width:360px}.phone img{width:180px}</style>
${shots.map((s) => `<section class="${s.size}"><h2>${s.id} · ${s.size}</h2>${s.files.map((f) => `<a href="${f}"><img loading="lazy" src="${f}"></a>`).join('')}</section>`).join('\n')}`);
console.log(`${shots.length} screens, ${shots.reduce((n, s) => n + s.files.length, 0)} pictures, ${errors.length} errors, ${dead.length} dead links`);
