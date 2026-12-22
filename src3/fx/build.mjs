// Builds src3/fx into out/assets/js/fx/: one small entry and a file for each effect, loaded when a page asks for it.
// The names carry a fingerprint, so browsers may keep them for a year. Prints the entry's name for build.py.
import { build } from 'esbuild';
import { basename, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), here = import.meta.dirname, runtime = resolve(here, 'jsx-runtime.js');
const r = await build({
  entryPoints: { fx: resolve(here, 'index.jsx') }, outdir: process.argv[2], bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2022',
  entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', outExtension: { '.js': '.mjs' }, jsx: 'automatic', legalComments: 'none', charset: 'utf8', metafile: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: '/* Includes react, react-dom, border-beam, thinking-orbs, liquid-gooey, voice-glow, distortion-waves, bot-avatars, the Bencho signature pad (MIT) and lucide-react (ISC): /assets/js/fx/LICENSES.txt */' },
  plugins: [{ name: 'styles-by-sheet', setup(b) {
    b.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({ path: runtime }));
    b.onResolve({ filter: /^react\/jsx-runtime-real$/ }, () => ({ path: require.resolve('react/jsx-runtime') }));
  } }],
});
console.log(basename(Object.entries(r.metafile.outputs).find(([, o]) => o.entryPoint)[0]));
