import 'ol/ol.css';
import './style.css';

import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import Feature from 'ol/Feature.js';
import Point from 'ol/geom/Point.js';
import { circular } from 'ol/geom/Polygon.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import HeatmapLayer from 'ol/layer/Heatmap.js';
import OSM from 'ol/source/OSM.js';
import XYZ from 'ol/source/XYZ.js';
import VectorSource from 'ol/source/Vector.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import { fromLonLat, toLonLat } from 'ol/proj.js';
import { createEmpty, extend, isEmpty } from 'ol/extent.js';
import { defaults as defaultControls, ScaleLine, FullScreen } from 'ol/control.js';
import { Style, Fill, Stroke, Icon, Text, Circle as CircleStyle } from 'ol/style.js';

import {
  KATEGORI,
  KELAYAKAN,
  AKSES,
  jenisArea,
  dalamRadius,
  formatJarak,
  formatAngka,
} from './analysis.js';
import { muatData, kelompokFoto, perKode } from './data.js';
import { dataUriIkon, svgIkon } from './icons.js';
import {
  esc,
  waktuTempuh,
  badge,
  IKON,
  htmlHero,
  pasangHero,
  barisInfo,
  tombolAksi,
  urlRute,
  urlLokasi,
  urlRuteJalur,
  htmlProfil,
} from './ui.js';

/* ------------------------------------------------------------------ */
/* State aplikasi                                                       */
/* ------------------------------------------------------------------ */
const state = {
  radius: 200,
  heatRadius: 26,
  kategoriAktif: new Set(Object.keys(KATEGORI)),
  kelayakanAktif: new Set(Object.keys(KELAYAKAN)),
  aksesFilter: 'semua',
  queryMode: false,
  foto: new Map(), // kode objek -> daftar foto
  kelayakan: new Map(), // kode jalur -> baris v_kelayakan_jalur
  akses: new Map(), // kode titik -> baris v_akses_titik
  dalamBuffer: new Map(), // kode jalur -> semua titik di dalam buffer 100 m (v_titik_dalam_buffer)
  bufferTitik: new Map(), // kode titik -> jalur yang buffer-nya memuat titik ini
  mode: '2d', // '2d' (OpenLayers) atau '3d' (MapLibre)
  rows: null, // baris mentah dari Supabase, dipakai tampilan 3D
};

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Konversi baris Supabase -> fitur OpenLayers                          */
/* ------------------------------------------------------------------ */
const geojson = new GeoJSON();
function keFitur(rows) {
  return rows.map((r) => {
    const { geojson: g, ...props } = r;
    const f = new Feature({
      ...props,
      geometry: geojson.readGeometry(g, { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' }),
    });
    f.setId(r.kode);
    return f;
  });
}

/* ------------------------------------------------------------------ */
/* Basemap                                                              */
/* ------------------------------------------------------------------ */
const basemaps = {
  osm: new TileLayer({ source: new OSM(), visible: true }),
  carto: new TileLayer({
    visible: false,
    source: new XYZ({
      url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      attributions: '© OpenStreetMap contributors © CARTO',
      maxZoom: 20,
    }),
  }),
  satelit: new TileLayer({
    visible: false,
    source: new XYZ({
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attributions: 'Tiles © Esri — Esri, Maxar, Earthstar Geographics',
      maxZoom: 19,
    }),
  }),
};

/* ------------------------------------------------------------------ */
/* Style                                                                */
/* ------------------------------------------------------------------ */
// Animasi aliran pada jalur (dimatikan bila pengguna memilih "kurangi gerakan" di sistem operasinya)
const animasiAktif = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let aliran = 0;

const warnaKelayakan = (kode) => KELAYAKAN[state.kelayakan.get(kode)?.kategori]?.warna || '#64748B';
const jalurTampil = (kode) => state.kelayakanAktif.has(state.kelayakan.get(kode)?.kategori);

function hexKeRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function styleArea(feature, resolution) {
  const w = jenisArea(feature.get('jenis'));
  return new Style({
    fill: new Fill({ color: w.fill }),
    stroke: new Stroke({ color: w.stroke, width: 2 }),
    text:
      resolution < 2.5
        ? new Text({
            text: feature.get('nama'),
            font: '600 12px "Plus Jakarta Sans", system-ui, sans-serif',
            fill: new Fill({ color: '#0B3B2A' }),
            stroke: new Stroke({ color: '#fff', width: 3 }),
            overflow: true,
          })
        : undefined,
    zIndex: 1,
  });
}

function styleJalur(feature, resolution) {
  const kode = feature.getId();
  if (!jalurTampil(kode)) return null;
  const warna = warnaKelayakan(kode);
  const gaya = [
    new Style({ stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 8, lineCap: 'round' }) }),
    new Style({ stroke: new Stroke({ color: warna, width: 4.5, lineCap: 'round', lineJoin: 'round' }) }),
  ];
  // Animasi aliran: titik-titik putih bergerak dari titik awal ke titik akhir jalur
  if (animasiAktif) {
    gaya.push(
      new Style({
        stroke: new Stroke({
          color: 'rgba(255,255,255,0.9)',
          width: 2.2,
          lineCap: 'round',
          lineDash: [0.1, 16],
          lineDashOffset: -aliran,
        }),
      }),
    );
  }
  if (resolution < 6) {
    gaya.push(
      new Style({
        text: new Text({
          text: feature.get('kecamatan') || feature.get('nama'),
          placement: 'line',
          font: '700 12px "Plus Jakarta Sans", system-ui, sans-serif',
          fill: new Fill({ color: '#15202b' }),
          stroke: new Stroke({ color: '#fff', width: 4 }),
          offsetY: -12,
        }),
      }),
    );
  }
  return gaya;
}

function styleBuffer(feature) {
  const kode = feature.getId();
  if (!jalurTampil(kode)) return null;
  const warna = warnaKelayakan(kode);
  return new Style({
    fill: new Fill({ color: hexKeRgba(warna, 0.12) }),
    stroke: new Stroke({ color: hexKeRgba(warna, 0.9), width: 1.5, lineDash: [6, 5] }),
  });
}

