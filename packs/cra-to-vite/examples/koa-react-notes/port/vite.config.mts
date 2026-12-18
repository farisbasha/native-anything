/// <reference types="vitest/config" />
// Replaces react-scripts 3.4 and craco.config.js. Each entry names the rule of packs/cra-to-vite it follows.
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  // React 16.13 has no react/jsx-runtime (16.14 added it); every file imports React, as tsconfig "jsx": "react" expects
  plugins: [react({ jsxRuntime: "classic" })],
  resolve: {
    alias: [
      // craco.config.js: webpack.alias "@" -> src/ (build.03)
      { find: "@", replacement: src },
      // webpack's "~" prefix in Sass imports; Vite has none (build.04). Aliases do not chain, so `~@/` gets its own entry first.
      { find: /^~@\//, replacement: `${src}/` },
      { find: /^~(?=[^/])/, replacement: "" },
    ],
  },
  css: {
    // craco.config.js: style.css.loaderOptions.localsConvention "camelCase" (build.05)
    modules: { localsConvention: "camelCase" },
  },
  test: {
    // craco test (Jest under react-scripts): jsdom, globals, src/setupTests.ts (test.01, test.02); the alias above applies (test.03)
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/setupTests.ts"],
  },
});
