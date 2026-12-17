import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `base: ''`: the original serves main.js and main.css with relative URLs next to index.html; so does the port.
export default defineConfig({ plugins: [react()], base: '' });
