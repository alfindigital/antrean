// Penyimpanan: dua jendela, gagal simpan, data rusak, cadangan, batas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buatStore, bacaCadangan, hariBaru, terlama, buangTerlama, gabungDraf, Basi, PESAN_GAGAL } from '../js/store.js';
import { MAKS_HARI, dataKosong, urai } from '../js/skema.js';
import * as A from '../js/antrean.js';
import { kotakMemori, menit, HARI } from './helpers.js';
import { hariDari } from '../js/waktu.js';

const tambahNomor = (s, w = 0) => s.ubah((d) => A.ambil(d.sesi, d.setel, 'A', false, menit(w)));
function toko(kotak = kotakMemori()) {
  const s = buatStore(() => kotak, 'x');
  s.muat();
  return s;
}

test('dua jendela: yang basi ditolak dan tidak menimpa', () => {
  const k = kotakMemori();
  const a = toko(k);
  tambahNomor(a);
  const b = toko(k);
  tambahNomor(a);
  assert.throws(() => tambahNomor(b), Basi);
  assert.equal(toko(k).data.sesi.tiket.length, 2);
  b.muat();
  tambahNomor(b);
  assert.equal(toko(k).data.sesi.tiket.map(A.nomor).join(), 'A001,A002,A003');
});
test('gagal simpan: keadaan di memori tidak ikut berubah', () => {
  const k = kotakMemori();
  const s = toko(k);
  tambahNomor(s);
  k.penuh = true;
  assert.throws(() => tambahNomor(s), { message: PESAN_GAGAL });
  assert.equal(s.data.sesi.tiket.length, 1);
  assert.deepEqual(s.data.sesi.akhir, { A: 1 });
  k.penuh = false;
  tambahNomor(s);
  assert.equal(s.data.sesi.tiket.length, 2);
});
test('isian salah membatalkan seluruh perubahan', () => {
  const s = toko();
  for (const fn of [(d) => { d.setel.n = 0; }, (d) => { d.setel.layanan = []; }, (d) => { d.setel.tempat = 'x'.repeat(41); }, (d) => { d.manual.awal = -1; }, (d) => { d.manual.baris = [{ datang: 'dua', antre: null }]; }]) assert.throws(() => s.ubah(fn));
  assert.deepEqual(s.data, dataKosong());
});
test('catatan rusak dipisah, tidak dihapus, dan cadangan buatan sendiri selalu bisa dipulihkan', () => {
  const s = toko();
  tambahNomor(s); tambahNomor(s);
  const obj = JSON.parse(s.cadangan());
  obj.data.sesi.tiket[0].j = [['kemarin', 'a']];
  obj.data.sesi.tiket.push(structuredClone(obj.data.sesi.tiket[1])); // kembar
  obj.data.riwayat = [null, { hari: '2026-02-30' }];
  const x = bacaCadangan('\uFEFF' + JSON.stringify(obj));
  assert.equal(x.rusak, 4);
  assert.equal(x.data.sesi.tiket.length, 1);
  assert.equal(x.data.riwayat.length, 0);
  assert.equal(x.data.sesi.akhir.A, 2); // nomor tetap tidak turun
  const t = toko();
  t.pulihkan(x.data);
  tambahNomor(t);
  const lagi = bacaCadangan(t.cadangan());
  assert.equal(lagi.galat, undefined);
  assert.equal(lagi.rusak, 4);
  assert.deepEqual(lagi.data, t.data);
});
test('berkas asing, rusak, atau versi lain ditolak', () => {
  for (const x of ['', '{', '[]', 'null', '{"app":"booking-wa","versi":1,"data":{}}', '{"app":"antrean","versi":2,"data":{}}', '{"app":"antrean","versi":1,"data":[]}']) assert.ok(bacaCadangan(x).galat, x);
  assert.ok(bacaCadangan(' '.repeat(21 * 1024 * 1024)).galat);
});
test('isi tersimpan tidak terbaca: tidak ditimpa, mulai baru menyisihkan salinannya', () => {
  const k = kotakMemori({ x: '{potong' });
  const s = toko(k);
  assert.ok(s.rusakTotal);
  assert.throws(() => tambahNomor(s), /rusak/);
  assert.equal(k.getItem('x'), '{potong');
  s.mulaiBaru();
  assert.equal([...k.m].find(([key]) => key.startsWith('x:rusak:'))[1], '{potong');
  assert.throws(() => urai('{"app":"lain"}'));
});
test('pemulihan tidak memundurkan nomor siaran', () => {
  const s = toko();
  tambahNomor(s);
  const lama = bacaCadangan(s.cadangan()).data;
  s.ubah((d) => A.panggil(d.sesi, d.setel, '', menit(1)));
  s.pulihkan(lama);
  assert.equal(s.data.sesi.siar.n, 1);
});

