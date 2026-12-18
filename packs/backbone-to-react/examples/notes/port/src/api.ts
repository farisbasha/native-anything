// The five REST calls Backbone.sync made for the collection `url: "/api/notes"` (sync.01 to sync.05). JSON both ways.
export interface Note {
  title: string;
  text: string;
  createdAt: string;
  _id: string;
  __v: number;
  id: string;
}

const base = `${import.meta.env.VITE_API_HOST ?? 'http://127.0.0.1:18095'}/api/notes`;

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status}`);
  return (await res.json()) as T;
}

export const listNotes = () => call<Note[]>('GET', base);
export const createNote = (attrs: { title: string; text: string; createdAt: string }) => call<Note>('POST', base, attrs);
export const saveNote = (note: Note) => call<Note>('PUT', `${base}/${note.id}`, note);
export const destroyNote = (id: string) => call<Note>('DELETE', `${base}/${id}`);
