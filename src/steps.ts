/**
 * Which requests a question makes: PChome once, and BigGo up to three times. The first
 * asks for all shops together. Loud shops then take the 25 places, so there can be a second
 * look at momo and a third at the quiet shops.
 */
import { Check } from "./check.ts";
import { fitOf, nameOf } from "./fits.ts";
import type { Question } from "./shops/ask.ts";
import { addressOf, type FromBigGo, PAGE, readBigGo } from "./shops/biggo.ts";
import { BIGGO, type Gate, NoRows, PCHOME, type Read, type Trouble } from "./shops/gate.ts";
import { type Key, shop } from "./shops/names.ts";
import { addressOf as pchomeAddress, type FromPChome, readPChome } from "./shops/pchome.ts";
import type { Left, Row } from "./shops/row.ts";

/** Nobody waits for an answer much longer than this. What hasn't begun by then isn't asked */
const FIRST_MS = 25_000;
const FURTHER_MS = 30_000;
/** momo is looked at again when fewer of its rows came, and it has more */
const FEW = 3;

/** What one source did for this question */
export type Did<T> = { state: "read"; read: Read<T> } | { state: "trouble"; trouble: Trouble } | { state: "not asked" };

export interface Seen {
  /** One for each look, in the order they were asked */
  biggo: Did<FromBigGo[]>;
  /** The further looks that failed: at which shops, and why */
  missed: { shops: Key[]; trouble: Trouble }[];
  /** Hardly any of BigGo's rows has anything of the question */
  isStrange?: true;
  pchome: Did<FromPChome>;
}

export class Steps {
  private gate: Gate;
  private check: Check;

  constructor(gate: Gate) {
    this.gate = gate;
    this.check = new Check(gate.kept);
  }

  async ask(question: Question): Promise<Seen> {
    const isAlone = question.shops.length === 1;
    const wantsPChome = question.shops.includes("pchome");
    if (wantsPChome && isAlone) {
      const pchome = await this.pchome(question);
      // BigGo has it too, only not as fresh
      return pchome.state === "read" ? { biggo: { state: "not asked" }, missed: [], pchome } : { ...(await this.biggo(question)), pchome };
    }
    const first = wantsPChome ? this.pchome(question) : Promise.resolve({ state: "not asked" } as const);
    const [biggo, pchome] = await Promise.all([this.biggo(question), first]);
    if (biggo.biggo.state === "read" && pchome.state === "read") {
      const trouble = this.check.compare(biggo.biggo.read, pchome.read);
      if (trouble) return { biggo: { state: "trouble", trouble }, missed: [], pchome };
    }
    return { ...biggo, pchome };
  }

  private pchome = ({ query }: Question): Promise<Did<FromPChome>> => did(this.gate.get({ source: PCHOME, url: pchomeAddress(query), read: readPChome, by: this.gate.now() + FIRST_MS }));

  private async biggo(question: Question): Promise<Omit<Seen, "pchome">> {
    const distrust = this.check.distrust();
    if (distrust) return { biggo: { state: "trouble", trouble: distrust }, missed: [] };
    const { shops, min } = question;
    const start = this.gate.now();
    // Only with a lower limit: without one, the cheapest are bait for NT$1
    const first = await did(this.look(question, shops, min !== undefined, start + FIRST_MS));
    if (first.state !== "read") return { biggo: first as Did<FromBigGo[]>, missed: [] };
    const { at, value } = first.read;
    // A further look with the same words would bring more of that
    const isRight = value.rows.filter(({ name, option }) => fitOf(nameOf(`${name} ${option?.name ?? ""}`), question.words).share > 0).length;
    if (isRight * 3 < value.rows.length) return { biggo: { state: "read", read: { at, value: [value] } }, missed: [], isStrange: true };

    const looks = [value];
    const missed: Seen["missed"] = [];
    let oldest = at;
    for (const wanted of furtherLooks(value, shops)) {
      const more = await did(this.look(question, wanted, false, start + FURTHER_MS, true));
      if (more.state === "trouble") missed.push({ shops: wanted, trouble: more.trouble });
      if (more.state !== "read") continue;
      looks.push(more.read.value);
      oldest = Math.min(oldest, more.read.at);
    }
    return { biggo: { state: "read", read: { at: oldest, value: looks } }, missed };
  }

  private look = (question: Question, shops: Key[], cheapestFirst: boolean, by: number, isFurther = false): Promise<Read<FromBigGo>> =>
    this.gate.get({ source: BIGGO, url: addressOf(question, shops, cheapestFirst), read: readBigGo(shops), by, isFurther });
}

/** momo alone, and the quiet shops together, when they have something that didn't come. */
export function furtherLooks({ total, rows, left, counts }: FromBigGo, shops: Key[]): Key[][] {
  // That's everything, or all that one look can bring
  if (total <= PAGE || shops.length === 1) return [];
  const shown = (key: Key): number => rows.filter((row) => row.shop === key).length;
  const hasMore = (key: Key): boolean => (counts[key] ?? 0) > cameOf({ rows, left }, key);
  const quiet = shops.filter((key) => !shop(key).loud && !shown(key) && hasMore(key));
  return [...(shops.includes("momo") && shown("momo") < FEW && hasMore("momo") ? [["momo" as const]] : []), ...(quiet.length ? [quiet] : [])];
}

async function did<T>(work: Promise<Read<T>>): Promise<Did<T>> {
  try {
    return { state: "read", read: await work };
  } catch (err) {
    if (err instanceof NoRows) return { state: "trouble", trouble: err.trouble };
    throw err;
  }
}

/** How many of a shop's listings came, also those that can't be shown */
export const cameOf = ({ rows, left }: Pick<FromBigGo, "rows" | "left">, key: Key): number => rows.filter((row) => row.shop === key).length + left.filter((l) => l.shop === key).length;

/** All looks as one: a listing that two of them brought is there once, and the counts are the latest. */
export function together(looks: FromBigGo[]): FromBigGo {
  const [first, ...more] = looks as [FromBigGo, ...FromBigGo[]];
  const all: FromBigGo = { ...first, counts: Object.assign({}, ...looks.map((look) => look.counts)), rows: [...first.rows], left: [...first.left] };
  const isNew = <T extends Row | Left>(known: T[], what: T) => !known.some((k) => idOf(k) === idOf(what));
  for (const look of more) {
    all.rows.push(...look.rows.filter((row) => isNew(first.rows, row)));
    all.left.push(...look.left.filter((l) => isNew(first.left, l)));
  }
  return all;
}
/** Two options of one listing are two rows */
const idOf = (what: Row | Left): string => ("why" in what ? [what.shop, what.id] : [what.shop, what.id, what.price, what.option?.name]).join(" ");
