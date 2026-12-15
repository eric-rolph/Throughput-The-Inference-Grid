// Dependency-free offline build. Run with node tools/pack.mjs [output.html].
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = fileURLToPath(new URL('../', import.meta.url));
const src = path.join(repo, 'dist');
const read = (name) => fs.readFileSync(path.join(src, name), 'utf8');
const data = (name) => {
  const type = name.endsWith('.png') ? 'image/png' : 'font/woff2';
  return 'data:' + type + ';base64,' + fs.readFileSync(path.join(src, name)).toString('base64');
};

const art = {};
for (const image of fs.readdirSync(path.join(src, 'art'))) {
  if (image.endsWith('.png') && image !== 'orbit.png') art[image.slice(0, -4)] = data('art/' + image);
}
const css = read('style.css').replace(/url\((art\/[\w.]+)\)/g, (_, file) => 'url(' + data(file) + ')');
const licenses = [
  fs.readFileSync(path.join(repo, 'LICENSE'), 'utf8'),
  read('art/Orbitron-LICENSE.txt'),
  read('art/Saira-LICENSE.txt'),
];
const html = read('index.html')
  .replace('<link rel="icon" href="art/core.png">', '<link rel="icon" href="data:,">')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace('</head>', () => '<!--\n' + licenses.join('\n\n') + '\n-->\n</head>')
  .replace('<body>', () => '<body>\n<script>globalThis.throughputArt=' + JSON.stringify(art) + ';</script>')
  .replace(/<script src="([\w.]+)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '\n</script>');
const out = path.resolve(process.argv[2] || 'Throughput.html');
if (path.relative(src, out).split(path.sep)[0] !== '..') throw Error('Use an output outside dist/');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Created', out, '(' + fs.statSync(out).size + ' bytes)');
