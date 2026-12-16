import { createExportHandler, type ExportServices, type LinkPayment } from "./handler.ts";

function assert(value: boolean, message: string) {
  if (!value) throw new Error(message);
}

function session(id: string, overrides: Partial<LinkPayment> = {}): LinkPayment {
  return {
    id, payment_link: "plink_1", payment_status: "paid", created: 100,
    amount_total: 5000, currency: "eur", customer_name: null, customer_email: null, ...overrides,
  };
}

function services(overrides: Partial<ExportServices> = {}): ExportServices {
  return {
    sandbox: true, headers: () => ({}), user: async () => "admin",
    accountForAdmin: async () => "acct_1", accountType: async () => "standard",
    sessions: async () => ({ data: [], has_more: false }),
    ...overrides,
  };
}

function request() {
  return new Request("https://example.test", { method: "POST", body: JSON.stringify({ codice: "club" }) });
}

Deno.test("exports only paid payment-link sessions across all pages", async () => {
  const cursors: (string | undefined)[] = [];
  const handler = createExportHandler(services({
    sessions: async (account, cursor) => {
      assert(account === "acct_1", "expected the authorized account");
      cursors.push(cursor);
      return cursor
        ? { data: [session("four")], has_more: false }
        : { data: [session("one"), session("two", { payment_status: "unpaid" }), session("three", { payment_link: null })], has_more: true };
    },
  }));
  const response = await handler(request());
  const result = await response.json();
  assert(response.status === 200, "expected success");
  assert(response.headers.get("cache-control") === "no-store", "must not cache payment data");
  assert(cursors.length === 2 && cursors[0] === undefined && cursors[1] === "three", "must follow the cursor");
  assert(result.payments.map((item: LinkPayment) => item.id).join(",") === "one,four", "must filter sessions");
});

Deno.test("rejects unauthenticated, unauthorized and unconfigured requests", async () => {
  const cases: [Partial<ExportServices>, number][] = [
    [{ sandbox: false }, 503],
    [{ user: async () => null }, 401],
    [{ accountForAdmin: async () => { throw { code: "42501" }; } }, 403],
    [{ accountForAdmin: async () => null }, 409],
    [{ accountType: async () => "express" }, 409],
  ];
  for (const [override, expected] of cases) {
    const handler = createExportHandler(services({
      sessions: () => { throw new Error("Must not fetch payment data"); },
      ...override,
    }));
    assert((await handler(request())).status === expected, `expected ${expected}`);
  }
});

Deno.test("does not return a partial result when a later page fails", async () => {
  const handler = createExportHandler(services({
    sessions: async (_account, cursor) => {
      if (cursor) throw new Error("Stripe unavailable");
      return { data: [session("one")], has_more: true };
    },
  }));
  const response = await handler(request());
  const result = await response.json();
  assert(response.status === 500 && result.error === "failed", "must not return a partial result");
});
