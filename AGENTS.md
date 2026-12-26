# Instructions for agents

An MCP server that says what a product costs in 16 Taiwanese shops, side by side. It asks BigGo's index with its shop filter, and PChome itself. It runs on the person's own computer, or in their own Cloudflare account, with the same tool and answers. It only reads. Keep it small. Ask the maintainer before changing a rule.

People spend money after its answers. A wrong first line here costs more than a missing feature.

## Never

- Put something first that isn't the product: a cover, a used one, a repair, another size or model, bait. What has a doubt never leads, and is never the cheapest. What's set aside is counted with its prices, and shown with `all`. Nothing that was read is left out without a word: `test/listings.test.ts` sums it up.
- Tell a price of a listing with options as the listing's price. It's one option's.
- Mix up "nothing found", "didn't answer", "refused", "couldn't be read" and "listed there, but not seen in this answer". They're five things, for each shop. When neither source answered, it's an error and no empty list.
- Say "the cheapest in Taiwan", "momo says", or that a listing is the product. The program only knows that it has all the words. All prices but PChome's are from BigGo's index, and the answer says so.
- Call a price the cheapest when the prices are far apart: they're different things then.
- Hide a listing because a Chinese describing word is missing. Shops use other words, and that hid most of what fitted. It's shown with the word that's missing. Only model numbers, versions, sizes, and another brand make it another product.
- Make a list of words longer to get one more name right. The assistant reads Chinese better than any list: show it the name and the doubt.
- Work out a price per piece from a name: a third of the tries were wrong.
- Ask a host other than `api.biggo.com` and `ecshweb.pchome.com.tw`. The shops themselves forbid programs or have refused, also to try a link.
- Pass for a browser, or send `Origin`, `Referer` or a cookie. No way around a refusal, a consent page, a captcha or a limit. Nothing is repeated by itself.
- Put a web address into the program's name for requests: some firewalls refuse that, and it would name the maintainer's account in everybody's requests.
- Ask BigGo without `m=cp`, use its price history (made up for unknown programs), or pass on its paid links.
- Let a further look, which only improves an answer, use up what the next question needs, or rest it by its failure. It stops at 45 of 60 requests an hour, and only a clear no holds for everything.
- Put a real listing, product name or price into code, tests, documents or commits. Examples are invented: 範例牌 X200.
- Contact BigGo or PChome from a test. By hand: few, one at a time, at least 8 seconds apart, and stop at the first refusal.
- Forbid an assistant to use the tool by itself, in a routine or in a summary. They're told to be proactive. The server itself has no schedule, and does nothing that nobody asked for.
- Leave out that this is unofficial, or use a shop's logo or look.
- Tell anyone to run `npx tw-price-compare-mcp-app`: the name on npm isn't ours.

## How it's built

Shared by both versions:

- `src/shops/names.ts`: the shops, their names, BigGo's ids, the hosts their links may have, and which are loud. `ask.ts`: what's asked, in one form.
- `src/shops/gate.ts`: the only way to a source. One request at a time for each, 2 seconds apart, counted right before it's sent, and kept for 30 minutes by its address. A failure is kept as a kind and an end (`Trouble`), and put into words when it's told. `send.ts` sends.
- `src/shops/biggo.ts`, `pchome.ts`: addresses, and readers that throw at what they can't use. A row that isn't understood, or is of a shop that wasn't asked for, is counted. Over a fifth of those, or a total above the asked shops' sum, makes the answer unreadable. The name of an option goes with its own price, `current_price`. What was seen of each: `docs/sources.md`.
- `src/steps.ts`: which requests a question makes, three to BigGo at most. All shops first. When that wasn't everything, momo alone if under 3 of its listings came, and then the quiet shops that have something and got no place. Loud shops are never in that one: they'd take its places too.
- `src/check.ts`: whether BigGo's prices still fit PChome's own. One question counts once, three of the last five shut BigGo out for a day, and then it begins anew.
- `src/signs.ts`: one form for both sides before they're compared (simplified signs, numerals, measures, words for the same), and the question as shops write it. `src/brands.ts`: brands in two languages.
- `src/fits.ts`: what a name says to each word of the question: yes, another product, or a doubt with its reason. Latin letters and digits count as whole words, a model number may not go on, and Chinese may be in pieces of two signs and more. It also knows another size or model (`isOther`, `isVariant`, `hasOthers`). A question always fits a name that's the question itself: a word that would be misread there is only looked for as it stands.
- `src/groups.ts`: which listings fit, which are doubtful, and the words that set one aside. An accessory counts as one only if it's also under 70 % of the usual price. A group is off when the question has one of its words.
- `src/listings.ts`: everything that was read, each listing once and in one place, whether the prices are close, apart or in two groups with a hole between them, and each shop's state.
- `src/answers.ts`: what the tool says. `src/server.ts`: the tool and the instructions for assistants. Empty inputs are the same as none, and an unknown field is refused by its name.
- `src/kept.ts`: what's remembered: values by name, each until its time, in SQLite. Synchronous, so nothing comes between reading and writing. A name that shows a question goes through `named()`.

