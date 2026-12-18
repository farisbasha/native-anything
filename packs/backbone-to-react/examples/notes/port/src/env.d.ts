/// <reference types="vite/client" />
// Showdown 0.3.1, loaded by a classic <script> in index.html (scripts/copy-showdown.mjs)
interface Window {
  Showdown: { converter: new () => { makeHtml(text: string): string } };
}
