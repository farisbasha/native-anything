import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// One page, served from the folder root with relative asset URLs, like the original.
export default defineConfig({ base: '', plugins: [react()] });
