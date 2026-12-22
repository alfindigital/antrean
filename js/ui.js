// Pembantu DOM. Semua teks masuk lewat textContent atau text node, tidak pernah lewat HTML.
const isi = (c) => c.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== '');
function pasang(el, attrs, children) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...isi(children));
  return el;
}
export const h = (tag, attrs, ...children) => pasang(document.createElement(tag), attrs, children);
export const svg = (tag, attrs, ...children) => pasang(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, children);
export const fill = (el, ...children) => el.replaceChildren(...isi(children));

export const button = (label, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...attrs }, label);
export const link = (label, href, cls = '') => h('a', { href, class: 'btn ' + cls }, label);
export const hint = (...c) => h('p', { class: 'hint' }, ...c);
export const actions = (...c) => h('div', { class: 'actions' }, ...c);
export const section = (title, ...c) => h('section', { class: 'block' }, title ? h('h2', {}, title) : null, ...c);

// Lipatan yang tetap terbuka atau tertutup sesudah halaman digambar ulang.
const lipatan = new Map();
export function fold(id, title, ...c) {
  const el = h('details', { open: lipatan.get(id) === true, class: 'fold' }, h('summary', { id }, title), h('div', {}, ...c));
  el.addEventListener('toggle', () => lipatan.set(id, el.open));
  return el;
}

let urut = 0;
export function field(label, input, note) {
  input.id ||= `f${(urut += 1)}`;
  if (note) input.setAttribute('aria-describedby', input.id + 'h');
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, note ? h('p', { class: 'hint', id: input.id + 'h' }, note) : null);
}
export const textInput = (value = '', attrs = {}) => h('input', { type: 'text', autocomplete: 'off', value: value ?? '', ...attrs });
export const numInput = (value, attrs = {}) => textInput(value, { inputmode: 'numeric', maxlength: '6', ...attrs });
export const select = (value, options, attrs = {}) => {
  const el = h('select', attrs, options.map(([v, label]) => h('option', { value: v }, label)));
  el.value = value;
  return el;
};
export function centang(label, checked, attrs = {}) {
  const input = h('input', { type: 'checkbox', checked, ...attrs });
  return [input, h('label', { class: 'centang' }, input, h('span', {}, label))];
}
export function pilihan(nama, value, options) {
  const inputs = options.map(([v]) => h('input', { type: 'radio', name: nama, value: v, checked: v === value }));
  return {
    el: h('div', {}, options.map(([, label], i) => h('label', { class: 'centang' }, inputs[i], h('span', {}, label)))),
    nilai: () => inputs.find((x) => x.checked)?.value,
  };
}

// Dialog. tombol: [label, aksi, kelas]. Aksi mengembalikan false kalau dialog harus tetap terbuka.
export function dialog(title, content, tombol = [], batal = 'Batal') {
  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  const pesan = h('p', { class: 'field-msg', role: 'alert' });
  fill(dlg, h('h2', {}, title), content, pesan, actions(
    button(batal, () => dlg.close()),
    tombol.map(([label, fn, cls]) => button(label, () => {
      pesan.textContent = '';
      try { if (fn() !== false) dlg.close(); } catch (err) { pesan.textContent = err.message; pesan.scrollIntoView({ block: 'nearest' }); }
    }, cls ?? 'btn--primary'))));
  dlg.showModal();
}
export const beriTahu = (title, teks) => dialog(title, h('p', {}, teks), [], 'Mengerti');

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const table = (caption, head, rows) => h('div', { class: 'tablewrap', tabindex: '0', role: 'region', 'aria-label': caption },
  h('table', {}, h('caption', {}, caption), h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, c)))))));

// Lembar cetak: isi disiapkan di #cetak, hanya itu yang ikut tercetak. jenis 'struk' = kertas 58 mm.
export function cetak(jenis, ...children) {
  fill(document.getElementById('cetak'), ...children);
  document.body.dataset.cetak = jenis;
  window.print();
}
export function bersihkanCetak() {
  fill(document.getElementById('cetak'));
  delete document.body.dataset.cetak;
}
