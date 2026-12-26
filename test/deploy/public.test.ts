/** What the Deploy to Cloudflare button, the releases and people's copies read. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "../../scripts/merge-wrangler.mjs";
import { BIGGO, PCHOME } from "../../src/shops/gate.ts";
import { KEYS, shop } from "../../src/shops/names.ts";
import { LIMITS } from "../../src/worker/vault.ts";
import { WORDS } from "../../src/worker/words.ts";

const read = (path: string) => readFileSync(path, "utf8");
const NAME = "tw-price-compare-mcp-app";
const wrangler = parse(read("wrangler.jsonc"));
const pkg = JSON.parse(read("package.json"));

describe("the Deploy to Cloudflare button", () => {
  test("asks for OWNER_PIN only, prefills nothing, and says what each field is", () => {
    const asked = read(".dev.vars.example").split("\n").filter((l) => /^\s*[A-Z_]+\s*=/.test(l));
    expect(asked).toEqual(["OWNER_PIN="]);
    expect(Object.keys(pkg.cloudflare.bindings).sort()).toEqual(["OAUTH_KV", "OWNER_PIN"]);
    expect(pkg.cloudflare.bindings.OWNER_PIN.description).toContain(`at least ${LIMITS.leastPin} characters`);
    expect(LIMITS.leastPin).toBeLessThanOrEqual(6);
    expect(wrangler.vars).toBeUndefined();
  });

  // Never change these: a copy would lose its assistants, or not deploy any more
  test("makes the storage under the names that copies have", () => {
    expect(wrangler.name).toBe(NAME);
    expect(wrangler.kv_namespaces).toEqual([{ binding: "OAUTH_KV" }]);
    expect(wrangler.durable_objects.bindings).toEqual([{ name: "PRICES", class_name: "Prices" }]);
    expect(wrangler.migrations).toEqual([{ tag: "v1", new_sqlite_classes: ["Prices"] }]);
  });

  test("isn't placed anywhere: the object asks both sources, and both answer from the EU", () => {
    expect(wrangler.placement).toBeUndefined();
  });

  test("gives an address, and keeps no logs", () => {
    expect(wrangler.workers_dev).toBe(true);
    expect(wrangler.observability).toEqual({ enabled: false, logs: { enabled: false, invocation_logs: false } });
    expect(wrangler.upload_source_maps).toBe(false);
  });

  test("runs no build of its own: Cloudflare runs a script named build before each deploy", () => {
    expect(pkg.scripts.build).toBeUndefined();
    expect(pkg.scripts.deploy).toMatch(/^node scripts\/update-bootstrap\.mjs && wrangler deploy /);
  });
});

describe("releases", () => {
  const config = JSON.parse(read("release-please-config.json"));

  test("are tagged as the update workflow looks for them", () => {
    expect(pkg.name).toBe(NAME);
    expect(config["release-type"]).toBe("node");
    expect(Object.keys(config.packages)).toEqual(["."]);
    expect(config["include-component-in-tag"]).not.toBe(false);
    expect(read(`docs/update-${NAME}.yml`)).toContain(`refs/tags/${NAME}-v$1`);
    expect(JSON.parse(read(".release-please-manifest.json"))).toEqual({ ".": pkg.version });
  });

  // People's copies have no .github/ of this repository
  test.skipIf(!existsSync(".github/workflows/release-please.yml"))("are made only here, and not published to npm", () => {
    const workflow = read(".github/workflows/release-please.yml");
    expect(workflow).toContain(`if: github.repository == 'chenhunghan/${NAME}'`);
    expect(workflow).not.toContain("npm publish");
    expect(pkg.private).toBe(true);
  });
});

describe.each([
  ["README.md", "en"],
  ["README.zh-TW.md", "zh"],
] as const)("%s", (file, language) => {
  const text = read(file);
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);
  const before = text.slice(0, text.indexOf("deploy.workers.cloudflare.com"));
  const says = (en: string[], zh: string[]) => (language === "en" ? en : zh);

  test("says before how to get it that it's unofficial, can end any day, and whose prices these are", () => {
    for (const said of says(
      ["**Unofficial.** Not made, approved or supported by BigGo, PChome or any shop.", "**it can stop working any day.**", "Without BigGo, only PChome is left.", "**Only PChome's prices come from the shop itself.**", "nobody can say how old a price is", "**The lowest number is mostly not the product.**", "**A price with options is one option's price.**", '**"The cheapest here" isn\'t "the cheapest in Taiwan".**', "**Shipping, coupons and member prices aren't in it.**"],
      ["**非官方。**", "**隨時可能失效。**", "就只剩 PChome", "**只有 PChome 的價格來自商店本身。**", "沒有人知道價格是多久以前的", "**最低的數字通常不是商品本身，**", "顯示的是其中一種的價格", "**「這裡最便宜」不等於「全台灣最便宜」。**", "**不含運費、折價券和會員價。**"],
    )) expect(before).toContain(said);
    for (const key of KEYS) expect(before.toLowerCase(), key).toContain(shop(key).label.toLowerCase());
    // Whoever wants to buy something reads this part
    expect(before.slice(before.indexOf("\n"), before.indexOf("\n## ", before.indexOf("\n## ") + 1))).not.toMatch(/\b(MCP|OAuth|API|endpoint|Worker|JSON|repository|deploy)\b/);
  });

  test("says who learns what, what the terms say, and how often it asks", () => {
    for (const said of says(
      ["**BigGo and PChome learn what you search for,**", "`<you>.workers.dev`", "**Several shops, such as momo, Costco and Yahoo, forbid programs on their sites.**", "may forbid taking its data without consent", "made-up price histories", "That's a tripwire and not a proof", "Don't use it for a shared or commercial service", `BigGo at most ${BIGGO.hour} times an hour and ${BIGGO.day} a day, and PChome ${PCHOME.hour} and ${PCHOME.day}`],
      ["**BigGo 和 PChome 會知道你搜尋什麼，**", "`<你的名稱>.workers.dev`", "**momo、好市多和 Yahoo 等商店禁止程式使用它們的網站。**", "可能禁止未經同意取用資料", "假的價格歷史", "只是警報，不是證明", "不要拿來做共用或商業服務", `每小時最多問 BigGo ${BIGGO.hour} 次、每天 ${BIGGO.day} 次，PChome 則是 ${PCHOME.hour} 次和 ${PCHOME.day} 次`],
    )) expect(text).toContain(said);
  });

  test("has the button for this repository, and links only to what's there", () => {
    expect(links).toContain(`https://deploy.workers.cloudflare.com/?url=https://github.com/chenhunghan/${NAME}`);
    const headings = [...text.matchAll(/^#+ (.+)$/gm)].map((m) => `#${m[1]!.toLowerCase().replace(/[^\p{L}\d -]/gu, "").replaceAll(" ", "-")}`);
    for (const link of links.filter((l) => !l.startsWith("https://"))) expect(link.startsWith("#") ? headings.includes(link) : existsSync(link.split("#")[0]!), link).toBe(true);
  });

  test("gives the names and numbers as they are", () => {
    for (const name of [WORDS[language].settings, WORDS[language].updates]) expect(text).toContain(`**${name}**`);
    expect(text).toMatch(new RegExp(`OWNER_PIN\\*\\*.*${LIMITS.leastPin} `));
    // Until the name on npm is ours, anyone could take it
    expect(text).not.toMatch(/npx (-y )?tw-price/);
  });
});

test("SECURITY.md gives the limits as they are", () => {
  expect(read("SECURITY.md")).toContain(`BigGo at most ${BIGGO.hour} times an hour and ${BIGGO.day} a day, PChome ${PCHOME.hour} and ${PCHOME.day}`);
});

test("nobody is told that it's in a registry, before it has worked on a real server", () => {
  expect(existsSync("server.json")).toBe(false);
  expect(JSON.parse(read("release-please-config.json")).packages["."]).toEqual({});
});
