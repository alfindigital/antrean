// Aturan antrean. Murni: semua fungsi mengubah objek sesi yang diberikan, waktu selalu dari luar.
// Tiap nomor menyimpan jejak [waktu, jenis]: a ambil, p panggil, s selesai, h tidak hadir, k kembali, x batal.
export const HURUF = ['A', 'B', 'C', 'D'];
export const MAKS_NOMOR = 400;
const NOMOR_TERTINGGI = 999; // tiga angka
export const MAKS_URUNG = 20;
export const MAKS_JEJAK = 30;

const STATUS = { a: 'tunggu', k: 'tunggu', p: 'layani', s: 'selesai', h: 'absen', x: 'batal' };
export class Tolak extends Error {}
const tolak = (m) => { throw new Tolak(m); };

export const status = (t) => STATUS[t.j[t.j.length - 1][1]];
export const idTiket = (t) => t.k + t.n;
export const nomor = (t) => t.k + String(t.n).padStart(3, '0');

export const sesiBaru = (hari, siarN = 0) => ({
  hari, ke: 1, lanjut: '', akhir: {}, depan: 0, giliran: {}, siar: { n: siarN, id: '' }, nama: {}, tiket: [], urung: [],
  makan: [], akhirMakan: 0, urungMakan: [],
});

export const cari = (s, id) => s.tiket.find((t) => idTiket(t) === id);
export const dilayani = (s) => s.tiket.find((t) => status(t) === 'layani') || null;
export const menunggu = (s, saring = '') => s.tiket.filter((t) => status(t) === 'tunggu' && (!saring || t.k === saring));

// Pilih satu dari yang menunggu (urutan array = urutan ambil). c = jumlah biasa sejak prioritas terakhir.
// Yang dikembalikan "ke depan" (d > 0) selalu lebih dulu dan tidak mengubah giliran.
export function pilih(tunggu, c, setel) {
  const depan = tunggu.filter((t) => t.d > 0).sort((a, b) => a.d - b.d)[0];
  if (depan) return { t: depan, c };
  const p = tunggu.find((t) => t.p);
  const b = tunggu.find((t) => !t.p);
  if (setel.aturan === 'dulu') return { t: p || b || null, c };
  const sudah = Math.min(c ?? setel.n, setel.n);
  if (p && b) return sudah >= setel.n ? { t: p, c: 0 } : { t: b, c: sudah + 1 };
  if (p) return { t: p, c: 0 };
  if (b) return { t: b, c: Math.min(setel.n, sudah + 1) };
  return { t: null, c };
}

// Urutan panggil kalau tidak ada nomor baru dan tidak ada yang berubah.
export function urutan(s, setel, saring = '') {
  let sisa = menunggu(s, saring);
  let c = s.giliran[saring || '*'];
  const out = [];
  while (sisa.length) {
    const x = pilih(sisa, c, setel);
    out.push(x.t);
    sisa = sisa.filter((t) => t !== x.t);
    c = x.c;
  }
  return out;
}

const salin = (v) => structuredClone(v);
// Catat keadaan sebelum diubah supaya bisa diurungkan.
function catat(s, label, ids) {
  s.urung.push({
    l: label,
    t: ids.map((id) => [id, cari(s, id) ? salin(cari(s, id)) : null]),
    g: { ...s.giliran }, d: s.depan, si: s.siar.id,
  });
  if (s.urung.length > MAKS_URUNG) s.urung.shift();
}
function tambah(t, waktu, jenis) {
  if (t.j.length >= MAKS_JEJAK) tolak(`Nomor ${nomor(t)} sudah terlalu sering bolak-balik. Ambil nomor baru.`);
  t.j.push([waktu, jenis]);
}
const siarkan = (s, id) => { s.siar = { n: s.siar.n + 1, id }; };

export function ambil(s, setel, k, prioritas, waktu) {
  const layanan = setel.layanan.find((l) => l.k === k) || tolak('Layanan itu tidak ada. Pilih lagi.');
  if (s.tiket.length >= MAKS_NOMOR) tolak(`Sudah ${MAKS_NOMOR} nomor di sesi ini, batas satu sesi.`);
  const n = (s.akhir[k] || 0) + 1;
  if (n > NOMOR_TERTINGGI) tolak(`Nomor ${k} sudah sampai ${NOMOR_TERTINGGI}. Pakai layanan lain.`);
  catat(s, `Ambil ${nomor({ k, n })}`, [k + n]);
  s.akhir[k] = n;
  s.nama[k] = layanan.nama;
  const t = { k, n, p: prioritas ? 1 : 0, d: 0, j: [[waktu, 'a']] };
  s.tiket.push(t);
  return t;
}

export function panggil(s, setel, saring, waktu) {
  const x = pilih(menunggu(s, saring), s.giliran[saring || '*'], setel);
  if (!x.t) tolak(saring ? `Tidak ada yang menunggu untuk layanan ${saring}.` : 'Tidak ada yang menunggu.');
  const kini = dilayani(s);
  catat(s, `Panggil ${nomor(x.t)}`, [idTiket(x.t), ...(kini ? [idTiket(kini)] : [])]);
  if (kini) tambah(kini, waktu, 's');
  tambah(x.t, waktu, 'p');
  x.t.d = 0;
  if (x.c !== undefined) s.giliran[saring || '*'] = x.c;
  siarkan(s, idTiket(x.t));
  return x.t;
}

