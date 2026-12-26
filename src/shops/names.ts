/** The shops: what a person may call them, BigGo's name for each, and where its links lead. */
import { Tell } from "../tell.ts";

export interface Shop {
  /** As answers name it */
  label: string;
  /** Other names that are accepted */
  also: string[];
  /** BigGo's id for it. Those that begin with tw_bid_ are private sellers, and never asked for */
  id: string;
  /** The only hosts that a link to it may have */
  hosts: string[];
  /**
   * With many listings for nearly everything. Asked together with the quiet ones, these
   * take all 25 places, so the second look at the quiet ones leaves them out
   */
  loud?: true;
}

export const SHOPS = {
  momo: { label: "momo", also: ["momo購物網", "momo購物", "富邦momo"], id: "tw_pec_momoshop", hosts: ["www.momoshop.com.tw"], loud: true },
  pchome: { label: "PChome", also: ["pchome24h", "pchome24h購物", "24h購物", "網路家庭"], id: "tw_ec_pchome24h", hosts: ["24h.pchome.com.tw"], loud: true },
  // BigGo's link opens the app, so the shop's own is made from its numbers (biggo.ts)
  coupang: { label: "Coupang", also: ["酷澎"], id: "tw_pec_coupang", hosts: ["www.tw.coupang.com"], loud: true },
  shopee: { label: "蝦皮商城", also: ["蝦皮", "shopeemall"], id: "tw_mall_shopeemall", hosts: ["shopee.tw"], loud: true },
  yahoo: { label: "Yahoo購物中心", also: ["yahoo購物", "yahoo奇摩", "yahoo奇摩購物中心", "奇摩購物"], id: "tw_pec_ybuy", hosts: ["tw.buy.yahoo.com"], loud: true },
  rakuten: { label: "樂天市場", also: ["樂天", "台灣樂天市場"], id: "tw_pmall_rakuten", hosts: ["www.rakuten.com.tw"], loud: true },
  etmall: { label: "東森購物", also: ["東森", "東森購物網"], id: "tw_pec_etmall", hosts: ["www.etmall.com.tw"] },
  pxmart: { label: "全聯", also: ["全聯福利中心", "全電商", "全聯全電商", "pxgo"], id: "tw_ec_pxmart", hosts: ["pxbox.es.pxmart.com.tw", "shop.pxgo.com.tw"] },
  costco: { label: "Costco", also: ["好市多", "好市多線上購物"], id: "tw_ec_costco", hosts: ["www.costco.com.tw"] },
  wanjiafu: { label: "萬家福", also: [], id: "tw_pec_uniprosperity", hosts: ["online.uni-prosperity.com.tw"] },
  cosmed: { label: "康是美", also: [], id: "tw_ec_cosmed", hosts: ["shop.cosmed.com.tw"] },
  watsons: { label: "屈臣氏", also: [], id: "tw_ec_watsons", hosts: ["www.watsons.com.tw"] },
  tkec: { label: "燦坤", also: ["燦坤3c", "tk3c", "燦坤線上購物"], id: "tw_ec_tkec", hosts: ["www.tk3c.com"] },
  myfone: { label: "myfone", also: ["myfone購物", "台灣大哥大"], id: "tw_pec_myfone", hosts: ["www.myfone.com.tw"] },
  books: { label: "博客來", also: [], id: "tw_pec_books", hosts: ["www.books.com.tw"] },
  trplus: { label: "特力屋", also: ["特力家"], id: "tw_pec_trplus", hosts: ["www.trplus.com.tw"] },
} satisfies Record<string, Shop>;

export type Key = keyof typeof SHOPS;
export const KEYS = Object.keys(SHOPS) as Key[];
export const shop = (key: Key): Shop => SHOPS[key];
export const labels = (keys: Key[]): string => keys.map((key) => SHOPS[key].label).join(", ");
/** "momo", "Coupang (酷澎)": for the tool's description */
export const listed = (): string => KEYS.map((key) => (SHOPS[key].label.toLowerCase() === key ? key : `${key} (${SHOPS[key].label})`)).join(", ");

const plain = (name: string): string => name.normalize("NFKC").toLowerCase().replaceAll("臺", "台").replace(/[\s._-]+/g, "");
const NAMES = new Map(KEYS.flatMap((key) => [key, SHOPS[key].label, ...SHOPS[key].also].map((name) => [plain(name), key] as const)));

/** Always in the same order, so that the same shops are the same question. None named means all */
export function shopsOf(names: string[] = []): Key[] {
  const wanted = new Set(
    names.map((name) => {
      const key = NAMES.get(plain(name));
      if (!key) throw new Tell(`This server doesn't know the shop “${plain(name).slice(0, 40)}”. It knows ${listed()}. Private sellers, such as 蝦皮購物, 露天 and Yahoo拍賣, aren't covered.`);
      return key;
    }),
  );
  return wanted.size ? KEYS.filter((key) => wanted.has(key)) : KEYS;
}
