/** What the answers say, word by word where it matters. */
import { describe, expect, test } from "vitest";
import { MOST_CHARACTERS } from "../src/text.ts";
import { BIGGO, type Good, good, goods, PCHOME, prod } from "./emulator/shops.ts";
import { program } from "./support/setup.ts";

const ALL = ["momoshop", "coupang", "shopeemall", "ybuy", "rakuten", "etmall", "pxmart", "costco", "uniprosperity", "cosmed", "watsons", "tkec", "myfone", "books", "trplus"];
const about = (all: Good[], prods: object[] = []) => {
  const p = program();
  p.shops.goods = all;
  p.shops.prods = prods;
  return p;
};
const X200 = "範例牌 X200 藍牙喇叭";
/** The lines of the first list */
const list = (text: string): string[] => text.split("\n").filter((line) => /^\d+\. /.test(line));

describe("close prices", () => {
  test("give each shop's cheapest that fits, the cheapest shop first, however many a shop has", async () => {
    const p = about([good("rakuten", 2250, X200, { seller: "範例商行" }), good("rakuten", 1950, `${X200} 公司貨`, { seller: "範例小舖" }), good("momoshop", 2050), ...goods("ybuy", Array.from({ length: 18 }, (_, i) => 2100 + i))], [prod(2190, X200, { OriginPrice: 2490 })]);
    const text = await p.search({ min_price: 1000 });
    expect(text).toMatch(/^範例牌 X200 · from NT\$1,000 · prices in NT\$ as listed, read 26 December 2026, 21:43 Taiwan time\n\nThe names tell whether it's the product itself\. Each shop's cheapest with all your words, of the listings that were read:\n1\. /);
    expect(list(text)).toEqual([
      `1. 1,950 · 樂天市場, 範例小舖 · ${X200} 公司貨 · 1 more here, 2,250`,
      `2. 2,050 · momo · ${X200}`,
      `3. 2,100 · Yahoo購物中心 · ${X200} · 17 more here, 2,101 to 2,117`,
      `4. 2,190 (list price 2,490) · PChome · ${X200}`,
    ]);
    expect(text).toMatch(/公司貨 · 1 more here, 2,250\n {3}https:\/\/www\.rakuten\.com\.tw\/shop\/exampleshop\/product\/\d+\/\n2\. /);
    expect(text).toContain("None listed for these words: Coupang, 蝦皮商城, 東森購物, 全聯, Costco, 萬家福, 康是美, 屈臣氏, 燦坤, myfone, 博客來, 特力屋. That's many, so other or fewer words may bring more.");
    expect(text).not.toContain("NOT ALL");
    expect(text.split("\n").at(-1)).toBe("PChome's prices are its own. All others come from BigGo's index, not from the shops, and nobody knows how old they are. Without shipping, coupons and member prices. Check on the shop's page before buying.");
  });

  test("what costs far less has its own part, and is never the first", async () => {
    const p = about([good("shopeemall", 1090, X200, { option: { name: "黑色 單支", low: 1090, high: 2390 } }), ...goods("momoshop", Array(9).fill(2050))]);
    const text = await p.search();
    expect(list(text)).toEqual([`1. 2,050 · momo · ${X200} · 8 more here, 2,050`]);
    expect(text).toMatch(new RegExp(`Much cheaper than the others, so look closely what it is:\n- 1,090 · 蝦皮商城 · ${X200}\n {3}That's the price of one option: 「黑色 單支」\\. Options cost 1,090 to 2,390\\.\n {3}https://shopee`));
  });

  test("an option without a name is still one option", async () => {
    const text = await about([good("momoshop", 1090, X200, { option: { name: "", low: 1090, high: 2390 } })]).search();
    expect(text).toContain("That's the price of one option, and its name isn't given. Options cost 1,090 to 2,390.");
  });
});

