"use client";
import { useState } from "react";
import { supabase } from "@/lib/db";
import { goalPace, milestones } from "@/lib/calc";
import type { Goal } from "@/lib/types";
import { Bar, Card, fmt, num, useApp } from "./ui";

const TEXT = [["next_step", "Next actionable step"], ["weekly", "Weekly commitment"], ["daily", "Daily action"], ["lead_ind", "Leading indicators"], ["lag_ind", "Lagging indicators"], ["dependencies", "Dependencies"], ["obstacles", "Obstacles"]] as const;

export async function recordValue(app: ReturnType<typeof useApp>, g: Goal, value: number) {
  const ok = await app.save(() => supabase!.from("goal_entries").upsert({ goal_id: g.id, date: app.today, value }, { onConflict: "goal_id,date" }));
  // The first number you ever record becomes the starting position.
  return ok && app.save(() => supabase!.from("goals").update({ current_value: value, updated_on: app.today, start_value: g.start_value ?? value }).eq("id", g.id));
}

function Editor({ goal, close }: { goal?: Goal; close: () => void }) {
  const { save } = useApp();
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const row = {
        title: String(f.get("title")).trim(), unit: String(f.get("unit")).trim(),
        start_value: num(f.get("start_value")), target_value: num(f.get("target_value")),
        start_date: String(f.get("start_date")), deadline: String(f.get("deadline")),
        ...Object.fromEntries(TEXT.map(([k]) => [k, String(f.get(k))])),
      };
      if (!row.title || row.target_value === null) return;
      if (row.deadline <= row.start_date) return alert("The deadline must be after the start date.");
      if (await save(() => goal ? supabase!.from("goals").update(row).eq("id", goal.id) : supabase!.from("goals").insert({ ...row, current_value: row.start_value, sort: Date.now() % 1e9 }))) close();
    }}>
      {([["title", "Goal", "text"], ["unit", "Unit ($, $/mo, lb, books)", "text"], ["start_value", "Starting position", "number"], ["target_value", "Target", "number"], ["start_date", "Start date", "date"], ["deadline", "Deadline", "date"]] as const).map(([k, label, type]) => (
        <label key={k} className="block text-xs text-muted">{label}
          <input name={k} type={type} step="any" required={["title", "target_value", "start_date", "deadline"].includes(k)} defaultValue={goal?.[k] ?? (k === "start_date" ? "2027-01-01" : k === "deadline" ? "2027-12-31" : "")} className="field w-full" />
        </label>
      ))}
      {TEXT.map(([k, label]) => <label key={k} className="block text-xs text-muted">{label}<textarea name={k} rows={2} defaultValue={goal?.[k]} className="field w-full" /></label>)}
      <div className="flex gap-3">
        <button className="btn">Save</button><button type="button" className="text-muted" onClick={close}>Cancel</button>
        {goal && <button type="button" className="ml-auto text-red-400" onClick={async () => { if (confirm(`Delete "${goal.title}" and its history?`)) await save(() => supabase!.from("goals").delete().eq("id", goal.id)); }}>Delete</button>}
      </div>
    </form>
  );
}

export default function Goals() {
  const app = useApp();
  const { data, today } = app;
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {data.goals.map((g) => {
        const p = goalPace(g, today), expanded = open === g.id, ms = milestones(g);
        const nextMonth = ms.find((m) => m.date >= today), nextQuarter = ms.find((m) => m.quarter && m.date >= today);
        const history = data.entries.filter((e) => e.goal_id === g.id).slice(-5).reverse();
        return (
          <Card key={g.id}>
            {editing === g.id ? <Editor goal={g} close={() => setEditing(null)} /> : <>
              <button className="w-full text-left" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : g.id)}>
                <div className="flex justify-between gap-3"><h2 className="font-medium">{g.title}</h2><span className={`shrink-0 text-xs ${p.status === "Behind" ? "text-red-400" : "text-muted"}`}>{p.status}</span></div>
                <p className="my-2 text-2xl font-light">{g.current_value === null ? "Not set" : fmt(g.current_value, g.unit)} <span className="text-sm text-muted">→ {fmt(g.target_value, g.unit)}</span></p>
                <Bar pct={p.pct ?? 0} />
                <p className="mt-2 text-sm text-muted">Next: {g.next_step || "not set"}</p>
              </button>
              {expanded && <div className="mt-4 space-y-4 border-t border-line pt-4 text-sm">
                <form className="flex gap-2" onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget, v = num(new FormData(form).get("value"));
                  if (v !== null && await recordValue(app, g, v)) form.reset();
                }}>
                  <input name="value" type="number" step="any" inputMode="decimal" required placeholder="Where are you today?" aria-label={`Current value for ${g.title}`} className="field min-w-0 flex-1" /><button className="btn">Record</button>
                </form>
                <dl className="grid grid-cols-2 gap-3">
                  {[["Starting position", g.start_value === null ? "Not set" : fmt(g.start_value, g.unit)], ["Deadline", g.deadline], ["Complete", p.pct === null ? "–" : `${p.pct}%`], ["Days left", String(p.left)],
                    ["Required pace / month", p.requiredPerMonth === null ? "–" : fmt(p.requiredPerMonth, g.unit)], ["Actual pace / month", p.actualPerMonth === null ? "Not enough data" : fmt(p.actualPerMonth, g.unit)],
                    ["Month-end target", nextMonth ? fmt(nextMonth.value, g.unit) : "–"], [nextQuarter ? `Q${nextQuarter.quarter} milestone` : "Quarter milestone", nextQuarter ? fmt(nextQuarter.value, g.unit) : "–"],
                  ].map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd>{v}</dd></div>)}
                </dl>
                <p className="text-xs text-muted">Milestones assume steady, straight-line progress. They are a yardstick, not a forecast or a guarantee. Last update: {g.updated_on ?? "never"}.</p>
                {TEXT.map(([k, label]) => g[k] && <div key={k}><p className="text-xs text-muted">{label}</p><p>{g[k]}</p></div>)}
                {history.length > 0 && <div><p className="text-xs text-muted">Recent entries</p>{history.map((e) => <p key={e.id}>{e.date}: {fmt(e.value, g.unit)}</p>)}</div>}
                <button className="text-muted underline" onClick={() => setEditing(g.id)}>Edit goal</button>
              </div>}
            </>}
          </Card>
        );
      })}
      {editing === "new" ? <Card title="New goal"><Editor close={() => setEditing(null)} /></Card> : <button className="btn w-full" onClick={() => setEditing("new")}>New goal</button>}
    </div>
  );
}
