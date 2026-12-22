// Keadaan jendela petugas: penyimpanan aktif (asli atau contoh), tema, suara, saluran ke layar.
import { buatStore, Basi } from './store.js';
import { KUNCI, KUNCI_CONTOH, MODE, TEMA, SALURAN } from './skema.js';
import { gantiHari, penjaga, penjagaTitik, cari } from './antrean.js';
import { isiContoh } from './contoh.js';
import { buatPengeras } from './suara.js';
import { kalimatPanggil } from './ucap.js';
import { beriTahu } from './ui.js';
import { hariDari, zonaHp } from './waktu.js';

const kotak = () => window.localStorage;
const ambilKunci = (k) => { try { return kotak().getItem(k); } catch { return null; } };
const taruh = (k, v) => { try { if (v) kotak().setItem(k, v); else kotak().removeItem(k); } catch { /* bukan data penting */ } };

export const hooks = { render() {}, kabar() {} };
export const app = { store: null, contoh: false, baru: '' };

export function buka() {
  app.contoh = ambilKunci(MODE) === 'contoh';
  app.store = buatStore(kotak, app.contoh ? KUNCI_CONTOH : KUNCI);
  app.store.muat();
  app.baru = '';
}

export const zona = () => app.store.data.setel.zona ?? zonaHp();
export const hariIni = () => hariDari(Date.now(), zona());
export const statusHari = () => gantiHari(app.store.data.sesi, hariIni());
export const perluTanya = () => ['tanya', 'maju'].includes(statusHari());

// Kabar ke jendela layar: ada perubahan, atau jendela ini ditutup. Layar membalas keadaan suaranya.
let saluran = null;
const LAYAR_HILANG = 8000;
const layar = { ada: -Infinity, nyala: -Infinity };
export function keadaanLayar() {
  const t = performance.now();
  if (t - layar.ada > LAYAR_HILANG) return 'tiada';
  return t - layar.nyala > LAYAR_HILANG ? 'belum' : 'nyala';
}
export function sambungSaluran() {
  if (!('BroadcastChannel' in window)) return;
  saluran = new BroadcastChannel(SALURAN);
  // Dijawab dari penangan pesan, bukan dari timer, supaya tetap cepat saat jendela ini tertutup jendela lain.
  saluran.onmessage = (e) => {
    if (e.data === 'ada?' && !app.store.rusakTotal) saluran.postMessage('ada');
    if (typeof e.data === 'string' && e.data.startsWith('suara:')) {
      layar.ada = performance.now();
      // Satu saja dari beberapa jendela Layar yang bersuara sudah cukup.
      if (e.data === 'suara:nyala') layar.nyala = layar.ada;
    }
  };
  window.addEventListener('pagehide', () => saluran.postMessage('tutup'));
}
export const kirim = (pesan) => saluran?.postMessage(pesan);

export const pengeras = buatPengeras(window, () => hooks.render());
export function bunyikan() {
  const { sesi, setel } = app.store.data;
  if (setel.suaraDi !== 'petugas') return;
  const t = cari(sesi, sesi.siar.id);
  if (!t) return;
  pengeras.bolehDaring = setel.daring;
  pengeras.bunyikan(kalimatPanggil(t, setel.loket, setel.satuSatu));
}

export function mulaiContoh() {
  const s = buatStore(kotak, KUNCI_CONTOH);
  s.muat();
  s.rusakTotal = false;
  s.tulis(isiContoh(Date.now(), zonaHp()));
  try { kotak().setItem(MODE, 'contoh'); } catch { throw new Error('Mode contoh tidak bisa dinyalakan: penyimpanan penuh atau diblokir.'); }
  buka();
  kirim('ubah');
}
export function tutupContoh() {
  taruh(MODE, '');
  taruh(KUNCI_CONTOH, '');
  buka();
  kirim('ubah');
}

// Gagal selalu diberitahukan, tidak pernah diam. Data basi dimuat ulang.
export function aksi(fn) {
  try {
    fn();
    return true;
  } catch (err) {
    console.warn(err);
    if (err instanceof Basi) { buka(); hooks.render(); }
    beriTahu('Belum bisa', err.message);
    return false;
  }
}
// Simpan lalu gambar ulang. Hari baru yang aman diganti dilakukan di dalam simpanan yang sama.
function simpan(hasil) {
  kirim('ubah');
  hooks.render();
  return hasil;
}
export const ubah = (fn) => simpan(app.store.ubah(fn));
// Untuk langkah antrean: ditolak selama pergantian hari belum diputuskan.
export function langkah(fn) {
  if (perluTanya()) throw new Error('Pilih dulu: mulai hari baru atau lanjutkan sesi.');
  return simpan(app.store.langkah(hariIni(), fn));
}

export const ketuk = penjaga(() => performance.now());
export const ketukTitik = penjagaTitik(() => performance.now());

export const tema = {
  get: () => ambilKunci(TEMA) || '',
  set(v) { taruh(TEMA, v); this.apply(); kirim('ubah'); },
  apply() {
    const v = this.get();
    if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  },
};
