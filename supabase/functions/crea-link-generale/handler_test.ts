import { createLinkHandler, type LinkServices } from "./handler.ts";

const requestId = "75648f66-cfb5-47cb-b8de-10bf415617bb";
const body = {
  codice: "club",
  titolo: "Beitrag",
  centesimi: 2500,
  richiesta: requestId,
};

function request(data: unknown = body) {
  return new Request("https://example.test", { method: "POST", body: JSON.stringify(data) });
}

function assert(value: boolean, message: string) {
  if (!value) throw new Error(message);
}

function services(overrides: Partial<LinkServices> = {}): LinkServices {
  return {
    sandbox: true,
    headers: () => ({}),
    user: async () => "user-id",
    accountForAdmin: async () => "acct_123",
    account: async () => ({ type: "standard", charges_enabled: true }),
    price: async () => "price_123",
    link: async () => ({ url: "https://buy.stripe.com/test_123", livemode: false }),
    ...overrides,
  };
}

Deno.test("creates the fixed amount link on the connected account with retry keys", async () => {
  const calls: string[] = [];
  const handler = createLinkHandler(services({
    price: async (account, title, cents, key) => {
      calls.push(`price:${account}:${title}:${cents}:${key}`);
      return "price_123";
    },
    link: async (account, price, key) => {
      calls.push(`link:${account}:${price}:${key}`);
      return { url: "https://buy.stripe.com/test_123", livemode: false };
    },
  }));
  const response = await handler(request());
  assert(response.status === 200, "expected success");
  assert((await response.json()).url === "https://buy.stripe.com/test_123", "expected link");
  assert(calls[0] === `price:acct_123:Beitrag:2500:price-user-id-acct_123-${requestId}`, "price must use connected account");
  assert(calls[1] === `link:acct_123:price_123:link-user-id-acct_123-${requestId}`, "link must use connected account");
});

Deno.test("rejects invalid requests, missing authorization and non-standard accounts", async () => {
  let created = false;
  const create = () => { created = true; return Promise.resolve("price_123"); };
  const checks: [Partial<LinkServices>, unknown, number][] = [
    [{ sandbox: false }, body, 503],
    [{ user: async () => null }, body, 401],
    [{ accountForAdmin: async () => { throw { code: "42501" }; } }, body, 403],
    [{ accountForAdmin: async () => null }, body, 409],
    [{ account: async () => ({ type: "express", charges_enabled: true }) }, body, 409],
    [{}, { ...body, centesimi: 99 }, 400],
    [{}, { ...body, richiesta: "bad" }, 400],
  ];
  for (const [override, input, status] of checks) {
    const response = await createLinkHandler(services({ price: create, ...override }))(request(input));
    assert(response.status === status, `expected ${status}, received ${response.status}`);
  }
  assert(!created, "rejected requests must not create prices");
});

Deno.test("allows sandbox links when the connected account is not marked charge-enabled", async () => {
  const handler = createLinkHandler(services({
    account: async () => ({ type: "standard", charges_enabled: false }),
  }));
  const response = await handler(request());
  const result = await response.json();
  assert(response.status === 200, "sandbox link should be attempted");
  assert(result.charges_enabled === false, "account status must be returned to the user");
});

Deno.test("does not return a live-mode link", async () => {
  const handler = createLinkHandler(services({
    link: async () => ({ url: "https://buy.stripe.com/test_123", livemode: true }),
  }));
  const response = await handler(request());
  assert(response.status === 500, "live link must not be returned");
});
