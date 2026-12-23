// Separate from the normal Vite build. Write one portable file, never replace dist/.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import { log } from 'node:console';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = new URL('../dist-demo/', import.meta.url);
const result = await build({
  root,
  configFile: false,
  envFile: false,
  envPrefix: 'HYPHAGRAPH_PORTABLE_DEMO_',
  publicDir: false,
  mode: 'presentation',
  // Vite library builds normally leave this for a consuming bundler.
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  plugins: [react()],
  resolve: { alias: { 'react-router-dom': 'react-router' } },
  build: {
    write: false,
    lib: { entry: 'src/demo.tsx', name: 'HyphaGraphDemo', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const files = [result].flat().flatMap((bundle) => bundle.output);
const script = files.find((file) => file.type === 'chunk');
const style = files.find((file) => file.fileName.endsWith('.css'));
if (
  files.length !== 2 ||
  !script ||
  !style ||
  script.imports.length ||
  script.dynamicImports.length
)
  throw new Error('Expected one self-contained script and one stylesheet');
const html = `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>HyphaGraph · Démo</title>
<style>${style.source.replace(/<\/style/gi, '<\\/style')}</style></head>
<body><div id="root">Ouvrez ce fichier dans un navigateur avec JavaScript activé.</div>
<script>${script.code.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
await mkdir(destination, { recursive: true });
await writeFile(new URL('HyphaGraph.html', destination), html);
log('Portable demo written to dist-demo/HyphaGraph.html');
