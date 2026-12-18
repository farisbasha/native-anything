import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `base: ''`: the original loads its stylesheets with addresses relative to index.html; so does the port.
export default defineConfig({ plugins: [react()], base: '' });
