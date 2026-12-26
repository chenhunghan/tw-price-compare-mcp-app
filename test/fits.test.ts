/** How a listing's name fits a question. All names are made up. Only brands and their product lines are real, where the table of brands is meant. */
import { describe, expect, test } from "vitest";
import { type Fit, fitOf, hasOthers, isOther, isVariant, nameOf, wordsOf } from "../src/fits.ts";
import { asShopsWrite, norm } from "../src/signs.ts";

const read = (question: string, name: string): Fit => fitOf(nameOf(name), wordsOf(asShopsWrite(question)));
/** "yes", "other", or what's doubtful: "-" before what's missing, "!" before what stands there instead */
function said(question: string, name: string): string {
  const { isOther: is, lacks, says } = read(question, name);
  return is ? "other" : [...lacks.map((word) => `-${word}`), ...says.map((word) => `!${word}`)].join(" ") || "yes";
}
type Case = [question: string, name: string, says: string];
const each = (cases: Case[]) => {
  for (const [question, name, says] of cases) expect(said(question, name), `${question} | ${name}`).toBe(says);
};
const all = (says: string, cases: [question: string, name: string][]) => each(cases.map(([question, name]) => [question, name, says]));

describe("everyday questions in Traditional Chinese find what shops write in their own way", () => {
  test("a brand in the other language", () =>
    all("yes", [
      ["任天堂 Switch 2 主機", "【Nintendo】Switch 2 主機 範例同捆組"],
      ["索尼耳機", "SONY EX-900 耳罩式耳機"],
      ["Sony 耳機", "索尼 EX-900 耳罩式耳機"],
      ["戴森 吸塵器", "Dyson E12 手持吸塵器"],
      ["樂高積木", "LEGO 範例城堡 積木 1200片"],
      ["國際牌冰箱", "Panasonic 三門變頻冰箱 EX-610"],
      ["蘋果手機17", "iPhone 17 256G 黑色"],
      ["三星 電視", "SAMSUNG 65吋 QLED 電視"],
      ["New Balance 慢跑鞋", "紐巴倫 EX880 慢跑鞋"],
      // The product line says what it is
      ["蘋果平板", "iPad 256G"],
      ["三星手機", "Galaxy S99 5G"],
      ["蘋果筆電", "MacBook 256G"],
      ["蘋果耳機", "AirPods 白"],
    ]));
  test("words in another order, or apart", () =>
    all("yes", [
      ["黑色無線滑鼠", "範例牌 無線滑鼠 黑色"],
      ["衛生紙抽取式", "範例牌 抽取式衛生紙 100抽"],
      ["不沾平底鍋", "範例牌 平底不沾鍋 IH可用"],
      ["特級橄欖油", "範例牌 特級初榨橄欖油 500ml"],
      ["電子鍋", "範例牌 電子飯鍋"],
      ["兒童安全座椅", "範例牌 兒童成長型汽車安全座椅"],
      ["24吋行李箱", "範例牌 拉鍊行李箱 24吋 藍"],
      ["100抽衛生紙", "範例牌 衛生紙100抽x24包"],
      ["6尺床包", "範例牌 純棉床包 6尺"],
      ["給小孩的防水外套", "範例牌 兒童 防水外套 黃"],
    ]));
  test("other words and signs for the same", () =>
    all("yes", [
      ["抽取式衛生紙", "範例牌 抽取衛生紙 110抽"],
      ["不銹鋼保溫瓶", "範例牌 316不鏽鋼真空保溫杯"],
      ["維他命C", "範例牌 維生素C 500mg 60錠"],
      ["嬰兒濕紙巾", "範例牌 寶寶純水柔濕巾 80抽"],
      ["冷氣", "範例牌 變頻空調 一對一"],
      ["抽油煙機", "範例牌 排油煙機 90cm"],
      ["檯燈", "範例牌 台燈 LED"],
      ["咖哩塊", "範例牌 咖喱塊 中辣"],
      ["慢跑鞋", "範例牌 輕量跑鞋"],
      ["貓飼料", "範例牌 室內成貓專用飼料 2kg"],
      ["行充", "範例牌 行動電源 10000mAh"],
      ["臺灣茶葉", "範例牌 台灣茶葉"],
      ["藍芽喇叭", "範例牌 藍牙音響"],
      ["T恤", "範例牌 圓領 T-shirt"],
      ["維他命C", "範例牌 Vitamin C 60錠"],
      ["慢跑鞋 女", "範例牌 中性款 慢跑鞋"],
      ["男女襪", "範例牌 男女襪"],
      ["外套 黑", "範例牌 黑色外套"],
    ]));
  test("numbers and sizes in words, and in other measures", () =>
    all("yes", [
      ["電鍋 十一人份", "範例牌 11人份電鍋"],
      ["三層衛生紙", "範例牌 3層抽取式衛生紙"],
      ["兩人帳篷", "範例牌 2人帳篷"],
      ["二合一筆電", "範例牌 2合1筆電"],
      ["尿布 大號", "範例牌 紙尿褲 L號 42片"],
      ["55吋電視", "範例牌 55型 液晶電視"],
      ["55吋電視", "範例牌 55\" 液晶電視"],
      ["一公升 鮮奶", "範例牌 鮮乳 1000ml"],
      ["咖啡豆 一磅", "範例牌 中焙咖啡豆 454g"],
      ["咖啡豆 一磅", "範例牌 中焙咖啡豆 450g"],
      ["尿布 特大號", "範例牌 紙尿褲 XL 38片"],
      ["尿布 中號", "範例牌 紙尿褲 M 60片"],
      ["尿布 小號", "範例牌 紙尿褲 S 80片"],
      ["延長線 180cm", "範例牌 延長線 1.8公尺"],
      ["木板 20mm", "範例牌 木板 20公厘"],
      ["平底鍋 28公分", "範例牌 平底鍋 28cm"],
      ["平底鍋 28公分", "範例牌 平底鍋28公分EX28"],
      ["米 5公斤", "範例牌 米 5kg"],
    ]));
  test("simplified signs", () =>
    all("yes", [
      ["国际牌 除湿机", "Panasonic 國際牌 除濕機 10公升"],
      ["洗发精", "範例牌 控油洗髮乳"],
      ["婴儿 饼干", "範例牌 嬰兒餅乾"],
      ["蓝牙耳机", "範例牌 藍牙耳機"],
      ["日式拉面", "範例牌 日式拉麵"],
      ["運動手表", "範例牌 運動手錶"],
    ]));
  test("what's said around the product", () => {
    const asked: [string, string][] = [
      ["便宜的除濕機", "除濕機"], ["除濕機推薦", "除濕機"], ["請問哪裡買除濕機最便宜？", "除濕機"], ["除濕機 多少錢", "除濕機"], ["CP值高的氣炸鍋", "氣炸鍋"], ["哪一牌奶粉好", "奶粉"], ["cheapest air fryer", "air fryer"],
      // Shops write "L" and "11人份", and BigGo finds nothing for the others
      ["尿布 L號", "尿布 L"], ["電鍋十一人份", "電鍋11人份"], ["除湿机", "除濕機"], ["除濕機 推薦 10L", "除濕機 10L"],
      // Not when nothing is left, and not in a name
      ["推薦", "推薦"], ["美的 冷氣", "美的 冷氣"], ["買美的冷氣", "買美的冷氣"], ["你的名字", "你的名字"], ["漫畫 我的英雄學院", "漫畫 我的英雄學院"], ["小孩的外套", "小孩 外套"], ["良好 牙刷", "良好 牙刷"], ["咖啡豆 一磅", "咖啡豆 一磅"], ["範例牌 X200", "範例牌 X200"],
    ];
    for (const [typed, query] of asked) expect(asShopsWrite(typed), typed).toBe(query);
  });
});

