import 'ol/ol.css';
import './style.css';

import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import Feature from 'ol/Feature.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import XYZ from 'ol/source/XYZ.js';
import VectorSource from 'ol/source/Vector.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import { toLonLat } from 'ol/proj.js';
import { defaults as defaultControls } from 'ol/control.js';
import { defaults as defaultInteractions } from 'ol/interaction/defaults.js';
import { Style, Fill, Stroke, Icon, Text } from 'ol/style.js';

import { KATEGORI, KELAYAKAN, formatJarak, formatAngka } from './analysis.js';
import { muatData, kelompokFoto, perKode, urlFoto } from './data.js';
import { dataUriIkon, svgIkon } from './icons.js';
import { esc, badge, htmlHero, pasangHero, waktuTempuh, htmlProfil, htmlMeter, urlRuteJalur, IKON } from './ui.js';
import { grafikFasilitas, grafikNear } from './grafik.js';

const $ = (id) => document.getElementById(id);

/** Definisi kategori untuk kartu aturan. */
const ATURAN = {
  'Layak': [
    'Ada halte ≤ 20 m dari jalur (dapat dicapai tanpa menyeberang jalan), atau',
    'ada halte ≤ 100 m <b>dan</b> fasilitas penyeberangan (zebra cross/JPO) ≤ 100 m.',
  ],
  'Kurang Layak': [
    'Halte hanya ada di jarak 20–100 m tanpa fasilitas penyeberangan, atau',
    'hanya ada fasilitas penyeberangan tanpa halte dalam 100 m.',
  ],
  'Tidak Layak': ['Tidak ada halte maupun fasilitas penyeberangan dalam jarak 100 m dari jalur.'],
};

