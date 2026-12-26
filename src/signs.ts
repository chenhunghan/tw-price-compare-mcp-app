/**
 * What's the same in other signs or words. A question and a listing's name are both
 * brought into one form, and only that form is compared. It's never shown.
 *
 * These lists are short on purpose. A word that's missing here doesn't lose a listing:
 * it's then shown as one that lacks a word (fits.ts), and the reader sees that it's the same.
 */

/** Simplified signs and their traditional ones, one after the other. Only those that mean nothing else in a traditional text: 后, 里, 面, 干, 只, 台, 表, 制 aren't here */
const SIMPLIFIED = new Map(
  "国國际際湿濕机機电電无無线線气氣净淨尘塵锅鍋饭飯车車婴嬰儿兒宝寶纸紙裤褲运運动動发發护護肤膚维維钙鈣药藥猫貓粮糧饲飼鱼魚鸡雞猪豬盐鹽酱醬汤湯头頭饼餅热熱调調温溫钢鋼铁鐵铜銅银銀锈鏽铝鋁笔筆记記脑腦视視显顯键鍵盘盤标標蓝藍红紅绿綠黄黃颜顏龙龍乐樂积積书書读讀学學习習汉漢语語词詞课課数數码碼摄攝录錄响響声聲频頻网網络絡层層张張个個双雙单單条條块塊盖蓋垫墊帘簾门門锁鎖灯燈风風炉爐压壓浆漿壶壺滤濾剂劑补補装裝轻輕软軟长長宽寬圆圓师師亚亞欧歐丽麗东東华華为為联聯苹蘋尔爾达達万萬义義宠寵贝貝汇匯织織绒絨袜襪围圍伞傘钱錢钟鐘饰飾环環链鏈质質级級优優选選购購买買卖賣价價货貨仓倉库庫队隊图圖画畫颗顆罗羅济濟虾蝦蚝蠔养養参參转轉换換适適种種产產业業专專经經独獨们們这這还還让讓么麼没沒说說问問请請谁誰岁歲妈媽爷爺孙孫钓釣轮輪胶膠弹彈开開关關写寫办辦厅廳卫衛驱驅虫蟲杀殺灭滅苍蒼创創伤傷应應疗療检檢测測衬襯饮飲鲜鮮鸭鴨鹅鵝扫掃抛拋厨廚绘繪烟煙叶葉榄欖柠檸苏蘇涤滌芦蘆荟薈绵綿辅輔锌鋅镁鎂爱愛玛瑪兰蘭韩韓进進笼籠鸟鳥渔漁帐帳营營柜櫃铺鋪枪槍剑劍击擊战戰陆陸连連篮籃镜鏡钻鑽锤錘砖磚纱紗针針丝絲纯純纤纖猕獼凤鳳鲔鮪鲑鮭鳗鰻鳕鱈闹鬧静靜蜡蠟烛燭厕廁浇澆园園农農鹰鷹马馬骑騎驴驢兽獸宾賓"
    .match(/../gu)!
    .map((pair) => [...pair] as [string, string]),
);
/** These depend on what's around them */
const TOGETHER: [RegExp, string][] = [
  [/(?<=[洗护護染理吹头頭毛])发|(?<=头)發/g, "髮"],
  [/(?<=[烘饼餅肉果豆吹])干|干(?=[燥粮糧貝])/g, "乾"],
  [/(?<=[泡拌拉凉涼意])面(?=$|[^膜霜紙纸])|面(?=[包粉条條])/g, "麵"],
  [/(?<=手)表(?=$|[^面])/g, "錶"],
];

/** In traditional signs, but otherwise as it was typed: so it's asked, because shops write so */
export const traditional = (text: string): string =>
  TOGETHER.reduce((all, [from, to]) => all.replace(from, to), text).replace(/\p{Script=Han}/gu, (sign) => SIMPLIFIED.get(sign) ?? sign);

