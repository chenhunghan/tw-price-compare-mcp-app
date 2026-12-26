# tw-price-compare-mcp-app：用 AI 助理比價

[English](README.md)

問 Claude、ChatGPT、Muse 或其他 AI 助理，一樣東西在台灣各大購物網站賣多少錢，並排比較。這是一個免費、由你自己執行的伺服器。例如：

- 這個型號在 momo、PChome 和好市多各賣多少？
- 全新、公司貨，哪一家最便宜？
- 找我家小孩用的尿布，L 號，比較每片多少錢。
- 每天看一次這個價格，低於 5,500 元就告訴我。

它查得到 16 家：momo、PChome、酷澎（Coupang）、蝦皮商城、Yahoo購物中心、樂天市場、東森購物、全聯、好市多（Costco）、萬家福、康是美、屈臣氏、燦坤、myfone、博客來和特力屋。

> **非官方。** BigGo、PChome 和任何商店都沒有製作、認可或支援它。BigGo 和 PChome 並未開放給程式使用，**隨時可能失效。** 沒有 BigGo 的話，就只剩 PChome。

> **只有 PChome 的價格來自商店本身。** 其他的，包括 momo，都來自台灣比價網站 [BigGo](https://biggo.com.tw) 的索引。BigGo 不保證資料正確或最新，也沒有人知道價格是多久以前的。以商店頁面為準，購買前請先打開連結。

## 先知道這些

- **最低的數字通常不是商品本身，** 而是保護殼、二手品、維修、其他尺寸或誘餌。這些會依名稱裡的字另外放、算出數量，你要看時再列出來。不確定的排在後面，並說明原因，例如少了哪個字。多半有效，但不是每次都對：購買前請看清楚名稱。
- **有多種規格的商品，顯示的是其中一種的價格。** 回答會說是哪一種，以及其他規格的價格範圍。你要的那種可能比較貴。
- **「有上架但沒看到」不等於「沒有人賣」。** 一次最多只有 25 筆，大商店會擠掉小商店。回答會分別說明每家店是沒有、有但沒看到，還是無法查詢。
- **「這裡最便宜」不等於「全台灣最便宜」。** 只是在讀到的資料裡最便宜，限這 16 家，不含個人賣家。
- **不含運費、折價券和會員價。** 好市多需要會員資格。
- **用型號查最準。** 也可以說它至少多少錢，大約平常價格的一半。

回答像這樣（商品、賣家和價格都是虛構的，省略了連結）：

> 範例牌 X200 · from NT$1,000 · prices in NT$ as listed, read 26 December 2026, 21:43 Taiwan time
>
> The names tell whether it's the product itself. Each shop's cheapest with all your words, of the listings that were read:
> 1. 1,950 · 樂天市場, 範例小舖 · 範例牌 X200 藍牙喇叭 公司貨 · 2 more here, 1,990 to 2,250
> 2. 2,050 · momo · 【範例牌】X200 藍牙喇叭 · 4 more here, 2,080 to 2,690
> 3. 2,190 (list price 2,490) · PChome · 範例牌 X200 藍牙喇叭
>
> Set aside by their names: 3 used, opened or near their date (1,200 to 1,500), 2 accessories or parts (1,050 to 1,150). all=true shows them.
> Listed but not seen here: Coupang (12). Ask for one alone, such as shops=["coupang"].
> None listed for these words: Costco, 全聯, 博客來, 特力屋.

最後三行的意思：依名稱另外放的有 3 件二手或即期、2 件配件；酷澎有 12 筆但這次沒看到；其餘幾家查無此字。給助理的文字是英文，助理會用你的語言回答。

## 兩種執行方式

功能相同，都免費。

| | [在 Cloudflare](#在-cloudflare) | [在自己的電腦](#在自己的電腦) |
| --- | --- | --- |
| 適用 | 任何助理，手機和網頁也可以 | 那台電腦上的助理 |
| 何時能用 | 隨時 | 電腦開著的時候 |
| 需要 | Cloudflare 和 GitHub 帳號 | [Node.js](https://nodejs.org) 22.19 或更新版本 |

一個人用自己的一份。請不要拿來做共用或商業服務。

## 在 Cloudflare

你需要免費的 [Cloudflare](https://dash.cloudflare.com/sign-up) 帳號和免費的 [GitHub](https://github.com/signup) 帳號。Cloudflare 會在 GitHub 放一份你自己的程式副本，並用它執行你的伺服器。

**這個方式還很新。** 2026 年 12 月 26 日從 Cloudflare 的網路測試時，BigGo 和 PChome 都有回應，但整個伺服器還沒有在那裡實際執行過。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chenhunghan/tw-price-compare-mcp-app)

1. 按 **Deploy to Cloudflare** 並登入，需要時連接 GitHub。勾選 **Create private Git repository**。
2. 填入 **OWNER_PIN**：自己選一組只有你知道的新 PIN 碼，至少 6 個字元。其他都不用改，按 **Deploy**。
3. 打開你的伺服器網址 `https://tw-price-compare-mcp-app.<你的名稱>.workers.dev`，頁面會教你怎麼加到助理。
4. 在同一個頁面打開 **設定**，再到 **更新**，照步驟做。

不要在聊天裡輸入 PIN 碼。你的伺服器只會在自己的頁面上問。

**更新：** 開啟後，你的副本每天檢查一次新版本並自動安裝，PIN 碼和已連接的助理都不變。想立刻更新：到你在 GitHub 上的副本，打開 *Actions* → **Update tw-price-compare-mcp-app** → *Run workflow*。能控制這個專案的人因此能改變你的伺服器，信任才開啟。不開啟的話，伺服器會維持原樣，BigGo 或 PChome 改變而失效時也一樣。

**移除：** 先在 Worker 的 **Bindings** 記下 `OAUTH_KV` 的 KV namespace 名稱。刪除 Worker 後，再到 **Storage & databases → KV** 刪除它，因為它不會一起刪除。最後刪除 GitHub 上的副本。

## 在自己的電腦

給在那台電腦上執行的助理，例如 Claude Code 和 Claude Desktop。需要 [Git](https://git-scm.com) 和 Node.js：

```sh
git clone https://github.com/chenhunghan/tw-price-compare-mcp-app.git
cd tw-price-compare-mcp-app
npm ci && npm run build:local
```

Claude Code 請在同一個資料夾執行：

```sh
claude mcp add --scope user taiwan-prices -- node "$PWD/dist/index.js"
```

其他助理請新增本機（stdio）MCP 伺服器，指令是 `node`，參數是 `dist/index.js` 的完整路徑。

更新時執行 `git pull && npm ci && npm run build:local`，再重新啟動助理。要刪除時先執行 `node dist/index.js reset`，再從助理移除並刪除資料夾。

## 誰會知道什麼

- **BigGo 和 PChome 會知道你搜尋什麼，** 以及這個程式的名稱。這個程式不會告訴它們你是誰。它們看得到請求從哪裡來，在 Cloudflare 上還有你的伺服器網域，例如 `<你的名稱>.workers.dev`。
- **各商店什麼都不會知道，** 直到你打開連結。除了 PChome，這個伺服器從不連到任何商店。
- **伺服器會忘記。** 讀到的內容只保留半小時，在 Cloudflare 上會加密。沒有記錄檔，也沒有價格歷史，上次的價格由助理記住。
- **伺服器不會自己去查，** 只有助理使用它時才會，包括你請助理設定的提醒。每樣商品一天一次就夠了。每小時最多問 BigGo 60 次、每天 200 次，PChome 則是 30 次和 100 次。一個問題最多問 BigGo 三次、PChome 一次。
- **助理背後的公司看得到你問的問題和答案。**

細節：[SECURITY.md](SECURITY.md)（英文）。

## 是否適合你

- **momo、好市多和 Yahoo 等商店禁止程式使用它們的網站。** 這個伺服器從不連過去，只讀 BigGo 索引裡的資料。
- **BigGo 的[條款](https://biggo.com.tw/official/disclaimers)沒有禁止程式，** 這是我們在 2026 年 12 月的理解，但也沒有邀請程式使用。
- **PChome 的會員條款可能禁止未經同意取用資料。** 我們讀不到目前的版本。
- **BigGo 會給不認識的程式假的價格歷史，** 而且不說明。這個伺服器不用價格歷史，兩邊都有的商品會拿 BigGo 的價格和 PChome 自己的比較。不符合時，一天內不用 BigGo。這只是警報，不是證明。
- 某一天能比較的價格，BigGo 和商店全部相同：PChome、萬家福和好市多，17 筆中 17 筆。momo 的無法比較。

要不要用，由你決定，設定提醒時也一樣。這個程式會說明自己是誰、慢慢地問，被拒絕就停。

## 出問題時

- **"Nothing found"（查無商品）**：改用型號、繁體中文名稱，或少打幾個字。只要有一個字和商店的寫法不同，就可能什麼都找不到。
- **"These can be different products or pack sizes"（可能是不同商品或包裝）**：請說明型號或尺寸。
- **"Not sure, the names tell"（不確定，請看名稱）**：名稱少了你說的某個字，或看起來像別的東西，但也可能就是你要的，只是商店的寫法不同。
- **"NOT ALL"（不是全部）**：還有更多商品沒讀到。只問一家店，或給一個最低價格。
- **"It's left alone until …"（在某個時間之前不再詢問）**：BigGo 或 PChome 拒絕了，伺服器會等一段時間再問。
- **第一筆不是你要的商品**：請助理用型號和最低價格再查一次。如果名稱裡有某個字看得出來，請[告訴我們](https://github.com/chenhunghan/tw-price-compare-mcp-app/issues)。
- **忘記 PIN 碼**：在 Cloudflare 打開你的 Worker，到 *Settings* → *Variables and Secrets*，修改 `OWNER_PIN`。

## 授權

[MIT](LICENSE)。BigGo 和各商店的名稱是其所有者的商標，這裡只用來說明價格的來源。

程式的做法在 [AGENTS.md](AGENTS.md)，資料來源的觀察和未知之處在 [docs/sources.md](docs/sources.md)（英文）。
