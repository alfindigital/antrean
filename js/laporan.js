// Hitungan per 15 menit. Murni.
import { status } from './antrean.js';
import { SLOT } from './waktu.js';

export const MAKS_SLOT = 192; // dua hari

// Menunggu pada saat T: kejadian terakhir (sampai dengan T) adalah ambil atau kembali.
export function panjangPada(tiket, T) {
  let jumlah = 0;
  for (const t of tiket) {
    let jenis = '';
    for (const [w, j] of t.j) if (w <= T) jenis = j;
    if (jenis === 'a' || jenis === 'k') jumlah += 1;
  }
  return jumlah;
}

// Baris per potongan (akhir - 15 menit, akhir]. sampai = jam sekarang untuk hari yang masih berjalan.
export function potongan(tiket, sampai = null) {
  if (!tiket.length) return { baris: [], terpotong: false };
  let awal = Infinity;
  let akhir = -Infinity;
  for (const t of tiket) {
    awal = Math.min(awal, t.j[0][0]);
    for (const [w] of t.j) akhir = Math.max(akhir, w);
  }
  // Hari berjalan diteruskan sampai sekarang hanya kalau masih ada yang belum selesai.
  if (sampai !== null && sampai > akhir && tiket.some((t) => ['tunggu', 'layani'].includes(status(t)))) akhir = sampai;
  const pertama = Math.ceil(awal / SLOT) * SLOT;
  const terakhir = Math.ceil(akhir / SLOT) * SLOT;
  const total = (terakhir - pertama) / SLOT + 1;
  const n = Math.min(total, MAKS_SLOT);
  const baris = Array.from({ length: n }, (_, i) => {
    const b = pertama + i * SLOT;
    const berjalan = sampai !== null && b > sampai;
    return { dari: b - SLOT, sampai: b, datang: 0, layani: 0, antreAwal: panjangPada(tiket, b - SLOT), antre: panjangPada(tiket, berjalan ? sampai : b), berjalan };
  });
  const ke = (w) => baris[Math.ceil(w / SLOT) - pertama / SLOT];
  for (const t of tiket) {
    const s = status(t);
    const a = ke(t.j[0][0]);
    if (s !== 'batal' && a) a.datang += 1;
    if (s === 'selesai') { const x = ke(t.j[t.j.length - 1][0]); if (x) x.layani += 1; }
  }
  return { baris, terpotong: total > n };
}

// Petugas = (datang + antre di awal) x lama / (15 menit x target), dibulatkan ke atas.
// lama10 = lama layanan dalam persepuluh menit, target dalam persen. Semua bilangan bulat supaya tidak meleset.
export const butuh = (orang, lama10, target) => Math.ceil((orang * lama10 * 10) / (15 * target));
// Orang yang belum sempat dilayani di potongan itu dengan jumlah petugas yang ada.
export const sisa = (orang, petugas, lama10, target) => Math.max(0, Math.ceil((orang * lama10 * 10 - petugas * 15 * target) / (lama10 * 10)));

// baris: [{ datang: angka|null, antre: angka|null }]. Antre di awal = hasil pengamatan potongan sebelumnya;
// kalau tidak diisi, dipakai sisa hitungan. Kalau keduanya tidak ada, tidak dihitung (bukan dianggap nol).
export function hitungPetugas(baris, awal, { petugas, lama10, target }) {
  let antre = awal;
  return baris.map((b) => {
    const orang = b.datang === null || antre === null ? null : b.datang + antre;
    const hasil = {
      antreAwal: antre,
      butuh: orang === null ? null : butuh(orang, lama10, target),
      sisa: orang === null ? null : sisa(orang, petugas, lama10, target),
    };
    antre = b.antre ?? hasil.sisa;
    return hasil;
  });
}
