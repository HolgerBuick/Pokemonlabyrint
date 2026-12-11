// Baut game.js (ein Bündel, läuft auch ohne Server) und aktualisiert die Offline-Liste in sw.js
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

const dev = process.argv.includes('--dev');
await build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', outfile: 'game.js',
  minify: !dev, sourcemap: false, target: ['safari15', 'chrome100', 'firefox100'], legalComments: 'none',
  banner: { js: '/* Harfimon – built with three.js (MIT License, see THIRD_PARTY.md). Source: src/ */' },
});
const files = ['./', 'index.html', 'game.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...fs.readdirSync('fonts').filter((f) => f.endsWith('.woff2')).map((f) => 'fonts/' + f)];
const h = createHash('sha1');
for (const f of files) if (f !== './' && fs.existsSync(f)) h.update(fs.readFileSync(f));
const ver = h.digest('hex').slice(0, 10);
let sw = fs.readFileSync('sw.js', 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${ver}';`).replace(/const FILES = \[[^\]]*\];/, `const FILES = ${JSON.stringify(files)};`);
fs.writeFileSync('sw.js', sw);
console.log('game.js', (fs.statSync('game.js').size / 1024).toFixed(0) + ' KB', 'version', ver);
