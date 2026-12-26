// Service worker: simpan berkas aplikasi supaya bisa dibuka tanpa internet.
// Ambil dari simpanan dulu. Naikkan VERSI setiap kali berkas aplikasi berubah.
const VERSI = 'antrean-v2';
// Halaman disimpan sebagai './' dan 'layar/' (bukan index.html): Cloudflare Pages mengalihkan alamat index.html,
// dan jawaban yang dialihkan tidak boleh dipakai untuk membuka halaman.
const BERKAS = [
  './', 'layar/', 'css/style.css', 'manifest.webmanifest',
  'js/antrean.js', 'js/app.js', 'js/contoh.js', 'js/ctx.js', 'js/kira.js', 'js/laporan.js', 'js/layar.js', 'js/makan.js', 'js/skema.js', 'js/store.js', 'js/suara.js', 'js/teks.js', 'js/ucap.js', 'js/ui.js', 'js/view-atur.js', 'js/view-laporan.js', 'js/view-loket.js', 'js/view-makan.js', 'js/waktu.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSI)
      .then((c) => c.addAll(BERKAS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('antrean-') && k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSI)
      .then((c) => c.match(req, { ignoreSearch: true })
        .then((hit) => hit || fetch(req).catch(() => (req.mode === 'navigate' ? c.match('./') : Response.error()))))
  );
});
