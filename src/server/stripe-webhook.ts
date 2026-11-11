// POST /api/stripe-webhook: Stripe's Checkout Session events, authenticated by their signature
// instead of a Firebase token. Dependencies are injected so tests run without Stripe or Firestore.
import type { Handler } from './http.ts';
import { HttpError, json } from './http.ts';
import type { Stripe } from './stripe.ts';

/** Checkout Session events carry no line items, so they stay far below this. */
const MAX_EVENT_BYTES = 256 * 1024;

export type EventVerifier = (payload: string, signature: string) => Promise<Stripe.Event>;
export type SessionApplier = (
  session: Stripe.Checkout.Session,
  options: { paymentFailed: boolean },
) => Promise<unknown>;

const SESSION_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
]);

async function readRawBody(request: Request): Promise<string> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_EVENT_BYTES) throw new HttpError(413, 'Payload too large');
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_EVENT_BYTES) throw new HttpError(413, 'Payload too large');
  return body;
}

export function createStripeWebhookHandler(verify: EventVerifier, apply: SessionApplier): Handler {
  return async (request) => {
    const signature = request.headers.get('stripe-signature');
    if (!signature) throw new HttpError(400, 'Missing signature');
    // The signature covers the exact bytes, so the body must not be parsed before verifying.
    const payload = await readRawBody(request);

    let event: Stripe.Event;
    try {
      event = await verify(payload, signature);
    } catch {
      throw new HttpError(400, 'Invalid signature');
    }

    // Other event types (if the endpoint subscribes to them) are acknowledged and ignored.
    if (SESSION_EVENTS.has(event.type)) {
      await apply(event.data.object as Stripe.Checkout.Session, {
        paymentFailed: event.type === 'checkout.session.async_payment_failed',
      });
    }
    return json({ received: true });
  };
}