/** Signs and words that stand for each other: the first is the one that's compared */
const SAME = [
  "台 臺 檯 枱", "濕 溼", "鏽 銹", "卷 捲", "裡 裏", "床 牀", "唇 脣", "雞 鷄", "煙 菸", "麵條 面條", "藍牙 藍芽", "咖哩 咖喱", "周 週",
  "維生素 維他命", "濕巾 濕紙巾 柔濕巾 柔濕紙巾", "尿布 紙尿褲 紙尿布 尿片", "冷氣 冷氣機 空調", "電風扇 電扇", "洗髮乳 洗髮精 洗髮露 洗髮水", "沐浴乳 沐浴精 沐浴露", "洗碗精 洗潔精", "洗衣精 洗衣露 洗衣液",
  "筆電 筆記型電腦 筆記本電腦", "行動電源 行動充 行充 隨身充 充電寶", "隨身碟 行動碟", "滑鼠 鼠標", "藍牙喇叭 藍牙音響 藍牙音箱", "手機 智慧型手機 智慧手機", "電視 電視機", "冰箱 電冰箱", "抽油煙機 排油煙機", "吹風機 吹風筒", "刮鬍刀 刮胡刀 電鬍刀", "保溫瓶 保溫杯",
  "汽車安全座椅 汽座 兒童安全座椅 安全汽座", "嬰兒 嬰幼兒 寶寶", "兒童 小孩 孩童 小朋友", "手推車 推車", "跑鞋 慢跑鞋 跑步鞋 路跑鞋", "貓飼料 貓糧 貓乾糧", "狗飼料 狗糧 犬糧 狗乾糧", "機車 摩托車", "泡麵 速食麵 方便麵", "鮮乳 鮮奶", "牛乳 牛奶", "菜刀 料理刀",
].map((line) => line.split(" "));
const FIRST = new Map(SAME.flatMap(([first, ...others]) => others.map((other) => [other, first!] as const)));
// The longest first, and the first ones too: "冷氣機" isn't "冷氣" and a 機, and "濕紙巾" isn't "紙巾"
const ANY_SAME = new RegExp(
  SAME.flat()
    .sort((a, b) => b.length - a.length)
    .join("|"),
  "gu",
);

const NUMERALS = "一二三四五六七八九十";
/** 十一 is 11, 兩 is 2, 二十四 is 24 */
function digits(signs: string): string {
  const [tens, ones] = signs.includes("十") ? signs.split("十") : ["", signs];
  const one = (sign: string | undefined): number => (sign === "兩" ? 2 : sign ? NUMERALS.indexOf(sign) + 1 : 0);
  return String((signs.includes("十") ? (one(tens) || 1) * 10 : 0) + one(ones));
}
/** A counter after a number in signs. 一條根 and 九層塔 are names */
const COUNTED = /(?<![一二三四五六七八九十百千第])([一二兩三四五六七八九十]{1,3})(?=(?:人份?|公升|公斤|公分|公克|毫升|台斤|[吋尺坪磅層歲包片入抽級段]|[件支顆罐瓶盒卷雙組](?!裝)|合[一二三四五六七八九1-9]|對[一二三四1-4])(?!塔))/gu;

