// Halaman Loket: ambil, panggil, dan daftar antrean. Harus bisa dipakai satu tangan di 360x640.
import { h, button, actions, hint, section, fold, cetak, dialog, link } from './ui.js';
import { app, hooks, ubah, langkah, aksi, ketuk, zona, hariIni, perluTanya, statusHari, keadaanLayar, pengeras, bunyikan } from './ctx.js';
import * as A from './antrean.js';
import { hariBaru, terlama, PERINGATAN } from './store.js';
import { MAKS_HARI } from './skema.js';
import { perkiraan, tulisPerkiraan } from './kira.js';
import { jamDari, tulisHari } from './waktu.js';

const SARING = 'antrean:saring';
const saring = () => sessionStorage.getItem(SARING) || '';
const pilihSaring = (k) => { sessionStorage.setItem(SARING, k); hooks.render(); };

const data = () => app.store.data;
const cap = (t) => (t.p ? h('span', { class: 'cap' }, 'Prioritas') : null);

// Semua ketukan antrean lewat sini: jeda ketukan dobel, simpan, kabari, bunyikan.
function jalan(kunci, fn, sesudah) {
  if (!ketuk(kunci)) return;
  aksi(() => {
    const hasil = langkah((d) => fn(d, Date.now()));
    sesudah?.(hasil);
  });
}
const ambilNomor = (k, p) => jalan(`ambil${k}${p}`, (d, w) => A.ambil(d.sesi, d.setel, k, p, w), (t) => {
  app.baru = A.idTiket(t);
  hooks.render();
  hooks.kabar(`Nomor ${A.nomor(t)} diambil${t.p ? ', prioritas' : ''}. ${diDepan(t)} orang di depan.`);
});
function diDepan(t) {
  const { sesi, setel } = data();
  return Math.max(0, A.urutan(sesi, setel).findIndex((x) => A.idTiket(x) === A.idTiket(t)));
}
function sesudahPanggil(t) {
  hooks.kabar(`Memanggil ${A.nomor(t)}.`);
  bunyikan();
}
export const panggil = () => jalan('panggil', (d, w) => {
  const k = saring();
  if (k && !d.setel.layanan.some((l) => l.k === k) && !A.menunggu(d.sesi, k).length) throw new Error(`Saringan layanan ${k} sudah tidak ada. Pilih saringan lain.`);
  return A.panggil(d.sesi, d.setel, k, w);
}, sesudahPanggil);
export const panggilUlang = () => jalan('ulang', (d) => A.panggilUlang(d.sesi), (t) => { hooks.kabar(`Memanggil ulang ${A.nomor(t)}.`); bunyikan(); });
export const tidakHadir = () => jalan('absen', (d, w) => A.tidakHadir(d.sesi, w), (t) => hooks.kabar(`${A.nomor(t)} ditandai tidak hadir.`));
export const selesai = () => jalan('selesai', (d, w) => A.selesai(d.sesi, w), (t) => hooks.kabar(`${A.nomor(t)} selesai.`));
export const urungkan = () => jalan('urung', (d) => A.urungkan(d.sesi), (l) => { app.baru = ''; hooks.render(); hooks.kabar(`Diurungkan: ${l}.`); });
export const ambilKe = (i, p) => { const l = data().setel.layanan[i]; if (l) ambilNomor(l.k, p); };

export function struk(t) {
  const { sesi, setel } = data();
  const depan = diDepan(t);
  const menit = perkiraan(sesi.tiket, depan);
  const masih = A.status(t) === 'tunggu';
  cetak('struk', h('div', { class: 'struk' },
    setel.tempat ? h('p', {}, setel.tempat) : null,
    h('p', { class: 'struk__kecil' }, `Nomor antrean, ${setel.loket}`),
    h('p', { class: 'struk__nomor' }, A.nomor(t)),
    t.p ? h('p', { class: 'struk__cap' }, 'PRIORITAS') : null,
    h('p', {}, A.namaLayanan(setel, sesi, t.k)),
    h('p', {}, `${tulisHari(sesi.hari)}, ${jamDari(t.j[0][0], zona())}`),
    masih ? h('p', {}, `Di depan: ${depan} orang`) : null,
    masih && menit !== null ? h('p', {}, `Waktu tunggu, ${tulisPerkiraan(menit, depan)}`) : null,
    app.contoh ? h('p', {}, 'DATA CONTOH') : null));
}

