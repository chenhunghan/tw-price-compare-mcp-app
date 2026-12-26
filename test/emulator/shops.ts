/**
 * An imitation of BigGo's and PChome's search, from the shapes that were seen on 26
 * December 2026 (docs/sources.md). Its products, shops and prices are made up. It has
 * the traps of the real ones: BigGo ignores the shops without `m=cp` and doesn't say
 * so, gives a loud shop all places, and has rows that aren't sold any more.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export const [BIGGO, PCHOME] = ["api.biggo.com", "ecshweb.pchome.com.tw"];

export interface Heard {
  host: string;
  method: string;
  /** With its query, as it was sent */
  path: string;
  headers: Record<string, string>;
}
export interface Said {
  status: number;
  headers?: Record<string, string>;
  /** Text goes as it is, everything else as JSON */
  body?: unknown;
  /** The connection breaks in the middle of it */
  breaks?: boolean;
}

type Json = Record<string, any>;
export interface Good {
  /** BigGo's id of the shop */
  shop: string;
  id: string;
  name: string;
  price: number;
  seller?: string;
  /** The option that's named, and what all of them cost. `own`: its price, when that isn't the row's, which is often the cheapest one's */
  option?: { name: string; low: number; high: number; own?: number };
  isGone?: boolean;
  /** Replaces fields of the row */
  odd?: Json;
}

/** Where the links of a shop lead, and what BigGo calls it. The last three were never asked for */
const SHOPS: Record<string, [name: string, link: (id: string) => string]> = {
  tw_pec_momoshop: ["momo購物網", (id) => `https://www.momoshop.com.tw/product/${id}`],
  tw_ec_pchome24h: ["PChome 24h購物", (id) => `https://24h.pchome.com.tw/prod/${id}`],
  tw_pec_coupang: ["酷澎", (id) => `https://coupang.onelink.me/yowQ?pageKey=${id}&ctag=${id}&itemId=${id}1&vendorItemId=${id}2&pid=coupang_partners&deep_link_value=coupang%3A%2F%2Fproduct%3FpId%3D${id}`],
  tw_mall_shopeemall: ["蝦皮商城", (id) => `https://shopee.tw/product/900001/${id}`],
  tw_pec_ybuy: ["Yahoo購物中心", (id) => `https://tw.buy.yahoo.com/gdsale/${id}`],
  tw_pmall_rakuten: ["樂天市場", (id) => `https://www.rakuten.com.tw/shop/exampleshop/product/${id}/`],
  tw_pec_etmall: ["東森購物網", (id) => `https://www.etmall.com.tw/i/${id}`],
  tw_ec_pxmart: ["全電商", (id) => `https://pxbox.es.pxmart.com.tw/product/${id}`],
  tw_ec_costco: ["好市多線上購物", (id) => `https://www.costco.com.tw/example/p/${id}`],
  tw_pec_uniprosperity: ["萬家福", (id) => `https://online.uni-prosperity.com.tw/zh/example/${id}.html`],
  tw_ec_cosmed: ["康是美", (id) => `https://shop.cosmed.com.tw/SalePage/Index/${id}`],
  tw_ec_watsons: ["屈臣氏", (id) => `https://www.watsons.com.tw/example/p/BP_${id}`],
  tw_ec_tkec: ["燦坤", (id) => `https://www.tk3c.com/product/${id}`],
  tw_pec_myfone: ["myfone購物", (id) => `https://www.myfone.com.tw/buy/prod/${id}`],
  tw_pec_books: ["博客來", (id) => `https://www.books.com.tw/products/${id}`],
  tw_pec_trplus: ["特力屋", (id) => `https://www.trplus.com.tw/p/${id}`],
  tw_mall_iopenmall: ["iOPEN Mall", (id) => `https://mall.iopenmall.tw/900001/index.php?id=${id}`],
  tw_bid_shopee: ["蝦皮購物", (id) => `https://shopee.tw/product/900002/${id}`],
  // Private sellers, under the same name as the shop
  tw_bid_momostoreplus: ["momo購物網", (id) => `https://www.momoshop.com.tw/TP/900003/goodsDetail/${id}`],
};
export const ASKED = Object.keys(SHOPS).slice(0, 16);

