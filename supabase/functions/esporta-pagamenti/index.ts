import { admin, authUser, corsHeaders, stripe } from "../_shared/common.ts";
import { createExportHandler } from "./handler.ts";

const secret = Deno.env.get("STRIPE_SECRET_KEY") ?? "";

Deno.serve(createExportHandler({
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
  async accountType(id) {
    return (await stripe.accounts.retrieve(id)).type ?? null;
  },
  async sessions(account, startingAfter) {
    const page = await stripe.checkout.sessions.list(
      { limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) },
      { stripeAccount: account },
    );
    return {
      has_more: page.has_more,
      data: page.data.map((session) => ({
        id: session.id,
        payment_link: typeof session.payment_link === "string" ? session.payment_link : session.payment_link?.id ?? null,
        payment_status: session.payment_status,
        created: session.created,
        amount_total: session.amount_total,
        currency: session.currency,
        customer_name: session.customer_details?.name ?? null,
        customer_email: session.customer_details?.email ?? null,
      })),
    };
  },
}));
