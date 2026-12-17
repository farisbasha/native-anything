import { AsyncLocalStorage } from "node:async_hooks"

/**
 * The original reads the request through next/headers inside every action. A Hono handler has no such global, so the
 * route wrapper stores the request headers here for the duration of one call and getCurrentUser() reads them.
 */
const als = new AsyncLocalStorage<{ headers: Headers }>()

export const runWithRequest = <T>(headers: Headers, fn: () => Promise<T>): Promise<T> => als.run({ headers }, fn)

export function currentHeaders(): Headers {
  const store = als.getStore()
  if (!store) throw new Error("no request context")
  return store.headers
}

/** What next/navigation's redirect() throws in the original: a signal the route wrapper turns into a response. */
export class RedirectSignal extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT ${url}`)
  }
}