const cacheIkon = {};
function ikonStyle(kategori, terjangkau) {
  const key = `${kategori}|${terjangkau}`;
  if (!cacheIkon[key]) {
    cacheIkon[key] = new Style({
      image: new Icon({
        src: dataUriIkon(kategori, KATEGORI[kategori]?.warna || '#94A3B8', 40),
        scale: terjangkau ? 0.8 : 0.62,
        opacity: terjangkau ? 1 : 0.55,
      }),
      zIndex: terjangkau ? 3 : 2,
    });
  }
  return cacheIkon[key];
}

const statusAkses = (kode) => state.akses.get(kode)?.status_akses;

function titikTampil(feature) {
  if (!state.kategoriAktif.has(feature.get('kategori'))) return false;
  return state.aksesFilter === 'semua' || statusAkses(feature.getId()) === state.aksesFilter;
}

function styleTitik(feature) {
  if (!titikTampil(feature)) return null;
  return ikonStyle(feature.get('kategori'), statusAkses(feature.getId()) === 'Terjangkau');
}

const styleQuery = [
  new Style({
    fill: new Fill({ color: 'rgba(242, 183, 5, 0.12)' }),
    stroke: new Stroke({ color: '#B45309', width: 2, lineDash: [2, 6], lineCap: 'round' }),
  }),
];
const stylePusatQuery = new Style({
  image: new CircleStyle({ radius: 6, fill: new Fill({ color: '#B45309' }), stroke: new Stroke({ color: '#fff', width: 2 }) }),
});

const styleSorot = new Style({
  image: new CircleStyle({ radius: 20, stroke: new Stroke({ color: '#F2B705', width: 3 }), fill: new Fill({ color: 'rgba(242,183,5,0.15)' }) }),
  stroke: new Stroke({ color: '#F2B705', width: 3 }),
  zIndex: 10,
});

/* ------------------------------------------------------------------ */
/* Layer                                                                */
/* ------------------------------------------------------------------ */
const areaSource = new VectorSource();
const jalurSource = new VectorSource();
const titikSource = new VectorSource();
const bufferSource = new VectorSource();
const heatSource = new VectorSource();
const querySource = new VectorSource();
const sorotSource = new VectorSource();

const areaLayer = new VectorLayer({ source: areaSource, style: styleArea, zIndex: 10 });
const bufferLayer = new VectorLayer({ source: bufferSource, style: styleBuffer, zIndex: 15 });
const jalurLayer = new VectorLayer({ source: jalurSource, style: styleJalur, zIndex: 20 });
const heatLayer = new HeatmapLayer({
  source: heatSource,
  radius: state.heatRadius,
  blur: Math.round(state.heatRadius * 1.2),
  opacity: 0.8,
  visible: false,
  zIndex: 25,
});
const titikLayer = new VectorLayer({ source: titikSource, style: styleTitik, zIndex: 30 });
const queryLayer = new VectorLayer({
  source: querySource,
  style: (f) => (f.get('_q') === 'pusat' ? stylePusatQuery : styleQuery),
  zIndex: 35,
});
const sorotLayer = new VectorLayer({ source: sorotSource, style: styleSorot, zIndex: 40 });

/* ------------------------------------------------------------------ */
/* Peta                                                                 */
/* ------------------------------------------------------------------ */
const map = new OlMap({
  target: 'map',
  layers: [...Object.values(basemaps), areaLayer, bufferLayer, jalurLayer, heatLayer, titikLayer, queryLayer, sorotLayer],
  controls: defaultControls().extend([new ScaleLine({ units: 'metric' }), new FullScreen()]),
  view: new View({ center: fromLonLat([101.4475, 0.525]), zoom: 13, maxZoom: 20 }),
});

/* ------------------------------------------------------------------ */
/* Analisis di sisi web: heatmap & query radius                         */
/* ------------------------------------------------------------------ */
function perbaruiHeatmap() {
  heatSource.clear();
  heatSource.addFeatures(
    titikSource
      .getFeatures()
      .filter(titikTampil)
      .map((f) => new Feature({ geometry: f.getGeometry().clone() })),
  );
}

function queryDi(coord3857) {
  const pusat = toLonLat(coord3857);
  const kandidat = titikSource
    .getFeatures()
    .filter(titikTampil)
    .map((f) => ({ kode: f.getId(), nama: f.get('nama'), kategori: f.get('kategori'), coord: toLonLat(f.getGeometry().getCoordinates()) }));
  const hasil = dalamRadius(pusat, kandidat, state.radius);

  querySource.clear();
  querySource.addFeature(
    new Feature({ geometry: circular(pusat, state.radius, 72).transform('EPSG:4326', 'EPSG:3857'), _q: 'area' }),
  );
  querySource.addFeature(new Feature({ geometry: new Point(coord3857), _q: 'pusat' }));

  const perKategori = {};
  for (const r of hasil) perKategori[r.item.kategori] = (perKategori[r.item.kategori] || 0) + 1;

  let html = `<div class="d-body">
    <p class="d-jenis">Hasil query radius</p>
    <h2>${hasil.length} fasilitas dalam ${state.radius} m</h2>
    <p class="d-sub">Pusat ${pusat[1].toFixed(5)}, ${pusat[0].toFixed(5)}</p>`;
  if (hasil.length) {
    html += `<div class="d-chips">${Object.entries(perKategori)
      .map(([k, n]) => `<span class="pill" style="--c:${KATEGORI[k].warna}">${n} ${esc(KATEGORI[k].label)}</span>`)
      .join('')}</div>${daftarTitik(hasil.map((r) => ({ ...r.item, jarak: r.jarak })))}`;
  } else {
    html += '<p class="d-desc">Tidak ada fasilitas (sesuai filter) dalam radius ini. Coba perbesar radius di tab Analisis.</p>';
  }
  tampilkanDetail(html + '</div>', { coord: coord3857, kunci: null });
}

/* ------------------------------------------------------------------ */
/* Panel detail (gaya Google Maps)                                      */
/* ------------------------------------------------------------------ */
const detailEl = $('detail');
const detailIsi = $('detail-isi');
const riwayat = []; // tumpukan kode objek yang pernah dibuka, untuk tombol kembali
let kunciAktif = null;
$('detail-kembali').innerHTML = IKON.kembali;

