// React port of the Backbone "Notes" application (ryan-roemer/backbone-testing, notes-rest/app at b0a43817).
// One component per Backbone view, the collection and the views' hand-made DOM changes as state (per-unit.02):
//   App.Views.Notes, NotesItem, NotesFilter  -> NotesList, NotesRow and the filter state in App
//   App.Views.NoteNav                        -> NoteNav (the `active` item is state, set by the note pane: events.09)
//   App.Views.Note, NoteView                 -> NotePanes (kept mounted for the same id: router.06)
//   App.Routers.Router                       -> the route effect in App (react-router hash history, router.01 to router.05)
import DOMPurify from 'dompurify';
import { type FocusEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createHashRouter, matchPath, useLocation } from 'react-router';

import { createNote, destroyNote, listNotes, type Note, saveNote } from './api';

type Region = 'none' | 'notes' | 'note';
type Pane = string; // the route's action: "view", "edit" or anything else (no pane shown: view.07)

// One converter for every note, as the original's `converter: new Showdown.converter()` on the view's prototype (view.04). Its
// output goes through DOMPurify before it is rendered (sync.09): Showdown 0.3.1 has advisories with no patched release.
const converter = new window.Showdown.converter();
const hidden = { display: 'none' } as const;
const shown = {} as const;

// NotesFilter.isMatch: an empty query matches everything, otherwise a lower-cased substring.
function isMatch(query: string, value: string): boolean {
  if (query === '') return true;
  return value.toLowerCase().indexOf(query.toLowerCase()) > -1;
}

// Backbone.history.navigate(fragment): the address is written as Backbone writes it (`#note/<id>/view`, `#` for the list, no
// leading slash, router.01); React Router reads it back on the hash change. `replace` swaps the history entry as Backbone does.
function navigate(fragment: string, opts: { replace?: boolean } = {}) {
  const target = `#${fragment.replace(/^\//, '')}`;
  if (window.location.hash === target || (target === '#' && window.location.hash === '')) return;
  if (opts.replace) window.location.replace(`${window.location.href.replace(/#.*$/, '')}${target}`);
  else window.location.hash = target;
}

function preventDefault(e: { preventDefault(): void; stopPropagation(): void }) {
  // jQuery's `return false` (events.02)
  e.preventDefault();
  e.stopPropagation();
}

function NoteNav({
  region,
  active,
  onView,
  onEdit,
  onDelete,
}: {
  region: Region;
  active: 'view' | 'edit' | null;
  onView(): void;
  onEdit(): void;
  onDelete(): void;
}) {
  const item = (name: 'view' | 'edit' | 'delete', icon: string, label: string, run: () => void) => (
    <li className={`note-${name}${active === name ? ' active' : ''}`}>
      <a
        href="#"
        onClick={(e) => {
          preventDefault(e);
          run();
        }}
      >
        <span className={`glyphicon glyphicon-${icon}`} /> <span className="hidden-phone-portrait">{label}</span>
      </a>
    </li>
  );
  return (
    <ul id="note-nav" className="nav navbar-nav region region-note" style={region === 'note' ? shown : hidden}>
      {item('view', 'file', 'View', onView)}
      {item('edit', 'pencil', 'Edit', onEdit)}
      {item('delete', 'trash', 'Delete', onDelete)}
    </ul>
  );
}

function NotesRow({
  note,
  isHidden,
  onView,
  onEdit,
  onDelete,
}: {
  note: Note;
  isHidden: boolean;
  onView(): void;
  onEdit(): void;
  onDelete(): void;
}) {
  return (
    <tr id={note.id} className="notes-item" style={isHidden ? hidden : undefined}>
      <td className="note-name">
        <div className="note-title note-view" onClick={onView}>
          {note.title}
        </div>
      </td>
      <td className="note-action">
        <div className="btn-group btn-group-sm pull-right">
          <button className="btn btn-default note-edit" onClick={onEdit}>
            <span className="glyphicon glyphicon-pencil" />
          </button>
          <button className="btn btn-default note-delete" onClick={onDelete}>
            <span className="glyphicon glyphicon-trash" />
          </button>
        </div>
      </td>
    </tr>
  );
}

