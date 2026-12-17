import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import path from 'node:path';
import { defineConfig } from 'vite';

// CSS goes through postcss.config.mjs, the original's own (Tailwind 4 PostCSS plugin).
// `next/link` and `next/navigation` resolve to small Inertia shims, so the original's components move without edits.
export default defineConfig({
  plugins: [laravel({ input: ['resources/js/app.tsx'], refresh: false }), react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'resources/js'),
      'next/link': path.resolve(import.meta.dirname, 'resources/js/shims/next-link.tsx'),
      'next/navigation': path.resolve(import.meta.dirname, 'resources/js/shims/next-navigation.ts'),
    },
  },
});
