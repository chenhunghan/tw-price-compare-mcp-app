import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, vi } from "vitest";
import { Answers } from "../../src/answers.ts";
import { openKept } from "../../src/local/files.ts";
import type { Asked } from "../../src/shops/ask.ts";
import { Gate, inTurn } from "../../src/shops/gate.ts";
import { send } from "../../src/shops/send.ts";
import { Tell } from "../../src/tell.ts";
import { FakeShops } from "../emulator/shops.ts";

const undo: (() => unknown)[] = [];
/** Runs after the test, the latest first. */
export const later = (fn: () => unknown): void => void undo.push(fn);
afterEach(async () => {
  for (const fn of undo.splice(0).reverse()) await fn();
});

export function temporaryFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "tw-price-compare-test-"));
  later(() => rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return folder;
}

/** What's remembered, in memory only, with a clock that the test moves */
export function memory(now?: () => number) {
  const { kept, database, close } = openKept(undefined, now);
  later(close);
  return { kept, database };
}

/** 21:43 in Taiwan */
export const NOW = "2026-12-26T13:43:00Z";
export const QUERY = "範例牌 X200";

/** The program's parts over the imitated shops, in memory only. Time stands still but for what the test lets pass. */
export function program(now = NOW) {
  vi.useFakeTimers({ now: new Date(now) });
  const shops = new FakeShops();
  vi.stubGlobal("fetch", shops.fetch);
  const { kept, database } = memory();
  later(() => (vi.unstubAllGlobals(), vi.useRealTimers()));
  /** As after a restart: the storage stays, everything else is new. */
  const start = (): Answers => new Answers(new Gate(kept, send, inTurn()));
  const answers = start();
  return {
    shops,
    kept,
    database,
    start,
    answers,
    /** What a person's assistant gets, once it's there */
    search: (asked: Partial<Asked> = {}): Promise<string> => said(answers.search({ query: QUERY, ...asked })),
    /** Everything that's kept, as text */
    rows: (): string => JSON.stringify(database.all("SELECT * FROM kept")),
  };
}
export const pass = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
/** Lets time pass until it's done, and says how long that took. What was thrown is its text. */
export async function timed(work: Promise<string>, most = 200_000): Promise<{ text: string; ms: number }> {
  const start = Date.now();
  let text: string | undefined;
  work.then(
    (t) => (text = t),
    (err: Error) => (text = err instanceof Tell ? `ERROR ${err.message}` : `FAULT ${err.stack}`),
  );
  await pass(0);
  while (text === undefined) {
    if (Date.now() - start > most) throw new Error("It never ends");
    await pass(100);
  }
  return { text, ms: Date.now() - start };
}
export const said = async (work: Promise<string>): Promise<string> => (await timed(work)).text;

/** Everything on the disk, as text */
export const onDisk = (folder: string): string =>
  readdirSync(folder, { recursive: true, encoding: "utf8", withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => readFileSync(join(f.parentPath, f.name), "utf8"))
    .join("\n");

/** Waits until something is true, however long this computer needs. */
export async function until<T>(what: string, look: () => T | Promise<T>, ms = 40_000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 25))) {
    const found = await look();
    if (found) return found;
  }
  throw new Error(`Waited in vain: ${what}`);
}
