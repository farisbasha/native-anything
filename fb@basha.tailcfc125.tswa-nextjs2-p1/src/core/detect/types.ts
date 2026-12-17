/**
 * Stack detection: which language, framework and kind of project lives in each folder of a repository, and how to
 * build, run and test it. Public, versioned interface (`DETECTOR_API`, report schema `rewrite-anything/detect@0`,
 * src/core/schema/detect.v0.json). A detector reads files only: it never runs project code, never installs anything
 * and never touches the network. Guide: docs/detect.md.
 */
export const DETECTOR_API = 1;
export const DETECT_SCHEMA = 'rewrite-anything/detect@0';

/** `monorepo-part`: a shared package of a workspace (not an app or a service on its own). */
export type StackKind = 'mobile-app' | 'web-app' | 'backend' | 'library' | 'monorepo-part';
export const STACK_KINDS: readonly StackKind[] = [
  'mobile-app',
  'web-app',
  'backend',
  'library',
  'monorepo-part',
];

export interface Evidence {
  /** Posix path relative to the stack's folder. */
  file: string;
  reason: string;
}

/** Shell lines to run from the stack's folder. Guessed from the manifests: check them before relying on them. */
export interface Commands {
  install?: string;
  build?: string;
  run?: string;
  test?: string;
  /** Puts the database back to a known state (migrate fresh + seed), when the framework has one. */
  reset?: string;
}

export interface DatabaseInfo {
  /** postgres, mysql, sqlite, mongodb, sqlserver, redis... */
  engines: string[];
  orm?: string;
  /** Name of the environment variable that holds the connection URL. Never its value. */
  urlEnv?: string;
}

/** Where the list of screens, pages or endpoints comes from. */
export interface RoutesInfo {
  /**
   * `rwa-routes`: `rwa routes` reads them (Next.js, React web). `rwa-inventory`: `rwa inventory` reads them (Expo,
   * React Native). `openapi`: an OpenAPI file in the project. `files`: the framework's route files (listed in `files`),
   * read by hand or by a future reader. `none`: nothing found.
   */
  source: 'rwa-routes' | 'rwa-inventory' | 'openapi' | 'files' | 'none';
  files: string[];
  /** The rwa command that lists them, when there is one. */
  command?: string;
}

export interface Stack {
  /** Id of the detector that found it (`external:<name>` for a command detector). */
  detector: string;
  /** Posix folder relative to the scanned folder; `.` for the folder itself. */
  dir: string;
  language: string;
  /** Human name: `Next.js`, `Spring Boot`. */
  framework: string;
  /** Vocabulary id used by packs (`from.framework`): `nextjs`, `react-native-expo`, `spring`... */
  frameworkId: string;
  version?: string;
  kind: StackKind;
  /** ios, android, web, server... */
  platforms: string[];
  entrypoints: string[];
  routes: RoutesInfo;
  commands: Commands;
  ports: number[];
  database?: DatabaseInfo;
  /** next-auth, passport, jwt, devise, sanctum, spring-security... */
  auth: string[];
  packageManager?: string;
  /** Free-form facts other tools can key on: `api-routes`, `expo-router`, `typescript`... */
  features: string[];
  /** 0..1: how sure the detector is (manifest + entry file is near 1, a source-file heuristic lower). */
  confidence: number;
  evidence: Evidence[];
  /** Detectors that also matched this folder and were superseded (a Laravel app with Vue in package.json: `vue`). */
  also: string[];
}

export interface ComposeService {
  name: string;
  /** Build context relative to the scanned folder, when the service is built from source. */
  dir?: string;
  image?: string;
  /** Host ports published by the service. */
  ports: number[];
}

export interface MonorepoInfo {
  /** npm-workspaces, pnpm, yarn-workspaces, turbo, nx, lerna, docker-compose, go-work, cargo-workspace, gradle */
  tools: string[];
  /** Workspace globs as written in the manifests. */
  workspaces: string[];
  services: ComposeService[];
  evidence: Evidence[];
}

export interface DetectReport {
  schema: typeof DETECT_SCHEMA;
  /** Folder name only: reports never carry absolute paths. */
  name: string;
  /** Most important first: apps, then services, then libraries; then by confidence. */
  stacks: Stack[];
  monorepo?: MonorepoInfo;
  notes: string[];
  detectors: { builtin: number; external: string[] };
}

/** What a detector returns for one folder. Everything not given gets a default (empty list, no value). */
export interface DetectorMatch {
  language?: string;
  framework?: string;
  frameworkId?: string;
  version?: string;
  kind?: StackKind;
  platforms?: string[];
  entrypoints?: string[];
  routes?: RoutesInfo;
  commands?: Commands;
  ports?: number[];
  database?: DatabaseInfo;
  auth?: string[];
  packageManager?: string;
  features?: string[];
  confidence: number;
  evidence: Evidence[];
  /** Sub-folders this stack owns: the engine does not look for other projects inside them (android/ of an Expo app). */
  owns?: string[];
}

/** Read-only view of one folder (see view.ts). */
export type { DirView } from './view.js';

export interface Detector {
  /** Lower-case id, unique: `nextjs`, `spring-boot`. */
  id: string;
  /** Human name, the default for `framework`. */
  title: string;
  /** Default language. */
  language: string;
  /** Default vocabulary id (`frameworkId`). */
  frameworkId: string;
  kind: StackKind;
  /** Ids of detectors this one replaces when both match the same folder (Next.js replaces React). */
  supersedes?: string[];
  /** A generic match (any Node package, any Go module): dropped when a non-fallback detector matches the folder. */
  fallback?: boolean;
  /** One of these files (or a `*.ext` pattern) must exist in the folder before `detect` runs. */
  manifests: string[];
  detect(dir: import('./view.js').DirView): DetectorMatch | undefined;
}
