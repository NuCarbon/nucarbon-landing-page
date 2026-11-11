import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialAnswers } from '../src/lib/calculator/answers.ts';
import { calculateFootprint } from '../src/lib/calculator/calculate.ts';
import { categoryDetails, CATEGORY_IDS } from '../src/lib/calculator/categories.ts';
import { SHARE_IMAGE_SIZES } from '../src/lib/calculator/share.ts';
import { formatTonnes } from '../src/lib/format.ts';
import {
  renderShareImagePng,
  renderShareImageSvg,
  SHARE_IMAGE_PALETTE,
  shareImageTree,
  shareImageView,
} from '../src/server/share-image.ts';
import { assertDrawableInKollektif, assets, root, textNodes } from './image-helpers.mjs';

const result = calculateFootprint(initialAnswers);
const views = { result: shareImageView(result), generic: shareImageView(null) };

test('the palette mirrors the design tokens in global.scss', () => {
  const scss = readFileSync(new URL('src/styles/global.scss', root), 'utf8');
  for (const [name, value] of Object.entries(SHARE_IMAGE_PALETTE)) {
    const token = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    const match = scss.match(new RegExp(`--color-${token}:\\s*([^;]+);`));
    assert.ok(match, `--color-${token} exists`);
    assert.equal(value, match[1].trim(), `--color-${token}`);
  }
});

test('the result view shows the formatted total and every category', () => {
  const view = views.result;
  assert.equal(view.kind, 'result');
  assert.equal(view.total, formatTonnes(result.total));
  assert.deepEqual(
    view.categories.map(({ id }) => id),
    CATEGORY_IDS,
  );
  assert.equal(view.categories.filter(({ largest }) => largest).length, 1);
  assert.equal(view.categories.find(({ largest }) => largest).id, result.largestCategory);
  assert.equal(Math.max(...view.categories.map(({ ratio }) => ratio)), 1);
  for (const format of ['og', 'story']) {
    const texts = textNodes(shareImageTree(view, format, assets.logoDataUrl)).map(
      ({ text }) => text,
    );
    assert.ok(texts.includes(view.total), format);
    for (const id of CATEGORY_IDS) assert.ok(texts.includes(categoryDetails[id].label), id);
    assert.ok(texts.includes('nucarbon.com.br/calculadora'), format);
  }
});

test('the generic view invites visitors to calculate', () => {
  assert.equal(views.generic.kind, 'generic');
  const texts = textNodes(shareImageTree(views.generic, 'og', assets.logoDataUrl)).map(
    ({ text }) => text,
  );
  assert.ok(texts.includes('Calcule sua pegada de carbono'));
});

test('every character drawn exists in Kollektif', () => {
  for (const view of Object.values(views)) {
    for (const format of ['og', 'story']) {
      assertDrawableInKollektif(shareImageTree(view, format, assets.logoDataUrl));
    }
  }
});

test('SVGs have the size of their format', async () => {
  for (const format of ['og', 'story']) {
    const svg = await renderShareImageSvg(views.result, format, assets);
    const { width, height } = SHARE_IMAGE_SIZES[format];
    assert.match(svg, new RegExp(`^<svg[^>]* width="${width}" height="${height}"`), format);
  }
});

test('PNGs have the right size and stay under the share limits', async () => {
  const limits = { og: 300 * 1024, story: 1024 * 1024 };
  for (const view of Object.values(views)) {
    for (const format of ['og', 'story']) {
      const png = Buffer.from(await renderShareImagePng(view, format, assets));
      assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'signature');
      assert.equal(png.toString('latin1', 12, 16), 'IHDR');
      const { width, height } = SHARE_IMAGE_SIZES[format];
      assert.equal(png.readUInt32BE(16), width, `${view.kind} ${format} width`);
      assert.equal(png.readUInt32BE(20), height, `${view.kind} ${format} height`);
      assert.ok(png.length < limits[format], `${view.kind} ${format}: ${png.length} bytes`);
    }
  }
});
