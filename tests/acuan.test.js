// Contoh acuan dari rancangan, kasus tepi, dan masukan buruk.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/antrean.js';
import { butuh, sisa, panjangPada, potongan, hitungPetugas } from '../js/laporan.js';
import { median, lamaLayanan, lamaTunggu, perkiraan, tulisPerkiraan } from '../js/kira.js';
import { terbilang, perAngka, kalimatPanggil } from '../js/ucap.js';
import { pesanBaru, tandai, urungkanMakan, ringkas, simulasi, MAKS_PESANAN } from '../js/makan.js';
import { bacaBulat, bacaLama, selCsv, csv } from '../js/teks.js';
import { hariDari, jamDari, tulisLama } from '../js/waktu.js';
import { isiContoh } from '../js/contoh.js';
import { bacaData } from '../js/skema.js';
import { sesiIsi, setel, menit, HARI, T0 } from './helpers.js';

// B = biasa, P = prioritas: nomor ke-1..3 biasa, ke-4..5 prioritas.
const nama = (sesi, t) => (t.p ? `P${t.n - sesi.tiket.filter((x) => !x.p).length}` : `B${t.n}`);
function panggilSemua(s) {
  const sesi = sesiIsi('bbbpp', s);
  const out = [];
  while (A.menunggu(sesi).length) out.push(nama(sesi, A.panggil(sesi, s, '', menit(20 + out.length))));
  return out;
}

