// /checkout: turns the project page's selection into an order, mounts Stripe Embedded Checkout
// and, when Stripe returns the customer to /checkout?pedido=<id>, follows the order until the
// certificate is issued.
import { certificatePath, certificatePdfPath } from '../../lib/certificates';
import { formatCo2e, formatMoney, formatTrees } from '../../lib/format';
import { projectPath } from '../../lib/projects';
import type {
  CheckoutRequest,
  CheckoutSessionResponse,
  Order,
  OrderResponse,
} from '../../types/app';
import { ApiError, getJson, postJson } from '../api';
import { currentUser } from '../auth';
import { requireElement, setText } from '../dom';
import {
  clearCheckoutState,
  readCheckoutIntent,
  readCheckoutOrderId,
  saveCheckoutOrderId,
} from './storage';
import { loadStripeClient } from './stripe';

const messages = {
  expired: 'Esta seleção expirou. Escolha o projeto novamente.',
  notFound: 'Não encontramos esta contribuição. Escolha o projeto novamente.',
  noSelection: 'Nenhuma seleção ativa. Escolha um projeto para contribuir.',
  load: 'Não foi possível carregar sua contribuição. Tente novamente.',
  payment: 'Não foi possível abrir o pagamento. Recarregue a página para tentar novamente.',
  failed:
    'O pagamento não foi concluído e nada foi cobrado. Escolha o projeto para tentar de novo.',
  footprint: 'Calcule sua pegada antes de escolher uma porcentagem dela.',
  minimum: 'O valor está abaixo do mínimo para pagamento. Escolha uma quantidade maior.',
  slow: 'A confirmação está demorando. Você pode fechar esta página: o certificado aparecerá no seu painel assim que o pagamento for confirmado.',
};

/** Polling after Stripe's redirect: quick at first, then slower, for about four minutes. */
const POLL_DELAYS_MS = [...Array<number>(10).fill(2000), ...Array<number>(22).fill(10_000)];

const orderPath = (id: string) => `/api/checkouts?id=${encodeURIComponent(id)}`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function errorMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof ApiError)) return fallback;
  switch (cause.status) {
    case 401:
      return cause.message;
    case 404:
      return messages.notFound;
    case 410:
      return messages.expired;
    case 400:
      if (cause.code === 'Saved footprint required') return messages.footprint;
      return cause.code === 'Amount below minimum' ? messages.minimum : fallback;
    default:
      return fallback;
  }
}

export async function initializeCheckoutPage(root: HTMLElement): Promise<void> {
  // AppLayout already sends signed-out visitors to /entrar.
  if (!(await currentUser())) return;

  const status = requireElement(root, '[data-checkout-status]');
  const error = requireElement(root, '[data-checkout-error]');
  const orderBlock = requireElement(root, '[data-checkout-order]');
  const payment = requireElement(root, '[data-checkout-payment]');
  const processing = requireElement(root, '[data-checkout-processing]');
  const success = requireElement(root, '[data-checkout-success]');
  const back = requireElement<HTMLAnchorElement>(root, '[data-checkout-back]');

  function showStatus(message: string): void {
    status.textContent = message;
    status.hidden = false;
  }

  function showError(message: string): void {
    status.hidden = true;
    error.textContent = message;
    error.hidden = false;
  }

  function renderSummary(order: Order): void {
    setText(root, '[data-order-project]', order.projectName);
    setText(root, '[data-order-quantity]', formatCo2e(order.quantityTonnes));
    setText(root, '[data-order-trees]', formatTrees(order.trees));
    setText(root, '[data-order-price]', formatMoney(order.pricePerTreeCents));
    setText(root, '[data-order-total]', formatMoney(order.totalCents));
    orderBlock.hidden = false;
    back.href = projectPath(order.projectSlug);
    back.textContent = 'Voltar ao projeto';
  }

  /** Renders a settled or settling order; returns true once nothing more will change. */
  function renderOutcome(order: Order): boolean {
    renderSummary(order);
    status.hidden = true;
    processing.hidden = order.status !== 'processing';

    if (order.status === 'paid' && order.certificateId) {
      clearCheckoutState();
      payment.hidden = true;
      success.hidden = false;
      back.hidden = true;
      requireElement<HTMLAnchorElement>(success, '[data-certificate-link]').href = certificatePath(
        order.certificateId,
      );
      requireElement<HTMLAnchorElement>(success, '[data-certificate-pdf]').href =
        certificatePdfPath(order.certificateId);
      return true;
    }
    if (order.status === 'failed' || order.status === 'expired') {
      clearCheckoutState();
      showError(order.status === 'failed' ? messages.failed : messages.expired);
      return true;
    }
    return false;
  }

  async function mountPayment(clientSecret: string): Promise<void> {
    try {
      const stripe = await loadStripeClient();
      const checkout = await stripe.createEmbeddedCheckoutPage({ clientSecret });
      payment.hidden = false;
      status.hidden = true;
      checkout.mount(payment);
    } catch (cause) {
      console.error(cause);
      showError(messages.payment);
    }
  }

  /** After Stripe's redirect: the webhook (or the API's reconciliation) settles the order. */
  async function followOrder(id: string): Promise<void> {
    showStatus('Confirmando seu pagamento…');
    for (const delay of [0, ...POLL_DELAYS_MS]) {
      await wait(delay);
      try {
        const { order } = await getJson<OrderResponse>(orderPath(id));
        if (renderOutcome(order)) return;
        if (order.status === 'pending') showStatus('Confirmando seu pagamento…');
      } catch (cause) {
        // A 404 or a 401 (already retried with a fresh token) will not resolve itself.
        if (cause instanceof ApiError && (cause.status === 404 || cause.status === 401)) {
          showError(errorMessage(cause, messages.notFound));
          return;
        }
      }
    }
    processing.hidden = true;
    showStatus(messages.slow);
  }

  /**
   * Creates the order and its Checkout Session. The intent's key makes this idempotent, so a
   * reload gets the same order and the same open session back.
   */
  async function startCheckout(): Promise<void> {
    const intent = readCheckoutIntent();
    if (!intent) {
      // The selection expired after an order was created: show where that order stands.
      const orderId = readCheckoutOrderId();
      if (!orderId) return showError(messages.noSelection);
      const { order } = await getJson<OrderResponse>(orderPath(orderId));
      if (!renderOutcome(order)) {
        if (order.status === 'processing') void followOrder(order.id);
        else showError(messages.expired);
      }
      return;
    }

    const { key, slug, mode, percentage, trees, hideSupporter } = intent;
    const request: CheckoutRequest = { key, slug, mode, percentage, trees, hideSupporter };
    const { order, clientSecret } = await postJson<CheckoutSessionResponse>(
      '/api/checkouts',
      request,
    );
    saveCheckoutOrderId(order.id);
    if (renderOutcome(order)) return;
    if (clientSecret) await mountPayment(clientSecret);
    else void followOrder(order.id);
  }

  const returnedOrder = new URLSearchParams(location.search).get('pedido');
  try {
    if (returnedOrder) await followOrder(returnedOrder);
    else await startCheckout();
  } catch (cause) {
    showError(errorMessage(cause, messages.load));
  }
}
