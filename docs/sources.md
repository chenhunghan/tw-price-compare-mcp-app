# The two sources

What was seen of BigGo and PChome, how it's used, and what isn't known. Seen on 26 December 2026, from Finland and from Cloudflare in Tallinn. 46 requests to BigGo and 22 to PChome in all, by hand, and no refusal. **Seen** means that a request showed it. **Read** means a document or a page's own words. Everything else is marked as a guess.

No listing, name or price of a real shop is in this repository. The imitation in `test/emulator/shops.ts` has the same forms with invented contents.

## BigGo

`GET https://api.biggo.com/api/v1/spa/search/<words>/product?m=cp&c[]=<shop>&c[]=<shop>…`, then `price=<low>-<high>` and `sort=lp` where they're wanted. No key and no sign-in. It's what BigGo's own page asks.

**Seen**
- **`c[]` works only with `m=cp`.** Without it the shops are ignored and nothing says so. The numbers show it: with the filter, `total` was exactly the sum of the asked shops' counts, each time. Without, it was twice that. So a `total` over 1.1 times the sum makes the answer unreadable for this program. A single row of another shop is only left out and counted.
- 16 shops at once are fine. More weren't tried.
- 25 rows a page, 40 to 80 KB, 1.0 to 1.4 s. From Cloudflare 1.3 s, with the same filter.
- `total` counts the asked shops only. `filter[<shop>].count` is each shop's number of listings for this question and these price limits, with 0 for asked shops that have none.
- Nothing found: `total` 0, `list` empty, `price_range` null.
- `price=4000-` and `price=-2000`, with one end, both work.
- `sort=lp` is the cheapest first. Without a lower limit that's bait for NT$1. With one it's the only list that can say that nothing cheaper is missing.
- `multiple` is always there, with zeros when a listing has no options. `multiple.title` names one option, and **its price is `multiple.current_price`, not the row's `price`**: that's nearly always the cheapest option's (74 of 78 listings), and in 16 of 78 the two differ. So the named option is told with `current_price`. It's often not the one that was asked for.
- `price_range` with `source: "click_band"` is where most clicks go. With `price_filter` it's only the limits that were asked.
- About one row in twelve is `is_offline`: no longer sold. It keeps its last price, so it isn't compared with PChome's.
- **One word in another form can bring nothing.** For a brand's nappies with "L號" it had 0 listings, and 33 with "L". A rice cooker with "十一人份", in signs, had 0 too. So the question is sent as shops write it (`asShopsWrite` in `src/signs.ts`): in traditional signs, without "cheap" and "where to buy", "L" for "L號", and digits for numerals before some counters. That the digits bring more is a guess: no request was left to try it.
- Otherwise it finds much that lacks a word of the question, by its own knowledge of words. Most of that was the product in other words.
- Loud shops take all places: Coupang, 蝦皮商城, Yahoo, 樂天, momo and PChome. 東森 has hundreds of listings for some words, but left places to the other quiet ones in each question tried. That's why it's in the third look and not among the loud ones.
- A private seller's market at momo has the same name as momo itself, and another id (`tw_bid_…`). Those ids are never asked for.
- It answered the name of this program, with its version and no web address, each time. A name with an address in it wasn't tried.
- **Its price history is made up for programs it doesn't know:** status 200, another product's name, and a curve. Never use it. The search could go the same way one day, without an error. `src/check.ts` is there for that.

**Compared:** 17 prices of PChome, 萬家福 and Costco were the same as the shops' own, asked within half an hour. momo's can't be compared: momo isn't asked.

