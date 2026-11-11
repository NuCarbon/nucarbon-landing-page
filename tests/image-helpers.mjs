// Shared by the satori image tests (share images and certificates): the assets as endpoints
// receive them, read with fs, and checks on the rendered element trees.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const toArrayBuffer = (bytes) =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

export const regular = read('src/assets/fonts/kollektif/Kollektif.ttf');
export const bold = read('src/assets/fonts/kollektif/Kollektif-Bold.ttf');
export const assets = {
  regular: toArrayBuffer(regular),
  bold: toArrayBuffer(bold),
  logoDataUrl: `data:image/png;base64,${read('src/images/logo.png').toString('base64')}`,
  wasm: toArrayBuffer(
    readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')),
  ),
};

/** Code points mapped by a TrueType font's Unicode (format 4) cmap subtables. */
export function fontCodePoints(font) {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  let cmap = -1;
  for (let i = 0; i < view.getUint16(4); i += 1) {
    const record = 12 + i * 16;
    if (font.toString('latin1', record, record + 4) === 'cmap') cmap = view.getUint32(record + 8);
  }
  assert.notEqual(cmap, -1, 'cmap table');
  const points = new Set();
  for (let i = 0; i < view.getUint16(cmap + 2); i += 1) {
    const subtable = cmap + view.getUint32(cmap + 8 + i * 8);
    if (view.getUint16(subtable) !== 4) continue;
    const segments = view.getUint16(subtable + 6) / 2;
    const ends = subtable + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const offsets = deltas + segments * 2;
    for (let s = 0; s < segments; s += 1) {
      const start = view.getUint16(starts + s * 2);
      const end = view.getUint16(ends + s * 2);
      const delta = view.getInt16(deltas + s * 2);
      const offset = view.getUint16(offsets + s * 2);
      for (let code = start; code <= end && code !== 0xffff; code += 1) {
        const glyph =
          offset === 0
            ? (code + delta) & 0xffff
            : view.getUint16(offsets + s * 2 + offset + (code - start) * 2);
        if (glyph !== 0) points.add(code);
      }
    }
  }
  return points;
}

/** Every text node of a satori tree, with the style it inherits. */
export function textNodes(node, inherited = {}) {
  if (typeof node === 'string') return [{ text: node, style: inherited }];
  const style = { ...inherited, ...node.props.style };
  return (node.props.children ?? []).flatMap((child) => textNodes(child, style));
}

const fonts = { 400: fontCodePoints(regular), 700: fontCodePoints(bold) };

/** Satori has no font fallback: every character drawn must exist in the Kollektif weight used. */
export function assertDrawableInKollektif(tree) {
  for (const { text, style } of textNodes(tree)) {
    assert.doesNotMatch(text, /₂/);
    const shown = style.textTransform === 'uppercase' ? text.toUpperCase() : text;
    const font = fonts[style.fontWeight === 700 ? 700 : 400];
    for (const char of shown) {
      assert.ok(font.has(char.codePointAt(0)), `"${char}" in "${text}"`);
    }
  }
}
