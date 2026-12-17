/**
 * Command-adapter protocol v0 ("rwa.adapter/0"): how rewrite-anything talks to an extension that is NOT part of this
 * package. An extension is a command named in the user's config. It reads JSON requests, one per line, on stdin and
 * writes one JSON response per request, one per line, on stdout. It may be written in any language and exit when stdin
 * closes. rwa never loads code by package name and never discovers adapters by itself.
 *
 * This file is the typed form of src/core/schema/adapter-protocol.v0.json (the public, versioned contract). Guide:
 * docs/contributing/adapters.md. Everything outside the schema and the guide is internal.
 */

export const ADAPTER_PROTOCOL = 'rwa.adapter/0';

export type AdapterKind = 'importer' | 'db-adapter' | 'sink' | 'normaliser' | 'driver' | 'detector';
export const ADAPTER_KINDS: readonly AdapterKind[] = [
  'importer',
  'db-adapter',
  'sink',
  'normaliser',
  'driver',
  'detector',
];

/** Operations an adapter of each kind must declare in its handshake capabilities. Extra capabilities are free-form. */
export const REQUIRED_OPS: Record<AdapterKind, string[]> = {
  importer: ['import'],
  'db-adapter': ['query'],
  sink: ['start', 'drain', 'stop'],
  normaliser: ['normalise'],
  driver: ['doctor', 'open', 'capture', 'restore', 'shutdown'],
  detector: ['detect'],
};

/** Operations that are allowed but optional. */
export const OPTIONAL_OPS: Record<AdapterKind, string[]> = {
  importer: [],
  'db-adapter': [],
  sink: ['selftest'],
  normaliser: [],
  driver: ['set-appearance'],
  detector: [],
};

/** Error codes of a failed response. A code outside this list is read as `internal`. */
export const ERROR_CODES = [
  'unsupported-protocol',
  'unsupported-op',
  'invalid-request',
  'invalid-input',
  'not-found',
  'read-only',
  'unavailable',
  'failed',
  'internal',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface AdapterRequest {
  protocol: typeof ADAPTER_PROTOCOL;
  /** Echoed in the response. */
  id: number;
  kind: AdapterKind;
  op: string;
  params?: Record<string, unknown>;
}

export interface AdapterErrorBody {
  code: ErrorCode | string;
  message: string;
  /** True when the same request may succeed if sent again. */
  retryable?: boolean;
}

export type AdapterResponse =
  | { protocol: typeof ADAPTER_PROTOCOL; id: number; ok: true; result: Record<string, unknown> }
  | { protocol: typeof ADAPTER_PROTOCOL; id: number; ok: false; error: AdapterErrorBody };

export interface HandshakeResult {
  protocol: typeof ADAPTER_PROTOCOL;
  kind: AdapterKind;
  /** Name and version of the adapter (free text, shown in reports). */
  name: string;
  version: string;
  capabilities: string[];
}

export const encodeRequest = (r: AdapterRequest): string => `${JSON.stringify(r)}\n`;

/** Default time limits (ms). Every adapter call has one; a call that exceeds it kills the adapter. */
export const DEFAULT_TIMEOUTS = { handshake: 15_000, call: 60_000, close: 2_000 } as const;

/** Most stdout accepted from an adapter for one call (a whole one-shot run is one call). */
export const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