const geojson = new GeoJSON();
const bacaGeom = (g) => geojson.readGeometry(g, { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' });

function hexKeRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

const urutKelayakan = (rows) =>
  [...rows].sort((a, b) => KELAYAKAN[a.kategori].urutan - KELAYAKAN[b.kategori].urutan || a.kode.localeCompare(b.kode));

/* ------------------------------------------------------------------ */
/* Kartu aturan + contoh                                                */
/* ------------------------------------------------------------------ */
function renderAturan(kelayakan) {
  $('aturan-kartu').innerHTML = Object.entries(KELAYAKAN)
    .map(([kat, m]) => {
      const contoh = kelayakan.filter((k) => k.kategori === kat);
      return `<div class="box aturan" style="--c:${m.warna}">
        <span class="badge" style="--c:${m.warna}">${kat}</span>
        <ul>${ATURAN[kat].map((x) => `<li>${x}</li>`).join('')}</ul>
        <div class="contoh"><small>Contoh dari data</small>${
          contoh.length
            ? contoh
                .map((k) => `<a href="#${esc(k.kode)}"><b>${esc(k.kecamatan || k.nama)}</b><span>${esc(k.alasan)}</span></a>`)
                .join('')
            : '<span class="muted">Belum ada jalur dalam kategori ini.</span>'
        }</div>
      </div>`;
    })
    .join('');
}

/* ------------------------------------------------------------------ */
/* Kartu profil per jalur + peta kecil                                  */
/* ------------------------------------------------------------------ */
function renderJalur(d, dalamBuffer) {
  const jalurByKode = perKode(d.jalur);
  const bufferByKode = perKode(d.buffer);
  const titikByKode = perKode(d.titik);
  const foto = kelompokFoto(d.foto);
  const kel = urutKelayakan(d.kelayakan);

  $('kartu-jalur').innerHTML = kel
    .map((k) => {
      const j = jalurByKode.get(k.kode) || {};
      const warna = KELAYAKAN[k.kategori].warna;
      const titik = [...(dalamBuffer.get(k.kode) || [])].sort((a, b) => a.posisi_m - b.posisi_m);
      const coords = bacaGeom(j.geojson).getCoordinates().map((c) => toLonLat(c));
      return `<article class="kartu" id="${esc(k.kode)}" style="--c:${warna}">
        <div class="kartu-media">
          <div class="kartu-foto">${htmlHero(foto.get(k.kode), warna, `<svg viewBox="0 0 60 60" width="56" height="56"><path d="M8 50 C 20 10, 40 50, 52 10" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`)}</div>
          <div class="kartu-peta" data-peta="${esc(k.kode)}"></div>
        </div>
        <div class="kartu-isi">
          <div class="kartu-judul">
            <div><small>${esc(k.kode)} · Kecamatan ${esc(k.kecamatan || '–')}</small><h3>${esc(k.nama)}</h3></div>
            ${badge(k.kategori, warna)}
          </div>
          <p class="alasan">${esc(k.alasan)}</p>
          ${j.deskripsi ? `<p class="muted">${esc(j.deskripsi)}</p>` : ''}
          <div class="metrik">
            <div><b>${formatAngka(j.panjang_m, 1)} m</b><span>panjang · ±${waktuTempuh(j.panjang_m)} jalan kaki</span></div>
            <div><b>${k.halte_20m}</b><span>halte ≤ 20 m</span></div>
            <div><b>${k.halte_100m}</b><span>halte ≤ 100 m</span></div>
            <div><b>${k.penyeberangan_100m}</b><span>penyeberangan ≤ 100 m</span></div>
          </div>
          <h4 class="kartu-sub">Profil jalur</h4>
          ${htmlProfil({
            panjang: Number(j.panjang_m),
            titik,
            awal: j.titik_awal,
            akhir: j.titik_akhir,
            warna,
            kategori: KATEGORI,
            ikon: svgIkon,
            jarakFmt: formatJarak,
          })}
          <div class="kartu-aksi">
            <a class="btn kecil" href="./peta.html?fokus=${encodeURIComponent(k.kode)}">Lihat di peta interaktif</a>
            <a class="btn btn-ghost kecil" href="${esc(urlRuteJalur(coords))}" target="_blank" rel="noopener">${IKON.rute} Rute di Google Maps</a>
          </div>
        </div>
      </article>`;
    })
    .join('');

  document.querySelectorAll('.kartu').forEach((el) => pasangHero(el));
  // nomor di profil -> buka titik di peta
  $('kartu-jalur')
    .querySelectorAll('[data-kode]')
    .forEach((n) =>
      n.addEventListener('click', (e) => {
        e.preventDefault();
        location.href = `./peta.html?fokus=${encodeURIComponent(n.dataset.kode)}`;
      }),
    );

  // Peta kecil per jalur: jalur, buffer 100 m, dan SEMUA titik di dalam buffer (bernomor sesuai profil)
  for (const el of document.querySelectorAll('[data-peta]')) {
    const kode = el.dataset.peta;
    const j = jalurByKode.get(kode);
    const b = bufferByKode.get(kode);
    if (!j || !b) continue;
    const warna = KELAYAKAN[d.kelayakan.find((k) => k.kode === kode)?.kategori]?.warna || '#64748B';
    const bufferF = new Feature(bacaGeom(b.geojson));
    const jalurF = new Feature(bacaGeom(j.geojson));
    const titik = [...(dalamBuffer.get(kode) || [])].sort((a, c) => a.posisi_m - c.posisi_m);
    const fiturTitik = titik
      .map((t, i) => {
        const data = titikByKode.get(t.kode);
        if (!data) return null;
        const f = new Feature(bacaGeom(data.geojson));
        f.setStyle([
          new Style({ image: new Icon({ src: dataUriIkon(t.kategori, KATEGORI[t.kategori].warna, 40), scale: 0.62 }) }),
          new Style({
            text: new Text({
              text: String(i + 1),
              offsetX: 13,
              offsetY: -13,
              font: '800 11px "Plus Jakarta Sans", system-ui, sans-serif',
              fill: new Fill({ color: '#15202B' }),
              stroke: new Stroke({ color: '#fff', width: 3 }),
            }),
          }),
        ]);
        return f;
      })
      .filter(Boolean);
    bufferF.setStyle(
      new Style({
        fill: new Fill({ color: hexKeRgba(warna, 0.14) }),
        stroke: new Stroke({ color: hexKeRgba(warna, 0.9), width: 1.5, lineDash: [6, 5] }),
      }),
    );
    jalurF.setStyle([
      new Style({ stroke: new Stroke({ color: '#fff', width: 7, lineCap: 'round' }) }),
      new Style({ stroke: new Stroke({ color: warna, width: 4, lineCap: 'round', lineJoin: 'round' }) }),
    ]);
    const map = new OlMap({
      target: el,
      layers: [
        new TileLayer({
          source: new XYZ({
            url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
            attributions: '© OpenStreetMap contributors © CARTO',
            maxZoom: 20,
          }),
        }),
        new VectorLayer({ source: new VectorSource({ features: [bufferF, jalurF, ...fiturTitik] }) }),
      ],
      controls: defaultControls({ zoom: false, rotate: false, attributionOptions: { collapsible: true } }),
      interactions: defaultInteractions({ mouseWheelZoom: false, dragPan: false, doubleClickZoom: false, pinchZoom: false }),
      view: new View({ maxZoom: 18 }),
    });
    map.getView().fit(bufferF.getGeometry().getExtent(), { padding: [16, 16, 16, 16] });
  }
}

/* ------------------------------------------------------------------ */
/* Tabel aksesibilitas                                                  */
/* ------------------------------------------------------------------ */
function renderAkses(akses, kelayakan, foto) {
  const kec = new Map(kelayakan.map((k) => [k.kode, k.kecamatan || k.nama]));
  const urut = [...akses].sort((a, b) => a.jarak_ke_jalur_m - b.jarak_ke_jalur_m);
  const rekap = (pred) => {
    const sub = urut.filter(pred);
    return [sub.filter((a) => a.status_akses === 'Terjangkau').length, sub.length];
  };
  const [hT, hN] = rekap((a) => a.kategori === 'halte');
  const [fT, fN] = rekap((a) => a.kategori !== 'halte');
  $('akses-ringkas').innerHTML = htmlMeter('Halte terjangkau', hT, hN, '#16A34A') + htmlMeter('Fasilitas lain terjangkau', fT, fN, '#16A34A');

  const tbody = $('tabel-akses').querySelector('tbody');
  const isi = (filter) => {
    tbody.innerHTML = urut
      .filter((a) => filter === 'semua' || a.status_akses === filter)
      .map((a) => {
        const f = foto.get(a.kode)?.[0];
        return `<tr class="${a.status_akses === 'Terjangkau' ? '' : 'redup'}">
          <td class="thumb">${
            f
              ? `<a href="${esc(urlFoto(f.file))}" target="_blank" rel="noopener"><img src="${esc(urlFoto(f.file))}" alt="Foto ${esc(a.nama)}" loading="lazy"></a>`
              : '<span class="tanpa-foto">–</span>'
          }</td>
          <td><a href="./peta.html?fokus=${encodeURIComponent(a.kode)}"><span class="ikon-inline">${svgIkon(a.kategori, KATEGORI[a.kategori].warna, 18)}</span>${esc(a.nama)}</a></td>
          <td>${esc(KATEGORI[a.kategori].label)}</td>
          <td>${esc(kec.get(a.jalur_terdekat) || a.jalur_terdekat)}</td>
          <td class="num">${formatJarak(a.jarak_ke_jalur_m)}</td>
          <td>${badge(a.status_akses, a.status_akses === 'Terjangkau' ? '#16A34A' : '#64748B')}</td>
        </tr>`;
      })
      .join('');
    tbody.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => img.closest('td').classList.add('gagal')));
  };
  $('akses-filter').addEventListener('change', (e) => isi(e.target.value));
  isi('semua');
}

