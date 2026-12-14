import { authUser, corsHeaders, internal, json, returnUrl, stripe, validCode } from "../_shared/common.ts";

// Crea la sessione Stripe Checkout per una quota dovuta. L'importo viene sempre dal database, mai dal browser.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const userId = await authUser(req);
  if (!userId) return json(req, { error: "auth" }, 401);

  let body: { codice?: unknown; dovuto_id?: unknown; ritorno?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "body" }, 400);
  }
  const dovutoId = Number(body.dovuto_id);
  const ritorno = returnUrl(body.ritorno);
  if (!validCode(body.codice) || !Number.isSafeInteger(dovutoId) || dovutoId <= 0 || !ritorno) {
    return json(req, { error: "dati" }, 400);
  }

  let dovuto: {
    titolo: string;
    importo_centesimi: number;
    atleta: string;
    stripe_account_id: string | null;
    attivo: boolean;
  };
  try {
    dovuto = await internal("checkout_dati", userId, { codice: body.codice, dovuto_id: dovutoId });
  } catch {
    return json(req, { error: "non disponibile" }, 404);
  }
  if (!dovuto.attivo || !dovuto.stripe_account_id) return json(req, { error: "pagamenti non attivi" }, 409);

  const success = new URL(ritorno.href);
  success.searchParams.set("pagamento", "ok");
  const cancel = new URL(ritorno.href);
  cancel.searchParams.set("pagamento", "annullato");

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: String(dovutoId),
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: dovuto.importo_centesimi,
          product_data: { name: `${dovuto.titolo} - ${dovuto.atleta}` },
        },
      }],
      // Il pagamento arriva sul conto Stripe dell'associazione, che lo accredita sul suo conto bancario.
      payment_intent_data: {
        transfer_data: { destination: dovuto.stripe_account_id },
        metadata: { dovuto_id: String(dovutoId) },
      },
      metadata: { dovuto_id: String(dovutoId), codice: body.codice },
      success_url: success.href,
      cancel_url: cancel.href,
    });
    await internal("salva_sessione", userId, { dovuto_id: dovutoId, session_id: session.id });
    return json(req, { url: session.url });
  } catch (error) {
    console.error("create-checkout fallito:", error);
    return json(req, { error: "stripe" }, 502);
  }
});
