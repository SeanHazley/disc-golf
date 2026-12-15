// Builds "Disc Golf.html": the whole game in one file that opens by
// double-click (file://), with no server and no Node needed to play.
//
// Browsers refuse to load separate module files from file:// pages, so every
// module is embedded as a data: URL in the import map. Relative imports such
// as './course.js' cannot resolve from a data: URL, so they are rewritten to
// bare 'dg/...' names that the import map points at.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
// The playable file goes one level up, beside the "Game Source" folder, so
// the top folder holds only what is needed to play.
const outFile = path.join(root, '..', 'Disc Golf.html');

const SRC_FILES = ['course.js', 'flight.js', 'game.js', 'music.js', 'platform.js', 'world.js'];

const dataUrl = (code) => `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;

const imports = {
  three: dataUrl(fs.readFileSync(path.join(root, 'vendor', 'three.module.js'), 'utf8')),
};
for (const f of SRC_FILES) {
  let code = fs.readFileSync(path.join(root, 'src', f), 'utf8');
  code = code.replace(/(from\s+|import\s*\(\s*)(['"])\.\/([\w-]+\.js)\2/g, (_, lead, q, name) => `${lead}${q}dg/${name}${q}`);
  if (/(from\s+|import\s*\(\s*)['"]\.\.?\//.test(code)) {
    throw new Error(`src/${f} still has a relative import the single-file build cannot resolve`);
  }
  imports[`dg/${f}`] = dataUrl(code);
}

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

const replaceOnce = (re, value, what) => {
  if (!re.test(html)) throw new Error(`index.html: could not find ${what}`);
  html = html.replace(re, () => value);
};

replaceOnce(/<link rel="stylesheet" href="\.\/styles\.css[^"]*"\s*\/?>/, `<style>\n${css}\n</style>`, 'the styles.css link');
// Inline bundled fonts.css with embedded base64 woff2 so Disc Golf.html works 100% offline
const fontsLinkRe = /<link rel="stylesheet" href="\.\/fonts\/fonts\.css[^"]*"\s*\/?>/;
if (fontsLinkRe.test(html)) {
  let fontsCss = fs.readFileSync(path.join(root, 'fonts', 'fonts.css'), 'utf8');
  fontsCss = fontsCss.replace(/url\(\.\/([^)]+\.woff2)\)/g, (_, file) => {
    const b64 = fs.readFileSync(path.join(root, 'fonts', file)).toString('base64');
    return `url(data:font/woff2;base64,${b64})`;
  });
  html = html.replace(fontsLinkRe, () => `<style>\n${fontsCss}\n</style>`);
}
// Strip modulepreload links (all modules are inlined in the importmap)
html = html.replace(/\s*<link rel="modulepreload"[^>]*\/?>/gi, '');
replaceOnce(
  /<script type="importmap">[\s\S]*?<\/script>/,
  `<script type="importmap">\n${JSON.stringify({ imports })}\n</script>`,
  'the import map'
);
replaceOnce(
  /<script type="module" src="\.\/src\/game\.js[^"]*"><\/script>/,
  `<script type="module">import 'dg/game.js';</script>`,
  'the game.js script tag'
);

const leftovers = html.match(/(?:src|href)=["']\.\/[^"']+["']/g);
if (leftovers) throw new Error(`Disc Golf.html still references local files: ${leftovers.join(', ')}`);

fs.writeFileSync(outFile, html, 'utf8');
const mb = (fs.statSync(outFile).size / 1024 / 1024).toFixed(1);
console.log(`Built "Disc Golf.html" (${mb} MB). Double-click it (in the folder above) to play; no server needed.`);
