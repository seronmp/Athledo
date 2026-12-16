import { admin, authUser, corsHeaders, stripe } from "../_shared/common.ts";
import { createLinkHandler } from "./handler.ts";

const secret = Deno.env.get("STRIPE_SECRET_KEY") ?? "";

Deno.serve(createLinkHandler({
  sandbox: /^(sk|rk)_test_/.test(secret),
  headers: corsHeaders,
  user: authUser,
  async accountForAdmin(code, user) {
    const { data, error } = await admin.rpc("stripe_link_admin_context", {
      p_codice: code,
      p_utente: user,
    });
    if (error) throw error;
    return data.stripe_account_id;
  },
  async account(id) {
    const result = await stripe.accounts.retrieve(id);
    return { type: result.type ?? null, charges_enabled: result.charges_enabled === true };
  },
  async price(account, title, cents, key) {
    const result = await stripe.prices.create({
      currency: "eur",
      unit_amount: cents,
      product_data: { name: title },
    }, { stripeAccount: account, idempotencyKey: key });
    return result.id;
  },
  async link(account, price, key) {
    const result = await stripe.paymentLinks.create({
      line_items: [{ price, quantity: 1 }],
      payment_method_types: ["card"],
    }, { stripeAccount: account, idempotencyKey: key });
    return { url: result.url, livemode: result.livemode };
  },
}));
