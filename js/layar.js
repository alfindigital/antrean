// Layar panggilan. HANYA MEMBACA data: tidak pernah menulis apa pun ke penyimpanan.
import { h, fill, button } from './ui.js';
import { urai, dataKosong, KUNCI, KUNCI_CONTOH, MODE, TEMA, SALURAN } from './skema.js';
import { dilayani, riwayatPanggil, menunggu, cari, nomor, namaLayanan, gantiHari } from './antrean.js';
import { buatPengeras } from './suara.js';
import { kalimatPanggil } from './ucap.js';
import { hariDari, jamDari, zonaHp } from './waktu.js';

const PUTUS = 6000; // tidak ada jawaban dari jendela petugas selama ini = tidak tersambung
const main = document.getElementById('main');
const baca = (k) => window.localStorage.getItem(k);

let data = dataKosong();
let galat = '';
let contoh = false;
let siarN = null;
let wakil = false; // pernah dijawab jendela petugas
let terakhir = Date.now(); // jawaban terakhir, atau saat layar dibuka
const mulaiBuka = Date.now();
let kunciLayar = null;
let ketKunci = '';
let gambarLama = '';

const pengeras = buatPengeras(window, () => gambar());

function tema() {
  let v = '';
  try { v = baca(TEMA) || ''; } catch { /* diberi tahu lewat galat data */ }
  if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
  else delete document.documentElement.dataset.theme;
}

function muat() {
  try {
    const mode = baca(MODE) === 'contoh';
    if (mode !== contoh) siarN = null;
    contoh = mode;
    const raw = baca(contoh ? KUNCI_CONTOH : KUNCI);
    data = raw === null ? dataKosong() : urai(raw);
    galat = '';
  } catch (err) {
    console.warn(err);
    galat = 'Data antrean tidak bisa dibaca. Periksa jendela petugas.';
    return;
  }
  const { sesi, setel } = data;
  // Saat layar baru dibuka, panggilan lama tidak diulang.
  if (siarN !== null && sesi.siar.n > siarN && setel.suaraDi === 'layar') {
    const t = cari(sesi, sesi.siar.id);
    if (t) { pengeras.bolehDaring = setel.daring; pengeras.bunyikan(kalimatPanggil(t, setel.loket, setel.satuSatu)); }
  }
  siarN = sesi.siar.n;
}

async function layarPenuh() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { ketKunci = 'Layar penuh tidak diizinkan browser ini. Coba tombol F11.'; gambar(); }
}
let mauTerjaga = false;
async function terjaga() {
  if (!navigator.wakeLock) { ketKunci = 'Browser ini tidak bisa mencegah layar mati. Atur waktu layar di perangkat.'; gambar(); return; }
  try {
    kunciLayar = await navigator.wakeLock.request('screen');
    ketKunci = 'Layar dijaga tetap menyala selama halaman ini terlihat.';
    kunciLayar.addEventListener('release', () => { kunciLayar = null; ketKunci = 'Penjaga layar lepas.'; gambar(); });
  } catch {
    ketKunci = 'Permintaan mencegah layar mati ditolak. Atur waktu layar di perangkat.';
  }
  gambar();
}

