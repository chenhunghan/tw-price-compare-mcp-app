/**
 * How well a listing's name fits a question. Both sources have found it by their own
 * knowledge of words, so a missing word says little. There are three answers:
 *
 * - It has all words.
 * - It's another product for certain: another model, version, size or brand.
 * - There's a doubt: a word is missing, or stands in another one, such as 滑鼠 in 滑鼠墊.
 *
 * Rules can't decide a doubt, and longer lists of words wouldn't change that. The listing
 * is shown with its doubt, after those without one, and its reader decides.
 */
import { BRANDS, type Brand, brandsIn } from "./brands.ts";
import { norm } from "./signs.ts";

/** What a name says about one word of the question. `lacks`: it isn't there. `says`: what stands there instead */
type Says = "yes" | "other" | { lacks?: string[]; says?: string };

/** One word of the question */
export interface Word {
  text: string;
  /** How much it weighs when it's missing: about its number of signs */
  weight: number;
  /** A model or a version. With one of these, one product is meant */
  isModel?: true;
  says(name: string): Says;
  /** Whether a name has another size or model beside this one, "M/L/XL" or "500ml+710ml". The price can be the other's, or both's */
  hasOthers?(name: string): boolean;
  /** "Exa 17 Pro" when "Exa 17" was asked for */
  isVariant?(name: string): boolean;
}

/** Between the parts of one word, "EX-14Q", "EX 14Q", "Pro (3)": at most three characters that belong to no word */
const BETWEEN = "[\\x20-\\x2f\\x3a-\\x40\\x5b-\\x60\\x7b-\\x7e【】「」『』《》〈〉“”‘’·・、。–—™®]{0,3}";
const has = (pattern: string): ((name: string) => boolean) => {
  const re = new RegExp(pattern, "u");
  return (name) => re.test(name);
};

// Amounts

/** [the kind of measure, how many of its smallest]. What's in the second list only says how much is in a pack: another number isn't another product */
const UNITS: Record<string, [kind: string, times: number]> = {
  ml: ["volume", 1], cc: ["volume", 1], l: ["volume", 1000],
  g: ["weight", 1], kg: ["weight", 1000], 磅: ["weight", 454], lbs: ["weight", 454], lb: ["weight", 454], 台斤: ["weight", 600], 斤: ["weight", 600],
  mm: ["length", 0.1], cm: ["length", 1], m: ["length", 100],
  gb: ["memory", 1], tb: ["memory", 1000],
  mg: ["mg", 1], mah: ["mah", 1], w: ["w", 1], v: ["v", 1], hz: ["hz", 1], k: ["k", 1],
  吋: ["吋", 1], 尺: ["尺", 1], 坪: ["坪", 1], 人份: ["人", 1], 人: ["人", 1],
};
const PACK = ["入", "包", "片", "罐", "瓶", "盒", "卷", "袋", "粒", "顆", "錠", "枚", "件", "組", "串", "支", "條", "雙", "張", "抽", "層", "級", "倍", "歲", "個月", "本", "台", "p"];
for (const unit of PACK) UNITS[unit] = [`pack ${unit}`, 1];

