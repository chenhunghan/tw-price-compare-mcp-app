/**
 * What the tool says. The first rows must be what was asked for, everything that's left out
 * is counted, and "nothing found", "didn't answer", "refused", "couldn't be read" and
 * "listed there, but not seen" are five different things.
 */
import { hasOthers, nameOf } from "./fits.ts";
import { ASIDE, type Aside, middle } from "./groups.ts";
import { asideCount, type Listings, listingsOf } from "./listings.ts";
import { type Asked, type Question, questionOf } from "./shops/ask.ts";
import type { Gate, Trouble } from "./shops/gate.ts";
import { PAGE } from "./shops/biggo.ts";
import { type Key, KEYS, labels, shop } from "./shops/names.ts";
import { count, type Row } from "./shops/row.ts";
import { type Did, type Seen, Steps } from "./steps.ts";
import { Tell } from "./tell.ts";
import { cut, money, MOST_CHARACTERS, range } from "./text.ts";
import { MINUTE, sayMoment, sayUntil, sayWait } from "./when.ts";

/**
 * Lines in the main part, one shop alone, of the much cheaper, of those with a doubt beside
 * many without, and when there are few without, and of each group with all=true
 */
const LINES = { main: 16, alone: 15, cheap: 5, maybe: 8, maybeAlone: 16, group: 8 };
/** So few without a doubt leave room for those with one */
const FEW = 5;
const NAME = 90;

export class Answers {
  private gate: Gate;
  private steps: Steps;

  constructor(gate: Gate) {
    this.gate = gate;
    this.steps = new Steps(gate);
  }

  async search(asked: Asked): Promise<string> {
    const question = questionOf(asked);
    const seen = await this.steps.ask(question);
    return new Answer(question, seen, this.gate.now()).text();
  }
}

/** Its lines, and how they get shorter when there are too many: only listings go, never what says what's missing */
interface Part {
  heading: string;
  lines: string[];
}

class Answer {
  private question: Question;
  private seen: Seen;
  private now: number;
  private all: Listings;

  constructor(question: Question, seen: Seen, now: number) {
    this.question = question;
    this.seen = seen;
    this.now = now;
    this.all = listingsOf(question, seen);
  }

  text(): string {
    const { biggo, pchome } = this.seen;
    // An empty list would say that nobody sells it
    if (biggo.state !== "read" && pchome.state !== "read") throw new Tell([...this.troubles(), "That says nothing about who sells it, or for how much."].join("\n"));
    const before = [this.header(), ...this.troubles()];
    const parts = [...this.main(), ...this.cheap(), ...this.maybe(), ...this.asides()];
    return fitted(before, parts, [...this.setAside(), ...this.shops(), ...this.notAll(), ...this.sources()]);
  }

  private header(): string {
    const { query, typed, min, max } = this.question;
    const limits = min && max ? `NT$${money(min)} to ${money(max)}` : min ? `from NT$${money(min)}` : max ? `up to NT$${money(max)}` : "";
    const at = this.readAt();
    const old = this.now - at;
    return [`${query}${typed ? ` (searched instead of “${typed}”)` : ""}`, ...(limits ? [limits] : []), `prices in NT$ as listed, read ${sayMoment(at)}${old >= MINUTE ? `, ${sayWait(old - MINUTE + 1)} ago` : ""}`].join(" · ");
  }
  /** The oldest of what's told */
  private readAt = (): number => Math.min(...[this.seen.biggo, this.seen.pchome].flatMap((did: Did<unknown>) => (did.state === "read" ? [did.read.at] : [])));

  // What went wrong

  private troubles(): string[] {
    const { biggo, pchome, isStrange, missed } = this.seen;
    const said: string[] = [];
    const others = this.question.shops.filter((key) => key !== "pchome");
    if (biggo.state === "trouble") {
      const only = pchome.state === "read" ? ` Only PChome is here. That's not the same as nothing found at ${others.length > 4 ? "momo and the other shops" : labels(others)}.` : "";
      said.push(this.trouble("BigGo", biggo.trouble) + only);
    }
    if (pchome.state === "trouble") said.push(this.trouble("PChome", pchome.trouble) + ([...this.all.main, ...this.all.cheap, ...this.all.maybe].some((row) => row.shop === "pchome") ? " Its prices here come from BigGo's index." : ""));
    if (isStrange) said.push("Hardly any of BigGo's listings has a word of the question, so they may be something else. Ask again with the words that shops in Taiwan use, in Traditional Chinese, or with the model number.");
    for (const { shops, trouble } of missed) said.push(`A further look at ${labels(shops)} wasn't possible. ${this.trouble("BigGo", trouble)}`);
    return said;
  }
  private trouble(name: string, { kind, until }: Trouble): string {
    const then = until > this.now ? sayUntil(until, this.now) : "";
    const again = then ? ` It's asked again after ${then}.` : " It can be asked again now.";
    switch (kind) {
      case "silent":
        return `${name} didn't answer.${again}`;
      case "refused":
        return `${name} refused this server. ${then ? `It's left alone until ${then}.` : ""}`.trim();
      case "unreadable":
        return `${name} answered in a form that this version can't read. An update may help.${again}`;
      case "distrusted":
        return `BigGo's prices don't fit PChome's own, so they're left out.${again}`;
      case "full":
        return `This server asks ${name} only so many times an hour and a day, and that's used up. It can ask again in ${sayWait(until - this.now)}.`;
      case "busy":
        return `${name} wasn't asked: too many questions came at once. Ask again in a minute.`;
    }
  }

