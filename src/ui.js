/** Potongan UI bersama untuk halaman Peta dan Dashboard. */
import { urlFoto } from './data.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const badge = (teks, warna = '#64748B') =>
  teks ? `<span class="badge" style="--c:${warna}">${esc(teks)}</span>` : '';

/** Perkiraan waktu jalan kaki (kecepatan ±4,5 km/jam = 75 m/menit). */
export function waktuTempuh(meter) {
  const menit = Math.max(1, Math.round(Number(meter) / 75));
  return `${menit} menit`;
}

/** "Nama A (12.3 m), Nama B (40 m)" dari view kelayakan -> daftar HTML. */
export function daftarHtml(teks) {
  if (!teks) return '<span class="muted">tidak ada</span>';
  return `<ul class="mini">${teks
    .split(/(?<= m\)),\s/)
    .map((x) => `<li>${esc(x.replace(/\(([\d.]+) m\)$/, (_, n) => `(${String(n).replace('.', ',')} m)`))}</li>`)
    .join('')}</ul>`;
}

/**
 * Galeri foto: foto pertama besar, sisanya thumbnail. Klik thumbnail = ganti foto besar,
 * klik foto besar = buka ukuran penuh di tab baru.
 * @param {{file:string, keterangan?:string}[]} daftar
 */
export function htmlFoto(daftar) {
  if (!daftar || !daftar.length) return '';
  const [utama] = daftar;
  const thumbs =
    daftar.length > 1
      ? `<div class="foto-thumbs">${daftar
          .map(
            (f, i) =>
              `<button type="button" class="${i === 0 ? 'aktif' : ''}" data-src="${esc(urlFoto(f.file))}" data-ket="${esc(f.keterangan || '')}">
                <img src="${esc(urlFoto(f.file))}" alt="" loading="lazy"></button>`,
          )
          .join('')}</div>`
      : '';
  return `<figure class="foto">
      <a href="${esc(urlFoto(utama.file))}" target="_blank" rel="noopener"><img src="${esc(urlFoto(utama.file))}" alt="${esc(utama.keterangan || 'Foto lokasi')}" loading="lazy"></a>
      ${utama.keterangan ? `<figcaption>${esc(utama.keterangan)}</figcaption>` : '<figcaption></figcaption>'}
      ${thumbs}
    </figure>`;
}

/** Pasang interaksi galeri di dalam elemen induk. */
export function pasangGaleri(root) {
  root.querySelectorAll('figure.foto').forEach((fig) => {
    const link = fig.querySelector('a');
    const img = link.querySelector('img');
    const cap = fig.querySelector('figcaption');
    img.addEventListener('error', () => fig.classList.add('gagal'), { once: true });
    fig.querySelectorAll('.foto-thumbs button').forEach((b) =>
      b.addEventListener('click', () => {
        fig.querySelectorAll('.foto-thumbs button').forEach((x) => x.classList.toggle('aktif', x === b));
        fig.classList.remove('gagal');
        img.src = b.dataset.src;
        link.href = b.dataset.src;
        cap.textContent = b.dataset.ket;
      }),
    );
  });
}

/* ------------------------------------------------------------------ */
/* Panel detail (gaya Google Maps)                                      */
/* ------------------------------------------------------------------ */
const P = (d) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/** Ikon garis sederhana untuk tombol aksi dan baris informasi. */
export const IKON = {
  pin: P('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  rute: P('<path d="M12 2 22 12 12 22 2 12z"/><path d="M9 13v-1.5a1.5 1.5 0 0 1 1.5-1.5H15"/><path d="m13 8 2 2-2 2"/>'),
  zoom: P('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  salin: P('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  grafik: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  jam: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  penggaris: P('<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>'),
  gunung: P('<path d="m3 20 6-10 4 6 3-4 5 8z"/>'),
  globe: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  jalan: P('<path d="M6 21 9 3M18 21 15 3M12 5v2M12 11v2M12 17v2"/>'),
  orang: P('<circle cx="13" cy="4" r="2"/><path d="m9 21 2-6 3 3v3M7 12l3-4 3 1 2 3 3 1"/>'),
  pintu: P('<path d="M4 21h16M6 21V4h12v17"/><path d="M14 12h.01"/>'),
  status: P('<path d="M20 6 9 17l-5-5"/>'),
  kembali: P('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  luar: P('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
};

/** Foto besar di bagian atas panel + strip thumbnail; placeholder bila belum ada foto. */
export function htmlHero(daftar, warna, ikonSvg) {
  if (!daftar || !daftar.length) {
    return `<div class="d-hero kosong" style="--c:${warna}">${ikonSvg || ''}<span>Belum ada foto</span></div>`;
  }
  const [utama] = daftar;
  const thumbs =
    daftar.length > 1
      ? `<div class="d-thumbs">${daftar
          .map(
            (f, i) => `<button type="button" class="${i === 0 ? 'aktif' : ''}" data-src="${esc(urlFoto(f.file))}"
              data-ket="${esc(f.keterangan || '')}" data-i="${i + 1}" aria-label="Foto ${i + 1}">
              <img src="${esc(urlFoto(f.file))}" alt="" loading="lazy"></button>`,
          )
          .join('')}</div>`
      : '';
  return `<div class="d-hero" style="--c:${warna}">
      <a href="${esc(urlFoto(utama.file))}" target="_blank" rel="noopener" title="Buka foto ukuran penuh">
        <img src="${esc(urlFoto(utama.file))}" alt="${esc(utama.keterangan || 'Foto lokasi')}"></a>
      <span class="d-hero-n">${IKON.luar}<b>1</b>/${daftar.length}</span>
      <p class="d-hero-ket">${esc(utama.keterangan || '')}</p>
    </div>${thumbs}`;
}

/** Interaksi galeri hero: klik thumbnail mengganti foto besar. */
export function pasangHero(root) {
  const hero = root.querySelector('.d-hero:not(.kosong)');
  if (!hero) return;
  const link = hero.querySelector('a');
  const img = link.querySelector('img');
  const ket = hero.querySelector('.d-hero-ket');
  const n = hero.querySelector('.d-hero-n b');
  img.addEventListener('error', () => hero.classList.add('gagal'));
  root.querySelectorAll('.d-thumbs button').forEach((b) =>
    b.addEventListener('click', () => {
      root.querySelectorAll('.d-thumbs button').forEach((x) => x.classList.toggle('aktif', x === b));
      hero.classList.remove('gagal');
      img.src = b.dataset.src;
      link.href = b.dataset.src;
      ket.textContent = b.dataset.ket;
      n.textContent = b.dataset.i;
    }),
  );
}

/** Satu baris informasi berikon. */
export const barisInfo = (ikon, isi, label) =>
  isi == null || isi === '' ? '' : `<li>${ikon}<div>${isi}${label ? `<small>${label}</small>` : ''}</div></li>`;

/** Tombol aksi bulat (link atau button). */
export function tombolAksi({ ikon, label, href, aksi, utama = false }) {
  const kelas = `d-btn${utama ? ' utama' : ''}`;
  const isi = `<span>${ikon}</span><small>${label}</small>`;
  return href
    ? `<a class="${kelas}" href="${esc(href)}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${isi}</a>`
    : `<button type="button" class="${kelas}" data-aksi="${esc(aksi)}">${isi}</button>`;
}

/** URL petunjuk arah Google Maps ke koordinat [lon, lat]. */
export const urlRute = ([lon, lat]) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`;
