import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the same build run on GitHub Pages (any repo name) and in previews.
export default defineConfig({ plugins: [react()], base: './' });
