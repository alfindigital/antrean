// Laporan per 15 menit: dari catatan loket atau dari hitungan manual, plus kebutuhan petugas.
import { h, svg, button, actions, hint, section, table, field, numInput, textInput, select, download, cetak, dialog } from './ui.js';
import { app, hooks, ubah, aksi, zona, hariIni } from './ctx.js';
import { potongan, hitungPetugas, MAKS_SLOT } from './laporan.js';
import { lamaLayanan, lamaTunggu, median, MIN_DATA } from './kira.js';
import { bacaBulat, bacaLama, tulisLama10, csv } from './teks.js';
import { jamDari, tulisHari, tulisLama } from './waktu.js';
import { MAKS_BARIS_MANUAL, kunciSesi } from './skema.js';

const pilihan = { sumber: 'loket', hari: '', petugas: '1', target: '80', lama: '' };
const rentang = (a, b) => `${jamDari(a, zona())}-${jamDari(b, zona())}`;
const namaSesi = (s) => tulisHari(s.hari) + (s.ke > 1 ? `, sesi ${s.ke}` : '');
const kosong = (v) => (v === null || v === undefined ? 'tidak diisi' : String(v));

function grafik(judul, baris) {
  if (!baris.length) return null;
  const maks = Math.max(1, ...baris.map((b) => b.nilai ?? 0));
  const L = 36;
  const W = Math.max(320, baris.length * L);
  const H = 150;
  return h('figure', { class: 'grafik' }, h('figcaption', {}, judul),
    h('div', { class: 'grafik__geser', tabindex: '0', role: 'region', 'aria-label': judul },
      svg('svg', { viewBox: `0 0 ${W} ${H + 40}`, width: W, height: H + 40, role: 'img', 'aria-label': `${judul}. Angkanya ada di tabel.` },
        baris.map((b, i) => {
          const t = b.nilai === null ? 0 : Math.round((b.nilai / maks) * H);
          return svg('g', {},
            svg('rect', { x: i * L + 6, y: H + 18 - t, width: L - 12, height: t, class: 'batang' }),
            svg('text', { x: i * L + L / 2, y: H + 14 - t, class: 'angka' }, b.nilai === null ? '?' : String(b.nilai)),
            svg('text', { x: i * L + L / 2, y: H + 34, class: 'sumbu' }, b.label));
        }))));
}

const pengaturanHitung = (lamaData) => {
  const petugas = bacaBulat(pilihan.petugas, 1, 99);
  const target = bacaBulat(pilihan.target, 10, 100);
  const lama10 = pilihan.lama.trim() ? bacaLama(pilihan.lama) : lamaData;
  return { petugas, target, lama10 };
};

function formHitung(lamaData, n) {
  const isian = (kunci, label, note, attrs = {}) => {
    const el = numInput(pilihan[kunci], { id: `h-${kunci}`, onchange: () => { pilihan[kunci] = el.value; hooks.render(); }, ...attrs });
    return field(label, el, note);
  };
  return h('div', { class: 'isian3' },
    isian('petugas', 'Petugas yang ada', '1 sampai 99'),
    isian('target', 'Target kesibukan (%)', '10 sampai 100'),
    isian('lama', 'Lama layanan rata-rata (menit)', lamaData === null ? `${n ? `Data hari itu baru ${n}, belum cukup. ` : ''}Isi sendiri, mis. 4 atau 4,5.` : `Kosong = ${tulisLama10(lamaData)} dari ${n} data.`, { inputmode: 'decimal' }));
}

const RUMUS = 'Petugas yang dibutuhkan = (orang datang + antre di awal) dikali lama layanan rata-rata, dibagi (15 menit dikali target kesibukan), dibulatkan ke atas.';
const rumus = () => [hint(RUMUS), hint('"Sisa" = orang yang belum terlayani di akhir 15 menit itu kalau petugas yang ada bekerja sesibuk target. Ini hitungan kasar, bukan ramalan.')];

