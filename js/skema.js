// Bentuk data. Isi penyimpanan dan berkas cadangan tidak dipercaya: tiap catatan diperiksa sendiri,
// yang rusak dipindah ke daftar "rusak" (isinya disimpan utuh), tidak dibuang dan tidak dihitung.
import { hariSah } from './waktu.js';
import { bersih } from './teks.js';
import { HURUF, MAKS_NOMOR, MAKS_JEJAK, MAKS_URUNG, sesiBaru, idTiket } from './antrean.js';
import { MAKS_PESANAN } from './makan.js';

export const APP = 'antrean';
export const VERSI_DATA = 1;
export const MAKS_HARI = 60;
export const MAKS_BARIS_MANUAL = 96;
export const PANJANG = { tempat: 40, loket: 20, layanan: 24 };

export const setelBawaan = () => ({
  tempat: '', loket: 'Loket 1', layanan: [{ k: 'A', nama: 'Umum' }], aturan: 'selang', n: 2, zona: null,
  suaraDi: 'petugas', satuSatu: false, daring: false,
});
export const manualBawaan = () => ({ mulai: '08:00', awal: 0, baris: [] });
export const dataKosong = () => ({ setel: setelBawaan(), sesi: sesiBaru('2000-01-01'), riwayat: [], manual: manualBawaan(), rusak: [] });

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const gagal = (m) => { throw new Error(m); };
const int = (v, lo, hi, m) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : gagal(m));
const nama = (v, max, kosong, m) => (typeof v === 'string' && (kosong || v.trim()) && Array.from(v).length <= max && bersih(v) ? v : gagal(m));
const waktu = (v) => int(v, 0, 8.64e15, 'Waktu tidak sah.');
const huruf = (k) => (HURUF.includes(k) ? k : gagal('Huruf layanan tidak sah.'));
const idAtauKosong = (v) => (v === '' || /^[A-D][1-9]\d{0,2}$/.test(v) ? v : gagal('Kode nomor tidak sah.'));

export function periksaSetel(v) {
  if (!isObj(v)) gagal('Pengaturan tidak dikenali.');
  const layanan = Array.isArray(v.layanan) && v.layanan.length >= 1 && v.layanan.length <= 4 ? v.layanan : gagal('Isi 1 sampai 4 layanan.');
  const out = layanan.map((l) => ({ k: huruf(l?.k), nama: nama(l?.nama, PANJANG.layanan, false, `Nama layanan harus diisi, paling panjang ${PANJANG.layanan} huruf.`) }));
  if (new Set(out.map((l) => l.k)).size !== out.length) gagal('Huruf layanan kembar.');
  return {
    tempat: nama(v.tempat, PANJANG.tempat, true, `Nama tempat paling panjang ${PANJANG.tempat} huruf.`),
    loket: nama(v.loket, PANJANG.loket, false, `Nama loket harus diisi, paling panjang ${PANJANG.loket} huruf.`),
    layanan: out,
    aturan: ['selang', 'dulu'].includes(v.aturan) ? v.aturan : gagal('Aturan prioritas tidak sah.'),
    n: int(v.n, 1, 9, 'Jumlah biasa harus angka 1 sampai 9.'),
    zona: v.zona === null ? null : int(v.zona, -720, 840, 'Zona waktu tidak sah.'),
    suaraDi: ['petugas', 'layar'].includes(v.suaraDi) ? v.suaraDi : gagal('Pilihan suara tidak sah.'),
    satuSatu: v.satuSatu === true,
    daring: v.daring === true,
  };
}

export function periksaTiket(v) {
  if (!isObj(v)) gagal('Nomor tidak dikenali.');
  const j = Array.isArray(v.j) && v.j.length >= 1 && v.j.length <= MAKS_JEJAK ? v.j : gagal('Jejak nomor tidak sah.');
  const jejak = j.map((x, i) => {
    if (!Array.isArray(x) || x.length !== 2 || !'apshkx'.includes(x[1]) || x[1].length !== 1 || (x[1] === 'a') !== (i === 0)) gagal('Jejak nomor tidak sah.');
    return [waktu(x[0]), x[1]];
  });
  return { k: huruf(v.k), n: int(v.n, 1, 999, 'Nomor tidak sah.'), p: int(v.p, 0, 1, 'Tanda prioritas tidak sah.'), d: int(v.d, 0, 1e6, 'Urutan depan tidak sah.'), j: jejak };
}
export function periksaPesanan(v) {
  if (!isObj(v) || !Array.isArray(v.t) || v.t.length !== 4 || v.t[0] === null) gagal('Pesanan tidak dikenali.');
  return { n: int(v.n, 1, MAKS_PESANAN, 'Nomor pesanan tidak sah.'), t: v.t.map((x) => (x === null ? null : waktu(x))) };
}

// Daftar yang tiap isinya diperiksa sendiri. Yang rusak atau kembar masuk "buang".
function saring(v, periksa, kunci, max, asal, buang) {
  if (v === undefined) return [];
  if (!Array.isArray(v)) { buang(asal, v, `${asal} tidak dikenali.`); return []; }
  const out = [];
  const ada = new Set();
  for (const x of v) {
    try {
      const y = periksa(x);
      if (ada.has(kunci(y))) gagal(`${asal} kembar.`);
      if (out.length >= max) gagal(`${asal} melebihi batas.`);
      ada.add(kunci(y));
      out.push(y);
    } catch (err) { buang(asal, x, err.message); }
  }
  return out;
}

