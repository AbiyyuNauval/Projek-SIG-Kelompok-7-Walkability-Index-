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

const ll = ([lon, lat]) => `${lat.toFixed(6)},${lon.toFixed(6)}`;

/** Google Maps: petunjuk arah jalan kaki dari lokasi pengguna ke koordinat [lon, lat]. */
export const urlRute = (lonlat) =>
  `https://www.google.com/maps/dir/?api=1&destination=${ll(lonlat)}&travelmode=walking`;

/** Google Maps: tampilkan titik koordinat [lon, lat]. */
export const urlLokasi = (lonlat) => `https://www.google.com/maps/search/?api=1&query=${ll(lonlat)}`;

/**
 * Google Maps: rute jalan kaki yang mengikuti jalur hasil survei — dari titik awal ke titik akhir
 * melalui beberapa titik antara (maks. 8) yang diambil merata dari garis jalur.
 * @param {number[][]} coords koordinat [lon, lat] jalur, berurutan
 */
export function urlRuteJalur(coords) {
  const n = coords.length;
  const antara = [];
  const jumlah = Math.min(8, n - 2);
  for (let i = 1; i <= jumlah; i++) antara.push(coords[Math.round((i * (n - 1)) / (jumlah + 1))]);
  const wp = antara.length ? `&waypoints=${antara.map(ll).join('%7C')}` : '';
  return `https://www.google.com/maps/dir/?api=1&origin=${ll(coords[0])}&destination=${ll(coords[n - 1])}${wp}&travelmode=walking`;
}

/**
 * Profil jalur: garis lurus dari titik awal ke titik akhir dengan posisi setiap fasilitas
 * di dalam buffer 100 m (posisi = jarak dari titik awal, hasil ST_LineLocatePoint).
 * @param {{panjang:number, titik:{kode,nama,kategori,posisi_m,jarak_m}[], awal?:string, akhir?:string,
 *          warna:string, kategori:Object, ikon:(kat,warna,size)=>string, jarakFmt:(m)=>string}} o
 */
export function htmlProfil(o) {
  const { panjang, titik, warna, kategori, ikon, jarakFmt } = o;
  const persen = (m) => Math.max(0, Math.min(100, (m / panjang) * 100));
  const penanda = titik
    .map(
      (t, i) => `<button type="button" class="pf-titik ${t.kategori === 'halte' ? 'atas' : 'bawah'}" data-kode="${esc(t.kode)}"
        style="left:${persen(t.posisi_m).toFixed(2)}%;--c:${kategori[t.kategori].warna}"
        title="${esc(t.nama)} · ${jarakFmt(t.posisi_m)} dari awal · ${jarakFmt(t.jarak_m)} dari jalur">
        <span class="pf-no">${i + 1}</span></button>`,
    )
    .join('');
  const daftar = titik.length
    ? `<ol class="pf-daftar">${titik
        .map(
          (t, i) => `<li><a href="#" data-kode="${esc(t.kode)}"><span class="pf-no" style="--c:${kategori[t.kategori].warna}">${i + 1}</span>
            <span class="pf-ikon">${ikon(t.kategori, kategori[t.kategori].warna, 20)}</span>
            <span class="pf-nama">${esc(t.nama)}<small>${esc(kategori[t.kategori].label)} · ${jarakFmt(t.jarak_m)} dari jalur</small></span>
            <b>${jarakFmt(t.posisi_m)}<small>dari awal</small></b></a></li>`,
        )
        .join('')}</ol>`
    : '<p class="pf-kosong">Belum ada halte atau fasilitas yang tercatat di sepanjang jalur ini.</p>';
  return `<div class="profil" style="--c:${warna}">
      <div class="pf-ujung"><span>${esc(o.awal || 'Titik awal')}</span><span>${esc(o.akhir || 'Titik akhir')}</span></div>
      <div class="pf-trek"><i class="pf-garis"></i><i class="pf-a"></i><i class="pf-b"></i>${penanda}</div>
      <div class="pf-skala"><span>0</span><span>${jarakFmt(panjang / 2)}</span><span>${jarakFmt(panjang)}</span></div>
      <p class="pf-ket"><i class="atas"></i>halte di atas garis · <i class="bawah"></i>fasilitas lain di bawah · angka = urutan dari titik awal</p>
      ${daftar}
    </div>`;
}

/** Meter keterjangkauan: label, nilai n/total + persen, batang terisi. */
export function htmlMeter(label, n, total, warna) {
  const p = total ? (n / total) * 100 : 0;
  const pt = String(Math.round(p * 100) / 100).replace('.', ',');
  return `<div class="meter" style="--c:${warna}">
      <div class="meter-atas"><span>${esc(label)}</span><b>${n}<small>/${total} · ${pt}%</small></b></div>
      <div class="meter-trek" role="img" aria-label="${esc(label)}: ${n} dari ${total} terjangkau"><i style="width:${p.toFixed(2)}%"></i></div>
    </div>`;
}
