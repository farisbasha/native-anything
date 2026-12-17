import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The original is five pages, each its own HTML file: the port keeps them as pages (dom.12), each with its own entry.
const page = (name: string) => resolve(import.meta.dirname, `${name}.html`);
export default defineConfig({
  base: '',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: page('index'),
        single: page('single'),
        signin: page('signin'),
        signup: page('signup'),
        dashboard: page('dashboard'),
      },
    },
  },
});
