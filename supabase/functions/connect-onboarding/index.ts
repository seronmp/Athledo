import { authUser, corsHeaders, internal, json, returnUrl, stripe, validCode } from "../_shared/common.ts";

// Collega l'associazione a Stripe Connect (account Express) e restituisce stato o link.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  const userId = await authUser(req);
  if (!userId) return json(req, { error: "auth" }, 401);

  let body: { codice?: unknown; azione?: unknown; ritorno?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "body" }, 400);
  }
  if (!validCode(body.codice)) return json(req, { error: "codice" }, 400);

  let info: { stripe_account_id: string | null; nome: string };
  try {
    info = await internal("admin_account", userId, { codice: body.codice });
  } catch {
    return json(req, { error: "forbidden" }, 403);
  }

  try {
    if (body.azione === "stato") {
      if (!info.stripe_account_id) return json(req, { collegato: false, attivo: false });
      const account = await stripe.accounts.retrieve(info.stripe_account_id);
      const attivo = account.capabilities?.transfers === "active" && account.payouts_enabled === true;
      await internal("aggiorna_attivo", userId, { codice: body.codice, attivo });
      return json(req, { collegato: true, attivo });
    }

    if (body.azione === "collega") {
      const ritorno = returnUrl(body.ritorno);
      if (!ritorno) return json(req, { error: "ritorno" }, 400);
      let accountId = info.stripe_account_id;
      if (!accountId) {
        const account = await stripe.accounts.create({
          type: "express",
          country: "IT",
          capabilities: { transfers: { requested: true } },
          business_profile: { name: info.nome },
          metadata: { codice: body.codice },
        });
        accountId = account.id;
        await internal("salva_account", userId, { codice: body.codice, stripe_account_id: accountId });
      }
      const link = await stripe.accountLinks.create({
        account: accountId,
        type: "account_onboarding",
        refresh_url: ritorno.href,
        return_url: ritorno.href,
      });
      return json(req, { url: link.url });
    }

    if (body.azione === "pannello") {
      if (!info.stripe_account_id) return json(req, { error: "non collegato" }, 409);
      const link = await stripe.accounts.createLoginLink(info.stripe_account_id);
      return json(req, { url: link.url });
    }
  } catch (error) {
    console.error("connect-onboarding fallito:", error);
    return json(req, { error: "stripe" }, 502);
  }
  return json(req, { error: "azione" }, 400);
});
