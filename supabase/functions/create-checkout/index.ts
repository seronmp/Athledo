import { corsHeaders, json } from "../_shared/common.ts";

// Blocca la creazione di nuovi destination charges durante la migrazione.
Deno.serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  return json(req, { error: "checkout_migration" }, 503);
});
