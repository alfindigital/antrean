// Angka Indonesia 0 sampai 999 dan kalimat panggilan.
const SATUAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];

export function terbilang(n) {
  if (!Number.isInteger(n) || n < 0 || n > 999) return String(n);
  if (n < 10) return SATUAN[n];
  if (n < 100) {
    if (n === 10) return 'sepuluh';
    if (n === 11) return 'sebelas';
    if (n < 20) return `${SATUAN[n - 10]} belas`;
    return `${SATUAN[Math.floor(n / 10)]} puluh${n % 10 ? ' ' + SATUAN[n % 10] : ''}`;
  }
  const r = Math.floor(n / 100);
  return `${r === 1 ? 'seratus' : SATUAN[r] + ' ratus'}${n % 100 ? ' ' + terbilang(n % 100) : ''}`;
}

// "012" menjadi "nol satu dua".
export const perAngka = (n) => Array.from(String(n).padStart(3, '0'), (c) => SATUAN[Number(c)]).join(' ');

export function kalimatPanggil(t, loket, satuSatu) {
  const angka = satuSatu ? perAngka(t.n) : terbilang(t.n);
  const tujuan = loket.replace(/\d+/g, (d) => (d.length <= 3 ? terbilang(Number(d)) : d)).toLowerCase();
  return `Nomor antrean, ${t.k}, ${angka}, silakan ke ${tujuan}`;
}