/** Both sides are compared in this form. */
export const norm = (text: string): string =>
  traditional(text.normalize("NFKD").replace(/\p{M}+/gu, "").normalize("NFKC"))
    .toLowerCase()
    .replace(ANY_SAME, (word) => FIRST.get(word) ?? word)
    // "men's" isn't a size S
    .replace(/(?<=[a-z])['’](?=[a-z])/g, "")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/(?<![a-z])t-?shirts?(?![a-z])/g, "t恤")
    .replace(/(?<![a-z])vitamin(?=s?(?![a-z]))/g, "維生素")
    // "第3代", "3代" and "第三代" are what others call "3"
    .replace(/第?([一二三四五六七八九十])代/g, (_, n: string) => ` ${NUMERALS.indexOf(n) + 1} `)
    .replace(/第?(\d+)代/g, " $1 ")
    .replace(COUNTED, digits)
    .replace(/(?<=\d[合對])[一二三四五六七八九]/g, digits)
    // "L號" and 大號 are "L"
    .replace(/特大號/g, " xl ")
    .replace(/(?<!加)大號/g, " l ")
    .replace(/中號/g, " m ")
    .replace(/(?<!大)小號/g, " s ")
    // The same measures in other words. 128 g of memory are GB, and 2T are TB
    .replaceAll("公升", "l ")
    .replaceAll("毫升", "ml ")
    .replaceAll("公斤", "kg ")
    .replace(/公克|(?<=\d)克/g, "g ")
    .replaceAll("公分", "cm ")
    .replace(/公厘|毫米/g, "mm ")
    .replaceAll("公尺", "m ")
    .replace(/英?[吋寸]|(?<=(?<!\d)\d{2})(?:型(?!號)|["”])/g, "吋")
    .replace(/(?<![\d.])(16|32|64|128|256|512)\s?gb?(?![a-z])/g, "$1gb")
    .replace(/(?<![\da-z.-])([1248])t(?![a-z0-9])/g, "$1tb")
    // "17Pro" is "17 Pro", and "S25+" is "S25 Plus". "S25+保護貼" is two things
    .replace(/promax(?![a-z])/g, "pro max")
    .replace(/(?<=\d)(?=(?:pro|max|plus|ultra|air|mini|lite)(?![a-z]))/g, " ")
    .replace(/(?<=[a-z0-9])\+(?=\s|$|號|[()[\]/,、|])/g, " plus ")
    .replace(/(?<![a-z0-9])x{2,4}(?=l(?![a-z]))/g, (many) => `${many.length}x`)
    .trim();

/** What people say around the product. No shop writes it into a name */
const FILLER = new RegExp(
  [
    "請問|我?想[要買找]+|我要[買找]|幫我[買找查]一?下?|有沒有",
    "(?:比較|最|便宜|平價|划算|推薦|熱門|好用|不錯|超值|(?<!美)好)+的",
    "最便宜|便宜一?點?|推薦|哪[裡裏里邊家間]?(?:買|有賣|賣)+(?:最?便宜|比較便宜|最?划算)?|多少錢?|價[錢格位]|比價|[cC][pP]值(?:最|很|超)?高?的?",
    "(?:什麼|哪)一?(?:牌子?|品牌|款|種|個)的?|(?:比較|最)好(?=\\s*[?？]?$)|(?<=哪.*)好(?=\\s*[?？]?$)",
    "\\b(?:where (?:can i |to )buy|how much (?:is|are)|(?:best|lowest|cheapest) price(?: of| for)?|cheapest|cheap|in taiwan|price of|for sale)\\b",
  ].join("|"),
  "gi",
);
/**
 * The question as shops would write it: in traditional signs, and without what isn't the
 * product. One word in another form can be enough for BigGo to find nothing: it had nothing
 * for a brand's nappies "L號", and 33 listings for the same nappies "L".
 */
export function asShopsWrite(typed: string): string {
  const all = traditional(typed);
  const short = all
    .replace(FILLER, " ")
    .replace(/^\s*給(?=\p{Script=Han})/u, "")
    // Not in 你的名字
    .replace(/(?<=\p{Script=Han}{2})(?<!美)的(?=\p{Script=Han})/gu, " ")
    .replace(/[?？!！嗎呢]+\s*$/u, "")
    .replace(/(?<![a-z0-9])(nb|x{0,4}[sl]|m|[2-6]x?l)號/gi, "$1")
    .replace(/(?<![一二三四五六七八九十百千第])[一二兩三四五六七八九十]{1,3}(?=人份|公升|公斤|公分|毫升|[吋坪])/gu, digits)
    .replace(/\s+/g, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(short) ? short : all;
}