**Read:** [its terms](https://biggo.com.tw/official/disclaimers) don't forbid programs, and don't promise that its data are right or new. Its robots.txt closes only its paid links, which this program doesn't use.

## PChome

`GET https://ecshweb.pchome.com.tw/search/v4.3/all/results?q=<words>&page=1`

**Seen**
- 20 rows a page, 1 to 30 KB, 1.4 to 2.0 s.
- `TotalRows`, and `Prods` with `Id`, `Name`, `Price`, `OriginPrice` (the list price, the same as `Price` without a sale).
- Nothing found: status 200, `TotalRows` 0, `Prods` empty.
- The same product can stand under several numbers at different prices.
- The product's page is `https://24h.pchome.com.tw/prod/<Id>`.
- BigGo's `oid` for PChome is the same number, so one product of both is found by it.

**Read:** its general terms forbid programs only for mass orders. An old excerpt of its members' terms forbids taking its data without consent. The present form answered 403.

Its price filter and its second page weren't tried. This program applies the price limits itself, and says so.

## Ten questions, read by hand

Ten products of different kinds were asked with the real program's code: a toy and an air fryer by model number, earphones, a phone, a mouse, a rice cooker, a game console, toilet paper, nappies and a bottle. 21 requests to BigGo and 9 to PChome, no refusal. What was wrong at first, and what changed:

| Wrong | Now |
| --- | --- |
| A phone's Pro, Max and Air stood among the plain one, and a mouse's Lite too | `VARIANT` in `src/fits.ts`: set aside as another model |
| A used phone was first, under a word for "with a small regret" | More words for used ones in `src/groups.ts` |
| The three cheapest bottles were called suspicious, because sets of two had raised the middle | When a fifth or more is far below the middle, prices count as far apart (`spread` in `src/listings.ts`) |
| Nappies "M/L/XL" without data on options stood beside those of one size | "names several sizes or models" on the line |

**What's still wrong and can't be seen by rules**
- A shop that writes "Bluetooth edition" for the Lite version looks like the full one.
- A pack of wet wipes among toilet paper, and a model for another voltage. Only a reader sees those.

## 24 everyday questions in Traditional Chinese

Questions as people type them, such as "women's running shoes", "coffee beans, one pound" or "cheap ones, where to buy", also with a typo, in simplified signs and in slang. 24 requests to BigGo and 12 to PChome. Read by the program's author, an AI agent, in the listings' names.

The first version wanted every word in the name. It hid most of what fitted: 34 of 41 for one kind of air conditioner, all 25 for a question in simplified signs. So now only what tells products apart for certain counts as another product: model numbers, versions, sizes, and another brand. Everything else is shown with its doubt, after the clear ones (`src/fits.ts`). When prices are far apart, up to 16 listings are shown instead of two of each shop, in the source's order.

The first rows were right, or nearly all right, in 20 of the 24. The other four:
- Two found nothing at BigGo because of one word's form, see above. That's changed since, and one was tried again.
- A typo: no clear row, and the right product among the doubtful ones. Only a reader notices that.
- A child's car seat, in words that shops don't use: seat covers and nets came. The tool's description says to ask again in other words.

**What stays wrong on purpose,** because only a reader can tell, and longer lists of words would only move the mistake:
- Right products stand among the doubtful when a describing word is missing, or when a word stands beside its opposite, "wireless and wired".
- Things that have all words and are something else stand among the clear ones: food for an air fryer, a game of the same name as a book. Cheap ones make the prices far apart, and then nothing is called the cheapest.
- A listing whose brand this program doesn't know, or can't tell from an ordinary word, is a doubt and not another product.

**Nobody has compared the prices with the shops' own pages.**

## Not known

- Anybody's limit: no 429 came. 60 and 200 at BigGo, 30 and 100 at PChome, and 2 seconds in between are guesses, far below a person's browser.
- How old BigGo's prices are, above all momo's.
- Whether a search from Taiwan gives the same.
- Whether BigGo answers a server on Cloudflare for long. One search with the filter did, in a preview.
- **Links.** The host of 特力屋 in `src/shops/names.ts` is a guess: no row of it was seen. A wrong one costs the link and nothing else. The other 15 were seen in BigGo's links, 博客來's in seven. Coupang's link is built from the numbers of BigGo's app link, and momo's is passed on as it is. **Nobody has opened either.**
- Whether 萬家福 is what people mean by 家樂福 today. So only 萬家福 is accepted as its name.
- 70 % for "much cheaper", a fifth, 1.3 for "close", three times for a hole between two groups, 5 listings, and 20 % in the check are guesses that fitted the questions tried.
- The words that set listings aside, the brands in two languages and the words for the same thing were found in about a thousand names. Others exist. A missing one costs a doubt, not a listing.
- How often two options of one listing are two rows.

## When it changes

`npm run probe -- <words>` asks each once and prints fields, counts and times, never a name or a price. Change the imitation first, until the old program fails there in the same way, and then the program.
