// Langkah acak, dicocokkan dengan pemeriksa lugu yang ditulis terpisah dari kode aplikasi.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/antrean.js';
import { potongan, butuh, sisa } from '../js/laporan.js';
import { acak, setel, sesiIsi, menit, T0 } from './helpers.js';

const LAYANAN = [{ k: 'A', nama: 'Umum' }, { k: 'B', nama: 'Obat' }];

test('acak: urutan panggil sama dengan model lugu, tidak ada yang terlewat, dobel, atau menunggu selamanya', () => {
  for (let benih = 1; benih <= 600; benih++) {
    const r = acak(benih);
    const n = r.int(1, 4);
    const aturan = r.pilih(['selang', 'selang', 'dulu']);
    const s = setel({ aturan, n, layanan: LAYANAN });
    const sesi = sesiIsi('', s);
    // model: dua barisan biasa dan sejak = jumlah biasa sejak prioritas terakhir
    const prio = [];
    const biasa = [];
    let sejak = n;
    const dipanggil = [];
    let prioBeruntun = 0;
    let dibuat = 0;
    const satu = () => {
      const adaBiasa = biasa.length > 0;
      let mau;
      if (aturan === 'dulu') mau = prio.length ? prio.shift() : biasa.shift();
      else if (prio.length && (!adaBiasa || sejak >= n)) { mau = prio.shift(); sejak = 0; } else { mau = biasa.shift(); sejak = Math.min(n, sejak + 1); }
      const t = A.panggil(sesi, s, '', menit(dipanggil.length));
      assert.equal(A.idTiket(t), mau.id, `benih ${benih}`);
      dipanggil.push(A.idTiket(t));
      prioBeruntun = t.p && adaBiasa ? prioBeruntun + 1 : 0;
      if (aturan === 'selang') assert.ok(prioBeruntun <= 1, `benih ${benih}: biasa tertahan`);
    };
    for (let i = 0; i < 120; i++) {
      if (r() < 0.55) {
        const p = r() < 0.4;
        const t = A.ambil(sesi, s, r.pilih(['A', 'B']), p, menit(i));
        (p ? prio : biasa).push({ id: A.idTiket(t) });
        dibuat++;
      } else if (prio.length + biasa.length) satu();
      else assert.throws(() => A.panggil(sesi, s, '', menit(i)));
    }
    while (prio.length + biasa.length) satu();
    assert.equal(dipanggil.length, dibuat);
    assert.equal(new Set(dipanggil).size, dibuat);
  }
});

test('acak: biasa terdepan dipanggil paling lambat sesudah satu prioritas, walau saringan diganti-ganti', () => {
  for (let benih = 1; benih <= 400; benih++) {
    const r = acak(benih);
    const s = setel({ n: r.int(1, 3), layanan: LAYANAN });
    const sesi = sesiIsi('', s);
    const tunda = {}; // per saringan: prioritas beruntun selagi ada biasa
    for (let i = 0; i < 200; i++) {
      if (r() < 0.6) A.ambil(sesi, s, r.pilih(['A', 'B']), r() < 0.5, menit(i));
      else {
        const f = r.pilih(['', 'A', 'B']);
        const ada = A.menunggu(sesi, f);
        if (!ada.length) continue;
        const t = A.panggil(sesi, s, f, menit(i));
        tunda[f] = t.p && ada.some((x) => !x.p) ? (tunda[f] || 0) + 1 : 0;
        assert.ok(tunda[f] <= 1, `benih ${benih} saringan ${f}`);
      }
    }
  }
});

// Satu langkah acak apa pun. Mengembalikan fungsi yang bisa mengulang langkah yang sama.
function langkah(r, sesi, s, waktu) {
  const absen = sesi.tiket.filter((t) => A.status(t) === 'absen').map(A.idTiket);
  const bisaBatal = sesi.tiket.filter((t) => ['tunggu', 'absen'].includes(A.status(t))).map(A.idTiket);
  const f = r.pilih(['', '', 'A', 'B']);
  const opsi = [['ambil', (x) => A.ambil(x, s, k, p, waktu)], ['ambil', (x) => A.ambil(x, s, k, p, waktu)]];
  const k = r.pilih(['A', 'B']);
  const p = r() < 0.3;
  if (A.menunggu(sesi, f).length) opsi.push(['panggil', (x) => A.panggil(x, s, f, waktu)], ['panggil', (x) => A.panggil(x, s, f, waktu)]);
  if (A.dilayani(sesi)) opsi.push(['selesai', (x) => A.selesai(x, waktu)], ['absen', (x) => A.tidakHadir(x, waktu)]);
  if (absen.length) { const id = r.pilih(absen); opsi.push(['lagi', (x) => A.panggilLagi(x, id, waktu)], ['depan', (x) => A.keDepan(x, id, waktu)]); }
  if (bisaBatal.length) { const id = r.pilih(bisaBatal); opsi.push(['batal', (x) => A.batalkan(x, id, waktu)]); }
  const [nama, fn] = r.pilih(opsi);
  fn(sesi);
  return { nama, fn };
}
const keadaan = (s) => structuredClone({ tiket: s.tiket, giliran: s.giliran, depan: s.depan, id: s.siar.id });

