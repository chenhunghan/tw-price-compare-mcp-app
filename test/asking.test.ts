/** How often both sources are asked, for what, and what happens after a failure. */
import { describe, expect, test } from "vitest";
import { BIGGO as LIMITS, PCHOME as PCHOME_LIMITS } from "../src/shops/gate.ts";
import { type Key, KEYS, SHOPS } from "../src/shops/names.ts";
import { furtherLooks } from "../src/steps.ts";
import { DAY, HOUR, MINUTE } from "../src/when.ts";
import { BIGGO, good, goods, PCHOME, prod, type Said, shopsOf } from "./emulator/shops.ts";
import { NOW, pass, program, said, timed } from "./support/setup.ts";

type Program = ReturnType<typeof program>;
const X200 = "範例牌 X200 藍牙喇叭";
/** 40 of a loud shop, so that no other gets a place in the first look */
const loud = () => goods("ybuy", Array.from({ length: 40 }, (_, i) => 2000 + i));
const sent = ({ shops }: Program) => [shops.at(BIGGO).length, shops.at(PCHOME).length];
/** Uses up requests as other questions would */
const used = ({ kept }: Program, source: string, n: number) => {
  for (const [what, ms] of [["an hour", HOUR], ["a day", DAY]] as const) kept.put(`times ${source} ${what}`, Array.from({ length: n }, () => Date.now()), ms);
};

