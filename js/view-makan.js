// Jam makan: satu ketukan per tahap per pesanan, dan ringkasan lama tiap tahap.
import { h, button, actions, hint, section, table } from './ui.js';
import { app, hooks, langkah, aksi, ketuk, zona, perluTanya } from './ctx.js';
import { pesanBaru, tandai, urungkanMakan, ringkas, simulasi, TAHAP } from './makan.js';
import { jamDari, tulisLama } from './waktu.js';

let sim = null; // simulasi hanya di memori, tidak pernah disimpan

function ketukan(kunci, fn, sesudah) {
  if (!ketuk(kunci)) return;
  aksi(() => { const x = langkah((d) => fn(d.sesi, Date.now())); sesudah?.(x); });
}

function hasil(daftar) {
  const r = ringkas(daftar);
  const lama = (x) => (x === null ? 'belum ada data' : tulisLama(x));
  return [
    h('p', {}, `${r.jumlah} pesanan dicatat, ${r.selesai} sudah diserahkan.`),
    r.terlama ? h('p', { class: 'sorot' }, 'Tahap paling lama (menurut median): ', h('strong', {}, r.terlama)) : null,
    table('Lama per tahap', ['Tahap', 'Median', 'Terlama', 'Data'], r.selang.map((x) => [x.nama, lama(x.median), lama(x.maks), String(x.n)])),
    r.selang.filter((x) => x.lupa || x.janggal).map((x) => hint(`${x.nama}: ${[x.lupa ? `${x.lupa} pesanan tidak ikut karena tahapnya tidak dicatat` : '', x.janggal ? `${x.janggal} tidak ikut karena jamnya janggal (mundur atau lebih dari 6 jam)` : ''].filter(Boolean).join(', ')}.`)),
    hint('Median = nilai tengah. Separuh pesanan lebih cepat dari ini, separuh lebih lama.'),
  ];
}

function kartu(m) {
  const terakhir = m.t.findLastIndex((x) => x !== null);
  return h('li', { class: 'pesanan' },
    h('p', {}, h('strong', {}, `Pesanan ${m.n}`), ` ${TAHAP[terakhir]} ${jamDari(m.t[terakhir], zona())}`),
    h('div', { class: 'tahap' }, TAHAP.map((nama, i) => (i <= terakhir ? null
      : button(nama, () => ketukan(`m${m.n}`, (s, w) => tandai(s, m.n, i, w), () => hooks.kabar(`Pesanan ${m.n}: ${nama}.`)),
        i === terakhir + 1 ? 'btn--primary' : '', { id: `m${m.n}-${i}`, 'aria-label': `${nama}, pesanan ${m.n}` })))));
}

export function viewMakan() {
  const kepala = h('header', { class: 'kepala' }, h('div', {}, h('h1', {}, 'Jam makan'), h('p', {}, 'Catat tahap tiap pesanan')));
  if (sim) {
    return [kepala,
      h('div', { class: 'simulasi', role: 'note' }, h('strong', {}, 'SIMULASI'), h('span', {}, ' 30 pesanan karangan. Tidak disimpan dan tidak tercampur catatanmu.'),
        actions(button('Tutup simulasi', () => { sim = null; hooks.render(); }, 'btn--small', { id: 'tutup-sim' }))),
      section('Ringkasan simulasi', hasil(sim))];
  }
  const s = app.store.data.sesi;
  const terbuka = s.makan.filter((m) => m.t[3] === null);
  const tanya = perluTanya();
  return [kepala,
    tanya ? h('p', { class: 'note' }, 'Tanggal sesi tidak sama dengan hari ini. Pilih dulu di halaman Loket.') : null,
    actions(
      button('Pesanan baru', () => ketukan('pesan', pesanBaru, (m) => hooks.kabar(`Pesanan ${m.n} dicatat.`)), 'btn--primary btn--besar', { id: 'pesan', disabled: tanya }),
      button('Urungkan', () => ketukan('urung-makan', urungkanMakan, (n) => hooks.kabar(`Ketukan terakhir pesanan ${n} diurungkan.`)), '', { id: 'urung-makan', disabled: tanya || !s.urungMakan.length })),
    section('Belum diserahkan', terbuka.length ? h('ul', { class: 'daftar' }, terbuka.map(kartu)) : hint('Tidak ada. Ketuk Pesanan baru saat pelanggan memesan.')),
    section('Ringkasan hari ini', s.makan.length ? hasil(s.makan) : [hint('Belum ada pesanan.'),
      actions(button('Lihat simulasi 30 pesanan', () => { sim = simulasi(Date.now() - 3600000); hooks.render(); }, '', { id: 'sim' }))]),
    s.makan.length ? actions(button('Lihat simulasi 30 pesanan', () => { sim = simulasi(Date.now() - 3600000); hooks.render(); }, 'btn--small', { id: 'sim' })) : null];
}
