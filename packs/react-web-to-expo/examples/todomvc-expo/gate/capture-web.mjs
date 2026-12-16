// Captures the web original of this sample with the same session code as `rwa web capture`, but seeds localStorage first
// The original is built with a fixed base path, so it is served under /todomvc-react-router-v7/ (pass the folder that contains it).
// (the flow format has no "submit a form" action, so todos cannot be added through a flow).
//   CHROME_BIN=... RWA_DIST=<built rewrite-anything> node capture-web.mjs <built-app-dir> <seed.json> <out-dir>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = process.env.RWA_DIST ?? fileURLToPath(new URL('../../../../../dist', import.meta.url));
const cap = await import(pathToFileURL(path.join(dist, 'src/modes/app/drivers/web/capture.js')).href);
const [, , target, seedFile, outDir] = process.argv;
const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
const KEY = { todos: 'todomvc:react-router:todos', nextId: 'todomvc:react-router:nextId' };
const states = [
  { name: 'empty', todos: [], actions: [] },
  { name: 'todos', todos: seed.todos, actions: [] },
  { name: 'active', todos: seed.todos, actions: ['Active'] },
  { name: 'completed', todos: seed.todos, actions: ['Completed'] },
];
const served = await cap.serveStatic(target);
const base = served.url.replace(/\/$/, '');
try {
  for (const st of states) {
    const s = await cap.WebSession.open({ profile: cap.PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(`${base}/todomvc-react-router-v7/`);
      await s.eval(
        `(() => { localStorage.setItem(${JSON.stringify(KEY.todos)}, ${JSON.stringify(JSON.stringify(st.todos))}); localStorage.setItem(${JSON.stringify(KEY.nextId)}, ${JSON.stringify(String(st.todos.length))}); })()`,
      );
      await s.goto(`${base}/todomvc-react-router-v7/`);
      await new Promise((r) => setTimeout(r, 1200));
      for (const a of st.actions) await s.tapText(a);
      await new Promise((r) => setTimeout(r, 500));
      const t = await s.capture(path.join(outDir, st.name));
      console.log(st.name, t.items.length, 'items');
    } finally {
      await s.close();
    }
  }
} finally {
  await served.close();
}