  // The listings

  private main(): Part[] {
    const { main, prices, usual, hole } = this.all;
    if (!main.length) return [{ heading: this.nothing(), lines: [] }];
    const byPrice = [...main].sort((a, b) => a.price - b.price);
    /** The last sentence stands right above the list */
    const part = (said: string[], lines: string[]): Part[] => [{ heading: `${[...said.slice(0, -1), ...(usual && prices !== "close" ? [`Most people click on ${money(usual.low)} to ${money(usual.high)}`] : []), ...this.advice(), said.at(-1)].join(". ")}:`, lines: numbered(lines) }];
    if (prices === "few") return part(main.length === 1 ? ["Only one listing has all words and no doubt, so whether its price is usual can't be told"] : [`Only ${main.length} listings have all words and no doubt, too few to tell which price is usual`, "By price"], byPrice.map((row) => this.line(row)));

    const apart = [
      hole
        ? `No listing costs between ${money(hole[0])} and ${money(hole[1])}, so these are different things, such as an accessory and the product, or one piece and a set. So none is the cheapest`
        : `Prices from ${range(main.map((row) => row.price))}: these can be different products or pack sizes, so none is called the cheapest`,
      "Name a model or size to compare one",
    ];
    // One dear one among many can be the product, and the many its accessories
    const middling = middle(main.map((row) => row.price));
    const dear = main.filter((row) => row.price >= 3 * middling);
    const odd = prices === "close" && dear.length ? [`${dear.length} cost${dear.length === 1 ? "s" : ""} far more, up to ${money(Math.max(...dear.map((row) => row.price)))}: look whether these are the product itself`] : [];
    if (this.question.shops.length === 1) {
      const rows = prices === "close" ? byPrice : main;
      const more = rows.length - LINES.alone;
      const others = more > 0 ? [`${more} more fit, up to ${money(byPrice.at(-1)!.price)}`] : [];
      return part(prices === "close" ? [...odd, ...others, NAMES, "What has all your words, of the listings that were read, by price"] : [...apart, ...others, "As the source orders them"], rows.slice(0, LINES.alone).map((row) => this.line(row)));
    }
    const by = [...Map.groupBy(prices === "close" ? byPrice : main, (row) => row.shop).values()];
    if (prices === "close") return part([...odd, NAMES, "Each shop's cheapest with all your words, of the listings that were read"], by.map(([first, ...more]) => this.line(first!, more)));
    // The second one of a shop only when every shop has had its first, and so on
    const most = Math.max(...by.map((rows) => rows.length));
    const shown = new Set(Array.from({ length: most }, (_, n) => by.flatMap((rows) => rows[n] ?? [])).flat().slice(0, LINES.main));
    return part(
      [...apart, "The first ones of each shop, as the source orders them"],
      by.flatMap((rows) => {
        const n = rows.filter((row) => shown.has(row)).length;
        return rows.slice(0, n).map((row, i) => this.line(row, i === n - 1 ? rows.slice(n) : []));
      }),
    );
  }
  /** Most of what came wasn't the product, and took places. A limit takes that out before it comes */
  private advice(): string[] {
    const { main, cheap, biggo, pchome } = this.all;
    const not = asideCount(this.all) + cheap.length;
    const isWhole = (biggo?.came ?? 0) >= (biggo?.total ?? 0) && (pchome?.came ?? 0) >= (pchome?.total ?? 0);
    return this.question.min === undefined && !isWhole && not * 3 > main.length + not ? ["Ask again with a min_price of about half the usual price: that takes out covers, parts and bait"] : [];
  }

