import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CERTIFICATE_VALIDITY_MS,
  certificateNumber,
  certificatePath,
  certificatePdfPath,
  certificateValidUntil,
  isCertificateActive,
  supportSummary,
} from '../src/lib/certificates.ts';
import { coefficients } from '../src/lib/calculator/coefficients.ts';
import { tonnesForTrees, treesForTonnes } from '../src/lib/checkout/trees.ts';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 6);
const projectA = 'a834e161-c18c-48f6-bc36-091a7c359231';
const projectB = 'f279c946-504b-49bc-9e20-cf29c1c0c728';

let sequence = 0;
function certificate({ projectId = projectA, daysAgo = 10, tonnes = 1, status = 'valid' } = {}) {
  const issuedAt = now - daysAgo * DAY;
  sequence += 1;
  return {
    id: `9b2f8f4e-6a39-4c55-9a43-${String(sequence).padStart(12, '0')}`,
    holderName: 'Maria',
    projectId,
    projectSlug: 'projeto',
    projectName: 'Projeto',
    municipality: 'Cidade',
    state: 'SP',
    trees: treesForTonnes(tonnes),
    quantityTonnes: tonnes,
    status,
    issuedAt,
    validUntil: certificateValidUntil(issuedAt),
  };
}

test('trees are the tonnes over the yearly absorption of one tree, rounded up', () => {
  assert.equal(coefficients.treeAbsorption, 0.15);
  assert.equal(treesForTonnes(0.15), 1);
  assert.equal(treesForTonnes(0.3), 2, 'no float drift');
  assert.equal(treesForTonnes(0.16), 2);
  assert.equal(treesForTonnes(4.8), 32);
  assert.equal(treesForTonnes(0.01), 1);
  for (const invalid of [0, -1, NaN, Infinity]) assert.equal(treesForTonnes(invalid), 0);
});

test('mudas convert back to the tonnes they absorb in a year', () => {
  assert.equal(tonnesForTrees(1), 0.15);
  assert.equal(tonnesForTrees(3), 0.45, 'no float drift');
  assert.equal(tonnesForTrees(32), 4.8);
});

test('a certificate counts for exactly 365 days and never once revoked', () => {
  assert.equal(CERTIFICATE_VALIDITY_MS, 365 * DAY);
  const issuedAt = now;
  const validUntil = certificateValidUntil(issuedAt);
  assert.equal(isCertificateActive({ status: 'valid', validUntil }, validUntil - 1), true);
  assert.equal(isCertificateActive({ status: 'valid', validUntil }, validUntil), false);
  assert.equal(isCertificateActive({ status: 'revoked', validUntil }, issuedAt), false);
});

test('the summary counts active certificates only, with distinct projects', () => {
  const certificates = [
    certificate({ projectId: projectA, daysAgo: 30, tonnes: 0.1 }),
    certificate({ projectId: projectA, daysAgo: 5, tonnes: 0.2 }),
    certificate({ projectId: projectB, daysAgo: 200, tonnes: 1.5 }),
    certificate({ projectId: projectB, daysAgo: 365, tonnes: 10 }), // Ended today.
    certificate({ projectId: projectB, daysAgo: 1, tonnes: 10, status: 'revoked' }),
  ];
  const summary = supportSummary(certificates, { annualEmissionsTonnes: 3.6, updatedAt: now }, now);
  assert.deepEqual(summary.projectIds, [projectA, projectB], 'most recent support first');
  assert.equal(summary.tonnes, 1.8, 'summed without float drift');
  assert.equal(summary.trees, treesForTonnes(0.1) + treesForTonnes(0.2) + treesForTonnes(1.5));
  assert.equal(summary.footprintShare, 0.5);
});

test('the footprint share is null without a footprint and may exceed 100%', () => {
  const certificates = [certificate({ tonnes: 6 })];
  assert.equal(supportSummary(certificates, null, now).footprintShare, null);
  assert.equal(
    supportSummary(certificates, { annualEmissionsTonnes: 0, updatedAt: now }, now).footprintShare,
    null,
  );
  assert.equal(
    supportSummary(certificates, { annualEmissionsTonnes: 4, updatedAt: now }, now).footprintShare,
    1.5,
  );
  assert.deepEqual(supportSummary([], null, now), {
    projectIds: [],
    trees: 0,
    tonnes: 0,
    footprintShare: null,
  });
});

test('certificate URLs and numbers', () => {
  const id = '9b2f8f4e-6a39-4c55-9a43-3c8d8a1f0e21';
  assert.equal(certificatePath(id), `/certificados/${id}`);
  assert.equal(certificatePdfPath(id), `/certificados/${id}.pdf`);
  assert.equal(certificateNumber(id), 'NC-9B2F8F4E');
});
