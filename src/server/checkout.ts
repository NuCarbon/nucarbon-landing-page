// Paid contributions: orders/{key} paid through Stripe Embedded Checkout, each issuing a
// certificates/{uuid} once Stripe reports the payment as settled.
//
// Orders and certificates are top-level (not under users/{uid}) and carry a nullable ownerUid so
// a later "pay first, sign in after" flow can attach them to an account. Today every order has an
// owner: /api/checkouts requires sign-in.
import { randomUUID } from 'node:crypto';
import { purgeCache } from '@netlify/functions';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { certificateValidUntil } from '../lib/certificates.ts';
import {
  CONTRIBUTION_PERCENTAGES,
  PRICE_PER_TREE_CENTS,
  calculateAmount,
  isValidTrees,
  type AmountInput,
  type ContributionPercentage,
} from '../lib/checkout/amount.ts';
import { formatCo2e, formatTrees } from '../lib/format.ts';
import { PROJECTS_CACHE_TAG } from '../lib/projects.ts';
import type {
  CheckoutRequest,
  CheckoutSessionResponse,
  Order,
  OrderStatus,
  UUID,
} from '../types/app';
import { db } from './firebase.ts';
import { HttpError } from './http.ts';
import { isSlug, isUuid } from './ids.ts';
import { readProjectBySlug, readUser } from './repository.ts';
import type { CertificateDocument, SupporterDocument } from './schema.ts';
import { isRecord } from './schema.ts';
import { stripe, type Stripe } from './stripe.ts';

/** A pending order without a Stripe session can be paid for this long. */
const ORDER_TTL_MS = 24 * 60 * 60 * 1000;
const CURRENCY = 'brl';
/** Shown on the certificate when neither the account nor Stripe has a name. */
const FALLBACK_HOLDER_NAME = 'Apoiador Nucarbon';

interface OrderDocument {
  ownerUid: string | null;
  holderName: string;
  email: string | null;
  projectId: UUID;
  projectSlug: string;
  projectName: string;
  municipality: string;
  state: string;
  quantityTonnes: number;
  trees: number;
  mode: Order['mode'];
  percentage: ContributionPercentage | null;
  pricePerTreeCents: number;
  totalCents: number;
  currency: typeof CURRENCY;
  status: OrderStatus;
  stripeSessionId: string | null;
  certificateId: UUID | null;
  /** The buyer's Google photo, shown among the project's supporters. Absent on older orders. */
  photoUrl?: string | null;
  /** The buyer opted out of the supporters' avatars. Absent (shown) on older orders. */
  hideSupporter?: boolean;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  paidAt?: Timestamp;
}

type ValidCheckoutRequest = CheckoutRequest & { hideSupporter: boolean } & (
    { mode: 'manual'; trees: number } | { mode: 'percentage'; percentage: ContributionPercentage }
  );

const orderRef = (id: string) => db().collection('orders').doc(id);
const certificateRef = (id: string) => db().collection('certificates').doc(id);

const isContributionPercentage = (value: unknown): value is ContributionPercentage =>
  (CONTRIBUTION_PERCENTAGES as readonly unknown[]).includes(value);

/** Validates a POST /api/checkouts body. Unknown fields (e.g. the client's createdAt) are ignored. */
export function parseCheckoutRequest(body: unknown): ValidCheckoutRequest {
  if (!isRecord(body) || !isUuid(body.key) || !isSlug(body.slug)) {
    throw new HttpError(400, 'Invalid checkout');
  }
  const key = body.key;
  const slug = body.slug;
  if (body.hideSupporter !== undefined && typeof body.hideSupporter !== 'boolean') {
    throw new HttpError(400, 'Invalid checkout');
  }
  const hideSupporter = body.hideSupporter ?? false;

  if (body.mode === 'percentage') {
    if (!isContributionPercentage(body.percentage)) throw new HttpError(400, 'Invalid percentage');
    return { key, slug, hideSupporter, mode: 'percentage', percentage: body.percentage };
  }
  if (body.mode === 'manual') {
    if (typeof body.trees !== 'number' || !isValidTrees(body.trees)) {
      throw new HttpError(400, 'Invalid quantity');
    }
    return { key, slug, hideSupporter, mode: 'manual', trees: body.trees };
  }
  throw new HttpError(400, 'Invalid checkout');
}

