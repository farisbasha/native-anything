import type { CommandSpec, RequestInput } from './types.js';

/** Small helpers the API config parser and the registered adapters use to read and validate JSON config. Internal. */
export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

export class P {
  problems: string[] = [];
  err(at: string, msg: string) {
    this.problems.push(`${at}: ${msg}`);
  }
  str(o: Obj, k: string, at: string, required = false): string | undefined {
    const v = o[k];
    if (v === undefined) {
      if (required) this.err(`${at}.${k}`, 'is required');
      return undefined;
    }
    if (typeof v !== 'string' || (required && v.length === 0)) {
      this.err(`${at}.${k}`, 'must be a non-empty string');
      return undefined;
    }
    return v;
  }
  num(o: Obj, k: string, at: string, min = 0): number | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
      this.err(`${at}.${k}`, `must be a number >= ${min}`);
      return undefined;
    }
    return v;
  }
  bool(o: Obj, k: string, at: string): boolean | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (typeof v !== 'boolean') {
      this.err(`${at}.${k}`, 'must be true or false');
      return undefined;
    }
    return v;
  }
  strs(o: Obj, k: string, at: string): string[] | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
      this.err(`${at}.${k}`, 'must be a list of strings');
      return undefined;
    }
    return v as string[];
  }
  rec(o: Obj, k: string, at: string): Record<string, string> | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (!isObj(v) || Object.values(v).some((x) => typeof x !== 'string')) {
      this.err(`${at}.${k}`, 'must be an object of strings');
      return undefined;
    }
    return v as Record<string, string>;
  }
  obj(o: Obj, k: string, at: string, required = false): Obj | undefined {
    const v = o[k];
    if (v === undefined) {
      if (required) this.err(`${at}.${k}`, 'is required');
      return undefined;
    }
    if (!isObj(v)) {
      this.err(`${at}.${k}`, 'must be an object');
      return undefined;
    }
    return v;
  }
}

export function requestInput(p: P, v: unknown, at: string): RequestInput | undefined {
  if (!isObj(v)) {
    p.err(at, 'must be an object');
    return undefined;
  }
  const method = p.str(v, 'method', at, true);
  const pth = p.str(v, 'path', at, true);
  if (!method || !pth) return undefined;
  const caps = v.captures;
  if (caps !== undefined && (!Array.isArray(caps) || caps.some((c) => !isObj(c) || !c.var || !c.from)))
    p.err(`${at}.captures`, 'must be a list of {var, from}');
  return {
    id: p.str(v, 'id', at),
    method: method.toUpperCase(),
    path: pth,
    headers: p.rec(v, 'headers', at),
    json: v.json,
    body: p.str(v, 'body', at),
    captures: Array.isArray(caps) ? (caps as RequestInput['captures']) : undefined,
    expectStatus: p.num(v, 'expectStatus', at, 100),
  };
}

/** `command`, `options` and `timeoutMs` of an adapter that is run as a command (command-adapter protocol). */
export function commandSpec(p: P, o: Obj, at: string): CommandSpec | undefined {
  const command = p.str(o, 'command', at, true);
  if (!command) return undefined;
  return { command, options: p.obj(o, 'options', at), timeoutMs: p.num(o, 'timeoutMs', at, 1) };
}
