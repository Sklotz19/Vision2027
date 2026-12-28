export type Profile = { user_id: string; name: string; step_goal: number; weights: Record<string, number>; onboarded: boolean };
export type Goal = { id: string; title: string; unit: string; start_value: number | null; current_value: number | null; target_value: number; start_date: string; deadline: string; lead_ind: string; lag_ind: string; dependencies: string; obstacles: string; weekly: string; daily: string; next_step: string; sort: number; updated_on: string | null };
export type Entry = { id: string; goal_id: string; value: number; date: string };
export type Habit = { id: string; title: string; cadence: "daily" | "weekly"; section: "morning" | "daily" | "weekly"; category: string; days: number[]; weekly_target: number; start_date: string; paused_from: string | null; paused_until: string | null; sort: number };
export type Log = { id: string; habit_id: string; date: string; status: "done" | "excused"; count: number };
export type Priority = { id: string; date: string; title: string; category: string; done: boolean; sort: number };
export type Data = { profile: Profile; goals: Goal[]; entries: Entry[]; habits: Habit[]; logs: Log[]; priorities: Priority[] };
export const CATEGORIES: Record<string, string> = { work: "Work and sales", business: "Business", fitness: "Fitness and health", discipline: "Discipline and focus", personal: "Personal development", financial: "Financial habits", faith: "Faith", relationships: "Relationships" };
