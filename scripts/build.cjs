const fs = require('fs'),
  sharp = require('sharp');
const read = (f) => fs.readFileSync(f, 'utf8'),
  uri = (buf, t = 'image/webp') => 'url(data:' + t + ';base64,' + buf.toString('base64') + ')';
(async () => {
  let vars = '',
    fonts = '',
    licenses = '';
  const folder = 'node_modules/@fontsource-variable/onest/';
  licenses = read(folder + 'LICENSE');
  const fontCss = read(folder + 'index.css');
  for (const part of ['latin', 'cyrillic', 'cyrillic-ext', 'latin-ext']) {
    const file = 'onest-' + part + '-wght-normal.woff2';
    const block = fontCss
      .match(/@font-face\s*\{[^}]+\}/g)
      .find((rule) => rule.includes('/' + file));
    const embedded = uri(fs.readFileSync(folder + 'files/' + file), 'font/woff2');
    fonts += block
      .replace('Onest Variable', 'Onest')
      .replace('url(./files/' + file + ')', embedded);
  }
  vars += '--wood:' + uri(fs.readFileSync('assets/wood.webp')) + ';';

  const sheets = ['friends', 'collection', 'factions'];
  for (let i = 0; i < 12 * sheets.length; i++) {
    let pic = await sharp('assets/' + sheets[Math.floor(i / 12)] + '.png')
      .extract({
        left: Math.round((i % 4) * 313.5) + 3,
        top: Math.floor((i % 12) / 4) * 418 + 3,
        width: 307,
        height: 411,
      })
      .webp({ quality: 86 })
      .toBuffer();
    vars += '--p' + i + ':' + uri(pic) + ';';
  }
  for (let w = 0; w < 4; w++) {
    const art = await sharp('assets/weather.png')
      .extract({
        left: (w % 2) * 543 + 4,
        top: Math.floor(w / 2) * 724 + 4,
        width: 535,
        height: 716,
      })
      .resize(445)
      .webp({ quality: 86 })
      .toBuffer();
    vars += '--weather' + w + ':' + uri(art) + ';';
  }
  for (const token of ['ruby', 'lost']) {
    vars += '--' + token + ':' + uri(fs.readFileSync('assets/' + token + '.webp')) + ';';
  }
  const code = require('esbuild')
    .buildSync({
      entryPoints: ['src/main.jsx'],
      bundle: true,
      jsx: 'automatic',
      minify: true,
      write: false,
      platform: 'browser',
      format: 'iife',
      target: 'es2022',
      define: { 'process.env.NODE_ENV': '"production"' },
    })
    .outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  for (const file of [
    'react/LICENSE',
    'react-dom/LICENSE',
    'scheduler/LICENSE',
    'peerjs/LICENSE',
    'eventemitter3/LICENSE',
    'peerjs-js-binarypack/LICENSE',
    'webrtc-adapter/LICENSE.md',
    'sdp/LICENSE',
    '@msgpack/msgpack/LICENSE',
    'paho-mqtt/edl-v10',
    'paho-mqtt/epl-v10',
  ])
    licenses += '\n' + file + '\n' + read('node_modules/' + file);
  const css = require('esbuild').buildSync({
    entryPoints: ['src/styles/index.css'],
    loader: { '.svg': 'dataurl' },
    bundle: true,
    minify: true,
    write: false,
    target: 'chrome115',
  }).outputFiles[0].text;
  const html = read('src/game.html')
    .replace('/*STYLE*/', () => fonts + ':root{' + vars + '}' + css)
    .replace('/*CODE*/', () => code)
    .replace('</html>', '<!--\n' + licenses.replaceAll('--', '—') + '\n--></html>');
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/index.html', html);
})();
