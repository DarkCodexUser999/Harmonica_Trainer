import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { assetsInlineLimit: 0, rollupOptions: { output: { entryFileNames: 'assets/app.js', assetFileNames: 'assets/[name][extname]' } } } });