const SUARA_LAYAR = { nyala: 'Suara dari Layar: nyala', belum: 'Suara Layar BELUM dinyalakan', tiada: 'Layar belum dibuka, tidak ada suara' };
export function segarkanSuara() {
  const el = document.getElementById('suara-layar');
  if (!el) return;
  const k = keadaanLayar();
  if (el.textContent !== SUARA_LAYAR[k]) el.textContent = SUARA_LAYAR[k];
  el.classList.toggle('suara-mati', k !== 'nyala');
}

function kepala() {
  const { setel, sesi } = data();
  const suaraDi = setel.suaraDi;
  const label = { belum: 'Nyalakan suara', nyala: 'Suara nyala', gagal: 'Suara gagal' }[pengeras.keadaan];
  return h('header', { class: 'kepala' },
    h('div', {},
      h('h1', {}, setel.tempat || 'Antrean'),
      h('p', {}, `${setel.loket}, ${A.menunggu(sesi).length} menunggu`)),
    suaraDi === 'petugas'
      ? button(label, () => { pengeras.bolehDaring = setel.daring; pengeras.nyalakan('Suara antrean menyala'); }, `btn--small suara suara--${pengeras.keadaan}`, { id: 'suara' })
      : h('span', { class: `hint suara-layar${keadaanLayar() === 'nyala' ? '' : ' suara-mati'}`, id: 'suara-layar', role: 'status' }, SUARA_LAYAR[keadaanLayar()]));
}

function plat() {
  const { setel, sesi } = data();
  const t = A.dilayani(sesi);
  if (!t) {
    return h('section', { class: 'plat plat--kosong', 'aria-label': 'Sedang dilayani' },
      h('p', { class: 'plat__ket' }, 'Belum ada yang dilayani'),
      h('p', { class: 'plat__ajak' }, A.menunggu(sesi).length ? 'Ketuk Panggil berikutnya.' : 'Ketuk Ambil nomor untuk orang pertama.'));
  }
  const p = t.j.findLast((x) => x[1] === 'p');
  return h('section', { class: 'plat', 'aria-label': 'Sedang dilayani' },
    h('p', { class: 'plat__ket' }, `${A.namaLayanan(setel, sesi, t.k)}, dipanggil ${jamDari(p[0], zona())}`, cap(t)),
    h('p', { class: 'plat__nomor' }, A.nomor(t)),
    h('div', { class: 'plat__aksi' },
      button('Panggil ulang', panggilUlang, '', { id: 'ulang' }),
      button('Tidak hadir', tidakHadir, '', { id: 'absen' }),
      button('Selesai', selesai, '', { id: 'selesai' })));
}

function bagianAmbil() {
  const { setel, sesi } = data();
  const banyak = setel.layanan.length > 1;
  const baru = app.baru && A.cari(sesi, app.baru);
  return h('section', { class: 'ambil', 'aria-label': 'Ambil nomor' },
    setel.layanan.map((l) => h('div', { class: 'ambil__baris' },
      button(banyak ? `Ambil ${l.k}, ${l.nama}` : 'Ambil nomor', () => ambilNomor(l.k, false), 'btn--ambil', { id: `ambil-${l.k}` }),
      button('Prioritas', () => ambilNomor(l.k, true), 'btn--prio', { id: `prio-${l.k}`, 'aria-label': `Ambil nomor prioritas ${l.nama}` }))),
    baru ? h('div', { class: 'baru' },
      h('p', {}, 'Nomor baru ', h('strong', {}, A.nomor(baru)), cap(baru)),
      button('Cetak struk', () => struk(baru), 'btn--small', { id: 'cetak-baru' })) : null,
    hint('Prioritas: lansia, ibu hamil, disabilitas.'));
}

function barisTiket(t, ket, ...tombol) {
  const { setel, sesi } = data();
  return h('li', { class: tombol.length > 2 ? 'baris baris--banyak' : 'baris' },
    h('span', { class: 'baris__no' }, A.nomor(t)),
    h('span', { class: 'baris__ket' }, cap(t), ' ', A.namaLayanan(setel, sesi, t.k), h('br'), h('small', {}, ket)),
    h('span', { class: 'actions' }, tombol));
}

