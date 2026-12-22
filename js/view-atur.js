// Pengaturan, cadangan, riwayat, dan mode contoh.
import { h, button, actions, hint, section, field, textInput, numInput, select, centang, pilihan, dialog, beriTahu, download } from './ui.js';
import { app, hooks, ubah, aksi, kirim, mulaiContoh, tutupContoh, tema, hariIni, zona } from './ctx.js';
import { rapikan, bacaBulat } from './teks.js';
import { HURUF } from './antrean.js';
import { PANJANG, MAKS_HARI } from './skema.js';
import { bacaCadangan, MAKS_CADANGAN, terlama, buangTerlama, gabungDraf, PERINGATAN } from './store.js';
import { namaZona, zonaHp, tulisHari } from './waktu.js';

export const BUKAN_MEDIS = 'Aplikasi ini bukan rekam medis dan bukan alat triase gawat darurat. Keadaan darurat langsung ditangani, jangan menunggu nomor.';
export const SATU_PERANGKAT = 'Hanya jalan di satu perangkat. Layar panggilan harus jendela kedua di perangkat ini (mis. TV lewat HDMI). Tidak bisa dipakai antar HP atau antar komputer, dan pengunjung tidak bisa melihat antrean dari HP-nya.';

// Isian yang belum disimpan. Halaman digambar ulang tiap ada perubahan lain, jadi ketikan disimpan di sini dulu.
// Data asli dan data contoh punya draf sendiri. dasar = pengaturan saat mulai mengetik.
const semuaDraf = { asli: null, contoh: null };
const mode = () => (app.contoh ? 'contoh' : 'asli');
const isianDari = (s) => ({ tempat: s.tempat, loket: s.loket, aturan: s.aturan, n: String(s.n), zona: String(s.zona ?? ''),
  ...Object.fromEntries(HURUF.map((k) => [`lay${k}`, s.layanan.find((l) => l.k === k)?.nama ?? ''])) });

function formUtama() {
  const asli = app.store.data.setel;
  const kini = isianDari(asli);
  const draf = semuaDraf[mode()];
  const s = draf ? gabungDraf(draf.dasar, draf.isi, kini) : kini;
  if (draf) semuaDraf[mode()] = { dasar: kini, isi: s };
  const tempat = textInput(s.tempat, { maxlength: PANJANG.tempat, id: 'tempat' });
  const loket = textInput(s.loket, { maxlength: PANJANG.loket, id: 'loket' });
  const layanan = HURUF.map((k) => textInput(s[`lay${k}`], { maxlength: PANJANG.layanan, id: `lay-${k}` }));
  const aturan = pilihan('aturan', s.aturan, [['selang', 'Selang-seling: 1 prioritas, lalu N biasa'], ['dulu', 'Prioritas selalu dulu']]);
  const n = numInput(s.n, { id: 'n' });
  const zonaEl = select(s.zona, [['', `Ikut perangkat (${namaZona(zonaHp())})`], ['420', 'WIB'], ['480', 'WITA'], ['540', 'WIT'],
    ...(asli.zona !== null && ![420, 480, 540].includes(asli.zona) ? [[String(asli.zona), namaZona(asli.zona)]] : [])], { id: 'zona' });
  const pesan = h('p', { class: 'field-msg', role: 'alert' });
  const belum = h('div', { class: 'note', id: 'belum-simpan' }, h('p', {}, 'Ada isian di atas yang belum disimpan.'),
    actions(button('Buang perubahan', () => { semuaDraf[mode()] = null; hooks.render(); }, 'btn--small', { id: 'buang-draf' })));
  belum.hidden = !draf;
  const rekam = () => {
    semuaDraf[mode()] = { dasar: kini, isi: { tempat: tempat.value, loket: loket.value, aturan: aturan.nilai(), n: n.value, zona: zonaEl.value,
      ...Object.fromEntries(HURUF.map((k, i) => [`lay${k}`, layanan[i].value])) } };
    belum.hidden = false;
  };
  return h('form', { novalidate: true, oninput: rekam, onsubmit: (e) => {
    e.preventDefault();
    pesan.textContent = '';
    const simpanan = semuaDraf[mode()];
    try {
      const jumlah = bacaBulat(n.value, 1, 9);
      if (jumlah === null) throw new Error('N harus angka 1 sampai 9.');
      const daftar = HURUF.map((k, i) => ({ k, nama: rapikan(layanan[i].value) })).filter((l) => l.nama);
      if (!daftar.length) throw new Error('Isi minimal satu layanan.');
      if (!rapikan(loket.value)) throw new Error('Nama loket harus diisi.');
      semuaDraf[mode()] = null;
      ubah((d) => Object.assign(d.setel, { tempat: rapikan(tempat.value), loket: rapikan(loket.value), layanan: daftar, aturan: aturan.nilai(), n: jumlah, zona: zonaEl.value === '' ? null : Number(zonaEl.value) }));
      hooks.kabar('Pengaturan disimpan.');
    } catch (err) { semuaDraf[mode()] = simpanan; pesan.textContent = err.message; }
  } },
    section('Tempat', field('Nama tempat (di layar dan struk)', tempat), field('Nama loket', loket, 'Diucapkan: "silakan ke ...". Contoh: Loket 1, Kasir.')),
    section('Layanan', hint('Isi 1 sampai 4. Huruf tetap milik barisnya. Kosongkan untuk tidak dipakai.'),
      HURUF.map((k, i) => field(`Layanan ${k}`, layanan[i]))),
    section('Aturan prioritas', aturan.el, field('N, jumlah biasa di antara dua prioritas', n),
      h('p', { class: 'note' }, 'Selang-seling: kalau dua golongan sama-sama menunggu, yang pertama dipanggil prioritas, lalu N biasa, lalu prioritas lagi. Yang biasa tidak menunggu selamanya. Kalau hanya satu golongan yang ada, dia yang dipanggil. Nomor "Taruh di depan" selalu lebih dulu. Tiap saringan layanan punya giliran sendiri.'),
      h('p', { class: 'note' }, 'Prioritas selalu dulu: selama ada prioritas menunggu, yang biasa belum dipanggil.')),
    section('Jam tempat', field('Zona waktu', zonaEl)),
    belum, pesan,
    actions(h('button', { type: 'submit', class: 'btn btn--primary btn--besar', id: 'simpan' }, 'Simpan pengaturan')));
}