test('acuan: selang-seling N=2 memanggil P1, B1, B2, P2, B3', () => {
  assert.deepEqual(panggilSemua(setel()), ['P1', 'B1', 'B2', 'P2', 'B3']);
});
test('acuan: prioritas dulu memanggil P1, P2, B1, B2, B3', () => {
  assert.deepEqual(panggilSemua(setel({ aturan: 'dulu' })), ['P1', 'P2', 'B1', 'B2', 'B3']);
});
test('acuan: urutan yang ditampilkan sama dengan urutan panggil', () => {
  const s = setel();
  const sesi = sesiIsi('bbbpp', s);
  assert.deepEqual(A.urutan(sesi, s).map(A.nomor), ['A004', 'A001', 'A002', 'A005', 'A003']);
});
test('acuan: 10 orang, 4 menit, target 80% butuh 4 petugas', () => {
  assert.equal(butuh(10, 40, 80), 4);
  assert.equal(butuh(12, 40, 80), 4); // tepat 4, tidak dibulatkan jadi 5
  assert.equal(butuh(13, 40, 80), 5);
  assert.equal(butuh(0, 40, 80), 0);
  assert.equal(sisa(10, 3, 40, 80), 1); // 3 petugas melayani 9
  assert.equal(sisa(10, 4, 40, 80), 0);
});
test('acuan: panjang antrean 09.15 = ambil sampai 09.15, belum dipanggil, tidak batal saat itu', () => {
  const j = (m) => menit(60 + m); // m menit sesudah 09.00
  const t = (k) => ({ k: 'A', n: 1, p: 0, d: 0, j: k });
  const tiket = [
    t([[j(0), 'a']]), // masih menunggu
    t([[j(15), 'a']]), // tepat 09.15: ikut
    t([[j(15) + 1, 'a']]), // sesudahnya: tidak
    t([[j(1), 'a'], [j(10), 'p']]), // sudah dipanggil
    t([[j(1), 'a'], [j(20), 'p']]), // baru dipanggil sesudah 09.15: ikut
    t([[j(2), 'a'], [j(14), 'x']]), // sudah batal
    t([[j(2), 'a'], [j(30), 'x']]), // batal belakangan: saat itu masih antre
    t([[j(3), 'a'], [j(5), 'p'], [j(6), 'h']]), // tidak hadir
    t([[j(3), 'a'], [j(5), 'p'], [j(6), 'h'], [j(8), 'k']]), // dikembalikan: antre lagi
  ];
  assert.equal(panjangPada(tiket, j(15)), 5);
});
test('acuan: median 3,4,5,5,60 = 5 menit, 4 di depan = 20 menit', () => {
  const tiket = [3, 4, 5, 5, 60].map((d, i) => ({ k: 'A', n: i + 1, p: 0, d: 0, j: [[menit(0), 'a'], [menit(100), 'p'], [menit(100 + d), 's']] }));
  assert.equal(median(lamaLayanan(tiket)), 5 * 60000);
  assert.equal(perkiraan(tiket, 4), 20);
  assert.equal(tulisPerkiraan(20, 4), 'perkiraan 20 menit');
  assert.equal(perkiraan(tiket.slice(0, 4), 4), null);
  assert.equal(tulisPerkiraan(null, 4), 'belum bisa diperkirakan');
});
test('perkiraan tidak dirusak tidak hadir, batal, tertinggal, salah ketuk, atau jam mundur', () => {
  const t = (...j) => ({ k: 'A', n: 1, p: 0, d: 0, j });
  const buang = [
    t([0, 'a'], [menit(1), 'p'], [menit(30), 'h']),
    t([0, 'a'], [menit(1), 'x']),
    t([0, 'a'], [menit(1), 'p'], [menit(122), 's']), // 121 menit: tertinggal
    t([0, 'a'], [menit(1), 'p'], [menit(1) + 9999, 's']), // di bawah 10 detik
    t([0, 'a'], [menit(10), 'p'], [menit(5), 's']), // jam mundur
    t([0, 'a'], [menit(1), 'p']), // belum selesai
  ];
  assert.deepEqual(lamaLayanan(buang), []);
  assert.equal(lamaLayanan([t([0, 'a'], [menit(1), 'p'], [menit(121), 's'])]).length, 1); // tepat 120 menit ikut
  // lama tunggu: negatif atau lebih dari 12 jam tidak masuk
  assert.deepEqual(lamaTunggu([t([menit(10), 'a'], [menit(5), 'p']), t([0, 'a'], [13 * 3600000, 'p'])]), []);
  assert.deepEqual(lamaTunggu([t([menit(0), 'a'], [menit(7), 'p'])]), [7 * 60000]);
});
test('acuan: angka dibaca dalam bahasa Indonesia', () => {
  for (const [n, x] of [[0, 'nol'], [1, 'satu'], [10, 'sepuluh'], [11, 'sebelas'], [12, 'dua belas'], [20, 'dua puluh'], [21, 'dua puluh satu'], [100, 'seratus'], [110, 'seratus sepuluh'], [111, 'seratus sebelas'], [200, 'dua ratus'], [201, 'dua ratus satu'], [999, 'sembilan ratus sembilan puluh sembilan']]) assert.equal(terbilang(n), x);
  assert.equal(kalimatPanggil({ k: 'A', n: 12 }, 'Loket 1', false), 'Nomor antrean, A, dua belas, silakan ke loket satu');
  assert.equal(kalimatPanggil({ k: 'B', n: 12 }, 'Kasir', true), 'Nomor antrean, B, nol satu dua, silakan ke kasir');
  assert.equal(perAngka(105), 'satu nol lima');
});
test('angka 1 sampai 999: tiap angka punya bacaan sendiri dan bisa dibaca balik', () => {
  const kata = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
  const balik = (s) => {
    let total = 0;
    let angka = 0;
    for (const w of s.split(' ')) {
      if (w in kata) angka = kata[w];
      else if (w === 'sepuluh') total += 10;
      else if (w === 'sebelas') total += 11;
      else if (w === 'seratus') total += 100;
      else if (w === 'belas') { total += 10 + angka; angka = 0; } else if (w === 'puluh') { total += angka * 10; angka = 0; } else if (w === 'ratus') { total += angka * 100; angka = 0; } else assert.fail(w);
    }
    return total + angka;
  };
  const semua = new Set();
  for (let n = 1; n <= 999; n++) { const s = terbilang(n); assert.equal(balik(s), n, s); semua.add(s); }
  assert.equal(semua.size, 999);
});