export function toOrder(id: string, order: OrderDocument): Order {
  return {
    id: id as UUID,
    projectId: order.projectId,
    projectSlug: order.projectSlug,
    projectName: order.projectName,
    quantityTonnes: order.quantityTonnes,
    trees: order.trees,
    mode: order.mode,
    percentage: order.percentage,
    pricePerTreeCents: order.pricePerTreeCents,
    totalCents: order.totalCents,
    status: order.status,
    createdAt: order.createdAt.toMillis(),
    expiresAt: order.expiresAt.toMillis(),
    paidAt: order.paidAt?.toMillis() ?? null,
    certificateId: order.certificateId,
  };
}

/** The server resolves the saved footprint; the client only picks an option. */
async function resolveAmount(uid: string, request: ValidCheckoutRequest) {
  let input: AmountInput;
  if (request.mode === 'manual') {
    input = { mode: 'manual', trees: request.trees };
  } else {
    const { footprint } = await readUser(uid);
    if (!footprint) throw new HttpError(400, 'Saved footprint required');
    input = {
      mode: 'percentage',
      percentage: request.percentage,
      annualFootprint: footprint.annualEmissionsTonnes,
    };
  }

  try {
    return calculateAmount(input);
  } catch {
    throw new HttpError(400, 'Invalid quantity');
  }
}

/** Reads an order of `uid`; another account's order is reported as missing. */
async function readOwnOrder(uid: string, id: string): Promise<OrderDocument> {
  if (!isUuid(id)) throw new HttpError(404, 'Order not found');
  const snapshot = await orderRef(id).get();
  const order = snapshot.data() as OrderDocument | undefined;
  if (!order || order.ownerUid !== uid) throw new HttpError(404, 'Order not found');
  return order;
}

/** Idempotent: the client-generated key becomes the order ID, so retries return the same order. */
async function createOrder(user: DecodedIdToken, request: ValidCheckoutRequest) {
  const ref = orderRef(request.key);
  // A retry must return the original order even if the project or footprint changed since.
  const existing = await ref.get();
  if (existing.exists) return readOwnOrder(user.uid, request.key);

  const project = await readProjectBySlug(request.slug);
  if (!project) throw new HttpError(404, 'Project not found');
  const amount = await resolveAmount(user.uid, request);

  const now = Date.now();
  const order: OrderDocument = {
    ownerUid: user.uid,
    holderName: typeof user.name === 'string' ? user.name.trim() : '',
    // Only HTTPS photos: the project document is validated on every read.
    // Not even stored when the buyer opts out of the supporters' avatars.
    photoUrl:
      !request.hideSupporter &&
      typeof user.picture === 'string' &&
      /^https:\/\/\S+$/.test(user.picture)
        ? user.picture
        : null,
    hideSupporter: request.hideSupporter,
    email: user.email ?? null,
    projectId: project.id,
    projectSlug: project.slug,
    projectName: project.name,
    municipality: project.municipality,
    state: project.state,
    quantityTonnes: amount.quantityTonnes,
    trees: amount.trees,
    mode: request.mode,
    percentage: request.mode === 'percentage' ? request.percentage : null,
    pricePerTreeCents: PRICE_PER_TREE_CENTS,
    totalCents: amount.totalCents,
    currency: CURRENCY,
    status: 'pending',
    stripeSessionId: null,
    certificateId: null,
    createdAt: Timestamp.fromMillis(now),
    expiresAt: Timestamp.fromMillis(now + ORDER_TTL_MS),
  };
  const stored = await db().runTransaction(async (transaction) => {
    const current = await transaction.get(ref);
    if (current.exists) return current.data() as OrderDocument;
    transaction.create(ref, order);
    return order;
  });
  if (stored.ownerUid !== user.uid) throw new HttpError(404, 'Order not found');
  return stored;
}

/**
 * Session parameters derive only from the stored order, so a retry with the same Stripe
 * idempotency key sends identical parameters. Stripe's default 24 h expiry applies.
 */
export function sessionParams(
  orderId: string,
  order: OrderDocument,
  origin: string,
): Stripe.Checkout.SessionCreateParams {
  return {
    ui_mode: 'embedded_page',
    mode: 'payment',
    allowed_payment_method_types: ['card', 'pix'],
    locale: 'pt-BR',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: order.totalCents,
          product_data: {
            name: `Apoio ao projeto ${order.projectName}`,
            description: `${formatCo2e(order.quantityTonnes)} · ${formatTrees(order.trees)} por 12 meses`,
          },
        },
      },
    ],
    client_reference_id: orderId,
    metadata: { orderId },
    payment_intent_data: { metadata: { orderId } },
    ...(order.email ? { customer_email: order.email } : {}),
    return_url: `${origin}/checkout?pedido=${encodeURIComponent(orderId)}`,
  };
}

