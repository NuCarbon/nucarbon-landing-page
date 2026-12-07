// Stripe client and webhook secret, read from process.env on first use. STRIPE_LIVE_MODE=true
// (set only on Netlify's production context) requires a live key and the production Firebase
// project; everywhere else (local, deploy previews, branch deploys) must use a sandbox key and
// another project, so sandbox payments never issue certificates in the production database.
import Stripe from 'stripe';

const PRODUCTION_FIREBASE_PROJECT_ID = 'nucarbon-page';

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || secretKey.includes('REPLACE_ME')) {
    throw new Error('Stripe is not configured: set STRIPE_SECRET_KEY.');
  }
  const liveMode = process.env.STRIPE_LIVE_MODE === 'true';
  // Secret (sk_) and restricted (rk_) keys.
  if (/^[rs]k_live_/.test(secretKey) !== liveMode) {
    throw new Error(
      liveMode
        ? 'STRIPE_LIVE_MODE=true requires a live Stripe key (sk_live_).'
        : 'Refusing a live Stripe key: set STRIPE_LIVE_MODE=true to accept payments.',
    );
  }
  if ((process.env.FIREBASE_PROJECT_ID === PRODUCTION_FIREBASE_PROJECT_ID) !== liveMode) {
    throw new Error(
      liveMode
        ? `STRIPE_LIVE_MODE=true requires the production Firebase project (${PRODUCTION_FIREBASE_PROJECT_ID}).`
        : `Refusing sandbox payments on the production Firebase project: use the preview project.`,
    );
  }
  // The SDK pins the API version it was generated for; upgrading the package upgrades it.
  client = new Stripe(secretKey, { maxNetworkRetries: 2, timeout: 10_000 });
  return client;
}

export function stripeWebhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || secret.includes('REPLACE_ME')) {
    throw new Error('Stripe webhooks are not configured: set STRIPE_WEBHOOK_SECRET.');
  }
  return secret;
}

export type { Stripe };
