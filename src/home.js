import './style.css';
import { KATEGORI_PENYEBERANGAN, KELAYAKAN, formatJarak } from './analysis.js';
import { muatData } from './data.js';
import { svgIkon } from './icons.js';
import { esc, badge, htmlMeter } from './ui.js';

// Ikon dekoratif di ilustrasi hero
document.querySelectorAll('.pin[data-ikon]').forEach((el) => {
  el.innerHTML = svgIkon(el.dataset.ikon, el.dataset.warna, 46);
});

/** Animasi angka naik di strip statistik. */
function hitungNaik(el, akhir, teks = (n) => String(n)) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = teks(akhir);
    return;
  }
  const mulai = performance.now();
  const durasi = 900;
  const langkah = (t) => {
    const p = Math.min(1, (t - mulai) / durasi);
    el.textContent = teks(Math.round(akhir * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(langkah);
  };
  requestAnimationFrame(langkah);
}

// Statistik & ringkasan hasil dihitung langsung dari database, bukan diketik manual.
async function isi() {
  const q = (k) => document.querySelector(`[data-stat="${k}"]`);
  try {
    const { titik, jalur, kelayakan, akses } = await muatData(['titik', 'jalur', 'kelayakan', 'akses']);
    const panjang = jalur.reduce((s, j) => s + Number(j.panjang_m || 0), 0);
    hitungNaik(q('titik'), titik.length);
    hitungNaik(q('halte'), titik.filter((t) => t.kategori === 'halte').length);
    hitungNaik(q('penyeberangan'), titik.filter((t) => KATEGORI_PENYEBERANGAN.includes(t.kategori)).length);
    // Rincian 30 titik: halte + penyeberangan + trotoar (trotoar bukan halte/penyeberangan)
    const nHalte = titik.filter((t) => t.kategori === 'halte').length;
    const nSebrang = titik.filter((t) => KATEGORI_PENYEBERANGAN.includes(t.kategori)).length;
    const nTrotoar = titik.filter((t) => t.kategori === 'trotoar').length;
    q('rincian').textContent = `${nHalte} halte · ${nSebrang} penyeberangan · ${nTrotoar} trotoar`;
    q('jalur').textContent = `${jalur.length} · ${formatJarak(panjang)}`;

    // Kategori jalur
    document.getElementById('hasil-jalur').innerHTML = Object.entries(KELAYAKAN)
      .map(([kat, m]) => {
        const isi = kelayakan.filter((k) => k.kategori === kat);
        return `<div class="hj-baris" style="--c:${m.warna}">
          <div class="hj-angka"><b>${isi.length}</b><span>jalur</span></div>
          <div>${badge(kat, m.warna)}
            <p>${isi.length ? isi.map((k) => `<a href="./dashboard.html#${esc(k.kode)}">${esc(k.kecamatan || k.nama)}</a>`).join(', ') : '<span class="muted">–</span>'}</p>
          </div></div>`;
      })
      .join('');

    // Keterjangkauan titik
    const rekap = (pred) => {
      const sub = akses.filter(pred);
      return [sub.filter((a) => a.status_akses === 'Terjangkau').length, sub.length];
    };
    const [hT, hN] = rekap((a) => a.kategori === 'halte');
    const [fT, fN] = rekap((a) => a.kategori !== 'halte');
    document.getElementById('hasil-akses').innerHTML =
      htmlMeter('Halte', hT, hN, '#16A34A') + htmlMeter('Fasilitas pedestrian lain', fT, fN, '#16A34A');
  } catch (e) {
    console.warn('Data gagal dimuat:', e.message);
    for (const id of ['hasil-jalur', 'hasil-akses']) {
      document.getElementById(id).innerHTML = `<p class="muted">${esc(e.message)}</p>`;
    }
  }
}
isi();
