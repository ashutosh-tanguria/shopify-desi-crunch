// Copies GSAP + ScrollTrigger from node_modules into the demo and theme, and switches them on.
// motion.js picks them up automatically; with --off it falls back to the built-in engine.
import { copyFileSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const off = process.argv.includes('--off');
const files = ['gsap.min.js', 'ScrollTrigger.min.js'];
const source = f => join(root, 'node_modules', 'gsap', 'dist', f);
const targets = ['demo/assets', 'theme/assets'];

if (!off) {
  const missing = files.filter(f => !existsSync(source(f)));
  if (missing.length) { console.error(`Missing ${missing.join(', ')}. Run "npm install" first.`); process.exit(1); }
}
for (const dir of targets) for (const f of files) {
  const to = join(root, dir, f);
  off ? rmSync(to, { force: true }) : copyFileSync(source(f), to);
}

const indexPath = join(root, 'demo/index.html');
const tags = off ? '' : files.map(f => `<script src="assets/${f}" defer></script>\n`).join('');
const html = readFileSync(indexPath, 'utf8');
if (!/<!--gsap-->[\s\S]*<!--\/gsap-->/.test(html)) { console.error('GSAP markers not found in demo/index.html'); process.exit(1); }
writeFileSync(indexPath, html.replace(/<!--gsap-->[\s\S]*<!--\/gsap-->/, () => `<!--gsap-->\n${tags}<!--/gsap-->`));

const dataPath = join(root, 'theme/config/settings_data.json');
const data = JSON.parse(readFileSync(dataPath, 'utf8'));
data.current = typeof data.current === 'object' && data.current ? data.current : {};
data.current.use_gsap = !off;
writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');

console.log(off ? 'GSAP removed. Built-in motion engine is active.' : 'GSAP enabled in the demo and theme. Re-run "npm test", then "npm run package".');