test('acak: urungkan mengembalikan keadaan persis, ulangi menghasilkan keadaan yang sama, sampai 20 langkah', () => {
  for (let benih = 1; benih <= 400; benih++) {
    const r = acak(benih);
    const s = setel({ n: r.int(1, 3), layanan: LAYANAN });
    const sesi = sesiIsi('', s);
    const jejak = [];
    for (let i = 0; i < 80; i++) {
      const sebelum = keadaan(sesi);
      let x;
      try { x = langkah(r, sesi, s, menit(i)); } catch (e) { if (e.message.includes('bolak-balik')) continue; throw e; }
      const sesudah = keadaan(sesi);
      const akhir = { ...sesi.akhir };
      if (r() < 0.4) {
        A.urungkan(sesi);
        assert.deepEqual(keadaan(sesi), sebelum, `benih ${benih} ${x.nama}`);
        assert.deepEqual(sesi.akhir, akhir, 'nomor tidak turun');
        x.fn(sesi);
        if (x.nama !== 'ambil') assert.deepEqual(keadaan(sesi), sesudah, `benih ${benih} ulangi ${x.nama}`);
      }
      jejak.push(sebelum);
      const semua = sesi.tiket.map(A.idTiket);
      assert.equal(new Set(semua).size, semua.length);
      assert.ok(sesi.tiket.filter((t) => A.status(t) === 'layani').length <= 1);
    }
    for (let i = 0; i < A.MAKS_URUNG && sesi.urung.length; i++) {
      A.urungkan(sesi);
      assert.deepEqual(keadaan(sesi), jejak.pop(), `benih ${benih} mundur ${i}`);
    }
  }
});

test('acak: panjang antrean dan jumlah datang per 15 menit sama dengan pemutaran ulang lugu', () => {
  for (let benih = 1; benih <= 300; benih++) {
    const r = acak(benih);
    const s = setel({ layanan: LAYANAN });
    const sesi = sesiIsi('', s);
    const potret = []; // [waktu, id yang menunggu, semua status]
    let w = T0 + r.int(0, 900) * 1000;
    for (let i = 0; i < 90; i++) {
      w += r() < 0.1 ? 900000 - (w % 900000) : r.int(1, 400) * 1000; // sesekali tepat di batas
      try { langkah(r, sesi, s, w); } catch (e) { if (e.message.includes('bolak-balik')) continue; throw e; }
      potret.push([w, A.menunggu(sesi).length, new Map(sesi.tiket.map((t) => [A.idTiket(t), [A.status(t), t.j[0][0]]]))]);
    }
    const sampai = w + 1000;
    const { baris } = potongan(sesi.tiket, sampai);
    const akhirPeta = potret.at(-1)[2];
    for (const b of baris) {
      const T = b.berjalan ? sampai : b.sampai;
      const x = potret.filter((p) => p[0] <= T).at(-1);
      assert.equal(b.antre, x ? x[1] : 0, `benih ${benih} antre`);
      const datang = [...akhirPeta.values()].filter(([st, a]) => st !== 'batal' && a > b.dari && a <= b.sampai).length;
      assert.equal(b.datang, datang, `benih ${benih} datang`);
    }
    assert.equal(baris.reduce((a, b) => a + b.datang, 0), [...akhirPeta.values()].filter(([st]) => st !== 'batal').length);
  }
});

test('acak: kebutuhan petugas sama dengan hitungan lugu', () => {
  const r = acak(9);
  for (let i = 0; i < 20000; i++) {
    const orang = r.int(0, 300);
    const lama10 = r.int(1, 600);
    const target = r.int(10, 100);
    let k = 0;
    // kapasitas k petugas dalam menit x 1000: k x 15 x target x 10
    while (k * 15 * target * 10 < orang * lama10 * 100) k++;
    assert.equal(butuh(orang, lama10, target), k, `${orang} ${lama10} ${target}`);
    const petugas = r.int(1, 8);
    let dilayani = 0;
    while (dilayani < orang && (dilayani + 1) * lama10 * 10 <= petugas * 15 * target) dilayani++;
    assert.equal(sisa(orang, petugas, lama10, target), orang - dilayani);
  }
});