function masalah(p) {
  if (!p.petugas) return 'Jumlah petugas harus angka 1 sampai 99.';
  if (!p.target) return 'Target kesibukan harus angka 10 sampai 100.';
  if (!p.lama10) return pilihan.lama.trim() ? 'Lama layanan harus angka menit seperti 4 atau 4,5.' : 'Isi lama layanan rata-rata untuk menghitung petugas.';
  return '';
}

function susunPetugas(baris, awal, p, label) {
  if (masalah(p)) return { salah: masalah(p), rows: [] };
  const hasil = hitungPetugas(baris, awal, p);
  return {
    salah: '',
    rows: hasil.map((x, i) => [label(i), kosong(baris[i].datang), x.antreAwal === null ? 'tidak diketahui' : String(x.antreAwal),
      x.butuh === null ? 'tidak bisa dihitung' : x.butuh > p.petugas ? `${x.butuh}, kurang ${x.butuh - p.petugas}` : String(x.butuh),
      x.sisa === null ? 'tidak bisa dihitung' : String(x.sisa)]),
  };
}
const KEPALA_PETUGAS = ['Jam', 'Datang', 'Antre di awal', 'Butuh petugas', 'Sisa'];

function dariLoket() {
  const d = app.store.data;
  const semua = [d.sesi, ...d.riwayat].filter((s) => s.tiket.length);
  if (!semua.length) return [hint('Belum ada catatan loket. Ambil nomor di halaman Loket, atau pakai Hitungan manual.')];
  const s = semua.find((x) => kunciSesi(x) === pilihan.hari) || semua[0];
  const berjalan = s === d.sesi && (s.hari === hariIni() || s.lanjut === hariIni());
  const { baris, terpotong } = potongan(s.tiket, berjalan ? Date.now() : null);
  const layanan = lamaLayanan(s.tiket);
  const tunggu = lamaTunggu(s.tiket);
  const lamaData = layanan.length >= MIN_DATA ? Math.max(1, Math.round(layanan.reduce((a, b) => a + b, 0) / layanan.length / 6000)) : null;
  const p = pengaturanHitung(lamaData);
  const label = (i) => rentang(baris[i].dari, baris[i].sampai) + (baris[i].berjalan ? ' (berjalan)' : '');
  const ahli = susunPetugas(baris.map((b) => ({ datang: b.datang, antre: b.antre })), baris[0].antreAwal, p, label);
  const datang = s.tiket.filter((t) => t.j[t.j.length - 1][1] !== 'x').length;
  const dilayani = s.tiket.filter((t) => t.j[t.j.length - 1][1] === 's').length;
  const ringkas = h('dl', { class: 'jumlah' }, [
    ['Datang', String(datang)], ['Selesai dilayani', String(dilayani)],
    ['Lama tunggu median', tunggu.length ? tulisLama(median(tunggu)) : 'belum ada data'],
    ['Lama tunggu terlama', tunggu.length ? tulisLama(Math.max(...tunggu)) : 'belum ada data'],
  ].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
  const rows = baris.map((b, i) => [label(i), String(b.datang), String(b.layani), String(b.antre)]);
  const kepala = ['Jam', 'Datang', 'Selesai', 'Antre di akhir'];
  const judul = `${d.setel.tempat || 'Antrean'}, ${namaSesi(s)}`;
  const grafikAntre = () => grafik('Panjang antrean di akhir tiap 15 menit', baris.map((b) => ({ label: jamDari(b.sampai, zona()), nilai: b.antre })));
  return [
    semua.length > 1 ? field('Hari', (() => {
      const el = select(kunciSesi(s), semua.map((x) => [kunciSesi(x), namaSesi(x)]), { onchange: () => { pilihan.hari = el.value; hooks.render(); } });
      return el;
    })()) : h('p', {}, namaSesi(s)),
    ringkas,
    terpotong ? h('p', { class: 'note' }, `Rentangnya lebih dari ${MAKS_SLOT} potongan. Hanya ${MAKS_SLOT} pertama yang ditampilkan.`) : null,
    section('Per 15 menit', grafikAntre(), table('Catatan loket per 15 menit', kepala, rows),
      hint('Antre di akhir = sudah ambil nomor sampai jam itu, belum dipanggil, dan belum dibatalkan pada jam itu. Nomor batal tidak dihitung sebagai datang.')),
    section('Kebutuhan petugas', formHitung(lamaData, layanan.length),
      ahli.salah ? h('p', { class: 'field-msg', role: 'alert' }, ahli.salah) : table(`Dengan ${p.petugas} petugas`, KEPALA_PETUGAS, ahli.rows), rumus()),
    actions(
      button('Cetak A4', () => cetak('a4', h('h1', {}, judul), app.contoh ? h('p', {}, 'DATA CONTOH, semuanya karangan.') : null, ringkas.cloneNode(true), grafikAntre(), table('Catatan loket per 15 menit', kepala, rows),
        ahli.salah ? null : [table(`Kebutuhan petugas, ada ${p.petugas}, lama ${tulisLama10(p.lama10)} menit, target ${p.target}%`, KEPALA_PETUGAS, ahli.rows), rumus()]), 'btn--primary', { id: 'cetak-a4' }),
      button('Unduh CSV', () => download(`antrean-laporan-${s.hari}.csv`, csv([
        ['Tempat', d.setel.tempat], ['Loket', d.setel.loket], ['Tanggal', s.hari], [],
        ['Jam', 'Datang', 'Selesai', 'Antre di akhir'], ...rows,
        ...(ahli.salah ? [] : [[], KEPALA_PETUGAS, ...ahli.rows]),
      ]), 'text/csv;charset=utf-8'), '', { id: 'unduh-csv' })),
  ];
}

const tambahMenit = (hhmm, m) => {
  const [j, n] = hhmm.split(':').map(Number);
  const t = (j * 60 + n + m) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}.${String(t % 60).padStart(2, '0')}`;
};

// Isian kosong = tidak diisi (bukan 0). Isian salah ditolak dan isian lama dipertahankan.
function isianManual(nilai, label, id, simpan) {
  const el = numInput(nilai === null ? '' : String(nilai), { id, 'aria-label': label, onchange: () => {
    const v = el.value.trim() === '' ? null : bacaBulat(el.value, 0, 9999);
    if (el.value.trim() !== '' && v === null) { el.setAttribute('aria-invalid', 'true'); hooks.kabar(`${label}: isi angka 0 sampai 9999. Isian ini belum disimpan.`); return; }
    el.removeAttribute('aria-invalid');
    // Gambar ulang sesudah fokus pindah supaya ketikan berikutnya tidak hilang.
    setTimeout(() => aksi(() => ubah((d) => simpan(d.manual, v))), 0);
  } });
  return el;
}

function manual() {
  const m = app.store.data.manual;
  const label = (i) => `${tambahMenit(m.mulai, i * 15)}-${tambahMenit(m.mulai, i * 15 + 15)}`;
  const mulai = textInput(m.mulai, { type: 'time', id: 'mulai', onchange: () => aksi(() => ubah((d) => {
    if (!mulai.value) throw new Error('Isi jam mulai.');
    d.manual.mulai = mulai.value;
  })) });
  const p = pengaturanHitung(null);
  const ahli = susunPetugas(m.baris, m.awal, p, label);
  const tanpaData = !m.baris.length;
  return [
    hint('Isi dari pengamatan langsung atau dari rekaman yang kamu hitung dengan mata.'),
    hint('Tidak ada unggah video atau kamera, karena wajah orang yang antre adalah data pribadi yang tidak perlu untuk menghitung jumlah.'),
    field('Jam mulai', mulai),
    field('Antrean saat mulai', isianManual(m.awal, 'Antrean saat mulai', 'awal', (x, v) => { x.awal = v; })),
    h('ol', { class: 'daftar' }, m.baris.map((b, i) => h('li', { class: 'manual' },
      h('strong', {}, label(i)),
      h('label', {}, 'Datang', isianManual(b.datang, `Jumlah datang ${label(i)}`, `d${i}`, (x, v) => { x.baris[i].datang = v; })),
      h('label', {}, 'Antre di akhir', isianManual(b.antre, `Panjang antrean ${label(i)}`, `a${i}`, (x, v) => { x.baris[i].antre = v; }))))),
    actions(
      button('Tambah 15 menit', () => aksi(() => ubah((d) => {
        if (d.manual.baris.length >= MAKS_BARIS_MANUAL) throw new Error(`Paling banyak ${MAKS_BARIS_MANUAL} potongan (24 jam).`);
        d.manual.baris.push({ datang: null, antre: null });
      })), 'btn--primary', { id: 'tambah-slot' }),
      button('Hapus baris terakhir', () => aksi(() => ubah((d) => { d.manual.baris.pop(); })), '', { disabled: tanpaData }),
      button('Kosongkan', () => dialog('Kosongkan hitungan manual?', h('p', {}, 'Semua baris hitungan manual dibuang. Catatan loket tidak tersentuh.'),
        [['Kosongkan', () => aksi(() => ubah((d) => { d.manual.baris = []; d.manual.awal = 0; })), 'btn--danger']]), '', { disabled: tanpaData })),
    tanpaData ? null : section('Kebutuhan petugas', formHitung(null, 0),
      ahli.salah ? h('p', { class: 'field-msg', role: 'alert' }, ahli.salah) : table(`Dengan ${p.petugas} petugas`, KEPALA_PETUGAS, ahli.rows),
      rumus(),
      grafik('Panjang antrean yang diamati', m.baris.map((b, i) => ({ label: tambahMenit(m.mulai, i * 15 + 15), nilai: b.antre }))),
      actions(
        button('Cetak A4', () => cetak('a4', h('h1', {}, `${app.store.data.setel.tempat || 'Antrean'}, hitungan manual`),
          grafik('Panjang antrean yang diamati', m.baris.map((b, i) => ({ label: tambahMenit(m.mulai, i * 15 + 15), nilai: b.antre }))),
          table('Pengamatan', ['Jam', 'Datang', 'Antre di akhir'], m.baris.map((b, i) => [label(i), kosong(b.datang), kosong(b.antre)])),
          ahli.salah ? null : [table(`Kebutuhan petugas, ada ${p.petugas}, lama ${tulisLama10(p.lama10)} menit, target ${p.target}%`, KEPALA_PETUGAS, ahli.rows), rumus()]), 'btn--primary'),
        button('Unduh CSV', () => download('antrean-hitungan-manual.csv', csv([
          ['Jam', 'Datang', 'Antre di akhir'], ...m.baris.map((b, i) => [label(i), b.datang ?? '', b.antre ?? '']),
          ...(ahli.salah ? [] : [[], KEPALA_PETUGAS, ...ahli.rows]),
        ]), 'text/csv;charset=utf-8')))),
  ];
}

export function viewLaporan() {
  return [
    h('header', { class: 'kepala' }, h('div', {}, h('h1', {}, 'Laporan 15 menit'), h('p', {}, 'Datang, antrean, dan petugas'))),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Sumber angka' }, [['loket', 'Catatan loket'], ['manual', 'Hitungan manual']].map(([v, label]) =>
      button(label, () => { pilihan.sumber = v; hooks.render(); }, 'btn--small chip', { id: `sumber-${v}`, 'aria-pressed': String(pilihan.sumber === v) }))),
    ...(pilihan.sumber === 'manual' ? manual() : dariLoket()),
  ];
}
