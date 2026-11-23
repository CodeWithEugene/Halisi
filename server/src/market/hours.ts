// U.S. (NYSE) market hours with DST from the IANA zone, never hard-coded offsets.
// shortcut: holiday list covers 2026–27 only; extend each December.
const HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);
const EARLY_CLOSE = new Set(["2026-11-27", "2026-12-24", "2027-11-26"]); // 13:00 ET

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short",
});
function ny(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday };
}
/** UTC instant of a New York wall-clock time (resolves DST by probing the zone offset). */
function nyInstant(date: string, minutes: number) {
  const guess = new Date(`${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00Z`);
  const shown = ny(guess);
  const shownUtc = Date.parse(`${shown.date}T00:00:00Z`) + shown.minutes * 60_000;
  return new Date(guess.getTime() + (guess.getTime() - shownUtc));
}
const tradingDay = (date: string, weekday: string) => !["Sat", "Sun"].includes(weekday) && !HOLIDAYS.has(date);
const OPEN = 9 * 60 + 30;
const closeOf = (date: string) => (EARLY_CLOSE.has(date) ? 13 * 60 : 16 * 60);

export type MarketStatus = { open: boolean; nextChange: string };

export function marketStatus(now = new Date()): MarketStatus {
  const t = ny(now);
  if (tradingDay(t.date, t.weekday) && t.minutes >= OPEN && t.minutes < closeOf(t.date))
    return { open: true, nextChange: nyInstant(t.date, closeOf(t.date)).toISOString() };
  // Find the next open: today if before 9:30 on a trading day, else the next trading day.
  for (let i = 0; i < 10; i++) {
    const d = ny(new Date(now.getTime() + i * 86_400_000));
    if (!tradingDay(d.date, d.weekday)) continue;
    if (i === 0 && t.minutes >= OPEN) continue;
    return { open: false, nextChange: nyInstant(d.date, OPEN).toISOString() };
  }
  throw new Error("no trading day within 10 days"); // only reachable if the holiday list is wrong
}
