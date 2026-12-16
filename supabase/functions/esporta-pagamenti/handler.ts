export interface LinkPayment {
  id: string;
  payment_link: string | null;
  payment_status: string;
  created: number;
  amount_total: number | null;
  currency: string | null;
  customer_name: string | null;
  customer_email: string | null;
}

export interface ExportServices {
  sandbox: boolean;
  headers(req: Request): Record<string, string>;
  user(req: Request): Promise<string | null>;
  accountForAdmin(code: string, user: string): Promise<string | null>;
  accountType(id: string): Promise<string | null>;
  sessions(account: string, startingAfter?: string): Promise<{ data: LinkPayment[]; has_more: boolean }>;
}

export function createExportHandler(services: ExportServices) {
  return async (req: Request): Promise<Response> => {
    const headers = { ...services.headers(req), "Content-Type": "application/json", "Cache-Control": "no-store" };
    const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });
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
      if (!body || typeof body !== "object" || Array.isArray(body) ||
        !("codice" in body) || typeof body.codice !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.codice)) {
        return reply(400, { error: "data" });
      }

      let account: string | null;
      try {
        account = await services.accountForAdmin(body.codice, user);
      } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "42501") {
          return reply(403, { error: "forbidden" });
        }
        throw error;
      }
      if (!account) return reply(409, { error: "account_missing" });
      if (await services.accountType(account) !== "standard") return reply(409, { error: "account_type" });

      const payments: LinkPayment[] = [];
      let startingAfter: string | undefined;
      while (true) {
        const page = await services.sessions(account, startingAfter);
        for (const session of page.data) {
          if (session.payment_link && session.payment_status === "paid") {
            if (!Number.isSafeInteger(session.amount_total) || session.amount_total === null ||
              session.amount_total < 0 || !session.currency || !Number.isFinite(session.created)) {
              throw new Error("Invalid paid Stripe session");
            }
            payments.push(session);
          }
        }
        if (!page.has_more) break;
        const last = page.data.at(-1)?.id;
        if (!last || last === startingAfter) throw new Error("Invalid Stripe pagination");
        startingAfter = last;
      }
      return reply(200, { payments });
    } catch (error) {
      console.error("Payment link export failed:", error);
      return reply(500, { error: "failed" });
    }
  };
}
