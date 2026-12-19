// Test builds only: does nothing unless EXPO_PUBLIC_RWA_SEED or EXPO_PUBLIC_RWA_NOW is set at bundle time (determinism.01).
import { installDeterminism } from './determinism';

installDeterminism();
