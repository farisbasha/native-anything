import { ev } from '../lib.js';
import type { Detector } from '../types.js';
import { cargoDeps } from './rust-common.js';

export const rust: Detector = {
  id: 'rust',
  title: 'Rust crate',
  language: 'Rust',
  frameworkId: 'rust',
  kind: 'library',
  fallback: true,
  manifests: ['Cargo.toml'],
  detect(v) {
    if (!cargoDeps(v)) return undefined;
    const t = v.text('Cargo.toml') ?? '';
    if (/^\s*\[workspace\]/m.test(t) && !/^\s*\[package\]/m.test(t)) return undefined;
    return {
      kind: 'library',
      commands: {
        build: 'cargo build',
        test: 'cargo test',
        ...(v.exists('src/main.rs') ? { run: 'cargo run' } : {}),
      },
      packageManager: 'cargo',
      confidence: 0.5,
      evidence: [ev('Cargo.toml', 'Cargo manifest without a known web framework')],
    };
  },
};