test("a question fits a name that's the question itself, however odd: assistants paste names", () => {
  for (const name of ["範例牌 R7 9100X9D", "範例 N°8 香水", "DDR5 6000 32G(16Gx2)", "範例牌 一級幫 黏貼型 L 42片x4包", "範例牌 濕巾 1個", "Exa 17 支架 車架", "範例牌 咖啡豆2磅(900克)3入組(深焙)", "Exabox 主機 附2手把", "範例牌 M 44片/L+ 28片", "b6 IV", "範例牌 200/55R10 輪胎"]) expect(said(name, name), name).toBe("yes");
  // The number after "R7" isn't another R
  expect(said("範例牌 R7 9100X9D", "範例牌 R7 7100X")).toBe("other");
  // What only the question itself says so isn't "other" anywhere
  expect(said("範例 N°8 香水", "範例牌 香水 N°88")).toBe("-n°8");
});

describe("another product is known as one, for certain", () => {
  test("by its model number or version", () =>
    all("other", [
      ["X200", "範例牌 X2000 藍牙喇叭"],
      ["X200", "範例牌 AX200 藍牙喇叭"],
      ["EX-14Q", "範例牌 14Q 除濕機"],
      ["EX-14Q", "範例牌 EX-14Q2 除濕機"],
      ["Exa 16", "Exa 16e"],
      ["樂高 90210", "LEGO 90211 範例城堡"],
      ["Exabuds Pro 3", "Exabuds Pro 2"],
      ["Exabuds Pro 3", "Exabuds Pro 13"],
      ["Exabuds Pro 3", "Exabuds Pro 2 附3對耳塞"],
      ["Exabuds Pro 3", "Exabuds Pro 藍牙 保固3個月"],
      ["Exabuds Pro 2", "Exabuds Pro 3 2入"],
      ["Examouse 3S", "Examouse 4 無線滑鼠"],
      ["Exabox 2", "Exabox 遊戲組 附2手把"],
      ["Exabox 2", "Exabox 2入 遊戲片"],
      ["Exabox 2", "Exabox 2 cm 貼紙"],
      ["Exanote 900", "Exanote 800 附900點"],
      ["Exa 17 Pro", "Exa 17 / Exabuds"],
      ["Exa 17 Pro Max", "Exa 17 Max 256G"],
      ["Exapad 11", "Exapad Air 11吋"],
      ["Exa 17 Pro", "Exa 17 256GB"],
      ["Exa S25+", "Exa S25 256GB"],
      ["Exa S25 Ultra", "Exa S25"],
      ["小米手環10", "小米手環9 智慧10種模式"],
      ["小米 15", "小米 15T 256G"],
    ]));
  test("by its size or amount", () =>
    all("other", [
      ["紙尿褲 L", "範例牌紙尿褲 XL號36片"],
      ["紙尿褲 L", "範例牌紙尿褲 L+ 30片"],
      ["紙尿褲 L", "範例牌紙尿褲 L+號30片"],
      ["US9 跑鞋", "範例牌 跑鞋 US9.5"],
      ["床墊 5尺", "範例牌 床墊 6尺"],
      ["平底鍋 28cm", "範例牌 平底鍋 30cm"],
      ["電鍋 11人份", "範例牌 6人份電鍋"],
      ["鮮乳 1公升", "範例牌 鮮乳 290ml"],
      ["Exa 15 128GB", "Exa 15 256GB"],
      ["55吋電視", "範例牌 65型電視"],
      ["橄欖油 5L", "範例牌 橄欖油 1.5L"],
      ["除濕機 16公升", "範例牌 除濕機 6公升"],
      ["維他命C", "範例牌 維生素D 60錠"],
    ]));
  test("by another brand, and by whom it's for", () =>
    all("other", [
      ["索尼 耳機", "BOSE EX-700 耳罩式耳機"],
      ["Panasonic 吹風機", "Dyson 吹風機"],
      ["女生慢跑鞋", "範例牌 男款 慢跑鞋"],
      ["男鞋", "範例牌 女鞋 白"],
    ]));
  test("but not by a brand's name that's an ordinary word", () => {
    expect(said("範例牌 果汁機", "範例牌 果汁機 蘋果綠")).toBe("yes");
    expect(said("索尼 耳機", "蘋果綠 耳機")).toBe("-索尼");
    expect(said("蘋果汁", "範例牌 蘋果汁 1L")).toBe("yes");
    // One more, for which it's made, doesn't make it another brand's
    expect(said("安克 充電器", "Anker 充電器 iPhone 適用")).toBe("yes");
    expect(said("蘋果 充電器", "Anker 充電器 iPhone 適用")).toBe("-蘋果");
  });
});

