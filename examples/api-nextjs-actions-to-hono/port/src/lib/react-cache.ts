// React's cache() memoises a function within one request in the original. The port has no React: identity.
export const cache = <T extends (...args: never[]) => unknown>(fn: T): T => fn;