function gambar() {
  const sekarang = Date.now();
  const { setel, sesi } = data;
  const zona = setel.zona ?? zonaHp();
  const tersambung = wakil && sekarang - terakhir <= PUTUS;
  const menyambung = !wakil && sekarang - mulaiBuka < 3000;
  const basi = sesi.tiket.length > 0 && gantiHari(sesi, hariDari(sekarang, zona)) !== 'tetap';
  const t = !galat && !basi ? dilayani(sesi) : null;
  const lalu = !galat && !basi ? riwayatPanggil(sesi).filter((x) => x !== t).slice(0, 4) : [];
  const jumlah = !galat && !basi ? menunggu(sesi).length : 0;
  const peringatan = galat
    || (!tersambung && !menyambung ? `TIDAK TERSAMBUNG sejak ${jamDari(terakhir, zona)}. Angka di bawah mungkin sudah basi. Buka jendela petugas.` : '')
    || (basi ? 'Tanggal sesi tidak sama dengan hari ini. Menunggu petugas memulai hari baru atau melanjutkan sesi.' : '');
  const suaraSini = setel.suaraDi === 'layar';
  const jam = jamDari(sekarang, zona);
  // Gambar ulang hanya kalau ada yang berubah, supaya tombol tidak kehilangan fokus tiap detik.
  const sidik = JSON.stringify([peringatan, menyambung, t && [t.k, t.n, sesi.siar.n], lalu.map(nomor), jumlah, setel, contoh, jam, pengeras.keadaan, pengeras.ket, ketKunci, Boolean(kunciLayar), Boolean(document.fullscreenElement)]);
  if (sidik === gambarLama) return;
  gambarLama = sidik;
  const fokus = document.activeElement?.id;
  document.body.classList.toggle('putus', Boolean(peringatan));
  fill(main,
    h('header', { class: 'layar__kepala' }, h('h1', {}, setel.tempat || 'Antrean'), contoh ? h('p', { class: 'layar__contoh' }, 'DATA CONTOH') : null, h('p', { class: 'layar__jam' }, jam)),
    peringatan ? h('p', { class: 'layar__putus', role: 'alert' }, peringatan) : null,
    h('section', { class: 'layar__utama', 'aria-live': 'polite', 'aria-atomic': 'true' },
      t ? [h('p', { class: 'layar__ket' }, 'Nomor antrean'), h('p', { class: 'layar__nomor' }, nomor(t)),
        h('p', { class: 'layar__tujuan' }, `silakan ke ${setel.loket}`), h('p', { class: 'layar__ket' }, namaLayanan(setel, sesi, t.k))]
        : [h('p', { class: 'layar__nomor layar__nomor--kosong' }, '---'), h('p', { class: 'layar__tujuan' }, menyambung ? 'Menyambung...' : `${setel.loket}: menunggu panggilan`)]),
    h('section', { class: 'layar__bawah' },
      h('div', {}, h('h2', {}, 'Sebelumnya'), lalu.length ? h('ul', { class: 'layar__lalu' }, lalu.map((x) => h('li', {}, nomor(x)))) : h('p', {}, 'belum ada')),
      h('div', { class: 'layar__tunggu' }, h('h2', {}, 'Menunggu'), h('p', {}, galat || basi ? '?' : String(jumlah)))),
    h('footer', { class: 'layar__alat' },
      suaraSini
        ? button(pengeras.keadaan === 'nyala' ? 'Suara nyala' : pengeras.keadaan === 'gagal' ? 'Suara gagal, coba lagi' : 'Nyalakan suara', () => { pengeras.bolehDaring = setel.daring; pengeras.nyalakan('Suara antrean menyala'); }, 'btn--small', { id: 'suara' })
        : null,
      button(document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh', layarPenuh, 'btn--small', { id: 'penuh' }),
      button(kunciLayar ? 'Izinkan layar mati' : 'Cegah layar mati', () => { if (kunciLayar) { mauTerjaga = false; kunciLayar.release(); } else { mauTerjaga = true; terjaga(); } }, 'btn--small', { id: 'terjaga' }),
      h('p', {}, suaraSini ? `Suara dari jendela ini: ${pengeras.keadaan === 'belum' ? 'belum dinyalakan' : pengeras.ket}` : 'Suara keluar dari jendela petugas.'),
      ketKunci ? h('p', {}, ketKunci) : null));
  if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
}

function mulai() {
  tema();
  muat();
  const segarkan = () => { tema(); muat(); gambar(); };
  window.addEventListener('storage', segarkan);
  if ('BroadcastChannel' in window) {
    const saluran = new BroadcastChannel(SALURAN);
    saluran.onmessage = (e) => {
      if (e.data === 'ada' || e.data === 'ubah') {
        const tadi = wakil && Date.now() - terakhir <= PUTUS;
        wakil = true;
        terakhir = Date.now();
        if (e.data === 'ubah' || !tadi) segarkan();
      } else if (e.data === 'tutup') {
        terakhir = Date.now() - PUTUS - 1;
        gambar();
      }
    };
    const tanya = () => { saluran.postMessage('ada?'); saluran.postMessage(`suara:${pengeras.keadaan}`); };
    tanya();
    setInterval(tanya, 2000);
  }
  setInterval(gambar, 1000);
  document.addEventListener('fullscreenchange', gambar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { segarkan(); if (mauTerjaga && !kunciLayar) terjaga(); } });
  gambar();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('../sw.js').catch(() => { /* mode offline itu bonus */ });
  }
}
mulai();
