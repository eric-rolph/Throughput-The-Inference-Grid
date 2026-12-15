// Dependency-free offline build. Run with node tools/pack.mjs [--orbital] [output.html].
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const orbital = args.includes('--orbital');
const outputs = args.filter((arg) => arg !== '--orbital');
if (outputs.length > 1 || outputs[0]?.startsWith('--')) {
  throw Error('Usage: node tools/pack.mjs [--orbital] [output.html]');
}
const dist = path.join(repo, 'dist');
const src = orbital ? path.join(dist, 'orbital') : dist;
const out = path.resolve(outputs[0] || (orbital ? 'Throughput-Orbital.html' : 'Throughput.html'));
const relative = path.relative(dist, out);
if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..') {
  throw Error('Use an output outside dist/');
}
const props = orbital ? 'art' : 'works/props';
const globalKey = orbital ? 'throughputArt' : 'factoryArt';
const stylesheet = orbital ? 'style.css' : 'works/ui.css';
const licenseDir = orbital ? 'art' : 'works';
const read = (name) => fs.readFileSync(path.join(src, name), 'utf8');
const data = (name) => {
  const type = name.endsWith('.png') ? 'image/png' : 'font/woff2';
  return 'data:' + type + ';base64,' + fs.readFileSync(path.join(src, name)).toString('base64');
};

const art = {};
for (const image of fs.readdirSync(path.join(src, props)).sort()) {
  if (image.endsWith('.png') && !(orbital && image === 'orbit.png')) {
    art[path.basename(image, '.png')] = data(path.join(props, image));
  }
}
// CSS URLs resolve relative to the stylesheet, not the HTML document.
const css = read(stylesheet).replace(
  /url\(\s*['"]?([\w./-]+\.(?:png|woff2))['"]?\s*\)/g,
  (_, file) => 'url(' + data(path.join(path.dirname(stylesheet), file)) + ')',
);
const licenses = [
  fs.readFileSync(path.join(repo, 'LICENSE'), 'utf8'),
  ...fs
    .readdirSync(path.join(src, licenseDir))
    .filter((file) => file.endsWith('-LICENSE.txt'))
    .sort()
    .map((file) => read(path.join(licenseDir, file))),
];
const html = read('index.html')
  .replace(/<link rel="icon" href="([^"]+\.png)">/, (_, file) => '<link rel="icon" href="' + data(file) + '">')
  .replace('<link rel="stylesheet" href="' + stylesheet + '">', () => '<style>' + css + '</style>')
  .replace('</head>', () => '<!--\n' + licenses.join('\n\n') + '\n-->\n</head>')
  .replace(
    /<body\b[^>]*>/,
    (tag) => tag + '\n<script>globalThis.' + globalKey + '=' + JSON.stringify(art) + ';</script>',
  )
  .replace(/<script src="([\w./-]+\.js)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '\n</script>');
if (
  /<script\b[^>]*\bsrc=|<link rel="stylesheet"/i.test(html) ||
  !html.includes('globalThis.' + globalKey + '=')
) {
  throw Error('Incomplete offline bundle. Check script, stylesheet and body tags in index.html.');
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Created', out, '(' + fs.statSync(out).size + ' bytes)');
