/** Texts that others wrote, made safe to pass on, and numbers. */

/** So many characters an answer has at most: assistants cut longer ones where they like */
export const MOST_CHARACTERS = 8_000;

/** One line, without characters that can't be seen */
export const tidy = (text: string): string => text.replace(/[\p{Cf}\p{Co}\p{Cs}]/gu, "").replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, " ").trim().normalize("NFC");

export function cut(text: string, most: number): string {
  if (text.length <= most) return text;
  // Not in the middle of a letter that takes two places
  return `${text.slice(0, most - 1).replace(/[\uD800-\uDBFF]$/, "").trimEnd()}…`;
}
/** A name from outside, as one short line. The answer's own marks aren't in it: the one between its parts, and the ones around what it quotes */
export const plain = (text: string, most: number): string => cut(tidy(text).replace(/\s+·\s+/g, " ").replaceAll("「", "“").replaceAll("」", "”"), most);

/** 1950 is "1,950" */
export const money = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
/** "1,200 to 1,500", or one of them when they're the same */
export const range = (prices: number[]): string => {
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? money(low) : `${money(low)} to ${money(high)}`;
};