  /** Why there's no listing to show. "Nothing found" only when that's what the sources said. */
  private nothing(): string {
    const { cheap, maybe, other, outside, left, biggo, pchome } = this.all;
    const { shops, min, max } = this.question;
    if (cheap.length + maybe.length + asideCount(this.all) + other.length + outside.length + left.length) {
      if (maybe.length) return "No listing has all words and no doubt.";
      if (asideCount(this.all)) return "No listing is left that has all your words: what came is set aside, see below.";
      if (other.length) return "All listings that came name another brand, model, version or size. Check the model number, or ask with fewer words.";
      return "No listing that came can be bought at these limits, see below.";
    }
    const isAll = this.seen.biggo.state !== "trouble" && this.seen.pchome.state !== "trouble";
    if (isAll && !biggo?.total && !pchome?.total) return `Nothing found at ${shops.length === KEYS.length ? `the ${KEYS.length} shops` : labels(shops)}${min || max ? " within these price limits" : ""}. One word that shops write otherwise is enough for that, so ask again with fewer or other words.`;
    return this.all.shops.none.length ? `Nothing found at ${labels(this.all.shops.none)}.` : "No listing came.";
  }

  private cheap(): Part[] {
    const { cheap } = this.all;
    if (!cheap.length) return [];
    const lines = [...cheap].sort((a, b) => a.price - b.price).slice(0, LINES.cheap);
    const more = cheap.length - lines.length;
    return [{ heading: `Much cheaper than the others, so look closely what it is${more ? ` (${more} more)` : ""}:`, lines: lines.map((row) => `- ${this.line(row)}`) }];
  }
  /** What a rule can't decide. Each stands there with its doubt, the likely ones first, and none is told to be the cheapest. */
  private maybe(): Part[] {
    const { main, cheap, maybe } = this.all;
    if (!maybe.length) return [];
    const isMost = main.length + cheap.length < FEW;
    const shown = isMost || this.question.all ? LINES.maybeAlone : LINES.maybe;
    // First one of each shop that has nothing above, so that no shop is missing for its words alone
    const above = new Set([...main, ...cheap].map((row) => row.shop));
    const first = maybe.filter((row) => !above.has(row.shop) && above.add(row.shop));
    const chosen = new Set([...first, ...maybe].slice(0, Math.max(shown, Math.min(first.length, LINES.maybeAlone))));
    const lines = maybe.filter((row) => chosen.has(row)).map((row) => `- ${this.line(row)}`);
    const more = maybe.length - lines.length;
    const what = isMost ? "Shops may call the product so, or these are something else. The names tell" : "Not sure, the names tell";
    return [{ heading: `${what}. The likely ones first, not by price${more ? ` (${more} more${this.question.all ? "" : ", some with all=true"})` : ""}:`, lines }];
  }
  /** The groups that are set aside, and whether they're listed: then they aren't counted again below */
  private groups(): { said: string; rows: Row[]; isListed: boolean }[] {
    const { aside, other, main, cheap, maybe } = this.all;
    const isAsked = Boolean(this.question.all);
    // Better than nothing at all: the model number may have been wrong
    const isAlone = !(main.length || cheap.length || maybe.length || asideCount(this.all));
    const all = [...(Object.keys(ASIDE) as Aside[]).map((group) => ({ name: ASIDE[group], rows: aside[group], isListed: isAsked })), { name: OTHER, rows: other, isListed: isAsked || isAlone }];
    return all.flatMap(({ name, rows, isListed }) => (rows.length ? [{ said: `${name(rows.length)} (${range(rows.map((row) => row.price))})`, rows, isListed }] : []));
  }
  private asides(): Part[] {
    return this.groups().flatMap(({ said, rows, isListed }) => (isListed ? [{ heading: `Set aside, ${said}${rows.length > LINES.group ? `, the first ${LINES.group}` : ""}:`, lines: rows.slice(0, LINES.group).map((row) => `- ${this.line(row)}`) }] : []));
  }

  private line(row: Row, more: Row[] = []): string {
    const { price, before, shop: key, seller, name, option, link, from } = row;
    const where = `${shop(key).label}${key === "pchome" && from === "biggo" ? " (from BigGo's index)" : ""}${seller ? `, ${seller}` : ""}`;
    const others = more.length ? ` · ${more.length} more here, ${range(more.map((r) => r.price))}` : "";
    const several = !option && hasOthers(nameOf(name), this.question.words) ? " · names several sizes or models" : "";
    const { lacks = [], says = [] } = this.all.doubts.get(row) ?? {};
    const quoted = (words: string[]): string => [...new Set(words)].map((word) => `「${word}」`).join(", ");
    const doubt = [...(lacks.length ? [`doesn't say ${quoted(lacks)}`] : []), ...(says.length ? [`says ${quoted(says)}`] : [])];
    return [
      `${money(price)}${before ? ` (list price ${money(before)})` : ""} · ${where} · ${cut(name, NAME)}${doubt.length ? ` · ${doubt.join(", ")}` : ""}${several}${others}`,
      ...(option ? [`That's the price of one option${option.name ? `: 「${cut(option.name, NAME)}」` : ", and its name isn't given"}. Options cost ${money(option.low)} to ${money(option.high)}.`] : []),
      ...(link ? [link] : []),
    ].join("\n   ");
  }

