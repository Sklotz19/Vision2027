"use client";
import { useState } from "react";
import { supabase } from "@/lib/db";
import { addDays, dayScore, isScheduled, logFor, weekCount } from "@/lib/calc";
import { CATEGORIES, type Habit } from "@/lib/types";
import { Bar, Card, Check, useApp } from "./ui";

export function toggleHabit(app: ReturnType<typeof useApp>, h: Habit, date = app.today, status: "done" | "excused" = "done") {
  const l = logFor(app.data.logs, h.id, date);
  return app.save(() => l && l.status === status
    ? supabase!.from("habit_logs").delete().eq("id", l.id)
    : supabase!.from("habit_logs").upsert({ habit_id: h.id, date, status, count: 1 }, { onConflict: "habit_id,date" }));
}

function HabitList({ title, habits }: { title: string; habits: Habit[] }) {
  const app = useApp();
  const [showDone, setShowDone] = useState(false);
  const state = (h: Habit) => logFor(app.data.logs, h.id, app.today)?.status;
  const open = habits.filter((h) => !state(h)), closed = habits.filter(state);
  if (!habits.length) return null;
  return (
    <Card title={title} aside={`${habits.filter((h) => state(h) === "done").length}/${habits.filter((h) => state(h) !== "excused").length}`}>
      <ul className="space-y-4">
        {[...open, ...(showDone ? closed : [])].map((h) => (
          <li key={h.id} className="flex items-center gap-4">
            <Check on={state(h) === "done"} label={h.title} onClick={() => toggleHabit(app, h)} />
            <span className={`flex-1 ${state(h) ? "text-muted line-through" : ""}`}>{h.title}{h.title === "Hit step goal" && ` (${app.data.profile.step_goal.toLocaleString()})`}</span>
            {state(h) !== "done" && <button className="text-xs text-muted" onClick={() => toggleHabit(app, h, app.today, "excused")}>{state(h) ? "Undo excuse" : "Excuse"}</button>}
          </li>
        ))}
      </ul>
      {closed.length > 0 && <button className="mt-4 text-sm text-muted" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide" : "Show"} {closed.length} completed or excused</button>}
    </Card>
  );
}

export function PriorityForm({ date, onDone }: { date: string; onDone?: () => void }) {
  const { data, save } = useApp();
  const count = data.priorities.filter((p) => p.date === date).length;
  if (count >= 3) return <p className="text-sm text-muted">Three priorities are set for that day. Finish or remove one first.</p>;
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget, f = new FormData(form);
      const title = String(f.get("title")).trim();
      if (!title) return;
      if (await save(() => supabase!.from("priorities").insert({ date, title, category: f.get("category"), sort: Date.now() % 1e9 }))) { form.reset(); onDone?.(); }
    }}>
      <input name="title" required maxLength={200} placeholder={`Priority ${count + 1}`} aria-label="Priority" className="field basis-full" />
      <select name="category" aria-label="Category" className="field flex-1">{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <button className="btn">Add</button>
    </form>
  );
}

export default function Today() {
  const app = useApp();
  const { data, today, save } = app;
  const mine = data.priorities.filter((p) => p.date === today);
  const carry = data.priorities.filter((p) => p.date === addDays(today, -1) && !p.done).slice(0, 3 - mine.length);
  const scheduled = data.habits.filter((h) => isScheduled(h, today));
  const score = dayScore(today, data.habits, data.logs, data.priorities, data.profile.weights);
  const weekly = scheduled.filter((h) => h.cadence === "weekly" && (weekCount(data.logs, h.id, today) < h.weekly_target || logFor(data.logs, h.id, today)));
  return (
    <div className="space-y-4">
      <Card title="Execution today" aside={score === null ? "Nothing scheduled" : undefined}>
        <p className="mb-3 text-6xl font-light tabular-nums">{score ?? "–"}<span className="text-2xl text-muted">{score === null ? "" : "%"}</span></p>
        <Bar pct={score ?? 0} />
      </Card>
      <Card title="Top three">
        <ul className="mb-4 space-y-4">
          {mine.map((p) => (
            <li key={p.id} className="flex items-center gap-4">
              <Check on={p.done} label={p.title} onClick={() => save(() => supabase!.from("priorities").update({ done: !p.done }).eq("id", p.id))} />
              <span className={`flex-1 ${p.done ? "text-muted line-through" : ""}`}>{p.title}</span>
              <button aria-label={`Remove ${p.title}`} className="px-2 text-muted" onClick={() => save(() => supabase!.from("priorities").delete().eq("id", p.id))}>×</button>
            </li>
          ))}
        </ul>
        {mine.length < 3 && <PriorityForm date={today} />}
        {carry.length > 0 && <button className="mt-3 text-sm text-muted" onClick={() => save(() => supabase!.from("priorities").update({ date: today }).in("id", carry.map((p) => p.id)))}>Carry over {carry.length} unfinished from yesterday</button>}
      </Card>
      <HabitList title="Morning routine" habits={scheduled.filter((h) => h.section === "morning")} />
      <HabitList title="Non-negotiables" habits={scheduled.filter((h) => h.section === "daily")} />
      {weekly.length > 0 && (
        <Card title="Still open this week">
          <ul className="space-y-4">{weekly.map((h) => (
            <li key={h.id} className="flex items-center gap-4">
              <Check on={!!logFor(data.logs, h.id, today)} label={h.title} onClick={() => toggleHabit(app, h)} />
              <span className="flex-1">{h.title}</span>
              <span className="text-sm text-muted">{weekCount(data.logs, h.id, today)}/{h.weekly_target}</span>
            </li>
          ))}</ul>
        </Card>
      )}
    </div>
  );
}
