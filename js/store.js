// Satu kunci localStorage berversi. Menulis hanya kalau isi yang tersimpan masih sama dengan yang dibaca jendela ini.
import { APP, VERSI_DATA, MAKS_HARI, dataKosong, urai, bacaData, periksaSetel, periksaSesi, periksaManual } from './skema.js';
import { sesiBaru, gantiHari } from './antrean.js';

export const MAKS_CADANGAN = 20 * 1024 * 1024;
export const PESAN_GAGAL = 'GAGAL DISIMPAN. Penyimpanan browser penuh atau diblokir. Langkah terakhir TIDAK masuk. Unduh cadangan, kosongkan ruang, lalu coba lagi.';
export const PESAN_BASI = 'Belum disimpan: data baru saja diubah di jendela lain. Layar sudah dimuat ulang, periksa lalu ketuk lagi.';
export const PESAN_PENUH = `Riwayat sudah ${MAKS_HARI} hari. Buka Atur, unduh cadangan, lalu buang hari terlama.`;
export class Ditolak extends Error {}
export class Basi extends Ditolak {}

const bungkus = (data) => JSON.stringify({ app: APP, versi: VERSI_DATA, data });

// Pindahkan sesi berjalan ke riwayat dan mulai hari baru. Hari lama tidak pernah dibuang diam-diam.
export function hariBaru(d, hari) {
  const s = d.sesi;
  if (s.tiket.length || s.makan.length) {
    const i = d.riwayat.findIndex((x) => x.hari === s.hari);
    if (i < 0 && d.riwayat.length >= MAKS_HARI) throw new Ditolak(PESAN_PENUH);
    // Tanggal kembar hanya mungkin dari cadangan yang diubah. Disimpan di daftar rusak, tidak menahan hari baru.
    if (i >= 0) d.rusak.push({ asal: 'hari kembar', isi: s });
    else d.riwayat.unshift({ ...s, urung: [], urungMakan: [] });
  }
  d.sesi = sesiBaru(hari, s.siar.n);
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
    // Langkah antrean: hari yang aman diganti, diganti dalam simpanan yang sama. Perubahan lain (mis. membuang
    // hari lama saat riwayat penuh) lewat ubah() supaya tidak ikut tertahan.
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
