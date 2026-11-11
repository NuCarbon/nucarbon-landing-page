import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import {
  CERTIFICATE_SIZE,
  certificateTree,
  certificateView,
  renderCertificatePdf,
  renderCertificateSvg,
} from '../src/server/certificate-image.ts';
import { assertDrawableInKollektif, assets, textNodes } from './image-helpers.mjs';

const id = '9b2f8f4e-6a39-4c55-9a43-3c8d8a1f0e21';
const certificate = {
  id,
  holderName: 'Maria Aparecida dos Santos',
  projectId: 'a834e161-c18c-48f6-bc36-091a7c359231',
  projectSlug: 'corredores-mata-atlantica',
  projectName: 'Corredores da Mata Atlântica',
  municipality: 'Teodoro Sampaio',
  state: 'SP',
  trees: 32,
  quantityTonnes: 4.8,
  status: 'valid',
  issuedAt: Date.UTC(2026, 10, 6, 15),
  validUntil: Date.UTC(2027, 10, 6, 15),
};
const view = certificateView(certificate, 'https://nucarbon.com.br');
const revoked = certificateView({ ...certificate, status: 'revoked' }, 'https://nucarbon.com.br');
const texts = (v) => textNodes(certificateTree(v, assets.logoDataUrl)).map(({ text }) => text);

test('the view validates against the canonical site', () => {
  assert.equal(view.validationUrl, `https://nucarbon.com.br/certificados/${id}`);
  assert.equal(view.validationLabel, `nucarbon.com.br/certificados/${id}`);
  assert.equal(view.number, 'NC-9B2F8F4E');
  assert.equal(view.trees, '32 árvores');
});

test('the certificate names the holder, the project, the trees and its validation URL', () => {
  const shown = texts(view);
  for (const expected of [
    'Maria Aparecida dos Santos',
    'Corredores da Mata Atlântica',
    'Teodoro Sampaio, SP',
    '32 árvores',
    'NC-9B2F8F4E',
    view.validUntil,
    view.validationLabel,
    'Certificado de apoio',
  ])
    assert.ok(shown.includes(expected), expected);
  assert.ok(texts(revoked).includes('Certificado cancelado'));
  assert.ok(texts(revoked).includes('Cancelado'));
});

test('every character drawn exists in Kollektif', () => {
  assertDrawableInKollektif(certificateTree(view, assets.logoDataUrl));
  assertDrawableInKollektif(certificateTree(revoked, assets.logoDataUrl));
});

test('the QR code is embedded as an SVG image', () => {
  const images = [];
  const walk = (node) => {
    if (typeof node === 'string') return;
    if (node.type === 'img') images.push(node.props.src);
    (node.props.children ?? []).forEach(walk);
  };
  walk(certificateTree(view, assets.logoDataUrl));
  assert.ok(images.some((src) => src.startsWith('data:image/svg+xml;base64,')));
});

test('the SVG is A4 landscape and the PDF has one page', async () => {
  const svg = await renderCertificateSvg(view, assets);
  const { width, height } = CERTIFICATE_SIZE;
  assert.match(svg, new RegExp(`^<svg[^>]* width="${width}" height="${height}"`));

  const pdf = Buffer.from(await renderCertificatePdf(view, assets));
  assert.equal(pdf.toString('latin1', 0, 5), '%PDF-');
  const document = await PDFDocument.load(pdf);
  assert.equal(document.getPageCount(), 1);
  const { width: pageWidth, height: pageHeight } = document.getPage(0).getSize();
  assert.ok(pageWidth > pageHeight, 'landscape');
  assert.equal(document.getTitle(), 'Certificado de apoio NC-9B2F8F4E | Nucarbon');
  assert.ok(pdf.length < 1024 * 1024, `${pdf.length} bytes`);
});