test('hari baru: nomor dari 001, hari lama disimpan, catatan lama tidak ikut pengaturan baru', () => {
  const s = toko();
  s.ubah((d) => hariBaru(d, HARI));
  assert.equal(s.data.riwayat.length, 0); // sesi kosong tidak masuk riwayat
  tambahNomor(s);
  s.ubah((d) => hariBaru(d, '2026-12-23'));
  s.ubah((d) => { d.setel.layanan = [{ k: 'A', nama: 'Nama baru' }]; });
  assert.equal(s.data.riwayat[0].hari, HARI);
  assert.equal(s.data.riwayat[0].nama.A, 'Umum');
  assert.equal(A.nomor(tambahNomor(s)), 'A001');
});
test('tanggal kembar di riwayat disimpan sebagai sesi berikutnya, tidak dibuang', () => {
  const s = toko();
  s.langkah(HARI, (d) => A.ambil(d.sesi, d.setel, 'A', false, 1));
  s.ubah((d) => { d.riwayat = [structuredClone(d.sesi)]; });
  s.ubah((d) => hariBaru(d, '2026-12-23'));
  assert.equal(s.data.sesi.tiket.length, 0);
  assert.deepEqual(s.data.riwayat.map((x) => [x.hari, x.ke, x.tiket.length]), [[HARI, 2, 1], [HARI, 1, 1]]);
  assert.equal(s.data.rusak.length, 0);
  assert.deepEqual(urai(JSON.stringify({ app: 'antrean', versi: 1, data: s.data })), s.data);
});
test('jam perangkat sempat maju: petugas tidak terkunci dan nomor tidak terulang', () => {
  const s = toko();
  const ambil = (hari) => A.nomor(s.langkah(hari, (d) => A.ambil(d.sesi, d.setel, 'A', false, 1)));
  const habiskan = () => s.ubah((d) => { while (A.menunggu(d.sesi).length) A.panggil(d.sesi, d.setel, '', 2); A.selesai(d.sesi, 3); });
  assert.deepEqual([ambil(HARI), ambil(HARI)], ['A001', 'A002']);
  habiskan();
  assert.equal(ambil('2027-03-01'), 'A001'); // jam salah maju
  assert.equal(A.gantiHari(s.data.sesi, HARI), 'maju'); // jam dibetulkan
  s.ubah((d) => hariBaru(d, HARI));
  assert.equal(ambil(HARI), 'A003');
  assert.equal(s.data.sesi.ke, 2);
  habiskan();
  assert.equal(ambil('2026-12-23'), 'A001');
  assert.deepEqual(s.data.riwayat.map((x) => `${x.hari}#${x.ke}`), [`${HARI}#2`, '2027-03-01#1', `${HARI}#1`]);
  assert.equal(s.data.rusak.length, 0);
});
test('batas 60 hari x 400 nomor: hari ke-61 melepas yang terlama dan antrean tidak tertahan', () => {
  const d = dataKosong();
  const hari = (i) => hariDari(Date.UTC(2026, 0, 1 + i), 0);
  for (let i = 0; i <= MAKS_HARI; i++) {
    d.sesi.hari = hari(i);
    for (let n = 1; n <= 400; n++) d.sesi.tiket.push({ k: 'A', n, p: 0, d: 0, j: [[menit(n), 'a'], [menit(n + 1), 'p'], [menit(n + 2), 's']] });
    d.sesi.akhir.A = 400;
    if (i < MAKS_HARI) hariBaru(d, hari(i + 1));
  }
  assert.equal(d.riwayat.length, MAKS_HARI);
  assert.equal(terlama(d.riwayat).hari, hari(0));
  {
    // riwayat penuh: langkah antrean hari berikutnya tetap jalan
    const penuh = kotakMemori({ x: JSON.stringify({ app: 'antrean', versi: 1, data: d }) });
    const t = toko(penuh);
    t.ubah((x) => { x.sesi.tiket.forEach((n) => { n.j = [[1, 'a'], [2, 'x']]; }); x.sesi.urung = []; });
    const esok = hari(MAKS_HARI + 1);
    assert.equal(A.nomor(t.langkah(esok, (x) => A.ambil(x.sesi, x.setel, 'A', false, 1))), 'A001');
    assert.equal(t.data.riwayat.length, MAKS_HARI);
    assert.equal(terlama(t.data.riwayat).hari, hari(1));
    assert.equal(t.data.riwayat[0].hari, hari(MAKS_HARI));
  }
  const k = kotakMemori({ x: JSON.stringify({ app: 'antrean', versi: 1, data: d }) });
  const panjang = k.getItem('x').length;
  assert.ok(panjang < 4_500_000, `ukuran ${panjang} huruf, batas localStorage sekitar 5 juta`);
  const s = toko(k);
  assert.equal(s.data.rusak.length, 0);
  const mulai = performance.now();
  for (let i = 0; i < 10; i++) s.ubah((x) => { x.setel.tempat = `T${i}`; });
  const tiap = (performance.now() - mulai) / 10;
  console.log(`  ukuran ${panjang} huruf, satu simpanan ${tiap.toFixed(0)} ms`);
  assert.ok(tiap < 250, `satu simpanan ${tiap} ms`);
});
test('buang terlama tepat jumlahnya walau satu tanggal punya beberapa sesi', () => {
  const r = [['2026-12-03', 1], ['2026-12-01', 2], ['2026-12-01', 1], ['2026-12-01', 3]].map(([hari, ke]) => ({ hari, ke }));
  assert.deepEqual(buangTerlama(r, 2).map((x) => `${x.hari}#${x.ke}`), ['2026-12-03#1', '2026-12-01#3']);
  assert.equal(r.length, 4);
  assert.deepEqual(buangTerlama(r, 9), []);
});
test('draf Atur tidak menimpa perubahan dari jendela lain', () => {
  const dasar = { tempat: '', loket: 'Loket 1', n: '2' };
  assert.deepEqual(gabungDraf(dasar, { ...dasar, tempat: 'Klinik' }, { tempat: '', loket: 'Kasir', n: '3' }), { tempat: 'Klinik', loket: 'Kasir', n: '3' });
});
