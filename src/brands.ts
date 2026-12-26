/**
 * Brands that shops write in two languages. Without this, "索尼 耳機" doesn't find a name
 * with "SONY", and a name with another brand isn't known as another product.
 */
import { norm } from "./signs.ts";

/**
 * Each line: names that mean the brand wherever they stand | names that are also ordinary
 * words, so another product isn't told by them | its product lines, which it doesn't have to be named with.
 * A missing brand loses no listing: only the doubt stands in its line then.
 */
const TABLE = `
apple | 蘋果(?![汁醋派乾酒茶西泥牛]) | iphone ipad airpods macbook imac
sony 索尼 | | playstation ps5
samsung 三星 | | galaxy
nintendo 任天堂 | | switch
xiaomi | 小米(?![粥酒椒辣糕飯]) | redmi
panasonic 國際牌
lg 樂金
hitachi 日立
toshiba 東芝
mitsubishi 三菱
daikin 大金
fujitsu 富士通
philips 飛利浦
dyson 戴森
tatung | 大同(?!小異)
sampo 聲寶
teco 東元
heran 禾聯
kolin 歌林
sanlux 三洋
whirlpool 惠而浦
electrolux 伊萊克斯
bosch 博世
siemens 西門子
tefal 特福
zojirushi | 象印
虎牌 | tiger
thermos 膳魔師
stanley | 史丹利
coway | 格威
honeywell
delonghi 迪朗奇
夏普 | sharp
chimei 奇美
benq 明基
asus 華碩
acer 宏碁
hp 惠普
lenovo 聯想
dell 戴爾
msi 微星
logitech 羅技
canon 佳能
epson 愛普生
nikon 尼康
fujifilm 富士軟片
microsoft 微軟 | | xbox surface
google 谷歌 | | pixel
garmin
fitbit
bose
jbl
anker 安克
kingston 金士頓
sandisk
nike 耐吉
adidas 愛迪達
puma
reebok
asics 亞瑟士
mizuno 美津濃
new_balance 紐巴倫
skechers
under_armour
crocs 卡駱馳
converse
uniqlo
pampers 幫寶適
huggies | 好奇(?!心)
merries 妙而舒
moony mamypoko 滿意寶寶
貝親 | pigeon
combi 康貝
graco
chicco
kleenex 舒潔
五月花
| 春風
倍潔雅
colgate 高露潔
oral-?b 歐樂-?b 歐樂比
listerine 李施德霖
sensodyne 舒酸定
pantene 潘婷
多芬 | dove
nivea 妮維雅
biore 蜜妮
shiseido 資生堂
nestle 雀巢
starbucks 星巴克
coca-?cola 可口可樂
pepsi 百事可樂
quaker | 桂格
kikkoman 龜甲萬
lego 樂高
bandai 萬代
tomica 多美
hasbro 孩之寶
playmobil 摩比
royal_canin | 皇家
hills 希爾思
purina 普瑞納
whiskas 偉嘉
pedigree 寶路
centrum 善存
swisse
blackmores 澳佳寶
muji 無印良品
ikea 宜家
zwilling 雙人牌
kitchenaid
nespresso
| 3m(?!l)
`;

export interface Brand {
  /** Any of its names */
  names: RegExp;
  /** One of its product lines */
  lines?: RegExp;
}

/** `_` may be any space. A Latin name stands alone, and begins or ends at a sign or a digit */
const pattern = (names: string[]): string =>
  names
    .map((name) => (/^[a-z0-9]/.test(name) ? `(?<![a-z0-9])${name.replaceAll("_", "[^\\p{L}\\p{N}]?")}(?![a-z])` : (/^(.+?)(\(\?!.+)?$/u.exec(name)!.slice(1) as [string, string?]).map((part, i) => (i || !part ? (part ?? "") : norm(part))).join("")))
    .join("|");

export const BRANDS: Brand[] = [];
const sure: string[] = [];
for (const line of TABLE.trim().split("\n")) {
  const [plain, alsoWords, lines] = [0, 1, 2].map((i) => (line.split("|")[i] ?? "").trim().split(/\s+/).filter(Boolean)) as [string[], string[], string[]];
  BRANDS.push({ names: new RegExp(pattern([...plain, ...alsoWords]), "u"), ...(lines.length && { lines: new RegExp(pattern(lines), "u") }) });
  sure.push(...(plain.length ? [`(?<n${BRANDS.length - 1}>${pattern(plain)})`] : []));
}
const SURE = new RegExp(sure.join("|"), "gu");

/** The brands that a name, in the compared form, names for certain */
export const brandsIn = (name: string): Brand[] => [...name.matchAll(SURE)].map(({ groups }) => BRANDS[Number(Object.entries(groups!).find(([, found]) => found !== undefined)![0].slice(1))]!);