describe("prices far apart", () => {
  test("give the first ones of each shop in the source's order, call none the cheapest, and say what to do", async () => {
    const p = about([...goods("momoshop", [2000, 500, 700]), ...goods("costco", [1500, 900])]);
    p.shops.clicks = { low: 600, high: 3500 };
    const text = await p.search();
    expect(text).toContain("Prices from 500 to 2,000: these can be different products or pack sizes, so none is called the cheapest. Name a model or size to compare one. Most people click on 600 to 3,500. The first ones of each shop, as the source orders them:\n1. 2,000 · momo");
    expect(list(text).map((line) => line.slice(0, 11))).toEqual(["1. 2,000 · ", "2. 500 · mo", "3. 700 · mo", "4. 1,500 · ", "5. 900 · Co"]);
    expect(text).not.toContain("Each shop's cheapest");
  });
  test("in two groups say where the hole is, and that nobody knows which is the product", async () => {
    for (const phones of [[30_000, 30_500], [30_000]]) {
      const text = await about([...goods("ybuy", Array(8).fill(290)), ...goods("momoshop", phones)]).search();
      expect(text).toContain("No listing costs between 290 and 30,000, so these are different things, such as an accessory and the product, or one piece and a set. So none is the cheapest.");
      expect(text).not.toContain("cheapest with all your words");
    }
    const few = await about([good("ybuy", 290), good("momoshop", 30_000)]).search();
    expect(few).toContain("No listing costs between 290 and 30,000");
    // One among many is too few for a group. Then the many are looked at with a warning
    const many = await about([...goods("ybuy", Array(12).fill(290)), good("momoshop", 30_000)]).search();
    expect(many).toContain("1 costs far more, up to 30,000: look whether these are the product itself. The names tell whether it's the product itself. Each shop's cheapest with all your words, of the listings that were read:");
  });
  test("give no more than 16 lines, and every shop its first before any has its second", async () => {
    const p = about(ALL.slice(0, 12).flatMap((shop, i) => goods(shop, [500 * (i + 1), 9000])));
    const text = await p.search();
    expect(list(text)).toHaveLength(16);
    for (const name of ["momo", "Coupang", "蝦皮商城", "Yahoo購物中心", "樂天市場", "東森購物", "全聯", "Costco", "萬家福", "康是美", "屈臣氏", "燦坤"]) expect(list(text).some((line) => line.includes(` · ${name} · `)), name).toBe(true);
    expect(text).toContain("1 more here, 9,000");
  });
});

test("fewer than five that fit are shown by price, and it's said that this says little", async () => {
  expect(await about(goods("momoshop", [2100, 2000, 800, 4000])).search()).toMatch(/Only 4 listings have all words and no doubt, too few to tell which price is usual\. By price:\n1\. 800 · momo[\s\S]+\n4\. 4,000/);
  expect(await about(goods("momoshop", [2100])).search()).toContain("Only one listing has all words and no doubt, so whether its price is usual can't be told:\n1. 2,100");
});

test("a name with several sizes says so, unless the option is told", async () => {
  const p = about([good("momoshop", 500, "範例牌 紙尿褲 M/L/XL"), good("costco", 510, "範例牌 紙尿褲 L號"), good("shopeemall", 520, "範例牌 紙尿褲 M/L/XL", { option: { name: "L 40片", low: 510, high: 600 } })]);
  expect(list(await p.search({ query: "範例牌 紙尿褲 L" }))).toEqual(["1. 500 · momo · 範例牌 紙尿褲 M/L/XL · names several sizes or models", "2. 510 · Costco · 範例牌 紙尿褲 L號", "3. 520 · 蝦皮商城 · 範例牌 紙尿褲 M/L/XL"]);
});

