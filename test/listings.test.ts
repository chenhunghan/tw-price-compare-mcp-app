/** What's set aside, what comes first, and that every listing that was read is in exactly one place. All names and prices are made up. */
import { describe, expect, test } from "vitest";
import { type Aside, isFarBelow, middle, sort } from "../src/groups.ts";
import { holeOf, type Listings, listingsOf, spread } from "../src/listings.ts";
import { type Asked, questionOf } from "../src/shops/ask.ts";
import type { FromBigGo } from "../src/shops/biggo.ts";
import type { Key } from "../src/shops/names.ts";
import type { FromPChome } from "../src/shops/pchome.ts";
import type { Left, Row } from "../src/shops/row.ts";
import type { Seen } from "../src/steps.ts";

let latest = 0;
const row = (price: number, name = "範例牌 X200 藍牙喇叭", more: Partial<Row> = {}): Row => ({ shop: "momo", from: "biggo", id: String(++latest), name, price, ...more });
const ask = (query = "範例牌 X200", more: Partial<Asked> = {}) => questionOf({ query, ...more });
/** Where a name goes among five that cost 2,000 */
function placeOf(name: string, price = 2000, query = "範例牌 X200", option?: string): Aside | "fit" | "maybe" | "other" {
  const it = row(price, name, option ? { option: { name: option, low: price, high: price + 1 } } : {});
  const { fit, maybe, aside, other } = sort([...Array.from({ length: 5 }, () => row(2000, `${query} 藍牙喇叭`)), it], ask(query));
  if (fit.includes(it)) return "fit";
  if (maybe.includes(it)) return "maybe";
  if (other.includes(it)) return "other";
  return (Object.keys(aside) as Aside[]).find((group) => aside[group].includes(it))!;
}

