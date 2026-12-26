/**
 * The way to both sources: how often each is asked, how long it's left alone after
 * a failure, and what's kept of its answers. All of that is in the storage, so
 * another process, or the server after a restart, knows it too.
 */
import type { Kept, Limit } from "../kept.ts";
import { DAY, HOUR, MINUTE } from "../when.ts";
import { type Answer, isNo, NoAnswer, type Send } from "./send.ts";

export interface Source {
  /** For the storage, and in SOURCE_IDS */
  id: "biggo" | "pchome";
  name: string;
  /** Requests at most. Nobody states a limit: these are guesses, far below what a person's browser does */
  hour: number;
  day: number;
  /**
   * What a further look, which only improves an answer, may use of them, on the same
   * count: it must not use up what the next question needs
   */
  further: { hour: number; day: number };
}
export const BIGGO: Source = { id: "biggo", name: "BigGo", hour: 60, day: 200, further: { hour: 45, day: 150 } };
export const PCHOME: Source = { id: "pchome", name: "PChome", hour: 30, day: 100, further: { hour: 30, day: 100 } };
/** On a computer, a reset waits for all of them */
export const SOURCE_IDS = [BIGGO.id, PCHOME.id];

/** So long a source rests between the end of one request and the next one */
export const APART = 2_000;
/** So long a failure is remembered. Waiting for a source that's down takes long each time */
export const AWAY = 2 * MINUTE;
/** After a no, unless it asks for longer */
const NO = HOUR;
const TOO_MANY = 15 * MINUTE;
/** An answer is good for whoever asks the same within this time */
export const KEPT = 30 * MINUTE;

/** Why a source gave no rows. Kept as it is, and put into words when it's told */
export interface Trouble {
  /**
   * silent: no answer, or an error of its own. refused: a clear no. unreadable: an answer
   * that this program doesn't understand. full: this server's own limit. busy: too many
   * questions at once. distrusted: its prices were wrong (check.ts)
   */
  kind: "silent" | "refused" | "unreadable" | "full" | "busy" | "distrusted";
  /** Nothing is asked before then */
  until: number;
}
export class NoRows extends Error {
  readonly trouble: Trouble;
  constructor(trouble: Trouble) {
    super(trouble.kind);
    this.trouble = trouble;
  }
}
/** Thrown by a reader at what it can't use: never less than there was, without a word */
export class Unreadable extends Error {}

/** Runs one at a time for each source: on a computer over all of its processes */
export type Alone = <T>(source: string, run: () => Promise<T>) => Promise<T>;
/** The same within this process, in the order they came. */
export function inTurn(): Alone {
  const last = new Map<string, Promise<unknown>>();
  return (source, run) => {
    const next = (last.get(source) ?? Promise.resolve()).then(run);
    last.set(
      source,
      next.catch(() => undefined),
    );
    return next;
  };
}

export interface Ask<T> {
  source: Source;
  url: string;
  /** Throws Unreadable */
  read: (answer: unknown) => T;
  /** After this it's too late to begin: nobody would wait for the answer */
  by: number;
  /** It only improves an answer that's there */
  isFurther?: boolean;
}
export interface Read<T> {
  /** When it was read */
  at: number;
  value: T;
}

export class Gate {
  readonly kept: Kept;
  private send: Send;
  private alone: Alone;

  constructor(kept: Kept, send: Send, alone: Alone) {
    this.kept = kept;
    this.send = send;
    this.alone = alone;
  }

  now = (): number => this.kept.now();

  /** What the source says now, or said in the last half hour. Throws NoRows. It's never asked twice by itself. */
  async get<T>(ask: Ask<T>): Promise<Read<T>> {
    const { source, url, by } = ask;
    // The address holds what was asked
    const name = this.kept.named(`read ${source.id}`, url);
    const had = this.kept.get<Read<T>>(name);
    if (had) return had;
    // Told without standing in the line first
    this.check(ask);
    return this.turn(source, by, async () => {
      // Somebody else can have asked the same meanwhile, or have got a no
      const meanwhile = this.kept.get<Read<T>>(name);
      if (meanwhile) return meanwhile;
      this.check(ask);
      const value = await this.once(ask);
      const read = { at: this.now(), value };
      this.kept.put(name, read, KEPT);
      return read;
    });
  }

