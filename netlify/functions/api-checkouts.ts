import type { Config } from '@netlify/functions';
import { createCheckout, getOrder, parseCheckoutRequest } from '../../src/server/checkout';
import { HttpError, json, readJsonBody, route } from '../../src/server/http';

export default route(
  {
    // GET ?id=… reads an order, settling it against Stripe while it awaits payment.
    GET: async (request, _context, user) => {
      const id = new URL(request.url).searchParams.get('id');
      if (!id) throw new HttpError(400, 'Order ID required');
      return json({ order: await getOrder(user.uid, id) });
    },
    // POST creates (or resumes) an order from a CheckoutRequest and its Stripe Checkout Session.
    POST: async (request, _context, user) => {
      const checkout = parseCheckoutRequest(await readJsonBody(request));
      // Stripe returns the customer to this origin, so previews and localhost work too.
      const origin = new URL(request.url).origin;
      return json(await createCheckout(user, checkout, origin));
    },
  },
  { auth: true, errorMessage: 'Unable to process checkout' },
);

export const config: Config = { path: '/api/checkouts' };
