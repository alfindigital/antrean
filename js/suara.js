// Bel buatan WebAudio lalu ucapan. Antre sendiri: yang sedang bunyi diselesaikan, yang menunggu hanya yang terbaru.
export function pilihSuara(daftar, bolehDaring) {
  const indo = daftar.filter((v) => /^(id|in)([-_]|$)/i.test(v.lang));
  const lokal = indo.find((v) => v.localService === true);
  if (lokal) return { suara: lokal, daring: false, ket: `Suara Indonesia di perangkat ini: ${lokal.name}.` };
  if (indo.length) {
    return bolehDaring
      ? { suara: indo[0], daring: true, ket: `Suara daring: ${indo[0].name}. Teks panggilan bisa dikirim ke penyedia browser.` }
      : { suara: null, daring: false, ket: 'Hanya ada suara Indonesia daring, belum diizinkan. Jadi hanya bel.' };
  }
  return { suara: null, daring: false, ket: 'Tidak ada suara bahasa Indonesia di browser ini. Jadi hanya bel.' };
}

export function buatPengeras(win, ubahStatus = () => {}) {
  const p = { keadaan: 'belum', ket: '', ctx: null, sibuk: false, antre: null, bolehDaring: false };
  const synth = () => win.speechSynthesis;
  synth()?.getVoices(); // daftar suara dimuat belakangan, jadi diminta sejak awal
  const daftar = () => synth()?.getVoices() || [];
  const set = (keadaan, ket) => { p.keadaan = keadaan; p.ket = ket; ubahStatus(); };

  function bel() {
    const c = p.ctx;
    const t = c.currentTime + 0.02;
    for (const [i, hz] of [[0, 880], [1, 659]]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t + i * 0.32);
      g.gain.exponentialRampToValueAtTime(0.5, t + i * 0.32 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.32 + 0.55);
      o.connect(g).connect(c.destination);
      o.start(t + i * 0.32);
      o.stop(t + i * 0.32 + 0.6);
    }
    return 950;
  }

  function lanjut() {
    if (p.sibuk || p.antre === null) return;
    const teks = p.antre;
    p.antre = null;
    p.sibuk = true;
    let beres = false;
    let penjaga = 0;
    const usai = () => {
      if (beres) return;
      beres = true;
      win.clearTimeout(penjaga);
      p.sibuk = false;
      lanjut();
    };
    let jeda;
    try { jeda = bel(); } catch { set('gagal', 'Bel gagal dibunyikan.'); usai(); return; }
    win.setTimeout(() => {
      const pilih = synth() ? pilihSuara(daftar(), p.bolehDaring) : { suara: null, ket: 'Browser ini tidak bisa mengucapkan teks. Jadi hanya bel.' };
      if (p.keadaan !== 'gagal' && pilih.ket !== p.ket) set(p.keadaan, pilih.ket);
      if (!pilih.suara) { usai(); return; }
      const u = new win.SpeechSynthesisUtterance(teks);
      u.voice = pilih.suara;
      u.lang = pilih.suara.lang;
      u.rate = 0.9;
      u.onend = usai;
      u.onerror = () => { set('gagal', 'Ucapan gagal. Ketuk Nyalakan suara lagi.'); usai(); };
      // Sebagian browser tidak pernah mengabarkan selesai.
      penjaga = win.setTimeout(usai, 15000);
      try { synth().speak(u); } catch { u.onerror(); }
    }, jeda);
  }

  // Harus dipanggil dari ketukan pengguna.
  p.nyalakan = async (teks) => {
    try {
      const Ctx = win.AudioContext || win.webkitAudioContext;
      if (!Ctx) throw new Error('tanpa WebAudio');
      p.ctx ||= new Ctx();
      await Promise.race([p.ctx.resume(), new Promise((r) => win.setTimeout(r, 1500))]);
      if (p.ctx.state !== 'running') throw new Error('audio tertahan');
    } catch {
      set('gagal', 'Suara tidak bisa dinyalakan di browser ini.');
      return;
    }
    set('nyala', synth() ? pilihSuara(daftar(), p.bolehDaring).ket : 'Browser ini tidak bisa mengucapkan teks. Jadi hanya bel.');
    p.bunyikan(teks);
  };
  p.bunyikan = (teks) => {
    if (p.keadaan === 'belum' || !p.ctx) return;
    p.antre = teks;
    lanjut();
  };
  synth()?.addEventListener?.('voiceschanged', () => { if (p.keadaan === 'nyala') set('nyala', pilihSuara(daftar(), p.bolehDaring).ket); });
  return p;
}
