/** One listing, whichever source it came from. */
import type { Key } from "./names.ts";

export interface Row {
  shop: Key;
  /** Whose price it is: PChome's own, or the one in BigGo's index */
  from: "biggo" | "pchome";
  /** The shop's own id for it */
  id: string;
  name: string;
  /** Whole NT$ */
  price: number;
  /** What it cost before, when that's more */
  before?: number;
  /** Who sells it, at a shop with many sellers */
  seller?: string;
  /** The price is this option's, and the listing has others */
  option?: { name: string; low: number; high: number };
  link?: string;
}

/** A listing that came and can't be shown */
export interface Left {
  /** Undefined when not even that could be read */
  shop?: Key;
  id: string;
  /**
   * gone: sold out or taken down, says the source. adult: for adults only.
   * unread: without a name, or without a price that's a whole number above 0
   */
  why: "gone" | "adult" | "unread";
}
export const count = (left: Left[], why: Left["why"]): number => left.filter((l) => l.why === why).length;

export type Json = Record<string, unknown>;
export const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
/** Undefined for everything else: a missing price isn't 0 */
export const whole = (value: unknown): number | undefined => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined);
export const price = (value: unknown): number | undefined => whole(value) || undefined;
export const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** So many of an answer's rows may be unreadable before all of it counts as that */
export const tooMany = (unread: number, all: number): boolean => unread * 5 > all;