/* ------------------------------------------------------------------ */
async function init() {
  try {
    const d = await muatData(['titik', 'jalur', 'kelayakan', 'akses', 'buffer', 'dalamBuffer', 'foto']);
    const dalamBuffer = new Map();
    for (const b of d.dalamBuffer) {
      if (!dalamBuffer.has(b.jalur)) dalamBuffer.set(b.jalur, []);
      dalamBuffer.get(b.jalur).push(b);
    }
    for (const kat of Object.keys(KELAYAKAN)) {
      document.querySelector(`[data-stat="${kat}"]`).textContent = d.kelayakan.filter((k) => k.kategori === kat).length;
    }
    const halte = d.akses.filter((a) => a.kategori === 'halte');
    document.querySelector('[data-stat="halte"]').textContent =
      `${halte.filter((a) => a.status_akses === 'Terjangkau').length}/${halte.length}`;
    renderAturan(d.kelayakan);
    grafikFasilitas($('grafik-fasilitas'), urutKelayakan(d.kelayakan), dalamBuffer);
    grafikNear($('grafik-near'), d.akses);
    renderJalur(d, dalamBuffer);
    renderAkses(d.akses, d.kelayakan, kelompokFoto(d.foto));
    $('dash-status').remove();
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  } catch (err) {
    console.error(err);
    $('dash-status').textContent = err.message;
    $('dash-status').classList.add('error');
  }
}

init();
