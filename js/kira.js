// Perkiraan tunggu: median lama layanan yang benar-benar selesai, dikali jumlah di depan.
import { status } from './antrean.js';

export const MIN_DATA = 5;
export const LAYAN_MIN = 10000; // di bawah 10 detik: salah ketuk
export const LAYAN_MAKS = 120 * 60000; // di atas 120 menit: dianggap tertinggal
export const TUNGGU_MAKS = 12 * 3600000;

export function median(a) {
  if (!a.length) return null;
  const x = [...a].sort((p, q) => p - q);
  const m = Math.floor(x.length / 2);
  return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2;
}

// Hanya nomor yang berakhir "selesai": lama = selesai dikurangi panggilan terakhir.
export function lamaLayanan(tiket) {
  const out = [];
  for (const t of tiket) {
    if (status(t) !== 'selesai') continue;
    const p = t.j.findLast((x) => x[1] === 'p');
    if (!p) continue;
    const d = t.j[t.j.length - 1][0] - p[0];
    if (d >= LAYAN_MIN && d <= LAYAN_MAKS) out.push(d);
  }
  return out;
}

// Lama tunggu: dari ambil sampai panggilan pertama. Nomor batal tidak ikut.
export function lamaTunggu(tiket) {
  const out = [];
  for (const t of tiket) {
    if (status(t) === 'batal') continue;
    const p = t.j.find((x) => x[1] === 'p');
    if (!p) continue;
    const d = p[0] - t.j[0][0];
    if (d >= 0 && d <= TUNGGU_MAKS) out.push(d);
  }
  return out;
}

// Menit (bulat) atau null kalau data kurang dari 5.
export function perkiraan(tiket, diDepan) {
  const d = lamaLayanan(tiket);
  return d.length < MIN_DATA ? null : Math.round((median(d) * diDepan) / 60000);
}
export function tulisPerkiraan(menit, diDepan) {
  if (menit === null) return 'belum bisa diperkirakan';
  if (!diDepan) return 'perkiraan: giliran berikutnya';
  return `perkiraan ${menit < 1 ? 'kurang dari 1' : menit} menit`;
}