describe("by the words in its name", () => {
  test("used, opened and old ones are set aside, and unopened ones aren't", () => {
    for (const word of ["二手", "福利品", "中古", "整新機", "翻新", "拆封", "已拆封福利", "展示機", "出清品", "9成新", "(箱損品)", "盒損", "即期品", "瑕疵", "遺憾品", "整備品", "官換機"]) expect(placeOf(`範例牌 X200 藍牙喇叭 ${word}`), word).toBe("used");
    for (const word of ["全新未拆封", "全新未拆", "未拆封", "非二手", "拆封後不退", "拆封不退", "瑕疵換新", "瑕疵可退", "夏季出清", "中古風", "附展示支架", "不是福利品", "並非中古"]) expect(placeOf(`範例牌 X200 藍牙喇叭 ${word}`), word).toBe("fit");
  });
  test("a used option in a listing that looks new is used too", () => {
    expect(placeOf("範例牌 X200 藍牙喇叭 原廠公司貨 保證正品", 990, undefined, "黑色,出清品：外觀8成新")).toBe("used");
    expect(placeOf("範例牌 X200 藍牙喇叭 原廠公司貨 保證正品", 1990, undefined, "黑色 單支")).toBe("fit");
  });
  test("a repair, a deposit and a wanted one aren't the product for sale, whatever they cost", () => {
    for (const word of ["維修", "清潔 保養", "清潔保養", "求購", "徵求", "客製化", "客製化賣場", "訂金", "請勿下單", "兌換專用", "加價購", "補差價", "補差額", "空盒", "出租"]) expect(placeOf(`範例牌 X200 藍牙喇叭 ${word}`), word).toBe("sale");
    for (const word of ["保固維修中心", "台灣維修據點", "免訂金", "可到府維修", "訂金不退", "客製化電腦", "客製化 電競電腦"]) expect(placeOf(`範例牌 X200 藍牙喇叭 ${word}`), word).toBe("fit");
  });
  test("covers and parts only when they're cheap too: the product with a cover costs what the product costs", () => {
    const parts = ["保護殼", "保護套", "保護貼", "保護膜", "保護墊", "耳機殼", "耳機套", "防摔殼", "手機殼", "磁吸殼", "透明殼", "皮套", "玻璃貼", "玻璃膜", "鏡頭貼", "螢幕貼", "包膜", "防丟繩", "掛繩", "綁帶", "錶帶", "耳塞", "耳帽", "充電線", "充電盒", "充電座", "傳輸線", "支架", "電池", "刷頭", "邊刷", "集塵袋", "濾網", "濾心", "耗材", "遙控器", "防塵罩", "防塵套", "雨罩", "坐墊套", "蒸架", "清潔劑", "清潔錠", "除臭劑"];
    for (const word of [...parts, "單耳", "補配", "專用 掛繩", "替換", "替換濾網", "適用", "專用"]) {
      expect(placeOf(`範例牌 X200 ${word}`, 290), word).toBe("part");
      expect(placeOf(`${word}組 範例牌 X200 藍牙喇叭`, 1900), word).toBe("fit");
    }
    expect(placeOf("範例牌 X200 專用型 藍牙喇叭", 2000)).toBe("fit");
    // It only comes along, or is a part of how it's made
    for (const word of ["附保護殼", "贈掛繩", "可替換濾網", "耳塞式", "適用6坪", "鋰電池", "電池容量大"]) expect(placeOf(`範例牌 X200 藍牙喇叭 ${word}`, 290), word).toBe("fit");
    // Exactly 70 % of the usual price is never far below it
    expect([placeOf("範例牌 X200 保護殼", 1399), placeOf("範例牌 X200 保護殼", 1400)]).toEqual(["part", "fit"]);
  });
  test("without a model number any price is possible, so an accessory's word is a doubt", () => {
    expect(placeOf("範例牌 吸塵器 集塵袋 10入", 1900, "吸塵器")).toBe("maybe");
    expect(placeOf("範例牌 吸塵器 集塵袋 10入", 190, "吸塵器")).toBe("part");
    expect(placeOf("範例牌 吸塵器 附集塵袋", 1900, "吸塵器")).toBe("fit");
    // Whoever asks for that gets it
    expect(placeOf("範例牌 吸塵器 集塵袋 10入", 190, "吸塵器 集塵袋")).toBe("fit");
  });
  test("the usual price is that of the ones without a doubt, when there are some", () => {
    const cover = row(900, "範例牌 X200 喇叭 保護殼");
    const { aside } = sort([row(2000, "範例牌 X200 喇叭"), ...Array.from({ length: 5 }, () => row(100, "別牌 X200 雨傘")), cover], ask("範例牌 X200 喇叭"));
    expect(aside.part).toEqual([cover]);
  });
  test("when there's nothing but covers, they're covers", () => {
    const { fit, aside } = sort([row(190, "範例牌 X200 保護殼"), row(290, "範例牌 X200 保護套")], ask());
    expect([fit.length, aside.part.length]).toEqual([0, 2]);
  });
  test("whoever asks for a cover or a used one gets it", () => {
    expect(placeOf("範例牌 X200 保護殼", 190, "範例牌 X200 保護殼")).toBe("fit");
    expect(placeOf("範例牌 X200 二手 9成新", 900, "範例牌 X200 二手")).toBe("fit");
    expect(placeOf("適用 範例牌 X200 保護殼", 190, "範例牌 X200 保護殼")).toBe("fit");
    // … but no used cover
    expect(placeOf("範例牌 X200 保護殼 二手", 90, "範例牌 X200 保護殼")).toBe("used");
  });
  test("another model, and another size's price, are set aside", () => {
    expect(placeOf("範例牌 X200 Pro 藍牙喇叭")).toBe("model");
    expect(placeOf("範例牌 X200 Pro 藍牙喇叭", 2000, "範例牌 X200 Pro")).toBe("fit");
    expect(placeOf("範例牌紙尿褲 M/L/XL", 500, "範例牌 紙尿褲 L", "M 44片")).toBe("model");
    expect(placeOf("範例牌紙尿褲 M/L/XL", 500, "範例牌 紙尿褲 L", "L 40片")).toBe("fit");
  });
  test("another model is counted apart, whatever else it is", () => {
    for (const name of ["範例牌 X2000 藍牙喇叭", "範例牌 藍牙喇叭", "範例牌 X300 二手"]) expect(placeOf(name), name).toBe("other");
  });
  test("what lacks a word is doubtful, also with the model number and at the usual price: a motor can cost that too", () => {
    const query = "範例牌 X200 喇叭";
    for (const price of [1400, 2000, 2857]) expect(placeOf("範例牌 X200 黑色", price, query), String(price)).toBe("maybe");
    expect(placeOf("別牌 X200 喇叭", 2000, query)).toBe("maybe");
    expect(placeOf("範例牌 X200", 2000, "範例牌 X200 256GB")).toBe("maybe");
    const it = row(2000, "範例牌 X200 黑色");
    const { fit, doubts } = sort([...Array.from({ length: 3 }, () => row(2000, query)), it], ask(query));
    expect([fit.length, doubts.get(it)]).toEqual([3, { lacks: ["喇叭"], says: [] }]);
  });
  test("used ones and other variants stay set aside when a word is missing too", () => {
    expect(placeOf("範例牌 X200 二手", 2000, "範例牌 X200 喇叭")).toBe("used");
    expect(placeOf("範例牌 X200 Pro", 2000, "範例牌 X200 喇叭")).toBe("model");
  });
  test("the likely ones come first among the doubtful, and otherwise the source's order stays", () => {
    const names = ["別牌 雨傘", "別牌 藍牙耳罩", "別牌 防水喇叭墊", "別牌 喇叭", "範例牌 藍牙音箱", "範例牌 藍牙喇叭架"];
    const { maybe } = sort(names.map((name) => row(500, name)), ask("範例牌 藍牙喇叭"));
    expect(maybe.map((r) => r.name)).toEqual(["別牌 藍牙耳罩", "別牌 喇叭", "範例牌 藍牙喇叭架", "別牌 雨傘", "別牌 防水喇叭墊"]);
  });
});