describe("what a rule can't decide is a doubt, and says why", () => {
  test("a word that's missing", () =>
    each([
      ["兒童汽車座椅", "範例牌 汽車座椅 ISOFIX", "-兒童"],
      ["空氣清淨機濾網", "範例牌 清淨機 原廠濾網", "-空氣"],
      ["運動鞋 女", "範例牌 女款 休閒鞋", "-運動鞋"],
      ["範例牌 X200", "別牌 X200", "-範例牌"],
      ["除濕機", "範例牌 除臭防濕烘鞋機", "-除濕機"],
      ["保溫瓶 500ml", "範例牌 保溫瓶", "-500ml"],
      ["紙尿褲 L", "範例牌紙尿褲 箱購", "-l"],
      ["X200 wireless", "範例牌 X200", "-wireless"],
      ["ex 200", "exa 200", "-ex"],
      ["電動芽刷", "範例牌 音波電動牙刷", "-芽刷"],
      ["慢跑鞋 女", "範例牌 慢跑鞋", "-女"],
      ["air fryer", "範例牌 氣炸鍋", "-air -fryer"],
      ["Exa air fryer", "EXA 氣炸鍋", "-air -fryer"],
      ["慢跑鞋 女", "範例牌 女童 慢跑鞋", "-女"],
      ["維他命 D3", "範例牌 維他命 60錠", "-d3"],
      ["電子鍋", "範例牌 電子秤 附鍋", "-鍋"],
      ["小米 15", "小米 平板", "-15"],
      ["Exabox 2", "主機 2 Exabox", "-2"],
      ["Exapad 11", "Exapad 11吋", "-11 !11吋"],
    ]));
  test("nearly the same amount, or the same in several pieces", () =>
    each([
      ["鮮乳 1公升", "範例牌 鮮乳 936ml", "-1l !936ml"],
      ["米 1公斤", "範例牌 米 500g x2", "-1kg !500g x2"],
      ["衛生紙 72包", "範例牌 衛生紙 60包", "-72包 !60包"],
    ]));
  test("a word that stands in another one", () =>
    each([
      ["滑鼠", "範例牌 滑鼠墊", "!滑鼠墊"],
      ["牛奶", "範例牌 牛奶糖", "!牛乳糖"],
      ["電視", "範例牌 電視櫃 180cm", "!電視櫃"],
      ["咖啡", "範例牌 咖啡色 外套", "!咖啡色"],
      ["米", "範例牌 玉米罐頭", "!玉米罐頭"],
      ["奶粉", "嬰兒奶瓶 附奶粉盒", "!附奶粉盒"],
      ["酒精", "範例牌 無酒精濕巾", "!無酒精"],
      ["酒精", "範例牌 不含酒精濕巾", "!不含酒精"],
      ["牛奶", "範例牌 牛奶蛋糕", "!牛乳蛋糕"],
      ["電視", "範例牌 電視支架", "!電視支架"],
      ["濕紙巾", "範例牌 濕紙巾加熱器", "!濕巾加熱"],
      ["水壺", "範例牌 水壺清潔錠", "!水壺清潔"],
      ["汽車", "範例牌 汽車貼", "!汽車貼"],
      ["曬衣", "範例牌 曬衣夾", "!曬衣夾"],
      ["咖啡", "範例牌 咖啡機", "!咖啡機"],
      ["行李箱", "範例牌 行李箱箱套", "!行李箱箱"],
      ["綠茶", "範例牌 綠茶洗面乳", "!綠茶洗面乳"],
      ["生薑", "範例牌 生薑洗髮精", "!生薑洗髮乳"],
      ["泡麵", "範例牌 泡麵碗 附蓋", "!泡麵碗"],
      ["牛奶 1公升", "範例牌 牛奶瓶 1L", "!牛乳瓶"],
      ["咖啡", "範例牌 咖啡杯", "!咖啡杯"],
      ["冰塊", "範例牌 冰塊桶", "!冰塊桶"],
      ["水果", "範例牌 水果盤", "!水果盤"],
      ["平底鍋", "範例牌 平底鍋鏟", "!平底鍋鏟"],
      ["鑰匙", "範例牌 鑰匙鍊", "!鑰匙鍊"],
      ["烤箱", "範例牌 烤箱手套", "!烤箱手套"],
      ["冰箱", "範例牌 冰箱溫度計", "!冰箱溫度計"],
      ["電視", "範例牌 電視底座", "!電視底座"],
      ["天絲", "範例牌 天絲床包", "!天絲床包"],
      ["奶嘴", "範例牌 奶嘴口水巾", "!奶嘴口水巾"],
      ["範例動畫", "範例動畫馬克杯", "!範例動畫馬克杯"],
      ["範例動畫", "範例動畫拼圖 300片", "!範例動畫拼圖"],
      ["範例動畫", "範例動畫公仔", "!範例動畫公仔"],
      ["籃球", "範例牌 籃球護具", "!籃球護具"],
      ["魚缸", "範例牌 魚缸過濾器", "!魚缸過濾器"],
      ["含糖豆漿", "範例牌 不含糖豆漿", "!不含糖豆漿"],
    ]));
  test("but not what only tells how it's sold, or stands before another word of the question", () =>
    all("yes", [
      ["衛生紙", "範例牌 衛生紙箱購"],
      ["洗衣精", "範例牌 洗衣精包裝新上市"],
      ["外套", "範例牌 外套夾克"],
      ["汽車 座椅", "範例牌 汽車座椅"],
      ["滑鼠", "範例牌 滑鼠 送滑鼠墊"],
      ["滑鼠墊", "範例牌 滑鼠墊"],
      // A cup, a bin or a glove was asked for, or it's only how it's sold
      ["保溫瓶", "範例牌 保溫瓶 500ml"],
      ["保溫杯", "範例牌 不鏽鋼保溫杯"],
      ["垃圾桶", "範例牌 垃圾桶 12L"],
      ["哈密瓜 公仔", "範例牌 哈密瓜公仔"],
      ["機車 防摔手套", "範例牌 防摔 機車手套"],
      ["泡麵", "範例牌 泡麵碗裝 12入"],
      ["洗衣精", "範例牌 洗衣精瓶裝"],
      ["礦泉水", "範例牌 礦泉水桶裝"],
      ["冷氣", "範例牌 冷氣台灣製"],
      // The first word only describes the second
      ["兒童 玩具", "範例牌 兒童拼圖 益智玩具"],
      ["嬰兒 圍兜", "範例牌 嬰兒口水巾 圍兜"],
      ["保溫 水壺", "範例牌 保溫瓶 水壺"],
      ["無酒精濕巾", "範例牌 無酒精濕巾"],
    ]));
  test("the opposite, and words of two things that only look like the one", () =>
    each([
      ["無線耳機", "範例牌 無線充電盤 有線耳機", "!有線"],
      ["兒童牙膏", "兒童牙刷 成人牙膏", "!成人"],
      ["無糖豆漿", "範例牌 有糖豆漿", "-無 !有糖"],
      ["有糖豆漿", "範例牌 豆漿 無糖", "-有糖 !無糖"],
      ["有線耳機", "範例牌 無線 耳機", "-有線 !無線"],
      ["成人牙膏", "範例牌 兒童牙膏", "-成人 !兒童"],
      ["成人紙尿褲", "範例牌 嬰兒紙尿褲", "-成人 !嬰兒"],
      ["嬰兒紙尿褲", "範例牌 成人紙尿褲", "-嬰兒 !成人"],
      ["單人床包", "範例牌 雙人床包", "-單 !雙人"],
      ["雙人床包", "範例牌 單人床包", "-雙 !單人"],
      ["變頻冷氣", "範例牌 定頻冷氣", "-變 !定頻"],
      ["定頻冷氣", "範例牌 變頻冷氣", "-定 !變頻"],
      ["有線 無線 耳機", "範例牌 有線無線兩用耳機", "yes"],
    ]));
  test("a letter more after a long number can be a colour, and after a short one it's another model", () =>
    each([
      ["樂高 90210", "LEGO 90210w 範例城堡", "-90210 !90210w"],
      ["EX-14Q", "範例牌 EX-14QW 除濕機", "-ex-14q !ex-14qw"],
      ["X20", "範例牌 X20B", "other"],
    ]));
  test("its share of the question puts the likely ones first", () => {
    const shares = ["範例牌 電動牙刷", "範例牌 電動跑步機", "範例牌 雨傘"].map((name) => read("電動芽刷", name).share);
    expect(shares[0]).toBeGreaterThan(0.4);
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
    expect(shares[2]).toBe(0);
  });
});

