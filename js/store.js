// Satu kunci localStorage berversi. Menulis hanya kalau isi yang tersimpan masih sama dengan yang dibaca jendela ini.
import { APP, VERSI_DATA, MAKS_HARI, dataKosong, urai, bacaData, periksaSetel, periksaSesi, periksaManual } from './skema.js';
import { sesiBaru, gantiHari, HURUF } from './antrean.js';

export const MAKS_CADANGAN = 20 * 1024 * 1024;
export const PESAN_GAGAL = 'GAGAL DISIMPAN. Penyimpanan browser penuh atau diblokir. Langkah terakhir TIDAK masuk. Unduh cadangan, kosongkan ruang, lalu coba lagi.';
export const PESAN_BASI = 'Belum disimpan: data baru saja diubah di jendela lain. Layar sudah dimuat ulang, periksa lalu ketuk lagi.';
export class Ditolak extends Error {}
export class Basi extends Ditolak {}

const bungkus = (data) => JSON.stringify({ app: APP, versi: VERSI_DATA, data });

// Hari yang akan dilepas kalau riwayat penuh. Diumumkan di Loket dan Atur sejak PERINGATAN hari sebelumnya.
export const PERINGATAN = 10;
export const terlama = (riwayat) => riwayat.reduce((a, b) => (a && (a.hari < b.hari || (a.hari === b.hari && a.ke < b.ke)) ? a : b), null);

// Buang n sesi terlama, tepat n walau ada tanggal yang punya beberapa sesi.
export function buangTerlama(riwayat, n) {
  const sisa = [...riwayat];
  for (let i = 0; i < n && sisa.length; i++) sisa.splice(sisa.indexOf(terlama(sisa)), 1);
  return sisa;
}

// Isian Atur yang belum disimpan digabung dengan pengaturan terkini: hanya bagian yang diketik yang dipakai,
// jadi perubahan dari jendela lain tidak ditimpa nilai lama.
export function gabungDraf(dasar, isi, kini) {
  const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return Object.fromEntries(Object.keys(isi).map((k) => [k, sama(dasar[k], isi[k]) ? kini[k] : isi[k]]));
}

// Pindahkan sesi berjalan ke riwayat dan mulai hari baru. Tidak pernah menolak: antrean di pagi hari tidak boleh
// tertahan. Kalau riwayat penuh, yang terlama dilepas.
export function hariBaru(d, hari) {
  const s = d.sesi;
  const sama = (h) => d.riwayat.filter((x) => x.hari === h);
  if (s.tiket.length || s.makan.length) {
    const ke = sama(s.hari).some((x) => x.ke === s.ke) ? Math.max(...sama(s.hari).map((x) => x.ke)) + 1 : s.ke;
    while (d.riwayat.length >= MAKS_HARI) d.riwayat.splice(d.riwayat.indexOf(terlama(d.riwayat)), 1);
    d.riwayat.unshift({ ...s, ke, urung: [], urungMakan: [] });
  }
  d.sesi = sesiBaru(hari, s.siar.n);
  // Tanggal ini sudah punya sesi (jam perangkat sempat salah): nomornya diteruskan, tidak diulang dari 001.
  for (const x of sama(hari)) {
    d.sesi.ke = Math.max(d.sesi.ke, x.ke + 1);
    d.sesi.akhirMakan = Math.max(d.sesi.akhirMakan, x.akhirMakan);
    for (const k of HURUF) if (x.akhir[k]) d.sesi.akhir[k] = Math.max(d.sesi.akhir[k] || 0, x.akhir[k]);
  }
}

// kotak: fungsi yang mengembalikan localStorage (aksesnya sendiri bisa melempar galat).
export function buatStore(kotak, kunci) {
  const s = {
    data: dataKosong(),
    raw: null,
    rusakTotal: false,
    muat() {
      s.raw = kotak().getItem(kunci);
      s.rusakTotal = false;
      try { s.data = s.raw === null ? dataKosong() : urai(s.raw); } catch { s.data = dataKosong(); s.rusakTotal = true; }
    },
    basi: () => kotak().getItem(kunci) !== s.raw,
    tulis(data) {
      if (s.basi()) throw new Basi(PESAN_BASI);
      const raw = bungkus(data);
      try { kotak().setItem(kunci, raw); } catch { throw new Ditolak(PESAN_GAGAL); }
      s.raw = raw;
      s.data = data;
    },
    // Semua perubahan lewat sini. Hari lama tidak disalin atau diperiksa ulang supaya tetap cepat di batas.
    ubah(fn) {
      if (s.rusakTotal) throw new Ditolak('Data tersimpan rusak dan tidak akan ditimpa. Buka menu Atur.');
      if (s.basi()) throw new Basi(PESAN_BASI);
      const { setel, sesi, manual, riwayat, rusak } = s.data;
      const draf = { ...structuredClone({ setel, sesi, manual }), riwayat: [...riwayat], rusak: [...rusak] };
      const hasil = fn(draf);
      const baru = [];
      draf.setel = periksaSetel(draf.setel);
      draf.sesi = periksaSesi(draf.sesi, (asal, isi, sebab) => baru.push(sebab));
      draf.manual = periksaManual(draf.manual);
      if (baru.length) throw new Ditolak(baru[0]);
      s.tulis(draf);
      return hasil;
    },
    // Langkah antrean: hari yang aman diganti, diganti dalam simpanan yang sama.
    langkah(hari, fn) {
      return s.ubah((d) => {
        if (gantiHari(d.sesi, hari) === 'mulai') hariBaru(d, hari);
        return fn(d);
      });
    },
    cadangan: (dibuat = new Date()) => JSON.stringify({ app: APP, versi: VERSI_DATA, dibuat: dibuat.toISOString(), data: s.data }),
    pulihkan(data) {
      if (s.rusakTotal) s.sisihkan();
      // Nomor siaran tidak boleh mundur supaya layar tidak diam.
      data.sesi.siar.n = Math.max(data.sesi.siar.n, s.data.sesi.siar.n);
      s.tulis(data);
    },
    // Isi mentah yang rusak disalin ke kunci lain dulu. Kalau salinannya gagal, tidak ada yang diganti.
    sisihkan() {
      if (!s.rusakTotal) return;
      try { kotak().setItem(`${kunci}:rusak:${Date.now()}`, s.raw); } catch { throw new Ditolak('Salinan data rusak tidak bisa disimpan. Unduh isi mentahnya dulu.'); }
      s.rusakTotal = false;
    },
    mulaiBaru() {
      s.sisihkan();
      s.tulis(dataKosong());
    },
  };
  return s;
}

// Periksa berkas cadangan. { data, rusak, dibuat } atau { galat }.
export function bacaCadangan(teks) {
  if (teks.length > MAKS_CADANGAN) return { galat: 'Berkas terlalu besar untuk cadangan Antrean.' };
  let obj;
  try { obj = JSON.parse(teks.replace(/^\uFEFF/, '')); } catch { return { galat: 'Berkas ini bukan JSON yang utuh.' }; }
  if (obj?.app !== APP || typeof obj.data !== 'object' || obj.data === null || Array.isArray(obj.data)) return { galat: 'Berkas ini bukan cadangan Antrean.' };
  if (obj.versi !== VERSI_DATA) return { galat: 'Versi cadangan ini belum dikenali.' };
  const { data } = bacaData(obj.data);
  return { data, rusak: data.rusak.length, dibuat: typeof obj.dibuat === 'string' ? obj.dibuat.slice(0, 10) : '' };
}
