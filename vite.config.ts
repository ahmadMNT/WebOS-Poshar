import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { devServer } from './dev/server.ts';

/** TVs load the app from a local file, where module scripts don't run. Ship a classic script. */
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

/**
 * One app, three TVs. `vite build` makes the LG one; `--mode tizen` and `--mode android`
 * the others. `browser` is the oldest engine that TV family runs.
 */
const TARGETS = {
  webos: { outDir: 'dist', publicDir: 'webos', browser: 'chrome79' }, // LG 2021 and newer
  tizen: { outDir: 'dist-tizen', publicDir: 'tizen', browser: 'chrome69' }, // Samsung 2020 and newer
  android: { outDir: 'android/app/src/main/assets/www', publicDir: false as const, browser: 'chrome79' },
};

export default defineConfig(({ mode }) => {
  const target = TARGETS[mode as keyof typeof TARGETS] ?? TARGETS.webos;
  return {
    base: './',
    publicDir: target.publicDir,
    plugins: [preact(), classicScript(), devServer()],
    server: { port: 5173, strictPort: true },
    build: {
      outDir: target.outDir,
      emptyOutDir: true,
      target: target.browser,
      cssTarget: target.browser,
      modulePreload: false,
      chunkSizeWarningLimit: 1500,
      rolldownOptions: { output: { format: 'iife' as const } },
    },
  };
});
