import type { Detector } from '../types.js';
import { rustMatch } from './rust-common.js';

export const axum: Detector = {
  id: 'axum',
  title: 'Axum',
  language: 'Rust',
  frameworkId: 'axum',
  kind: 'backend',
  manifests: ['Cargo.toml'],
  detect: (v) => rustMatch(v, 'axum', /\.route\(\s*"/),
};
