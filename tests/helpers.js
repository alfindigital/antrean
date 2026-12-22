import { sesiBaru, ambil } from '../js/antrean.js';
import { setelBawaan } from '../js/skema.js';

export function acak(benih) {
  let s = benih >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pilih = (a) => a[r.int(0, a.length - 1)];
  return r;
}

export const HARI = '2026-12-22';
export const T0 = Date.UTC(2026, 11, 22, 1, 0); // 08.00 WIB
export const menit = (m) => T0 + m * 60000;
export const setel = (x = {}) => ({ ...setelBawaan(), zona: 420, ...x });

// 'bbbpp' menjadi nomor biasa dan prioritas berurutan.
export function sesiIsi(pola, s = setel()) {
  const sesi = sesiBaru(HARI);
  [...pola].forEach((c, i) => ambil(sesi, s, 'A', c === 'p', menit(i)));
  return sesi;
}

export function kotakMemori(awal = {}) {
  const m = new Map(Object.entries(awal));
  const kotak = {
    penuh: false,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (kotak.penuh) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    m,
  };
  return kotak;
}
