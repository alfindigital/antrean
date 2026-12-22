// Data contoh: satu pagi karangan yang berakhir "sekarang". Disimpan terpisah dari data asli.
import { sesiBaru, ambil, panggil, tidakHadir } from './antrean.js';
import { pesanBaru, tandai } from './makan.js';
import { dataKosong } from './skema.js';
import { hariDari } from './waktu.js';

export function isiContoh(kini, zona) {
  const d = dataKosong();
  d.setel = { ...d.setel, tempat: 'Klinik Contoh', loket: 'Loket 1', layanan: [{ k: 'A', nama: 'Periksa' }, { k: 'B', nama: 'Ambil obat' }], zona };
  const s = sesiBaru(hariDari(kini, zona));
  const awal = kini - 100 * 60000;
  const menit = (m) => awal + Math.round(m * 60000);
  let datang = 0;
  let layan = 1;
  for (let i = 0; i < 24; i++) {
    while (layan < datang) {
      if (s.tiket.some((t) => t.j[t.j.length - 1][1] === 'a')) panggil(s, d.setel, '', menit(layan));
      layan += [3, 4, 5, 5, 6][i % 5];
      if (i === 9) tidakHadir(s, menit(layan - 1));
    }
    ambil(s, d.setel, i % 3 === 2 ? 'B' : 'A', i % 7 === 3, menit(datang));
    datang += [2, 3, 6, 1, 2][i % 5];
  }
  // Terus melayani sampai mendekati sekarang, sisakan beberapa yang menunggu.
  while (layan < 96 && s.tiket.filter((t) => t.j[t.j.length - 1][1] === 'a').length > 5) {
    panggil(s, d.setel, '', menit(layan));
    layan += 4;
  }
  for (let i = 0; i < 6; i++) {
    const m = pesanBaru(s, menit(60 + i * 4));
    if (i < 5) tandai(s, m.n, 1, menit(62 + i * 4));
    if (i < 4) tandai(s, m.n, 2, menit(71 + i * 4));
    if (i < 3) tandai(s, m.n, 3, menit(72 + i * 4));
  }
  s.urung = [];
  s.urungMakan = [];
  d.sesi = s;
  return d;
}