const diMobile = () => window.matchMedia('(max-width: 860px)').matches;

/** Ruang peta yang tertutup panel: [kanan, bawah] dalam piksel. */
function tutupanPanel() {
  if (!detailEl.classList.contains('buka')) return [0, 0];
  return diMobile() ? [0, detailEl.offsetHeight] : [detailEl.offsetWidth + 24, 0];
}

/** Padding fit view agar objek tidak tertutup panel. */
function paddingPeta() {
  const [kanan, bawah] = tutupanPanel();
  return [70, 50 + kanan, 50 + bawah, 50];
}

/** Pusatkan koordinat di bagian peta yang tidak tertutup panel. */
function pusatkan(coord, zoom) {
  const view = map.getView();
  const [kanan, bawah] = tutupanPanel();
  const z = zoom ?? view.getZoom();
  const res = view.getResolutionForZoom(z);
  // titik tengah area peta yang tidak tertutup panel
  const center = [coord[0] + (kanan / 2) * res, coord[1] - (bawah / 2) * res];
  view.animate({ center, zoom: z, duration: 450 });
}

/** Geser peta hanya jika titik yang diklik akan tertutup panel. */
function pastikanTerlihat(coord) {
  const px = map.getPixelFromCoordinate(coord);
  if (!px) return;
  const [w, h] = map.getSize();
  const [kanan, bawah] = tutupanPanel();
  if (px[0] > w - kanan - 30 || px[1] > h - bawah - 30) pusatkan(coord);
}

function tampilkanDetail(html, { coord, kunci, dariPanel = false }) {
  // Riwayat hanya bertambah saat berpindah lewat tautan di dalam panel (seperti tombol kembali Google Maps)
  if (dariPanel && kunciAktif && kunciAktif !== kunci) riwayat.push(kunciAktif);
  else if (!dariPanel) riwayat.length = 0;
  kunciAktif = kunci;
  detailIsi.innerHTML = html;
  detailIsi.scrollTop = 0;
  pasangHero(detailIsi);
  detailIsi.querySelectorAll('[data-kode]').forEach((n) =>
    n.addEventListener('click', (e) => {
      e.preventDefault();
      fokus(n.dataset.kode, { dariPanel: true });
    }),
  );
  detailIsi.querySelectorAll('[data-aksi]').forEach((b) => b.addEventListener('click', () => jalankanAksi(b)));
  $('detail-kembali').hidden = riwayat.length === 0;
  detailEl.classList.add('buka');
  detailEl.setAttribute('aria-hidden', 'false');
  document.body.classList.add('detail-buka');
  if (coord) requestAnimationFrame(() => pastikanTerlihat(coord));
}

function tutupDetail() {
  peta3d?.sorot(null);
  detailEl.classList.remove('buka');
  detailEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('detail-buka');
  sorotSource.clear();
  riwayat.length = 0;
  kunciAktif = null;
}
$('detail-tutup').addEventListener('click', tutupDetail);
$('detail-kembali').addEventListener('click', () => {
  const k = riwayat.pop();
  if (!k) return;
  kunciAktif = null;
  fokus(k, { dariPanel: true });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && detailEl.classList.contains('buka')) tutupDetail();
});

async function jalankanAksi(btn) {
  const [aksi, nilai] = btn.dataset.aksi.split(':');
  if (aksi === 'zoom') fokus(nilai, { hanyaZoom: true });
  if (aksi === 'salin') {
    try {
      await navigator.clipboard.writeText(nilai.replace('|', ', '));
      btn.querySelector('small').textContent = 'Tersalin';
    } catch {
      btn.querySelector('small').textContent = nilai.replace('|', ', ');
    }
  }
}

const badgeKelayakan = (k) => badge(k, KELAYAKAN[k]?.warna);
const badgeAkses = (s) => badge(s, s === 'Terjangkau' ? AKSES[s].warna : '#64748B');
const lonlatDari = (f) => toLonLat(f.getGeometry().getCoordinates());
const teksKoordinat = ([lon, lat]) => `${lat.toFixed(6)}|${lon.toFixed(6)}`;

/** Daftar titik yang bisa diklik (ikon + nama + jarak). */
function daftarTitik(items, judulKosong = '') {
  if (!items.length) return judulKosong ? `<p class="d-kosong">${judulKosong}</p>` : '';
  return `<ul class="d-list">${items
    .map(
      (t) => `<li><a href="#" data-kode="${esc(t.kode)}">
        <span class="d-list-ikon">${svgIkon(t.kategori, KATEGORI[t.kategori].warna, 26)}</span>
        <span class="d-list-nama">${esc(t.nama)}<small>${esc(KATEGORI[t.kategori].label)}</small></span>
        <b>${formatJarak(t.jarak)}</b></a></li>`,
    )
    .join('')}</ul>`;
}

/**
 * SEMUA titik yang berada di dalam buffer 100 m sebuah jalur (hasil ST_DWithin di PostGIS),
 * termasuk titik yang jalur terdekatnya adalah jalur lain. Diurutkan dari yang paling dekat ke jalur.
 */
function titikDalamBuffer(kodeJalur) {
  return (state.dalamBuffer.get(kodeJalur) || [])
    .map((b) => ({ kode: b.kode, nama: b.nama, kategori: b.kategori, jarak: b.jarak_m, posisi_m: b.posisi_m }))
    .sort((a, b) => a.jarak - b.jarak);
}

/** Profil jalur (posisi fasilitas dari titik awal) untuk panel detail. */
function profilJalur(f) {
  const kode = f.getId();
  const titik = [...(state.dalamBuffer.get(kode) || [])].sort((a, b) => a.posisi_m - b.posisi_m);
  return htmlProfil({
    panjang: Number(f.get('panjang_m')),
    titik,
    awal: f.get('titik_awal'),
    akhir: f.get('titik_akhir'),
    warna: warnaKelayakan(kode),
    kategori: KATEGORI,
    ikon: svgIkon,
    jarakFmt: formatJarak,
  });
}