function bagianSuara() {
  const s = app.store.data.setel;
  const atur = (kunci, v) => aksi(() => ubah((d) => { d.setel[kunci] = v; }));
  const dari = select(s.suaraDi, [['petugas', 'Jendela petugas (halaman ini)'], ['layar', 'Jendela Layar']], { id: 'suara-di', onchange: () => atur('suaraDi', dari.value) });
  const [satu, satuEl] = centang('Baca nomor per angka ("nol satu dua")', s.satuSatu, { id: 'satu', onchange: () => atur('satuSatu', satu.checked) });
  const [daring, daringEl] = centang('Boleh pakai suara daring kalau tidak ada suara Indonesia di perangkat', s.daring, { id: 'daring', onchange: () => atur('daring', daring.checked) });
  return section('Suara', field('Suara keluar dari', dari, 'Hanya satu jendela supaya tidak dobel. Ketuk "Nyalakan suara" di jendela itu setiap kali dibuka.'), satuEl, daringEl,
    hint('Suara daring diproses di internet: teks panggilan (nomor, huruf, dan nama loket) bisa dikirim ke penyedia browser.'));
}

function pulihkan(file) {
  if (!file) return;
  if (file.size > MAKS_CADANGAN) { beriTahu('Tidak dipulihkan', 'Berkas terlalu besar.'); return; }
  file.text().then((teks) => {
    const x = bacaCadangan(teks);
    if (x.galat) { beriTahu('Tidak dipulihkan', x.galat); return; }
    dialog('Ganti data dengan cadangan ini?', [
      h('p', {}, `Dibuat ${x.dibuat || 'tanggal tidak tercatat'}. ${x.data.riwayat.length} hari lama, ${x.data.sesi.tiket.length} nomor di sesi berjalan.`),
      x.rusak ? h('p', { class: 'note' }, `${x.rusak} catatan rusak ikut disimpan tetapi tidak dihitung.`) : null,
      h('p', {}, app.contoh ? 'Yang diganti: data contoh.' : 'Data yang sekarang ada di perangkat ini akan diganti. Unduh cadangan dulu kalau masih perlu.'),
    ], [['Ganti data', () => aksi(() => { app.store.pulihkan(x.data); semuaDraf[mode()] = null; kirim('ubah'); hooks.render(); hooks.kabar('Cadangan dipulihkan.'); }), 'btn--danger']]);
  }).catch(() => beriTahu('Tidak dipulihkan', 'Berkas tidak bisa dibaca.'));
}