describe("listings with a doubt", () => {
  const sheets = (n: number, shop = "momoshop") => goods(shop, Array.from({ length: n }, (_, i) => 300 + i), "範例牌 抽取式衛生紙");
  test("stand below the others with their reason, and never lead or count as the cheapest, however cheap", async () => {
    const p = about([good("costco", 10, "範例牌 平版衛生紙"), ...sheets(6), good("ybuy", 20, "範例牌 抽取式衛生紙架")]);
    const text = await p.search({ query: "抽取式衛生紙" });
    expect(list(text)).toEqual(["1. 300 · momo · 範例牌 抽取式衛生紙 · 5 more here, 301 to 305"]);
    expect(text).toMatch(/Not sure, the names tell\. The likely ones first, not by price:\n- 10 · Costco · 範例牌 平版衛生紙 · doesn't say 「抽取式」\n.+\n- 20 · Yahoo購物中心 · 範例牌 抽取式衛生紙架 · says 「抽取式衛生紙架」/);
    expect(text).toContain("Seen, but only with a doubt: Yahoo購物中心, Costco.");
    expect(text).not.toContain("Set aside");
  });
  test("are eight beside many others, 16 when there are few others, and one of each shop that has nothing else comes first", async () => {
    const unsure = (n: number) => goods("momoshop", Array(n).fill(200), "範例牌 平版衛生紙");
    const lines = (text: string) => text.split("\n").filter((line) => line.startsWith("- "));
    const some = await about([...sheets(5), ...unsure(18), good("costco", 210, "範例牌 平版衛生紙")]).search({ query: "抽取式衛生紙" });
    expect(lines(some)).toHaveLength(8);
    expect(lines(some)[7]).toContain("210 · Costco");
    expect(some).toContain("not by price (11 more, some with all=true):");
    const few = await about([...sheets(4), ...unsure(19)]).search({ query: "抽取式衛生紙" });
    expect(lines(few)).toHaveLength(16);
    expect(few).toContain("Shops may call the product so, or these are something else.");
    expect(lines(await about([...sheets(5), ...unsure(18)]).search({ query: "抽取式衛生紙", all: true }))).toHaveLength(16);
  });
  test("one with the model number at nearly the usual price isn't its shop's cheapest, and isn't counted as clear", async () => {
    const vacuums = (n: number) => goods("momoshop", Array(n).fill(15_000), "範例牌 V12 吸塵器");
    const motor = good("costco", 12_000, "範例牌 V12 主機馬達");
    const text = await about([motor, ...vacuums(5)]).search({ query: "範例牌 V12 吸塵器" });
    expect(list(text)).toEqual(["1. 15,000 · momo · 範例牌 V12 吸塵器 · 4 more here, 15,000"]);
    expect(text).toContain("- 12,000 · Costco · 範例牌 V12 主機馬達 · doesn't say 「吸塵器」");
    expect(await about([motor, ...vacuums(3)]).search({ query: "範例牌 V12 吸塵器" })).toContain("Only 3 listings have all words and no doubt");
  });
  test("what's asked is told when it isn't what was typed", async () => {
    const p = about(goods("momoshop", [2050], "範例牌 除濕機"));
    expect(await p.search({ query: "便宜的除湿机" })).toMatch(/^除濕機 \(searched instead of “便宜的除湿机”\) · prices/);
    expect(decodeURIComponent(p.shops.at(BIGGO)[0]!.path)).toContain("/search/除濕機/product");
  });
});

describe("what isn't in the list", () => {
  test("is counted by its reason with its prices, and shown when that's asked for", async () => {
    const p = about([...goods("momoshop", Array(6).fill(2050)), good("costco", 1200, `${X200} 福利品`), good("costco", 1500, `${X200} 展示機`), good("ybuy", 190, "範例牌 X200 保護殼"), good("ybuy", 500, "範例牌 X200 維修"), good("books", 99, "範例牌 音響手冊"), good("books", 2050, X200, { isGone: true })], [prod(2100), prod(50)]);
    const text = await p.search({ min_price: 90 });
    expect(text).toContain("Set aside by their names: 1 not the product for sale (repair, deposit and so on) (500), 2 used, opened or near their date (1,200 to 1,500), 1 accessory or part (190), 1 of another brand, model, version or size (99). all=true shows them.");
    expect(text).toContain("Left out: 1 no longer sold, 1 outside of the price limits.");
    expect(text).toContain("Seen, but all set aside or left out: Yahoo購物中心, Costco, 博客來.");
    expect(list(text).join()).not.toMatch(/福利|展示|保護殼|維修/);
    const all = await p.search({ min_price: 90, all: true });
    for (const said of ["Set aside, 2 used, opened or near their date (1,200 to 1,500):\n- 1,200 · Costco", "Set aside, 1 accessory or part (190):\n- 190 · Yahoo購物中心", "Set aside, 1 of another brand, model, version or size (99):\n- 99 · 博客來"]) expect(all).toContain(said);
    expect(all).not.toContain("all=true");
    expect(list(all)).toEqual(list(text));
  });

  test("a shop with only other models isn't one without listings", async () => {
    const text = await about([...goods("momoshop", [2050, 2060]), ...goods("costco", [900, 950], "範例牌 X300")]).search();
    expect(text).toContain("Seen, but only other products: Costco.");
    const three = await about([...goods("momoshop", [2050]), ...goods("costco", [2060])]).search({ shops: ["momo", "costco", "books"] });
    expect(three).toMatch(/None listed for these words: 博客來\.$/m);
    expect(text).not.toMatch(/None listed:[^\n]*Costco/);
  });

  test("a shop that BigGo says nothing about isn't one without listings either", async () => {
    const p = about(goods("momoshop", [2050]));
    p.shops.instead = ({ host, path }) => {
      if (host !== BIGGO) return undefined;
      const body = p.shops.search(new URL(path, "http://x").searchParams);
      delete body["filter"]["tw_ec_costco"];
      return { status: 200, body };
    };
    const text = await p.search();
    expect(text).toContain("BigGo said nothing about: Costco.");
    expect(text).not.toMatch(/None listed:[^\n]*Costco/);
  });

  test("a limit is advised when much of it wasn't the product and more is left, and not with a limit already", async () => {
    const covers = goods("momoshop", Array(20).fill(190), "範例牌 X200 保護殼");
    const p = about([...goods("costco", Array(5).fill(2050)), ...covers]);
    expect(await p.search()).not.toContain("min_price");
    p.shops.goods.push(...covers.map((c) => ({ ...c, id: `${c.id}9` })));
    expect(await p.search({ query: "X200" })).toContain("Ask again with a min_price of about half the usual price: that takes out covers, parts and bait. Each shop's cheapest");
    expect(await p.search({ query: "X200", min_price: 100 })).not.toContain("Ask again with a min_price");
  });
});

describe("what's told of the sources", () => {
  test("is true for a question that asks only one of them", async () => {
    const other = goods("momoshop", Array(6).fill(300), "別牌 雨傘");
    const text = await about(other).search({ shops: ["momo"] });
    expect(text).toContain("Hardly any of BigGo's listings has a word of the question, so they may be something else.");
    expect(text).not.toContain("PChome");
    expect(text).toContain("All prices come from BigGo's index");
    const own = await about([], [prod(2050)]).search({ shops: ["pchome"] });
    expect(own).toContain("These prices are PChome's own.");
    expect(own).not.toContain("BigGo");
  });
  test("PChome has as many listings as the source that knows of them says, and never 0 that weren't seen", async () => {
    // BigGo has seven of PChome's, and none came. PChome's own search has none for these words
    const p = about([...goods("costco", Array(25).fill(2050)), ...goods("pchome24h", Array(7).fill(2050))]);
    const text = await p.search();
    expect(text).toContain("Listed but not seen here: PChome (7).");
    expect(text).not.toContain("(0)");
  });
  test("PChome doesn't know the price limits, and that's said with its number", async () => {
    const many = (min_price?: number) => about([], Array.from({ length: 30 }, () => prod(2050))).search({ shops: ["pchome"], ...(min_price && { min_price }) });
    expect(await many(1000)).toContain("NOT ALL: only 20 of PChome's 30 at any price were read.");
    expect(await many()).toContain("NOT ALL: only 20 of PChome's 30 were read.");
    const some = (min_price?: number) => about(goods("momoshop", Array(30).fill(2050))).search({ shops: ["momo"], ...(min_price && { min_price }) });
    expect(await some(1000)).toMatch(/only 25 of BigGo's 30 listings were read\. BigGo gave its 25 cheapest within the limits first\.$/m);
    expect(await some()).toMatch(/only 25 of BigGo's 30 listings were read\.$/m);
  });
  test("a limit is advised when more than a third wasn't the product, and not at a third", async () => {
    const ask = (covers: number) => {
      const p = about([...goods("costco", Array(10).fill(2050)), ...goods("momoshop", Array(covers).fill(190), "範例牌 X200 保護殼")]);
      p.shops.instead = ({ host, path }) => (host === BIGGO ? { status: 200, body: { ...p.shops.search(new URL(path, "http://x").searchParams), total: 900, filter: Object.fromEntries(ALL.map((id) => [id === "momoshop" ? "tw_ec_momoshop" : id, { count: 0 }])) } } : undefined);
      return p.search({ shops: ["momo", "costco"] });
    };
    expect(await ask(5)).not.toContain("min_price");
    expect(await ask(6)).toContain("Ask again with a min_price");
  });
});

describe("nothing found, no answer and a refusal are three things", () => {
  test("nothing found is said only when both answered so", async () => {
    const nothing = "Nothing found at the 16 shops. One word that shops write otherwise is enough for that, so ask again with fewer or other words.";
    expect(await about([]).search()).toContain(nothing);
    expect(await about([]).search({ min_price: 5 })).toContain("Nothing found at the 16 shops within these price limits.");
    expect(await about([]).search({ shops: ["momo", "costco"] })).toContain("Nothing found at momo, Costco.");
    for (const failure of [{ status: 403 }, { status: 500 }, { status: 200, body: "<html>" }, { status: 200, body: "{}" }]) {
      for (const down of [BIGGO, PCHOME]) {
        const p = about([]);
        p.shops.instead = ({ host }) => (host === down ? failure : undefined);
        const text = await p.search();
        expect(text).toMatch(down === BIGGO ? /^BigGo (refused|didn't|answered)/m : /^PChome (refused|didn't|answered)/m);
        expect(text).not.toMatch(/Nothing found at (the 16|momo.*PChome|PChome.*momo)/);
        if (down === BIGGO) expect(text).toContain("Nothing found at PChome.\n");
        else {
          expect(text).toContain("Nothing found at momo, Coupang");
          expect(text).not.toContain("Its prices here");
        }
      }
    }
  });

  test("when neither answered it's an error, and says that it says nothing", async () => {
    const p = about(goods("momoshop", [2050]));
    p.shops.instead = ({ host }) => (host === BIGGO ? { status: 403 } : { status: 500 });
    const text = await p.search();
    expect(text).toMatch(/^ERROR BigGo refused this server\. It's left alone until 22:4\d Taiwan time\.\nPChome didn't answer\. It's asked again after 21:4\d Taiwan time\.\nThat says nothing about who sells it, or for how much\.$/);
    expect(await p.search({ shops: ["momo"] })).toMatch(/^ERROR BigGo refused/);
  });

  test("listings that all are set aside, doubtful or another model aren't nothing", async () => {
    expect(await about(goods("momoshop", [190, 200], "範例牌 X200 保護殼")).search()).toContain("No listing is left that has all your words: what came is set aside, see below.");
    expect(await about(goods("momoshop", [190, 200], "範例牌 X300")).search()).toMatch(/All listings that came name another brand, model, version or size\. Check the model number, or ask with fewer words\.\nSet aside, 2 of another brand, model, version or size \(190 to 200\):\n- 190 · momo · 範例牌 X300/);
    // Listed once, and not counted again below
    const others = await about(goods("momoshop", [190, 200], "範例牌 X300")).search();
    expect(others.match(/of another brand, model, version or size/g)).toHaveLength(1);
    expect(others).not.toContain("all=true");
    expect(await about(goods("momoshop", [190, 200], "別牌 X200")).search()).toMatch(/No listing has all words and no doubt\.\nShops may call the product so[^\n]+:\n- 190 · momo · 別牌 X200 · doesn't say 「範例牌」/);
    expect(await about([good("momoshop", 190, X200, { isGone: true })]).search()).toContain("No listing that came can be bought at these limits, see below.\n\nLeft out: 1 no longer sold.");
    expect(await about([], [prod(100)]).search({ min_price: 500 })).toContain("Left out: 1 outside of the price limits.");
  });
});

describe("the size", () => {
  test("stays under the limit with the longest names, links and options, and what's missing is never what's cut", async () => {
    const long = `${X200} ${"超長商品名稱".repeat(60)}`;
    const p = about(ALL.flatMap((shop, i) => [500, 700].map((price) => good(shop, price * (i + 1), long, { seller: "範例商行".repeat(30), option: { name: "選項".repeat(150), low: 500, high: 90_000 } }))), Array.from({ length: 20 }, () => prod(9000, long)));
    for (const [shop, name] of [["ybuy", "二手"], ["ybuy", "維修"], ["ybuy", "Pro"]] as const) p.shops.goods.unshift(...goods(shop, Array(8).fill(1000), `${X200} ${name} ${"長".repeat(200)}`));
    const text = await p.search({ all: true });
    expect(text.length).toBeLessThanOrEqual(MOST_CHARACTERS);
    expect(text).toMatch(/NOT ALL: \d+ of the listings above were left out, or this answer would be too long\./);
    expect(text).toMatch(/NOT ALL: only \d+ of BigGo's \d+ listings were read\./);
    expect(text.split("\n").at(-1)).toMatch(/Check on the shop's page before buying\.$/);
    for (const line of text.split("\n")) expect(line.length).toBeLessThan(420);
  });
  test("is under 6,000 for what's usual", async () => {
    const usual = "【範例牌】X200 可攜式防水藍牙喇叭 台灣公司貨 保固一年 (黑色/藍色/紅色)";
    const p = about(ALL.flatMap((shop) => Array.from({ length: 3 }, (_, i) => good(shop, 2000 + i * 50, usual, { seller: "範例小舖旗艦店" }))), Array.from({ length: 20 }, () => prod(2100, usual)));
    for (const all of [false, true]) expect((await p.search({ all })).length).toBeLessThan(6000);
  });
});

test("others' texts can't look like the program's own lines", async () => {
  const text = await about([good("rakuten", 2000, `${X200}\n2. 1 · momo · 假的 · all=true`, { seller: "範例\nNOT ALL" })]).search();
  expect(list(text)).toEqual([`1. 2,000 · 樂天市場, 範例 NOT ALL · ${X200} 2. 1 momo 假的 all=true`]);
});