function htmlTitik(f) {
  const kode = f.getId();
  const kat = f.get('kategori');
  const warna = KATEGORI[kat].warna;
  const a = state.akses.get(kode);
  const ll = lonlatDari(f);
  const status = f.get('status_operasional');
  let html = htmlHero(state.foto.get(kode), warna, svgIkon(kat, warna, 56));
  html += `<div class="d-body">
    <p class="d-jenis">${esc(KATEGORI[kat].label)}</p>
    <h2>${esc(f.get('nama'))}</h2>
    <p class="d-sub">${esc(kode)}${a ? ` · ${formatJarak(a.jarak_ke_jalur_m)} dari jalur pedestrian` : ''}</p>
    <div class="d-chips">${a ? badgeAkses(a.status_akses) : ''}${
      kat === 'halte' && status ? badge(`Halte ${status}`, status === 'aktif' ? '#0E7C7B' : '#DC2626') : ''
    }</div>
    <div class="d-aksi">
      ${tombolAksi({ ikon: IKON.rute, label: 'Rute jalan kaki', href: urlRute(ll), utama: true })}
      ${tombolAksi({ ikon: IKON.pin, label: 'Google Maps', href: urlLokasi(ll) })}
      ${tombolAksi({ ikon: IKON.zoom, label: 'Perbesar', aksi: `zoom:${kode}` })}
      ${tombolAksi({ ikon: IKON.salin, label: 'Salin koordinat', aksi: `salin:${teksKoordinat(ll)}` })}
    </div>
    ${f.get('deskripsi') ? `<p class="d-desc">${esc(f.get('deskripsi'))}</p>` : ''}
    <ul class="d-info">
      ${barisInfo(IKON.pin, esc(f.get('alamat')), 'Alamat')}
      ${kat === 'halte' ? barisInfo(IKON.status, esc(status), 'Status operasional') : ''}
      ${
        (state.bufferTitik.get(kode) || []).length
          ? barisInfo(
              IKON.jalan,
              state.bufferTitik
                .get(kode)
                .map((b) => `<a href="#" data-kode="${esc(b.jalur)}">${esc(state.kelayakan.get(b.jalur)?.nama || b.jalur)}</a> · ${formatJarak(b.jarak_m)}`)
                .join('<br>'),
              'Di dalam buffer 100 m jalur pedestrian',
            )
          : a
            ? barisInfo(
                IKON.jalan,
                `<a href="#" data-kode="${esc(a.jalur_terdekat)}">${esc(a.nama_jalur_terdekat)}</a> · ${formatJarak(a.jarak_ke_jalur_m)}`,
                'Jalur terdekat · di luar buffer 100 m',
              )
            : ''
      }
      ${barisInfo(IKON.gunung, f.get('elevasi_m') != null ? `${formatAngka(f.get('elevasi_m'), 1)} m` : null, 'Elevasi')}
      ${barisInfo(IKON.globe, `${ll[1].toFixed(6)}, ${ll[0].toFixed(6)}`, 'Koordinat')}
    </ul></div>`;
  return html;
}

function htmlJalur(f) {
  const kode = f.getId();
  const k = state.kelayakan.get(kode) || {};
  const warna = warnaKelayakan(kode);
  const coords = f.getGeometry().getCoordinates();
  const lonlat = coords.map((c) => toLonLat(c));
  const garis = `<svg viewBox="0 0 60 60" width="56" height="56"><path d="M8 50 C 20 10, 40 50, 52 10" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`;
  let html = htmlHero(state.foto.get(kode), warna, garis);
  html += `<div class="d-body">
    <p class="d-jenis">Jalur pedestrian · Kecamatan ${esc(f.get('kecamatan') || '–')}</p>
    <h2>${esc(f.get('nama'))}</h2>
    <p class="d-sub">${esc(kode)} · ${formatJarak(f.get('panjang_m'))} · ±${waktuTempuh(f.get('panjang_m'))} jalan kaki</p>
    <div class="d-aksi">
      ${tombolAksi({ ikon: IKON.rute, label: 'Rute di Google Maps', href: urlRuteJalur(lonlat), utama: true })}
      ${tombolAksi({ ikon: IKON.pin, label: 'Ke titik awal', href: urlRute(lonlat[0]) })}
      ${tombolAksi({ ikon: IKON.zoom, label: 'Perbesar', aksi: `zoom:${kode}` })}
      ${tombolAksi({ ikon: IKON.grafik, label: 'Dashboard', href: `./dashboard.html#${kode}` })}
    </div>
    <div class="d-kelayakan" style="--c:${warna}">
      ${badgeKelayakan(k.kategori)}
      <p>${esc(k.alasan || '')}</p>
      <div class="d-angka">
        <div><b>${k.halte_20m ?? 0}</b><span>halte ≤ 20 m</span></div>
        <div><b>${k.halte_100m ?? 0}</b><span>halte ≤ 100 m</span></div>
        <div><b>${k.penyeberangan_100m ?? 0}</b><span>penyeberangan</span></div>
      </div>
    </div>
    ${
      f.get('titik_awal') || f.get('titik_akhir')
        ? `<div class="d-rute">
            <div class="d-rute-baris"><i></i><div>${esc(f.get('titik_awal') || '–')}<small>Titik awal</small></div></div>
            <div class="d-rute-tengah">${IKON.orang}<span>${formatJarak(f.get('panjang_m'))} · ±${waktuTempuh(f.get('panjang_m'))}</span></div>
            <div class="d-rute-baris akhir"><i></i><div>${esc(f.get('titik_akhir') || '–')}<small>Titik akhir</small></div></div>
          </div>`
        : ''
    }
    ${f.get('deskripsi') ? `<p class="d-desc">${esc(f.get('deskripsi'))}</p>` : ''}
    <section class="d-sec"><h3>Profil jalur</h3>${profilJalur(f)}</section>
    <ul class="d-info">
      ${barisInfo(IKON.pin, esc(f.get('alamat_lengkap')), 'Alamat')}
      ${barisInfo(IKON.penggaris, `${formatAngka(f.get('panjang_m'), 1)} m · ${coords.length} titik GPS`, 'Panjang jalur (UTM 47N, sama dengan ArcGIS)')}
      ${barisInfo(IKON.jam, `±${waktuTempuh(f.get('panjang_m'))}`, 'Waktu tempuh jalan kaki (4,5 km/jam)')}
    </ul>
  </div>`;
  return html;
}

function htmlArea(f) {
  const kode = f.getId();
  const w = jenisArea(f.get('jenis'));
  const ll = toLonLat(f.getGeometry().getInteriorPoint().getCoordinates());
  const daun = `<svg viewBox="0 0 60 60" width="56" height="56"><path d="M30 52V26M30 26c-10 0-16-8-16-16 10 0 16 6 16 16zm0 6c8 0 14-6 14-14-8 0-14 5-14 14z" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round"/></svg>`;
  let html = htmlHero(state.foto.get(kode), w.stroke, daun);
  html += `<div class="d-body">
    <p class="d-jenis">${esc(w.label)}</p>
    <h2>${esc(f.get('nama'))}</h2>
    <p class="d-sub">${esc(kode)} · ${formatAngka(f.get('luas_m2'))} m²</p>
    <div class="d-chips">${f.get('akses_publik') ? badge(`Akses publik: ${f.get('akses_publik')}`, f.get('akses_publik') === 'ya' ? '#16A34A' : '#B45309') : ''}</div>
    <div class="d-aksi">
      ${tombolAksi({ ikon: IKON.rute, label: 'Rute jalan kaki', href: urlRute(ll), utama: true })}
      ${tombolAksi({ ikon: IKON.pin, label: 'Google Maps', href: urlLokasi(ll) })}
      ${tombolAksi({ ikon: IKON.zoom, label: 'Perbesar', aksi: `zoom:${kode}` })}
      ${tombolAksi({ ikon: IKON.salin, label: 'Salin koordinat', aksi: `salin:${teksKoordinat(ll)}` })}
    </div>
    ${f.get('deskripsi') ? `<p class="d-desc">${esc(f.get('deskripsi'))}</p>` : ''}
    <ul class="d-info">
      ${barisInfo(IKON.pin, esc(f.get('alamat_lengkap')), 'Alamat')}
      ${barisInfo(IKON.jam, esc(f.get('jam_akses')), 'Jam akses')}
      ${barisInfo(IKON.pintu, esc(f.get('akses_publik')), 'Akses publik')}
      ${barisInfo(IKON.penggaris, `${formatAngka(f.get('luas_m2'))} m² · keliling ${formatJarak(f.get('keliling_m'))}`, 'Luas')}
    </ul></div>`;
  return html;
}

