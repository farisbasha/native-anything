import { randomUUID } from 'expo-crypto';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { initStorage, load, save } from './storage';
import type { Note, NoteData, RawNote, Tag } from './types';

interface NotesStore {
  notes: Note[];
  tags: Tag[];
  onCreateNote: (data: NoteData) => void;
  onUpdateNote: (id: string, data: NoteData) => void;
  onDeleteNote: (id: string) => void;
  addTag: (tag: Tag) => void;
  updateTag: (id: string, label: string) => void;
  deleteTag: (id: string) => void;
}

const Ctx = createContext<NotesStore | null>(null);
export const useNotes = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNotes outside NotesProvider');
  return v;
};

/** The state of the web original's App component (localStorage `NOTES` and `TAGS`), kept in AsyncStorage. */
export function NotesProvider({ children }: { children: ReactNode }) {
  const [rawNotes, setRawNotes] = useState<RawNote[] | null>(null);
  const [tags, setTags] = useState<Tag[] | null>(null);

  useEffect(() => {
    (async () => {
      await initStorage(process.env.EXPO_PUBLIC_RWA_FRESH === '1').catch(() => undefined);
      setRawNotes(await load<RawNote[]>('NOTES', []));
      setTags(await load<Tag[]>('TAGS', []));
    })();
  }, []);
  useEffect(() => {
    if (rawNotes) save('NOTES', rawNotes);
  }, [rawNotes]);
  useEffect(() => {
    if (tags) save('TAGS', tags);
  }, [tags]);

  const notes = useMemo<Note[]>(
    () =>
      (rawNotes ?? []).map(({ tagIds, ...note }) => ({
        ...note,
        tags: (tags ?? []).filter((tag) => tagIds.includes(tag.id)),
      })),
    [rawNotes, tags],
  );

  const store = useMemo<NotesStore>(
    () => ({
      notes,
      tags: tags ?? [],
      // The web original stores every available tag id on a new note; kept as is.
      onCreateNote: ({ tags: _t, ...data }) =>
        setRawNotes((prev) => [...(prev ?? []), { ...data, id: randomUUID(), tagIds: (tags ?? []).map((t) => t.id) }]),
      onUpdateNote: (id, { tags: noteTags, ...data }) =>
        setRawNotes((prev) =>
          (prev ?? []).map((n) => (n.id === id ? { ...n, ...data, tagIds: noteTags.map((t) => t.id) } : n)),
        ),
      onDeleteNote: (id) => setRawNotes((prev) => (prev ?? []).filter((n) => n.id !== id)),
      addTag: (tag) => setTags((prev) => [...(prev ?? []), tag]),
      updateTag: (id, label) => setTags((prev) => (prev ?? []).map((t) => (t.id === id ? { ...t, label } : t))),
      deleteTag: (id) => setTags((prev) => (prev ?? []).filter((t) => t.id !== id)),
    }),
    [notes, tags],
  );

  const ready = useCallback(() => rawNotes !== null && tags !== null, [rawNotes, tags]);
  if (!ready()) return null;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
