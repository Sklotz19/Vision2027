"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { load, supabase } from "@/lib/db";
import { addDays, iso } from "@/lib/calc";
import type { Data } from "@/lib/types";
import { AppCtx, Card, num, useApp, type Ctx } from "./ui";
import Today, { PriorityForm, toggleHabit } from "./Today";
import Goals, { recordValue } from "./Goals";
import Habits from "./Habits";
import More from "./More";

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6"><h1 className="text-center text-sm tracking-[0.4em]">VISION 2027</h1>{children}</main>;
}

// Screen lock after wrong codes. It guards this screen only; Supabase applies its own server limits.
const TRIES = 3, LOCK_MIN = 15, KEY = "signin-lock";
const readLock = (): { n: number; until: number } => { try { return JSON.parse(localStorage.getItem(KEY) ?? "") ; } catch { return { n: 0, until: 0 }; } };
const writeLock = (v: { n: number; until: number }) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const lockedFor = () => Math.max(0, Math.ceil((readLock().until - Date.now()) / 60000));
const clearTries = () => writeLock({ n: 0, until: 0 });
function recordMiss() {
  const n = readLock().n + 1;
  writeLock(n >= TRIES ? { n: 0, until: Date.now() + LOCK_MIN * 60000 } : { n, until: 0 });
  return Math.max(0, TRIES - n);
}

function Auth({ recovering, done }: { recovering: boolean; done: () => void }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Shell><Card>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const email = String(f.get("email")), password = String(f.get("password"));
        const wait = lockedFor();
        if (!recovering && mode === "in" && wait) return setMsg(`Locked after ${TRIES} wrong codes. Try again in ${wait} min.`);
        setBusy(true); setMsg("");
        if (recovering) {
          const { error } = await supabase!.auth.updateUser({ password });
          if (error) setMsg(error.message); else done();
        } else if (mode === "in") {
          const { error } = await supabase!.auth.signInWithPassword({ email, password });
          if (!error) clearTries();
          else if (error.code === "invalid_credentials") {
            const left = recordMiss();
            setMsg(left ? `Wrong email or code. ${left} ${left === 1 ? "try" : "tries"} left.` : `Locked after ${TRIES} wrong codes. Try again in ${LOCK_MIN} min.`);
          } else setMsg(error.message);
        } else {
          const { data, error } = await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
          setMsg(error ? error.message : data.session ? "" : "Check your email to confirm, then sign in.");
        }
        setBusy(false);
      }}>
        {!recovering && <input name="email" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" className="field w-full" />}
        <input name="password" type="password" required minLength={6} inputMode="numeric" autoComplete={mode === "in" && !recovering ? "current-password" : "new-password"} placeholder={recovering ? "New 6-digit code" : "6-digit code"} aria-label="Code" className="field w-full" />
        <button disabled={busy} className="btn w-full">{recovering ? "Set new code" : mode === "in" ? "Sign in" : "Create account"}</button>
        {msg && <p role="alert" className="text-sm text-muted">{msg}</p>}
      </form>
      {!recovering && <div className="mt-4 flex justify-between text-sm text-muted">
        <button onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Create account" : "I have an account"}</button>
        <button onClick={async () => {
          const email = document.querySelector<HTMLInputElement>('input[name="email"]')!.value;
          if (!email) return setMsg("Type your email first.");
          const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
          setMsg(error ? error.message : "If that account exists, a reset link is on its way.");
        }}>Forgot code</button>
      </div>}
    </Card></Shell>
  );
}

const SETUP = ["Closing commissions per month (Reece)", "Business personal income per month", "Car debt", "Savings and investments", "Body weight", "Body fat (estimate)"];

function Onboarding() {
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const goals = app.data.goals.filter((g) => SETUP.includes(g.title));
  return (
    <Shell><Card title="Where you stand today">
      <p className="mb-4 text-sm text-muted">Your goals and habits are already filled in. Add the numbers you know. Leave the rest blank; nothing is guessed.</p>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const f = new FormData(e.currentTarget);
        for (const g of goals) { const v = num(f.get(g.id)); if (v !== null && !(await recordValue(app, g, v))) return setBusy(false); }
        await app.save(() => supabase!.from("profiles").update({ onboarded: true }).eq("user_id", app.data.profile.user_id));
        setBusy(false);
      }}>
        {goals.map((g) => <label key={g.id} className="block text-xs text-muted">{g.title} ({g.unit})<input name={g.id} type="number" step="any" min={0} inputMode="decimal" className="field w-full" /></label>)}
        <button disabled={busy} className="btn w-full">Start</button>
      </form>
    </Card></Shell>
  );
}