test('nomor tidak pernah dipakai ulang, juga sesudah diurungkan atau dibatalkan', () => {
  const s = setel();
  const sesi = sesiIsi('b', s);
  A.ambil(sesi, s, 'A', false, menit(1));
  A.urungkan(sesi);
  assert.deepEqual(sesi.tiket.map(A.nomor), ['A001']);
  assert.equal(A.nomor(A.ambil(sesi, s, 'A', false, menit(2))), 'A003');
  A.batalkan(sesi, 'A3', menit(3));
  assert.equal(A.nomor(A.ambil(sesi, s, 'A', false, menit(4))), 'A004');
});
test('urungkan panggilan mengembalikan giliran selang-seling', () => {
  const s = setel();
  const sesi = sesiIsi('bbbpp', s);
  A.panggil(sesi, s, '', menit(10));
  A.panggil(sesi, s, '', menit(11));
  const sebelum = structuredClone([sesi.tiket, sesi.giliran, sesi.depan, sesi.siar.id]);
  const a = A.panggil(sesi, s, '', menit(12));
  A.urungkan(sesi);
  assert.deepEqual([sesi.tiket, sesi.giliran, sesi.depan, sesi.siar.id], sebelum);
  assert.equal(A.nomor(A.panggil(sesi, s, '', menit(13))), A.nomor(a));
  assert.equal(sesi.siar.n, 4); // nomor siaran tidak mundur, supaya suara tidak tertukar
});
test('tidak hadir, kembalikan ke depan atau panggil langsung', () => {
  const s = setel();
  const sesi = sesiIsi('bbbb', s);
  A.panggil(sesi, s, '', menit(1));
  A.tidakHadir(sesi, menit(2));
  A.panggil(sesi, s, '', menit(3));
  A.tidakHadir(sesi, menit(4));
  A.keDepan(sesi, 'A2', menit(5));
  A.keDepan(sesi, 'A1', menit(6));
  assert.deepEqual(A.urutan(sesi, s).map(A.nomor), ['A002', 'A001', 'A003', 'A004']);
  A.panggil(sesi, s, '', menit(7));
  A.tidakHadir(sesi, menit(8));
  A.panggilLagi(sesi, 'A2', menit(9));
  assert.equal(A.nomor(A.dilayani(sesi)), 'A002');
  assert.throws(() => A.panggilLagi(sesi, 'A3', menit(10)), /tidak hadir/);
});
test('panggil berikutnya menyelesaikan yang dilayani; kalau tidak ada yang menunggu, tidak mengubah apa pun', () => {
  const s = setel();
  const sesi = sesiIsi('bb', s);
  A.panggil(sesi, s, '', menit(1));
  A.panggil(sesi, s, '', menit(5));
  assert.equal(A.status(sesi.tiket[0]), 'selesai');
  const sebelum = structuredClone(sesi);
  assert.throws(() => A.panggil(sesi, s, '', menit(6)), /Tidak ada yang menunggu/);
  assert.deepEqual(sesi, sebelum);
  A.selesai(sesi, menit(7));
  assert.throws(() => A.selesai(sesi, menit(8)), /Tidak ada/);
  assert.throws(() => A.panggilUlang(sesi), /Tidak ada/);
  assert.throws(() => A.batalkan(sesi, 'A1', menit(9)), /tidak bisa/);
});
test('saring layanan dan giliran per saringan', () => {
  const s = setel({ layanan: [{ k: 'A', nama: 'Umum' }, { k: 'B', nama: 'Obat' }] });
  const sesi = sesiIsi('', s);
  for (const [k, p] of [['A', 0], ['B', 0], ['A', 1], ['B', 1]]) A.ambil(sesi, s, k, p, menit(0));
  assert.equal(A.nomor(A.panggil(sesi, s, 'B', menit(1))), 'B002');
  assert.equal(A.nomor(A.panggil(sesi, s, 'B', menit(2))), 'B001');
  assert.throws(() => A.panggil(sesi, s, 'B', menit(3)), /layanan B/);
  assert.equal(A.nomor(A.panggil(sesi, s, '', menit(4))), 'A002');
  assert.throws(() => A.ambil(sesi, s, 'C', false, menit(5)), /tidak ada/);
});
test('batas 400 nomor per sesi', () => {
  const s = setel();
  const sesi = sesiIsi('b'.repeat(400), s);
  assert.throws(() => A.ambil(sesi, s, 'A', false, menit(1)), /400/);
  A.urungkan(sesi);
  assert.equal(A.nomor(A.ambil(sesi, s, 'A', false, menit(1))), 'A401'); // yang diurungkan tidak dipakai ulang
  assert.throws(() => A.ambil(sesi, s, 'A', false, menit(1)), /400/);
  const penuh = A.sesiBaru('2026-12-22');
  penuh.akhir.A = 999;
  assert.throws(() => A.ambil(penuh, s, 'A', false, menit(1)), /999/);
});
test('ketukan dobel diabaikan, ketukan cepat yang wajar tetap masuk', () => {
  let t = 0;
  const ketuk = A.penjaga(() => t);
  assert.equal(ketuk('panggil'), true);
  t = 200; assert.equal(ketuk('panggil'), false);
  assert.equal(ketuk('ambil'), true); // tombol lain tidak ikut tertahan
  t = 500; assert.equal(ketuk('panggil'), true);
  assert.ok(A.JEDA_KETUK <= 600);
});
test('ganti hari: tanya kalau masih ada yang belum selesai, lewat tengah malam benar', () => {
  const s = setel();
  const sesi = sesiIsi('b', s);
  assert.equal(A.gantiHari(sesi, HARI), 'tetap');
  assert.equal(A.gantiHari(sesi, '2026-12-23'), 'tanya');
  sesi.lanjut = '2026-12-23';
  assert.equal(A.gantiHari(sesi, '2026-12-23'), 'tetap');
  assert.equal(A.gantiHari(sesi, '2026-12-24'), 'tanya'); // besoknya ditanya lagi
  A.panggil(sesi, s, '', menit(1));
  assert.equal(A.gantiHari(sesi, '2026-12-24'), 'tanya'); // masih dilayani
  A.selesai(sesi, menit(2));
  assert.equal(A.gantiHari(sesi, '2026-12-24'), 'mulai');
  assert.equal(A.gantiHari(sesi, '2026-12-21'), 'maju'); // jam mundur atau sempat salah maju: petugas ditanya, tidak diganti sendiri
  assert.equal(A.gantiHari(A.sesiBaru('2027-03-01'), HARI), 'mulai'); // sesi kosong aman diganti
  assert.equal(hariDari(Date.UTC(2026, 11, 22, 16, 59), 420), '2026-12-22');
  assert.equal(hariDari(Date.UTC(2026, 11, 22, 17, 0), 420), '2026-12-23');
  assert.equal(jamDari(T0, 420), '08.00');
  assert.equal(jamDari(T0, 540), '10.00');
});
test('potongan 15 menit: datang, selesai, antre', () => {
  const s = setel();
  const sesi = sesiIsi('', s);
  A.ambil(sesi, s, 'A', false, menit(0)); // tepat 08.00
  A.ambil(sesi, s, 'A', false, menit(5));
  A.ambil(sesi, s, 'A', false, menit(20));
  A.panggil(sesi, s, '', menit(10));
  A.panggil(sesi, s, '', menit(25));
  const { baris } = potongan(sesi.tiket, menit(40));
  assert.deepEqual(baris.map((b) => [b.datang, b.layani, b.antre]), [[1, 0, 1], [1, 0, 1], [1, 1, 1], [0, 0, 1]]);
  assert.deepEqual(baris.map((b) => b.berjalan), [false, false, false, true]);
  assert.deepEqual(potongan([]).baris, []);
  assert.equal(potongan([{ k: 'A', n: 1, p: 0, d: 0, j: [[0, 'a'], [9e9, 'p']] }]).terpotong, true);
});
test('hitungan manual: antrean panjang tidak dianggap nol, isian kosong tidak dianggap nol', () => {
  const p = { petugas: 3, lama10: 40, target: 80 };
  const h = hitungPetugas([{ datang: 10, antre: null }, { datang: 10, antre: null }, { datang: null, antre: 7 }, { datang: 2, antre: null }, { datang: null, antre: null }, { datang: 1, antre: null }], 0, p);
  assert.deepEqual(h.map((x) => [x.antreAwal, x.butuh, x.sisa]), [[0, 4, 1], [1, 4, 2], [2, null, null], [7, 3, 0], [0, null, null], [null, null, null]]);
});
test('isian salah tidak dibaca jadi angka lain', () => {
  for (const x of ['', ' ', '1,5', '1e3', '-1', '0x10', 'dua', '10']) assert.equal(bacaBulat(x, 1, 9), null, x);
  assert.equal(bacaBulat(' 2 ', 1, 9), 2);
  assert.equal(bacaLama('4'), 40);
  assert.equal(bacaLama('4,5'), 45);
  for (const x of ['', '0', '4,55', 'empat', '-4', '241', '4.']) assert.equal(bacaLama(x), null, x);
});
test('CSV aman dari rumus, juga sesudah titik koma', () => {
  assert.equal(selCsv('=1+1'), "'=1+1");
  assert.equal(selCsv('a;=cmd'), '"a;\'=cmd"');
  assert.equal(selCsv('  @x'), "'  @x");
  assert.equal(selCsv(-3), '-3');
  assert.ok(csv([['a']]).startsWith('\uFEFF'));
});
test('jam makan: tahap terlupa tidak ikut hitungan dan disebut', () => {
  const sesi = sesiIsi('');
  const a = pesanBaru(sesi, menit(0));
  const b = pesanBaru(sesi, menit(1));
  tandai(sesi, a.n, 1, menit(2));
  tandai(sesi, a.n, 2, menit(12));
  tandai(sesi, a.n, 3, menit(13));
  tandai(sesi, b.n, 2, menit(9)); // "Mulai masak" terlupa
  let r = ringkas(sesi.makan);
  assert.deepEqual(r.selang.map((x) => [x.n, x.lupa]), [[1, 1], [1, 1], [1, 0]]);
  assert.equal(r.terlama, 'Dimasak');
  assert.throws(() => tandai(sesi, b.n, 1, menit(10)), /sudah lewat/);
  urungkanMakan(sesi);
  assert.deepEqual(sesi.makan[1].t, [menit(1), null, null, null]);
  urungkanMakan(sesi); urungkanMakan(sesi); urungkanMakan(sesi); urungkanMakan(sesi);
  assert.equal(sesi.makan.length, 1);
  assert.equal(pesanBaru(sesi, menit(20)).n, 3); // nomor pesanan tidak dipakai ulang
  sesi.akhirMakan = MAKS_PESANAN;
  assert.throws(() => pesanBaru(sesi, menit(21)), /400/);
  r = ringkas([{ n: 1, t: [menit(10), menit(5), null, null] }, { n: 2, t: [0, 7 * 3600000, null, null] }]);
  assert.equal(r.selang[0].janggal, 2);
  assert.equal(r.selang[0].median, null);
});
test('simulasi 30 pesanan tetap dan menyebut yang terlupa', () => {
  const x = simulasi(T0);
  assert.equal(x.length, 30);
  assert.deepEqual(x, simulasi(T0));
  const r = ringkas(x);
  assert.deepEqual(r.selang.map((s) => s.lupa), [1, 2, 1]);
  assert.equal(r.terlama, 'Dimasak');
});
test('data contoh lolos skema di jam berapa pun', () => {
  for (let j = 0; j < 24; j += 1) {
    const d = isiContoh(T0 + j * 3600000 + 123, 420);
    const x = bacaData(JSON.parse(JSON.stringify(d)));
    assert.deepEqual(x.baru, []);
    assert.ok(A.menunggu(d.sesi).length >= 3 && A.dilayani(d.sesi));
  }
  assert.equal(tulisLama(65 * 60000), '1 jam 5 menit');
  assert.equal(tulisLama(40000), '40 detik');
});

test('ketukan dobel di titik yang sama tidak mengenai tombol lain yang bergeser ke bawah jari', () => {
  let t = 0;
  const g = A.penjagaTitik(() => t);
  const di = (w, x, y, k) => { t = w; return g(x, y, k); };
  assert.equal(di(0, 300, 300, 'selesai'), true);
  assert.equal(di(200, 302, 304, 'prio-A'), false); // dobel, tombolnya sudah berganti
  assert.equal(di(400, 300, 300, 'prio-A'), false); // tripel
  assert.equal(di(650, 300, 300, 'prio-A'), false); // masih beruntun
  assert.equal(di(1200, 300, 300, 'prio-A'), true); // sudah berhenti sejenak
  assert.equal(di(1300, 100, 600, 'panggil'), true); // tempat lain: petugas cepat tidak tertahan
  assert.equal(di(1500, 100, 600, 'panggil'), false);
  assert.equal(di(1850, 100, 600, 'panggil'), true); // tombol sama dihitung dari yang diterima
});