describe("the looks at BigGo", () => {
  test("are one when that's everything, and with 26 there's more to see", async () => {
    for (const [n, looks] of [[25, 1], [26, 2]] as const) {
      const p = program();
      p.shops.goods = [...goods("ybuy", Array.from({ length: n - 1 }, () => 2000)), good("costco", 1990)];
      const text = await p.search();
      expect(p.shops.looks, `${n}`).toHaveLength(looks);
      expect(text).toContain("1,990 · Costco");
    }
    // One of them is there twice, so 24 are left. There still isn't more
    const p = program();
    const twice = good("momoshop", 1950);
    p.shops.goods = [twice, twice, ...goods("ybuy", Array(23).fill(2000))];
    await p.search();
    expect(p.shops.looks).toHaveLength(1);
  });

  test("begin 2 seconds after the end of the one before, and no later when the clock was set back", async () => {
    const p = program();
    p.shops.goods = [...loud(), good("momoshop", 1950)];
    p.shops.answerMs = 3000;
    await p.search();
    const times = p.shops.heard.flatMap((h, i) => (h.host === BIGGO ? [p.shops.times[i]!] : []));
    expect(times[1]! - times[0]!).toBe(5000);
    const q = program();
    q.kept.put("last biggo", Date.now() + DAY, 2 * DAY);
    expect((await timed(q.answers.search({ query: "X200" }))).ms).toBeLessThan(3000);
    expect(sent(q)[0]).toBe(1);
  });

  test("give momo and the quiet shops their places when a loud one takes them all", async () => {
    const p = program();
    p.shops.goods = [...loud(), ...goods("momoshop", [1950, 1960]), good("costco", 1940), good("pxmart", 1945), ...goods("coupang", [1900])];
    const text = await p.search();
    expect(p.shops.looks[0]).toHaveLength(16);
    expect(p.shops.looks.slice(1)).toEqual([["momoshop"], ["pxmart", "costco"]]);
    for (const line of ["1,940 · Costco", "1,945 · 全聯", "1,950 · momo", "2,000 · Yahoo購物中心"]) expect(text).toContain(line);
    // Loud ones are never in the last look: they'd take its places too. So it's said, and how to see it
    expect(text).toContain(`Listed but not seen here: Coupang (1). Ask for one alone, such as shops=["coupang"].`);
    expect(text).toContain("NOT ALL: only 29 of BigGo's 45 listings were read.");
    // Each request went out 2 seconds after the one before
    const times = p.shops.heard.flatMap((h, i) => (h.host === BIGGO ? [p.shops.times[i]!] : []));
    expect(times.map((at) => at - times[0]!)).toEqual([0, 2000, 4000]);
  });

  test("go to momo again only when it has more than was seen, and under three came", async () => {
    for (const [here, more, again] of [[0, 1, true], [2, 1, true], [3, 1, false], [2, 0, false]] as const) {
      const p = program();
      p.shops.goods = [...goods("momoshop", Array(here).fill(1950)), ...loud(), ...goods("momoshop", Array(more).fill(1950))];
      await p.search();
      expect(p.shops.looks.some((l) => l.length === 1 && l[0] === "momoshop"), `${here} here, ${more} more`).toBe(again);
    }
  });

  test("leave out a quiet shop that has a place already", () => {
    const row = (shop: Key, id: string) => ({ shop, id, from: "biggo" as const, name: "", price: 1 });
    const rows = [...Array.from({ length: 24 }, (_, i) => row("coupang", String(i))), row("costco", "c")];
    expect(furtherLooks({ total: 99, rows, left: [], prices: [], counts: { coupang: 90, costco: 5, books: 4 } }, ["coupang", "costco", "books"])).toEqual([["books"]]);
  });
  test("a listing that two looks bring is there once", async () => {
    const p = program();
    p.shops.goods = [good("momoshop", 1950), ...loud(), good("momoshop", 1960)];
    const text = await p.search();
    expect(text).toContain("1,950 · momo · 範例牌 X200 藍牙喇叭 · 1 more here, 1,960");
  });

  test("keep the price limits, and only the first one of a question with min_price asks for the cheapest first", async () => {
    const p = program();
    p.shops.goods = [...loud(), good("momoshop", 2950), good("costco", 2940), good("momoshop", 1)];
    const text = await p.search({ min_price: 1000, max_price: 5000 });
    const asked = p.shops.at(BIGGO).map((h) => new URL(h.path, "http://x").searchParams);
    expect(asked).toHaveLength(3);
    expect(asked.map((a) => a.get("price"))).toEqual(Array(asked.length).fill("1000-5000"));
    expect(asked.map((a) => a.get("sort"))[0]).toBe("lp");
    expect(asked.slice(1).every((a) => a.get("sort") === null)).toBe(true);
    expect(text).toContain("NOT ALL: only 27 of BigGo's 42 listings were read. BigGo gave its 25 cheapest within the limits first.");
    const other = program();
    other.shops.goods = loud();
    await other.search({ max_price: 5000 });
    expect(other.shops.at(BIGGO)[0]!.path).not.toContain("sort");
  });

  test("one shop is one request, also with many listings. Several are asked in the same steps", async () => {
    const p = program();
    p.shops.goods = [...goods("momoshop", Array(80).fill(1950)), good("costco", 1)];
    expect(await p.search({ shops: ["momo"] })).toContain("10 more fit, up to 1,950. The names tell whether it's the product itself. What has all your words, of the listings that were read, by price:");
    expect([sent(p), p.shops.looks]).toEqual([[1, 0], [["momoshop"]]]);
    await p.search({ shops: ["momo", "好市多"] });
    expect(p.shops.looks.slice(1)).toEqual([["momoshop", "costco"], ["costco"]]);
    expect(p.shops.at(PCHOME)).toHaveLength(0);
  });

  test("PChome alone is asked itself, and BigGo only when it doesn't answer", async () => {
    const p = program();
    p.shops.prods = [prod(2190)];
    p.shops.goods = [good("pchome24h", 2290)];
    expect(await p.search({ shops: ["PChome"] })).toContain("2,190 · PChome");
    expect(sent(p)).toEqual([0, 1]);
    p.shops.instead = ({ host }) => (host === PCHOME ? { status: 500 } : undefined);
    const text = await p.search({ query: "X200", shops: ["pchome"] });
    expect(text).toContain("PChome didn't answer. It's asked again after 21:46 Taiwan time. Its prices here come from BigGo's index.");
    expect(text).toContain("2,290 · PChome (from BigGo's index)");
    expect(sent(p)).toEqual([1, 2]);
  });

  test("never more than three, whatever is missing, and always only the shops that were asked for", async () => {
    const p = program();
    p.shops.goods = [...loud(), ...["momoshop", "etmall", "pxmart", "costco", "uniprosperity", "cosmed", "watsons", "tkec", "myfone", "books", "trplus"].flatMap((shop) => goods(shop, Array(30).fill(1950)))];
    await p.search();
    expect(sent(p)).toEqual([3, 1]);
    const known = KEYS.map((key) => SHOPS[key].id as string);
    for (const h of p.shops.at(BIGGO)) for (const id of shopsOf(h)) expect(known).toContain(id);
  });
});

