// Copied unchanged from the web original (src/types.ts), reduced to the types this port uses.
export interface NoteData {
  title: string;
  markdown: string;
  tags: Tag[];
}

export interface RawNoteData {
  title: string;
  markdown: string;
  tagIds: string[];
}

export interface Note extends NoteData {
  id: string;
}

export interface RawNote extends RawNoteData {
  id: string;
}

export interface Tag {
  id: string;
  label: string;
}

export interface SimplifiedNote {
  tags: Tag[];
  title: string;
  id: string;
}
