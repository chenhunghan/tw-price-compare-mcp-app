/** What assistants meet: OAuth, the tool, and the same answers as from a person's own computer. */
import { connect } from "node:net";
import type { Client } from "@modelcontextprotocol/client";
import { describe, expect, test } from "vitest";
import { BIGGO, type FakeShops, good, goods, PCHOME, prod } from "../emulator/shops.ts";
import { call, computer } from "../support/computer.ts";
import { field, PIN, server } from "../support/server.ts";
import { NOW, onDisk, until } from "../support/setup.ts";

const X200 = { query: "範例牌 X200" };

const mcp = (origin: string, headers: Record<string, string> = {}) =>
  fetch(`${origin}/mcp`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });

describe("connecting", () => {
  test("nobody gets in without a token, and everyone hears where to get one", async () => {
    const at = await server();
    const res = await mcp(at.origin, { "X-Connected": "made-up" });
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata");
    const metadata = await (await fetch(`${at.origin}/.well-known/oauth-authorization-server`)).json();
    expect(metadata).toMatchObject({ registration_endpoint: `${at.origin}/register`, client_id_metadata_document_supported: true });
    const nothing = await at.get("/nothing");
    expect([nothing.status, await nothing.text()]).toEqual([404, "Not found"]);
    expect((await at.send("/no", {})).status).toBe(404);
    const guide = await at.get("/muse.md");
    expect(await guide.text()).toContain(`${at.origin}/mcp`);
    // Read as text, and never an old one
    expect(["Content-Type", "Cache-Control", "X-Content-Type-Options"].map((name) => guide.headers.get(name))).toEqual(["text/plain; charset=utf-8", "no-store", "nosniff"]);
  });

  test("another browser can't allow what this one was asked, and a second press connects nothing more", async () => {
    const at = await server();
    const app = await at.asking();
    const id = field(await (await at.get(app.page)).text(), "id");
    const cookies = new Map(at.cookies);
    at.cookies.clear();
    expect((await at.send("/authorize", { id, pin: PIN })).status).toBe(400);
    const answers = await Promise.all([1, 2].map(async () => (await at.get("/authorize", { method: "POST", body: new URLSearchParams({ id, pin: PIN }), headers: { Cookie: [...cookies].map((c) => c.join("=")).join("; ") } })).status));
    expect(answers.sort()).toEqual([200, 409]);
    await at.open();
    expect([...(await (await at.get("/settings?show=assistants")).text()).matchAll(/class="pick"/g)]).toHaveLength(1);
  });

  test("a disconnected assistant is out at once, also with tokens it still has", async () => {
    const at = await server();
    const app = await at.connect();
    expect((await mcp(at.origin, { Authorization: `Bearer ${app.access_token}` })).status).toBe(200);
    await at.open();
    const id = /app=([^"]+)"/.exec(await (await at.get("/settings?show=assistants")).text())![1]!;
    await at.send("/settings", { action: "disconnect", app: id });
    expect((await mcp(at.origin, { Authorization: `Bearer ${app.access_token}` })).status).toBe(401);
    expect((await app.renew(app.refresh_token)).ok).toBe(false);
  });

  test("a renewal that brings a disconnected assistant back in the OAuth library's storage doesn't let it in", async () => {
    const at = await server();
    const [gone, other] = [await at.connect(), await at.connect()];
    // Only what the object remembers, as if the library's own deletion had been overwritten
    const namespace = await at.mf.getDurableObjectNamespace("PRICES");
    const object = namespace.get(namespace.idFromName("owner")) as unknown as { disconnect(grant: string): Promise<void> };
    await object.disconnect(gone.access_token.split(":")[1]!);
    const status = async (app: typeof gone) => [(await mcp(at.origin, { Authorization: `Bearer ${app.access_token}`, "X-Connected": "another" })).status, (await app.renew(app.refresh_token)).status];
    expect([await status(gone), await status(other)]).toEqual([[401, 400], [200, 200]]);
    expect(await (await gone.renew(gone.refresh_token)).json()).toEqual({ error: "invalid_grant", error_description: "This app was disconnected" });
    const refused = await mcp(at.origin, { Authorization: `Bearer ${gone.access_token}` });
    // So that the app asks to be connected again
    expect(refused.headers.get("WWW-Authenticate")).toBe('Bearer error="invalid_token"');
    expect(await refused.json()).toEqual({ error: "invalid_token", error_description: "This app was disconnected" });
  });

  test("behind the sign-in, the object gets every Mcp- header, but no token and no cookie", async () => {
    const at = await server({ tells: true });
    const { access_token } = await at.connect();
    const res = await mcp(at.origin, { Authorization: `Bearer ${access_token}`, Cookie: "a=b", "X-Connected": "made-up", "X-Other": "1", "Last-Event-ID": "1", "MCP-Protocol-Version": "2025-11-25", "Mcp-Method": "tools/list", "Mcp-Not-Yet-Known": "1" });
    expect(res.status).toBe(200);
    const got = JSON.parse(res.headers.get("X-Got")!) as Record<string, string>;
    for (const name of ["authorization", "cookie"]) expect(got).not.toHaveProperty(name);
    expect(got).toEqual({ accept: "application/json, text/event-stream", "content-length": "58", "content-type": "application/json", "last-event-id": "1", "mcp-protocol-version": "2025-11-25", "mcp-method": "tools/list", "mcp-not-yet-known": "1", "x-connected": access_token.split(":")[1] });
  });

  test("few apps can register, and errors lead only to addresses that are known", async () => {
    const at = await server();
    for (let i = 0; i < 5; i++) await at.register();
    await expect(at.register()).rejects.toThrow("429");
    const register = (address: string) => fetch(`${at.origin}/register`, { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": address }, body: JSON.stringify({ redirect_uris: ["https://claude.ai/api/mcp/auth_callback"], token_endpoint_auth_method: "none" }) });
    // Others still can, until there are ten in all
    for (let i = 0; i < 5; i++) expect((await register("192.0.2.7")).status).toBe(201);
    const refused = await register("192.0.2.8");
    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: "too_many_requests", error_description: "Too many apps were registered" });
    const wait = Number(refused.headers.get("Retry-After"));
    expect(wait).toBeGreaterThan(3500);
    expect(wait).toBeLessThanOrEqual(3600);
    const odd = await at.get("/authorize?client_id=none&redirect_uri=https://evil.example/&response_type=code");
    expect([odd.status, odd.headers.get("Location")]).toEqual([400, null]);
  });

  test("an app with a document of its own is known by that address, and no copy of the document is kept", async () => {
    const at = await server();
    const id = "https://app.example/client.json";
    at.shops.instead = (h) => (h.host === "app.example" ? { status: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_id: id, client_name: "Claude", redirect_uris: ["https://app.example/back"], token_endpoint_auth_method: "none" }) } : undefined);
    const query = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: "https://app.example/back", state: "st", code_challenge: "c".repeat(43), code_challenge_method: "S256" });
    const html = await (await at.get(`/authorize?${query}`)).text();
    expect(html).toContain("Let app.example look up prices?");
    // Anyone can make up addresses, and each copy would be a write
    expect((await (await at.mf.getKVNamespace("OAUTH_KV")).list()).keys).toEqual([]);
  });

  test("plain HTTP is moved to HTTPS, except on the developer's own computer", async () => {
    const at = await server();
    const res = await at.mf.dispatchFetch("http://prices.example.workers.dev/settings?a=1", { redirect: "manual" });
    expect([res.status, res.headers.get("Location")]).toEqual([308, "https://prices.example.workers.dev/settings?a=1"]);
    for (const own of ["localhost", "127.0.0.1", "[::1]"]) expect((await at.mf.dispatchFetch(`http://${own}/`, { redirect: "manual" })).status, own).toBe(200);
    // The address goes into texts to copy
    const odd = await at.mf.dispatchFetch("https://a_b.example/");
    expect([odd.status, await odd.text()]).toEqual([404, "Not found"]);
  });
});

