/** Whether BigGo's prices are believed: the check with PChome's own, and the one with the names. */
import { describe, expect, test } from "vitest";
import { DAY, HOUR } from "../src/when.ts";
import { BIGGO, good, goods, prod } from "./emulator/shops.ts";
import { pass, program, said } from "./support/setup.ts";

type Program = ReturnType<typeof program>;
/** One product that both have, 1,000 at PChome. Each question is another one, so that none comes from what's kept */
let n = 0;
async function compare(p: Program, atBigGo: number, more: object = {}): Promise<string> {
  const own = prod(1000);
  p.shops.prods = [own];
  p.shops.goods = [good("pchome24h", atBigGo, undefined, { id: own["Id"], ...more }), good("momoshop", 990)];
  return p.search({ query: `範例牌 X200${" 藍牙".repeat(++n % 2)}${" 喇叭".repeat(n % 3)}` });
}
const DISTRUSTED = "BigGo's prices don't fit PChome's own, so they're left out.";

describe("PChome's products in both answers", () => {
  test("two wrong ones of the latest five change nothing, the third leaves BigGo out for a day", async () => {
    const p = program();
    for (const price of [1000, 500, 1000, 500]) {
      expect(await compare(p, price), String(price)).toContain("990 · momo");
      await pass(HOUR);
    }
    const text = await compare(p, 500);
    expect(text).toContain(`${DISTRUSTED} It's asked again after 28 December, 01:4`);
    expect(text).toContain("Only PChome is here.");
    expect(text).not.toMatch(/990|momo ·|BigGo's index/);
    // Neither asked nor told from what's kept, also after a restart
    const before = p.shops.at(BIGGO).length;
    expect(await said(p.start().search({ query: "範例牌 X200" }))).toContain(DISTRUSTED);
    expect(p.shops.at(BIGGO)).toHaveLength(before);
    await pass(DAY + 1);
    // Then it begins anew: two wrong ones are allowed again
    for (const price of [500, 1000, 500]) {
      expect(await compare(p, price)).toContain("990 · momo");
      await pass(HOUR);
    }
    expect(await compare(p, 500)).toContain(DISTRUSTED);
  });

  test("one question is one strike at most, however many of its products are off", async () => {
    const p = program();
    const many = Array.from({ length: 6 }, () => prod(1000));
    p.shops.prods = many;
    p.shops.goods = [...many.map((own) => good("pchome24h", 500, undefined, { id: own["Id"] })), good("momoshop", 990)];
    expect(await p.search()).toContain("990 · momo");
    expect(p.kept.get<object[]>("compared")).toHaveLength(1);
    // And none when most of them are right: that's one old price
    const q = program();
    for (let i = 0; i < 4; i++) {
      const own = Array.from({ length: 3 }, () => prod(1000));
      q.shops.prods = own;
      q.shops.goods = [...own.map((o, n) => good("pchome24h", n ? 1000 : 500, undefined, { id: o["Id"] })), good("momoshop", 990)];
      expect(await q.search({ query: `X200 喇叭${i}` })).toContain("990 · momo");
    }
  });

  test("only the latest five count", async () => {
    const p = program();
    for (const price of [500, 500, 1000, 1000, 1000, 500, 1000]) expect(await compare(p, price)).toContain("990 · momo");
  });

  test("over 20 % apart is wrong, and 20 % isn't", async () => {
    for (const [price, isWrong] of [[800, false], [799, true], [1200, false], [1201, true]] as const) {
      const p = program();
      let text = "";
      for (let i = 0; i < 3; i++) {
        text = await compare(p, price);
        await pass(HOUR);
      }
      expect(text.includes(DISTRUSTED), String(price)).toBe(isWrong);
    }
  });

  test("the gone ones don't count, they keep old prices for ever, and options don't: their price is one of several", async () => {
    const p = program();
    for (let i = 0; i < 4; i++) {
      expect(await compare(p, 500, { option: { name: "小", low: 500, high: 1000 } })).toContain("990 · momo");
      await pass(HOUR);
    }
    for (let i = 0; i < 4; i++) {
      expect(await compare(p, 500, { isGone: true })).toContain("990 · momo");
      await pass(HOUR);
    }
    expect(p.kept.get("compared")).toBeUndefined();
  });

  test("the same two answers count once, and after 7 days none", async () => {
    const p = program();
    await compare(p, 500);
    for (let i = 0; i < 5; i++) expect(await p.search({ query: p.shops.goods[0]!.name })).toContain("990 · momo");
    const q = program();
    await compare(q, 500);
    await pass(4 * DAY);
    await compare(q, 500);
    await pass(3 * DAY);
    expect(await compare(q, 500)).toContain("990 · momo");
    // Now there are two of this week
    expect(await compare(q, 500)).toContain(DISTRUSTED);
  });

  test("what was compared is kept without the product", async () => {
    const p = program();
    await compare(p, 500);
    expect(p.kept.get<object[]>("compared")).toEqual([{ id: expect.stringMatching(/^[\w-]{12}$/), isOff: true, at: expect.any(Number) }]);
  });
});

test("when hardly any of its names has a word of the question, that's said, no further look is made, and the listings are still shown as doubtful", async () => {
  const p = program();
  p.shops.goods = [...goods("ybuy", Array(29).fill(100), "別牌 雨傘"), good("momoshop", 1950)];
  p.shops.prods = [prod(2190)];
  const text = await p.search({ query: "範例牌 喇叭" });
  expect(text).toContain("Hardly any of BigGo's listings has a word of the question, so they may be something else.");
  expect(text).toMatch(/1\. 2,190 · PChome[\s\S]+- 100 · Yahoo購物中心 · 別牌 雨傘 · doesn't say 「範例牌」, 「喇叭」/);
  expect(p.shops.at(BIGGO)).toHaveLength(1);
  // A third is enough
  p.shops.goods = [...goods("momoshop", [100, 100], "別牌 雨傘"), good("costco", 1950)];
  expect(await p.search({ query: "藍牙 喇叭" })).not.toContain("Hardly any");
  // It's another question's matter
  expect(p.kept.get("distrusted")).toBeUndefined();
});
