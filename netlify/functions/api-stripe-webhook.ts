import type { Config } from '@netlify/functions';
import { applySessionUpdate } from '../../src/server/checkout';
import { route } from '../../src/server/http';
import { stripe, stripeWebhookSecret } from '../../src/server/stripe';
import { createStripeWebhookHandler } from '../../src/server/stripe-webhook';

// A failure to apply an event is a 500, so Stripe retries it; applying is idempotent.
export default route(
  {
    POST: createStripeWebhookHandler(
      (payload, signature) =>
        stripe().webhooks.constructEventAsync(payload, signature, stripeWebhookSecret()),
      (session, options) => applySessionUpdate(session, options),
    ),
  },
  { auth: false, errorMessage: 'Unable to process Stripe event' },
);

export const config: Config = { path: '/api/stripe-webhook' };