/** Detail buffer: informasi pedestrian di dalam jangkauan 100 m jalur. */
function htmlBuffer(f) {
  const kode = f.getId();
  const k = state.kelayakan.get(kode) || {};
  const warna = warnaKelayakan(kode);
  return `<div class="d-body">
    <p class="d-jenis">Analisis buffer 100 m</p>
    <h2>${esc(f.get('nama'))}</h2>
    <p class="d-sub">${esc(kode)} · Kecamatan ${esc(k.kecamatan || '–')}</p>
    <div class="d-kelayakan" style="--c:${warna}">
      ${badgeKelayakan(k.kategori)}
      <p>${esc(k.alasan || '')}</p>
      <div class="d-angka">
        <div><b>${k.halte_20m ?? 0}</b><span>halte ≤ 20 m</span></div>
        <div><b>${k.halte_100m ?? 0}</b><span>halte ≤ 100 m</span></div>
        <div><b>${k.penyeberangan_100m ?? 0}</b><span>penyeberangan</span></div>
      </div>
    </div>
    <section class="d-sec"><h3>Fasilitas pedestrian di dalam buffer</h3>${daftarTitik(
      titikDalamBuffer(kode),
      'Tidak ada halte maupun fasilitas pedestrian yang tercatat di dalam buffer ini.',
    )}</section>
    <a class="d-link" href="#" data-kode="${esc(kode)}">Buka detail jalur →</a>
  </div>`;
}

function sorot(feature) {
  sorotSource.clear();
  sorotSource.addFeature(new Feature({ geometry: feature.getGeometry().clone() }));
}

/** Buka detail objek berdasarkan kode lalu arahkan peta ke sana. */
function fokus(kode, { hanyaZoom = false, dariPanel = false } = {}) {
  if (kode.startsWith('buffer:')) kode = kode.slice(7);
  const view = map.getView();
  const t = titikSource.getFeatureById(kode);
  const j = jalurSource.getFeatureById(kode);
  const ar = areaSource.getFeatureById(kode);
  const f = t || j || ar;
  if (!f) return;
  sorot(f);
  if (!hanyaZoom) tampilkanDetail(t ? htmlTitik(f) : j ? htmlJalur(f) : htmlArea(f), { kunci: kode, dariPanel });
  requestAnimationFrame(() => {
    if (state.mode === '3d' && peta3d) {
      peta3d.sorot(kode);
      peta3d.terbang(kode, padding3d());
    } else if (t) pusatkan(t.getGeometry().getCoordinates(), Math.max(view.getZoom(), 17));
    else view.fit(f.getGeometry().getExtent(), { padding: paddingPeta(), duration: 450, maxZoom: 17 });
  });
  if (diMobile()) document.body.classList.remove('panel-open');
}

/* ------------------------------------------------------------------ */
/* Interaksi peta                                                       */
/* ------------------------------------------------------------------ */
const layerUtama = [titikLayer, jalurLayer, areaLayer];

function cariFitur(pixel) {
  const opsi = (layers) => ({ layerFilter: (l) => layers.includes(l), hitTolerance: 5 });
  return (
    map.forEachFeatureAtPixel(pixel, (f, l) => ({ f, l }), opsi(layerUtama)) ||
    map.forEachFeatureAtPixel(pixel, (f, l) => ({ f, l }), opsi([bufferLayer]))
  );
}

map.on('singleclick', (evt) => {
  if (state.queryMode) {
    sorotSource.clear();
    queryDi(evt.coordinate);
    return;
  }
  const hit = cariFitur(evt.pixel);
  if (!hit) {
    tutupDetail();
    return;
  }
  const { f, l } = hit;
  if (l === bufferLayer) {
    sorotSource.clear();
    tampilkanDetail(htmlBuffer(f), { coord: evt.coordinate, kunci: `buffer:${f.getId()}` });
    return;
  }
  sorot(f);
  const html = l === titikLayer ? htmlTitik(f) : l === jalurLayer ? htmlJalur(f) : htmlArea(f);
  const coord = l === titikLayer ? f.getGeometry().getCoordinates() : evt.coordinate;
  tampilkanDetail(html, { coord, kunci: f.getId() });
});