const NUMBER = "\\d+(?:\\.\\d+)?";
/** "26/28/30cm", "120x200cm", "9~14kg", "500mlx6". Not the 11L in "EX-11L" */
const AMOUNT = new RegExp(
  `(?<![\\d.]|[a-wyz]|[a-z]{2}|[a-z]-)((?:${NUMBER}\\s?[/、~x×*+-]\\s?){0,7})(${NUMBER})\\s?(${Object.keys(UNITS)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?:(?<=[a-z])(?![a-z]|\\d)|(?<=[a-z])(?=x\\d)|(?<![a-z]))(?:\\s?[x×*]\\s?(\\d{1,3})(?!\\d))?`,
  "gu",
);
interface Amount {
  kind: string;
  /** As it's written */
  text: string;
  /** Each one, in the smallest measure */
  sizes: number[];
  /** "9~14kg" */
  range?: [number, number];
  /** Of several pieces together */
  all?: number;
  at: number;
}
function amountsIn(name: string): Amount[] {
  return [...name.matchAll(AMOUNT)].map((found) => {
    const [text, list = "", last = "", unit = "", pieces] = found;
    const [kind, times] = UNITS[unit]!;
    const parts = [...list.matchAll(/([\d.]+)\s?(\D)/gu)].map(([, n, sign]) => [Number(n) * times, sign!] as const);
    const size = Number(last) * times;
    // In "6x500ml" the 6 is no size, in "120x200cm" the 120 is one
    const sizes = [...parts.filter(([, sign]) => kind === "length" || !/[x×*]/.test(sign)).map(([n]) => n), size];
    const before = parts.at(-1);
    const count = Number(pieces ?? (before && kind !== "length" && /[x×*]/.test(before[1]) ? before[0] / times : 1));
    return { kind, text: text.trim(), sizes, ...(before && /[~-]/.test(before[1]) && before[0] < size && { range: [before[0], size] as [number, number] }), ...(count > 1 && { all: size * count }), at: found.index };
  });
}
const isNear = (a: number, b: number, percent: number): boolean => Math.abs(a - b) * 100 <= percent * Math.max(a, b);

function amountWord({ kind, sizes }: Amount, size: number, text: string): Word {
  const isPack = kind.startsWith("pack");
  const isIt = (n: number): boolean => isNear(n, size, 2);
  const same = (name: string): Amount[] => amountsIn(name).filter((a) => a.kind === kind);
  return {
    text,
    weight: isPack ? 1 : 2,
    says(name) {
      const found = same(name);
      if (found.some((a) => a.sizes.some(isIt) || (a.range && size >= a.range[0] && size <= a.range[1]))) return "yes";
      if (!found.length) return { lacks: [text] };
      // A bottle of 936 ml is what others call a litre, and two of 500 g are a kilogram: that's for the reader
      const close = found.find((a) => isPack || (a.all && isIt(a.all)) || (["volume", "weight"].includes(kind) && a.sizes.some((n) => isNear(n, size, 10))));
      return close ? { lacks: [text], says: close.text } : "other";
    },
    hasOthers: (name) => !isPack && same(name).some((a) => !a.range && a.sizes.some((n) => !sizes.some((s) => isNear(n, s, 2)) && !(kind === "memory" && n <= 24 && size > 24))),
  };
}

// Latin letters and digits

const piece = (part: string): string => part.replace(".", "\\.");
/** So a part of a word begins and ends. From a letter to a digit is an edge too */
const start = (part: string): string => (/\d/.test(part[0]!) ? "(?<![\\d])(?<!\\d\\.)" : "(?<![a-z])");
const end = (part: string): string => (/\d/.test(part.at(-1)!) ? "(?!\\d)(?!\\.\\d)" : "(?![a-z])");
const partsOf = (word: string): string[] => word.match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];

const SIZE = "(?:nb|x{0,3}s|m|x{0,4}l|[2-6]x?l)";
/** nb, xs, s, m, l, xl, 2xl … in their order. "M-3XL" has an XL */
const rankOf = (size: string): number => {
  const xs = Number(/^\d/.exec(size)?.[0] ?? (size.match(/x/g) ?? []).length);
  return size === "nb" ? -9 : size.endsWith("s") ? -1 - xs : size === "m" ? 0 : 1 + xs;
};
/** Without "slim": for some products that's the only kind there is. "Neo QLED" is a kind of screen */
const VARIANT = "(?:pro|max|plus|ultra|air|mini|lite|se|fe|edge|xl|xt|maxv|turbo|neo|super|ti|fold|flip|sport|mark|mk|ii|iii|iv|vi|vii)(?![a-z])(?!\\s?(?:led|qled|oled|lcd))";

const isOneOf = (pattern: string, word: string): boolean => new RegExp(`^${pattern}$`, "u").test(word);

/** After the ones that were asked for, no other may follow: "17 Pro" isn't "17 Pro Max" */
function variantOf(model: string, asked: string): Pick<Word, "isVariant"> {
  const own = new RegExp(`(?:${model})((?:${BETWEEN}${VARIANT})*)`, "u").exec(asked)?.[1]?.match(new RegExp(VARIANT, "gu")) ?? [];
  const whole = [`(?:${model})`, ...own].join(BETWEEN);
  const [any, plain] = [has(`${whole}${BETWEEN}${VARIANT}`), has(`${whole}(?!${BETWEEN}${VARIANT})`)];
  return { isVariant: (name) => any(name) && !plain(name) };
}

