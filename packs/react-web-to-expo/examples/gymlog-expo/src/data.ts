// The mock data of training-gear/gymlog-react (src/api/mockApi.ts) at the frozen clock of the gate (2026-03-02T09:00Z).
// Dates are fixed strings computed from that instant, so the port needs no Date arithmetic or locale.
export type Exercise = {
  id: number;
  workoutId: number;
  name: string;
  muscleGroup: string;
  sets: number;
  reps: number;
  weightKg: number;
  completed: boolean;
};
export type Workout = { id: number; name: string; date: string; notes: string | null };

export const WORKOUTS: Workout[] = [
  { id: 1, name: 'Push day', date: '2026-02-24', notes: 'Felt strong on bench' },
  { id: 2, name: 'Pull day', date: '2026-02-26', notes: null },
  { id: 3, name: 'Leg day', date: '2026-02-28', notes: 'Do not skip leg day' },
];

export const EXERCISES: Exercise[] = [
  { id: 1, workoutId: 1, name: 'Bench Press', muscleGroup: 'CHEST', sets: 5, reps: 5, weightKg: 80, completed: true },
  { id: 2, workoutId: 1, name: 'Overhead Press', muscleGroup: 'SHOULDERS', sets: 3, reps: 8, weightKg: 40, completed: true },
  { id: 3, workoutId: 2, name: 'Deadlift', muscleGroup: 'BACK', sets: 3, reps: 5, weightKg: 120, completed: true },
  { id: 4, workoutId: 2, name: 'Pull-up', muscleGroup: 'BACK', sets: 4, reps: 8, weightKg: 0, completed: true },
  { id: 5, workoutId: 3, name: 'Squat', muscleGroup: 'LEGS', sets: 5, reps: 5, weightKg: 100, completed: true },
  { id: 6, workoutId: 3, name: 'Romanian Deadlift', muscleGroup: 'LEGS', sets: 3, reps: 8, weightKg: 80, completed: false },
];

export const volume = (e: Exercise) => e.sets * e.reps * e.weightKg;
export const exercisesOf = (id: number) => EXERCISES.filter((e) => e.workoutId === id);
export const totalVolume = (id: number) => exercisesOf(id).reduce((s, e) => s + volume(e), 0);

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-02-24" -> "Tue, Feb 24" (en-US, the original's formatDate). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[dow]}, ${MONTHS[m - 1]} ${d}`;
}
/** 4420 -> "4,420 kg" (the original's formatWeight, unit kg, en-US grouping). */
export function formatKg(kg: number): string {
  const v = Number(kg.toFixed(1));
  return `${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} kg`;
}

export type Record = { exerciseName: string; maxWeightKg: number; timesLogged: number };
export function records(): Record[] {
  const best = new Map<string, { max: number; count: number }>();
  for (const e of EXERCISES.filter((x) => x.completed)) {
    const c = best.get(e.name) ?? { max: 0, count: 0 };
    best.set(e.name, { max: Math.max(c.max, e.weightKg), count: c.count + 1 });
  }
  return [...best.entries()]
    .map(([exerciseName, { max, count }]) => ({ exerciseName, maxWeightKg: max, timesLogged: count }))
    .sort((a, b) => b.maxWeightKg - a.maxWeightKg);
}

export const LESSONS = [
  ['components', 'Components, JSX and props', 'Beginner', 'Functions that return UI. Props in, markup out.'],
  ['state', 'State and events', 'Beginner', 'useState, re-renders, updater functions, immutability.'],
  ['lists', 'Lists, keys and conditionals', 'Beginner', 'map(), why keys matter, &&, ternaries.'],
  ['forms', 'Forms', 'Beginner', 'Controlled vs uncontrolled inputs.'],
  ['lifecycle', 'Lifecycle and useEffect', 'Junior', 'Mount, update, unmount, cleanup, StrictMode.'],
  ['refs', 'useRef', 'Junior', 'DOM access and values that don’t re-render.'],
  ['context', 'Lifting state and context', 'Junior', 'Sharing state between components.'],
  ['custom-hooks', 'Custom hooks and data fetching', 'Fresher', 'useFetch, useLocalStorage, race conditions.'],
  ['reducer', 'useReducer', 'Fresher', 'Centralised, testable state transitions.'],
  ['performance', 'Rendering and performance', 'Fresher', 'memo, useMemo, useCallback, render counts.'],
] as const;
