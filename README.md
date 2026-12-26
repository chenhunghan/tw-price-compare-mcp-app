# tw-price-compare-mcp-app: compare prices in Taiwan's shops

[繁體中文](README.zh-TW.md)

Ask Claude, ChatGPT, Muse or another AI assistant what something costs in Taiwan's big online shops, side by side, with a free server that you run yourself. For example:

- What does this model cost at momo, PChome and Costco (好市多)?
- Which shop has it for the least, new and with the official warranty (公司貨)?
- Find me the nappies my child uses, size L, and compare the price per piece.
- Look at this price once a day, and tell me when it falls below NT$5,500.

It knows 16 shops: momo, PChome, Coupang (酷澎), 蝦皮商城, Yahoo購物中心, 樂天市場, 東森購物, 全聯, Costco, 萬家福, 康是美, 屈臣氏, 燦坤, myfone, 博客來 and 特力屋.

> **Unofficial.** Not made, approved or supported by BigGo, PChome or any shop. BigGo and PChome don't offer this for programs, and **it can stop working any day.** Without BigGo, only PChome is left.

> **Only PChome's prices come from the shop itself.** All others, momo's too, come from the index of [BigGo](https://biggo.com.tw), a Taiwanese price search. BigGo doesn't promise that its data are right or new, and nobody can say how old a price is. The shop's page decides, so open the link before you buy.

## Good to know

- **The lowest number is mostly not the product.** It's a cover, a used one, a repair, another size or bait. Such listings are set aside by the words in their names, counted, and shown when you ask for them. Others stand further down with their doubt, such as a word that's missing. That works well and not always: read the name before you buy.
- **A price with options is one option's price.** The answer says which one, and what the others cost. The one you want can cost more.
- **"Listed but not seen" isn't "nobody has it".** At most 25 listings come at a time, and big shops push out the small ones. The answer says for each shop whether it has none, whether it has some that weren't seen, or whether nobody could be asked.
- **"The cheapest here" isn't "the cheapest in Taiwan".** It's the cheapest of what was read, in 16 shops, without private sellers.
- **Shipping, coupons and member prices aren't in it.** Costco is for members.
- **A model number gives the best answer.** It also helps to say what the product costs at least, about half of the usual price.

An answer looks like this (the product, sellers and prices are invented, and the links are left out):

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

## Two ways to run it

Both do the same, and are free.

| | [On Cloudflare](#on-cloudflare) | [On your own computer](#on-your-own-computer) |
| --- | --- | --- |
| Works with | any assistant, also on your phone and the web | assistants on that computer |
| Works while | always | the computer is on |
| You need | a Cloudflare and a GitHub account | [Node.js](https://nodejs.org) 22.19 or newer |

It's for one person, with their own copy. Don't use it for a shared or commercial service.

## On Cloudflare

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account and a free [GitHub](https://github.com/signup) account. Cloudflare puts your own copy of this program on GitHub, and runs your server from it.

**This way is new.** BigGo and PChome have answered a test from Cloudflare's network (26 December 2026). The whole server hasn't run there yet.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chenhunghan/tw-price-compare-mcp-app)

1. Press **Deploy to Cloudflare**, log in, and connect GitHub when it asks. Tick **Create private Git repository**.
2. Enter **OWNER_PIN**: a new PIN that only you know, at least 6 characters. Leave everything else as it is, and press **Deploy**.
3. Open your server's address, `https://tw-price-compare-mcp-app.<you>.workers.dev`. It shows how to add it to your assistant.
4. On the same page, open **Settings**, then **Updates**, and follow the steps.

Never type your PIN into a chat: your server asks for it on its own page.

### Updates

Your copy looks for a new version every day, and Cloudflare then updates your server. Your PIN and assistants stay. To update at once: your copy on GitHub, then *Actions* → **Update tw-price-compare-mcp-app** → *Run workflow*.

Whoever controls this repository can then change what your server does. Turn updates on only if you trust that. Without them your server stays as it is, also when BigGo or PChome change and it stops working.

### Removing it

1. In Cloudflare, open the Worker's **Bindings**, and note the name of the KV namespace behind `OAUTH_KV`. It holds which assistants are connected.
2. Delete the Worker, and then that namespace, under **Storage & databases → KV**: it isn't deleted with the Worker.
3. Delete your copy on GitHub.

## On your own computer

For assistants that run on that computer, such as Claude Code and Claude Desktop. It isn't on npm, so you build it yourself, with [Git](https://git-scm.com) and Node.js:

```sh
git clone https://github.com/chenhunghan/tw-price-compare-mcp-app.git
cd tw-price-compare-mcp-app
npm ci && npm run build:local
```

For Claude Code, then run this in the same folder:

```sh
claude mcp add --scope user taiwan-prices -- node "$PWD/dist/index.js"
```

For another assistant, add a local (stdio) MCP server there, with the command `node` and the full path of `dist/index.js`.

**To update,** run `git pull && npm ci && npm run build:local` in the folder, and restart your assistant.

**To delete it,** run `node dist/index.js reset` in the folder, which deletes what it kept. Then remove the server from your assistant, and delete the folder.

## Who learns what

- **BigGo and PChome learn what you search for,** and this program's name. They don't learn from this program who you are. They see where the request comes from, and on Cloudflare also your server's domain, such as `<you>.workers.dev`.
- **The shops learn nothing** until you open a link. This server never asks any of them but PChome.
- **The server forgets.** What it read is kept for half an hour, on Cloudflare encrypted. There's no log and no history of prices: your assistant remembers the last one.
- **The server does nothing by itself.** It asks only when your assistant does, and that can be a routine you've set up. Once a day for each product is enough. The server asks BigGo at most 60 times an hour and 200 a day, and PChome 30 and 100. One question needs up to three requests to BigGo and one to PChome.
- **The company behind your assistant sees everything** you ask and the answers.

Details: [SECURITY.md](SECURITY.md).

## Whether that's right for you

- **Several shops, such as momo, Costco and Yahoo, forbid programs on their sites.** This server never goes there. It reads what BigGo's index says about them.
- **BigGo's [terms](https://biggo.com.tw/official/disclaimers) don't forbid programs,** as we read them in December 2026. They don't invite them either.
- **PChome's members' terms may forbid taking its data without consent.** We couldn't read their present form.
- **BigGo gives programs that it doesn't know made-up price histories,** without saying so. This server uses no histories, and compares BigGo's prices with PChome's own when both have a product. When they don't fit, BigGo is left out for a day. That's a tripwire and not a proof.
- On one day, all prices that we could compare were the same at BigGo and in the shop: 17 of 17, at PChome, 萬家福 and Costco. momo's we couldn't compare.

It's your decision, also for routines. The program says who it is, asks slowly, and respects each refusal.

## When something is wrong

- **"Nothing found"**: try the model number, the name in Traditional Chinese, or fewer words. One word that shops write otherwise can be enough to find nothing.
- **"These can be different products or pack sizes"**: name a model or a size.
- **"Not sure, the names tell"**: these lack a word of your question, or look like something else. They can still be what you want, in the shop's own words.
- **"NOT ALL"**: there are more listings than were read. Ask for one shop alone, or give a lowest price.
- **"It's left alone until …"**: BigGo or PChome refused, and the server waits before it asks again.
- **The first one isn't the product**: ask your assistant to look again with the model number and a lowest price. If a word in its name gives it away, please [tell us](https://github.com/chenhunghan/tw-price-compare-mcp-app/issues).
- **You forgot your PIN**: in Cloudflare, open your Worker, then *Settings* → *Variables and Secrets*, and change `OWNER_PIN`.

## Development

```sh
npm ci
npx playwright install chromium
npm run check && npm run lint && npm test
npm run dev                    # the Worker on this computer; put OWNER_PIN in .dev.vars first
```

The tests never reach BigGo or a shop: [test/emulator](test/emulator) imitates both sources, with invented products and prices. [AGENTS.md](AGENTS.md) says how the program is built, and [docs/sources.md](docs/sources.md) what was seen of the sources and what isn't known.

## Licence

The program: [MIT](LICENSE). The shops' and BigGo's names are their owners' trademarks. They're here to say whose prices these are, not who made this.
