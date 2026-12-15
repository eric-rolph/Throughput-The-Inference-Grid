// Offline build. Run with node tools/pack.mjs [--factory | --orbital] [output.html].
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(repo, 'dist');
const args = process.argv.slice(2);
const flags = args.filter((arg) => arg.startsWith('--'));
const outputs = args.filter((arg) => !arg.startsWith('--'));
if (outputs.length > 1 || flags.length > 1 || flags.some((f) => !['--factory', '--orbital'].includes(f))) {
  throw Error('Usage: node tools/pack.mjs [--factory | --orbital] [output.html]');
}
const [mode] = flags;
const defaults = {
  '--factory': 'Throughput-Factory.html',
  '--orbital': 'Throughput-Orbital.html',
};
const out = path.resolve(outputs[0] || defaults[mode] || 'Throughput.html');
const relative = path.relative(dist, out);
if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..') {
  throw Error('Use an output outside dist/');
}

const network = { page: 'index.html', props: 'network/props', globalKey: 'networkArt' };
const encore = { page: 'encore/index.html' };
const factory = { page: 'factory.html', props: 'works/props', globalKey: 'factoryArt' };
const orbital = { page: 'orbital/index.html', props: 'art', globalKey: 'throughputArt' };
const read = (file) => fs.readFileSync(file, 'utf8');
const data = (file) => {
  const type = file.endsWith('.png') ? 'image/png' : 'font/woff2';
  return 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');
};

function pack({ page, props, globalKey }) {
  const file = path.join(dist, page);
  const root = path.dirname(file);
  const assets = props && path.join(root, props);
  const art = {};
  for (const image of assets ? fs.readdirSync(assets).sort() : []) {
    if (image.endsWith('.png') && !(props === 'art' && image === 'orbit.png')) {
      art[path.basename(image, '.png')] = data(path.join(assets, image));
    }
  }
  const gallery = globalKey ? '<script>globalThis.' + globalKey + '=' + JSON.stringify(art) + ';</script>' : '';
  const html = read(file)
    .replace(
      /(<img\b[^>]*?\bsrc=")([\w./-]+\.png)"/g,
      (_, prefix, name) => prefix + data(path.join(root, name)) + '"',
    )
    .replace(
      /<link rel="icon" href="([^"]+\.png)"\s*\/?>/,
      (_, icon) => '<link rel="icon" href="' + data(path.join(root, icon)) + '">',
    )
    .replace(/<link rel="stylesheet" href="([^"]+\.css)"\s*\/?>/g, (_, href) => {
      // CSS URLs resolve relative to the stylesheet.
      const stylesheet = path.join(root, href);
      const css = read(stylesheet).replace(
        /url\(\s*['"]?([\w./-]+\.(?:png|woff2))['"]?\s*\)/g,
        (_, name) => 'url(' + data(path.join(path.dirname(stylesheet), name)) + ')',
      );
      return '<style>' + css + '</style>';
    })
    .replace(/<body\b[^>]*>/, (tag) => tag + '\n' + gallery)
    .replace(/<script src="([\w./-]+\.js)"><\/script>/g, (_, name) => {
      const js = read(path.join(root, name)).replace(/<\/script/gi, '<\\/script');
      return '<script>\n' + js + '\n</script>';
    });
  if (
    /<script\b[^>]*\bsrc=|<link rel="stylesheet"|<link rel="icon" href="(?!data:)/i.test(html) ||
    (globalKey && (!html.includes('globalThis.' + globalKey + '=') || !Object.keys(art).length))
  ) {
    throw Error('Incomplete offline bundle. Check asset paths and tags in ' + page);
  }
  return html;
}

// Keep each edition in the top-level document at the same URL. Games can use
// their own existing save keys, including when opened directly from disk.
function combine() {
  const serialize = (edition) => {
    const html = pack(edition).replace(/^[\s\S]*?<head>/i, '');
    // Prevent the outer HTML parser from interpreting the nested markup.
    return JSON.stringify(html).replaceAll('<', '\\u003c');
  };
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<script>',
    'globalThis.throughputBundle = true;',
    '(() => {',
    '  const mode = () => ["#factory","#encore"].includes(location.hash) ? location.hash : "#network";',
    '  const current = mode();',
    '  addEventListener("hashchange", () => {',
    '    if (current !== mode()) location.reload();',
    '  });',
    '  const pages = {"#factory":' +
      serialize(factory) +
      ',"#encore":' +
      serialize(encore) +
      ',"#network":' +
      serialize(network) +
      '};',
    '  document.write(pages[current]);',
    '})();',
    '</script>',
  ].join('\n');
}

const licenseDir = path.join(dist, mode === '--orbital' ? 'orbital/art' : 'works');
const licenses = [
  read(path.join(repo, 'LICENSE')),
  ...fs
    .readdirSync(licenseDir)
    .filter((file) => file.endsWith('-LICENSE.txt'))
    .sort()
    .map((file) => read(path.join(licenseDir, file))),
];
const html = mode ? pack(mode === '--orbital' ? orbital : factory) : combine();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html + '\n<!--\n' + licenses.join('\n\n') + '\n-->\n');
console.log('Created', out, '(' + fs.statSync(out).size + ' bytes)');
