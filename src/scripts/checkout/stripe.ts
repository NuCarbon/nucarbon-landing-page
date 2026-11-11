// Stripe.js for Embedded Checkout, loaded from js.stripe.com on first use (never bundled).
import { loadStripe, type Stripe } from '@stripe/stripe-js';

const publishableKey: string = import.meta.env.PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

let stripe: Promise<Stripe | null> | null = null;

export async function loadStripeClient(): Promise<Stripe> {
  if (!publishableKey || publishableKey.includes('REPLACE_ME')) {
    throw new Error('Stripe is not configured: set PUBLIC_STRIPE_PUBLISHABLE_KEY.');
  }
  stripe ??= loadStripe(publishableKey).catch((error: unknown) => {
    stripe = null;
    throw error;
  });
  const client = await stripe;
  if (!client) throw new Error('Stripe.js could not be loaded.');
  return client;
}
