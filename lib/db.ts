import { createClient } from "@supabase/supabase-js";
import type { Data } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; // public by design; row security protects the data
export const supabase = url && key ? createClient(url, key) : null;

async function all<T>(table: string, order: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) { // Supabase returns at most 1000 rows per request
    const { data, error } = await supabase!.from(table).select("*").order(order).order("id").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

export async function load(today: string): Promise<Data> {
  const seeded = await supabase!.rpc("seed_vision", { today });
  if (seeded.error) throw seeded.error;
  const p = await supabase!.from("profiles").select("*").single();
  if (p.error) throw p.error;
  const [goals, entries, habits, logs, priorities] = await Promise.all([
    all<Data["goals"][number]>("goals", "sort"), all<Data["entries"][number]>("goal_entries", "date"),
    all<Data["habits"][number]>("habits", "sort"), all<Data["logs"][number]>("habit_logs", "date"),
    all<Data["priorities"][number]>("priorities", "sort"),
  ]);
  return { profile: p.data, goals, entries, habits, logs, priorities };
}