const konfirmasiBatal = (t) => dialog(`Batalkan ${A.nomor(t)}?`, h('p', {}, 'Untuk nomor yang salah diambil. Nomornya tidak dipakai lagi.'),
  [['Batalkan nomor', () => aksi(() => langkah((d) => A.batalkan(d.sesi, A.idTiket(t), Date.now()))), 'btn--danger']], 'Kembali');

function daftarTunggu() {
  const { setel, sesi } = data();
  const k = saring();
  const kode = A.HURUF.filter((x) => setel.layanan.some((l) => l.k === x) || A.menunggu(sesi, x).length);
  const urut = A.urutan(sesi, setel, k);
  const chips = kode.length > 1 || k ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Panggil layanan mana' },
    [['', 'Semua'], ...kode.map((x) => [x, `${x}, ${A.namaLayanan(setel, sesi, x)}`])].map(([v, label]) =>
      button(label, () => pilihSaring(v), 'btn--small chip', { 'aria-pressed': String(k === v), id: `saring-${v || 'semua'}` }))) : null;
  return section('Urutan panggil',
    chips,
    k && !kode.includes(k) ? h('p', { class: 'note' }, `Saringan layanan ${k} sudah tidak ada. Pilih saringan lain sebelum memanggil.`) : null,
    urut.length
      ? h('ol', { class: 'daftar' }, urut.map((t) => barisTiket(t,
        `${t.d ? 'kembali, didahulukan' : 'ambil ' + jamDari(t.j[0][0], zona())}`,
        button('Struk', () => struk(t), 'btn--small', { 'aria-label': `Cetak struk ${A.nomor(t)}` }),
        button('Batalkan', () => konfirmasiBatal(t), 'btn--small', { 'aria-label': `Batalkan ${A.nomor(t)}` }))))
      : hint('Tidak ada yang menunggu.'),
    estimasi(urut.length));
}
function estimasi(diDepanBaru) {
  const { sesi } = data();
  const menit = perkiraan(sesi.tiket, diDepanBaru);
  return hint(`Kalau ambil nomor sekarang (${diDepanBaru} di depan): ${tulisPerkiraan(menit, diDepanBaru)}.`);
}

function daftarAbsen() {
  const { sesi } = data();
  const absen = sesi.tiket.filter((t) => A.status(t) === 'absen');
  if (!absen.length) return null;
  return section('Tidak hadir', h('ul', { class: 'daftar' }, absen.map((t) => barisTiket(t, 'bisa dikembalikan',
    button('Panggil sekarang', () => jalan('lagi' + A.idTiket(t), (d, w) => A.panggilLagi(d.sesi, A.idTiket(t), w), sesudahPanggil), 'btn--small', { 'aria-label': `Panggil sekarang ${A.nomor(t)}` }),
    button('Taruh di depan', () => jalan('depan' + A.idTiket(t), (d, w) => A.keDepan(d.sesi, A.idTiket(t), w), (x) => hooks.kabar(`${A.nomor(x)} ada di urutan depan.`)), 'btn--small', { 'aria-label': `Taruh di depan ${A.nomor(t)}` }),
    button('Batalkan', () => konfirmasiBatal(t), 'btn--small', { 'aria-label': `Batalkan ${A.nomor(t)}` })))));
}

