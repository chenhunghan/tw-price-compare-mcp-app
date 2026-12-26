/**
 * Asks BigGo and PChome one question each, as the program does, and says whether the
 * answers still have the form that it reads. For a person, by hand and seldom:
 *
 *   npm run probe -- <words> [lowest price]
 *
 * It prints counts, times and fields, never a name, a price or a link, so its output can
 * be shown to others. It doesn't know the program's limits and pauses: after a refusal, stop.
 */
import { questionOf } from "../src/shops/ask.ts";
import { addressOf, readBigGo } from "../src/shops/biggo.ts";
import { APART, Unreadable } from "../src/shops/gate.ts";
import { addressOf as pchomeAddress, readPChome } from "../src/shops/pchome.ts";
import { count, isObject, type Left, type Row } from "../src/shops/row.ts";
import { NoAnswer, send } from "../src/shops/send.ts";

const [query, low] = process.argv.slice(2);
if (!query) {
  console.log("npm run probe -- <words> [lowest price]");
  process.exit(1);
}
const question = questionOf({ query, min_price: low ? Number(low) : undefined });

/** The names of an object's fields, in one form, so that two runs can be compared */
const fieldsOf = (value: unknown): string => (isObject(value) ? Object.keys(value).sort().join(" ") : typeof value);

async function look<T extends { total: number; rows: Row[]; left: Left[] }>(name: string, url: string, listOf: string, read: (answer: unknown) => T): Promise<T | undefined> {
  const start = performance.now();
  try {
    const { status, headers, body } = await send(url);
    console.log(`\n${name}: ${status}, ${headers["content-type"] ?? "no type"}, ${Math.round(performance.now() - start)} ms, ${Buffer.byteLength(body)} bytes`);
    if (status !== 200) return undefined;
    const answer = JSON.parse(body) as Record<string, unknown>;
    const list = answer[listOf];
    console.log(`fields: ${fieldsOf(answer)}`);
    console.log(`fields of a row: ${Array.isArray(list) && list.length ? fieldsOf(list[0]) : "no rows"}`);
    const found = read(answer);
    const { rows, left, total } = found;
    console.log(`read: ${rows.length} rows of ${total}, ${rows.filter((row) => row.option).length} with options, ${rows.filter((row) => row.link).length} with a link, ${count(left, "gone")} gone, ${count(left, "adult")} for adults, ${count(left, "unread")} unreadable`);
    return found;
  } catch (err) {
    console.log(err instanceof NoAnswer ? `${name}: no answer in time` : err instanceof Unreadable || err instanceof SyntaxError ? `${name}: can't be read any more` : "a fault of this script");
    return undefined;
  }
}

const biggo = await look("BigGo", addressOf(question, question.shops, question.min !== undefined), "list", readBigGo(question.shops));
await new Promise((go) => setTimeout(go, APART));
const pchome = await look("PChome", pchomeAddress(question.query), "Prods", readPChome);
if (biggo) {
  console.log(`\nshops that BigGo tells of: ${question.shops.filter((key) => biggo.counts[key] !== undefined).length} of ${question.shops.length}`);
  for (const key of question.shops) console.log(`${key}: ${biggo.rows.filter((row) => row.shop === key).length} came of ${biggo.counts[key] ?? "?"}, ${biggo.rows.filter((row) => row.shop === key && !row.link).length} without a link`);
}
if (biggo && pchome) {
  const own = new Map(pchome.rows.map((row) => [row.id, row.price]));
  const both = biggo.prices.filter(({ id }) => own.has(id));
  console.log(`\nproducts that both have: ${both.length}, with the same price: ${both.filter(({ id, price }) => own.get(id) === price).length}`);
}
