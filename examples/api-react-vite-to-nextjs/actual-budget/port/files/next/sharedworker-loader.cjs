// Vite's `import Ctor from './file.ts?sharedworker'` gives a constructor of a SharedWorker bundled from that file. webpack builds
// the same from `new SharedWorker(new URL(file, import.meta.url))`; this module is that constructor.
const path = require('node:path');

module.exports = function sharedWorker() {
  const file = JSON.stringify(`./${path.basename(this.resourcePath)}`);
  return `export default function SharedWorkerConstructor(options) {
  return new SharedWorker(new URL(${file}, import.meta.url), { type: 'module', ...options });
}
`;
};