map.on('pointermove', (evt) => {
  if (evt.dragging) return;
  const target = map.getTargetElement();
  if (state.queryMode) {
    target.style.cursor = 'crosshair';
    return;
  }
  const hit = map.hasFeatureAtPixel(evt.pixel, {
    layerFilter: (l) => [...layerUtama, bufferLayer].includes(l),
    hitTolerance: 5,
  });
  target.style.cursor = hit ? 'pointer' : '';
});

function zoomSemua() {
  if (state.mode === '3d' && peta3d) {
    peta3d.semua(padding3d());
    return;
  }
  const ext = createEmpty();
  for (const s of [areaSource, bufferSource, titikSource]) if (s.getFeatures().length) extend(ext, s.getExtent());
  if (!isEmpty(ext)) map.getView().fit(ext, { padding: paddingPeta(), duration: 400, maxZoom: 17 });
}
$('btn-fit').addEventListener('click', zoomSemua);

/* ------------------------------------------------------------------ */
/* Panel: tab, layer, filter                                            */
/* ------------------------------------------------------------------ */
document.querySelectorAll('.tab').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-body').forEach((b) => b.classList.toggle('active', b.id === btn.dataset.tab));
  }),
);
$('btn-panel').addEventListener('click', () => document.body.classList.toggle('panel-open'));

$('basemap').addEventListener('change', (e) => {
  for (const [k, l] of Object.entries(basemaps)) l.setVisible(k === e.target.value);
});

const ikat = (id, layer) =>
  $(id).addEventListener('change', (e) => {
    layer.setVisible(e.target.checked);
    renderLegenda();
    sinkron3d();
  });
ikat('lyr-titik', titikLayer);
ikat('lyr-jalur', jalurLayer);
ikat('lyr-area', areaLayer);
ikat('lyr-buffer', bufferLayer);

function setHeat(on) {
  heatLayer.setVisible(on);
  $('lyr-heat').checked = on;
  $('lyr-heat-2').checked = on;
  renderLegenda();
}
$('lyr-heat').addEventListener('change', (e) => setHeat(e.target.checked));
$('lyr-heat-2').addEventListener('change', (e) => setHeat(e.target.checked));

function renderFilterKategori() {
  const jumlah = {};
  for (const f of titikSource.getFeatures()) jumlah[f.get('kategori')] = (jumlah[f.get('kategori')] || 0) + 1;
  $('filter-kategori').innerHTML = Object.entries(KATEGORI)
    .filter(([k]) => jumlah[k])
    .map(
      ([k, m]) => `<label class="check">
        <input type="checkbox" data-kat="${k}" ${state.kategoriAktif.has(k) ? 'checked' : ''} />
        <span class="ikon-mini">${svgIkon(k, m.warna, 20)}</span><span>${esc(m.label)}</span><em>${jumlah[k]}</em>
      </label>`,
    )
    .join('');
  $('filter-kategori')
    .querySelectorAll('input[data-kat]')
    .forEach((cb) =>
      cb.addEventListener('change', () => {
        if (cb.checked) state.kategoriAktif.add(cb.dataset.kat);
        else state.kategoriAktif.delete(cb.dataset.kat);
        filterBerubah();
      }),
    );
}

function renderFilterKelayakan() {
  const jumlah = {};
  for (const k of state.kelayakan.values()) jumlah[k.kategori] = (jumlah[k.kategori] || 0) + 1;
  $('filter-kelayakan').innerHTML = Object.entries(KELAYAKAN)
    .map(
      ([k, m]) => `<label class="check">
        <input type="checkbox" data-kel="${k}" ${state.kelayakanAktif.has(k) ? 'checked' : ''} />
        <span class="ikon-mini"><span class="lg-line" style="--c:${m.warna}"></span></span><span>${k}</span><em>${jumlah[k] || 0}</em>
      </label>`,
    )
    .join('');
  $('filter-kelayakan')
    .querySelectorAll('input[data-kel]')
    .forEach((cb) =>
      cb.addEventListener('change', () => {
        if (cb.checked) state.kelayakanAktif.add(cb.dataset.kel);
        else state.kelayakanAktif.delete(cb.dataset.kel);
        jalurLayer.changed();
        bufferLayer.changed();
        tutupDetail();
        sinkron3d();
      }),
    );
}

function setSemuaKategori(on) {
  state.kategoriAktif = new Set(on ? Object.keys(KATEGORI) : []);
  $('filter-kategori').querySelectorAll('input[data-kat]').forEach((cb) => (cb.checked = on));
  filterBerubah();
}
$('kat-semua').addEventListener('click', () => setSemuaKategori(true));
$('kat-kosong').addEventListener('click', () => setSemuaKategori(false));

$('akses-filter').addEventListener('change', (e) => {
  state.aksesFilter = e.target.value;
  filterBerubah();
});

function filterBerubah() {
  sinkron3d();
  titikLayer.changed();
  perbaruiHeatmap();
  tutupDetail();
  querySource.clear();
}

$('radius').addEventListener('input', (e) => {
  state.radius = Number(e.target.value);
  $('radius-val').textContent = `${state.radius} m`;
  querySource.clear();
});

$('heat-radius').addEventListener('input', (e) => {
  state.heatRadius = Number(e.target.value);
  $('heat-radius-val').textContent = `${state.heatRadius} px`;
  heatLayer.setRadius(state.heatRadius);
  heatLayer.setBlur(Math.round(state.heatRadius * 1.2));
});

$('btn-query').addEventListener('click', () => {
  state.queryMode = !state.queryMode;
  $('btn-query').classList.toggle('on', state.queryMode);
  $('btn-query').textContent = state.queryMode ? 'Matikan query radius' : 'Aktifkan query radius';
  $('query-hint').hidden = !state.queryMode;
  if (!state.queryMode) {
    querySource.clear();
    tutupDetail();
  }
});

/* ------------------------------------------------------------------ */
/* Mode 3D (MapLibre) — dimuat hanya saat tombol 3D pertama kali diklik  */
/* ------------------------------------------------------------------ */
let peta3d = null;
const el3d = $('peta3d');

