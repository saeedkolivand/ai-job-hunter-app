import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { TanStackRouterVite } from '@tanstack/router-vite-plugin';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Tauri expects a fixed port in dev mode.
const TAURI_DEV_PORT = 5174;

const DIST = path.resolve(import.meta.dirname, 'dist');
const SOURCEMAPS = path.resolve(import.meta.dirname, 'dist-sourcemaps');

// Tauri embeds every file in `dist` (its frontendDist) into the executable, so the
// hidden maps would ship as dead weight. Move them aside after the build; the release's
// Sentry step uploads them from there. Release builds (AJH_SENTRY_INJECT=1) first stamp
// Sentry debug IDs into the JS and maps, so the embedded JS can be matched to its map.
const moveSourcemapsOutOfDist = {
  name: 'move-sourcemaps-out-of-dist',
  apply: 'build' as const,
  closeBundle() {
    if (process.env.AJH_SENTRY_INJECT === '1') {
      try {
        execSync(`npx --yes @sentry/cli@2.58.6 sourcemaps inject "${DIST}"`, { stdio: 'inherit' });
      } catch (e) {
        // Never fail a release over crash-report symbols; the Sentry step flags
        // unstamped JS. The error text embeds the absolute dist path, so log the
        // exit status only.
        const status = (e as { status?: number }).status ?? 'unknown';
        console.warn(`[move-sourcemaps] sentry debug-id injection failed (exit ${status})`);
      }
    }
    fs.rmSync(SOURCEMAPS, { recursive: true, force: true });
    for (const rel of fs.readdirSync(DIST, { recursive: true, encoding: 'utf8' })) {
      if (!rel.endsWith('.map')) continue;
      const to = path.join(SOURCEMAPS, rel);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(path.join(DIST, rel), to);
    }
  },
};

export default defineConfig({
  resolve: {
    alias: [
      // Resolve the design system to its SOURCE in dev so packages/ui edits
      // hot-reload — otherwise the renderer loads the prebuilt dist (exports
      // "." → ./dist/index.js) and src changes are invisible until a rebuild.
      // Exact-match regex so `@ajh/ui/css` still resolves to the package.
      {
        find: /^@ajh\/ui$/,
        replacement: path.resolve(import.meta.dirname, '../../packages/ui/src/index.ts'),
      },
      // Same rationale as @ajh/ui: resolve translations to SOURCE so editing
      // translation.json / the i18n config hot-reloads in dev instead of serving
      // the prebuilt dist. Exact-match so any future subpath still hits the package.
      {
        find: /^@ajh\/translations$/,
        replacement: path.resolve(import.meta.dirname, '../../packages/translations/src/index.ts'),
      },
      // Resolve test-id constants to SOURCE — production components import this
      // package so Vite must know the path in both dev and build modes.
      {
        find: /^@ajh\/test-ids$/,
        replacement: path.resolve(import.meta.dirname, '../../packages/test-ids/src/index.ts'),
      },
      { find: '@', replacement: path.resolve(import.meta.dirname, 'src/renderer') },
    ],
  },
  plugins: [
    TanStackRouterVite({
      routesDirectory: path.resolve(import.meta.dirname, 'src/renderer/routes'),
      generatedRouteTree: path.resolve(import.meta.dirname, 'src/renderer/routeTree.gen.ts'),
      // A co-located test for a route module (e.g. `__root`'s error boundary) is
      // not a route: without this the generator warns on every run that the file
      // "does not export a Route". Matched against the BASENAME, and the
      // alternative the warning suggests — a `-` filename prefix — would hide the
      // test from the `*.test.tsx` convention every other suite follows.
      routeFileIgnorePattern: '\\.(test|spec)\\.tsx?$',
    }),
    react(),
    tailwindcss(),
    moveSourcemapsOutOfDist,
  ],
  // Prevent Vite from obscuring Rust errors in the terminal.
  clearScreen: false,
  server: {
    port: TAURI_DEV_PORT,
    strictPort: true,
    headers: {
      'Content-Security-Policy': [
        "default-src 'self' tauri: asset: https://asset.localhost",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
        "style-src 'self' 'unsafe-inline'",
        // Nearby-companies map tiles (also allowed in tauri.conf.json's CSP).
        "img-src 'self' data: blob: asset: https://asset.localhost https://tile.openstreetmap.org https://a.tile.openstreetmap.fr https://b.tile.openstreetmap.fr https://c.tile.openstreetmap.fr https://a.tile.opentopomap.org https://b.tile.opentopomap.org https://c.tile.opentopomap.org",
        "font-src 'self' data: asset: https://asset.localhost",
        "connect-src 'self' http://127.0.0.1:11434 http://127.0.0.1:* ws://127.0.0.1:* tauri: ipc: http://ipc.localhost",
      ].join('; '),
    },
  },
  build: {
    target: 'esnext',
    minify: false,
    outDir: 'dist',
    // 'hidden' emits the maps but omits the `//# sourceMappingURL` comment, so
    // they are uploaded to Sentry from CI and never fetched by the WebView;
    // `moveSourcemapsOutOfDist` keeps them out of the executable. Renderer output is unminified already, so this buys original
    // file/line boundaries rather than readable identifiers.
    sourcemap: 'hidden',
  },
});