export function panggilUlang(s) {
  const t = dilayani(s) || tolak('Tidak ada yang sedang dilayani.');
  siarkan(s, idTiket(t));
  return t;
}
function akhiri(s, waktu, jenis, label) {
  const t = dilayani(s) || tolak('Tidak ada yang sedang dilayani.');
  catat(s, `${label} ${nomor(t)}`, [idTiket(t)]);
  tambah(t, waktu, jenis);
  return t;
}
export const selesai = (s, waktu) => akhiri(s, waktu, 's', 'Selesai');
export const tidakHadir = (s, waktu) => akhiri(s, waktu, 'h', 'Tidak hadir');

const absenSah = (s, id) => {
  const t = cari(s, id);
  return t && status(t) === 'absen' ? t : tolak('Nomor itu tidak ada di daftar tidak hadir.');
};
export function panggilLagi(s, id, waktu) {
  const t = absenSah(s, id);
  const kini = dilayani(s);
  catat(s, `Panggil lagi ${nomor(t)}`, [id, ...(kini ? [idTiket(kini)] : [])]);
  if (kini) tambah(kini, waktu, 's');
  tambah(t, waktu, 'k');
  tambah(t, waktu, 'p');
  siarkan(s, id);
  return t;
}
export function keDepan(s, id, waktu) {
  const t = absenSah(s, id);
  catat(s, `Kembalikan ${nomor(t)}`, [id]);
  tambah(t, waktu, 'k');
  s.depan += 1;
  t.d = s.depan;
  return t;
}
export function batalkan(s, id, waktu) {
  const t = cari(s, id);
  if (!t || !['tunggu', 'absen'].includes(status(t))) tolak('Nomor itu sudah tidak bisa dibatalkan.');
  catat(s, `Batalkan ${nomor(t)}`, [id]);
  tambah(t, waktu, 'x');
  t.d = 0;
  return t;
}

// Keadaan kembali persis seperti sebelum langkah itu, kecuali satu hal: nomor yang pernah dibuat
// (s.akhir) tidak pernah turun, jadi tidak ada nomor yang dipakai dua kali.
export function urungkan(s) {
  const r = s.urung.pop() || tolak('Tidak ada langkah yang bisa diurungkan.');
  for (const [id, lama] of r.t) {
    const i = s.tiket.findIndex((t) => idTiket(t) === id);
    if (i < 0) continue;
    if (lama) s.tiket[i] = salin(lama);
    else s.tiket.splice(i, 1);
  }
  s.giliran = { ...r.g };
  s.depan = r.d;
  s.siar = { n: s.siar.n, id: r.si };
  return r.l;
}

// Nomor yang pernah dipanggil, terbaru dulu.
export function riwayatPanggil(s) {
  return s.tiket
    .map((t, i) => ({ t, i, w: t.j.findLast((x) => x[1] === 'p')?.[0] }))
    .filter((x) => x.w !== undefined && status(x.t) !== 'tunggu' && status(x.t) !== 'batal')
    .sort((a, b) => b.w - a.w || b.i - a.i)
    .map((x) => x.t);
}

export const namaLayanan = (setel, s, k) => setel?.layanan.find((l) => l.k === k)?.nama ?? s.nama[k] ?? k;

// Pergantian hari. 'tetap', 'mulai' (aman diganti otomatis), 'tanya' (masih ada yang belum selesai), atau
// 'maju' (tanggal sesi lebih maju dari jam perangkat: salah satunya keliru, jadi petugas yang memutuskan).
export function gantiHari(s, hariIni) {
  if (hariIni === s.hari || s.lanjut === hariIni) return 'tetap';
  if (hariIni < s.hari) return s.tiket.length || s.makan.length ? 'maju' : 'mulai';
  const terbuka = s.tiket.some((t) => ['tunggu', 'layani'].includes(status(t))) || s.makan.some((m) => m.t[3] === null);
  return terbuka ? 'tanya' : 'mulai';
}

// Jeda ketukan dobel per tombol. jam() harus jam yang tidak pernah mundur.
export const JEDA_KETUK = 500;
export function penjaga(jam, jeda = JEDA_KETUK) {
  const akhir = new Map();
  return (kunci) => {
    const t = jam();
    if (akhir.has(kunci) && t - akhir.get(kunci) < jeda) return false;
    akhir.set(kunci, t);
    return true;
  };
}

// Ketukan dobel jari di tempat yang sama. Sesudah ketukan pertama, isi halaman bisa bergeser dan tombol LAIN
// berada di bawah jari, jadi jeda per tombol saja tidak cukup. Tombol yang sama dihitung dari ketukan yang
// diterima (petugas cepat tidak tertahan), tombol berbeda dari ketukan terakhir apa pun.
export function penjagaTitik(jam, jeda = JEDA_KETUK, jarak = 48) {
  let lalu = null;
  return (x, y, kunci) => {
    const t = jam();
    const dekat = lalu && Math.hypot(x - lalu.x, y - lalu.y) <= jarak;
    if (dekat && t - (kunci === lalu.kunci ? lalu.terima : lalu.t) < jeda) {
      lalu.t = t;
      return false;
    }
    lalu = { x, y, kunci, t, terima: t };
    return true;
  };
}
