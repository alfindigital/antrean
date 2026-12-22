// Waktu tempat. zona = selisih menit dari UTC (WIB 420). Tanggal "YYYY-MM-DD".
export const SLOT = 15 * 60000;
const dua = (n) => String(n).padStart(2, '0');
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const zonaHp = (d = new Date()) => -d.getTimezoneOffset();
export const hariDari = (ms, zona) => new Date(ms + zona * 60000).toISOString().slice(0, 10);
export const jamDari = (ms, zona) => new Date(ms + zona * 60000).toISOString().slice(11, 16).replace(':', '.');
export function hariSah(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '2000' || s > '2101') return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function tulisHari(hari) {
  if (!hariSah(hari)) return '';
  const [y, m, d] = hari.split('-').map(Number);
  return `${HARI[new Date(hari + 'T00:00:00Z').getUTCDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
}
export function namaZona(zona) {
  if (zona === 420) return 'WIB';
  if (zona === 480) return 'WITA';
  if (zona === 540) return 'WIT';
  const a = Math.abs(zona);
  return `UTC${zona < 0 ? '-' : '+'}${dua(Math.floor(a / 60))}.${dua(a % 60)}`;
}
// Lama dalam milidetik menjadi "4 menit", "1 jam 5 menit", "40 detik".
export function tulisLama(ms) {
  const detik = Math.round(ms / 1000);
  if (detik < 60) return `${detik} detik`;
  const menit = Math.round(detik / 60);
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return [j ? `${j} jam` : '', m ? `${m} menit` : ''].filter(Boolean).join(' ');
}
