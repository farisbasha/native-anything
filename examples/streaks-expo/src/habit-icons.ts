import type { IconName } from './icon-paths';
import type { HabitIconName } from './store';

/** HabitIcon enum of lib/data/models.dart. */
export const habitIconName: Record<HabitIconName, IconName> = {
  water: 'water_drop_rounded',
  read: 'menu_book_rounded',
  run: 'directions_run_rounded',
  meditate: 'self_improvement_rounded',
  sleep: 'bedtime_rounded',
  code: 'code_rounded',
  food: 'restaurant_rounded',
  write: 'edit_note_rounded',
};
