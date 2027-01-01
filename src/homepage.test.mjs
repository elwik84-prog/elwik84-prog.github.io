// Run after `npm run build` to check the generated public routes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const html = path => readFile(new URL('../dist/' + path, import.meta.url), 'utf8');

test('both homepages link to pricing and contain three responsive service panels', async () => {
  for (const [home, pricing] of [['index.html', '/pricing/'], ['pl/index.html', '/pl/pricing/']]) {
    const page = await html(home);
    assert.equal((page.match(/data-photo-carousel(?:[= >])/g) || []).length, 2);
    assert.equal((page.match(/data-carousel-slide(?:[= >])/g) || []).length, 6);
    assert.ok(page.includes('service-gold-light'));
    assert.ok(page.includes('id="how"'));
    for (const step of ['how-enquiry', 'how-planning', 'how-lesson']) {
      await access(new URL('../dist/images/how/' + step + '-1536.webp', import.meta.url));
      assert.ok(page.includes('/images/how/' + step + '-portrait-480.webp'));
    }
    assert.ok(page.includes('href="' + pricing + '"'));
    assert.ok(!page.includes('data-portal-enquiry'));
    assert.ok(!page.includes('data-lesson-calculator'));
    for (const name of ['lessons', 'accompaniment', 'visits']) {
      assert.ok(page.includes('/images/services/' + name + '-portrait-480.webp'));
      await access(new URL('../dist/images/services/' + name + '-1536.webp', import.meta.url));
    }
  }
});

test('both pricing pages expose the shared calculator and booking destination', async () => {
  for (const path of ['pricing/index.html', 'pl/pricing/index.html']) {
    const page = await html(path);
    assert.ok(page.includes('data-lesson-calculator'));
    assert.ok(page.includes('data-calc-request'));
    assert.ok(page.includes('data-calc-field="pupils"'));
    assert.ok(page.includes('data-calc-field="plan"'));
  }
});