On a computer, `src/local`: `index.ts` is the command, one process for each assistant. They share a folder (`files.ts`), and with it the counts, the pauses and the answers. A lock for each source lets one process at a time ask it, and `reset` waits for both.

On Cloudflare, `src/worker`:

- `index.ts`: OAuth, limits, and which page. It passes an assistant's request on to one Durable Object, `object.ts`, which does everything else and sends the requests itself. What it has begun to ask is finished and kept, also when the assistant hangs up. There's no `placement`: both sources answer from Europe.
- `vault.ts`: wrong PINs and disconnected assistants. `keys.ts`: sealing and signing.
- `words.ts`: every text on the pages, in English and Traditional Chinese as in Taiwan. `muse.ts`: the guide for Muse. It names no tool: the server gives the list.
- `wrangler.jsonc`: people's copies get resource ids written into it. Never rename a binding, the class or the objects "owner" and "keyring", and only add migrations.
- `docs/update-tw-price-compare-mcp-app.yml` is the update workflow for people's copies, which don't get `.github/`. The one in `.github/workflows` is the same file. A copy's workflow can't update itself, so its logic is in `scripts/merge-wrangler.mjs`.
- No script named `build`: Cloudflare would run it before each deploy.

## What's proven, and what isn't

- **Proven here:** the rules above, with an imitation that has the real answers' forms. Both versions give the same answers to the same questions, as built.
- **Seen once, on 26 December 2026:** the forms of both sources, 34 real questions read by an AI agent, and each source answering from Cloudflare's network in a preview.
- **Not known:** `docs/sources.md`, "Not known". Above all: how old BigGo's prices are, both limits, whether the built links to Coupang open, and whether the whole server runs on a real Cloudflare account. No assistant has used it yet.

## Work

- `npm run check`, `npm run lint`, `npm test`, `npm run build:local`, `npm run build:check` (the Worker's bundle and its size). `npx playwright install chromium` once.
- `npm run probe -- <words>` asks the real sources once each: by hand, and seldom.
- `PAGES_OUT=file` saves the pages that the tests see.
- Whatever the tool says must be the same in both versions: `test/worker/assistants.test.ts` asks both.
- Answers are under 6,000 characters, and never over 8,000: `fitted` in `src/answers.ts` drops the last listings and says so, never what's missing.
- `test/emulator/shops.ts` has the traps of the real sources. When one of them changes, change it first.
- Tests stay on this computer (`test/support/offline.mjs` for Node.js, `--host-resolver-rules` for the browser). Most move the clock themselves, the others wait for a result and not for a time.
- A rule needs a test that fails without it: take it out and see. In December 2026 about 390 were taken out one at a time, and only two that can't be seen from outside went unnoticed. The lists of brands, simplified signs and words for the same thing have samples only.
- A new word in `src/groups.ts` needs a name that it sets aside, and one that it doesn't when it could be a part of another word, in `test/listings.test.ts`.
- Pages: one question, few words, English and Traditional Chinese, WCAG 2.2 AA.
- A pressed button says that its answer is on its way (`BUSY_SCRIPT` in `src/worker/html.ts`, on every page with a form). Every form must work without the script.
- Exact versions in package.json, the newest MCP SDK, few packages.
- There's no `server.json` yet, the entry in the official MCP registry: it comes once this has worked on a real server, with the job that sends it.
- Comments only for a why that isn't obvious. Conventional commits: release-please makes the releases from them.
