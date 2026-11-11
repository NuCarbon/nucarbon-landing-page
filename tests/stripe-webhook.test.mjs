import assert from 'node:assert/strict';
import test from 'node:test';
import { route } from '../src/server/http.ts';
import { createStripeWebhookHandler } from '../src/server/stripe-webhook.ts';

const session = { id: 'cs_test_123', object: 'checkout.session' };
const event = (type) => ({ id: 'evt_1', type, data: { object: session } });

/** The webhook as deployed, with a verifier that accepts the signature "valid". */
function endpoint(type = 'checkout.session.completed') {
  const applied = [];
  const handler = route(
    {
      POST: createStripeWebhookHandler(
        async (payload, signature) => {
          if (signature !== 'valid') throw new Error('No signatures found');
          assert.equal(payload, '{"raw":true}', 'the exact body is verified');
          return event(type);
        },
        async (received, options) => {
          applied.push({ received, options });
        },
      ),
    },
    { auth: false, errorMessage: 'Unable to process Stripe event' },
  );
  return { handler, applied };
}

const request = (signature = 'valid', method = 'POST', body = '{"raw":true}') =>
  new Request('https://example.test/api/stripe-webhook', {
    method,
    headers: signature ? { 'stripe-signature': signature } : {},
    ...(method === 'POST' ? { body } : {}),
  });

test('only POST is allowed', async () => {
  const { handler } = endpoint();
  const response = await handler(request('valid', 'GET'), {});
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'POST');
});

test('missing or invalid signatures are rejected without applying anything', async () => {
  const { handler, applied } = endpoint();
  assert.equal((await handler(request(null), {})).status, 400);
  assert.equal((await handler(request('forged'), {})).status, 400);
  assert.equal(applied.length, 0);
});

test('oversized payloads are rejected', async () => {
  const { handler, applied } = endpoint();
  const response = await handler(request('valid', 'POST', 'x'.repeat(300 * 1024)), {});
  assert.equal(response.status, 413);
  assert.equal(applied.length, 0);
});

test('checkout session events are applied; async failures are flagged', async () => {
  for (const [type, paymentFailed] of [
    ['checkout.session.completed', false],
    ['checkout.session.async_payment_succeeded', false],
    ['checkout.session.async_payment_failed', true],
    ['checkout.session.expired', false],
  ]) {
    const { handler, applied } = endpoint(type);
    const response = await handler(request(), {});
    assert.equal(response.status, 200, type);
    assert.deepEqual(await response.json(), { received: true });
    assert.deepEqual(applied, [{ received: session, options: { paymentFailed } }], type);
  }
});

test('other events are acknowledged and ignored', async () => {
  const { handler, applied } = endpoint('payment_intent.succeeded');
  assert.equal((await handler(request(), {})).status, 200);
  assert.equal(applied.length, 0);
});