let latest = 100_000;
/** One listing at BigGo. `shop` without its beginning: "momoshop" */
export function good(shop: string, price: number, name = "範例牌 X200 藍牙喇叭", more: Partial<Good> = {}): Good {
  const id = Object.keys(SHOPS).find((key) => key.endsWith(`_${shop}`));
  if (!id) throw new Error(`No shop ${shop}`);
  latest++;
  return { shop: id, id: shop === "pchome24h" ? `DEMO01-A${latest}AA` : String(latest), name, price, ...more };
}
export const goods = (shop: string, prices: number[], name?: string): Good[] => prices.map((price) => good(shop, price, name));
/** One listing at PChome itself */
export const prod = (price: number, name = "範例牌 X200 藍牙喇叭", more: Json = {}): Json => ({ Id: `DEMO01-A${++latest}AA`, PCateId: ["000001"], PicS: "", PicB: "", Name: name, Describe: "廣告文字 廣告文字", Price: price, OriginPrice: price, Author: "", Brand: "", PublishDate: "", isPChome: 1, isNC17: 0, CouponActId: [], BU: "ec", ratingValue: null, reviewCount: null, isBook: 0, ...more });

function rowOf({ shop, id, name, price, seller = "", option, isGone = false, odd }: Good, isAd = false): Json {
  const [store, link] = SHOPS[shop]!;
  return {
    nindex: shop,
    oid: id,
    subscribe_id: null,
    history_id: `${shop}-${id}`,
    item_id: `${shop}:${id}`,
    is_ad: isAd,
    is_group: false,
    is_offline: isGone,
    is_notfound: false,
    is_expired: false,
    is_adult: false,
    is_multiple_product: Boolean(option),
    is_subscribe: false,
    title: name,
    purl: link(id),
    affurl: `/r/?i=${shop}&id=PAID`,
    image: "",
    gallery_count: 0,
    origin_image: "",
    cata: [],
    symbol: "$",
    currency: "TWD",
    // Always there, with zeros when there are no options
    multiple: { min_price: option?.low ?? 0, max_price: option?.high ?? 0, model_id: option ? "1" : "", title: option?.name ?? "", current_price: option ? (option.own ?? price) : 0 },
    price,
    price_range_min: null,
    price_range_max: null,
    count_result_store: null,
    count_result_product: null,
    store: { image: "", link: "", name: store, discount_info: "", rate_desc: "", is_cashback: false },
    has_shop: Boolean(seller),
    shop: { name: seller, username: seller, uid: "", location: "", seller_credit: 0 },
    price_diff_real: 0,
    product_nindex_price: [],
    subscribe_tags: [],
    subscribe_time: null,
    ...odd,
  };
}

export class FakeShops {
  /** What BigGo has, in its own order */
  goods: Good[] = [];
  /** What PChome says itself */
  prods: Json[] = [];
  /** Where most clicks go. BigGo tells it only without price limits */
  clicks: { low: number; high: number } | undefined;
  readonly heard: Heard[] = [];
  /** When each came */
  readonly times: number[] = [];
  /** So long each answer takes */
  answerMs = 0;
  /** How many are being answered now, and at most at once, for each host */
  readonly under: Record<string, { now: number; most: number }> = { [BIGGO]: { now: 0, most: 0 }, [PCHOME]: { now: 0, most: 0 } };
  /** Requests whose sender went away first */
  cut = 0;
  /** Another answer than the usual one. `n`: how many this host has heard, from 1 */
  instead: ((heard: Heard, n: number) => Said | undefined | Promise<Said | undefined>) | undefined;

  at = (host: string): Heard[] => this.heard.filter((h) => h.host === host);
  /** The shops of each request to BigGo, without the beginning of their ids */
  get looks(): string[][] {
    return this.at(BIGGO).map((h) => shopsOf(h).map((id) => id.replace(/^tw_[a-z]+_/, "")));
  }

  private async answer(heard: Heard): Promise<Said> {
    this.heard.push(heard);
    this.times.push(Date.now());
    const under = (this.under[heard.host] ??= { now: 0, most: 0 });
    under.most = Math.max(under.most, ++under.now);
    try {
      if (this.answerMs) await new Promise((done) => setTimeout(done, this.answerMs));
      const other = await this.instead?.(heard, this.at(heard.host).length);
      if (other) return other;
      const { pathname, searchParams } = new URL(heard.path, "http://x");
      if (heard.host === BIGGO) {
        const [, query] = /^\/api\/v1\/spa\/search\/([^/]+)\/product$/.exec(pathname) ?? [];
        if (query) return { status: 200, body: this.search(searchParams) };
      }
      if (heard.host === PCHOME && pathname === "/search/v4.3/all/results" && searchParams.get("q")) return { status: 200, body: this.pchome(searchParams.get("q")!) };
      return { status: 404, body: "<html>Not found</html>" };
    } finally {
      under.now--;
    }
  }

