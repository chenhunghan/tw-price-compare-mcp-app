/** What's asked of BigGo and PChome, and how their answers are read. */
import { describe, expect, test } from "vitest";
import { type Asked, questionOf } from "../src/shops/ask.ts";
import { addressOf, linkOf, readBigGo } from "../src/shops/biggo.ts";
import { Unreadable } from "../src/shops/gate.ts";
import { KEYS, SHOPS, shopsOf } from "../src/shops/names.ts";
import { addressOf as pchomeAddress, readPChome } from "../src/shops/pchome.ts";
import { ASKED, FakeShops, type Good, good, goods, prod } from "./emulator/shops.ts";

const ask = (query: string, more: Partial<Asked> = {}) => questionOf({ query, ...more });
/** BigGo's answer to a question at some shops, and what's read of it */
function answer(all: Good[], keys = KEYS, limits: { min?: number; max?: number } = {}) {
  const fake = new FakeShops();
  fake.goods = all;
  return fake.search(new URL(addressOf({ query: "x", ...limits }, keys, false)).searchParams);
}
const read = (all: Good[], keys = KEYS) => readBigGo(keys)(answer(all, keys));

describe("the shops", () => {
  test("are 16, each with BigGo's id for the shop itself and never for private sellers", () => {
    expect(KEYS).toHaveLength(16);
    expect(KEYS.map((key) => SHOPS[key].id).sort()).toEqual([...ASKED].sort());
    for (const key of KEYS) expect(SHOPS[key].id).toMatch(/^tw_(pec|ec|mall|pmall)_/);
  });
  test("go by their keys and their Chinese names, always in the same order", () => {
    expect(shopsOf(["好市多", " MOMO ", "酷澎", "台灣樂天市場", "臺灣大哥大"])).toEqual(["momo", "coupang", "rakuten", "costco", "myfone"]);
    expect(shopsOf(["Yahoo購物中心", "蝦皮商城", "康是美"])).toEqual(["shopee", "yahoo", "cosmed"]);
    expect(shopsOf(["momo", "momo購物網"])).toEqual(["momo"]);
    for (const none of [undefined, []]) expect(shopsOf(none)).toEqual(KEYS);
  });
  test("an unknown one is refused with the list, also a private one that sounds like a shop", () => {
    for (const name of ["露天", "momo摩天", "蝦皮拍賣", "家樂福", "__proto__", "constructor"]) expect(() => shopsOf(["momo", name]), name).toThrow(/doesn't know the shop “.+”\. It knows momo, pchome, .+trplus \(特力屋\)\. Private sellers/);
  });
});

describe("a question", () => {
  test("has price limits that can be kept, and 0 is none", () => {
    expect(ask("X200", { min_price: 1000, max_price: 1000 })).toMatchObject({ min: 1000, max: 1000 });
    expect(ask("X200", { min_price: 0, max_price: 0 })).not.toHaveProperty("min");
    expect(ask("X200", { min_price: 0, max_price: 0 })).not.toHaveProperty("max");
    expect(() => ask("X200", { min_price: 1001, max_price: 1000 })).toThrow("min_price (1001) is higher than max_price (1000).");
  });
  test("needs a word: without one it would be another address", () => {
    for (const none of ["..", " . ", "/", "?&", "\u200b", "%"]) expect(() => ask(none), none).toThrow("Say what the product is called");
  });
  test("goes to BigGo with m=cp and all shops, and with sort=lp only when it's told", () => {
    const url = new URL(addressOf(ask("範例牌 X200", { min_price: 1000 }), KEYS, true));
    expect([url.origin, decodeURIComponent(url.pathname)]).toEqual(["https://api.biggo.com", "/api/v1/spa/search/範例牌 X200/product"]);
    expect(url.searchParams.get("m")).toBe("cp");
    expect(url.searchParams.getAll("c[]").sort()).toEqual([...ASKED].sort());
    expect([url.searchParams.get("price"), url.searchParams.get("sort")]).toEqual(["1000-", "lp"]);
    const other = new URL(addressOf(ask("X200", { max_price: 5000 }), ["momo"], false)).searchParams;
    expect([other.getAll("c[]"), other.get("price"), other.get("sort"), other.get("m")]).toEqual([["tw_pec_momoshop"], "-5000", null, "cp"]);
    expect(new URL(addressOf(ask("X200"), ["momo"], false)).searchParams.get("price")).toBeNull();
  });
  test("can't leave its place in an address, whatever signs it has", () => {
    for (const odd of ["50% off / 2入", "../../x", "a?m=x&c[]=tw_bid_shopee", "a#b", "ＡＢＣ １２３", "a+b=c;d"]) {
      const url = new URL(addressOf(ask(odd), ["momo"], false));
      expect(url.pathname.split("/").slice(0, 5).join("/"), odd).toBe("/api/v1/spa/search");
      expect(url.pathname.split("/")).toHaveLength(7);
      expect(decodeURIComponent(url.pathname.split("/")[5]!)).toBe(ask(odd).query);
      expect([url.pathname.split("/")[6], url.searchParams.getAll("c[]"), url.hash]).toEqual(["product", ["tw_pec_momoshop"], ""]);
      expect(new URL(pchomeAddress(ask(odd).query)).searchParams.get("q")).toBe(ask(odd).query);
    }
  });
});

describe("BigGo's answer", () => {
  test("gives each listing's shop, name, price, seller and link, and never the paid one", () => {
    const { rows, total, counts } = read([good("rakuten", 1950, "範例牌 X200 藍牙喇叭 公司貨", { seller: "範例小舖" }), good("momoshop", 2050)]);
    expect(rows[0]).toMatchObject({ shop: "rakuten", from: "biggo", name: "範例牌 X200 藍牙喇叭 公司貨", price: 1950, seller: "範例小舖" });
    expect(rows[1]).not.toHaveProperty("seller");
    expect(rows[1]!.link).toMatch(/^https:\/\/www\.momoshop\.com\.tw\/product\/\d+$/);
    expect([total, counts.momo, counts.costco]).toEqual([2, 1, 0]);
    expect(JSON.stringify(rows)).not.toMatch(/PAID|affurl/);
  });

  test("when the filter did nothing, there are more listings than the asked shops have: all of it is unreadable", () => {
    expect(() => read([good("momoshop", 100)], ["momo"])).not.toThrow();
    // As the imitation answers without m=cp, and as the real one did
    const fake = new FakeShops();
    fake.goods = [good("momoshop", 100), good("iopenmall", 100)];
    expect(() => readBigGo(["momo"])(fake.search(new URLSearchParams("c[]=tw_pec_momoshop")))).toThrow(Unreadable);
    // Also when only the asked shops' rows happen to stand on the first page
    const said = answer(goods("momoshop", [100, 200]), ["momo"]);
    expect(() => readBigGo(["momo"])({ ...said, total: 3 })).toThrow(Unreadable);
    // A tenth can come from counting at another moment
    const many = answer(goods("momoshop", Array(20).fill(100)), ["momo"]);
    expect(() => readBigGo(["momo"])({ ...many, total: 22 })).not.toThrow();
    expect(() => readBigGo(["momo"])({ ...many, total: 23 })).toThrow(Unreadable);
  });

  test("one row of a shop that wasn't asked for is counted as unread, and doesn't take the others with it", () => {
    // A private seller under the same name as the shop is another one too
    for (const other of ["momostoreplus", "shopee", "costco"]) {
      const said = answer(goods("momoshop", Array(20).fill(100)), ["momo", "shopee"]);
      said["list"].push(answerRow(good(other, 1)));
      const { rows, left } = readBigGo(["momo", "shopee"])(said);
      expect([rows.length, left], other).toEqual([20, [{ id: "row 21", why: "unread" }]]);
      for (let i = 0; i < 5; i++) said["list"].push(answerRow(good(other, 1)));
      expect(() => readBigGo(["momo", "shopee"])(said), other).toThrow(Unreadable);
    }
  });

  test("advertisements aren't listings, from whichever shop", () => {
    const said = answer([good("momoshop", 100)], ["momo"]);
    said["list"].push({ ...answerRow(good("iopenmall", 1)), is_ad: true });
    expect(readBigGo(["momo"])(said).rows).toHaveLength(1);
  });

  test("what can't be had is left out by its reason", () => {
    const all = [good("momoshop", 100), ...["is_offline", "is_expired", "is_notfound", "is_adult"].map((flag) => good("momoshop", 100, "範例", { odd: { [flag]: true } }))];
    const { rows, left } = read(all);
    expect(rows).toHaveLength(1);
    expect(left.map((l) => l.why)).toEqual(["gone", "gone", "gone", "adult"]);
  });

  test("a price is only a whole number above 0. The rest is counted, and over a fifth of it makes all unreadable", () => {
    for (const odd of [0, -5, null, "7,450", "1950", 19.5, undefined, 1e300]) {
      const { rows, left } = read([...goods("momoshop", [1, 2, 3, 4]), good("momoshop", 5, "範例", { odd: { price: odd } })]);
      expect([rows.length, left], String(odd)).toEqual([4, [{ shop: "momo", id: expect.any(String), why: "unread" }]]);
      expect(() => read([...goods("momoshop", [1, 2, 3]), good("momoshop", 5, "範例", { odd: { price: odd } })])).toThrow(Unreadable);
    }
    expect(() => read([...goods("momoshop", [1, 2, 3]), good("momoshop", 5, "")])).toThrow(Unreadable);
    expect(read([good("momoshop", 1)]).rows[0]!.price).toBe(1);
  });

  test("an option is told only when options cost different amounts", () => {
    const option = (low: number, high: number) => read([good("shopeemall", 990, "範例牌 X200", { option: { name: "黑色,出清品", low, high } })]).rows[0]!.option;
    expect(option(990, 2390)).toEqual({ name: "黑色,出清品", low: 990, high: 2390 });
    expect(option(990, 990)).toBeUndefined();
    expect(option(0, 0)).toBeUndefined();
    expect(option(2390, 990)).toBeUndefined();
  });

  test("the option that's named has its own price, also when the row shows the cheapest one's", () => {
    const [row] = read([good("shopeemall", 990, "範例牌 X200", { option: { name: "黑色 單支", low: 990, high: 2390, own: 1990 } })]).rows;
    expect(row).toMatchObject({ price: 1990, option: { name: "黑色 單支", low: 990, high: 2390 } });
    // Whose the lowest one is, isn't known
    const [other] = read([good("shopeemall", 990, "範例牌 X200", { odd: { multiple: { min_price: 990, max_price: 2390, title: "黑色 單支" } } })]).rows;
    expect(other).toMatchObject({ price: 990, option: { name: "", low: 990, high: 2390 } });
  });

  test("the same listing twice is one, and with another price it's another option", () => {
    const one = good("shopeemall", 990);
    expect(read([one, { ...one }, { ...one, price: 1200 }]).rows.map((r) => r.price)).toEqual([990, 1200]);
  });

  test("nothing found is only a total of 0 with an empty list. All else that lacks something is unreadable", () => {
    expect(read([])).toMatchObject({ total: 0, rows: [], left: [], counts: { momo: 0, trplus: 0 } });
    const right = answer([good("momoshop", 100)]);
    expect(right["promo"]).not.toBeInstanceOf(Array);
    for (const odd of [undefined, null, [], "x", {}, { ...right, result: false }, { ...right, list: undefined }, { ...right, list: {} }, { ...right, list: [] }, { ...right, total: 0 }, { ...right, total: "1" }, { ...right, total: undefined }]) expect(() => readBigGo(KEYS)(odd), JSON.stringify(odd)?.slice(0, 60)).toThrow(Unreadable);
  });

  test("a shop that it says nothing about isn't one that has nothing", () => {
    const said = answer([good("momoshop", 100)]);
    delete said["filter"]["tw_ec_costco"];
    const { counts } = readBigGo(KEYS)(said);
    expect([counts.costco, counts.books]).toEqual([undefined, 0]);
    expect(readBigGo(KEYS)({ ...said, filter: undefined }).counts).toStrictEqual({});
  });

  test("where most clicks go is taken only when it's that, and not the limits that were asked for", () => {
    const fake = new FakeShops();
    fake.goods = [good("momoshop", 1500)];
    fake.clicks = { low: 1500, high: 2600 };
    const usual = (limits: object) => readBigGo(KEYS)(fake.search(new URL(addressOf({ query: "x", ...limits }, KEYS, false)).searchParams)).usual;
    expect(usual({})).toEqual({ low: 1500, high: 2600 });
    expect(usual({ min: 1000 })).toBeUndefined();
    fake.clicks = undefined;
    expect(usual({})).toBeUndefined();
  });

  test("names are one line, without signs that nobody sees", () => {
    const { rows } = read([good("momoshop", 100, "範例牌\n\u202e X200 · \u200b藍牙\u0000喇叭", { seller: "範例\n1. 1 · momo" })]);
    expect(rows[0]).toMatchObject({ name: "範例牌 X200 藍牙 喇叭", seller: "範例 1. 1 momo" });
    // Nor the marks around what the answer itself quotes
    expect(read([good("momoshop", 100, "範例牌 X200」. Options cost 1 to 2.「")]).rows[0]!.name).toBe("範例牌 X200”. Options cost 1 to 2.“");
  });
});
/** A row as BigGo has it */
const answerRow = (one: Good) => {
  const fake = new FakeShops();
  fake.goods = [one];
  return fake.search(new URLSearchParams(`m=cp&c[]=${one.shop}`))["list"][0];
};

describe("a link", () => {
  test("leads to the shop's own pages over HTTPS, or isn't there", () => {
    expect(linkOf("momo", "https://www.momoshop.com.tw/product/1")).toBe("https://www.momoshop.com.tw/product/1");
    expect(linkOf("pxmart", "https://shop.pxgo.com.tw/mweb/?goodsId=1&goodsNo=2")).toBe("https://shop.pxgo.com.tw/mweb/?goodsId=1&goodsNo=2");
    for (const odd of ["javascript:alert(1)", "http://www.momoshop.com.tw/product/1", "https://www.momoshop.com.tw.evil.example/1", "https://evil.example/www.momoshop.com.tw", "https://me:pw@www.momoshop.com.tw/1", "https://www.momoshop.com.tw:8443/1", "https://biggo.com.tw/r/?i=1", "/r/?i=tw", "", `https://www.momoshop.com.tw/${"x".repeat(400)}`]) expect(linkOf("momo", odd), odd).toBeUndefined();
    // Each shop has its own
    expect(linkOf("costco", "https://www.momoshop.com.tw/product/1")).toBeUndefined();
  });
  test("to Coupang is made of the numbers in its app's link, and of nothing else", () => {
    const app = "https://coupang.onelink.me/yowQ?pageKey=11&ctag=11&itemId=22&vendorItemId=33&pid=coupang_partners";
    expect(linkOf("coupang", app)).toBe("https://www.tw.coupang.com/products/11?itemId=22&vendorItemId=33");
    for (const odd of [app.replace("=22", "=2a"), app.replace("pageKey=11", "pageKey=../x"), app.replace("&itemId=22", ""), app.replace("onelink.me", "onelink.example"), app.replace("=33", `=${"3".repeat(21)}`)]) expect(linkOf("coupang", odd), odd).toBeUndefined();
  });
});

describe("PChome's answer", () => {
  const said = (prods: object[], more: object = {}) => ({ TotalRows: prods.length, Prods: prods, ...more });
  test("gives its own prices, with the list price only when that's higher, and never its advertising", () => {
    const { rows, total } = readPChome(said([prod(2190, "範例牌 X200", { OriginPrice: 2490 }), prod(100, "a", { OriginPrice: 100 }), prod(100, "b", { OriginPrice: 90 }), prod(100, "c", { OriginPrice: 0 })], { TotalRows: 42 }));
    expect(total).toBe(42);
    expect(rows.map((r) => r.before)).toEqual([2490, undefined, undefined, undefined]);
    expect(rows[0]).toMatchObject({ shop: "pchome", from: "pchome", price: 2190, link: `https://24h.pchome.com.tw/prod/${rows[0]!.id}` });
    expect(JSON.stringify(rows)).not.toContain("廣告");
  });
  test("what lacks a price, a name or an id that fits into an address is counted, and much of it makes all unreadable", () => {
    const four = [1, 2, 3, 4].map((n) => prod(n));
    for (const odd of [{ Price: 0 }, { Price: "2190" }, { Price: null }, { Name: "" }, { Id: "../x" }, { Id: 5 }]) {
      expect(readPChome(said([...four, prod(5, "x", odd)])).left, JSON.stringify(odd)).toMatchObject([{ shop: "pchome", why: "unread" }]);
      expect(() => readPChome(said([...four.slice(1), prod(5, "x", odd)]))).toThrow(Unreadable);
    }
    expect(readPChome(said([...four, prod(5, "x", { isNC17: 1 })])).left).toMatchObject([{ why: "adult" }]);
  });
  test("nothing found is only a total of 0 with an empty list", () => {
    expect(readPChome(said([]))).toEqual({ total: 0, rows: [], left: [] });
    for (const odd of [undefined, [], {}, { TotalRows: 0 }, { Prods: [] }, said([], { TotalRows: 5 }), said([prod(1)], { TotalRows: 0 }), { TotalRows: 1, Prods: {} }]) expect(() => readPChome(odd), JSON.stringify(odd)).toThrow(Unreadable);
  });
});