describe("the same question again", () => {
  test("asks nothing for half an hour, says how old it is, and shows what was set aside without a new request", async () => {
    const p = program();
    p.shops.goods = [...loud(), good("momoshop", 1500, `${X200} 二手`)];
    expect(await p.search()).toMatch(/^範例牌 X200 · prices in NT\$ as listed, read 26 December 2026, 21:43 Taiwan time\n/);
    const before = sent(p);
    await pass(14 * MINUTE - (Date.now() - Date.parse(NOW)));
    const again = await p.search({ all: true, query: "  範例牌\n X200 " });
    expect(again).toContain("read 26 December 2026, 21:43 Taiwan time, 14 minutes ago");
    expect(again).toContain(`Set aside, 1 used, opened or near its date (1,500):\n- 1,500 · momo · ${X200} 二手`);
    expect(sent(p)).toEqual(before);
    await pass(17 * MINUTE);
    await p.search();
    expect(sent(p)).toEqual([before[0]! * 2, before[1]! * 2]);
  });
  test("at once shares its requests, and different ones take turns", async () => {
    const p = program();
    p.shops.goods = loud();
    p.shops.answerMs = 500;
    const both = [p.answers.search({ query: "範例牌 X200" }), p.answers.search({ query: "範例牌 X200", all: true }), p.answers.search({ query: "範例牌" })];
    for (const work of both) expect(await said(work)).toContain("Yahoo購物中心");
    expect(sent(p)).toEqual([2, 2]);
    expect([p.shops.under[BIGGO]!.most, p.shops.under[PCHOME]!.most]).toEqual([1, 1]);
  });
  test("in part: the answer is as old as its oldest part", async () => {
    const p = program();
    p.shops.goods = [...loud(), good("momoshop", 1950), good("costco", 1940)];
    await p.search({ shops: ["momo"] });
    await pass(10 * MINUTE);
    const text = await p.search();
    // The look at momo is the same one
    expect(sent(p)[0]).toBe(3);
    expect(text).toContain("read 26 December 2026, 21:43 Taiwan time, 10 minutes ago");
  });
  test("after a restart still has what was kept, the counts and a refusal", async () => {
    const p = program();
    p.shops.goods = loud();
    const first = await p.search();
    expect(await said(p.start().search({ query: "範例牌 X200" }))).toBe(first);
    expect(sent(p)).toEqual([1, 1]);
    p.shops.instead = ({ host }) => (host === BIGGO ? { status: 403 } : undefined);
    await p.search({ query: "X200" });
    expect(await said(p.start().search({ query: "範例牌" }))).toContain("BigGo refused this server.");
    expect(sent(p)).toEqual([2, 3]);
  });
});

