// Kerangka aplikasi petugas: rute, spanduk, pintasan, mulai.
import { h, fill, button, link, bersihkanCetak } from './ui.js';
import { app, hooks, buka, tema, aksi, tutupContoh, langkah, hariIni, sambungSaluran, ketukTitik } from './ctx.js';
import { MODE, TEMA } from './skema.js';
import { gantiHari } from './antrean.js';
import { viewLoket, barPanggil, segarkanSuara, panggil, panggilUlang, tidakHadir, selesai, urungkan, ambilKe } from './view-loket.js';
import { viewMakan } from './view-makan.js';
import { viewLaporan } from './view-laporan.js';
import { viewAtur } from './view-atur.js';

const main = document.getElementById('main');
const banners = document.getElementById('banners');
const kabar = document.getElementById('kabar');
const bar = document.getElementById('bar');
const ROUTES = { '': viewLoket, makan: viewMakan, laporan: viewLaporan, atur: viewAtur };
const nama = () => location.hash.replace(/^#\/?/, '');

let currentHash = null;
let tertunda = false;

function render() {
  const hash = location.hash;
  const name = nama();
  const view = Object.hasOwn(ROUTES, name) ? ROUTES[name] : null;
  for (const a of document.querySelectorAll('[data-tab]')) {
    if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const first = currentHash === null;
  const moved = currentHash !== hash;
  currentHash = hash;
  if (moved) kabar.textContent = '';
  const y = window.scrollY;
  const focused = document.activeElement?.id;
  bersihkanCetak();
  let content;
  let bawah = null;
  try {
    if (app.store.rusakTotal && name !== 'atur') content = [h('h1', {}, 'Data rusak'), h('p', {}, 'Isi yang tersimpan tidak terbaca. Aplikasi tidak akan menimpanya. Buka Atur untuk mengunduh isinya.'), link('Buka Atur', '#/atur', 'btn--primary')];
    else {
      content = view ? view() : [h('h1', {}, 'Halaman tidak ada'), link('Ke Loket', '#/', 'btn--primary')];
      if (name === '') bawah = barPanggil();
    }
  } catch (err) {
    console.warn(err);
    content = [h('h1', {}, 'Halaman ini gagal ditampilkan'), h('p', {}, 'Datamu tidak diubah. Unduh cadangan di Atur.'), link('Buka Atur', '#/atur', 'btn--primary')];
  }
  fill(main, content);
  fill(bar, bawah);
  document.body.classList.toggle('ada-bar', Boolean(bawah));
  renderBanners();
  window.scrollTo(0, moved ? 0 : y);
  if (moved && !first) main.focus({ preventScroll: true });
  else if (!moved && focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function muatBaru() {
  tertunda = false;
  buka();
  render();
}

function renderBanners() {
  const list = [];
  const banner = (text, cls, ...extra) => list.push(h('div', { class: 'banner ' + cls, role: cls.includes('bad') ? 'alert' : null }, h('span', {}, text), ...extra));
  if (app.contoh) {
    banner('DATA CONTOH, semuanya karangan.', 'banner--contoh',
      button('Keluar dari contoh', () => aksi(() => { tutupContoh(); location.hash = '#/'; render(); }), 'btn--small', { id: 'keluar-contoh' }));
  }
  if (tertunda) banner('Data berubah di jendela lain.', 'banner--bad', button('Muat data terbaru', () => { document.getElementById('dlg').close(); muatBaru(); }, 'btn--small'));
  if (app.store.data.rusak.length) banner(`${app.store.data.rusak.length} catatan rusak tidak ikut dihitung. Isinya tetap disimpan.`, 'banner--bad', link('Lihat di Atur', '#/atur', 'btn--small'));
  fill(banners, list);
}

const sedangNgetik = () => document.getElementById('dlg').open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

function dariJendelaLain(e) {
  if (e.key === TEMA) { tema.apply(); return; }
  if (e.key !== null && e.key !== MODE && !app.store.basi()) return;
  if (sedangNgetik()) { tertunda = true; renderBanners(); } else muatBaru();
}

// Hari berganti saat aplikasi terbuka: ganti sendiri kalau semua sudah selesai, atau tanya.
let hariTampil = '';
function cekHari() {
  segarkanSuara();
  const hari = hariIni();
  if (app.store.rusakTotal || sedangNgetik()) return;
  const perlu = gantiHari(app.store.data.sesi, hari);
  const s = app.store.data.sesi;
  if (perlu === 'mulai' && (s.tiket.length || s.makan.length || Object.keys(s.akhir).length)) {
    try { app.baru = ''; langkah(() => {}); } catch (err) { if (hari !== hariTampil) { console.warn(err); kabar.textContent = err.message; } }
  } else if (hariTampil && hari !== hariTampil) render();
  hariTampil = hari;
}

const PINTAS = { n: panggil, u: panggilUlang, h: tidakHadir, s: selesai, z: urungkan };
function tombol(e) {
  // Enter yang ditahan di tombol akan mengetuk berulang dan melompati orang.
  if (e.repeat && e.target.closest?.('button')) { e.preventDefault(); return; }
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || nama() !== '' || sedangNgetik() || app.store.rusakTotal) return;
  const angka = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  const fn = angka ? () => ambilKe(Number(angka[1]) - 1, e.shiftKey) : PINTAS[e.key.toLowerCase()];
  if (!fn) return;
  e.preventDefault();
  fn();
}

// Ketukan dobel di Loket, Jam makan, atau dialog tidak boleh mengenai tombol lain yang bergeser ke bawah jari.
function saringKetukan(e) {
  const tombolnya = e.target.closest?.('button');
  if (!tombolnya || e.detail === 0) return; // detail 0 = keyboard atau pembaca layar
  if (!['', 'makan'].includes(nama()) && !document.getElementById('dlg').open) return;
  if (ketukTitik(e.clientX, e.clientY, tombolnya.id || tombolnya.getAttribute('aria-label') || tombolnya.textContent)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

function mulai() {
  tema.apply();
  document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  try {
    window.localStorage.getItem(MODE);
    buka();
  } catch (err) {
    console.warn(err);
    fill(main, h('h1', {}, 'Penyimpanan diblokir'), h('p', {}, 'Browser ini tidak mengizinkan aplikasi menyimpan data. Jangan pakai mode samaran atau blokir data situs, lalu muat ulang.'));
    return;
  }
  hooks.render = render;
  hooks.kabar = (t) => { kabar.textContent = t; };
  sambungSaluran();
  window.addEventListener('hashchange', () => {
    document.getElementById('dlg').close();
    if (app.store.basi()) muatBaru(); else render();
  });
  window.addEventListener('afterprint', bersihkanCetak);
  window.addEventListener('storage', dariJendelaLain);
  document.addEventListener('keydown', tombol);
  document.addEventListener('click', saringKetukan, true);
  // Tombol asal dialog bisa sudah hilang sesudah digambar ulang. Fokus jangan jatuh ke luar halaman.
  // Saat dialog ditutup, fokus bisa masih tercatat di tombol dialog yang sudah tidak tampak.
  const dlg = document.getElementById('dlg');
  dlg.addEventListener('close', () => {
    const kini = document.activeElement;
    if (!dlg.open && (kini === document.body || dlg.contains(kini))) main.focus({ preventScroll: true });
  });
  cekHari();
  render();
  setInterval(cekHari, 1000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* mode offline itu bonus */ });
  }
}
mulai();
