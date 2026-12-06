import './style.css';
import { KATEGORI_PENYEBERANGAN, formatJarak } from './analysis.js';
import { muatData } from './data.js';
import { svgIkon } from './icons.js';

// Ikon dekoratif di ilustrasi hero
document.querySelectorAll('.pin[data-ikon]').forEach((el) => {
  el.innerHTML = svgIkon(el.dataset.ikon, el.dataset.warna, 46);
});

// Statistik ringkas dihitung langsung dari database, bukan diketik manual.
async function isiStatistik() {
  const set = (k, v) => (document.querySelector(`[data-stat="${k}"]`).textContent = v);
  try {
    const { titik, jalur } = await muatData(['titik', 'jalur']);
    const panjang = jalur.reduce((s, j) => s + Number(j.panjang_m || 0), 0);
    set('titik', titik.length);
    set('halte', titik.filter((t) => t.kategori === 'halte').length);
    set('penyeberangan', titik.filter((t) => KATEGORI_PENYEBERANGAN.includes(t.kategori)).length);
    set('jalur', `${jalur.length} · ${formatJarak(panjang)}`);
  } catch (e) {
    console.warn('Statistik gagal dimuat:', e.message);
  }
}
isiStatistik();