describe("after a failure", () => {
  const html: Said = { status: 200, headers: { "content-type": "text/html" }, body: "<!DOCTYPE html><title>Are you a robot?</title>" };
  /** What it says of a failure, and how long BigGo is then left alone */
  const FAILURES: [what: string, said: Said, words: string, minutes: number][] = [
    ["403", { status: 403, body: "<html>" }, "BigGo refused this server. It's left alone until 22:4", 60],
    ["401", { status: 401 }, "BigGo refused this server.", 60],
    ["451", { status: 451 }, "BigGo refused this server.", 60],
    ["a redirect", { status: 307, headers: { location: `https://${PCHOME}/search/v4.3/all/results?q=x` } }, "BigGo refused this server.", 60],
    ["a page for people", html, "BigGo refused this server.", 60],
    ["429", { status: 429 }, "BigGo refused this server. It's left alone until 21:5", 15],
    ["429 that asks for 40 minutes", { status: 429, headers: { "retry-after": "2400" } }, "BigGo refused this server.", 40],
    ["429 that asks for a second", { status: 429, headers: { "retry-after": "1" } }, "BigGo refused this server.", 15],
    ["429 that asks for a week", { status: 429, headers: { "retry-after": "604800" } }, "BigGo refused this server. It's left alone until 27 December, 21:4", 24 * 60],
    ["429 that asks for a time in 40 minutes", { status: 429, headers: { "retry-after": new Date(Date.parse(NOW) + 40 * MINUTE).toUTCString() } }, "BigGo refused this server. It's left alone until 22:2", 40],
    ["403 whose page breaks off", { status: 403, body: "x".repeat(100), breaks: true }, "BigGo refused this server.", 60],
    ["500", { status: 500 }, "BigGo didn't answer. It's asked again after 21:4", 2],
    ["503 that asks for 10 minutes", { status: 503, headers: { "retry-after": "600" } }, "BigGo didn't answer.", 10],
    ["an answer that breaks off", { status: 200, body: "x".repeat(100), breaks: true }, "BigGo didn't answer.", 2],
    ["404", { status: 404, body: "{}" }, "BigGo answered in a form that this version can't read. An update may help. It's asked again after", 2],
    ["half an answer", { status: 200, body: '{"result":true,"total":1,"list":[{"nin' }, "BigGo answered in a form that this version can't read.", 2],
    ["an answer without its list", { status: 200, body: { result: true, total: 0 } }, "BigGo answered in a form that this version can't read.", 2],
  ];
  test.each(FAILURES)("%s: BigGo is left alone, nothing is repeated, and only PChome is shown", async (_, failure, words, minutes) => {
    const p = program();
    p.shops.goods = loud();
    p.shops.prods = [prod(2190)];
    p.shops.instead = ({ host }) => (host === BIGGO ? failure : undefined);
    const text = await p.search();
    expect(text).toContain(words);
    expect(text).toContain("Only PChome is here. That's not the same as nothing found at momo and the other shops.");
    expect(text).toContain("2,190 · PChome");
    expect(text).not.toMatch(/Nothing found|None listed|BigGo's index/);
    expect(sent(p)).toEqual([1, 1]);
    p.shops.instead = undefined;
    // Another question meanwhile hears the same, and isn't asked
    await pass(minutes * MINUTE - 5_000);
    expect(await p.search({ query: "X200" })).toContain(words.slice(0, 20));
    expect(sent(p)[0]).toBe(1);
    await pass(10_000);
    expect(await p.search({ query: "X200" })).toContain("2,000 · Yahoo購物中心");
    expect(sent(p)[0]).toBe(2);
  });

  test("a refusal holds for those that already wait in line", async () => {
    const p = program();
    p.shops.answerMs = 500;
    p.shops.instead = () => ({ status: 403 });
    const all = await Promise.all(["X200", "範例牌", "範例牌 X200"].map((query) => said(p.answers.search({ query }))));
    for (const text of all) expect(text).toContain("BigGo refused this server.");
    expect(sent(p)).toEqual([1, 1]);
  });

  test("an answer that has no end is given up too", async () => {
    const p = program();
    p.shops.instead = ({ host }) => (host === BIGGO ? { status: 200, body: `{"a":"${"x".repeat(3_000_000)}"}` } : undefined);
    expect(await p.search()).toContain("BigGo didn't answer.");
  });

  test("a silent one is given up after 10 seconds", async () => {
    const p = program();
    p.shops.prods = [prod(2190)];
    p.shops.instead = ({ host }) => (host === BIGGO ? new Promise(() => undefined) : undefined);
    const { text, ms } = await timed(p.answers.search({ query: "X200" }));
    expect(text).toContain("BigGo didn't answer.");
    expect(ms).toBeLessThan(11_000);
    expect(p.shops.cut).toBe(1);
  });

  test("of a further look, the rest is shown, the shops that are missing are named, and the next question is asked all the same", async () => {
    for (const failure of [{ status: 500 }, { status: 200, body: "{}" }]) {
      const p = program();
      p.shops.goods = [...loud(), good("momoshop", 1950), good("costco", 1940)];
      p.shops.instead = ({ host }, n) => (host === BIGGO && n === 2 ? failure : undefined);
      const text = await p.search();
      expect(text).toContain("A further look at momo wasn't possible. BigGo");
      // The third isn't tried: the second one's failure rests further looks
      expect(text).toContain("A further look at Costco wasn't possible. BigGo");
      expect(text).toContain("Listed but not seen here: momo (1), Costco (1).");
      expect(text).toContain("2,000 · Yahoo購物中心");
      expect(sent(p)[0]).toBe(2);
      expect(await p.search({ query: "X200" })).not.toMatch(/^BigGo /m);
      expect(sent(p)[0]).toBe(3);
    }
  });

  test("a no to a further look is one to everything", async () => {
    const p = program();
    p.shops.goods = [...loud(), good("momoshop", 1950)];
    p.shops.instead = ({ host }, n) => (host === BIGGO && n === 2 ? { status: 403 } : undefined);
    expect(await p.search()).toContain("A further look at momo wasn't possible. BigGo refused this server.");
    expect(await p.search({ query: "X200" })).toContain("BigGo refused this server. It's left alone until");
    expect(sent(p)[0]).toBe(2);
    // What was read before is still there
    expect(await p.search()).toContain("2,000 · Yahoo購物中心");
  });

  test("of PChome, BigGo goes on, and the other way round", async () => {
    const p = program();
    p.shops.goods = [good("pchome24h", 2290), good("momoshop", 1950)];
    p.shops.instead = ({ host }) => (host === PCHOME ? { status: 403 } : undefined);
    const text = await p.search();
    expect(text).toContain("PChome refused this server. It's left alone until 22:4");
    expect(text).toContain("Its prices here come from BigGo's index.");
    expect(text).toContain("2,290 · PChome (from BigGo's index)");
    expect(text).toContain("1,950 · momo");
  });
});

describe("the limits", () => {
  test("are BigGo's 60 an hour and 200 a day, PChome's 30 and 100, and what's asked is said when they're used up", async () => {
    expect([LIMITS.hour, LIMITS.day, PCHOME_LIMITS.hour, PCHOME_LIMITS.day]).toEqual([60, 200, 30, 100]);
    const p = program();
    p.shops.goods = [good("momoshop", 1950)];
    p.shops.prods = [prod(2190)];
    used(p, "biggo", 60);
    const text = await p.search();
    expect(text).toContain("This server asks BigGo only so many times an hour and a day, and that's used up. It can ask again in 60 minutes.");
    expect(text).toContain("2,190 · PChome");
    expect(sent(p)).toEqual([0, 1]);
    await pass(HOUR);
    expect(await p.search({ query: "X200" })).toContain("1,950 · momo");
  });

  test("count over a day too", async () => {
    const p = program();
    p.shops.goods = [good("momoshop", 1950)];
    p.kept.put("times biggo a day", Array.from({ length: 200 }, (_, i) => Date.now() - 2 * HOUR - i), DAY);
    expect(await p.search()).toContain("It can ask again in 22 hours.");
    expect(sent(p)[0]).toBe(0);
  });

  test("further looks stop at 45 an hour and 150 a day, so that the first look is still there for the next question", async () => {
    for (const [hour, day] of [[45, 45], [0, 150]] as const) {
      const p = program();
      p.shops.goods = [...loud(), good("momoshop", 1950), good("costco", 1940)];
      p.kept.put("times biggo an hour", Array(hour - (hour ? 1 : 0)).fill(Date.now()), HOUR);
      p.kept.put("times biggo a day", Array(day - 1).fill(Date.now()), DAY);
      const text = await p.search();
      expect(text).toContain("2,000 · Yahoo購物中心");
      expect(text).toContain("A further look at momo wasn't possible. This server asks BigGo only so many times");
      expect(sent(p)[0]).toBe(1);
      await p.search({ query: "X200" });
      expect(sent(p)[0]).toBe(2);
    }
  });

  test("a failed request counts, and one that's never sent doesn't", async () => {
    const p = program();
    p.shops.instead = () => ({ status: 500 });
    await p.search();
    await p.search({ query: "X200" });
    expect([p.kept.get<number[]>("times biggo an hour")?.length, p.kept.get<number[]>("times pchome an hour")?.length]).toEqual([1, 1]);
  });

  test("too many questions at once are told so, and none waits longer than 30 seconds", async () => {
    const p = program();
    p.shops.goods = loud();
    p.shops.answerMs = 9_000;
    const all = Array.from({ length: 6 }, (_, i) => timed(p.answers.search({ query: `範例牌 X${200 + i}` }).catch((err: Error) => err.message)));
    const answers = await Promise.all(all);
    expect(answers.filter(({ text }) => text.includes("BigGo wasn't asked: too many questions came at once. Ask again in a minute.")).length).toBeGreaterThan(1);
    for (const { ms } of answers) expect(ms).toBeLessThan(40_000);
    // Whoever gave up isn't asked for any more
    const before = sent(p);
    await pass(5 * MINUTE);
    expect(sent(p)).toEqual(before);
  });
});

test("every request goes to one of the two hosts, under this program's own name and nothing else", async () => {
  const p = program();
  p.shops.goods = [...loud(), good("momoshop", 1950), good("costco", 1940)];
  await p.search();
  expect(p.shops.heard).toHaveLength(4);
  for (const { host, method, headers } of p.shops.heard) {
    expect([BIGGO, PCHOME]).toContain(host);
    expect(method).toBe("GET");
    expect(headers).toEqual({ accept: "*/*", "user-agent": expect.stringMatching(/^tw-price-compare-mcp-app\/\d+\.\d+\.\d+$/) });
  }
});
