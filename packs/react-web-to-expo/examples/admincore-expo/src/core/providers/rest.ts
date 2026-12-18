import { validateUser } from '../model';
import type { ProviderBundle } from './contract';
import { activity, collection, csrf, identity, pathId, user } from './decode';

export interface RestOptions {
  basePath: string;
  origin: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}
export function resolveApiBase(basePath: string, origin: string): string {
  // A same-origin reverse proxy avoids cross-origin credentials and accidental secret disclosure.
  const site = new URL(origin);
  if (
    site.protocol !== 'https:' &&
    !(site.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname))
  )
    throw new Error('invalidProviderConfig');
  if (!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\/?$/.test(basePath))
    throw new Error('invalidProviderConfig');
  return new URL(basePath.replace(/\/$/, ''), site.origin).href;
}
class HttpFailure extends Error {
  constructor(
    readonly status: number,
    key: string,
  ) {
    super(key);
  }
}
function failure(status: number, body: unknown, login: boolean): HttpFailure {
  const code = body && typeof body === 'object' && 'code' in body ? body.code : undefined;
  const key =
    status === 401
      ? login
        ? 'invalidCredentials'
        : 'sessionExpired'
      : status === 403
        ? 'forbidden'
        : status === 404
          ? 'notFound'
          : status === 409 && code === 'duplicateEmail'
            ? 'duplicateEmail'
            : status === 409
              ? 'conflict'
              : status === 419
                ? 'csrfRejected'
                : status === 422
                  ? 'invalidUser'
                  : status === 429
                    ? 'rateLimited'
                    : status >= 500
                      ? 'serverUnavailable'
                      : 'genericError';
  return new HttpFailure(status, key);
}
export function createRestProvider(
  options: RestOptions,
): Extract<ProviderBundle, { mode: 'rest' }> {
  const base = resolveApiBase(options.basePath, options.origin);
  const fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = options.timeoutMs ?? 12000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('invalidProviderConfig');
  const listeners = new Set<() => void>();
  let epoch = 0;
  let sessionTransition = false;
  function invalidate(expected: number) {
    if (expected !== epoch || sessionTransition) return;
    epoch += 1;
    for (const listener of listeners) listener();
  }
  async function request(
    path: string,
    method = 'GET',
    body?: unknown,
    csrfToken?: string,
    login = false,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (method !== 'GET') headers['Content-Type'] = 'application/json';
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    try {
      const response = await fetcher(base + path, {
        method,
        headers,
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        signal: controller.signal,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      let result: unknown;
      if (response.status !== 204) {
        const json = /^(application\/json|application\/[\w.+-]+\+json)(?:\s*;|$)/i.test(
          response.headers.get('content-type') ?? '',
        );
        if (json) {
          try {
            result = await response.json();
          } catch {
            if (controller.signal.aborted) throw new Error('requestTimeout');
            if (response.ok) throw new Error('invalidResponse');
          }
        } else if (response.ok) throw new Error('invalidResponse');
      }
      if (!response.ok) throw failure(response.status, result, login);
      return result;
    } catch (error) {
      if (controller.signal.aborted) throw new Error('requestTimeout');
      if (
        error instanceof HttpFailure ||
        (error instanceof Error && error.message === 'invalidResponse')
      )
        throw error;
      throw new Error('networkError');
    } finally {
      clearTimeout(timer);
    }
  }
  async function mutate(
    path: string,
    method: string,
    body?: unknown,
    login = false,
    expected = epoch,
  ): Promise<unknown> {
    const token = csrf(await request('/auth/csrf', 'GET', undefined, undefined, login));
    if (expected !== epoch) throw new Error('sessionExpired');
    return request(path, method, body ?? {}, token, login);
  }
  async function protectedCall<T>(operation: (expected: number) => Promise<T>): Promise<T> {
    const expected = epoch;
    if (sessionTransition) throw new Error('sessionExpired');
    try {
      const value = await operation(expected);
      if (expected !== epoch) throw new Error('sessionExpired');
      return value;
    } catch (error) {
      if (error instanceof HttpFailure && error.status === 401) invalidate(expected);
      throw error;
    }
  }
  return {
    mode: 'rest',
    auth: {
      async getSession() {
        try {
          const result = await request('/auth/session');
          return result === null ? null : identity(result);
        } catch (error) {
          if (error instanceof HttpFailure && error.status === 401) return null;
          throw error;
        }
      },
      async signIn(credentials) {
        if (sessionTransition) throw new Error('conflict');
        if (!credentials.email.trim() || !credentials.password)
          throw new Error('invalidCredentials');
        sessionTransition = true;
        epoch += 1;
        try {
          return identity(
            await mutate(
              '/auth/login',
              'POST',
              { email: credentials.email.trim(), password: credentials.password },
              true,
            ),
          );
        } finally {
          sessionTransition = false;
        }
      },
      async signOut() {
        if (sessionTransition) throw new Error('conflict');
        sessionTransition = true;
        epoch += 1;
        try {
          await mutate('/auth/logout', 'POST');
        } catch (error) {
          if (!(error instanceof HttpFailure && error.status === 401)) throw error;
        } finally {
          sessionTransition = false;
        }
      },
      onExpired(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    data: {
      listUsers: () => protectedCall(async () => collection(await request('/users'), user)),
      listActivity: () =>
        protectedCall(async () => collection(await request('/activity'), activity)),
      createUser: (input) =>
        protectedCall(async (expected) =>
          user(await mutate('/users', 'POST', validateUser(input), false, expected)),
        ),
      updateUser: (id, input) =>
        protectedCall(async (expected) => {
          const result = user(
            await mutate('/users/' + pathId(id), 'PUT', validateUser(input), false, expected),
          );
          if (result.id !== id) throw new Error('invalidResponse');
          return result;
        }),
      deleteUser: (id) =>
        protectedCall(async (expected) => {
          await mutate('/users/' + pathId(id), 'DELETE', undefined, false, expected);
        }),
    },
  };
}
