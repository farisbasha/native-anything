// How Chrome draws form controls that the page does not style (no author CSS, or only the page's own `css`): border, background,
// colour, padding, font, radius and box size of a bare button, select, text input, date input, textarea and checkbox (form.14).
// Usage (from a built rewrite-anything checkout): CI=1 node packs/react-web-to-expo/snippets/ua-controls.mjs dist ["<css of the page>"]
// e.g. "body{font-family:Inter} button,input{font:inherit}" for a page that only sets those. Measures Chrome itself on a blank page:
// no application and no capture is read. Prints one JSON line per control.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [distArg = 'dist', css = ''] = process.argv.slice(2);
const dist = path.resolve(distArg);
const { WebSession, PROFILES, serveStatic } = await import(path.join(dist, 'src/modes/app/drivers/web/capture.js'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ua-controls-'));
fs.writeFileSync(
  path.join(dir, 'index.html'),
  `<!doctype html><meta name="viewport" content="width=device-width"><style>${css}</style><body>
<button id="button">Add</button> <select id="select"><option>Food</option></select> <input id="text" value="Abc">
<input id="date" type="date" value="2026-03-02"> <textarea id="textarea">Abc</textarea> <input id="checkbox" type="checkbox"></body>`,
);
const srv = await serveStatic(dir);
const s = await WebSession.open({ profile: PROFILES['android-emulator-34'] });
try {
  await s.goto(srv.url);
  const rows = await s.eval(`['button','select','text','date','textarea','checkbox'].map((id) => {
    const e = document.getElementById(id); const c = getComputedStyle(e); const r = e.getBoundingClientRect();
    const side = (k) => c['border' + k + 'Width'] + ' ' + c['border' + k + 'Style'] + ' ' + c['border' + k + 'Color'];
    return { control: id, border: { top: side('Top'), right: side('Right'), bottom: side('Bottom'), left: side('Left') },
      background: c.backgroundColor, color: c.color, padding: c.padding, font: c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily,
      lineHeight: c.lineHeight, radius: c.borderTopLeftRadius, width: r.width, height: r.height };
  })`);
  for (const r of rows) console.log(JSON.stringify({ platform: process.platform, ...r }));
} finally {
  await s.close();
  await srv.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