describe("Latin letters and digits", () => {
  test("a model number may be written in any way", () =>
    all("yes", [
      ["X200", "範例牌X200藍牙喇叭"],
      ["EX-14Q", "範例牌 EX14Q 除濕機"],
      ["EX14Q", "範例牌 EX 14Q 除濕機"],
      ["除濕機EX-14Q", "範例牌 EX-14Q 除濕機"],
      ["ZK3000", "範例牌 ZK-3000/B"],
      ["AC/DC", "AC/DC 轉接頭"],
      ["ＡＢＣ１２３", "範例牌 abc123"],
      ["cafe", "範例牌 CAFÉ"],
    ]));
  test("a generation too, also in a list", () =>
    all("yes", [
      ["Exabuds Pro 3", "Exabuds Pro3"],
      ["Exabuds Pro 3", "Exabuds Pro (第3代)"],
      ["Exabuds Pro 3", "Exabuds Pro 第三代"],
      ["Exabuds Pro 3", "Exabuds Pro1/2/3 保護殼"],
      ["Examouse 3S", "Examouse 2S/3S 腳貼"],
      ["Exa 17 Pro", "Exa 17Pro 256G"],
      ["Exa S25 Ultra", "Exa S25Ultra"],
      ["Exa S25+", "Exa S25 Plus (12G/256G)"],
      ["Exa S25+", "Exa S25+ (12G/256G)"],
      ["小米手環 10", "小米手環10 黑色"],
    ]));
  test("a size stands for itself, also in a list or between two others", () =>
    all("yes", [
      ["紙尿褲 L", "範例牌紙尿褲 L44"],
      ["紙尿褲 L", "範例牌紙尿褲 M/L/XL"],
      ["紙尿褲 XXL", "範例牌紙尿褲 2XL 32片"],
      ["紙尿褲 3XL", "範例牌紙尿褲 XXXL號"],
      ["紙尿褲 XL", "範例牌紙尿褲 M-3XL 任選"],
      ["紙尿褲 L", "範例牌紙尿褲 NB~XXL"],
    ]));
  test("a size isn't a letter of something else", () => {
    expect(said("外套 L", "範例牌 外套 3L 收納袋")).toBe("other");
    expect(said("外套 S", "Men's 外套")).toBe("-s");
    expect(said("外套 XL", "範例牌 外套 S-L")).toBe("other");
  });
  test("amounts: lists, sets, ranges, and the same in another measure", () =>
    all("yes", [
      ["橄欖油 500ml", "範例牌 橄欖油 6入500毫升"],
      ["橄欖油 500ml", "範例牌 橄欖油 500mlx3"],
      ["可樂 330ml", "範例牌 可樂 330mlx24入"],
      ["平底鍋 28cm", "範例牌 平底鍋 26/28/30cm"],
      ["地毯 200cm", "範例牌 地毯 140x200cm"],
      ["地毯 140cm", "範例牌 地毯 140x200cm"],
      ["紙尿褲 10kg", "範例牌 紙尿褲 9~14公斤"],
      ["硬碟 2TB", "範例牌 硬碟 2T"],
      ["米 1500g", "範例牌 米 1.5公斤"],
      ["橄欖油 1500ml", "範例牌 橄欖油 1,500ml"],
      ["Exa 15 128GB", "Exa 15 (128G)"],
      ["餅乾 450公克", "範例牌 餅乾 450克"],
    ]));
  test("the 14L in a model number is no amount", () => expect(said("除濕機 14公升", "範例牌 除濕機 EX-14L")).toBe("-14l"));
});