interface Around {
  /** The whole question */
  asked: string;
  /** What stands right before it, as a pattern, and whether that's Latin */
  before?: { is: string; isLatin: boolean } | undefined;
  /** The words beside it. None when it's Chinese, or a brand, or an amount */
  previous?: string | undefined;
  next?: string | undefined;
}
function latin(word: string, around: Around): Word {
  const { before, asked } = around;
  const parts = partsOf(word);
  const [first, last] = [parts[0]!, parts.at(-1)!];
  const joined = parts.map(piece).join(BETWEEN);
  const self = { text: word, weight: 2 };
  const yes = (is: boolean, no: Says): Says => (is ? "yes" : no);

  if (isOneOf(SIZE, word)) {
    // L+ is a size of its own
    const [own, any] = [`(?<![a-z0-9])${word}(?![a-z])(?! plus)`, new RegExp(`(?<![a-z0-9])${SIZE}(?![a-z])(?: plus)?`, "gu")];
    const isIt = has(own);
    const spans = new RegExp(`(?<![a-z0-9])(${SIZE})\\s?[-~]\\s?(${SIZE})(?![a-z])`, "gu");
    const isBetween = (name: string): boolean => [...name.matchAll(spans)].some(([, from, to]) => rankOf(from!) <= rankOf(word) && rankOf(word) <= rankOf(to!));
    return { ...self, says: (name) => yes(isIt(name) || isBetween(name), name.match(any) ? "other" : { lacks: [word] }), hasOthers: (name) => (name.match(any) ?? []).some((size) => size !== word) };
  }
  if (word.length === 1 && !/\d/.test(word)) {
    // 維生素C and 維生素D are two things
    const isIt = has(`(?<![a-z0-9])${word}(?![a-z])`);
    return { ...self, says: (name) => yes(isIt(name), /素[a-z](?![a-z])/.test(name) ? "other" : { lacks: [word] }) };
  }
  if (parts.length === 1 && /\d/.test(word)) return numberWord(word, around);
  if (parts.length > 1) {
    const isDigitFirst = /\d/.test(first[0]!);
    // A model number that goes on is another model: X200 and X200B, EX-14Q and EX-14Q2
    const model = `${start(first)}${joined}(?![a-z0-9])(?!\\.\\d)`;
    const isIt = has(model);
    // "Master 3S" isn't "Master 2S 3S"
    const wrong = before && isDigitFirst ? has(`(?:${before.is})${BETWEEN}(?!${joined})\\d`) : undefined;
    const right = before && has(`(?:${before.is})${BETWEEN}(?:${NUMBER}[a-z]?\\s?[/、,&+~-]\\s?)*${joined}(?![a-z0-9])`);
    // "D3" and "A4" are as good as words
    const lacking: Says = word.length > 2 ? "other" : { lacks: [word] };
    // The letters at the end can be another model, or only its colour
    const longer = longerThan(`${start(first)}${joined}`, word);
    const others = new RegExp(isDigitFirst ? `(?<![a-z0-9.])\\d+${last}(?![a-z0-9])` : `${start(first)}${first}${BETWEEN}\\d+`, "gu");
    return {
      ...self,
      isModel: true,
      says: (name) => (wrong?.(name) && !right?.(name) ? "other" : isIt(name) ? "yes" : (longer(name) ?? lacking)),
      hasOthers: (name) => (name.replace(new RegExp(model, "gu"), "字").match(others) ?? []).length > 0,
      ...variantOf(model, asked),
    };
  }
  // A Pro isn't the one without. In "air fryer" and "mini 冰箱" it's only a word
  const isVariantWord = isOneOf(VARIANT, word) && /[a-z0-9]/.test(around.previous ?? "") && !(/^[a-z]+$/.test(around.next ?? "") && !isOneOf(VARIANT, around.next!));
  const isIt = has(`${start(first)}${joined}${end(last)}`);
  return { ...self, says: (name) => yes(isIt(name), isVariantWord ? "other" : { lacks: [word] }) };
}