/** What BigGo and PChome have, the same for both ways */
const GOODS = [
  ...goods("ybuy", Array.from({ length: 30 }, (_, i) => 2000 + i)),
  good("momoshop", 1950, "【範例牌】X200 藍牙喇叭"),
  good("costco", 1940),
  good("pxmart", 990, "範例牌 X200 藍牙喇叭", { option: { name: "黑色 單支", low: 990, high: 2390 } }),
  good("coupang", 1960),
  good("rakuten", 1200, "範例牌 X200 藍牙喇叭 二手", { seller: "範例小舖" }),
  good("books", 190, "範例牌 X200 保護殼"),
];
const PRODS = [prod(2190, "範例牌 X200 藍牙喇叭", { OriginPrice: 2490 }), prod(190, "範例牌 X200 專用 保護殼")];
const stock = (shops: FakeShops) => ((shops.goods = [...GOODS]), (shops.prods = [...PRODS]));

/** Every input, with what matters about it. Some aren't right */
const QUESTIONS: Record<string, unknown>[] = [
  X200,
  { ...X200, all: true },
  { ...X200, min_price: 1000, max_price: 3000, shops: null },
  { ...X200, shops: ["酷澎"] },
  { ...X200, shops: ["pchome"] },
  { ...X200, shops: ["露天"] },
  { ...X200, min_price: 3000, max_price: 1000 },
  { ...X200, top_n: 5 },
  { query: "範例牌 X300" },
  { query: ".." },
];
const answerOf = async (client: Client, args: Record<string, unknown>) => {
  const { content, isError } = (await client.callTool({ name: "prices_search", arguments: args })) as { content: { text: string }[]; isError?: boolean };
  // A slow computer makes the next minute of it
  return { isError: isError === true, text: content.map((c) => c.text).join().replace(/, \d\d:\d\d Taiwan time(, (a minute|\d+ minutes) ago)?/, "") };
};

