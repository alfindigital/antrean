// Teks bersama: pembersihan isian, angka, CSV. Murni.
export const utuh = (s) => String(s).replace(/[\uD800-\uDFFF]/gu, '');
const KENDALI = /[\u0000-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u2028-\u202E\u2060\u2066-\u2069\uFEFF]/g;
export const bersih = (s) => utuh(s) === s && !new RegExp(KENDALI.source).test(s);
export const rapikan = (s) => utuh(s).replace(KENDALI, ' ').replace(/\s+/g, ' ').trim();

// Angka bulat dari isian. Kosong atau salah = null, tidak pernah dibaca sebagai 0 atau angka lain.
export function bacaBulat(s, lo, hi) {
  const t = String(s ?? '').trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  const n = Number(t);
  return n >= lo && n <= hi ? n : null;
}
// "4" atau "4,5" menjadi persepuluh menit (40, 45).
export function bacaLama(s) {
  const m = /^(\d{1,3})(?:[,.](\d))?$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const n = Number(m[1]) * 10 + Number(m[2] || 0);
  return n >= 1 && n <= 2400 ? n : null;
}
export const tulisLama10 = (n) => String(n / 10).replace('.', ',');

// Teks yang bisa dibaca Excel sebagai rumus diberi kutip tunggal. Angka asli dibiarkan.
export function selCsv(v) {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) s = "'" + s;
  // Excel berbahasa Indonesia memisah kolom di titik koma, jadi awal potongannya ikut dijaga.
  s = s.replace(/[;\t\r\n](?=[\s"]*[=+\-@])/g, "$&'");
  return /[",;\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(selCsv).join(',')).join('\r\n') + '\r\n';
