import { execSync } from 'node:child_process';
let numero = '';
try { numero = String(Number(execSync('git -C ../chrono rev-list --count HEAD').toString().trim()) + 1); } catch { numero = ''; }
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';

const r = await build({ entryPoints: ['src/ui/app.js'], bundle: true, minify: true, define: { __NUMERO__: JSON.stringify(numero), __VERSION__: JSON.stringify(new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })) }, format: 'iife', target: 'es2020', write: false });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('node_modules/leaflet/dist/leaflet.css', 'utf8') + '\n' + readFileSync('src/ui/style.css', 'utf8');
const html = readFileSync('src/index.template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
for (const f of readdirSync('public')) {
  if (f === 'sw.js') writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace('__VERSION__', 'chrono-' + Date.now()));
  else if (f !== 'icon-1024.png') copyFileSync('public/' + f, 'dist/' + f);
}
console.log('dist/index.html', (html.length / 1024).toFixed(1), 'Ko');