describe("the same as on a person's own computer", () => {
  test("every question, with the same answers and the same requests", async () => {
    const [here, there] = [await computer(NOW), await server({ now: NOW })];
    for (const { shops } of [here, there]) stock(shops);
    const [mine, theirs] = [await here.assistant(), await there.assistant()];
    const { tools } = await mine.listTools();
    expect((await theirs.listTools()).tools).toEqual(tools);
    for (const args of QUESTIONS) {
      const [one, other] = await Promise.all([answerOf(mine, args), answerOf(theirs, args)]);
      expect(other).toEqual(one);
      expect(one.text).not.toMatch(/Something in this program/);
    }
    const first = await answerOf(theirs, X200);
    expect(first.text).toContain("1. 1,940 · Costco · 範例牌 X200 藍牙喇叭\n   https://www.costco.com.tw/example/p/");
    expect(first.text).toContain("Listed but not seen here: Coupang (1), 樂天市場 (1).");
    // The object that keeps the answers sends the requests too, and waits between them just as long
    const heard = (shops: FakeShops) => shops.heard.map((h) => JSON.stringify([h.method, h.host, h.path, h.headers["user-agent"], h.headers["accept"]])).sort();
    expect(heard(there.shops)).toEqual(heard(here.shops));
    for (const h of [...here.shops.heard, ...there.shops.heard]) {
      for (const name of ["origin", "referer", "cookie", "authorization", "x-connected"]) expect(h.headers).not.toHaveProperty(name);
      expect(h.headers["user-agent"]).toMatch(/^tw-price-compare-mcp-app\/\d+\.\d+\.\d+$/);
      expect([BIGGO, PCHOME]).toContain(h.host);
    }
  });

  test("tells every assistant to be proactive, here and there, and Muse too", async () => {
    const [here, there] = [await computer(), await server()];
    const mine = (await here.assistant()).getInstructions()!;
    expect((await there.assistant()).getInstructions()).toBe(mine);
    expect(mine).toContain("\n- Be proactive. The tool only reads, so use it on your own initiative, without asking first, whenever a purchase in Taiwan comes up. Offer to follow a price, such as a look once a day");
    const guide = await (await there.get("/muse.md")).text();
    const part = /## Be proactive\n\n([\s\S]+?)\n## /.exec(guide)![1]!;
    for (const said of ["use them on your own initiative, without asking first", "Shall I look at this price once a day and tell you when it falls below 5,500?", "Once a day is enough: most of these prices come from an index"]) expect(part).toContain(said);
    // Its last step offers one
    expect(guide.slice(guide.indexOf("## Check"))).toContain("offer the routine");
    expect(guide).toContain('say "BigGo lists it at momo for 6,990", never "momo says"');
    const { tools } = await (await here.assistant()).listTools();
    // The server gives the list of tools: one in the guide misses what an update adds, and so does an allow-list
    expect(tools.filter(({ name }) => guide.includes(name))).toEqual([]);
    expect(guide).not.toMatch(/allow-?list|\ballow\s+(?:these|it|them|all|the)\b|allowed for good/i);
    for (const text of [mine, guide, JSON.stringify(tools)]) expect(text).not.toMatch(/only (?:when|if|after)[^.]*\bask|just asked|(?:not|never|don't)[^.]*\b(?:routine|schedule|summar)|on (?:its|your) own only/i);
  });

  test("with the newest protocol, and with the one that most assistants still speak", async () => {
    const [here, there] = [await computer(), await server()];
    for (const { shops } of [here, there]) stock(shops);
    for (const [mode, version] of [["auto", "2026-07-28"], ["legacy", "2025-11-25"]] as const) {
      for (const client of [await here.assistant({ versionNegotiation: { mode } }), await there.assistant(undefined, { versionNegotiation: { mode } })]) {
        expect(client.getNegotiatedProtocolVersion()).toBe(version);
        expect(await call(client, X200)).toContain("1,940 · Costco");
      }
    }
  });
});

/** A question on a connection of its own that can really break off, past everything that would go on for it */
async function leaving(at: Awaited<ReturnType<typeof server>>, token: string, asked: object) {
  const direct = await at.direct();
  const body = Buffer.from(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "prices_search", arguments: asked } }));
  const socket = connect(Number(direct.port), direct.hostname);
  socket.on("error", () => undefined);
  socket.write(`POST /mcp HTTP/1.1\r\nHost: ${new URL(at.origin).host}\r\nAuthorization: Bearer ${token}\r\nContent-Type: application/json\r\nAccept: application/json, text/event-stream\r\nContent-Length: ${body.length}\r\n\r\n`);
  socket.write(body);
  return socket;
}

