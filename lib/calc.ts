import type { Goal, Habit, Log, Priority } from "./types";

// All dates are plain "YYYY-MM-DD" strings in the phone's local time.
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const utc = (s: string) => Date.parse(s + "T00:00:00Z");
export const addDays = (s: string, n: number) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
export const weekday = (s: string) => new Date(utc(s)).getUTCDay();
export const weekStart = (s: string) => addDays(s, -((weekday(s) + 6) % 7)); // Monday

export const isPaused = (h: Habit, date: string) => !!h.paused_from && date >= h.paused_from && (!h.paused_until || date <= h.paused_until);
export const isScheduled = (h: Habit, date: string) => date >= h.start_date && !isPaused(h, date) && (h.cadence === "weekly" || h.days.includes(weekday(date)));
export const logFor = (logs: Log[], id: string, date: string) => logs.find((l) => l.habit_id === id && l.date === date);
export const weekCount = (logs: Log[], id: string, date: string) => {
  const a = weekStart(date), b = addDays(a, 6);
  return logs.filter((l) => l.habit_id === id && l.status === "done" && l.date >= a && l.date <= b).reduce((n, l) => n + l.count, 0);
};

/** A day with nothing recorded at all is "no data", not a failure. */
export const hasData = (date: string, logs: Log[], priorities: Priority[]) => logs.some((l) => l.date === date) || priorities.some((p) => p.date === date && p.done);

/** Weighted score 0-100 from daily habits and priorities. Excused and unscheduled items are left out. */
export function dayScore(date: string, habits: Habit[], logs: Log[], priorities: Priority[], weights: Record<string, number>): number | null {
  const tally: Record<string, [number, number]> = {};
  const add = (c: string, done: boolean) => { const t = (tally[c] ??= [0, 0]); t[0] += done ? 1 : 0; t[1] += 1; };
  for (const h of habits) {
    if (h.cadence !== "daily" || !isScheduled(h, date)) continue;
    const l = logFor(logs, h.id, date);
    if (l?.status !== "excused") add(h.category, l?.status === "done");
  }
  for (const p of priorities) if (p.date === date) add(p.category, p.done);
  let got = 0, total = 0;
  for (const [c, [done, n]] of Object.entries(tally)) { const w = weights[c] ?? 0; got += (done / n) * w; total += w; }
  return total ? Math.round((got / total) * 100) : null;
}

export function averageScore(from: string, to: string, habits: Habit[], logs: Log[], priorities: Priority[], weights: Record<string, number>) {
  const s: number[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!hasData(d, logs, priorities)) continue;
    const v = dayScore(d, habits, logs, priorities, weights);
    if (v !== null) s.push(v);
  }
  return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null;
}

/** Streak of completed scheduled days (or weeks). One isolated miss is forgiven; two in a row end it. */
export function streak(h: Habit, logs: Log[], today: string) {
  let n = 0, misses = 0;
  if (h.cadence === "weekly") {
    for (let w = weekStart(today); addDays(w, 6) >= h.start_date; w = addDays(w, -7)) {
      if (weekCount(logs, h.id, w) >= h.weekly_target) { n++; misses = 0; }
      else if (w !== weekStart(today) && !isPaused(h, w) && ++misses === 2) break;
    }
    return n;
  }
  for (let d = today; d >= h.start_date; d = addDays(d, -1)) {
    const l = logFor(logs, h.id, d);
    if (l?.status === "done") { n++; misses = 0; }
    else if (d !== today && !l && isScheduled(h, d) && ++misses === 2) break;
  }
  return n;
}

/** Percent of scheduled days completed over the last `span` days, skipping days with nothing recorded. */
export function consistency(h: Habit, logs: Log[], priorities: Priority[], today: string, span = 28) {
  let done = 0, total = 0;
  if (h.cadence === "weekly") {
    for (let i = 1; i <= Math.floor(span / 7); i++) {
      const w = addDays(weekStart(today), -7 * i);
      if (w < h.start_date || isPaused(h, w)) continue;
      total += h.weekly_target; done += Math.min(h.weekly_target, weekCount(logs, h.id, w));
    }
  } else {
    for (let i = 0; i < span; i++) {
      const d = addDays(today, -i), l = logFor(logs, h.id, d);
      if (!isScheduled(h, d) || l?.status === "excused" || !hasData(d, logs, priorities)) continue;
      if (d === today && l?.status !== "done") continue;
      total++; if (l?.status === "done") done++;
    }
  }
  return total ? Math.round((done / total) * 100) : null;
}

export type Status = "Needs your number" | "Not started" | "Reached" | "Ahead" | "On track" | "Behind";

/** Compares progress with a straight line from the starting value to the target. */
export function goalPace(g: Goal, today: string) {
  const { start_value: s, current_value: c, target_value: t } = g;
  const total = daysBetween(g.start_date, g.deadline);
  const elapsed = Math.min(total, Math.max(0, daysBetween(g.start_date, today)));
  const left = Math.max(0, daysBetween(today > g.start_date ? today : g.start_date, g.deadline));
  if (s === null || c === null) return { status: "Needs your number" as Status, pct: null, requiredPerMonth: null, actualPerMonth: null, expected: null, left };
  const span = t - s;
  const frac = span === 0 ? 1 : (c - s) / span;
  const pct = Math.round(Math.min(1, Math.max(0, frac)) * 100);
  const expected = s + span * (elapsed / total);
  const perMonth = 365.25 / 12;
  const requiredPerMonth = frac >= 1 ? 0 : left ? ((t - c) / left) * perMonth : t - c;
  const actualPerMonth = elapsed >= 7 ? ((c - s) / elapsed) * perMonth : null;
  let status: Status;
  if (frac >= 1) status = "Reached";
  else if (today < g.start_date) status = "Not started";
  else { const gap = frac - elapsed / total; status = gap > 0.05 ? "Ahead" : gap >= -0.05 ? "On track" : "Behind"; }
  return { status, pct, requiredPerMonth, actualPerMonth, expected, left };
}

/** Straight-line targets for the end of each month and quarter of the goal's life. */
export function milestones(g: Goal) {
  if (g.start_value === null) return [];
  const year = +g.deadline.slice(0, 4), total = daysBetween(g.start_date, g.deadline);
  return Array.from({ length: 12 }, (_, m) => {
    const date = iso(new Date(year, m + 1, 0));
    const f = Math.min(1, Math.max(0, daysBetween(g.start_date, date) / total));
    return { date, value: g.start_value! + (g.target_value - g.start_value!) * f, quarter: (m + 1) % 3 === 0 ? (m + 1) / 3 : null };
  }).filter((x) => x.date >= g.start_date && x.date <= g.deadline);
}
