import type { RequestInput } from '../../api/types.js';
import { realworldHoldout } from './realworld.js';

export const HOLDOUT_GENERATORS: Record<string, (seed: string, scenarios: number) => RequestInput[]> = {
  realworld: realworldHoldout,
};
