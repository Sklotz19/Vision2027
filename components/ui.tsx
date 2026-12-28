"use client";
import { createContext, useContext } from "react";
import type { Data } from "@/lib/types";

export type Ctx = { data: Data; today: string; save: (q: () => PromiseLike<{ error: unknown }>) => Promise<boolean> };
export const AppCtx = createContext<Ctx>(null!);
export const useApp = () => useContext(AppCtx);

export const Card = ({ title, aside, children }: { title?: string; aside?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-3xl bg-card p-5">
    {title && <div className="mb-3 flex items-baseline justify-between"><h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{title}</h2><span className="text-sm text-muted">{aside}</span></div>}
    {children}
  </section>
);
export const Bar = ({ pct }: { pct: number }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
    <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
  </div>
);
export const Check = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button onClick={onClick} aria-label={label} aria-pressed={on} className="-m-2 shrink-0 p-2">
    <span className={`flex size-7 items-center justify-center rounded-full border text-sm transition ${on ? "border-accent bg-accent text-bg" : "border-muted/50"}`}>{on ? "✓" : ""}</span>
  </button>
);
export const fmt = (n: number, unit: string) => {
  const v = n.toLocaleString("en-US", { maximumFractionDigits: unit.startsWith("$") ? 0 : 1 });
  return unit.startsWith("$") ? `$${v}${unit.slice(1)}` : `${v} ${unit}`;
};
export const num = (v: FormDataEntryValue | null) => (v === null || String(v).trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));
