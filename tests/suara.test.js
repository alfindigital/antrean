// Pengeras suara dengan browser tiruan: pilihan suara, tidak bertumpuk, status jujur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pilihSuara, buatPengeras } from '../js/suara.js';

const v = (lang, localService, name = lang) => ({ lang, localService, name });

test('hanya suara Indonesia lokal yang dipakai kecuali diizinkan', () => {
  assert.equal(pilihSuara([v('en-US', true), v('id-ID', false, 'D'), v('id_ID', true, 'L')], false).suara.name, 'L');
  assert.equal(pilihSuara([v('id-ID', false)], false).suara, null);
  assert.equal(pilihSuara([v('id-ID', false)], true).daring, true);
  assert.equal(pilihSuara([v('id-ID', undefined)], false).suara, null); // tidak pasti lokal = dianggap daring
  assert.match(pilihSuara([v('en-US', true)], true).ket, /Tidak ada suara/);
});

function tiruan(suara) {
  const timer = [];
  const win = {
    diucapkan: [], bel: 0,
    setTimeout: (f, ms) => { timer.push({ f, ms, id: timer.length + 1 }); return timer.length; },
    clearTimeout: (id) => { const t = timer[id - 1]; if (t) t.f = null; },
    jalankan(batas) { for (let i = 0; i < timer.length; i++) if (timer[i].f && timer[i].ms < batas) { const f = timer[i].f; timer[i].f = null; f(); } },
    AudioContext: class {
      constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
      resume() { return Promise.resolve(); }
      createOscillator() { win.bel++; return { frequency: {}, connect: (g) => g, start() {}, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    },
    speechSynthesis: { getVoices: () => suara, speak: (u) => win.diucapkan.push(u), addEventListener() {} },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
  return win;
}

test('panggilan beruntun tidak bertumpuk: yang menunggu hanya yang terbaru', async () => {
  const win = tiruan([v('id-ID', true)]);
  const p = buatPengeras(win);
  p.bunyikan('belum dinyalakan');
  assert.equal(win.diucapkan.length, 0);
  await p.nyalakan('uji');
  assert.equal(p.keadaan, 'nyala');
  p.bunyikan('satu'); p.bunyikan('dua'); p.bunyikan('tiga');
  win.jalankan(5000);
  assert.deepEqual(win.diucapkan.map((u) => u.text), ['uji']);
  win.diucapkan[0].onend();
  win.jalankan(5000);
  assert.deepEqual(win.diucapkan.map((u) => u.text), ['uji', 'tiga']);
});
test('tanpa suara lokal hanya bel; ucapan gagal dilaporkan', async () => {
  const daring = tiruan([v('id-ID', false)]);
  const p = buatPengeras(daring);
  await p.nyalakan('uji');
  daring.jalankan(5000);
  assert.equal(daring.diucapkan.length, 0);
  assert.equal(daring.bel, 2);
  assert.match(p.ket, /hanya bel/i);
  const win = tiruan([v('id-ID', true)]);
  const q = buatPengeras(win);
  await q.nyalakan('uji');
  win.jalankan(5000);
  win.diucapkan[0].onerror();
  assert.equal(q.keadaan, 'gagal');
});
test('audio tertahan atau tidak ada: status gagal, bukan nyala', async () => {
  const win = tiruan([]);
  win.AudioContext = undefined;
  const p = buatPengeras(win);
  await p.nyalakan('uji');
  assert.equal(p.keadaan, 'gagal');
});
