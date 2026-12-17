// The port's state: one in-memory store, reset by POST /__reset.
export const store = { notes: [], nextId: 100 };

export function resetStore() {
  store.notes = [];
  store.nextId = 100;
}
