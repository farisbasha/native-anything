import type { Detector } from '../types.js';
import { rustMatch } from './rust-common.js';

export const actixWeb: Detector = {
  id: 'actix-web',
  title: 'Actix Web',
  language: 'Rust',
  frameworkId: 'actix-web',
  kind: 'backend',
  manifests: ['Cargo.toml'],
  detect: (v) =>
    rustMatch(v, 'actix-web', /#\[(get|post|put|patch|delete)\(\s*"|\.route\(\s*"|web::resource\(/),
};
