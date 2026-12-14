import Stripe from "npm:stripe@17";
import { internal, stripe } from "../_shared/common.ts";

const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

// Unica fonte di verita per "pagato": la firma di Stripe viene verificata prima di toccare il database.
// Pubblicare con --no-verify-jwt, perche Stripe non invia un JWT Supabase.
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const signature = req.headers.get("stripe-signature");
  if (!signature || !secret) return new Response("signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(),
      signature,
      secret,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch {
    return new Response("signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const dovutoId = Number(session.metadata?.dovuto_id);
    if (session.payment_status === "paid" && Number.isSafeInteger(dovutoId) && session.amount_total !== null) {
      try {
        await internal("pagato_stripe", null, {
          dovuto_id: dovutoId,
          session_id: session.id,
          importo_centesimi: session.amount_total,
        });
      } catch (error) {
        console.error("pagato_stripe fallito:", error);
        return new Response("db", { status: 500 }); // Stripe riprova piu tardi
      }
    }
  }
  return new Response("ok", { status: 200 });
});
