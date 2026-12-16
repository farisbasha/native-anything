// Must be imported first: frozen clock and seeded random (test builds only), then the in-memory localStorage the copied services use.
import { installDeterminism } from './determinism';

installDeterminism();
// eslint-disable-next-line import/first
import './storage';