/** "90210W" for "90210", and "EX-14QW" for "EX-14Q". Short ones, such as "15T" for "15", are other models */
function longerThan(pattern: string, word: string): (name: string) => Says | undefined {
  const longer = new RegExp(`${pattern}[a-z]{1,2}(?![a-z0-9])`, "u");
  return (name) => {
    const found = word.length > 4 && longer.exec(name)?.[0];
    return found ? { lacks: [word], says: found } : undefined;
  };
}

/** After a number: what makes it a count of something else */
const COUNTS = "(?!\\d|\\.\\d|[個年月日天入包片段種件組支條對顆抽級層倍合度坪人尺歲張雙位尾]|\\s?(?:吋|個月|gb|tb|cm|mm|ml|c(?![a-z])))";
function numberWord(word: string, { before, asked }: Around): Word {
  const number = `${piece(word)}(?!\\d)(?!\\.\\d)`;
  if (word.replace(".", "").length > 2) {
    const loose = before ? `${number}(?![a-z])` : number;
    const isIt = has(`(?<!\\d)(?<!\\d\\.)${loose}`);
    const wrong = before?.isLatin ? versionsOf(before.is, word) : undefined;
    const longer = longerThan(`(?<!\\d)(?<!\\d\\.)${piece(word)}`, word);
    return { text: word, weight: 2, isModel: true, says: (name) => (wrong?.any(name) && !wrong.right(name) ? "other" : isIt(name) ? "yes" : (longer(name) ?? "other")), ...(before && variantOf(`(?:${before.is})${BETWEEN}${loose}`, asked)) };
  }
  // "2 個" and "給 3": nobody knows what it is
  if (!before) return { text: word, weight: 1, says: (name) => (has(`(?<!\\d)(?<!\\d\\.)${number}`)(name) ? "yes" : { lacks: [word] }) };
  const { any, right } = versionsOf(before.is, word);
  const isInches = has(`(?:${before.is})${BETWEEN}${number}\\s?吋`);
  const elsewhere = has(`(?<![\\d\\p{Script=Han}])(?<!\\d\\.)${number}(?![a-z\\p{Script=Han}])${COUNTS}`);
  return {
    text: word,
    weight: 2,
    isModel: true,
    // An 11吋 tablet can be the 11th one or not
    says: (name) => (right(name) ? "yes" : any(name) ? "other" : isInches(name) ? { lacks: [word], says: `${word}吋` } : elsewhere(name) || !before.isLatin ? { lacks: [word] } : "other"),
    hasOthers: (name) => (name.match(new RegExp(`(?:${before.is})${BETWEEN}(?:${NUMBER}\\s?[/、,&+~-]\\s?)*${NUMBER}${COUNTS}`, "gu")) ?? []).some((list) => (list.match(/\d+(?:\.\d+)?/g) ?? []).some((n) => n !== word)),
    ...variantOf(`(?:${before.is})${BETWEEN}${number}(?![a-z])`, asked),
  };
}
/** "Pro 1/2/3" has a 3. "Pro 2" doesn't, though it may come with 3 pairs of tips */
function versionsOf(before: string, word: string) {
  const list = `(?:${before})${BETWEEN}`;
  return { any: has(`${list}\\d+${COUNTS}`), right: has(`${list}(?:${NUMBER}\\s?[/、,&+~-]\\s?)*${piece(word)}(?!\\d)(?!\\.\\d)(?![a-z])${COUNTS}`) };
}

// Brands, and for whom

function brandWord(text: string, brand: Brand, asked: () => Brand[]): Word {
  return {
    text,
    weight: 2,
    says(name) {
      if (brand.names.test(name)) return "yes";
      const others = brandsIn(name).some((b) => !asked().includes(b));
      if (brand.lines?.test(name)) return others ? { lacks: [text] } : "yes";
      return others ? "other" : { lacks: [text] };
    },
  };
}
/** 女 isn't 女童 */
const WHO = { 女: ["女(?![童兒孩])|(?<![a-z])(?:wo[ma]ns?|womens|ladies)(?![a-z])", "男(?!女)|(?<![a-z])(?:mens?)(?![a-z])"], 男: ["(?<!童.{0,3})男(?![童孩])|(?<![a-z])(?:mens?)(?![a-z])", "女|(?<![a-z])(?:womens?|ladies)(?![a-z])"] } as const;
function whoWord(who: keyof typeof WHO): Word {
  const [own, other] = [has(`${WHO[who][0]}|中性|男女`), has(WHO[who][1])];
  return { text: who, weight: 1, hasOthers: (name) => !own(name) && other(name), says: (name) => (own(name) ? "yes" : other(name) ? "other" : { lacks: [who] }) };
}

