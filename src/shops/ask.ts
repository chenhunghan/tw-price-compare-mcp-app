/** What's asked, in one form, however it was asked: the same question has the same addresses, and so shares its requests. */
import { Tell } from "../tell.ts";
import { tidy } from "../text.ts";
import { type Word, wordsOf } from "../fits.ts";
import { asShopsWrite } from "../signs.ts";
import { type Key, shopsOf } from "./names.ts";

export interface Asked {
  query: string;
  min_price?: number | undefined;
  max_price?: number | undefined;
  shops?: string[] | undefined;
  all?: boolean | undefined;
}
export interface Question {
  /** As it was typed, when that isn't what's asked */
  typed?: string;
  /** In traditional signs, without what no shop writes. Both sources get this */
  query: string;
  words: Word[];
  min?: number;
  max?: number;
  shops: Key[];
  /** Also show what's set aside */
  all: boolean;
}

export function questionOf({ query: typed, min_price: low, max_price: high, shops, all = false }: Asked): Question {
  const said = tidy(typed);
  const query = asShopsWrite(said);
  const words = wordsOf(query);
  // It would also be a part of an address that isn't a name, such as ".."
  if (!words.length) throw new Tell("Say what the product is called, as shops write it: brand and model, best a model number.");
  // 0 is how some say that there's no limit
  const [min, max] = [low || undefined, high || undefined];
  if (min !== undefined && max !== undefined && min > max) throw new Tell(`min_price (${min}) is higher than max_price (${max}).`);
  return { ...(query !== said && { typed: said }), query, words, ...(min !== undefined && { min }), ...(max !== undefined && { max }), shops: shopsOf(shops), all };
}
export const inLimits = ({ min = 0, max = Infinity }: Pick<Question, "min" | "max">, price: number): boolean => price >= min && price <= max;