/**
 * Creates (or resumes) the order and its Stripe Checkout Session. `clientSecret` is null when the
 * order no longer needs a payment form (already paid or awaiting a Pix settlement).
 */
export async function createCheckout(
  user: DecodedIdToken,
  request: ValidCheckoutRequest,
  origin: string,
): Promise<CheckoutSessionResponse> {
  const id = request.key;
  let order = await createOrder(user, request);

  if (order.stripeSessionId) {
    const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === 'open' && session.client_secret) {
      return { order: toOrder(id, order), clientSecret: session.client_secret };
    }
    order = (await applySessionUpdate(session)) ?? order;
    if (order.status === 'expired') throw new HttpError(410, 'Checkout expired');
    return { order: toOrder(id, order), clientSecret: null };
  }

  if (order.status !== 'pending') return { order: toOrder(id, order), clientSecret: null };
  if (order.expiresAt.toMillis() <= Date.now()) throw new HttpError(410, 'Checkout expired');

  const session = await stripe().checkout.sessions.create(sessionParams(id, order, origin), {
    idempotencyKey: `checkout-session-${id}`,
  });
  if (!session.client_secret) throw new Error(`Checkout session ${session.id} has no secret`);

  const expiresAt = Timestamp.fromMillis(session.expires_at * 1000);
  await db().runTransaction(async (transaction) => {
    const current = (await transaction.get(orderRef(id))).data() as OrderDocument;
    // A concurrent retry got the same session from the idempotency key.
    if (current.stripeSessionId === null) {
      transaction.update(orderRef(id), { stripeSessionId: session.id, expiresAt });
    }
  });
  order = { ...order, stripeSessionId: session.id, expiresAt };
  return { order: toOrder(id, order), clientSecret: session.client_secret };
}

/**
 * Reads an order of `uid`. While it awaits payment, Stripe is asked for the session's state, so
 * the return page settles even if the webhook is late (or absent, in local development).
 */
export async function getOrder(uid: string, id: string): Promise<Order> {
  let order = await readOwnOrder(uid, id);
  if ((order.status === 'pending' || order.status === 'processing') && order.stripeSessionId) {
    try {
      const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
      order = (await applySessionUpdate(session)) ?? order;
    } catch (error) {
      console.error(`Unable to reconcile order ${id}`, error);
    }
  }
  return toOrder(id, order);
}

type SessionOutcome = 'paid' | 'processing' | 'failed' | 'expired' | 'ignore' | 'mismatch';

/** The subset of a Checkout Session that decides an order's state. */
type SessionState = Pick<
  Stripe.Checkout.Session,
  'id' | 'status' | 'payment_status' | 'amount_total' | 'currency' | 'metadata'
>;

/**
 * What a session update means for an order. Pure, so the payment rules are unit-tested.
 * `paymentFailed` comes from the checkout.session.async_payment_failed event: a failed Pix
 * leaves the session `complete` and `unpaid`, exactly like one still being paid.
 */
export function sessionOutcome(
  order: Pick<OrderDocument, 'status' | 'stripeSessionId' | 'totalCents' | 'currency'>,
  orderId: string,
  session: SessionState,
  paymentFailed = false,
): SessionOutcome {
  if (session.metadata?.orderId !== orderId || session.id !== order.stripeSessionId) {
    return 'mismatch';
  }
  // Paid, failed and expired are final.
  if (order.status !== 'pending' && order.status !== 'processing') return 'ignore';

  if (session.status === 'complete' && session.payment_status === 'paid') {
    return session.amount_total === order.totalCents && session.currency === order.currency
      ? 'paid'
      : 'mismatch';
  }
  if (paymentFailed) return 'failed';
  if (session.status === 'expired') return 'expired';
  if (session.status === 'complete' && order.status === 'pending') return 'processing';
  return 'ignore';
}

function holderName(order: OrderDocument, session: Stripe.Checkout.Session): string {
  const fromStripe = session.customer_details?.name?.trim();
  return order.holderName || fromStripe || FALLBACK_HOLDER_NAME;
}