  // What isn't in the list

  private setAside(): string[] {
    const { outside, left } = this.all;
    const groups = this.groups().flatMap(({ said, isListed }) => (isListed ? [] : [said]));
    const gone = [
      ...(count(left, "gone") ? [`${count(left, "gone")} no longer sold`] : []),
      ...(count(left, "adult") ? [`${count(left, "adult")} for adults only`] : []),
      ...(count(left, "unread") ? [`${count(left, "unread")} that couldn't be read`] : []),
      ...(outside.length ? [`${outside.length} outside of the price limits`] : []),
    ];
    return [...(groups.length ? [`Set aside by their names: ${groups.join(", ")}. all=true shows them.`] : []), ...(gone.length ? [`Left out: ${gone.join(", ")}.`] : [])];
  }

  private shops(): string[] {
    const { shops, came, biggo, pchome } = this.all;
    const listed = (key: Key): number => Math.max((key === "pchome" && pchome?.total) || 0, biggo?.counts[key] ?? 0);
    const how = (key: Key): string => `${shop(key).label} (${money(listed(key))})`;
    /** With all that it has, when only some of that came */
    const some = (key: Key): string => `${shop(key).label}${listed(key) > came[key]! ? ` (${came[key]} of ${money(listed(key))} seen)` : ""}`;
    const line = (keys: Key[], say: (keys: Key[]) => string): string[] => (keys.length ? [say(keys)] : []);
    return [
      ...line(shops.unseen, (keys) => `Listed but not seen here: ${keys.map(how).join(", ")}. Ask for one alone, such as shops=["${keys[0]}"].`),
      ...line(shops.maybe, (keys) => `Seen, but only with a doubt: ${keys.map(some).join(", ")}.`),
      ...line(shops.unfit, (keys) => `Seen, but only other products: ${keys.map(some).join(", ")}.`),
      ...line(shops.aside, (keys) => `Seen, but all set aside or left out: ${keys.map(some).join(", ")}.`),
      ...(this.all.main.length || this.all.maybe.length || asideCount(this.all) || this.all.other.length ? line(shops.none, (keys) => `None listed for these words: ${labels(keys)}.${keys.length * 2 > this.question.shops.length ? " That's many, so other or fewer words may bring more." : ""}`) : []),
      ...line(shops.unknown, (keys) => `BigGo said nothing about: ${labels(keys)}.`),
    ];
  }

  private notAll(): string[] {
    const { biggo, pchome } = this.all;
    const parts = [
      ...(biggo && biggo.came < biggo.total ? [`${biggo.came} of BigGo's ${money(biggo.total)} listings`] : []),
      ...(pchome && pchome.came < pchome.total ? [`${pchome.came} of PChome's ${money(pchome.total)}${this.question.min || this.question.max ? " at any price" : ""}`] : []),
    ];
    // Only the first look comes in that order, and further ones don't
    const cheapest = this.question.min !== undefined && biggo && biggo.came < biggo.total ? ` BigGo gave its ${PAGE} cheapest within the limits first.` : "";
    return parts.length ? [`NOT ALL: only ${parts.join(" and ")} were read.${cheapest}`] : [];
  }

  private sources(): string[] {
    const [ours, index] = [this.seen.pchome.state === "read", this.seen.biggo.state === "read"];
    const from = index ? `${ours ? "PChome's prices are its own. All others" : "All prices"} come from BigGo's index, not from the shops, and nobody knows how old they are.` : "These prices are PChome's own.";
    return [`${from} Without shipping, coupons and member prices. Check on the shop's page before buying.`];
  }
}

/** A cup for green tea has the words "green tea" too */
const NAMES = "The names tell whether it's the product itself";
const OTHER = (n: number): string => `${n} of another brand, model, version or size`;
const numbered = (lines: string[]): string[] => lines.map((line, i) => `${i + 1}. ${line}`);

/** Never too long: the last listings go first, from the last part on, and that's said. */
function fitted(before: string[], parts: Part[], after: string[]): string {
  for (let out = 0; ; out++) {
    const some = parts.map((part) => ({ ...part, lines: [...part.lines] }));
    for (let i = 0; i < out; i++) some.findLast((part) => part.lines.length)?.lines.pop();
    const said = [...before, "", ...some.flatMap(({ heading, lines }) => [heading, ...lines]), "", ...(out ? [`NOT ALL: ${out} of the listings above were left out, or this answer would be too long.`] : []), ...after].join("\n");
    if (said.length <= MOST_CHARACTERS || !some.some((part) => part.lines.length)) return said.slice(0, MOST_CHARACTERS);
  }
}
