import fs from 'node:fs';
import path from 'node:path';

import { detectStacks } from '../detect/engine.js';
import { packSources } from '../detect/plan.js';
import type { Stack } from '../detect/types.js';

export type SourceKind =
  | 'expo'
  | 'react-native'
  | 'next'
  | 'react-web'
  | 'vue'
  | 'angular'
  | 'svelte'
  | 'nestjs'
  | 'express'
  | 'flutter'
  | 'laravel'
  | 'django'
  | 'flask'
  | 'fastapi'
  | 'rails'
  // Added with the detector registry (rwa detect): every built-in detector has its own kind.
  | 'nuxt'
  | 'sveltekit'
  | 'fastify'
  | 'hono'
  | 'koa'
  | 'symfony'
  | 'spring-boot'
  | 'aspnet-core'
  | 'gin'
  | 'echo'
  | 'fiber'
  | 'axum'
  | 'actix-web'
  | 'android-views'
  | 'jetpack-compose'
  | 'swiftui'
  | 'uikit'
  | 'node'
  | 'python'
  | 'php'
  | 'go'
  | 'rust'
  | 'swift-package'
  | 'unknown';

export interface Detection {
  kind: SourceKind;
  label: string;
  /** Id used by packs (`from.framework`); packs that start here are recommended. */
  frameworkId?: string;
  /** Folder the project was found in, relative to the assessed folder ('.' for the folder itself). */
  dir: string;
  versions: string[];
  evidence: string[];
  /** Detector id from the registry (`rwa detect`), when one matched. */
  detector?: string;
  /** `from.framework` ids a pack may use for this stack (detector id plus its aliases). */
  packSources: string[];
}

export const SKIP_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'build',
  'dist',
  'Pods',
  'android',
  'ios',
  '.next',
  '.nuxt',
  '.expo',
  '.dart_tool',
  '.gradle',
  'venv',
  '.venv',
  'env',
  '__pycache__',
  'coverage',
  'storage',
  'bootstrap',
  'target',
]);

export function readText(file: string, max = 1_000_000): string | undefined {
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > max) return undefined;
    return fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

export function readJson(file: string): Record<string, unknown> | undefined {
  const t = readText(file);
  if (!t) return undefined;
  try {
    const j = JSON.parse(t);
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const rec = (v: unknown): Record<string, string> =>
  v && typeof v === 'object'
    ? Object.fromEntries(
        Object.entries(v as object).filter((e): e is [string, string] => typeof e[1] === 'string'),
      )
    : {};

const clean = (v: string | undefined): string | undefined =>
  v?.replace(/^[~^>=<\s]+/, '').trim() || undefined;

/** The labels `rwa assess` printed before the registry; new kinds use the detector's own framework name. */
const LABELS: Partial<Record<SourceKind, string>> = {
  expo: 'Expo / React Native',
  'react-native': 'React Native',
  'react-web': 'React (web)',
  rails: 'Ruby on Rails',
  unknown: 'Unknown',
};

/** Detector id -> assess kind. Only Next.js keeps its older short name; every other kind is the detector id. */
const KIND_OF: Record<string, SourceKind> = { nextjs: 'next' };

/** An app or service in the folder itself comes first; otherwise the registry's order (apps, services, libraries). */
const atRoot = (s: Stack) => (s.dir === '.' && s.kind !== 'library' && s.kind !== 'monorepo-part' ? 0 : 1);
const AT_ROOT_FIRST = (a: Stack, b: Stack) => atRoot(a) - atRoot(b);

/** Version lines as assess has always shown them (`Expo SDK 58`, `React Native 0.88.1`, `Next.js 15`...). */
function versionsOf(abs: string, s: Stack): string[] {
  const pkg = readJson(path.join(abs, 'package.json'));
  const deps = { ...rec(pkg?.devDependencies), ...rec(pkg?.dependencies) };
  const v = (n: string) => clean(deps[n]);
  const line = (label: string, x: string | undefined) => (x ? `${label} ${x}` : undefined);
  const out: (string | undefined)[] =
    s.frameworkId === 'react-native-expo'
      ? deps.expo
        ? [line('Expo SDK', v('expo')?.split('.')[0]), line('React Native', v('react-native'))]
        : [line('React Native', v('react-native'))]
      : s.frameworkId === 'nextjs'
        ? [line('Next.js', v('next')), line('React', v('react'))]
        : s.frameworkId === 'nuxt'
          ? [line('Nuxt', v('nuxt'))]
          : s.frameworkId === 'sveltekit'
            ? [line('Svelte', v('svelte')), line('SvelteKit', v('@sveltejs/kit'))]
            : s.frameworkId === 'react-web'
              ? [line('React', v('react'))]
              : s.frameworkId === 'nestjs'
                ? [line('NestJS', v('@nestjs/core'))]
                : [line(s.framework, s.version)];
  return out.filter((x): x is string => !!x);
}

function toDetection(abs: string, s: Stack): Detection {
  const kind = KIND_OF[s.detector] ?? (s.detector as SourceKind);
  return {
    kind,
    label: LABELS[kind] ?? s.framework,
    frameworkId: s.frameworkId,
    dir: s.dir,
    versions: versionsOf(path.join(abs, s.dir), s),
    evidence: [...new Set(s.evidence.map((e) => e.file))],
    detector: s.detector,
    packSources: packSources(s),
  };
}

/**
 * The project `rwa assess` looks at: the registry's stacks (`rwa detect`, one detection brain), the folder itself
 * first, then apps, services and libraries in the registry's order. Never runs anything.
 */
export function detectProject(root: string): { detection: Detection; others: Detection[]; stacks: Stack[] } {
  const abs = path.resolve(root);
  const stacks = [...detectStacks(abs).stacks].sort(AT_ROOT_FIRST);
  if (stacks.length === 0)
    return {
      detection: { kind: 'unknown', label: 'Unknown', dir: '.', versions: [], evidence: [], packSources: [] },
      others: [],
      stacks,
    };
  const all = stacks.map((s) => toDetection(abs, s));
  return { detection: all[0], others: all.slice(1), stacks };
}
