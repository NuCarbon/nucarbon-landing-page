import assert from 'node:assert/strict';
import test from 'node:test';
import { stripe } from '../src/server/stripe.ts';

const PRODUCTION = 'nucarbon-page';
const PREVIEW = 'nucarbon-preview';

function withEnv({ key, live, project }, run) {
  const saved = { ...process.env };
  process.env.STRIPE_SECRET_KEY = key;
  process.env.FIREBASE_PROJECT_ID = project;
  if (live === undefined) delete process.env.STRIPE_LIVE_MODE;
  else process.env.STRIPE_LIVE_MODE = live;
  try {
    run();
  } finally {
    process.env = saved;
  }
}

test('live keys, STRIPE_LIVE_MODE and the production project go together', () => {
  const refused = [
    [{ key: 'sk_live_abc', project: PRODUCTION }, /Refusing a live Stripe key/],
    [{ key: 'rk_live_abc', live: 'false', project: PRODUCTION }, /Refusing a live Stripe key/],
    [{ key: 'sk_test_abc', live: 'true', project: PRODUCTION }, /requires a live Stripe key/],
    [{ key: 'sk_live_abc', live: 'true', project: PREVIEW }, /requires the production Firebase/],
    [{ key: 'sk_test_abc', project: PRODUCTION }, /Refusing sandbox payments/],
    [{ key: 'REPLACE_ME', live: 'true', project: PRODUCTION }, /not configured/],
  ];
  for (const [env, message] of refused) withEnv(env, () => assert.throws(stripe, message));
  // Last: a success caches the client.
  withEnv({ key: 'sk_test_abc', project: PREVIEW }, () => assert.ok(stripe()));
});
