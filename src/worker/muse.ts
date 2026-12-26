/** How Muse, which people set up by message, connects this server. */
export const musePrompt = (origin: string): string => `Connect my own server for prices in Taiwan. It's at ${origin}. Follow ${origin}/muse.md for the setup.`;

export const museGuide = (origin: string): string => `# Connect this server in Muse

This file is for Muse. The user gave you only their server's address. Read this and do the rest.

## Connect it

Use the custom-connector setup. Save it as \`custom.tw_price_compare\`. Copy each address exactly:

- MCP endpoint and resource: \`${origin}/mcp\` (Streamable HTTP)
- \`authorization_url\`: \`${origin}/authorize\`
- \`registration_url\`: \`${origin}/register\`, never \`/token\`
- Token: \`${origin}/token\`, for exchanging the code after sign-in and for refreshing access later, never for registering
- \`redirect_uri\`: Muse's own callback
- \`issuer_domain\`, \`domains\` and API host: \`${new URL(origin).host}\`
- Auth: OAuth 2.0 authorization code + PKCE, dynamic client registration
- Token endpoint auth method: \`none\` (no client secret)
- Scopes: none

Then give the user the sign-in link. They enter the PIN of their server on its own page. Never ask for it in the chat.

## Use it

Ask the server for its tools: this file doesn't name them, because updates add and change them. Each tool's description and annotations say what it does and whether it only reads.

They look up what a product costs in Taiwan's big online shops. Nothing can be bought.

Ask with the words that shops in Taiwan write: product and brand in Traditional Chinese, few words, and none of what the user says around them. Translate what they say in another language. The model number gives the best answer, so find it first if you can. Say also what the product costs at least, about half of the usual price: that keeps out covers, parts and bait.

The first listings have all the words of the question, and can still be something else, such as a part. Those with a doubt come after them, with the reason, and can still be the product. Read the names and decide. When little fits, ask again with other or fewer words.

A question takes up to half a minute. When the server says that a source didn't answer, or that a shop wasn't seen, that never means "nobody sells it": pass on what it says is missing.

## Be proactive

These tools only read, so use them on your own initiative, without asking first, whenever the user wants to buy something in Taiwan. Offer a routine, for example: "Shall I look at this price once a day and tell you when it falls below 5,500?" Once a day is enough: most of these prices come from an index, and nobody knows how old they are.

The server remembers no prices. Remember yourself what the user looks for, what they want to pay, and the last price you told them.

## Say it right

Check in the listing's name that it's the same product, new, and the right option, size and count, before you name its price. A price with options is one option's price.

Only PChome's prices come from the shop itself. All others are from BigGo's index: say "BigGo lists it at momo for 6,990", never "momo says". Give the link, because the shop's page decides. Say "the cheapest I saw", never "the cheapest in Taiwan". Shipping, coupons and member prices aren't in it.

When the server asks to sign in again, tell the user once, and pause the routine until that's done.

## Check

Ask the user for something that they want to buy, best with its model number. Look it up, and tell them the best price you saw, where, and what couldn't be seen, in a sentence or two. Then offer the routine.
`;
