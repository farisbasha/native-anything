import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { createContext, useContext } from 'react';

import { useNotes } from '../../src/notes';
import type { Note } from '../../src/types';

const NoteCtx = createContext<Note | null>(null);
/** web: `useOutletContext<Note>()` */
export const useNote = () => {
  const n = useContext(NoteCtx);
  if (!n) throw new Error('useNote outside the note layout');
  return n;
};

/** web: components/NoteLayout.tsx, the layout route of `/:id` and `/:id/edit`. */
export default function NoteLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes } = useNotes();
  const note = notes.find((n) => n.id === id);
  if (!note) return <Redirect href="/" />;
  return (
    <NoteCtx.Provider value={note}>
      <Stack screenOptions={{ headerShown: false, animation: process.env.EXPO_PUBLIC_RWA_FRESH === '1' ? 'none' : 'default' }} />
    </NoteCtx.Provider>
  );
}