  /** What BigGo says */
  search(asked: URLSearchParams): Json {
    const isFiltered = asked.get("m") === "cp";
    const shops = asked.getAll("c[]");
    const [low, high] = (asked.get("price") ?? "-").split("-").map((n) => (n ? Number(n) : undefined));
    const all = this.goods.filter(({ price }) => price >= (low ?? 0) && price <= (high ?? Infinity));
    // Without m=cp the shops count for nothing, and nobody is told
    const found = isFiltered ? all.filter(({ shop }) => shops.includes(shop)) : all;
    if (asked.get("sort") === "lp") found.sort((a, b) => a.price - b.price);
    const list = [...(isFiltered ? [] : found.slice(0, 5).map((g) => rowOf(g, true))), ...found.slice(0, 25).map((g) => rowOf(g))];
    const filter = Object.fromEntries(
      Object.entries(SHOPS).flatMap(([id, [name]]) => {
        const count = all.filter(({ shop }) => shop === id).length;
        const isAsked = isFiltered && shops.includes(id);
        return count || isAsked ? [[id, { image: "", name, count, cashback: false, input: isAsked ? "checked" : "" }]] : [];
      }),
    );
    const hasLimits = low !== undefined || high !== undefined;
    const range = hasLimits ? { low: low ?? 0, high: high ?? 99_999, source: "price_filter" } : this.clicks && { ...this.clicks, source: "click_band" };
    return {
      result: true,
      total: found.length,
      total_page: Math.ceil(found.length / 25),
      pure_total: all.length,
      size: 25,
      is_shop: true,
      offline_count: found.filter((g) => g.isGone).length,
      // A list when it's empty, an object when it isn't
      promo: found.length ? { tw_pec_momoshop: { title: "", affurl: "" } } : [],
      filter,
      list,
      low_price: 0,
      high_price: 0,
      price_range: found.length && range ? { ...range, count: found.length, currency: "TWD", symbol: "$", items: [] } : null,
    };
  }
  private pchome = (q: string): Json => ({ QTime: 12, TotalRows: this.prods.length, TotalPage: Math.ceil(this.prods.length / 20), Range: { Min: "", Max: "" }, q, Subq: "", Token: [], isHotKeyword: false, isMust: 1, Experiment: "", Prods: this.prods.slice(0, 20) });

  // In this process, in place of fetch

  readonly fetch = async (what: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(what instanceof Request ? what.url : what);
    const { signal } = init;
    let isOver = false;
    const given = new Promise<never>((_, reject) => signal?.addEventListener("abort", () => (isOver || this.cut++, reject(new DOMException("aborted", "AbortError")))));
    given.catch(() => undefined);
    const { status, headers, body, breaks } = await Promise.race([this.answer({ host: url.host, method: init.method ?? "GET", path: url.pathname + url.search, headers: Object.fromEntries(new Headers(init.headers)) }), given]);
    isOver = true;
    const elsewhere = status >= 300 && status < 400 && init.redirect !== "manual" && headers?.["location"];
    if (elsewhere) return this.fetch(new URL(elsewhere, url), init);
    const text = textOf(body);
    if (!breaks) return new Response(text, { status, ...(headers && { headers }) });
    let isFirst = true;
    return new Response(
      new ReadableStream({
        pull(stream) {
          if (!isFirst) return stream.error(new TypeError("terminated"));
          isFirst = false;
          stream.enqueue(new TextEncoder().encode(text.slice(0, text.length / 2)));
        },
      }),
      { status, ...(headers && { headers }) },
    );
  };

  // For other processes

  private server: Server | undefined;
  url = "";
  async start(): Promise<this> {
    this.server = createServer(this.handle).listen(0, "127.0.0.1");
    await new Promise((done) => this.server!.once("listening", done));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return this;
  }
  stop(): void {
    this.server?.closeAllConnections();
    this.server?.close();
  }
  /** The name it was meant for: `X-Meant-For` from offline.mjs, `Host` from the Worker */
  readonly handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const { "x-meant-for": meant, ...headers } = Object.fromEntries(Object.entries(req.headers).map(([name, value]) => [name, String(value)]));
    res.once("close", () => res.writableFinished || this.cut++);
    const said = await this.answer({ host: meant ?? headers["host"]!, method: req.method!, path: req.url!, headers });
    if (res.destroyed) return;
    const body = Buffer.from(textOf(said.body));
    res.writeHead(said.status, { "content-type": "application/json", ...said.headers, "content-length": String(body.length) });
    if (said.breaks) res.write(body.subarray(0, body.length / 2), () => res.destroy());
    else res.end(body);
  };
}
/** The shops that a request to BigGo names */
export const shopsOf = ({ path }: Heard): string[] => new URL(path, "http://x").searchParams.getAll("c[]");
const textOf = (body: unknown): string => (typeof body === "string" ? body : body === undefined ? "" : JSON.stringify(body));
