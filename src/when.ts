/** Times are told by Taiwan's clock, which never changes for summer. */
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const parts = (at: number): Record<string, string> =>
  Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at).map(({ type, value }) => [type, value]));

/** "26 December 2026, 21:43 Taiwan time" */
export function sayMoment(at: number): string {
  const { day, month, year, hour, minute } = parts(at);
  return `${day} ${month} ${year}, ${hour}:${minute} Taiwan time`;
}
/** "22:43 Taiwan time", with its day when that isn't today. The minute after, so that it's true from its start on */
export function sayUntil(until: number, now: number): string {
  const [then, today] = [parts(until + MINUTE - 1), parts(now)];
  const isToday = then["day"] === today["day"] && then["month"] === today["month"];
  return `${isToday ? "" : `${then["day"]} ${then["month"]}, `}${then["hour"]}:${then["minute"]} Taiwan time`;
}
/** "12 minutes", "3 hours": rounded up, so that nobody is told to come too early */
export function sayWait(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE));
  if (minutes < 90) return minutes === 1 ? "a minute" : `${minutes} minutes`;
  return `${Math.ceil(minutes / 60)} hours`;
}
