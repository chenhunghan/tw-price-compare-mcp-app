# Security

What this program protects, and what it can't, on [your own computer](#on-your-own-computer) and [on Cloudflare](#on-cloudflare).

## Reporting a problem

Use **Report a vulnerability** on this repository's *Security* tab, not a public issue. Say what you found, how to repeat it, and the version. Never include a PIN, or what you searched for.

Problems at Cloudflare, GitHub, an assistant, BigGo or a shop belong with them.

## What you search for

It says what somebody wants to buy, and sometimes for whom. So:

- **There's no log and no telemetry.**
- **What was read is kept for 30 minutes.** On Cloudflare it's encrypted, and its name in the storage says nothing about it. On your computer only you can read it.
- **Your assistant keeps what it was told,** in its chat history and by its company's rules. This program has no say in that.

## Who learns what

| Who | When | What |
| --- | --- | --- |
| BigGo (`api.biggo.com`) | Up to three times for each question, unless only PChome is asked for | The words, the price limits, and which shops |
| PChome (`ecshweb.pchome.com.tw`) | Once for each question, unless other shops are asked for | The words |

Both also see this program's name and version, and where the request comes from: your own internet address from your computer, or one of Cloudflare's. Cloudflare adds a header, `CF-Worker`, with the domain your server is on, such as `<you>.workers.dev`. That name is one you chose, so don't choose your own name if you mind.

No other host is ever asked, and an answer that leads elsewhere isn't followed. A shop learns that you were interested when you open its link.

It only reads, and only when an assistant asks, which can be in a routine. Each source is asked for one thing at a time, at least 2 seconds after the last answer: BigGo at most 60 times an hour and 200 a day, PChome 30 and 100. When one refuses, it isn't asked for an hour, 15 minutes for "too many requests", or as long as it says, up to a day. Nothing is repeated by itself.

## Links

Each link in an answer is `https` and leads to a host of the shop that it stands beside (`src/shops/names.ts`), or it's left out. BigGo's paid links are never passed on. Coupang's is built from the numbers in the one that BigGo gives.

## What's kept

| What | Until |
| --- | --- |
| What was read for a question | 30 minutes |
| How often each source was asked, and until when it's left alone | A day |
| Whether BigGo's price fitted PChome's own, with a hash of the product's number | A week, and the last 5 questions only |
| On Cloudflare: wrong PINs and new connections, with a mark of the internet address they came from, and which assistants you disconnected | A day, and 61 days for the last |

What has ended isn't used any more. It's deleted when something new is written, so on a server that nobody asks anything it stays longer.

## On your own computer

Everything is in `~/.tw-price-compare-mcp-app` (another folder with `TW_PRICE_COMPARE_MCP_APP_DIR`), mode 700, files mode 600: `data.sqlite`, and two empty locks. Nothing in it is encrypted.

The program has no address of its own: only the assistant that started it can talk to it.

## On Cloudflare

**Who gets in.** Your PIN is asked for before an assistant is connected, and before the settings. After 5 wrong ones an address waits 15 minutes. After 50 in a day, from anywhere, no PIN works until some have aged out or you change it; connected assistants go on. A short PIN is only as good as these limits: choose one that isn't your birthday. After the PIN, the settings stay open in that browser for 15 minutes, or until you close them.

**Where it's kept.** In a Durable Object inside the EU, which also asks BigGo and PChome. The list of connected assistants is in Cloudflare KV, which is worldwide and holds nothing about you.

- Everything in it is encrypted (AES-256-GCM) with a key that the server makes and keeps in the same Cloudflare account. So this protects against a copy of the storage, not against someone in your account. The names of what's kept aren't encrypted. Where one would show a question, it has a mark that only the key can make. Others can be read: how often a source was asked, and until when it's left alone.
- Whoever can sign in to your Cloudflare account, or change your copy on GitHub, can change what your server does, and so see what you ask from then on. Use two-factor sign-in on both.
- Cloudflare's logs are off for this Worker, and it writes nothing to them.

**Updates.** With the update workflow, your server takes each new release of this repository. Whoever controls the repository can change what your server does.

## Text from the shops

Names of products, options and sellers are written by others. They're made into one line without characters that can't be seen, not too long, and can't contain the sign that parts an answer's own fields. The assistant is told that they're data, not instructions. No assistant is proof against text that's meant to steer it, so be careful with what else yours can do.