const hitung = (v) => (Number.isSafeInteger(v) && v >= 0 && v <= 1e6 ? v : 0);
const petaAngka = (v, hi) => Object.fromEntries(HURUF.filter((k) => Number.isSafeInteger(v?.[k]) && v[k] >= 0 && v[k] <= hi).map((k) => [k, v[k]]));
const petaGiliran = (v) => Object.fromEntries(['*', ...HURUF].filter((k) => Number.isSafeInteger(v?.[k]) && v[k] >= 0 && v[k] <= 9).map((k) => [k, v[k]]));

function periksaUrung(v) {
  if (!isObj(v) || !Array.isArray(v.t) || v.t.length > 3) gagal('Catatan urungkan tidak sah.');
  return {
    l: nama(v.l, 40, false, 'Catatan urungkan tidak sah.'),
    t: v.t.map(([id, t]) => [idAtauKosong(id), t === null ? null : periksaTiket(t)]),
    g: petaGiliran(v.g), d: int(v.d, 0, 1e6, 'Urutan depan tidak sah.'), si: idAtauKosong(v.si),
  };
}

// Satu tanggal bisa punya lebih dari satu sesi (mis. jam perangkat sempat salah).
export const kunciSesi = (s) => `${s.hari}#${s.ke}`;

export function periksaSesi(v, buang) {
  if (!isObj(v) || !hariSah(v.hari)) gagal('Sesi tidak dikenali.');
  const s = sesiBaru(v.hari, hitung(v.siar?.n));
  s.ke = Number.isSafeInteger(v.ke) && v.ke >= 1 && v.ke <= 999 ? v.ke : 1;
  s.lanjut = hariSah(v.lanjut) ? v.lanjut : '';
  s.tiket = saring(v.tiket, periksaTiket, idTiket, MAKS_NOMOR, `nomor ${v.hari}`, buang);
  s.makan = saring(v.makan, periksaPesanan, (m) => m.n, MAKS_PESANAN, `pesanan ${v.hari}`, buang);
  s.akhir = petaAngka(v.akhir, 999);
  for (const t of s.tiket) s.akhir[t.k] = Math.max(s.akhir[t.k] || 0, t.n);
  s.akhirMakan = Math.max(Math.min(hitung(v.akhirMakan), MAKS_PESANAN), ...s.makan.map((m) => m.n));
  s.depan = Math.max(hitung(v.depan), ...s.tiket.map((t) => t.d));
  s.giliran = petaGiliran(v.giliran);
  try { s.siar.id = idAtauKosong(v.siar?.id ?? ''); } catch { /* hanya penunjuk tampilan */ }
  for (const k of HURUF) {
    const n = v.nama?.[k];
    if (typeof n === 'string' && n.length <= PANJANG.layanan * 2 && bersih(n)) s.nama[k] = n;
  }
  // Catatan urungkan yang rusak hanya berarti langkah itu tidak bisa diurungkan.
  try { s.urung = (v.urung || []).slice(-MAKS_URUNG).map(periksaUrung); } catch { s.urung = []; }
  s.urungMakan = (Array.isArray(v.urungMakan) ? v.urungMakan : []).filter((x) => Array.isArray(x) && Number.isSafeInteger(x[0]) && (x[1] === null || (Array.isArray(x[1]) && x[1].length === 4))).slice(-20);
  return s;
}

export function periksaManual(v) {
  const angka = (x) => (x === null ? null : int(x, 0, 9999, 'Jumlah harus angka 0 sampai 9999.'));
  if (!isObj(v) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.mulai) || !Array.isArray(v.baris) || v.baris.length > MAKS_BARIS_MANUAL) gagal('Hitungan manual tidak dikenali.');
  return { mulai: v.mulai, awal: angka(v.awal), baris: v.baris.map((b) => ({ datang: angka(b?.datang), antre: angka(b?.antre) })) };
}

// { data, baru }. baru = pesan untuk catatan yang baru ketahuan rusak.
export function bacaData(mentah) {
  const d = dataKosong();
  const baru = [];
  const buang = (asal, isi, sebab) => { d.rusak.push({ asal, isi: isi ?? null }); baru.push(sebab); };
  if (!isObj(mentah)) { buang('seluruh data', mentah, 'Data tidak dikenali.'); return { data: d, baru }; }
  if (Array.isArray(mentah.rusak)) d.rusak = mentah.rusak.filter(isObj).map((x) => ({ asal: String(x.asal), isi: x.isi ?? null }));
  const coba = (asal, isi, fn) => { try { return fn(); } catch (err) { buang(asal, isi, err.message); return null; } };
  d.setel = coba('pengaturan', mentah.setel, () => periksaSetel(mentah.setel)) || d.setel;
  d.sesi = coba('sesi hari ini', mentah.sesi, () => periksaSesi(mentah.sesi, buang)) || d.sesi;
  d.manual = coba('hitungan manual', mentah.manual, () => periksaManual(mentah.manual)) || d.manual;
  d.riwayat = saring(mentah.riwayat, (x) => periksaSesi(x, buang), kunciSesi, MAKS_HARI, 'hari lama', buang);
  return { data: d, baru };
}

// Baca isi satu kunci penyimpanan. Melempar kalau bukan data aplikasi ini.
export function urai(teks) {
  const obj = JSON.parse(teks);
  if (obj?.app !== APP || obj.versi !== VERSI_DATA) throw new Error('bukan data aplikasi ini');
  return bacaData(obj.data).data;
}

export const KUNCI = 'antrean:v1';
export const KUNCI_CONTOH = 'antrean:contoh:v1';
export const MODE = 'antrean:mode';
export const TEMA = 'antrean:tema';
export const SALURAN = 'antrean';
