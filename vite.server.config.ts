// Builds the TERSUN server (server/main.ts) into one file, dist-server/server.mjs, with everything bundled:
// running it needs only Node.js 22.13+ (built-in SQLite), no node_modules.
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  publicDir: false,
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/main.ts',
    outDir: 'dist-server',
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    sourcemap: false,
    rollupOptions: { output: { entryFileNames: 'server.mjs', inlineDynamicImports: true } },
  },
});