  private turn<T>(source: Source, by: number, run: () => Promise<T>): Promise<T> {
    return new Promise((done, fail) => {
      let isOver = false;
      const late = () => new NoRows({ kind: "busy", until: this.now() });
      const timer = setTimeout(() => ((isOver = true), fail(late())), Math.max(by - this.now(), 0));
      this.alone(source.id, () => {
        clearTimeout(timer);
        return isOver ? Promise.reject(late()) : run();
      }).then(done, fail);
    });
  }

  private async once<T>({ source, url, read, isFurther }: Ask<T>): Promise<T> {
    const last = `last ${source.id}`;
    // Never longer than that, also when the computer's clock was set back
    const wait = Math.min((this.kept.get<number>(last) ?? 0) + APART - this.now(), APART);
    if (wait > 0) await new Promise((go) => setTimeout(go, wait));
    // Counted before it's sent: also one that breaks off has reached them
    const allowed = this.kept.allow(...limitsOf(source, isFurther));
    if (!allowed.ok) throw new NoRows({ kind: "full", until: this.now() + allowed.waitMs });
    const rest = `rest ${source.id}`;
    // When only a further look failed, the next question isn't held back by it. A no is one for everything
    const failed = (kind: "silent" | "unreadable", ms = AWAY) => this.rest(isFurther ? `${rest} further` : rest, kind, ms);
    let answer: Answer;
    this.kept.put(last, this.now(), APART);
    try {
      answer = await this.send(url);
    } catch (err) {
      if (err instanceof NoAnswer) throw failed("silent");
      throw err;
    } finally {
      this.kept.put(last, this.now(), APART);
    }
    const { status, body } = answer;
    const asked = waitOf(answer, this.now());
    if (isNo(status)) throw this.rest(rest, "refused", Math.max(asked, status === 429 ? TOO_MANY : NO));
    if (status >= 500) throw failed("silent", Math.max(asked, AWAY));
    // A page for people where the data should be: a consent page, a captcha, a notice
    if (status === 200 && /^\s*</.test(body)) throw this.rest(rest, "refused", NO);
    if (status !== 200) throw failed("unreadable");
    try {
      return read(JSON.parse(body));
    } catch (err) {
      if (err instanceof Unreadable || err instanceof SyntaxError) throw failed("unreadable");
      throw err;
    }
  }

  /** Throws when nothing may be asked now. */
  private check({ source, isFurther }: Pick<Ask<unknown>, "source" | "isFurther">): void {
    for (const name of [`rest ${source.id}`, ...(isFurther ? [`rest ${source.id} further`] : [])]) {
      const trouble = this.kept.get<Trouble>(name);
      if (trouble) throw new NoRows(trouble);
    }
    const waitMs = this.kept.full(...limitsOf(source, isFurther));
    if (waitMs !== undefined) throw new NoRows({ kind: "full", until: this.now() + waitMs });
  }

  /** Remembers that nothing should be asked. There's none yet, or nothing would have been asked. */
  private rest(name: string, kind: Trouble["kind"], ms: number): NoRows {
    const trouble = { kind, until: this.now() + ms };
    this.kept.put(name, trouble, ms);
    return new NoRows(trouble);
  }
}

const limitsOf = (source: Source, isFurther = false): Limit[] => {
  const { hour, day } = isFurther ? source.further : source;
  return [
    { what: `${source.id} an hour`, most: hour, ms: HOUR },
    { what: `${source.id} a day`, most: day, ms: DAY },
  ];
};

/** How long the source itself asks to be left alone: at most a day */
function waitOf({ headers }: Answer, now: number): number {
  const after = headers["retry-after"] ?? "";
  const asked = /^\d+$/.test(after) ? Number(after) * 1000 : Date.parse(after) - now || 0;
  return Math.min(Math.max(asked, 0), DAY);
}
