"use client";
import { useState } from "react";
import { supabase } from "@/lib/db";
import { addDays, averageScore, consistency, dayScore, hasData, isPaused, streak, weekStart } from "@/lib/calc";
import { CATEGORIES, type Habit } from "@/lib/types";
import { Card, useApp } from "./ui";

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function Editor({ habit, close }: { habit?: Habit; close: () => void }) {
  const { today, save } = useApp();
  return (
    <form className="space-y-3 rounded-2xl border border-line p-4" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const section = String(f.get("section"));
      const days = f.getAll("days").map(Number);
      const row = { title: String(f.get("title")).trim(), section, cadence: section === "weekly" ? "weekly" : "daily", category: f.get("category"), days: days.length ? days : [0, 1, 2, 3, 4, 5, 6], weekly_target: Number(f.get("weekly_target")) || 1, paused_from: f.get("paused_from") || null, paused_until: f.get("paused_until") || null };
      if (!row.title) return;
      if (await save(() => habit ? supabase!.from("habits").update(row).eq("id", habit.id) : supabase!.from("habits").insert({ ...row, start_date: today, sort: Date.now() % 1e9 }))) close();
    }}>
      <input name="title" required maxLength={120} defaultValue={habit?.title} placeholder="Habit" aria-label="Habit name" className="field w-full" />
      <div className="flex gap-2">
        <select name="section" aria-label="Type" defaultValue={habit?.section ?? "daily"} className="field flex-1"><option value="morning">Morning routine</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select>
        <select name="category" aria-label="Category" defaultValue={habit?.category ?? "discipline"} className="field flex-1">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <fieldset><legend className="mb-1 text-xs text-muted">Days (daily habits)</legend><div className="flex justify-between">{DAYS.map((d, i) => <label key={d} className="flex flex-col items-center text-xs"><input type="checkbox" name="days" value={i} defaultChecked={habit ? habit.days.includes(i) : true} />{d}</label>)}</div></fieldset>
      <label className="block text-xs text-muted">Times per week (weekly habits)<input name="weekly_target" type="number" min={1} max={14} defaultValue={habit?.weekly_target ?? 1} className="field w-full" /></label>
      <div className="flex gap-2">
        <label className="flex-1 text-xs text-muted">Pause from<input type="date" name="paused_from" defaultValue={habit?.paused_from ?? ""} className="field w-full" /></label>
        <label className="flex-1 text-xs text-muted">Pause until<input type="date" name="paused_until" defaultValue={habit?.paused_until ?? ""} className="field w-full" /></label>
      </div>
      <div className="flex gap-3">
        <button className="btn">Save</button><button type="button" onClick={close} className="text-muted">Cancel</button>
        {habit && <button type="button" className="ml-auto text-red-400" onClick={async () => { if (confirm(`Delete "${habit.title}" and its history?`) && await save(() => supabase!.from("habits").delete().eq("id", habit.id))) close(); }}>Delete</button>}
      </div>
    </form>
  );
}

export default function Habits() {
  const { data, today } = useApp();
  const { habits, logs, priorities, profile } = data;
  const [edit, setEdit] = useState<string | null>(null);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const avg = (from: string) => { const v = averageScore(from, today, habits, logs, priorities, profile.weights); return v === null ? "–" : `${v}%`; };
  return (
    <div className="space-y-4">
      <Card title="Execution trend" aside="Last 14 days">
        <div className="flex h-24 items-end gap-1">
          {days.map((d) => { const v = hasData(d, logs, priorities) ? dayScore(d, habits, logs, priorities, profile.weights) : null; return (
            <div key={d} title={`${d}: ${v === null ? "no data" : v + "%"}`} className={`flex-1 rounded-t ${v === null ? "bg-line" : "bg-accent"}`} style={{ height: v === null ? 3 : `${Math.max(3, v)}%` }} />
          ); })}
        </div>
        <dl className="mt-4 grid grid-cols-3 text-center">
          {[["Week", weekStart(today)], ["Month", today.slice(0, 8) + "01"], ["Year", today.slice(0, 5) + "01-01"]].map(([k, from]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="text-2xl font-light">{avg(from)}</dd></div>)}
        </dl>
        <p className="mt-3 text-xs text-muted">Days with nothing recorded are left out, not scored as zero.</p>
      </Card>
      {(["morning", "daily", "weekly"] as const).map((s) => (
        <Card key={s} title={s === "morning" ? "Morning routine" : s === "daily" ? "Daily habits" : "Weekly habits"}>
          <ul className="space-y-4">{habits.filter((h) => h.section === s).map((h) => {
            const c = consistency(h, logs, priorities, today);
            return edit === h.id ? <li key={h.id}><Editor habit={h} close={() => setEdit(null)} /></li> : (
              <li key={h.id}><button className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setEdit(h.id)}>
                <span>{h.title}{isPaused(h, today) && <span className="ml-2 text-xs text-muted">Paused</span>}<span className="block text-xs text-muted">{streak(h, logs, today)} {h.cadence === "weekly" ? "week" : "day"} streak · {c === null ? "no history yet" : `${c}% over 4 weeks`}</span></span>
                <span className="text-muted">Edit</span>
              </button></li>
            );
          })}</ul>
        </Card>
      ))}
      {edit === "new" ? <Editor close={() => setEdit(null)} /> : <button className="btn w-full" onClick={() => setEdit("new")}>New habit</button>}
    </div>
  );
}
