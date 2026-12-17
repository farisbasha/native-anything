// determinism.01 / determinism.02: frozen clock and seeded Math.random, only when EXPO_PUBLIC_RWA_NOW / EXPO_PUBLIC_RWA_SEED are set.
import { installDeterminism } from './determinism';

installDeterminism();
