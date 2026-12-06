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
import { defaults as defaultControls } from 'ol/control.js';
import { defaults as defaultInteractions } from 'ol/interaction/defaults.js';
import { Style, Fill, Stroke, Icon } from 'ol/style.js';

import { KATEGORI, KELAYAKAN, formatJarak } from './analysis.js';
import { muatData, kelompokFoto, perKode } from './data.js';
import { dataUriIkon, svgIkon } from './icons.js';
import { esc, badge, htmlFoto, pasangGaleri, waktuTempuh, daftarHtml } from './ui.js';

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
/* Kartu per jalur + peta kecil                                         */
/* ------------------------------------------------------------------ */
function renderJalur(d) {
  const jalurByKode = perKode(d.jalur);
  const bufferByKode = perKode(d.buffer);
  const foto = kelompokFoto(d.foto);
  const titikByKode = perKode(d.titik);
  const kel = [...d.kelayakan].sort(
    (a, b) => KELAYAKAN[a.kategori].urutan - KELAYAKAN[b.kategori].urutan || a.kode.localeCompare(b.kode),
  );

  $('kartu-jalur').innerHTML = kel
    .map((k) => {
      const j = jalurByKode.get(k.kode) || {};
      const warna = KELAYAKAN[k.kategori].warna;
      return `<article class="kartu" id="${esc(k.kode)}" style="--c:${warna}">
        <div class="kartu-peta" data-peta="${esc(k.kode)}"></div>
        <div class="kartu-isi">
          <div class="kartu-judul">
            <div><small>${esc(k.kode)} · Kecamatan ${esc(k.kecamatan || '–')}</small><h3>${esc(k.nama)}</h3></div>
            ${badge(k.kategori, warna)}
          </div>
          <p class="alasan">${esc(k.alasan)}</p>
          <div class="metrik">
            <div><b>${formatJarak(j.panjang_m)}</b><span>panjang · ±${waktuTempuh(j.panjang_m)}</span></div>
            <div><b>${k.halte_20m}</b><span>halte ≤ 20 m</span></div>
            <div><b>${k.halte_100m}</b><span>halte ≤ 100 m</span></div>
            <div><b>${k.penyeberangan_100m}</b><span>penyeberangan ≤ 100 m</span></div>
          </div>
          <div class="grid-2 daftar">
            <div><small>Halte dalam buffer</small>${daftarHtml(k.daftar_halte)}</div>
            <div><small>Penyeberangan dalam buffer</small>${daftarHtml(k.daftar_penyeberangan)}</div>
          </div>
          ${j.deskripsi ? `<p class="muted">${esc(j.deskripsi)}</p>` : ''}
          ${htmlFoto(foto.get(k.kode))}
          <a class="btn btn-ghost kecil" href="./peta.html?fokus=${encodeURIComponent(k.kode)}">Lihat di peta interaktif →</a>
        </div>
      </article>`;
    })
    .join('');
  pasangGaleri($('kartu-jalur'));

  // Peta kecil per jalur
  for (const el of document.querySelectorAll('[data-peta]')) {
    const kode = el.dataset.peta;
    const j = jalurByKode.get(kode);
    const b = bufferByKode.get(kode);
    if (!j || !b) continue;
    const warna = KELAYAKAN[d.kelayakan.find((k) => k.kode === kode)?.kategori]?.warna || '#64748B';
    const bufferF = new Feature(bacaGeom(b.geojson));
    const jalurF = new Feature(bacaGeom(j.geojson));
    const dalam = d.akses
      .filter((a) => a.jalur_terdekat === kode && a.status_akses === 'Terjangkau')
      .map((a) => titikByKode.get(a.kode))
      .filter(Boolean)
      .map((t) => {
        const f = new Feature(bacaGeom(t.geojson));
        f.setStyle(new Style({ image: new Icon({ src: dataUriIkon(t.kategori, KATEGORI[t.kategori].warna, 40), scale: 0.62 }) }));
        return f;
      });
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
    const src = new VectorSource({ features: [bufferF, jalurF, ...dalam] });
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
        new VectorLayer({ source: src }),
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
function renderAkses(akses, kelayakan) {
  const kec = new Map(kelayakan.map((k) => [k.kode, k.kecamatan || k.nama]));
  const urut = [...akses].sort((a, b) => a.jarak_ke_jalur_m - b.jarak_ke_jalur_m);
  const ringkas = (pred, label) => {
    const sub = urut.filter(pred);
    const t = sub.filter((a) => a.status_akses === 'Terjangkau').length;
    const p = sub.length ? String(Math.round((t / sub.length) * 10000) / 100).replace('.', ',') : '0';
    return `<div><b>${t}<small>/${sub.length}</small></b><span>${label} terjangkau · ${p}%</span></div>`;
  };
  $('akses-ringkas').innerHTML =
    ringkas((a) => a.kategori === 'halte', 'halte') + ringkas((a) => a.kategori !== 'halte', 'fasilitas lain');

  const tbody = $('tabel-akses').querySelector('tbody');
  const isi = (filter) => {
    tbody.innerHTML = urut
      .filter((a) => filter === 'semua' || a.status_akses === filter)
      .map(
        (a) => `<tr class="${a.status_akses === 'Terjangkau' ? '' : 'redup'}">
          <td><a href="./peta.html?fokus=${encodeURIComponent(a.kode)}"><span class="ikon-inline">${svgIkon(a.kategori, KATEGORI[a.kategori].warna, 18)}</span>${esc(a.nama)}</a></td>
          <td>${esc(KATEGORI[a.kategori].label)}</td>
          <td>${esc(kec.get(a.jalur_terdekat) || a.jalur_terdekat)}</td>
          <td class="num">${formatJarak(a.jarak_ke_jalur_m)}</td>
          <td>${badge(a.status_akses, a.status_akses === 'Terjangkau' ? '#16A34A' : '#64748B')}</td>
        </tr>`,
      )
      .join('');
  };
  $('akses-filter').addEventListener('change', (e) => isi(e.target.value));
  isi('semua');
}

/* ------------------------------------------------------------------ */
async function init() {
  try {
    const d = await muatData(['titik', 'jalur', 'kelayakan', 'akses', 'buffer', 'foto']);
    for (const kat of Object.keys(KELAYAKAN)) {
      document.querySelector(`[data-stat="${kat}"]`).textContent = d.kelayakan.filter((k) => k.kategori === kat).length;
    }
    const halte = d.akses.filter((a) => a.kategori === 'halte');
    document.querySelector('[data-stat="halte"]').textContent =
      `${halte.filter((a) => a.status_akses === 'Terjangkau').length}/${halte.length}`;
    renderAturan(d.kelayakan);
    renderJalur(d);
    renderAkses(d.akses, d.kelayakan);
    $('dash-status').remove();
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  } catch (err) {
    console.error(err);
    $('dash-status').textContent = err.message;
    $('dash-status').classList.add('error');
  }
}

init();
