// `virtual:pwa-register` (vite-plugin-pwa): the original registers a Workbox service worker for offline use and update prompts.
// The port registers none (not ported, listed in the port log): registerSW returns the updater the client expects, which never
// finds an update.
export function registerSW(_options?: unknown) {
  return async (_reloadPage?: boolean) => {};
}