/** Padding kamera 3D agar objek tidak tertutup panel detail. */
function padding3d() {
  const [kanan, bawah] = tutupanPanel();
  return { top: 70, left: 50, right: 50 + kanan, bottom: 50 + bawah };
}

/** Terapkan filter & visibilitas layer 2D ke tampilan 3D. */
function sinkron3d() {
  if (!peta3d) return;
  peta3d.filter({ kategori: state.kategoriAktif, akses: state.aksesFilter, kelayakan: state.kelayakanAktif });
  peta3d.tampilLapis({
    titik: titikLayer.getVisible(),
    jalur: jalurLayer.getVisible(),
    area: areaLayer.getVisible(),
    buffer: bufferLayer.getVisible(),
  });
}

/** Klik objek di peta 3D -> panel detail yang sama dengan 2D. */
function klik3d(jenis, kode) {
  if (!jenis) {
    tutupDetail();
    return;
  }
  if (jenis === 'buffer') {
    const f = bufferSource.getFeatureById(kode);
    peta3d.sorot(null);
    if (f) tampilkanDetail(htmlBuffer(f), { kunci: `buffer:${kode}` });
    return;
  }
  const f = (jenis === 'titik' ? titikSource : jenis === 'jalur' ? jalurSource : areaSource).getFeatureById(kode);
  if (!f) return;
  peta3d.sorot(kode);
  tampilkanDetail(jenis === 'titik' ? htmlTitik(f) : jenis === 'jalur' ? htmlJalur(f) : htmlArea(f), { kunci: kode });
}

function setTombolMode(mode, sibuk = false) {
  document.querySelectorAll('.mode-peta button').forEach((b) => {
    const aktif = b.dataset.mode === mode;
    b.classList.toggle('aktif', aktif);
    b.setAttribute('aria-pressed', String(aktif));
    b.disabled = sibuk;
  });
  const tombol3d = document.querySelector('.mode-peta [data-mode="3d"]');
  tombol3d.textContent = sibuk ? 'Memuat…' : '3D';
}

/** Fitur yang hanya ada di 2D dinonaktifkan selama mode 3D. */
function aturFitur2d(aktif) {
  for (const id of ['btn-query', 'lyr-heat', 'lyr-heat-2', 'heat-radius', 'radius', 'basemap']) {
    $(id).disabled = !aktif;
    $(id).title = aktif ? '' : 'Hanya tersedia di tampilan 2D';
  }
  if (!aktif) {
    if (state.queryMode) $('btn-query').click();
    if (heatLayer.getVisible()) setHeat(false);
  }
}

async function keMode(mode) {
  if (mode === state.mode || !state.rows) return;
  const view = map.getView();
  if (mode === '3d') {
    const kamera = { center: toLonLat(view.getCenter()), zoom: view.getZoom() - 1 };
    try {
      if (!peta3d) {
        setTombolMode('2d', true);
        el3d.hidden = false;
        const { buatPeta3D } = await import('./peta3d.js');
        peta3d = await buatPeta3D({
          container: el3d,
          kamera,
          data: { ...state.rows, kelayakan: state.kelayakan, akses: state.akses },
          warna: {
            kategori: (k) => KATEGORI[k]?.warna || '#94A3B8',
            kelayakan: warnaKelayakan,
            area: jenisArea,
          },
          onKlik: klik3d,
        });
      } else {
        el3d.hidden = false;
        peta3d.pindahKe(kamera);
      }
    } catch (err) {
      console.error(err);
      el3d.hidden = true;
      setTombolMode('2d');
      tampilkanPesan('Tampilan 3D tidak dapat dimuat. Periksa koneksi internet (peta dasar 3D diambil dari OpenFreeMap).');
      return;
    }
    state.mode = '3d';
    document.body.classList.add('mode-3d');
    $('map').style.visibility = 'hidden';
    peta3d.ubahUkuran();
    sinkron3d();
    const kodeAktif = kunciAktif?.replace('buffer:', '');
    if (kodeAktif) peta3d.sorot(kodeAktif);
    aturFitur2d(false);
  } else {
    const k = peta3d.kamera();
    state.mode = '2d';
    document.body.classList.remove('mode-3d');
    el3d.hidden = true;
    $('map').style.visibility = '';
    map.updateSize();
    view.setRotation(0);
    view.setCenter(fromLonLat(k.center));
    view.setZoom(k.zoom + 1);
    aturFitur2d(true);
  }
  setTombolMode(state.mode);
  renderLegenda();
}
document.querySelectorAll('.mode-peta button').forEach((b) => b.addEventListener('click', () => keMode(b.dataset.mode)));

/** Pesan singkat di atas peta. */
function tampilkanPesan(teks) {
  const el = $('query-hint');
  el.textContent = teks;
  el.hidden = false;
  el.classList.add('pesan');
  setTimeout(() => {
    el.hidden = !state.queryMode;
    el.classList.remove('pesan');
    el.textContent = 'Mode query aktif · klik peta untuk mencari fasilitas dalam radius';
  }, 6000);
}

