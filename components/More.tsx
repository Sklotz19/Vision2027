"use client";
import { useState } from "react";
import { supabase } from "@/lib/db";
import { CATEGORIES } from "@/lib/types";
import { Card, useApp } from "./ui";

export default function More() {
  const { data, today, save } = useApp();
  const [note, setNote] = useState("");
  const p = data.profile;
  const exportData = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ exported: today, ...data }, null, 2)], { type: "application/json" }));
    a.download = `vision2027-backup-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const theme = () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  };
  return (
    <div className="space-y-4">
      <Card title="Settings">
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const weights = Object.fromEntries(Object.keys(CATEGORIES).map((k) => [k, Math.max(0, Number(f.get(k)) || 0)]));
          const ok = await save(() => supabase!.from("profiles").update({ name: String(f.get("name")), step_goal: Math.max(1, Math.round(Number(f.get("step_goal")) || 9000)), weights }).eq("user_id", p.user_id));
          setNote(ok ? "Saved." : "");
        }}>
          <label className="block text-xs text-muted">Your name<input name="name" defaultValue={p.name} className="field w-full" /></label>
          <label className="block text-xs text-muted">Daily step goal<input name="step_goal" type="number" min={1} defaultValue={p.step_goal} className="field w-full" /></label>
          <p className="pt-2 text-xs text-muted">Score weights (relative importance)</p>
          {Object.entries(CATEGORIES).map(([k, v]) => <label key={k} className="flex items-center justify-between text-sm">{v}<input name={k} type="number" min={0} defaultValue={p.weights[k]} className="field w-20 text-right" /></label>)}
          <button className="btn w-full">Save settings</button>
          {note && <p role="status" className="text-sm text-muted">{note}</p>}
        </form>
      </Card>
      <Card title="Your data">
        <div className="space-y-3">
          <button className="btn w-full" onClick={exportData}>Download backup</button>
          <button className="btn w-full" onClick={theme}>Switch light / dark</button>
          <button className="w-full py-2 text-muted" onClick={() => supabase!.auth.signOut()}>Sign out</button>
        </div>
      </Card>
      <Card title="The code">
        <ol className="list-decimal space-y-1 pl-5 text-sm"><li>Be honest with people.</li><li>Hold true to your word.</li><li>Take responsibility for your actions and responses.</li></ol>
      </Card>
    </div>
  );
}
