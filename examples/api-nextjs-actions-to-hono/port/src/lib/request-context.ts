import { AsyncLocalStorage } from "node:async_hooks"

/**
 * The original reads the request through next/headers inside every action. A Hono handler has no such global, so the
 * route wrapper stores the request headers here for the duration of one call and getCurrentUser() reads them.
 */
const als = new AsyncLocalStorage<{ headers: Headers; setCookies: string[] }>()

export const runWithRequest = <T>(headers: Headers, fn: () => Promise<T>): Promise<T> =>
  als.run({ headers, setCookies: [] }, fn)

/**
 * The original has better-auth's nextCookies plugin: a Set-Cookie that better-auth produces while an action or route reads
 * the session (an invalid session clears its cookies) goes out on that response. The port collects them here.
 */
export function addSetCookies(list: string[]): void {
  als.getStore()?.setCookies.push(...list)
}

export function takeSetCookies(): string[] {
  return als.getStore()?.setCookies ?? []
}

/** One Set-Cookie per cookie name, the last one wins (Next.js keeps one value per name, better-auth may write a name twice). */
export function dedupeSetCookies(list: string[]): string[] {
  const byName = new Map<string, string>()
  for (const c of list) byName.set(c.slice(0, c.indexOf("=")), c)
  return [...byName.values()]
}

export function currentHeaders(): Headers {
  const store = als.getStore()
  if (!store) throw new Error("no request context")
  return store.headers
}

/** What next/navigation's redirect() throws in the original: a signal the route wrapper turns into a response. */
export class RedirectSignal extends Error {
  /** The Set-Cookie lines collected before the redirect; they go out on the redirect response. */
  readonly cookies: string[] = [...takeSetCookies()]
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT ${url}`)
  }
}