/* ------------------------------------------------------------------ */
/* Hasil & legenda                                                      */
/* ------------------------------------------------------------------ */
function renderHasil() {
  const kel = [...state.kelayakan.values()].sort(
    (a, b) => KELAYAKAN[a.kategori].urutan - KELAYAKAN[b.kategori].urutan || a.kode.localeCompare(b.kode),
  );
  const n = (kat) => kel.filter((k) => k.kategori === kat).length;
  $('ringkasan-kelayakan').innerHTML = Object.entries(KELAYAKAN)
    .map(([k, m]) => `<div class="stat" style="--c:${m.warna}"><b>${n(k)}</b><span>${k}</span></div>`)
    .join('');
  $('tabel-kelayakan').innerHTML = kel
    .map(
      (k) => `<tr data-kode="${esc(k.kode)}">
        <td><b>${esc(k.kecamatan || '–')}</b><br><span class="muted">${esc(k.nama)}</span></td>
        <td>${badgeKelayakan(k.kategori)}</td></tr>`,
    )
    .join('');

  const akses = [...state.akses.values()].sort((a, b) => a.jarak_ke_jalur_m - b.jarak_ke_jalur_m);
  const hitung = (pred) => {
    const sub = akses.filter(pred);
    return [sub.filter((a) => a.status_akses === 'Terjangkau').length, sub.length];
  };
  const [hT, hN] = hitung((a) => a.kategori === 'halte');
  const [fT, fN] = hitung((a) => a.kategori !== 'halte');
  const persen = (a, b) => (b ? `${String(Math.round((a / b) * 10000) / 100).replace('.', ',')}%` : '–');
  $('ringkasan-akses').innerHTML = `
    <div class="stat" style="--c:${AKSES.Terjangkau.warna}"><b>${hT}/${hN}</b><span>halte terjangkau (${persen(hT, hN)})</span></div>
    <div class="stat" style="--c:${AKSES.Terjangkau.warna}"><b>${fT}/${fN}</b><span>fasilitas terjangkau (${persen(fT, fN)})</span></div>`;
  $('tabel-akses').innerHTML = akses
    .map(
      (a) => `<tr data-kode="${esc(a.kode)}" class="${a.status_akses === 'Terjangkau' ? '' : 'redup'}">
        <td><span class="ikon-inline">${svgIkon(a.kategori, KATEGORI[a.kategori].warna, 16)}</span>${esc(a.nama)}</td>
        <td>${esc(state.kelayakan.get(a.jalur_terdekat)?.kecamatan || a.jalur_terdekat)}</td>
        <td class="num">${formatJarak(a.jarak_ke_jalur_m)}</td></tr>`,
    )
    .join('');
  for (const id of ['tabel-kelayakan', 'tabel-akses']) {
    $(id)
      .querySelectorAll('tr[data-kode]')
      .forEach((tr) => tr.addEventListener('click', () => fokus(tr.dataset.kode)));
  }
}

function renderLegenda() {
  let html =
    '<button class="lg-toggle" id="lg-toggle" aria-label="Buka/tutup legenda"><h4>Legenda</h4><span>▾</span></button><div class="lg-body">';
  if (titikLayer.getVisible()) {
    html += '<div class="lg-group"><small>Titik fasilitas</small>';
    for (const [k, m] of Object.entries(KATEGORI)) {
      html += `<div class="lg-row"><span class="lg-sym">${svgIkon(k, m.warna, 18)}</span>${esc(m.label)}</div>`;
    }
    html += `<div class="lg-row"><span class="lg-sym" style="opacity:.55">${svgIkon('halte', KATEGORI.halte.warna, 14)}</span>${state.mode === '3d' ? 'Pilar pendek &amp; pudar' : 'Kecil &amp; pudar'} = belum terjangkau</div></div>`;
  }
  if (jalurLayer.getVisible()) {
    html += '<div class="lg-group"><small>Kelayakan jalur</small>';
    for (const [k, m] of Object.entries(KELAYAKAN)) {
      html += `<div class="lg-row"><span class="lg-line" style="--c:${m.warna}"></span>${k}</div>`;
    }
    html += '</div>';
  }
  if (bufferLayer.getVisible()) {
    html += '<div class="lg-group"><small>Analisis</small><div class="lg-row"><span class="lg-buffer"></span>Buffer 100 m jalur</div></div>';
  }
  if (areaLayer.getVisible()) {
    const jenis = new Set(areaSource.getFeatures().map((f) => f.get('jenis')));
    html += '<div class="lg-group"><small>Area</small>';
    for (const j of jenis) {
      const w = jenisArea(j);
      html += `<div class="lg-row"><span class="lg-area" style="--c:${w.stroke};--f:${w.fill}"></span>${esc(w.label)}</div>`;
    }
    html += '</div>';
  }
  if (heatLayer.getVisible()) {
    html +=
      '<div class="lg-group"><small>Kepadatan</small><div class="lg-heat"></div><div class="lg-heat-lbl"><span>rendah</span><span>tinggi</span></div></div>';
  }
  $('legenda').innerHTML = html + '</div>';
  $('lg-toggle').addEventListener('click', () => $('legenda').classList.toggle('collapsed'));
}

/* ------------------------------------------------------------------ */
/* Inisialisasi                                                         */
/* ------------------------------------------------------------------ */
async function init() {
  if (diMobile()) $('legenda').classList.add('collapsed');
  try {
    const d = await muatData();
    state.rows = d;
    state.foto = kelompokFoto(d.foto);
    state.kelayakan = perKode(d.kelayakan);
    state.akses = perKode(d.akses);
    for (const b of d.dalamBuffer) {
      if (!state.dalamBuffer.has(b.jalur)) state.dalamBuffer.set(b.jalur, []);
      state.dalamBuffer.get(b.jalur).push(b);
      if (!state.bufferTitik.has(b.kode)) state.bufferTitik.set(b.kode, []);
      state.bufferTitik.get(b.kode).push(b);
    }

    areaSource.addFeatures(keFitur(d.area));
    jalurSource.addFeatures(keFitur(d.jalur));
    bufferSource.addFeatures(keFitur(d.buffer));
    titikSource.addFeatures(keFitur(d.titik));

    $('n-titik').textContent = d.titik.length;
    $('n-jalur').textContent = d.jalur.length;
    $('n-area').textContent = d.area.length;

    renderFilterKategori();
    renderFilterKelayakan();
    renderHasil();
    renderLegenda();
    perbaruiHeatmap();
    zoomSemua();
    $('loading').remove();
    if (animasiAktif) {
      let lalu = performance.now();
      const putar = (t) => {
        aliran = (aliran + ((t - lalu) / 1000) * 14) % 16; // ±14 px per detik
        lalu = t;
        if (state.mode === '2d' && jalurLayer.getVisible() && !document.hidden) jalurLayer.changed();
        requestAnimationFrame(putar);
      };
      requestAnimationFrame(putar);
    }

    // Tautan langsung dari Dashboard, mis. peta.html?fokus=JLR-PKB atau ?fokus=HLT-08
    const target = new URLSearchParams(location.search).get('fokus');
    if (target) setTimeout(() => fokus(target), 500);
  } catch (err) {
    console.error(err);
    $('loading').textContent = err.message;
    $('loading').classList.add('error');
  }
}

init();
