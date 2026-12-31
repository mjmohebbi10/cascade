// Embed the static application and assets for an offline, single-file copy.
const fs = require('node:fs'),
  path = require('node:path');
const src = (name) => fs.readFileSync(path.join(__dirname, 'dist', name), 'utf8');
const asset = (name) => {
  const ext = name.split('.').at(-1),
    mime = { webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml' }[ext];
  return (
    'data:' +
    mime +
    ';base64,' +
    fs.readFileSync(path.join(__dirname, 'dist/assets', name)).toString('base64')
  );
};
const art = Object.fromEntries(
  fs
    .readdirSync(path.join(__dirname, 'dist/assets'))
    .filter((f) => f.endsWith('.webp'))
    .map((f) => [f.slice(0, -5), asset(f)]),
);
const css = src('style.css').replace(/assets\/([a-z-]+\.woff2)/g, (_, file) => asset(file));
const js = ['icons', 'model', 'game']
  .map((file) => src(file + '.js'))
  .join('\n')
  .replace(/assets\/\$\{(type|n.kind)\}\.webp/g, (_, name) => '${offlineArt[' + name + ']}');
const licenses = ['icons', 'manrope', 'space-grotesk']
  .map((f) => src('assets/' + f + '-license.txt'))
  .join('\n')
  .replaceAll('--', '—');
const html = src('index.html')
  .replace(/<link rel="preload"[^>]*>/g, '')
  .replaceAll('assets/mark.svg', asset('mark.svg'))
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(/<script defer[^>]*><\/script>/g, '')
  .replace(
    '</body>',
    () =>
      '<script>const offlineArt=' +
      JSON.stringify(art) +
      ';\n' +
      js +
      '</script>\n<!-- ' +
      licenses +
      ' -->\n</body>',
  );
fs.writeFileSync(process.argv[2] || 'Cascade.html', html);
