/**
 * What has all words of the question and still isn't the product at its price: covers,
 * used ones, repairs, another model. It's set aside by the words in its name, counted,
 * and shown when that's asked for.
 */
import { type Fit, fitOf, isExact, isOther, isVariant, nameOf } from "./fits.ts";
import type { Question } from "./shops/ask.ts";
import type { Row } from "./shops/row.ts";
import { norm } from "./signs.ts";

/** Not after a "not", nor when it comes along with the product: 附保護殼, 可替換濾網 */
const NOT = "(?<![未非無免不]|不是|並非|絕非)";
const ALONG = "(?<![附送贈含搭+][\\p{L}\\p{N}]{0,3}|可(?:替換|拆洗?|水洗)|[可雙])";
/** Words as they stand in the compared form (norm) */
const GROUPS = {
  sale: ["(?<!保固|到府|可|免費|原廠|提供)維修(?!保固|中心|據點|站)", "清潔 ?[、/.&+]? ?保養", "求購", "徵求", "客製化(?=[^\\p{L}\\p{N}]*$|專區|賣場|下單|服務|連結|訂單)", "訂金(?!不退|可退|\\d)", "勿下(?:單|標)", "兌換專用", "加價購", "補差價", "補差額", "空盒", "出租"],
  used: ["二手", "福利[品機]", "中古(?!風|世紀|車|屋)", "整新", "翻新", "拆封(?!後|不|恕|即|視|無|概|就|者|將)", "展示(?![架櫃台盒箱用]|支架)", "出清品", "成新", "[箱盒]損", "即期", "瑕疵(?!換|可換|可?退|包換|免費)", "遺憾品", "整備[品機]", "官換"],
} as const;
/** An accessory by itself. These say it almost for certain … */
const PART = `${NOT}${ALONG}(?:${[
  "保護[殼套貼膜墊]", "耳機[殼套]", "防摔殼", "手機殼", "磁吸殼", "皮套", "(?:透明|矽膠|磨砂)[軟硬]?殼", "玻璃[貼膜]", "鏡頭貼", "螢幕貼", "包膜", "防丟", "掛繩", "綁帶", "錶帶", "耳塞(?![式型])", "耳帽",
  "充電[線盒座]", "傳輸線", "支架", "(?<!鋰)電池(?![容續壽])", "刷頭", "[邊滾]刷", "集塵袋", "濾[網心芯]", "耗材", "遙控器", "防塵[罩套]", "雨罩", "坐墊套", "蒸架", "清潔[劑錠]", "除臭劑",
].join("|")})`;
/** … and these only when it's cheap too */
const FOR = `${NOT}(?<!可)(?:單耳|補配|替換|適用(?!\\s?[約於至]?\\s?\\d)|專用)`;
const [SALE, USED, IS_PART, IS_FOR] = [`${NOT}(?:${GROUPS.sale.join("|")})`, `${NOT}(?:${GROUPS.used.join("|")})`, PART, FOR].map((pattern) => new RegExp(pattern, "u")) as [RegExp, RegExp, RegExp, RegExp];

export type Aside = "sale" | "used" | "model" | "part";
/** In the order in which they're looked at and told */
export const ASIDE: Record<Aside, (n: number) => string> = {
  sale: (n) => `${n} not the product for sale (repair, deposit and so on)`,
  used: (n) => `${n} used, opened or near ${n === 1 ? "its" : "their"} date`,
  model: (n) => `${n} of another variant (such as Pro), or with another option's price`,
  part: (n) => `${n} accessor${n === 1 ? "y or part" : "ies or parts"}`,
};

/** Every row is in exactly one of these. */
export interface Sorted {
  /** Has all words, and nothing speaks against it. In the source's own order */
  fit: Row[];
  /** Lacks a word, or has a sign of being something else. The most likely first */
  maybe: Row[];
  aside: Record<Aside, Row[]>;
  /** Another brand, model, version or size, by its own name */
  other: Row[];
  /** What the reader has to look at, for each in `maybe` */
  doubts: Map<Row, Doubt>;
}
export type Doubt = Pick<Fit, "lacks" | "says">;

export const middle = (prices: number[]): number => {
  const sorted = [...prices].sort((a, b) => a - b);
  // The same one twice when their number is odd
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2;
};
/** Under 70 % of it. In whole numbers, so that exactly 70 % is never under it */
export const isFarBelow = (price: number, usual: number): boolean => price * 10 < usual * 7;

export function sort(rows: Row[], { query, words }: Pick<Question, "query" | "words">): Sorted {
  const asked = norm(query);
  const isOne = isExact(words);
  // Whoever asks for a cover, or for a used one, gets them
  const [sale, used, part, isFor] = [SALE, USED, IS_PART, IS_FOR].map((group) => (name: string) => !group.test(asked) && group.test(name)) as [Test, Test, Test, Test];
  const wantsPart = IS_PART.test(asked);
  const sorted: Sorted = { fit: [], maybe: [], aside: { sale: [], used: [], model: [], part: [] }, other: [], doubts: new Map() };
  const read: { row: Row; name: string; fit: Fit; part?: string | undefined }[] = [];
  for (const row of rows) {
    const name = nameOf(`${row.name} ${row.option?.name ?? ""}`);
    const fit = fitOf(name, words);
    if (fit.isOther) sorted.other.push(row);
    else if (sale(name)) sorted.aside.sale.push(row);
    else if (used(name)) sorted.aside.used.push(row);
    else if (isVariant(name, words) || (row.option && isOther(norm(row.option.name), words))) sorted.aside.model.push(row);
    else read.push({ row, name, fit, part: part(name) ? IS_PART.exec(name)![0] : !wantsPart && isFor(name) ? "" : undefined });
  }

  const isClear = ({ fit }: (typeof read)[number]): boolean => !fit.lacks.length && !fit.says.length;
  const pricesOf = (some: typeof read): number[] => some.filter((r) => r.part === undefined).map((r) => r.row.price);
  const [clear, all] = [pricesOf(read.filter(isClear)), pricesOf(read)];
  // The product with a cover costs what the product costs. Only when it's cheap too is it the cover
  const usual = clear.length || all.length ? middle(clear.length ? clear : all) : Infinity;

  const maybe: { row: Row; step: number }[] = [];
  for (const one of read) {
    const { row, fit, part } = one;
    if (part !== undefined && isFarBelow(row.price, usual)) {
      sorted.aside.part.push(row);
      continue;
    }
    // At the price of one certain product it comes along with it. A vacuum cleaner can cost anything
    const says = [...fit.says, ...(part && !isOne ? [part] : [])];
    if (!fit.lacks.length && !says.length) {
      sorted.fit.push(row);
      continue;
    }
    sorted.doubts.set(row, { lacks: fit.lacks, says });
    maybe.push({ row, step: Math.floor((1 - fit.share) * 4) + (says.length ? 2 : 0) });
  }
  sorted.maybe = maybe.sort((a, b) => a.step - b.step).map(({ row }) => row);
  return sorted;
}
type Test = (name: string) => boolean;