function tanyaHari() {
  const { sesi } = data();
  const sisa = sesi.tiket.filter((t) => ['tunggu', 'layani'].includes(A.status(t))).length;
  const pesanan = sesi.makan.filter((m) => m.t[3] === null).length;
  const hari = hariIni();
  const maju = statusHari() === 'maju';
  const belum = `${sisa} nomor masih menunggu atau dilayani${pesanan ? `, ${pesanan} pesanan belum diserahkan` : ''}`;
  return h('section', { class: 'tanya', role: 'alert' },
    h('h2', {}, maju ? 'Tanggal sesi lebih maju dari jam perangkat' : 'Hari sudah berganti'),
    maju ? h('p', {}, `Sesi ini bertanggal ${tulisHari(sesi.hari)}, tetapi jam perangkat menunjukkan ${tulisHari(hari)}. Kalau jam perangkat yang salah, betulkan dulu; pesan ini hilang sendiri. Di sesi ini ${belum}. Tidak ada yang dihapus.`)
      : h('p', {}, `Sesi ${tulisHari(sesi.hari)} belum selesai: ${belum}. Tidak ada yang dihapus.`),
    actions(
      button('Lanjutkan sesi', () => aksi(() => ubah((d) => { d.sesi.lanjut = hari; })), 'btn--primary', { id: 'lanjut' }),
      button('Mulai hari baru', () => aksi(() => { app.baru = ''; ubah((d) => hariBaru(d, hari)); }), '', { id: 'hari-baru' })),
    hint('Mulai hari baru: sesi lama masuk riwayat, yang masih menunggu tidak ikut. Nomor mulai dari 001, kecuali tanggal ini sudah punya nomor.'));
}

// Sesi lama yang dilanjutkan: pilihannya bisa diganti, supaya tidak terkunci seharian.
function sesiLanjutan() {
  const { sesi } = data();
  if (!sesi.lanjut || sesi.lanjut !== hariIni() || sesi.hari === hariIni()) return null;
  return h('div', { class: 'note' }, h('p', {}, `Melanjutkan sesi ${tulisHari(sesi.hari)}.`),
    actions(button('Ganti pilihan', () => aksi(() => ubah((d) => { d.sesi.lanjut = ''; })), 'btn--small', { id: 'ganti-hari' })));
}
function riwayatHampirPenuh() {
  const { riwayat } = data();
  const sisa = MAKS_HARI - riwayat.length;
  if (sisa > PERINGATAN) return null;
  return h('div', { class: 'note' }, h('p', {}, sisa > 0
    ? `Riwayat hampir penuh. Sesudah ${sisa} hari lagi, catatan hari terlama dilepas otomatis tiap hari baru. Yang pertama: ${tulisHari(terlama(riwayat).hari)}.`
    : `Riwayat penuh ${MAKS_HARI} hari. Saat hari baru dimulai, catatan ${tulisHari(terlama(riwayat).hari)} dilepas.`),
  actions(link('Unduh cadangan di Atur', '#/atur', 'btn--small')));
}

export function viewLoket() {
  const { sesi } = data();
  const tanya = perluTanya();
  const hitung = (s) => sesi.tiket.filter((t) => A.status(t) === s).length;
  return [
    kepala(),
    tanya ? tanyaHari() : null,
    h('div', { class: 'loket' },
      h('div', {}, plat(), bagianAmbil()),
      h('div', {},
        daftarTunggu(),
        daftarAbsen(),
        hint(`Sesi ${tulisHari(statusHari() === 'mulai' ? hariIni() : sesi.hari)}: ${hitung('selesai')} selesai, ${hitung('batal')} batal.`),
        sesiLanjutan(),
        riwayatHampirPenuh(),
        data().setel.tempat ? null : actions(link('Isi nama tempat dan layanan', '#/atur', 'btn--small')),
        fold('pintasan', 'Pintasan keyboard', h('ul', {},
          h('li', {}, 'N: panggil berikutnya'), h('li', {}, 'U: panggil ulang'), h('li', {}, 'H: tidak hadir'), h('li', {}, 'S: selesai'),
          h('li', {}, 'Z: urungkan'), h('li', {}, '1 sampai 4: ambil nomor layanan ke-1 sampai ke-4'), h('li', {}, 'Shift dan angka: nomor prioritas'),
          h('li', {}, 'Tidak aktif saat mengetik atau saat ada kotak dialog.'))))),
  ];
}

export function barPanggil() {
  const { sesi, setel } = data();
  const lalu = sesi.urung[sesi.urung.length - 1];
  const nanti = A.urutan(sesi, setel, saring())[0];
  const tanya = perluTanya();
  return h('div', { class: 'bar' },
    button('Urungkan', urungkan, 'btn--urung', { id: 'urung', disabled: tanya || !lalu, title: lalu ? lalu.l : null }),
    button(['Panggil berikutnya', nanti ? h('small', {}, A.nomor(nanti)) : null], panggil, 'btn--panggil', { id: 'panggil', disabled: tanya }));
}
