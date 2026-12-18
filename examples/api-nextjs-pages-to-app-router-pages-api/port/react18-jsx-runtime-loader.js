/* eslint @typescript-eslint/no-require-imports: "off" */
// @boxyhq/react-ui 3.5.3 (the newest, 3.6.0, too) ships a copy of React 18's jsx-runtime inside its bundle
// (dist/index-Q15sLE3T.js): it reads `React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner` and creates
// `Symbol.for('react.element')` elements. The App Router renders with React 19, where that object is gone, so every page
// failed ("Cannot read properties of undefined (reading 'ReactCurrentOwner')"). This loader points the bundle's runtime
// binding at React 19's own `react/jsx-runtime`; the copied React 18 runtime is then never called. Pack rule deps.02.
// It fails the build when the pattern is not found, so a version change of the library cannot slip through unnoticed.
const BINDING = /\nvar (\w+) = (\w+)\(\);\n/;

module.exports = function react18JsxRuntimeLoader(source) {
  if (!source.includes('__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED')) {
    return source;
  }

  const factory = source.match(/return \w+ \|\| \(\w+ = 1, process\.env\.NODE_ENV === "production" \? (\w+)\.exports = \w+\(\) : \1\.exports = \w+\(\)\), \1\.exports;/);
  const binding = source.match(BINDING);

  if (!factory || !binding) {
    throw new Error(`react18-jsx-runtime-loader: no inlined jsx-runtime binding found in ${this.resourcePath}`);
  }

  return (
    'import * as __reactJsxRuntime from "react/jsx-runtime";\n' +
    source.replace(BINDING, `\nvar ${binding[1]} = __reactJsxRuntime;\n`)
  );
};
