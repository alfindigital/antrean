// Aturan keras proyek, diperiksa otomatis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (dir) => readdirSync(new URL(dir + '/', root)).map((f) => `${dir}/${f}`);
const js = list('js');
const ALAMAT = 'https://antrean.pages.dev/';
// Alamat lengkap hanya boleh di baris canonical dan pratinjau tautan. WhatsApp dan Telegram yang membacanya, browser tidak memuatnya.
const tanpaPratinjau = (html) => html.replaceAll(`<link rel="canonical" href="${ALAMAT}">`, '').replaceAll(`<meta property="og:url" content="${ALAMAT}">`, '').replaceAll(`<meta property="og:image" content="${ALAMAT}og.png">`, '');
const HALAMAN = ['index.html', 'layar/index.html', '404.html'];
const all = [...js, ...list('css'), ...list('tests'), ...list('tools'), ...HALAMAN, 'sw.js', 'manifest.webmanifest', '_headers', 'robots.txt', 'sitemap.xml', 'llms.txt', 'README.md', 'package.json', 'LICENSE'];
const LOGIC = ['waktu', 'antrean', 'kira', 'ucap', 'makan', 'laporan', 'teks', 'skema', 'store', 'suara', 'contoh'];

test('tidak ada innerHTML, eval, penulisan HTML mentah, atau atribut style', () => {
  for (const f of js) assert.doesNotMatch(read(f), /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|document\.write|\beval\(|new Function|[{,]\s*style:|setAttribute\(['"]style|\.style\b/, f);
});
test('tidak ada em dash, dan kata bakunya antrean', () => {
  for (const f of all) assert.ok(!read(f).includes('\u2014'), f);
  for (const f of all.filter((x) => x !== 'tests/guard.test.js')) assert.doesNotMatch(read(f), /antrian/i, f);
});
test('tidak ada permintaan jaringan ke luar', () => {
  for (const f of [...js, ...list('css'), ...HALAMAN, 'manifest.webmanifest']) {
    const urls = (tanpaPratinjau(read(f)).match(/https?:\/\/[^\s'"`)$]+/g) || []).filter((u) => u !== 'http://www.w3.org/2000/svg');
    assert.deepEqual(urls, [], f);
    assert.doesNotMatch(read(f), /XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bfetch\(|@import|url\(/, f);
  }
});
test('CSP ketat di semua halaman dan header', () => {
  const want = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  for (const f of HALAMAN) {
    assert.ok(read(f).includes(`content="${want}"`), f);
    assert.doesNotMatch(read(f), /<script(?![^>]*src=)|\son\w+=|\sstyle=|unsafe-/, f);
  }
  assert.ok(read('_headers').includes(`Content-Security-Policy: ${want}; frame-ancestors 'none'`));
});
test('tidak ada dependensi', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
test('service worker menyimpan semua berkas aplikasi', () => {
  const sw = read('sw.js');
  for (const f of [...js, ...list('css'), 'manifest.webmanifest', ...list('icons'), './', 'layar/']) assert.ok(sw.includes(`'${f}'`), f);
  assert.doesNotMatch(sw, /'[^']*index\.html'/);
  for (const [, f] of sw.matchAll(/'((?:js|css|icons)\/[^']+)'/g)) assert.ok(existsSync(new URL(f, root)), f);
  assert.ok(sw.includes("startsWith('antrean-')"));
});
test('setiap nama yang diimpor memang diekspor', () => {
  for (const f of js) {
    for (const [, names, from] of read(f).matchAll(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)';/gm)) {
      const src = read(`js/${from}`);
      for (const n of names.split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
        assert.match(src, new RegExp(`export\\s+(async\\s+)?(function|const|let|class)\\s+${n}\\b`), `${f} mengimpor ${n} dari ${from}`);
      }
    }
  }
});
test('logika murni tidak menyentuh halaman', () => {
  for (const f of LOGIC) assert.doesNotMatch(read(`js/${f}.js`), /\bdocument\.|\bwindow\.|localStorage\.|sessionStorage|from '\.\/(ui|ctx|view-)/, f);
});

function ikutDimuat(awal, seen = new Set()) {
  if (seen.has(awal)) return seen;
  seen.add(awal);
  const src = read(awal);
  for (const [, from] of src.matchAll(/\bfrom\s*'\.\/([^']+)'/g)) ikutDimuat(`js/${from}`, seen);
  assert.doesNotMatch(src, /\bimport\s*\(|^import\s+'/m, awal);
  return seen;
}
test('halaman layar tidak bisa menulis data', () => {
  assert.match(read('layar/index.html'), /<script type="module" src="\.\.\/js\/layar\.js">/);
  assert.equal(read('layar/index.html').match(/<script/g).length, 1);
  const berkas = [...ikutDimuat('js/layar.js')];
  for (const f of berkas) {
    assert.doesNotMatch(f, /js\/(store|ctx|app|view-|contoh)/, f);
    assert.doesNotMatch(read(f), /setItem|removeItem|\.clear\(\)|indexedDB|sessionStorage|document\.cookie/, f);
  }
  // fungsi pengubah antrean tidak diimpor
  assert.doesNotMatch(read('js/layar.js'), /import\s*\{[^}]*\b(ambil|panggil|selesai|tidakHadir|batalkan|urungkan|keDepan|panggilLagi|panggilUlang)\b/);
  assert.ok(berkas.length >= 7, berkas.join());
});

test('sasaran ketuk minimal 44px', () => {
  const css = read('css/style.css');
  assert.match(css, /\.btn\s*\{[^}]*min-height: 44px; min-width: 44px/);
  assert.match(css, /\.centang\s*\{[^}]*min-height: 44px/);
  assert.match(css, /\.tabs a\s*\{[^}]*min-height: 55px/);
  assert.match(css, /summary\s*\{[^}]*min-height: 48px/);
});
test('warna teks cukup kontras (AA) di tema terang dan gelap', () => {
  const css = read('css/style.css');
  const tema = (sel) => Object.fromEntries([...css.slice(css.indexOf(sel)).split('}')[0].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const rasio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const gelap = tema(':root[data-theme="gelap"]');
  assert.deepEqual(tema(':root:not([data-theme="terang"])'), gelap, 'dua blok gelap harus sama');
  for (const t of [tema(':root {'), gelap]) {
    const pasangan = [['ink', 'bg'], ['ink', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['on-primary', 'primary'], ['on-plat', 'plat'], ['on-prio', 'prio'], ['bg', 'ink'], ['bad', 'bg'], ['bad', 'surface'], ['ink', 'bad-bg'], ['ink', 'note-bg'], ['muted', 'note-bg'], ['ink', 'warn-bg'], ['muted', 'warn-bg']];
    for (const [a, b] of pasangan) assert.ok(rasio(t[a], t[b]) >= 4.5, `${a} di ${b}: ${rasio(t[a], t[b]).toFixed(2)}`);
  }
});

test('pratinjau tautan lengkap, dan gambarnya ada', () => {
  const html = read('index.html');
  const isi = (k) => html.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]+)">`))?.[1];
  assert.equal(isi('og:title'), html.match(/<title>([^<]+)</)[1]);
  assert.equal(isi('og:description'), isi('description'));
  assert.equal(isi('og:url'), ALAMAT);
  assert.equal(isi('og:image'), `${ALAMAT}og.png`);
  assert.equal(isi('twitter:card'), 'summary_large_image');
  assert.ok(isi('og:image:alt').length > 20);
  assert.ok(html.includes(`<link rel="canonical" href="${ALAMAT}">`));
  const png = readFileSync(new URL('og.png', root));
  assert.deepEqual([isi('og:image:width'), isi('og:image:height')], [`${png.readUInt32BE(16)}`, `${png.readUInt32BE(20)}`]);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300_000, 'gambar pratinjau di bawah 300 KB');
});
test('halaman 404 asli, robots, dan sitemap', () => {
  // tanpa 404.html, Cloudflare Pages menjawab alamat ngawur dengan halaman depan
  const alamat = [...read('404.html').matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(alamat.includes('/'));
  for (const a of alamat) {
    assert.ok(a.startsWith('/'), `${a} harus dari akar, karena 404 bisa muncul di alamat sedalam apa pun`);
    if (a !== '/') assert.ok(existsSync(new URL(a.slice(1), root)), a);
  }
  assert.ok(read('robots.txt').includes(`Sitemap: ${ALAMAT}sitemap.xml`));
  assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>([^<]+)</g)].map((m) => m[1]), [ALAMAT]);
});
