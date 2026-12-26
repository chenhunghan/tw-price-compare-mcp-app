/** Everything that was read for a question, from both sources, each listing once and in exactly one place. */
import { ASIDE, type Aside, type Doubt, isFarBelow, middle, sort } from "./groups.ts";
import { inLimits, type Question } from "./shops/ask.ts";
import type { Key } from "./shops/names.ts";
import type { Left, Row } from "./shops/row.ts";
import { cameOf, type Seen, together } from "./steps.ts";

export interface Listings {
  /** Fit, and aren't suspiciously cheap. In the sources' own order, the first of each before the second */
  main: Row[];
  /** Fit, but cost under 70 % of the middle: only looked for when the prices are close together */
  cheap: Row[];
  /** Lack a word, or look like something else. The most likely first */
  maybe: Row[];
  /** Why, for each of those */
  doubts: Map<Row, Doubt>;
  aside: Record<Aside, Row[]>;
  /** Another brand, model, version or size */
  other: Row[];
  /** Outside of the price limits: PChome isn't asked for those */
  outside: Row[];
  left: Left[];
  /**
   * close: one kind of thing, so the cheapest means something. apart: different things or
   * sizes. few: too few to tell
   */
  prices: "close" | "apart" | "few";
  /** Between these two prices there's a hole: on its two sides are different things */
  hole?: [number, number];
  shops: Record<ShopState, Key[]>;
  /** How many listings of each shop came */
  came: Record<string, number>;
  /** How many of BigGo's and PChome's listings came, and how many there are */
  biggo?: { came: number; total: number; counts: Partial<Record<Key, number>> };
  pchome?: { came: number; total: number };
  usual?: { low: number; high: number };
}
/**
 * shown: something of it fits. maybe: only with a doubt. aside: its rows came, and all are
 * set aside, gone or outside of the limits. unfit: its rows came, and all are other
 * products. unseen: it has listings, and none came.
 * none: it has none. unknown: nothing was said about it. Shops whose source gave no answer, and
 * of which nothing else is known, are in none of these.
 */
export type ShopState = "shown" | "maybe" | "unfit" | "aside" | "unseen" | "none" | "unknown";

/** So many have to fit before their prices say anything */
const ENOUGH = 5;

export function listingsOf(question: Question, { biggo, pchome }: Seen): Listings {
  const own = pchome.state === "read" ? pchome.read.value : undefined;
  const index = biggo.state === "read" ? together(biggo.read.value) : undefined;
  // Of a product that both have, PChome's own word counts, also when BigGo calls it gone
  const isOwn = ({ shop, id }: Row | Left): boolean => shop === "pchome" && Boolean(own && (own.rows.some((row) => row.id === id) || own.left.some((l) => l.id === id)));
  const read = inTurns((index?.rows ?? []).filter((row) => !isOwn(row)), own?.rows ?? []);
  const left = [...(index?.left ?? []).filter((l) => !isOwn(l)), ...(own?.left ?? [])];
  const outside = read.filter((row) => !inLimits(question, row.price));
  const { fit, maybe, aside, other, doubts } = sort(
    read.filter((row) => !outside.includes(row)),
    question,
  );

  const prices = spread(fit.map((row) => row.price));
  const hole = prices === "apart" ? holeOf(fit.map((row) => row.price)) : undefined;
  const usual = prices === "close" ? middle(fit.map((row) => row.price)) : 0;
  const cheap = fit.filter((row) => isFarBelow(row.price, usual));
  const main = fit.filter((row) => !cheap.includes(row));

  const shops: Listings["shops"] = { shown: [], maybe: [], unfit: [], aside: [], unseen: [], none: [], unknown: [] };
  for (const key of question.shops) {
    const has = (rows: { shop?: Key }[]): boolean => rows.some((row) => row.shop === key);
    const isAnswered = index || (key === "pchome" && own);
    if (!isAnswered) continue;
    const count = key === "pchome" && own ? (index?.counts.pchome ?? 0) : index?.counts[key];
    if (has(fit)) shops.shown.push(key);
    else if (has(maybe)) shops.maybe.push(key);
    else if (has(left) || has(outside) || Object.values(aside).some(has)) shops.aside.push(key);
    else if (has(other)) shops.unfit.push(key);
    // It didn't answer itself. That an index has nothing of it doesn't mean that it has nothing
    else if (key === "pchome" && pchome.state === "trouble" && !count) continue;
    else (count === undefined ? shops.unknown : count ? shops.unseen : shops.none).push(key);
  }
  return {
    main,
    cheap,
    maybe,
    doubts,
    aside,
    other,
    outside,
    left,
    prices,
    ...(hole && { hole }),
    shops,
    came: Object.fromEntries(question.shops.map((key) => [key, cameOf({ rows: read, left }, key)])),
    ...(index && { biggo: { came: question.shops.reduce((sum, key) => sum + cameOf(index, key), 0) + index.left.filter((l) => !l.shop).length, total: index.total, counts: index.counts } }),
    ...(own && { pchome: { came: own.rows.length + own.left.length, total: own.total } }),
    ...(index?.usual && { usual: index.usual }),
  };
}

/** One of each, as long as both have some */
const inTurns = <T>(a: T[], b: T[]): T[] => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter((one) => one !== undefined);

/**
 * Close when the upper quarter begins at most 1.3 times above the lower one, and hardly
 * anything is far below. One bait among many is bait. When a fifth of all is so cheap,
 * the dear ones may as well be the odd ones, such as sets, and nobody knows which.
 */
export function spread(prices: number[]): Listings["prices"] {
  if (holeOf(prices)) return "apart";
  if (prices.length < ENOUGH) return "few";
  const sorted = [...prices].sort((a, b) => a - b);
  const quarter = Math.floor((sorted.length - 1) / 4);
  const usual = middle(sorted);
  const cheap = sorted.filter((price) => isFarBelow(price, usual)).length;
  return sorted.at(-1 - quarter)! * 10 <= sorted[quarter]! * 13 && !(cheap > 1 && cheap * 5 >= sorted.length) ? "close" : "apart";
}
/**
 * The widest step to three times the price or more, with enough on both sides: eight films
 * for a phone and two phones. The one dear one among many can be the product too, so a
 * tenth is enough above. Below, one alone is bait, and so are a few of many.
 */
export function holeOf(prices: number[]): [number, number] | undefined {
  const sorted = [...prices].sort((a, b) => a - b);
  const n = sorted.length;
  let widest: [number, number] | undefined;
  for (let i = 1; i < n; i++) {
    const [low, high] = [sorted[i - 1]!, sorted[i]!];
    if (high < low * 3 || (n >= ENOUGH && ((n - i) * 10 < n || i * 5 < n || i === 1))) continue;
    if (!widest || high * widest[0] > widest[1] * low) widest = [low, high];
  }
  return widest;
}
export const asideCount = ({ aside }: Listings): number => (Object.keys(ASIDE) as Aside[]).reduce((sum, group) => sum + aside[group].length, 0);