// Chinese

/** 白 is in 白色, and that's the same */
const COLOURS = /^[黑白紅藍綠黃灰粉紫金銀棕橘]$/;
/** Of two that exclude each other, the wrong one */
const OPPOSITES: [string, string][] = [
  ["無線", "有線"], ["有線", "無線"], ["無糖", "有糖"], ["有糖", "無糖"], ["成人", "兒童"], ["成人", "嬰兒"], ["兒童", "成人"], ["嬰兒", "成人"], ["單人", "雙人"], ["雙人", "單人"], ["變頻", "定頻"], ["定頻", "變頻"],
];
/** What follows a word and makes it another thing: 滑鼠墊, 牛奶糖, 咖啡色. Not 牛奶箱購 or 衛生紙袋裝 */
const GOES_ON = "(?:[墊櫃架刷座罩色膜殼槽漬皂霜膏餅盆蓋籃]|糖(?!果)|貼(?!心)|夾(?!克)|線(?!上)|頭(?!皮)|[包盒箱袋罐](?![裝購出郵])|套(?![組裝餐])|帶(?!蓋)|機(?!能|型)|器(?!具)|几|桌|沐浴|護手|蛋?糕|支架|加熱|間|清潔|除臭|消毒|遙控|收納|防塵|拖鞋|雨衣)";
/** Things of their own, only looked for after the question's last word: 綠茶洗面乳. The first of several only describes, as in 兒童 玩具 */
const THING = "(?:[碗瓶杯桶盤](?![裝麵])|[鏟鍊鏈]|手套|溫度計|底座|床包|口水巾|洗面乳|洗髮乳|馬克杯|拼圖|公仔|護具|過濾器)";

/** Runs of a word's signs that a name doesn't have in pieces of two and more, with as few signs missing as possible */
function missingIn(name: string, word: string): { missing: string[]; pieces: string[] } {
  if (name.includes(word)) return { missing: [], pieces: [word] };
  const signs = [...word];
  // Where the best way to each place comes from: a piece that's there, or one sign that isn't
  const best: { cost: number; from: number; isThere: boolean }[] = [{ cost: 0, from: 0, isThere: true }];
  for (let to = 1; to <= signs.length; to++) {
    let way = { cost: best[to - 1]!.cost + 1, from: to - 1, isThere: false };
    for (let from = to - 2; from >= 0; from--) {
      if (!name.includes(signs.slice(from, to).join(""))) break;
      // The longest of the equal ones: fewer pieces
      if (best[from]!.cost <= way.cost) way = { cost: best[from]!.cost, from, isThere: true };
    }
    best.push(way);
  }
  const missing: string[] = [];
  const pieces: string[] = [];
  for (let to = signs.length; to > 0; ) {
    let { from, isThere } = best[to]!;
    while (!isThere && from > 0 && !best[from]!.isThere) from = best[from]!.from;
    (isThere ? pieces : missing).unshift(signs.slice(from, to).join(""));
    to = from;
  }
  return {
    // 式 in 抽取式 says nothing. And one sign that stands elsewhere is there: 不沾平底鍋 is a 不沾鍋 平底
    missing: missing.filter((run) => !/^[式型款用之]+$/.test(run) && !(signs.length > 3 && run.length === 1 && name.includes(run))),
    pieces,
  };
}
/** "電子鍋" in "電子飯鍋": three signs with one or two others between them */
function isSplit(name: string, word: string): boolean {
  const signs = [...word];
  return signs.length === 3 && !name.includes(word) && [1, 2].some((at) => has(`${signs.slice(0, at).join("")}[\\p{L}\\p{N}]{1,2}${signs.slice(at).join("")}`)(name));
}

