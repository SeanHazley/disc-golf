import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const subDir = path.join(root, 'wavedash-submission');
const zipPath = path.join(subDir, 'disc-golf-wavedash.zip');

const SRC_FILES = ['course.js', 'flight.js', 'game.js', 'music.js', 'platform.js', 'world.js'];

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

// 1. Clean & rebuild dist/
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// Copy styles.css
copyFile(path.join(root, 'styles.css'), path.join(distDir, 'styles.css'));

// Copy vendor/
const vendorSrc = path.join(root, 'vendor');
if (!fs.existsSync(vendorSrc)) {
  throw new Error('Missing vendor/ directory. Run Three.js vendoring first.');
}
for (const f of fs.readdirSync(vendorSrc)) {
  const full = path.join(vendorSrc, f);
  if (fs.statSync(full).isFile()) {
    copyFile(full, path.join(distDir, 'vendor', f));
  }
}

// Copy fonts/ (bundled so the offline build keeps the game's typefaces)
const fontsSrc = path.join(root, 'fonts');
for (const f of fs.readdirSync(fontsSrc)) {
  copyFile(path.join(fontsSrc, f), path.join(distDir, 'fonts', f));
}

// Copy src/*.js
for (const f of SRC_FILES) {
  const full = path.join(root, 'src', f);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required source file: src/${f}`);
  }
  copyFile(full, path.join(distDir, 'src', f));
}

// Process index.html: strip ?v=... cache-busters and external Google Fonts links
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/(\.(?:css|js))\?v=[^"'&\s>]+/g, '$1');
html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>\s*/gi, '');
html = html.replace(/<link[^>]+rel="preconnect"[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, '');
// Swap Google Fonts for the bundled copy if present, or verify bundled fonts.css is linked.
const googleFonts = /<link[^>]+fonts\.googleapis\.com\/css[^>]*>/i;
if (googleFonts.test(html)) {
  html = html.replace(googleFonts, '<link rel="stylesheet" href="./fonts/fonts.css" />');
} else if (!/href=["']\.\/fonts\/fonts\.css["']/i.test(html)) {
  throw new Error('index.html: neither Google Fonts nor bundled ./fonts/fonts.css found');
}
if (/fonts\.(googleapis|gstatic)\.com/i.test(html)) throw new Error('dist/index.html still references Google Fonts');

// Strict Wavedash offline assertions
const forbiddenPatterns = [
  { name: 'cdn.jsdelivr.net', re: /cdn\.jsdelivr\.net/i },
  { name: 'unpkg.com', re: /unpkg\.com/i },
  { name: 'external <script src="http...">', re: /<script[^>]+src=["']https?:\/\//i },
  { name: 'root-relative /src/ path', re: /["']\/src\// },
];
for (const { name, re } of forbiddenPatterns) {
  if (re.test(html)) {
    throw new Error(`dist/index.html failed Wavedash offline check: found ${name}`);
  }
}

fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');

// Validate local importmap / script / link references exist in dist/
const refMatches = [...html.matchAll(/(?:src|href)=["'](\.?\/?[^"']+\.(?:js|css))["']/g)];
for (const m of refMatches) {
  const rel = m[1].replace(/^\.\//, '');
  const target = path.join(distDir, rel);
  if (!fs.existsSync(target)) {
    throw new Error(`dist/index.html references missing file: ${rel}`);
  }
}

// Validate vendor/three.module.js exists
if (!fs.existsSync(path.join(distDir, 'vendor', 'three.module.js'))) {
  throw new Error('dist/vendor/three.module.js is missing');
}

// 2. Package dist/ into wavedash-submission/disc-golf-wavedash.zip (index.html at zip root)
fs.mkdirSync(subDir, { recursive: true });
fs.rmSync(zipPath, { force: true });

// Zip with forward-slash entry paths (src/game.js). Windows PowerShell 5's
// Compress-Archive writes backslashes, which Linux hosts read as file names.
const entries = fs.readdirSync(distDir);
if (process.platform === 'win32') {
  // bsdtar ships with Windows 10+; -a picks the format from the .zip name.
  // Full path: Git Bash puts its own GNU tar (no zip support) first on PATH.
  const winTar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(winTar, ['-a', '-c', '-f', zipPath, ...entries], { cwd: distDir, stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', '-q', zipPath, ...entries], { cwd: distDir, stdio: 'inherit' });
}

const zipSizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
console.log(`Wavedash build complete:`);
console.log(`  dist/       -> ${distDir}`);
console.log(`  zip bundle  -> ${zipPath} (${zipSizeKb} KB)`);
