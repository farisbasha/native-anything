import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// The original's vue.config.js prepends four SCSS partials to every <style lang="scss"> (build.04).
const shared = ['_variables', '_fonts', '_medias', '_mixins'].map((f) => `@import "@/scss/${f}.scss";`).join('\n');

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // webpack 4 shimmed `process` for the browser; the `util` package that core/assert imports reads process.env (build.08).
  define: { 'process.env': '{}' },
  css: {
    preprocessorOptions: {
      scss: { additionalData: `${shared}\n`, silenceDeprecations: ['import', 'slash-div', 'global-builtin'] },
    },
  },
});
