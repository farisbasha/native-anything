// lib/data/habit_store.dart + models.dart: all app state in one small observable store, no packages.
import { useSyncExternalStore } from 'react';
import { weekday } from './format';

export type HabitIconName =
  | 'water'
  | 'read'
  | 'run'
  | 'meditate'
  | 'sleep'
  | 'code'
  | 'food'
  | 'write';

export const habitIcons: { id: HabitIconName; label: string }[] = [
  { id: 'water', label: 'Water' },
  { id: 'read', label: 'Read' },
  { id: 'run', label: 'Run' },
  { id: 'meditate', label: 'Meditate' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'code', label: 'Code' },
  { id: 'food', label: 'Eat well' },
  { id: 'write', label: 'Journal' },
];

export interface Habit {
  id: string;
  name: string;
  icon: HabitIconName;
  color: string;
  goalDays: number;
}

const DAY = 86400000;
const dayOf = (y: number, m: number, d: number) => new Date(y, m, d);

export class HabitStore {
  private habitsList: Habit[] = [];
  private done = new Map<string, Set<number>>();
  private nextId = 1;
  private listeners = new Set<() => void>();
  private version = 0;

  constructor(
    private clock: () => Date = () => new Date(),
    demo = true,
  ) {
    if (demo) this.seed();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getVersion = () => this.version;
  private notify() {
    this.version++;
    this.habitsList = [...this.habitsList];
    for (const l of this.listeners) l();
  }

  get habits(): Habit[] {
    return this.habitsList;
  }

  /** Today at 00:00. */
  get today(): Date {
    const n = this.clock();
    return dayOf(n.getFullYear(), n.getMonth(), n.getDate());
  }
  daysAgo(n: number): Date {
    const t = this.today;
    return dayOf(t.getFullYear(), t.getMonth(), t.getDate() - n);
  }
  /** Monday of the current week. */
  get weekStart(): Date {
    return this.daysAgo(weekday(this.today) - 1);
  }

  private key(d: Date): number {
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  }
  isFuture = (day: Date): boolean => this.key(day) > this.key(this.today);
  isDone = (habit: Habit, day: Date): boolean => this.done.get(habit.id)?.has(this.key(day)) ?? false;

  setDone(habit: Habit, day: Date, value: boolean) {
    if (this.isFuture(day)) return;
    let set = this.done.get(habit.id);
    if (!set) {
      set = new Set();
      this.done.set(habit.id, set);
    }
    const k = this.key(day);
    const had = set.has(k);
    if (value === had) return;
    if (value) set.add(k);
    else set.delete(k);
    this.notify();
  }
  toggle = (habit: Habit, day: Date) => this.setDone(habit, day, !this.isDone(habit, day));

  countOn = (day: Date): number => this.habitsList.filter((h) => this.isDone(h, day)).length;
  progressOn = (day: Date): number => (this.habitsList.length === 0 ? 0 : this.countOn(day) / this.habitsList.length);

  streak(habit: Habit): number {
    let day = this.today;
    if (!this.isDone(habit, day)) day = this.daysAgo(1);
    let count = 0;
    while (this.isDone(habit, day)) {
      count++;
      day = dayOf(day.getFullYear(), day.getMonth(), day.getDate() - 1);
    }
    return count;
  }

  bestStreak(habit: Habit): number {
    const keys = [...(this.done.get(habit.id) ?? [])].sort((a, b) => a - b);
    let best = 0;
    let run = 0;
    let previous: number | null = null;
    for (const key of keys) {
      run = previous !== null && key === previous + 1 ? run + 1 : 1;
      if (run > best) best = run;
      previous = key;
    }
    return best;
  }

  rate(habit: Habit, days = 30): number {
    let done = 0;
    for (let i = 0; i < days; i++) if (this.isDone(habit, this.daysAgo(i))) done++;
    return done / days;
  }

  doneThisWeek(habit: Habit): number {
    const t = this.today;
    let done = 0;
    for (let i = 0; i < weekday(t); i++) {
      if (this.isDone(habit, dayOf(t.getFullYear(), t.getMonth(), t.getDate() - i))) done++;
    }
    return done;
  }

  countsPerDay(days = 7): number[] {
    const out: number[] = [];
    for (let i = days - 1; i >= 0; i--) out.push(this.countOn(this.daysAgo(i)));
    return out;
  }

  /** One list of 7 (Mon..Sun) per week, oldest first; 0..1, or -1 for days in the future. */
  heatmap(weeks = 12, habit?: Habit): number[][] {
    const w0 = this.weekStart;
    const start = dayOf(w0.getFullYear(), w0.getMonth(), w0.getDate() - (weeks - 1) * 7);
    const out: number[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col: number[] = [];
      for (let d = 0; d < 7; d++) {
        const day = dayOf(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
        if (this.isFuture(day)) col.push(-1);
        else col.push(habit ? (this.isDone(habit, day) ? 1 : 0) : this.progressOn(day));
      }
      out.push(col);
    }
    return out;
  }

  addHabit(input: { name: string; icon: HabitIconName; color: string; goalDays?: number }): Habit {
    const habit: Habit = {
      id: `h${this.nextId++}`,
      name: input.name.trim(),
      icon: input.icon,
      color: input.color,
      goalDays: input.goalDays ?? 7,
    };
    this.habitsList.push(habit);
    this.notify();
    return habit;
  }

  removeHabit(habit: Habit) {
    this.habitsList = this.habitsList.filter((h) => h.id !== habit.id);
    this.done.delete(habit.id);
    this.notify();
  }

  private seed() {
    const samples: [string, HabitIconName, string, number][] = [
      ['Drink water', 'water', '#3B82F6', 7],
      ['Read 20 pages', 'read', '#8B5CF6', 5],
      ['Go for a run', 'run', '#EF4444', 3],
      ['Meditate', 'meditate', '#10B981', 7],
      ['Sleep before 11', 'sleep', '#F59E0B', 5],
    ];
    samples.forEach(([name, icon, color, goal], index) => {
      const habit = this.addHabit({ name, icon, color, goalDays: goal });
      // A repeatable pattern (no randomness) so demos and tests are stable.
      for (let d = 1; d <= 90; d++) {
        if ((d * (index + 2) + index * 5) % 9 < 6) this.setDone(habit, this.daysAgo(d), true);
      }
      if (index < 2) this.setDone(habit, this.today, true);
    });
  }
}

export const store = new HabitStore();

/** Re-renders the component when the store changes (Scope.of in the original). */
export function useStore(): HabitStore {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
