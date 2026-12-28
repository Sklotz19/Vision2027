import { describe, expect, it } from "vitest";
import { addDays, consistency, dayScore, goalPace, milestones, streak, weekStart } from "../lib/calc";
import type { Goal, Habit, Log } from "../lib/types";

const habit = (o: Partial<Habit> = {}): Habit => ({ id: "h", title: "x", cadence: "daily", section: "daily", category: "work", days: [0, 1, 2, 3, 4, 5, 6], weekly_target: 1, start_date: "2027-01-01", paused_from: null, paused_until: null, sort: 0, ...o });
const log = (date: string, status: Log["status"] = "done", id = "h"): Log => ({ id: date + id, habit_id: id, date, status, count: 1 });
const goal = (o: Partial<Goal> = {}): Goal => ({ id: "g", title: "g", unit: "$", start_value: 30000, current_value: 30000, target_value: 0, start_date: "2027-01-01", deadline: "2027-12-31", lead_ind: "", lag_ind: "", dependencies: "", obstacles: "", weekly: "", daily: "", next_step: "", sort: 0, updated_on: null, ...o });

describe("dates", () => {
  it("handles year and daylight-saving boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-13", 2)).toBe("2027-03-15");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
  });
});
describe("score", () => {
  const hs = [habit(), habit({ id: "f", category: "faith" })];
  it("weights categories", () => expect(dayScore("2027-02-01", hs, [log("2027-02-01")], [], { work: 25, faith: 5 })).toBe(83));
  it("leaves out excused items", () => expect(dayScore("2027-02-01", hs, [log("2027-02-01"), log("2027-02-01", "excused", "f")], [], { work: 25, faith: 5 })).toBe(100));
  it("is empty when paused", () => expect(dayScore("2027-02-01", [habit({ paused_from: "2027-01-30" })], [], [], { work: 1 })).toBeNull());
});
describe("streaks", () => {
  it("forgives one miss but not two", () => {
    expect(streak(habit(), [log("2027-02-01"), log("2027-02-03"), log("2027-02-04")], "2027-02-04")).toBe(3);
    expect(streak(habit(), [log("2027-02-01"), log("2027-02-04")], "2027-02-04")).toBe(1);
  });
  it("ignores days with nothing recorded in consistency", () => expect(consistency(habit(), [log("2027-02-01"), log("2027-02-03")], [], "2027-02-03")).toBe(100));
});
describe("goals", () => {
  it("flags missing numbers", () => expect(goalPace(goal({ current_value: null }), "2027-06-01").status).toBe("Needs your number"));
  it("is not behind before the start", () => expect(goalPace(goal(), "2026-12-28").status).toBe("Not started"));
  it("works for decreasing goals", () => {
    expect(goalPace(goal({ current_value: 15000 }), "2027-07-02")).toMatchObject({ pct: 50, status: "On track" });
    expect(goalPace(goal({ current_value: 28000 }), "2027-07-02").status).toBe("Behind");
    expect(goalPace(goal({ current_value: 0 }), "2027-07-02").status).toBe("Reached");
  });
  it("ends milestones on the target", () => expect(milestones(goal()).at(-1)).toMatchObject({ date: "2027-12-31", value: 0, quarter: 4 }));
});
