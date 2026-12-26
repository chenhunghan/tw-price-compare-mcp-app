import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { clear, FILE, locked, lockOf, openKept } from "../src/local/files.ts";
import { BIGGO, good, prod } from "./emulator/shops.ts";
import { call, computer } from "./support/computer.ts";
import { later, onDisk, temporaryFolder, until } from "./support/setup.ts";

const ended = (child: { once(event: "exit", fn: (code: number | null) => void): unknown }) => new Promise<number | null>((done) => child.once("exit", done));
const X200 = { query: "範例牌 X200" };
const HELLO = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } };

/** A computer, and what both sources have */
async function shopping() {
  const pc = await computer();
  pc.shops.goods = [good("momoshop", 1950)];
  pc.shops.prods = [prod(2190)];
  return pc;
}

describe("the command", () => {
  test("answers an assistant, and what it read is there the next time, in a folder that only this person can read", async () => {
    const pc = await shopping();
    const first = await pc.assistant();
    const text = await call(first, X200);
    expect(text).toContain("1. 1,950 · momo · 範例牌 X200 藍牙喇叭");
    expect(text).toContain("2. 2,190 · PChome");
    await first.close();
    expect(await call(await pc.assistant(), X200)).toContain("1. 1,950 · momo");
    expect(pc.shops.heard).toHaveLength(2);
    if (process.platform !== "win32") {
      expect(statSync(pc.folder).mode & 0o777).toBe(0o700);
      for (const file of readdirSync(pc.folder)) expect(statSync(join(pc.folder, file)).mode & 0o077, file).toBe(0);
    }
  });

  test("two assistants at once share their requests and take turns with others, though each is a process of its own", async () => {
    const pc = await shopping();
    pc.shops.answerMs = 700;
    const [one, two] = await Promise.all([pc.assistant(), pc.assistant()]);
    const other = { query: "X200" };
    const all = await Promise.all([call(one, X200), call(two, X200), call(two, other), call(one, other)]);
    for (const text of all) expect(text).toContain("1,950 · momo");
    expect(pc.shops.heard).toHaveLength(4);
    for (const { most } of Object.values(pc.shops.under)) expect(most).toBe(1);
    const times = pc.shops.heard.flatMap((h, i) => (h.host === BIGGO ? [pc.shops.times[i]!] : []));
    // 2 seconds from the end of one to the start of the next
    expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(2_650);
  });

  test("a refusal that one process has had holds for the others", async () => {
    const pc = await shopping();
    pc.shops.instead = () => ({ status: 403 });
    const [one, two] = await Promise.all([pc.assistant(), pc.assistant()]);
    expect(await call(one, X200)).toContain("BigGo refused this server.");
    expect(await call(two, { query: "X200" })).toContain("BigGo refused this server.");
    expect(pc.shops.heard).toHaveLength(2);
  });

  test("ends with its assistant, also while the shops haven't answered", async () => {
    const pc = await computer();
    pc.shops.instead = () => new Promise(() => undefined);
    const child = pc.start();
    const end = ended(child);
    const say = (message: object) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
    say(HELLO);
    say({ method: "notifications/initialized" });
    say({ id: 2, method: "tools/call", params: { name: "prices_search", arguments: X200 } });
    await until("the shops to be asked", () => pc.shops.heard.length === 2);
    const left = Date.now();
    child.stdin.end();
    expect(await end).toBe(0);
    // Not only once they have been given up
    expect(Date.now() - left).toBeLessThan(5_000);
  });

  test("ends at once and without a word when nobody reads its answers any more, also while the shops haven't answered", async () => {
    const pc = await computer();
    pc.shops.instead = () => new Promise(() => undefined);
    const child = pc.start();
    const end = ended(child);
    let [answers, faults] = ["", ""];
    child.stdout.on("data", (d) => (answers += d));
    child.stderr.on("data", (d) => (faults += d));
    const say = (message: object) => child.stdin.on("error", () => undefined).write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
    say(HELLO);
    await until("the first answer", () => answers.includes("\n"));
    say({ method: "notifications/initialized" });
    say({ id: 2, method: "tools/call", params: { name: "prices_search", arguments: X200 } });
    await until("the shops to be asked", () => pc.shops.heard.length === 2);
    const left = Date.now();
    child.stdout.destroy();
    say({ id: 3, method: "ping" });
    expect([await end, faults]).toEqual([0, ""]);
    expect(Date.now() - left).toBeLessThan(5_000);
  });

  test.runIf(process.platform !== "win32")("only the protocol is on standard output, and nothing is logged, whatever a library says", async () => {
    const child = (await computer()).start([], "process.on('SIGUSR2', () => { for (const way of ['log', 'info', 'debug', 'warn', 'error']) console[way](way + ' secret'); process.stderr.write('.'); })");
    let [answers, others] = ["", ""];
    child.stdout.on("data", (d) => (answers += d));
    child.stderr.on("data", (d) => (others += d));
    child.stdin.write(`${JSON.stringify(HELLO)}\n`);
    await until("the first answer", () => answers.includes("\n"));
    child.kill("SIGUSR2");
    await until("the library to have spoken", () => others.includes("."));
    expect(others).toBe(".");
    expect(answers).not.toContain("secret");
  });

  test.runIf(process.platform !== "win32" && process.getuid?.() !== 0)("a fault of its own is told without its text", async () => {
    const pc = await computer();
    mkdirSync(pc.folder);
    writeFileSync(join(pc.folder, FILE), "", { mode: 0o400 });
    for (const args of [[], ["reset"]]) expect(await pc.run(args)).toEqual({ code: 1, stdout: "", stderr: "Something in this program went wrong.\n" });
    expect(existsSync(join(pc.folder, FILE))).toBe(true);
  });

  test("reset deletes everything, also a damaged file", async () => {
    const pc = await shopping();
    await call(await pc.assistant(), X200);
    expect(onDisk(pc.folder)).toContain("X200");
    expect(await pc.run(["reset"])).toMatchObject({ code: 0, stdout: expect.stringContaining("Everything it kept is deleted") });
    expect(onDisk(pc.folder)).not.toContain("X200");
    const { database, close } = openKept(join(pc.folder, FILE));
    expect(database.all("SELECT * FROM kept")).toEqual([]);
    close();
    writeFileSync(join(pc.folder, FILE), "x".repeat(8192));
    expect(await pc.run([])).toMatchObject({ code: 1, stderr: expect.stringContaining("is damaged. Delete it with the command reset") });
    expect(await pc.run(["reset"])).toMatchObject({ code: 0 });
    expect(existsSync(join(pc.folder, FILE))).toBe(false);
  });

  test("after a reset, an assistant that's open goes on: it asks again", async () => {
    const pc = await shopping();
    const open = await pc.assistant();
    await call(open, X200);
    expect(await pc.run(["reset"])).toMatchObject({ code: 0 });
    expect(await call(open, X200)).toContain("1,950 · momo");
    expect(pc.shops.heard).toHaveLength(4);
  });

  test.each(["biggo", "pchome"])("reset waits for what's being asked of %s, so that nothing is written down after it", async (source) => {
    const folder = temporaryFolder();
    const { kept, close } = openKept(join(folder, FILE));
    later(close);
    let answer = (): void => undefined;
    const asking = locked(join(folder, lockOf(source)), () => new Promise<void>((done) => (answer = () => done(kept.put("something", 1)))));
    const reset = clear(folder);
    await new Promise((done) => setTimeout(done, 300));
    answer();
    expect(kept.get("something")).toBe(1);
    await Promise.all([asking, reset]);
    expect(kept.get("something")).toBeUndefined();
  });

  test("an unknown word explains what there is, and touches nothing", async () => {
    const pc = await computer();
    expect(await pc.run(["setup"])).toMatchObject({ code: 1, stdout: expect.stringContaining("reset     delete the answers it kept") });
    for (const word of ["--help", "help", "-h", "--version", "-v"]) expect(await pc.run([word]), word).toMatchObject({ code: 0, stdout: expect.stringMatching(/^tw-price-compare-mcp-app \d+\.\d+\.\d+/) });
    expect(existsSync(pc.folder)).toBe(false);
  });
});