/**
 * Applies a Checkout Session to its order in one transaction: a settled payment marks the order
 * paid and issues its certificate. Safe to call any number of times (webhook retries, the return
 * page's reconciliation). Returns the updated order, or null for a session of no known order.
 */
export async function applySessionUpdate(
  session: Stripe.Checkout.Session,
  { paymentFailed = false, now = Date.now() } = {},
): Promise<OrderDocument | null> {
  const orderId = session.metadata?.orderId;
  if (!isUuid(orderId)) return null;
  const ref = orderRef(orderId);
  let paidNow = false;

  const updated = await db().runTransaction<OrderDocument | null>(async (transaction) => {
    paidNow = false; // A retried transaction starts over.
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) return null;
    const order = snapshot.data() as OrderDocument;
    const outcome = sessionOutcome(order, orderId, session, paymentFailed);

    switch (outcome) {
      case 'mismatch':
        console.error(`Checkout session ${session.id} does not match order ${orderId}`);
        return order;
      case 'ignore':
        return order;
      case 'processing':
      case 'failed':
      case 'expired':
        transaction.update(ref, { status: outcome });
        return { ...order, status: outcome };
      case 'paid': {
        // Firestore transactions read before they write.
        const projectRef = db().collection('projects').doc(order.projectId);
        const project = await transaction.get(projectRef);
        // An account that already holds a certificate of this project is not a new participant.
        const returning =
          order.ownerUid !== null &&
          !(
            await transaction.get(
              db()
                .collection('certificates')
                .where('projectId', '==', order.projectId)
                .where('ownerUid', '==', order.ownerUid)
                .limit(1),
            )
          ).empty;
        const certificateId = randomUUID() as UUID;
        const paidAt = Timestamp.fromMillis(now);
        const certificate: CertificateDocument = {
          orderId: orderId as UUID,
          ownerUid: order.ownerUid,
          holderName: holderName(order, session),
          projectId: order.projectId,
          projectSlug: order.projectSlug,
          projectName: order.projectName,
          municipality: order.municipality,
          state: order.state,
          trees: order.trees,
          quantityTonnes: order.quantityTonnes,
          totalCents: order.totalCents,
          status: 'valid',
          issuedAt: paidAt,
          validUntil: Timestamp.fromMillis(certificateValidUntil(now)),
        };
        transaction.create(certificateRef(certificateId), certificate);
        transaction.update(ref, { status: 'paid', paidAt, certificateId });
        // Counts toward the project's goal and supporters. A deleted project must not block
        // the certificate.
        if (project.exists) {
          const current: unknown = project.get('recentSupporters');
          transaction.update(projectRef, {
            treesSupported: FieldValue.increment(order.trees),
            ...(returning ? {} : { participants: FieldValue.increment(1) }),
            recentSupporters: withSupporter(
              Array.isArray(current) ? current : [],
              {
                key: order.ownerUid ?? orderId,
                photoUrl: order.photoUrl ?? null,
                initial: certificate.holderName.trim().charAt(0).toLocaleUpperCase('pt-BR') || 'A',
              },
              order.hideSupporter === true,
            ),
          });
        }
        paidNow = true;
        return { ...order, status: 'paid', paidAt, certificateId };
      }
    }
  });
  if (paidNow) await purgeProjectPages();
  return updated;
}

/**
 * Puts `supporter` first in a project's latest-supporters list, once, keeping the newest 3 with a
 * photo. A `hidden` (opted-out) or photoless supporter is removed instead: their latest order wins.
 */
export function withSupporter(
  current: readonly SupporterDocument[],
  supporter: SupporterDocument,
  hidden = false,
): SupporterDocument[] {
  // Also drops photoless entries stored before only photos were kept.
  const others = current.filter(({ key, photoUrl }) => key !== supporter.key && photoUrl);
  return (hidden || !supporter.photoUrl ? others : [supporter, ...others]).slice(0, 3);
}

/** Drops cached project pages so a payment's mudas show there at once. Best effort. */
async function purgeProjectPages(): Promise<void> {
  // Only Netlify's runtime has the token, and a CDN to purge.
  if (!process.env.NETLIFY_PURGE_API_TOKEN) return;
  try {
    await purgeCache({ tags: [PROJECTS_CACHE_TAG] });
  } catch (error) {
    console.error('Unable to purge cached project pages', error);
  }
}