function signsWord(word: string, asked: string, isLast: boolean): Word {
  const goesOn = new RegExp(`^${isLast ? `(?:${GOES_ON}|${THING})` : GOES_ON}`, "u");
  const others = asked.replace(word, " ");
  const signs = [...word];
  const opposites = OPPOSITES.filter(([own]) => word.includes(own)).map(([, other]) => other);
  /** Where a piece stands only as a part of something else: what that is */
  const inAnother = (name: string, piece: string): string | undefined => {
    let found: string | undefined;
    for (let at = name.indexOf(piece); at >= 0; at = name.indexOf(piece, at + 1)) {
      const [before, after] = [name.slice(Math.max(0, at - 4), at), name.slice(at + piece.length, at + piece.length + 4)];
      const [no, on] = [/(?:不含|[無不非免未零]|(?<![配運])[附送贈][^\s\p{P}]{0,2})$/u.exec(before)?.[0], goesOn.exec(after)?.[0]];
      // 汽車 before 座椅 when both were asked for
      const isAsked = !no && on && others.includes(on);
      if ((!no && !on) || isAsked) return undefined;
      found ??= `${no ?? ""}${piece}${on ?? ""}`;
    }
    return found;
  };
  return {
    text: word,
    weight: signs.length,
    says(name) {
      if (signs.length === 1) {
        if (new RegExp(`${/[鞋褲襪衣帽錶]/.test(word) ? "" : "(?<!\\p{Script=Han})"}${word}(?!\\p{Script=Han})`, "u").test(name) || (COLOURS.test(word) && name.includes(word))) return "yes";
        const inside = new RegExp(`\\p{Script=Han}{0,3}${word}\\p{Script=Han}{0,3}`, "u").exec(name)?.[0];
        return { lacks: inside ? [] : [word], ...(inside && { says: inside }) };
      }
      const { missing, pieces } = isSplit(name, word) ? { missing: [], pieces: [signs.slice(-1)[0]!] } : missingIn(name, word);
      const last = pieces.at(-1);
      const says = opposites.find((other) => name.includes(other)) ?? (last && last.length > 1 ? inAnother(name, last) : undefined);
      return !missing.length && !says ? "yes" : { lacks: missing, ...(says && { says }) };
    },
  };
}

// The question

/** What was read wrongly in the question itself, such as the 2 in "附2手把", would be so in every name. It's only looked for as it stands */
function asWritten({ text, weight }: Word): Word {
  const isIt = has(`${/^\d/.test(text) ? "(?<!\\d)" : ""}${text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")}${/\d$/.test(text) ? "(?!\\d)" : ""}`);
  return { text, weight, says: (name) => (isIt(name) ? "yes" : { lacks: [text] }) };
}

