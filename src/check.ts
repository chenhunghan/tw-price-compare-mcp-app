/**
 * Whether BigGo's prices can still be believed. It gives unknown programs made-up price
 * histories without a word, and could one day do the same with its search. PChome's
 * products that stand in both answers are compared. A tripwire, and no proof.
 */
import { createHash } from "node:crypto";
import type { Kept } from "./kept.ts";
import type { Trouble } from "./shops/gate.ts";
import type { FromBigGo } from "./shops/biggo.ts";
import type { FromPChome } from "./shops/pchome.ts";
import { DAY } from "./when.ts";

/** One question: whether most of the products in both answers had prices over 20 % apart */
interface Compared {
  /** Of one of the products. Says nothing about it */
  id: string;
  isOff: boolean;
  at: number;
}
/** One question has seldom more than two of them, so questions are collected */
const WEEK = 7 * DAY;
/** So many of the latest … */
const LATEST = 5;
/** … may be off, but not one more */
const ALLOWED = 2;
const [LIST, REST] = ["compared", "distrusted"];

export class Check {
  private kept: Kept;
  constructor(kept: Kept) {
    this.kept = kept;
  }

  /** While it's there, BigGo isn't asked, and nothing kept of it is shown */
  distrust = (): Trouble | undefined => this.kept.get<Trouble>(REST);

  /**
   * Notes what both answers have, and says so when BigGo can't be believed any more. A
   * question counts once, however many products it has: they'd all be wrong for one reason,
   * such as a sale that began today. The same product again counts once too, as it was last.
   */
  compare(biggo: { at: number; value: FromBigGo[] }, pchome: { at: number; value: FromPChome }): Trouble | undefined {
    const own = new Map(pchome.value.rows.map((row) => [row.id, row.price]));
    const both = new Map(biggo.value.flatMap(({ prices }) => prices.flatMap(({ id, price }) => (own.has(id) ? [[id, Math.abs(price - own.get(id)!) * 5 > own.get(id)!] as const] : []))));
    if (!both.size) return undefined;
    const offs = [...both.values()].filter(Boolean).length;
    const isOff = offs * 2 > both.size;
    const [product = ""] = [...both].flatMap(([id, is]) => (is === isOff ? [id] : [])).sort();
    const id = createHash("sha256").update(product).digest("base64url").slice(0, 12);
    const now = this.kept.now();
    return this.kept.whole(() => {
      const before = (this.kept.get<Compared[]>(LIST) ?? []).filter((c) => c.at > now - WEEK && c.id !== id);
      const list = [...before, { id, isOff, at: Math.max(biggo.at, pchome.at) }].sort((a, b) => a.at - b.at).slice(-LATEST);
      if (list.filter((c) => c.isOff).length <= ALLOWED) {
        this.kept.put(LIST, list, WEEK);
        return undefined;
      }
      // After a day it begins anew: old ones would shut it out again and again
      this.kept.remove(LIST);
      const trouble: Trouble = { kind: "distrusted", until: now + DAY };
      this.kept.put(REST, trouble, DAY);
      return trouble;
    });
  }
}
