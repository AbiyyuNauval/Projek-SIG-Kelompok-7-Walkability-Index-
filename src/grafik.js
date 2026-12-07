/**
 * Grafik hasil analisis untuk Dashboard (tanpa library tambahan).
 * Warna seri divalidasi untuk buta warna (skill dataviz): halte, penyeberangan, titik lain.
 */
import { KELAYAKAN, formatJarak } from './analysis.js';
import { esc, badge } from './ui.js';

export const SERI = [
  { kunci: 'halte', label: 'Halte', warna: '#00B894', cocok: (k) => k === 'halte' },
  { kunci: 'seberang', label: 'Penyeberangan (zebra cross/JPO)', warna: '#257DE0', cocok: (k) => k === 'zebra_cross' || k === 'jpo' },
  { kunci: 'lain', label: 'Titik pengamatan lain', warna: '#F47230', cocok: (k) => k !== 'halte' && k !== 'zebra_cross' && k !== 'jpo' },
];

const legenda = () =>
  `<div class="gf-legenda">${SERI.map((s) => `<span><i style="--c:${s.warna}"></i>${esc(s.label)}</span>`).join('')}</div>`;

/**
 * Batang bertumpuk: jumlah titik di dalam buffer 100 m per jalur, dipecah per jenis.
 * @param {HTMLElement} el
 * @param {object[]} kelayakan baris v_kelayakan_jalur (sudah terurut)
 * @param {Map<string, object[]>} dalamBuffer kode jalur -> baris v_titik_dalam_buffer
 */
export function grafikFasilitas(el, kelayakan, dalamBuffer) {
  const data = kelayakan.map((k) => {
    const titik = dalamBuffer.get(k.kode) || [];
    return { k, nilai: SERI.map((s) => titik.filter((t) => s.cocok(t.kategori))), total: titik.length };
  });
  const maks = Math.max(4, ...data.map((d) => d.total));
  const ticks = Array.from({ length: maks + 1 }, (_, i) => i).filter((i) => maks <= 6 || i % 2 === 0);
  el.innerHTML = `${legenda()}
    <div class="gf-batang" style="--maks:${maks}">
      <div class="gf-grid">${ticks.map((t) => `<span style="left:${(t / maks) * 100}%"><b>${t}</b></span>`).join('')}</div>
      ${data
        .map(
          (d) => `<div class="gf-baris">
            <a class="gf-label" href="#${esc(d.k.kode)}"><b>${esc(d.k.kecamatan || d.k.nama)}</b>${badge(d.k.kategori, KELAYAKAN[d.k.kategori].warna)}</a>
            <div class="gf-trek">
              ${d.nilai
                .map((list, i) =>
                  list.length
                    ? `<i style="width:${(list.length / maks) * 100}%;--c:${SERI[i].warna}" title="${esc(SERI[i].label)}: ${list.length}\n${list
                        .map((t) => `• ${t.nama} (${formatJarak(t.jarak_m)})`)
                        .join('\n')}"></i>`
                    : '',
                )
                .join('')}
              <span class="gf-total">${d.total ? `${d.total} titik` : 'tidak ada titik'}</span>
            </div>
          </div>`,
        )
        .join('')}
      <div class="gf-sumbu">jumlah titik di dalam buffer 100 m</div>
    </div>`;
}

/**
 * Dot plot jarak setiap titik ke jalur terdekat (Near), skala logaritmik, dengan garis batas 20 m dan 100 m.
 * @param {HTMLElement} el
 * @param {object[]} akses baris v_akses_titik
 */
export function grafikNear(el, akses) {
  const W = 560, H = 250, kiri = 112, kanan = 14, atas = 44, bawah = 46;
  const min = 0.1, max = 3000;
  const x = (m) => kiri + ((Math.log10(Math.max(min, m)) - Math.log10(min)) / (Math.log10(max) - Math.log10(min))) * (W - kiri - kanan);
  const barisY = (i) => atas + 22 + i * ((H - atas - bawah - 30) / (SERI.length - 1));
  const ticks = [0.1, 1, 10, 100, 1000];
  const fmtTick = (t) => (t < 1 ? '0,1 m' : t >= 1000 ? `${t / 1000} km` : `${t} m`);
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="gf-near" role="img" aria-label="Jarak setiap titik ke jalur pedestrian terdekat">`;
  svg += `<rect x="${x(min)}" y="${atas}" width="${x(100) - x(min)}" height="${H - atas - bawah}" fill="rgba(22,163,74,0.07)"/>`;
  for (const t of ticks) {
    svg += `<line x1="${x(t)}" x2="${x(t)}" y1="${atas}" y2="${H - bawah}" stroke="#E7E4DC" stroke-width="1"/>
      <text x="${x(t)}" y="${H - bawah + 16}" text-anchor="middle" class="gf-tick">${fmtTick(t)}</text>`;
  }
  // garis batas: label 20 m di kiri garis, label 100 m di kanan garis supaya tidak bertabrakan
  svg += `<line x1="${x(20)}" x2="${x(20)}" y1="${atas - 22}" y2="${H - bawah}" stroke="#15202B" stroke-width="1.2" stroke-dasharray="3 3"/>
    <text x="${x(20) - 6}" y="${atas - 12}" text-anchor="end" class="gf-ref">20 m · halte tanpa menyeberang</text>
    <line x1="${x(100)}" x2="${x(100)}" y1="${atas - 22}" y2="${H - bawah}" stroke="#15202B" stroke-width="1.5"/>
    <text x="${x(100) + 6}" y="${atas - 12}" class="gf-ref">100 m · batas buffer</text>`;
  svg += `<text x="${(x(min) + x(100)) / 2}" y="${H - 8}" text-anchor="middle" class="gf-zona">← Terjangkau</text>
    <text x="${(x(100) + x(max)) / 2}" y="${H - 8}" text-anchor="middle" class="gf-zona">Belum terjangkau →</text>`;
  SERI.forEach((s, i) => {
    const y = barisY(i);
    svg += `<text x="${kiri - 10}" y="${y + 4}" text-anchor="end" class="gf-baris-label">${esc(s.label.split(' (')[0].replace('Titik pengamatan lain', 'Titik lain'))}</text>`;
    const titik = akses.filter((a) => s.cocok(a.kategori)).sort((a, b) => a.jarak_ke_jalur_m - b.jarak_ke_jalur_m);
    let px = -99, geser = 0;
    for (const a of titik) {
      const cx = x(a.jarak_ke_jalur_m);
      geser = cx - px < 9 ? (geser >= 0 ? -(geser + 7) : -geser) : 0; // hindari titik bertumpuk
      px = cx;
      svg += `<circle cx="${cx.toFixed(1)}" cy="${y + geser}" r="5" fill="${s.warna}" stroke="#fff" stroke-width="2">
        <title>${esc(a.nama)} — ${formatJarak(a.jarak_ke_jalur_m)} ke ${esc(a.nama_jalur_terdekat)} (${a.status_akses})</title></circle>`;
    }
  });
  svg += '</svg>';
  el.innerHTML = `${legenda()}${svg}`;
}