/** The question's words: brands, amounts and for whom are cut out first, wherever they stand. */
export function wordsOf(question: string): Word[] {
  const asked = norm(question);
  const words: { at: number; word: Word }[] = [];
  const brands: { at: number; brand: Brand }[] = [];
  let rest = asked;
  const cut = (at: number, length: number): string => (rest = `${rest.slice(0, at)}${"\n".repeat(length)}${rest.slice(at + length)}`);
  for (const brand of BRANDS) {
    const found = brand.names.exec(rest);
    if (!found) continue;
    brands.push({ at: found.index, brand });
    words.push({ at: found.index, word: brandWord(found[0], brand, () => brands.map((b) => b.brand)) });
    cut(found.index, found[0].length);
  }
  for (const amount of amountsIn(rest)) {
    for (const size of amount.sizes) words.push({ at: amount.at, word: amountWord(amount, size, amount.sizes.length > 1 ? `${amount.text} (${size})` : amount.text) });
    cut(amount.at, amount.text.length);
  }
  const who = /([女男])(?:生|款|性|用|士|仕|子|裝|(?=[鞋褲襪包錶]|\s|$))|(?<![a-z])(?:(wo)?mens?|ladies)(?![a-z])/u.exec(rest);
  if (who) {
    words.push({ at: who.index, word: whoWord(((who[1] as "女" | undefined) ?? (who[0].startsWith("men") ? "男" : "女"))) });
    cut(who.index, who[0].length);
  }
  const pieces = [...rest.matchAll(/[a-z0-9]+(?:[^\p{L}\p{N}\s]+[a-z0-9]+)*|(?:(?![a-z0-9])[\p{L}\p{N}])+/gu)];
  const lastSigns = pieces.findLast(([text]) => !/[a-z0-9]/.test(text))?.[0];
  for (const [i, found] of pieces.entries()) {
    const [text] = found;
    if (!/[a-z0-9]/.test(text)) {
      words.push({ at: found.index, word: signsWord(text, asked, text === lastSigns) });
      continue;
    }
    // Right before it, and nothing that was cut out in between but a brand
    const previous = pieces[i - 1]?.[0];
    const brand = brands.findLast((b) => b.at < found.index);
    const latinBefore = /[a-z]+$/.exec(previous ?? "")?.[0];
    const signsBefore = previous && !/[a-z0-9]/.test(previous) && previous.length > 1 ? [...previous].slice(-2).join("") : undefined;
    const named = brand && [brand.brand.names.source, brand.brand.lines?.source].filter(Boolean).join("|");
    const before = latinBefore ? { is: `${start(latinBefore)}${latinBefore}`, isLatin: true } : signsBefore || named ? { is: [signsBefore, named].filter(Boolean).join("|"), isLatin: false } : undefined;
    words.push({ at: found.index, word: latin(text, { asked, before, previous, next: pieces[i + 1]?.[0] }) });
  }
  const seen = new Set<string>();
  const self = nameOf(question);
  return words
    .sort((a, b) => a.at - b.at)
    .map(({ word }) => word)
    .filter(({ text }) => seen.size < seen.add(text).size)
    .map((word) => (word.says(self) === "yes" ? word : asWritten(word)));
}

/** How a name, in the compared form, fits the question */
export interface Fit {
  isOther: boolean;
  /** Words of the question that aren't in it */
  lacks: string[];
  /** What stands in it instead, or speaks against it */
  says: string[];
  /** How much of the question is there, from 0 to 1 */
  share: number;
}
export function fitOf(name: string, words: Word[]): Fit {
  const fit: Fit = { isOther: false, lacks: [], says: [], share: 0 };
  let [there, all] = [0, 0];
  for (const word of words) {
    all += word.weight;
    const said = word.says(name);
    if (said === "yes") there += word.weight;
    else if (said === "other") fit.isOther = true;
    else {
      fit.lacks.push(...(said.lacks ?? []));
      if (said.says) fit.says.push(said.says);
      there += Math.max(0, word.weight - (said.lacks ?? []).join("").length - (said.says ? 1 : 0));
    }
  }
  fit.share = all ? there / all : 0;
  return fit;
}

/** With what stands behind a product line's name: an iPhone is a 手機 without saying so */
const LINES: [RegExp, string][] = [[/(?<![a-z])iphone/, "手機"], [/(?<![a-z])galaxy [asz] ?(?:\d|fold|flip)/, "手機"], [/(?<![a-z])airpods/, "耳機"], [/(?<![a-z])ipad/, "平板"], [/(?<![a-z])macbook/, "筆電"]];
export const nameOf = (text: string): string => {
  const name = norm(text);
  return [name, ...LINES.filter(([line, is]) => line.test(name) && !name.includes(is)).map(([, is]) => is)].join(" ");
};

/** Whether an option is another size, amount or model than the one that was asked for. The price is then not the one to compare */
export const isOther = (option: string, words: Word[]): boolean => words.some((word) => word.says(option) === "other" && Boolean(word.hasOthers?.(option)));
/** Whether a name is only of another model than the one that was asked for: a Pro, a Max */
export const isVariant = (name: string, words: Word[]): boolean => words.some((word) => word.isVariant?.(name));
/** Whether a name has another size or model beside the one that was asked for */
export const hasOthers = (name: string, words: Word[]): boolean => words.some((word) => word.hasOthers?.(name));
/** Whether one product is meant, so that its price says something about a listing */
export const isExact = (words: Word[]): boolean => words.some((word) => word.isModel);