test("a Pro, a Max or a Lite is another model than the one without, unless it was asked for", () => {
  const cases: [string, string, boolean][] = [
    ["Exa 17", "Exa 17 Pro Max(256G)", true],
    ["Exa 17", "Exa 17Pro", true],
    ["Exa 17", "Exa 17 256G", false],
    ["Exa 17 Pro", "Exa 17 Pro Max", true],
    ["Exa 17 Pro", "Exa 17 Pro 256G", false],
    ["Exa 17 Pro Max", "Exa 17 ProMax", false],
    ["Exa 17", "Exa 17 ProMax", true],
    // Both are in it, and one is the one that was asked for
    ["Exa 17", "Exa 17 / Exa 17 Pro", false],
    ["Examouse 3S", "Examouse 3S Lite", true],
    ["Examouse 3S", "Examouse 3S For Mac", false],
    ["Exa S25", "範例牌 S25+ (12G/256G)", true],
    ["Exa S25", "S25+保護貼", false],
    ["Exa S25+", "範例牌 S25+ (12G/256G)", false],
    ["Note 14 Pro", "Exanote Note 14 Pro+ 5G", true],
    ["EX5", "EX5 Slim", false],
    ["EX5", "EX5 Mark II", true],
    ["EX5", "EX5 MaxV", true],
    ["EX7900", "EX7900 XT", true],
    ["小米手環10", "小米手環 10 Pro", true],
    ["小米 15", "小米 15 Ultra", true],
    // Kinds of screens
    ["EX90D", "EX90D Neo QLED 電視", false],
    ["EX855", "EX855 Mini LED", false],
  ];
  for (const [question, name, is] of cases) expect(isVariant(nameOf(name), wordsOf(question)), `${question} | ${name}`).toBe(is);
  for (const word of ["Pro", "Max", "Plus", "Ultra", "Air", "Mini", "Lite", "SE", "FE", "Edge", "XL", "XT", "MaxV", "Turbo", "Neo", "Super", "Ti", "Fold", "Flip", "Sport", "Mark", "MK", "II", "III", "IV", "VI", "VII"]) expect(isVariant(nameOf(`範例牌 X200 ${word} 藍牙喇叭`), wordsOf("X200")), word).toBe(true);
});

