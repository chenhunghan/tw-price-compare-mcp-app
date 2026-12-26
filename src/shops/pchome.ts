/** PChome's own search: the live prices of one very big shop. What was seen of it: docs/sources.md. */
import { plain } from "../text.ts";
import { Unreadable } from "./gate.ts";
import { shop } from "./names.ts";
import { count, isObject, type Left, price, type Row, text, tooMany, whole } from "./row.ts";

export interface FromPChome {
  /** Listings for the words, whatever they cost: it isn't asked for price limits */
  total: number;
  rows: Row[];
  left: Left[];
}

export const addressOf = (query: string): string => `https://ecshweb.pchome.com.tw/search/v4.3/all/results?q=${encodeURIComponent(query)}&page=1`;

export function readPChome(answer: unknown): FromPChome {
  if (!isObject(answer) || !Array.isArray(answer["Prods"])) throw new Unreadable();
  const prods = answer["Prods"] as unknown[];
  const total = whole(answer["TotalRows"]);
  if (total === undefined || total > 0 !== prods.length > 0) throw new Unreadable();
  const found: FromPChome = { total, rows: [], left: [] };
  const seen = new Set<string>();
  for (const prod of prods) {
    const row = isObject(prod) ? prod : {};
    const [id, name, amount, before] = [text(row["Id"]), plain(text(row["Name"]), 300), price(row["Price"]), price(row["OriginPrice"])];
    // It becomes a part of an address
    if (!/^[A-Z0-9]+(-[A-Z0-9]+)*$/i.test(id) || !name || !amount) found.left.push({ shop: "pchome", id, why: "unread" });
    else if (row["isNC17"] === 1) found.left.push({ shop: "pchome", id, why: "adult" });
    else if (seen.size < seen.add(id).size) found.rows.push({ shop: "pchome", from: "pchome", id, name, price: amount, ...(before && before > amount && { before }), link: `https://${shop("pchome").hosts[0]}/prod/${id}` });
  }
  if (tooMany(count(found.left, "unread"), prods.length)) throw new Unreadable();
  return found;
}
