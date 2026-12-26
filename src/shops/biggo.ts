/**
 * BigGo's search, always with its shop filter. What was seen of it: docs/sources.md.
 * Its price history isn't used: unknown programs get made-up ones.
 */
import { plain } from "../text.ts";
import type { Question } from "./ask.ts";
import { Unreadable } from "./gate.ts";
import { type Key, KEYS, shop } from "./names.ts";
import { count, isObject, type Left, price, type Row, text, tooMany, whole } from "./row.ts";

/** Rows of one answer */
export const PAGE = 25;
const API = "https://api.biggo.com/api/v1/spa/search";

export interface FromBigGo {
  /** Listings at all asked shops together, for this question and these price limits */
  total: number;
  /** The same for each asked shop that it tells of */
  counts: Partial<Record<Key, number>>;
  rows: Row[];
  left: Left[];
  /** PChome's products that are still sold, with their prices: for the check (check.ts) */
  prices: { id: string; price: number }[];
  /** Where most people's clicks go */
  usual?: { low: number; high: number };
}

export function addressOf({ query, min, max }: Pick<Question, "query" | "min" | "max">, shops: Key[], cheapestFirst: boolean): string {
  // Without m=cp, the shops are ignored without a word
  const filter = ["m=cp", ...shops.map((key) => `c%5B%5D=${shop(key).id}`)];
  if (min !== undefined || max !== undefined) filter.push(`price=${min ?? ""}-${max ?? ""}`);
  if (cheapestFirst) filter.push("sort=lp");
  return `${API}/${encodeURIComponent(query)}/product?${filter.join("&")}`;
}

const keyOf = new Map(KEYS.map((key) => [shop(key).id, key]));

/** `asked`: the shops that it was asked for. */
export const readBigGo =
  (asked: Key[]) =>
  (answer: unknown): FromBigGo => {
    if (!isObject(answer) || answer["result"] !== true || !Array.isArray(answer["list"])) throw new Unreadable();
    const total = whole(answer["total"]);
    // Rows without a total, or a total without rows, is no "nothing found"
    if (total === undefined || total > 0 !== answer["list"].length > 0) throw new Unreadable();
    const filter = isObject(answer["filter"]) ? answer["filter"] : {};
    const found: FromBigGo = { total, counts: {}, rows: [], left: [], prices: [] };
    for (const key of asked) {
      const said = filter[shop(key).id];
      const n = total === 0 ? 0 : isObject(said) ? whole(said["count"]) : undefined;
      if (n !== undefined) found.counts[key] = n;
    }
    // With the filter it's exactly their sum. Without, it's two times that and more: then these are anybody's listings
    const known = Object.values(found.counts);
    if (known.length === asked.length && total * 10 > known.reduce((sum, n) => sum + n, 0) * 11) throw new Unreadable();
    const seen = new Set<string>();
    let all = 0;
    for (const row of answer["list"] as unknown[]) {
      // Paid for, and not asked for
      if (isObject(row) && row["is_ad"] === true) continue;
      all++;
      const id = isObject(row) ? text(row["nindex"]) : "";
      if (!isObject(row) || !id) {
        found.left.push({ id: `row ${all}`, why: "unread" });
        continue;
      }
      const key = keyOf.get(id);
      // One of a shop that wasn't asked for, such as a private seller's. Many of them are too many below
      if (!key || !asked.includes(key)) {
        found.left.push({ id: `row ${all}`, why: "unread" });
        continue;
      }
      const one = optionOf(row["multiple"]);
      const amount = one ? one.price : price(row["price"]);
      // The same listing twice, by the id of its history. With another price it's another option
      const history = text(row["history_id"]);
      if (history && seen.size === seen.add(`${history} ${amount}`).size) continue;
      const [name, oid] = [plain(text(row["title"]), 300), text(row["oid"]) || history || `row ${all}`];
      const isGone = ["is_expired", "is_offline", "is_notfound"].some((flag) => row[flag] === true);
      // One that isn't sold any more keeps its old price for ever
      if (key === "pchome" && amount && !one && !isGone) found.prices.push({ id: oid, price: amount });
      if (row["is_adult"] === true) found.left.push({ shop: key, id: oid, why: "adult" });
      else if (isGone) found.left.push({ shop: key, id: oid, why: "gone" });
      else if (!amount || !name) found.left.push({ shop: key, id: oid, why: "unread" });
      else {
        const seller = isObject(row["shop"]) ? plain(text(row["shop"]["name"]), 40) : "";
        const link = linkOf(key, text(row["purl"]));
        found.rows.push({ shop: key, from: "biggo", id: oid, name, price: amount, ...(seller && { seller }), ...(one && { option: { name: one.name, low: one.low, high: one.high } }), ...(link && { link }) });
      }
    }
    if (tooMany(count(found.left, "unread"), all)) throw new Unreadable();
    const usual = answer["price_range"];
    // Otherwise it's only the limits that were asked for
    if (isObject(usual) && usual["source"] === "click_band") {
      const [low, high] = [price(usual["low"]), price(usual["high"])];
      if (low && high && low <= high) found.usual = { low, high };
    }
    return found;
  };

/**
 * Only when the options cost different amounts. The object is always there, with zeros when
 * there are none. The row's own price is often the cheapest option's, while the one that's
 * named here costs something else: `current_price`.
 */
function optionOf(multiple: unknown): (NonNullable<Row["option"]> & { price: number }) | undefined {
  if (!isObject(multiple)) return undefined;
  const [low, high, own] = [price(multiple["min_price"]), price(multiple["max_price"]), price(multiple["current_price"])];
  if (!low || !high || high <= low) return undefined;
  // Without a price of its own, nobody knows whose the lowest is
  return own ? { name: plain(text(multiple["title"]), 200), low, high, price: own } : { name: "", low, high, price: low };
}

/** A longer one is left out: cut, it would lead elsewhere */
const LONGEST_LINK = 400;

/** The shop's own page, or nothing: never BigGo's paid link, another host, or a script */
export function linkOf(key: Key, purl: string): string | undefined {
  const url = URL.parse(purl);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port) return undefined;
  if (key === "coupang") return coupang(url);
  return shop(key).hosts.includes(url.hostname) && url.href.length <= LONGEST_LINK ? url.href : undefined;
}
/** Its link opens the app, with a partner's code. The numbers in it make the shop's own address. */
function coupang({ hostname, searchParams }: URL): string | undefined {
  if (hostname !== "coupang.onelink.me") return undefined;
  const [page, item, vendor] = ["pageKey", "itemId", "vendorItemId"].map((name) => searchParams.get(name) ?? "") as [string, string, string];
  if (![page, item, vendor].every((n) => /^\d{1,20}$/.test(n))) return undefined;
  return `https://${shop("coupang").hosts[0]}/products/${page}?itemId=${item}&vendorItemId=${vendor}`;
}
