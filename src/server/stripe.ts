// Stripe client and webhook secret, read from process.env on first use. The site runs on a
// Stripe sandbox for now: live keys are refused unless STRIPE_LIVE_MODE=true is set on purpose.
import Stripe from 'stripe';

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || secretKey.includes('REPLACE_ME')) {
    throw new Error('Stripe is not configured: set STRIPE_SECRET_KEY.');
  }
  if (secretKey.startsWith('sk_live_') && process.env.STRIPE_LIVE_MODE !== 'true') {
    throw new Error('Refusing a live Stripe key: set STRIPE_LIVE_MODE=true to accept payments.');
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