describe("prices", () => {
  test("say something only when at least five fit", () => {
    expect([spread([]), spread([1, 1, 1, 1]), spread([1, 1, 1, 1, 1])]).toEqual(["few", "few", "close"]);
  });
  test("are close when the upper quarter begins at most 1.3 times above the lower one", () => {
    expect(spread([1000, 1000, 1200, 1300, 1300])).toBe("close");
    expect(spread([1000, 1000, 1200, 1301, 1301])).toBe("apart");
    // One bait and one set among many change nothing
    expect(spread([1, 1000, 1000, 1000, 1050, 1100, 1100, 1100, 1100, 1100, 9999])).toBe("close");
    expect(spread([1, 1000, 1000, 1000, 1000])).toBe("close");
  });
  test("aren't close when a fifth is far below: the dear ones may be sets", () => {
    const dear = Array.from({ length: 12 }, (_, i) => 1600 + i * 50);
    expect(spread([899, 899, ...dear])).toBe("close");
    expect(spread([899, 899, 1200, ...dear])).toBe("apart");
  });
  test("in two groups are apart, also when they're few: films for a phone and the phone", () => {
    expect(spread([...Array(8).fill(290), 30_000, 30_000])).toBe("apart");
    expect(spread([290, 30_000])).toBe("apart");
    expect(holeOf([310, 290, 30_000, 31_000])).toEqual([310, 30_000]);
    // From three times the price on. The widest one counts
    expect([holeOf([1000, 2999]), holeOf([1000, 3000]), holeOf([100, 400, 4000])]).toEqual([undefined, [1000, 3000], [400, 4000]]);
    // A tenth above is a group, less is a set. A fifth below is one, less is bait, and so is one alone
    expect([holeOf([...Array(9).fill(100), 900]), holeOf([...Array(10).fill(100), 900])]).toEqual([[100, 900], undefined]);
    expect([holeOf([1, 1, ...Array(8).fill(900)]), holeOf([1, 1, ...Array(9).fill(900)]), holeOf([1, ...Array(4).fill(900)])]).toEqual([[1, 900], undefined, undefined]);
  });
  test("have a middle, and 70 % of it is still not far below", () => {
    expect([middle([3, 1, 2]), middle([4, 1, 2, 3]), middle([5])]).toEqual([2, 2.5, 5]);
    expect([isFarBelow(700, 1000), isFarBelow(699, 1000)]).toEqual([false, true]);
  });
});

/** What two sources said */
function seen({ rows = [], left = [], counts = {}, total = rows.length + left.length }: { rows?: Row[]; left?: Left[]; counts?: Partial<Record<Key, number>>; total?: number } = {}, pchome?: Partial<FromPChome>): Seen {
  const index: FromBigGo = { rows, left, counts, total, prices: [] };
  const own: FromPChome = { rows: [], left: [], total: (pchome?.rows?.length ?? 0) + (pchome?.left?.length ?? 0), ...pchome };
  return { biggo: { state: "read", read: { at: 0, value: [index] } }, missed: [], pchome: pchome ? { state: "read", read: { at: 0, value: own } } : { state: "not asked" } };
}
const own = (price: number, name?: string, more: Partial<Row> = {}) => row(price, name, { shop: "pchome", from: "pchome", ...more });

