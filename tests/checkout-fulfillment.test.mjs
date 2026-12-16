import assert from 'node:assert/strict';
import test from 'node:test';
import { Timestamp } from 'firebase-admin/firestore';
import { sessionOutcome, sessionParams, toOrder, withSupporter } from '../src/server/checkout.ts';

const orderId = '9b2f8f4e-6a39-4c55-9a43-3c8d8a1f0e21';
const order = {
  ownerUid: 'firebase-uid',
  holderName: 'Maria Silva',
  email: 'maria@example.com',
  projectId: 'a834e161-c18c-48f6-bc36-091a7c359231',
  projectSlug: 'projeto-de-teste',
  projectName: 'Projeto de Teste',
  municipality: 'Teodoro Sampaio',
  state: 'SP',
  quantityTonnes: 4.8,
  trees: 32,
  mode: 'percentage',
  percentage: 100,
  pricePerTreeCents: 3000,
  totalCents: 96000,
  currency: 'brl',
  status: 'pending',
  stripeSessionId: 'cs_test_123',
  certificateId: null,
  createdAt: Timestamp.fromMillis(1793977200000),
  expiresAt: Timestamp.fromMillis(1794063600000),
};
const session = {
  id: 'cs_test_123',
  status: 'complete',
  payment_status: 'paid',
  amount_total: 96000,
  currency: 'brl',
  metadata: { orderId },
};

const outcome = (orderChanges = {}, sessionChanges = {}, failed = false) =>
  sessionOutcome({ ...order, ...orderChanges }, orderId, { ...session, ...sessionChanges }, failed);

test('a paid session of the right amount pays a pending or processing order', () => {
  assert.equal(outcome(), 'paid');
  assert.equal(outcome({ status: 'processing' }), 'paid');
});

test('a completed but unpaid session (Pix) is processing until it settles or fails', () => {
  assert.equal(outcome({}, { payment_status: 'unpaid' }), 'processing');
  assert.equal(outcome({ status: 'processing' }, { payment_status: 'unpaid' }), 'ignore');
  assert.equal(outcome({ status: 'processing' }, { payment_status: 'unpaid' }, true), 'failed');
});

test('an open session changes nothing and an expired one expires the order', () => {
  assert.equal(outcome({}, { status: 'open', payment_status: 'unpaid' }), 'ignore');
  assert.equal(outcome({}, { status: 'expired', payment_status: 'unpaid' }), 'expired');
});

test('final orders are never changed again', () => {
  for (const status of ['paid', 'failed', 'expired']) {
    assert.equal(outcome({ status }), 'ignore', status);
    assert.equal(outcome({ status }, { status: 'expired' }), 'ignore', status);
  }
});

test('a session for another order, session, amount or currency is a mismatch', () => {
  assert.equal(
    outcome({}, { metadata: { orderId: 'c3b0a7a2-1d7e-4a51-8f43-0a6e9d2b7c11' } }),
    'mismatch',
  );
  assert.equal(outcome({}, { metadata: null }), 'mismatch');
  assert.equal(outcome({ stripeSessionId: 'cs_test_other' }), 'mismatch');
  assert.equal(outcome({ stripeSessionId: null }), 'mismatch');
  assert.equal(outcome({}, { amount_total: 100 }), 'mismatch');
  assert.equal(outcome({}, { currency: 'usd' }), 'mismatch');
});

test('session parameters come from the stored order only', () => {
  const params = sessionParams(orderId, order, 'https://nucarbon.com.br');
  assert.equal(params.ui_mode, 'embedded_page');
  assert.equal(params.mode, 'payment');
  assert.deepEqual(params.allowed_payment_method_types, ['card', 'pix']);
  assert.equal(params.client_reference_id, orderId);
  assert.deepEqual(params.metadata, { orderId });
  assert.equal(params.customer_email, 'maria@example.com');
  assert.equal(params.return_url, `https://nucarbon.com.br/checkout?pedido=${orderId}`);
  assert.equal(params.expires_at, undefined, 'retries must send identical parameters');
  const [item] = params.line_items;
  assert.equal(item.quantity, 1);
  assert.equal(item.price_data.currency, 'brl');
  assert.equal(item.price_data.unit_amount, 96000);
  assert.match(item.price_data.product_data.description, /32 árvores/);
  assert.deepEqual(sessionParams(orderId, order, 'https://nucarbon.com.br'), params);
  assert.equal(
    'customer_email' in sessionParams(orderId, { ...order, email: null }, 'https://x.test'),
    false,
  );
});

test('the order JSON exposes no owner, email or Stripe session', () => {
  const json = toOrder(orderId, order);
  assert.equal(json.id, orderId);
  assert.equal(json.createdAt, order.createdAt.toMillis());
  assert.equal(json.paidAt, null);
  for (const field of ['ownerUid', 'email', 'holderName', 'stripeSessionId']) {
    assert.equal(field in json, false, field);
  }
});

test('the latest supporters list keeps each account once, newest first, at most three', () => {
  const person = (key) => ({ key, photoUrl: `https://example.com/${key}.jpg`, initial: 'X' });
  let list = [];
  for (const key of ['a', 'b', 'c']) list = withSupporter(list, person(key));
  assert.deepEqual(
    list.map(({ key }) => key),
    ['c', 'b', 'a'],
  );
  assert.deepEqual(
    withSupporter(list, person('d')).map(({ key }) => key),
    ['d', 'c', 'b'],
  );
  assert.deepEqual(
    withSupporter(list, person('a')).map(({ key }) => key),
    ['a', 'c', 'b'],
    'a returning supporter moves up',
  );
});

test('an opted-out supporter leaves the avatars, and is never added to them', () => {
  const person = (key) => ({ key, photoUrl: `https://example.com/${key}.jpg`, initial: 'X' });
  const list = [person('c'), person('b'), person('a')];
  assert.deepEqual(
    withSupporter(list, person('b'), true).map(({ key }) => key),
    ['c', 'a'],
  );
  assert.deepEqual(
    withSupporter(list, person('d'), true).map(({ key }) => key),
    ['c', 'b', 'a'],
  );
});

test('only supporters with a photo fill the avatars', () => {
  const photo = (key) => ({ key, photoUrl: `https://example.com/${key}.jpg`, initial: 'X' });
  const noPhoto = (key) => ({ key, photoUrl: null, initial: 'X' });
  const list = [photo('c'), noPhoto('b'), photo('a')];
  assert.deepEqual(
    withSupporter(list, noPhoto('d')).map(({ key }) => key),
    ['c', 'a'],
    'not added, and legacy photoless entries are dropped',
  );
  assert.deepEqual(
    withSupporter(list, noPhoto('c')).map(({ key }) => key),
    ['a'],
    'a supporter who lost their photo leaves',
  );
});
