// Jam makan: tahap tiap pesanan. t = [pesan, mulai masak, siap, diserahkan], null = tidak dicatat.
import { median } from './kira.js';

export const TAHAP = ['Pesan', 'Mulai masak', 'Siap', 'Diserahkan'];
export const SELANG = ['Menunggu dimasak', 'Dimasak', 'Menunggu diserahkan'];
export const MAKS_PESANAN = 400;
export const SELANG_MAKS = 6 * 3600000;
const tolak = (m) => { throw new Error(m); };

function catat(s, n) {
  const m = s.makan.find((x) => x.n === n);
  s.urungMakan.push([n, m ? [...m.t] : null]);
  if (s.urungMakan.length > 20) s.urungMakan.shift();
}
export function pesanBaru(s, waktu) {
  if (s.akhirMakan >= MAKS_PESANAN) tolak(`Sudah ${MAKS_PESANAN} pesanan di sesi ini, batas sehari.`);
  const n = s.akhirMakan + 1;
  catat(s, n);
  s.akhirMakan = n;
  const m = { n, t: [waktu, null, null, null] };
  s.makan.push(m);
  return m;
}
export function tandai(s, n, tahap, waktu) {
  const m = s.makan.find((x) => x.n === n) || tolak('Pesanan itu tidak ada.');
  if (![1, 2, 3].includes(tahap) || m.t.slice(tahap).some((x) => x !== null)) tolak('Tahap itu sudah lewat.');
  catat(s, n);
  m.t[tahap] = waktu;
  return m;
}
export function urungkanMakan(s) {
  const r = s.urungMakan.pop() || tolak('Tidak ada ketukan yang bisa diurungkan.');
  const [n, t] = r;
  const i = s.makan.findIndex((x) => x.n === n);
  if (i < 0) return n;
  if (t) s.makan[i] = { n, t: [...t] };
  else s.makan.splice(i, 1); // nomor pesanan tidak dipakai ulang
  return n;
}

// Per selang: median, terlama, jumlah data, yang terlupa (salah satu ujungnya tidak dicatat),
// dan yang janggal (jam mundur atau lebih dari 6 jam). Pesanan yang belum diserahkan belum disebut terlupa
// untuk tahap yang belum dilewatinya.
export function ringkas(daftar) {
  const hasil = SELANG.map((nama, i) => {
    const lama = [];
    let lupa = 0;
    let janggal = 0;
    for (const m of daftar) {
      const [a, b] = [m.t[i], m.t[i + 1]];
      const lewat = m.t.slice(i + 1).some((x) => x !== null);
      if (!lewat) continue;
      if (a === null || b === null) { lupa += 1; continue; }
      if (b - a < 0 || b - a > SELANG_MAKS) { janggal += 1; continue; }
      lama.push(b - a);
    }
    return { nama, n: lama.length, median: median(lama), maks: lama.length ? Math.max(...lama) : null, lupa, janggal };
  });
  const ada = hasil.filter((x) => x.n);
  const terlama = ada.length ? ada.reduce((a, b) => (b.median > a.median ? b : a)).nama : '';
  return { selang: hasil, terlama, jumlah: daftar.length, selesai: daftar.filter((m) => m.t[3] !== null).length };
}

// 30 pesanan karangan, selalu sama. Hanya ditampilkan, tidak pernah disimpan.
export function simulasi(mulai) {
  let b = 7;
  const acak = (lo, hi) => { b = (b * 75) % 65537; return lo + (b % (hi - lo + 1)); };
  return Array.from({ length: 30 }, (_, i) => {
    const a = mulai + i * 70000 + acak(0, 40) * 1000;
    const m = a + acak(1, 6) * 60000 + acak(0, 59) * 1000;
    const s = m + acak(6, 14) * 60000 + acak(0, 59) * 1000;
    const d = s + acak(0, 2) * 60000 + acak(10, 59) * 1000;
    return { n: i + 1, t: [a, i === 4 ? null : m, i === 17 ? null : s, d] };
  });
}