export const unduhCadangan = () => download(`antrean-cadangan-${hariIni()}.json`, app.store.cadangan(), 'application/json');

function bagianData() {
  const d = app.store.data;
  const file = h('input', { type: 'file', accept: '.json,application/json', id: 'pulih', onchange: () => { const f = file.files[0]; file.value = ''; pulihkan(f); } });
  const lama = d.riwayat.map((x) => x.hari).sort();
  const buang = Math.min(30, lama.length);
  return [
    section('Cadangan', hint('Data hanya ada di browser ini. Hapus data situs berarti hilang. Unduh cadangan secara berkala.'),
      app.store.rusakTotal ? null : actions(button('Unduh cadangan', unduhCadangan, 'btn--primary', { id: 'cadangan' })),
      field('Pulihkan dari berkas cadangan', file),
      d.rusak.length ? actions(button(`Unduh ${d.rusak.length} catatan rusak`, () => download(`antrean-rusak-${hariIni()}.json`, JSON.stringify(d.rusak, null, 2), 'application/json'), 'btn--small')) : null,
      app.store.rusakTotal ? [h('p', { class: 'problems' }, 'Isi tersimpan tidak terbaca dan tidak ditimpa.'), actions(
        button('Unduh isi mentahnya', () => download('antrean-mentah.txt', app.store.raw, 'text/plain')),
        button('Mulai dari kosong', () => dialog('Mulai dari kosong?', h('p', {}, 'Isi yang rusak disalin ke kunci lain di browser ini, lalu aplikasi mulai baru.'), [['Mulai baru', () => aksi(() => { app.store.mulaiBaru(); hooks.render(); }), 'btn--danger']])))] : null),
    section('Riwayat', h('p', {}, lama.length ? `${lama.length} dari ${MAKS_HARI} hari lama tersimpan, ${tulisHari(lama[0])} sampai ${tulisHari(lama[lama.length - 1])}.` : 'Belum ada hari lama.'),
      lama.length >= MAKS_HARI - PERINGATAN ? h('p', { class: 'note' }, `${lama.length >= MAKS_HARI ? 'Riwayat penuh.' : 'Riwayat hampir penuh.'} Kalau sudah ${MAKS_HARI} hari, tiap hari baru melepas catatan terlama, mulai dari ${tulisHari(terlama(d.riwayat).hari)}. Unduh cadangan kalau masih perlu.`) : null,
      lama.length ? actions(button(`Unduh cadangan lalu buang ${buang} hari terlama`, () => {
        unduhCadangan();
        dialog(`Buang ${buang} hari terlama?`, h('p', {}, 'Cadangan baru saja diunduh. Pastikan berkasnya ada di folder unduhan sebelum membuang.'),
          [['Berkas sudah ada, buang', () => aksi(() => { ubah((x) => { x.riwayat = buangTerlama(x.riwayat, buang); }); hooks.kabar('Hari lama dibuang.'); }), 'btn--danger']]);
      }, 'btn--small', { id: 'buang' })) : null),
  ];
}

export function viewAtur() {
  const temaEl = select(tema.get(), [['', 'Ikut perangkat'], ['terang', 'Terang'], ['gelap', 'Gelap']], { id: 'tema', onchange: () => tema.set(temaEl.value) });
  return [
    h('header', { class: 'kepala' }, h('div', {}, h('h1', {}, 'Atur'), h('p', {}, `Jam tempat ${namaZona(zona())}`))),
    h('div', { class: 'note' }, h('p', {}, SATU_PERANGKAT), h('p', {}, BUKAN_MEDIS)),
    app.store.rusakTotal ? null : [formUtama(), bagianSuara()],
    section('Tampilan', field('Tema', temaEl)),
    bagianData(),
    section('Contoh', hint('Data karangan untuk mencoba. Disimpan terpisah, data aslimu tidak tersentuh.'),
      actions(app.contoh
        ? button('Keluar dari contoh', () => aksi(() => { tutupContoh(); hooks.render(); }), '', { id: 'tutup-contoh' })
        : button('Coba dengan data contoh', () => aksi(() => { mulaiContoh(); location.hash = '#/'; hooks.render(); }), '', { id: 'contoh' }))),
  ];
}