test("an option of another size, amount or model has another product's price", () => {
  const cases: [string, string, boolean][] = [
    ["紙尿褲 L", "M 44片", true],
    ["紙尿褲 L", "L 42片", false],
    ["紙尿褲 L", "藍色", false],
    ["橄欖油 500ml", "250ml 2入", true],
    ["橄欖油 500ml", "2入", false],
    ["Exa X200", "X300 黑色", true],
    ["Exa X200", "黑色", false],
    ["Exabuds Pro 3", "Pro 2", true],
    ["Exabuds Pro 3", "白色", false],
    ["樂高 90210", "單盒", false],
  ];
  for (const [question, option, is] of cases) expect(isOther(norm(option), wordsOf(question)), `${question} | ${option}`).toBe(is);
});

test("a name with several sizes is known, and a second word with a digit isn't a second size", () => {
  const cases: [string, string, boolean][] = [
    ["紙尿褲 XL", "範例牌紙尿褲 M/L/XL/2XL 任選", true],
    ["紙尿褲 XL", "範例牌紙尿褲 XL號38片", false],
    ["保溫瓶 500ml", "範例牌 保溫瓶500ml+隨行瓶650ml", true],
    ["保溫瓶 500ml", "範例牌 保溫瓶500ml(EX-502)", false],
    ["Exa 17 256GB", "範例牌 Exa 17 256G/512G", true],
    ["Exa 17 256GB", "範例牌 Exa 17 256G", false],
    // Its other memory
    ["Exa 17 256GB", "範例牌 Exa 17 12G/256G", false],
    ["Exa 17 256GB", "範例牌 Exa 17 12GB/256GB", false],
    // More of one size, and one that lies between two
    ["衛生紙 10包", "範例牌 衛生紙 10包 送2包", false],
    ["紙尿褲 10kg", "範例牌 紙尿褲 9~14公斤", false],
    ["Exabuds Pro 3", "Exabuds Pro 1/2/3", true],
    ["Exabuds Pro 3", "Exabuds Pro 3", false],
    ["Exa X200", "Exa X200 X300 通用", true],
  ];
  for (const [question, name, is] of cases) expect(hasOthers(nameOf(name), wordsOf(question)), `${question} | ${name}`).toBe(is);
});

test("a strange question against a strange name takes no time", () => {
  const strange = ["1/", "a1", "a 1 ", "x x ", "推薦", "最便宜的", "藍牙喇叭", "藍 ", "pro max ", "a-1-", "l/m/", "十", "1.1.", "((a1", "附", ". ", "3 / "];
  const start = performance.now();
  for (const question of strange) {
    const words = wordsOf(asShopsWrite(question.repeat(40).slice(0, 80)));
    for (const name of strange) {
      const long = nameOf(name.repeat(150).slice(0, 300));
      fitOf(long, words);
      isVariant(long, words);
      hasOthers(long, words);
    }
  }
  // 289 pairs. One took a third of a second once
  expect(performance.now() - start).toBeLessThan(3000);
});
