import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { devServer } from './dev/server.ts';

/** The TV loads the app from a local file, where module scripts don't run. Ship a classic script. */
const classicScript = (): Plugin => ({
  name: 'classic-script',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html
        .replace(/<script type="module" crossorigin/g, '<script defer')
        .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  },
});

export default defineConfig({
  base: './',
  publicDir: 'webos',
  plugins: [preact(), classicScript(), devServer()],
  server: { port: 5173, strictPort: true },
  build: {
    target: 'chrome79',
    cssTarget: 'chrome79',
    modulePreload: false,
    chunkSizeWarningLimit: 1500,
    rolldownOptions: { output: { format: 'iife' } },
  },
});
