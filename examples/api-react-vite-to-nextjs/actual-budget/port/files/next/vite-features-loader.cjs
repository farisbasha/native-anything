// Vite-only module features in the client's source, rewritten for webpack (the original's build gave them their values):
// - import.meta.env.X: Vite's build-time values (`env` below, from next.config.mjs); unknown keys are undefined, as in Vite
// - import.meta.glob([...]): the translations; the build is English only (no locale folder), so Vite's result is {}
// - `import x from 'file.css?inline'`: the file's text as a string
const fs = require('node:fs');

module.exports = function viteFeatures(source) {
  const { env } = this.getOptions();
  if (!source.includes('import.meta') && !source.includes('?inline')) return source;
  let out = source.replace(/import\.meta\.env\.([A-Za-z_][\w]*)/g, (_m, key) => JSON.stringify(env[key]));
  out = out.replace(/import\.meta\.env\b/g, () => JSON.stringify(env));
  out = out.replace(/import\.meta\.glob\(\s*\[[^\]]*\]\s*\)/g, '({})');
  out = out.replace(/import (\w+) from '([^']+)\?inline';/g, (_m, name, spec) => {
    const file = require.resolve(spec, { paths: [this.context] });
    this.addDependency(file);
    return `const ${name} = ${JSON.stringify(fs.readFileSync(file, 'utf8'))};`;
  });
  return out;
};
