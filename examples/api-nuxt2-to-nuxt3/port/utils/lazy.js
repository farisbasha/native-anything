// common/utils.js of the original. `process.client` became `import.meta.client` (the Nuxt 3 build flag).
export const lazy = (commit, task, optimistic, enabled) => {
  // By default, do lazy operations only in client
  if (enabled === undefined) {
    enabled = import.meta.client
  }

  // Non lazy mode
  if (!enabled) {
    return task().then(commit).catch(console.error) // eslint-disable-line no-console
  }

  // Do real task in background
  Promise.resolve(task(optimistic))
    .then(commit)
    .catch(console.error) // eslint-disable-line no-console

  // Commit optimistic value and resolve
  return Promise.resolve(commit(optimistic))
}