function QuickAdd({ close }: { close: () => void }) {
  const app = useApp();
  const [kind, setKind] = useState("priority");
  const [when, setWhen] = useState(0);
  return (
    <div className="fixed inset-0 z-20 flex items-end bg-black/60" onClick={close}>
      <div role="dialog" aria-label="Quick add" className="safe mx-auto max-h-[80dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex gap-2">{[["priority", "Priority"], ["number", "Goal number"], ["habit", "Habit done"]].map(([k, v]) => <button key={k} onClick={() => setKind(k)} className={`flex-1 rounded-full border py-2 text-sm ${kind === k ? "border-accent" : "border-line text-muted"}`}>{v}</button>)}</div>
        {kind === "priority" && <>
          <select className="field w-full" aria-label="Day" value={when} onChange={(e) => setWhen(+e.target.value)}><option value={0}>Today</option><option value={1}>Tomorrow</option></select>
          <PriorityForm date={addDays(app.today, when)} onDone={close} />
        </>}
        {kind === "number" && <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget), g = app.data.goals.find((x) => x.id === f.get("goal")), v = num(f.get("value"));
          if (g && v !== null && await recordValue(app, g, v)) close();
        }}>
          <select name="goal" aria-label="Goal" className="field w-full">{app.data.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>
          <input name="value" type="number" step="any" inputMode="decimal" required placeholder="Today's value" aria-label="Value" className="field w-full" />
          <button className="btn w-full">Record</button>
        </form>}
        {kind === "habit" && <ul>{app.data.habits.map((h) => <li key={h.id}><button className="w-full py-3 text-left" onClick={async () => {
          const already = app.data.logs.some((l) => l.habit_id === h.id && l.date === app.today && l.status === "done");
          if (already || await toggleHabit(app, h)) close();
        }}>{h.title}</button></li>)}</ul>}
      </div>
    </div>
  );
}

const TABS = [["today", "Today", Today], ["habits", "Habits", Habits], ["goals", "Goals", Goals], ["more", "More", More]] as const;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<string>("today");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const latest = useRef(0);
  const userId = session?.user.id;

  const refresh = useCallback(async () => {
    const n = ++latest.current, t = iso(new Date());
    setToday(t);
    try { const d = await load(t); if (n === latest.current) { setData(d); setError(""); } }
    catch { if (n === latest.current) setError("Couldn't reach your data. Check your connection, then tap to retry."); }
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => { if (event === "PASSWORD_RECOVERY") setRecovering(true); setSession(s); if (!s) { latest.current++; setData(null); setTab("today"); } });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Reload on sign-in and whenever you come back to the app, so phone and computer stay in step.
  useEffect(() => {
    if (!userId) return;
    refresh();
    const wake = () => { setOnline(navigator.onLine); if (document.visibilityState === "visible") refresh(); };
    const net = () => wake();
    document.addEventListener("visibilitychange", wake); window.addEventListener("online", net); window.addEventListener("offline", net);
    const timer = setInterval(() => { if (iso(new Date()) !== today && today) refresh(); }, 60000);
    return () => { document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", net); window.removeEventListener("offline", net); clearInterval(timer); };
  }, [userId, refresh, today]);

  const save: Ctx["save"] = async (q) => {
    try {
      const { error } = await q();
      if (error) throw error;
      await refresh();
      return true;
    } catch {
      setError("That didn't save. Check your connection and try again.");
      return false;
    }
  };

  if (!supabase) return <Shell><Card title="Setup needed"><p>The database isn't connected yet. Follow step 3 of the launch guide: add the two Supabase values in Vercel, then redeploy.</p></Card></Shell>;
  if (session === undefined) return <Shell><p className="text-center text-muted">Loading…</p></Shell>;
  if (!session || recovering) return <Auth recovering={recovering} done={() => setRecovering(false)} />;
  if (!data) return <Shell>{error ? <button className="btn" onClick={refresh}>{error}</button> : <p className="text-center text-muted">Loading…</p>}</Shell>;

  const View = TABS.find((t) => t[0] === tab)![2];
  return (
    <AppCtx.Provider value={{ data, today, save }}>
      {!data.profile.onboarded ? <Onboarding /> : <>
        <main className="mx-auto max-w-md px-4 pb-44 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
          <header className="mb-5">
            <p className="text-xs tracking-[0.3em] text-muted">VISION 2027</p>
            <h1 className="text-3xl font-light">{tab === "today" ? new Date(today + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : TABS.find((t) => t[0] === tab)![1]}</h1>
          </header>
          <View />
        </main>
        <button aria-label="Quick add" onClick={() => setAdding(true)} className="fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] right-4 z-10 size-14 rounded-full bg-accent text-3xl font-light text-bg shadow-lg">+</button>
        <nav className="safe fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex max-w-md">{TABS.map(([k, label]) => <button key={k} onClick={() => { setTab(k); scrollTo(0, 0); }} aria-current={tab === k ? "page" : undefined} className={`flex-1 py-4 text-sm ${tab === k ? "font-semibold" : "text-muted"}`}>{label}</button>)}</div>
        </nav>
        {adding && <QuickAdd close={() => setAdding(false)} />}
      </>}
      {(error || !online) && <button onClick={refresh} role="alert" className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+0.5rem)] z-30 rounded-2xl bg-red-900 p-3 text-sm text-white">{error || "You're offline. Changes can't be saved until you reconnect."}</button>}
    </AppCtx.Provider>
  );
}
