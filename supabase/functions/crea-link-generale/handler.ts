export interface LinkServices {
  sandbox: boolean;
  headers(req: Request): Record<string, string>;
  user(req: Request): Promise<string | null>;
  accountForAdmin(code: string, user: string): Promise<string | null>;
  account(id: string): Promise<{ type: string | null; charges_enabled: boolean }>;
  price(account: string, title: string, cents: number, key: string): Promise<string>;
  link(account: string, price: string, key: string): Promise<{ url: string; livemode: boolean }>;
}

export function createLinkHandler(services: LinkServices) {
  return async (req: Request): Promise<Response> => {
    const headers = { ...services.headers(req), "Content-Type": "application/json" };
    const reply = (status: number, data: object) =>
      new Response(JSON.stringify(data), { status, headers });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "method" });
    if (!services.sandbox) return reply(503, { error: "sandbox_required" });

    try {
      const user = await services.user(req);
      if (!user) return reply(401, { error: "auth" });

      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return reply(400, { error: "body" });
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return reply(400, { error: "body" });
      }
      const { codice, titolo, centesimi, richiesta } = body as Record<string, unknown>;
      if (
        typeof codice !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(codice) ||
        typeof titolo !== "string" || titolo.trim().length < 1 || titolo.trim().length > 150 ||
        typeof centesimi !== "number" || !Number.isSafeInteger(centesimi) ||
        centesimi < 100 || centesimi > 1000000 ||
        typeof richiesta !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(richiesta)
      ) return reply(400, { error: "data" });

      let accountId: string | null;
      try {
        accountId = await services.accountForAdmin(codice, user);
      } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "42501") {
          return reply(403, { error: "forbidden" });
        }
        throw error;
      }
      if (!accountId) return reply(409, { error: "account_missing" });
      const account = await services.account(accountId);
      if (account.type !== "standard") return reply(409, { error: "account_type" });

      const key = `${user}-${accountId}-${richiesta}`;
      const price = await services.price(accountId, titolo.trim(), centesimi, `price-${key}`);
      const link = await services.link(accountId, price, `link-${key}`);
      const url = new URL(link.url);
      if (link.livemode || url.protocol !== "https:" || url.hostname !== "buy.stripe.com") {
        throw new Error("Invalid Stripe sandbox link");
      }
      return reply(200, { url: link.url, charges_enabled: account.charges_enabled });
    } catch (error) {
      console.error("Creazione link Stripe fallita:", error);
      return reply(500, { error: "failed" });
    }
  };
}