describe("the listings of both sources", () => {
  test("a product that both have is there once, with PChome's own price, also when BigGo calls it gone", () => {
    const mine = [own(2190), own(2290)];
    const { main, left } = listingsOf(ask(), seen({ rows: [row(1, undefined, { shop: "pchome", id: mine[0]!.id }), row(1, undefined, { shop: "pchome", id: "other" })], left: [{ shop: "pchome", id: mine[1]!.id, why: "gone" }] }, { rows: mine }));
    expect(main.map((r) => [r.price, r.from])).toEqual([[1, "biggo"], [2190, "pchome"], [2290, "pchome"]]);
    // The first of each source before the second ones
    expect(listingsOf(ask(), seen({ rows: [row(1), row(2), row(3)] }, { rows: mine })).main.map((r) => r.price)).toEqual([1, 2190, 2, 2290, 3]);
    expect(left).toEqual([]);
    // Another shop's product with the same number is another one
    expect(listingsOf(ask(), seen({ rows: [row(5, undefined, { id: mine[0]!.id })] }, { rows: mine })).main).toHaveLength(3);
  });

  test("what costs far less than the rest goes to its own part, when the prices are close", () => {
    const rows = [1, 1390, 1400, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2100].map((price) => row(price));
    const { main, cheap, prices } = listingsOf(ask(), seen({ rows: rows.filter((r) => r.price !== 1390) }));
    expect([prices, cheap.map((r) => r.price), main.length]).toEqual(["close", [1], 9]);
    const few = listingsOf(ask(), seen({ rows: rows.slice(1, 5) }));
    expect([few.prices, few.cheap, few.main.length]).toEqual(["few", [], 4]);
  });

  test("PChome's listings outside of the limits are left out and counted", () => {
    const { main, outside } = listingsOf(ask(undefined, { min_price: 1000, max_price: 2000 }), seen({}, { rows: [own(999), own(1000), own(2000), own(2001)] }));
    expect([main.map((r) => r.price), outside.map((r) => r.price)]).toEqual([[1000, 2000], [999, 2001]]);
  });

  test("each shop is in one state, by what's known of it", () => {
    const counts = { momo: 12, coupang: 3, yahoo: 2, rakuten: 1, costco: 0, books: 4 };
    const { shops } = listingsOf(ask(), seen({ rows: [row(2000), row(2000, "範例牌 X300", { shop: "rakuten" }), row(2000, "別牌 X200", { shop: "cosmed" }), row(900, "範例牌 X200 二手", { shop: "books" })], left: [{ shop: "yahoo", id: "1", why: "gone" }], counts, total: 22 }, { rows: [] }));
    expect(shops).toMatchObject({ shown: ["momo"], maybe: ["cosmed"], unfit: ["rakuten"], aside: ["yahoo", "books"], unseen: ["coupang"], none: ["pchome", "costco"] });
    expect(Object.values(shops).flat()).toHaveLength(16);
    expect(shops.unknown).toContain("trplus");
  });

  test("a shop is in no state when its source didn't answer", () => {
    const failed: Seen["biggo"] = { state: "trouble", trouble: { kind: "silent", until: 1 } };
    const one = listingsOf(ask(), { ...seen({}, { rows: [own(2000)] }), biggo: failed });
    expect(Object.values(one.shops).flat()).toEqual(["pchome"]);
    const other = listingsOf(ask(), { ...seen({ counts: { pchome: 5 } }), pchome: failed });
    expect(other.shops.unseen).toEqual(["pchome"]);
  });

  test("every listing that came is in exactly one place, and the sums are right", () => {
    const names = ["範例牌 X200 藍牙喇叭", "範例牌 X200 保護殼", "範例牌 X200 二手", "範例牌 X200 維修", "範例牌 X200 Pro", "範例牌 X300", "範例牌 X200 專用型", "別牌 X200", "X200"];
    let n = 7;
    const random = (most: number) => (n = (n * 48_271) % 2_147_483_647) % most;
    for (let round = 0; round < 200; round++) {
      const make = (from: Row["from"]) => Array.from({ length: random(20) }, () => row([1, 300, 1390, 2000, 2050, 9000][random(6)]!, names[random(names.length)]!, from === "pchome" ? { shop: "pchome", from } : { shop: (["momo", "pchome", "costco"] as const)[random(3)]! }));
      const [rows, mine] = [make("biggo"), make("pchome")];
      const left: Left[] = Array.from({ length: random(4) }, (_, i) => ({ shop: "momo", id: `left ${i}`, why: (["gone", "adult", "unread"] as const)[random(3)]! }));
      const l: Listings = listingsOf(ask(undefined, random(2) ? { min_price: 500 } : {}), seen({ rows, left }, { rows: mine }));
      const places = [...l.main, ...l.cheap, ...l.maybe, ...Object.values(l.aside).flat(), ...l.other, ...l.outside];
      expect(places).toHaveLength(rows.length + mine.length);
      expect(new Set(places).size).toBe(places.length);
      expect(l.left).toHaveLength(left.length);
      // Nothing with a doubt is without its reason
      for (const r of l.maybe) expect(l.doubts.get(r)).toBeDefined();
    }
  });
});
