/** One request to a source, as this program and nobody else. An answer that leads elsewhere isn't followed. */
import packageJson from "../../package.json" with { type: "json" };

/** Never a browser's. Without an address on the web: some firewalls refuse that, and it would name an account */
export const USER_AGENT = `${packageJson.name}/${packageJson.version}`;
/** The whole answer has to be there in this time */
export const ANSWER_MS = 10_000;
/** Unpacked. An answer has up to 90,000 */
const MOST_BYTES = 3_000_000;

export interface Answer {
  status: number;
  headers: Record<string, string>;
  body: string;
}
export type Send = (url: string) => Promise<Answer>;

/** Nothing came back that could be read to its end */
export class NoAnswer extends Error {}

/** A redirect is one too: what's behind it, such as a consent page, isn't for programs */
export const isNo = (status: number): boolean => (status >= 300 && status < 400) || [401, 403, 429, 451].includes(status);

async function answerOf(res: Response): Promise<Answer> {
  const start = { status: res.status, headers: Object.fromEntries(res.headers), body: "" };
  // A no is one as soon as it begins. Were its page lost on the way, the source would be asked again in spite of it
  if (isNo(res.status)) {
    // Nobody needs the page, so it doesn't matter how it ends
    res.body?.cancel().catch(() => undefined);
    return start;
  }
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  for await (const chunk of res.body ?? []) {
    if ((size += chunk.length) > MOST_BYTES) throw new NoAnswer();
    body += decoder.decode(chunk, { stream: true });
  }
  return { ...start, body: body + decoder.decode() };
}

export const send: Send = async (url) => {
  // Not AbortSignal.timeout(): on Cloudflare that keeps the object awake for all this time, also after the answer
  const late = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoAnswer()), ANSWER_MS);
  });
  try {
    return await Promise.race([fetch(url, { headers: { Accept: "*/*", "User-Agent": USER_AGENT }, redirect: "manual", signal: late.signal }).then(answerOf), tooLate]);
  } catch {
    // Not what was thrown: its text can hold what was asked
    throw new NoAnswer();
  } finally {
    clearTimeout(timer);
    late.abort();
  }
};
