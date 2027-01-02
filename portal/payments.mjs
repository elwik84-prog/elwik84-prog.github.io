// Online payment through Stripe Checkout. Needs PIANO_STRIPE_KEY (a restricted key that can write Checkout
// Sessions). PIANO_PAY_PREVIEW=1 offers the choice without taking money (preview only). With neither, only
// payment in person is offered. Card details never reach this server.
export function createPayments(env = process.env, request = fetch) {
  const key = env.PIANO_STRIPE_KEY;
  if (!key) return env.PIANO_PAY_PREVIEW === '1' ? { preview: true } : null;
  const call = async (path, form) => {
    const r = await request('https://api.stripe.com/v1/' + path, { method: form ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + key, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      ...(form ? { body: new URLSearchParams(form).toString() } : {}) });
    if (!r.ok) throw new Error('Stripe answered ' + r.status);
    return r.json();
  };
  return {
    create: ({ id, amount, email, language, back }) => call('checkout/sessions', {
      mode: 'payment', customer_email: email, locale: language === 'pl' ? 'pl' : 'en-GB', success_url: back, cancel_url: back,
      'metadata[booking]': id, 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'gbp',
      'line_items[0][price_data][unit_amount]': String(amount),
      'line_items[0][price_data][product_data][name]': language === 'pl' ? 'Lekcje fortepianu' : 'Piano lessons'
    }),
    // The amount is checked too, so a session can only settle the booking it was made for.
    paid: async (session, amount) => {
      const s = await call('checkout/sessions/' + encodeURIComponent(session));
      return s.payment_status === 'paid' && s.amount_total === amount;
    },
    // What Stripe took from this payment, in pence. It is not returned when the payment is refunded.
    fee: async session => {
      const s = await call('checkout/sessions/' + encodeURIComponent(session) + '?expand[]=payment_intent.latest_charge.balance_transaction');
      return s.payment_intent?.latest_charge?.balance_transaction?.fee ?? null;
    }
  };
}