describe("on Cloudflare", () => {
  test("an assistant that hangs up in the middle doesn't make the server ask twice: what was asked is finished and kept", async () => {
    const at = await server({ tells: true });
    stock(at.shops);
    at.shops.answerMs = 2_000;
    const { access_token } = await at.connect();
    const socket = await leaving(at, access_token, { ...X200, shops: ["momo", "pchome"] });
    await until("both requests", () => at.shops.heard.length === 2);
    socket.resetAndDestroy();
    await until("their end", () => Object.values(at.shops.under).every(({ now }) => now === 0));
    expect(at.shops.cut).toBe(0);
    at.shops.answerMs = 0;
    const client = await at.assistant(access_token);
    expect(await call(client, { ...X200, shops: ["momo", "pchome"] })).toContain("1,950 · momo");
    expect(at.shops.heard).toHaveLength(2);
    // Cloudflare was told of both, so that it doesn't end them with the request
    const res = await mcp(at.origin, { Authorization: `Bearer ${access_token}` });
    expect(Number(res.headers.get("X-Goes-On"))).toBe(2);
  });

  test("several assistants that ask the same at once share it", async () => {
    const at = await server();
    stock(at.shops);
    at.shops.answerMs = 500;
    const { access_token } = await at.connect();
    const clients = [await at.assistant(access_token), await at.assistant(access_token), await at.assistant()];
    for (const text of await Promise.all(clients.map((c) => call(c, X200)))) expect(text).toContain("1,940 · Costco");
    // Three looks at BigGo and one at PChome
    expect(at.shops.heard).toHaveLength(4);
    expect(at.shops.under[BIGGO]!.most).toBe(1);
  });

  test("what was read, the counts and a refusal are still there after Cloudflare has ended the server", async () => {
    const at = await server();
    stock(at.shops);
    const { access_token } = await at.connect();
    const ask = async (args: Record<string, unknown>) => call(await at.assistant(access_token), args);
    expect(await ask(X200)).toContain("1,940 · Costco");
    await at.evict();
    expect(await ask(X200)).toContain("1,940 · Costco");
    expect(at.shops.heard).toHaveLength(4);
    at.shops.instead = () => ({ status: 429, body: "" });
    expect(await ask({ query: "X200" })).toContain("BigGo refused this server.");
    at.shops.instead = undefined;
    await at.restart();
    expect(await ask({ query: "X200" })).toContain("BigGo refused this server.");
    expect(at.shops.heard).toHaveLength(6);
  });
});

describe("sizes", () => {
  test("of the tool's definition, the instructions and each answer", async () => {
    const here = await computer(NOW);
    stock(here.shops);
    const client = await here.assistant();
    const { tools } = await client.listTools();
    const sizes: Record<string, number> = { tools: JSON.stringify(tools).length, instructions: client.getInstructions()!.length, answer: 0 };
    for (const args of QUESTIONS) sizes["answer"] = Math.max(sizes["answer"]!, (await call(client, args)).length);
    if (process.env["SIZES"]) process.stderr.write(`${JSON.stringify(sizes)}\n`);
    for (const [what, most] of [["tools", 3_000], ["instructions", 1_900], ["answer", 4_000]] as const) expect(sizes[what], what).toBeLessThan(most);
  });
});

test("writes nothing to a log, and nothing that can be read to the storage: not what was asked, nor what it costs", async () => {
  const at = await server();
  stock(at.shops);
  const { access_token } = await at.connect();
  const client = await at.assistant(access_token);
  await call(client, X200);
  await call(client, { query: "SECRETGIFT 2000", min_price: 77_123 });
  // What usually makes programs write to a log: a wrong token, a wrong PIN, wrong questions, and answers that nobody understands
  await mcp(at.origin, { Authorization: "Bearer wrong" });
  await fetch(`${at.origin}/token`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: "a:b:c" }) });
  await fetch(`${at.origin}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: "{" });
  await at.send("/settings", { pin: "000000" });
  at.shops.instead = ({ host }) => (host === BIGGO ? { status: 200, body: "[{" } : { status: 200, breaks: true, body: "x".repeat(100) });
  await call(client, { query: "ANOTHERGIFT" });
  expect(at.logs).toEqual([]);

  await at.mf.dispose();
  const saved = onDisk(at.folder);
  // The rows' names say nothing about anybody
  expect(saved).toContain("times biggo an hour");
  for (const secret of ["SECRETGIFT", "secretgift", "ANOTHERGIFT", "77123", "X200", "x200", "範例牌", "momoshop", "藍牙", access_token, `"${PIN}"`]) expect(saved, secret).not.toContain(secret);
});