// App.Views.Note with its NoteView child. The edit fields are filled once, when the view is built (the template is rendered in
// `initialize` only), and read on blur; the view pane re-renders from the note on every change.
function NotePanes({ note, pane, onSave }: { note: Note; pane: Pane; onSave(title: string, text: string): void }) {
  const [initial] = useState(() => ({ title: note.title, text: note.text }));
  const title = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  // events.05: a delegated `blur` on the form is jQuery's focusout; React's onBlur bubbles the same way.
  const save = (_e: FocusEvent<HTMLFormElement>) =>
    onSave((title.current?.value ?? '').trim(), (text.current?.value ?? '').trim());
  return (
    <div id="note-panes">
      <div id="note-pane-view" className="pane" style={pane === 'view' ? shown : hidden}>
        <div id="note-pane-view-content">
          <div className="well well-small">
            <h2 id="pane-title">{note.title}</h2>
          </div>
          <div id="pane-text" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(converter.makeHtml(note.text)) }} />
        </div>
      </div>
      <div id="note-pane-edit" className="pane" style={pane === 'edit' ? shown : hidden}>
        <form id="note-form-edit" role="form" onBlur={save} onSubmit={(e) => e.preventDefault()}>
          <div className="form-group">
            <input
              id="input-title"
              className="form-control"
              type="text"
              placeholder="title"
              defaultValue={initial.title}
              ref={title}
            />
          </div>
          <div className="form-group">
            <textarea id="input-text" className="form-control" rows={15} defaultValue={initial.text} ref={text} />
          </div>
        </form>
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();
  const [loaded, setLoaded] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [region, setRegion] = useState<Region>('none');
  const [navActive, setNavActive] = useState<'view' | 'edit' | null>(null);
  // the router's stored note view: its id and its pane (router.06)
  const [noteView, setNoteView] = useState<{ id: string; pane: Pane; key: number } | null>(null);
  const [filterText, setFilterText] = useState('');
  const query = useRef('');
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [newTitle, setNewTitle] = useState('');
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const viewKey = useRef(0);

  // app.js: fetch, then start the router (router.03). NotesView.addNotes sorts by createdAt, once (sync.07).
  useEffect(() => {
    listNotes().then((list) => {
      const sorted = list
        .map((n, i) => ({ n, i }))
        .sort((a, b) => (a.n.createdAt < b.n.createdAt ? -1 : a.n.createdAt > b.n.createdAt ? 1 : a.i - b.i))
        .map((x) => x.n);
      setNotes(sorted);
      setLoaded(true);
    });
  }, []);

  // Note.update(action): the navigation follows "view" and "edit" only; another action changes nothing there.
  const showPane = useCallback((id: string, pane: Pane) => {
    if (pane === 'view' || pane === 'edit') setNavActive(pane);
    setNoteView((v) => (v && v.id === id ? { ...v, pane } : v));
  }, []);

  // The router: "" -> notes, "note/:id/:action" -> note; any other address matches nothing and changes nothing (router.02).
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per address change, as Backbone's route handlers do.
  // A hash change made by a link has no history state, so its key stays "default": the pathname must be a dependency too.
  useEffect(() => {
    if (!loaded) return;
    const path = location.pathname;
    if (path === '/' || path === '') {
      setRegion('notes');
      return;
    }
    const m = matchPath('/note/:id/:action', path);
    if (!m) return;
    const id = m.params.id ?? '';
    const action = m.params.action ?? '';
    if (noteView && noteView.id === id) {
      // `noteView.trigger("update:" + action)`: only update:view and update:edit have listeners
      if (action === 'view' || action === 'edit') {
        setRegion('note');
        showPane(id, action);
      }
      return;
    }
    if (!notesRef.current.some((n) => n.id === id)) {
      setNoteView(null);
      navigate('/'); // router.04: navigate("", { trigger: true })
      return;
    }
    viewKey.current += 1;
    setNoteView({ id, pane: action, key: viewKey.current });
    if (action === 'view' || action === 'edit') setNavActive(action);
    setRegion('note');
  }, [location.pathname, location.key, loaded]);

  // Note.update(action) from the navigation: show the pane, keep the address in step without rebuilding the view (router.05)
  const goPane = (pane: 'view' | 'edit') => {
    if (!noteView) return;
    const changed = noteView.pane !== pane;
    showPane(noteView.id, pane);
    if (changed) navigate(`/note/${noteView.id}/${pane}`, { replace: true });
  };

  const applyFilter = (value: string) => {
    setFilterText(value);
    const q = value.trim();
    if (q === query.current) return;
    query.current = q;
    setHiddenIds(new Set(notesRef.current.filter((n) => !isMatch(q, n.title)).map((n) => n.id)));
  };

  const create = () => {
    const input = newTitle.trim();
    setNewTitle('');
    if (!input) return;
    // model defaults (sync.02), then the row once the server answers (sync.03), filtered by the query of that moment
    createNote({ title: input, text: '*Edit your note!*', createdAt: new Date().toISOString() }).then((note) => {
      setNotes((list) => [...list, note]);
      if (!isMatch(query.current, note.title)) setHiddenIds((s) => new Set(s).add(note.id));
    });
  };

  const remove = (id: string) => {
    // destroy without wait: the row goes at once (sync.05)
    setNotes((list) => list.filter((n) => n.id !== id));
    setNoteView((v) => (v && v.id === id ? null : v));
    destroyNote(id);
  };

  const save = (id: string, title: string, text: string) => {
    const note = notesRef.current.find((n) => n.id === id);
    if (!note || (note.title === title && note.text === text)) return; // `set` fires no change (events.08)
    const next = { ...note, title, text };
    setNotes((list) => list.map((n) => (n.id === id ? next : n)));
    saveNote(next).then((saved) => setNotes((list) => list.map((n) => (n.id === id ? saved : n))));
  };

  const current = noteView ? notes.find((n) => n.id === noteView.id) : undefined;

  return (
    <>
      <nav className="navbar navbar-default" role="navigation">
        <div className="navbar-header">
          <button type="button" className="navbar-toggle" data-toggle="collapse" data-target="#nav-target">
            <span className="sr-only">Toggle navigation</span>
            <span className="icon-bar" />
            <span className="icon-bar" />
            <span className="icon-bar" />
          </button>
          <a className="navbar-brand" href="#">
            Notes
          </a>
        </div>
        <div className="collapse navbar-collapse" id="nav-target">
          <NoteNav
            region={region}
            active={navActive}
            onView={() => goPane('view')}
            onEdit={() => goPane('edit')}
            onDelete={() => {
              if (!noteView) return;
              if (window.confirm('Delete note?')) {
                remove(noteView.id);
                navigate('/', { replace: true });
              }
            }}
          />
          <form
            className="nav navbar-nav navbar-right navbar-form-nonresp navbar-search region region-notes"
            role="search"
            style={region === 'notes' ? shown : hidden}
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="form-group">
              <input
                type="text"
                className="search-query form-control"
                placeholder="Filter"
                value={filterText}
                onChange={(e) => applyFilter(e.target.value)}
              />
            </div>
          </form>
        </div>
      </nav>

      <div className="container">
        <div id="notes" className="region region-notes" style={region === 'notes' ? shown : hidden}>
          <table id="notes-list" className="table table-curved table-hover">
            <tbody>
              <tr className="notes-new">
                <td className="note-name">
                  <input
                    id="note-new-input"
                    className="form-control"
                    placeholder="Write a new note."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') create();
                    }}
                  />
                </td>
                <td className="note-action">
                  <button id="note-create" type="button" className="btn btn-default btn-sm pull-right" onClick={create}>
                    <span className="glyphicon glyphicon-plus" />
                  </button>
                </td>
              </tr>
              {notes.map((n) => (
                <NotesRow
                  key={n.id}
                  note={n}
                  isHidden={hiddenIds.has(n.id)}
                  onView={() => navigate(`/note/${n.id}/view`)}
                  onEdit={() => navigate(`/note/${n.id}/edit`)}
                  onDelete={() => remove(n.id)}
                />
              ))}
            </tbody>
          </table>
        </div>

        <div id="note" className="region region-note" style={region === 'note' ? shown : hidden}>
          {noteView && current && (
            <NotePanes
              key={noteView.key}
              note={current}
              pane={noteView.pane}
              onSave={(title, text) => save(noteView.id, title, text)}
            />
          )}
        </div>
      </div>
    </>
  );
}

export const router = createHashRouter([{ path: '*', element: <App /> }]);
