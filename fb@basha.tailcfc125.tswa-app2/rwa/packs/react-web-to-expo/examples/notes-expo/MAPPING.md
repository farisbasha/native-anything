# Mapping: reacttsnotpad (web) to notes-expo (Expo Router)

Web original: https://github.com/sherksiva/reacttsnotpad at `3097a0c9398632a3f9751bfddfdce4870deecd56` (MIT). Vite 7, React 19,
react-router-dom 7, react-bootstrap, react-select (creatable), react-markdown, localStorage. No backend, no keys, no images.

| Web | Port |
|---|---|
| `src/main.tsx`, `App.tsx` (`Routes`, state in `useLocalStorage`) | `app/_layout.tsx` (Stack), `src/notes.tsx` (`NotesProvider`: same `NOTES` / `TAGS` state, kept in AsyncStorage) |
| `pages/NoteList.tsx` at `/` | `app/index.tsx` |
| `pages/NewNote.tsx` at `/new` | `app/new.tsx` |
| `components/NoteLayout.tsx` at `/:id` | `app/[id]/_layout.tsx` (context instead of `Outlet context`) |
| `pages/Note.tsx` at `/:id` | `app/[id]/index.tsx` |
| `pages/EditNote.tsx` at `/:id/edit` | `app/[id]/edit.tsx` |
| `components/NoteForm.tsx` | `src/components/NoteForm.tsx` |
| `components/NoteCard.tsx` | `src/components/NoteCard.tsx` |
| `components/EditTagsModal.tsx` | `src/components/EditTagsModal.tsx` (an overlay, not RN `Modal`; see `mappings/routing.md`) |
| `react-select` | `src/components/TagSelect.tsx` (hand-made) |
| `react-markdown` | `src/components/Markdown.tsx` (small stand-in) |
| react-bootstrap `Button`, `Form.Control`, `Row`, `Col` | `src/components/ui.tsx` |

## Not ported or different (gaps)

- `react-markdown` is replaced by a small renderer; only a plain paragraph was compared.
- The react-select dropdown menu is drawn, but no state with the menu open was captured.
- `required` form validation (browser popup) becomes a silent no-op on an empty submit.
- Hover and focus styles, the card hover lift, `window` back button and URL bar are not ported or compared.
- Delete is ported but not captured. No state with tags on a note was captured (needs react-select interaction).
- Note ids come from `expo-crypto` `randomUUID` as the web uses `uuid` v4; ids are never drawn, so they do not need a seed.

## Rules learned (with the compare run that showed each)

1. Web `<Link><Button/></Link>` reads as link plus button on the web and as two buttons in `uiautomator`: second full capture, `role` findings on every
   such control. Not fixable in the port (see proof).
2. React Native `Modal` is a separate window: first full capture, tags-modal covered 15 % of the original. Overlay fixed it (second capture: 100 %).
3. `Text` in a column stretches: first full capture, "Name" and "Tags" labels merged into one "Name Tags" item. `alignSelf: 'flex-start'` fixed it.
4. A nested Pressable without `onPress` swallows the tap of the outer `Link`: found while capturing, before run 1.
