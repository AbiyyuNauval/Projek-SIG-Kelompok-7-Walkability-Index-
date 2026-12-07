/**
 * Tampilan 3D peta (MapLibre GL + gedung OpenStreetMap dari OpenFreeMap).
 * Modul ini dimuat hanya saat tombol 3D pertama kali diklik, sehingga halaman 2D tetap ringan.
 *
 * Isi 3D:
 *  - gedung 3D (fill-extrusion dari tinggi gedung OSM; gedung tanpa data tinggi memakai tinggi standar)
 *  - titik fasilitas sebagai pilar berwarna (pilar pendek & pudar = belum terjangkau)
 *  - buffer 100 m sebagai dinding rendah transparan, warna = kategori kelayakan
 *  - jalur di permukaan jalan, warna = kategori kelayakan; area/taman sedikit ditinggikan
 */
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// Saat dijalankan lewat Vite, lokasi worker harus ditunjuk eksplisit.
maplibregl.setWorkerUrl(urlWorker);

const GAYA = 'https://tiles.openfreemap.org/styles/liberty';
const R_PILAR = 4; // jari-jari pilar (meter)

/** Lingkaran kecil (poligon) di sekitar titik [lon, lat] untuk dijadikan pilar. */
function lingkaran([lon, lat], r = R_PILAR, n = 14) {
  const dLat = r / 111320;
  const dLon = r / (111320 * Math.cos((lat * Math.PI) / 180));
  const ring = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

const fc = (features) => ({ type: 'FeatureCollection', features });

/**
 * @param {object} o
 * @param {HTMLElement} o.container
 * @param {object} o.data baris Supabase: titik, jalur, area, buffer, kelayakan (Map), akses (Map)
 * @param {object} o.warna fungsi warna: kategori(k), kelayakan(kodeJalur), area(jenis) -> {fill, stroke}
 * @param {(jenis:string, kode:string, lonlat:number[]) => void} o.onKlik
 * @returns {Promise<object>} pengendali peta 3D
 */
export async function buatPeta3D({ container, data, warna, onKlik, kamera }) {
  const map = new maplibregl.Map({
    container,
    style: GAYA,
    center: kamera.center,
    zoom: kamera.zoom,
    pitch: 60,
    bearing: -20,
    maxPitch: 80,
    attributionControl: false,
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

  await new Promise((ok, gagal) => {
    map.once('load', ok);
    map.once('error', (e) => gagal(e.error || new Error('Peta dasar 3D gagal dimuat')));
  });

  /* ---------- gedung 3D ---------- */
  const style = map.getStyle();
  const sumberVektor = Object.entries(style.sources).find(([, s]) => s.type === 'vector')?.[0];
  const adaGedung = style.layers.some((l) => l.type === 'fill-extrusion');
  const lapisLabelPertama = style.layers.find((l) => l.type === 'symbol')?.id;
  if (!adaGedung && sumberVektor) {
    map.addLayer(
      {
        id: 'gedung-3d',
        type: 'fill-extrusion',
        source: sumberVektor,
        'source-layer': 'building',
        minzoom: 14,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: {
          'fill-extrusion-color': '#d9d4c9',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.85,
        },
      },
      lapisLabelPertama,
    );
  }

  /* ---------- sumber data ---------- */
  const titikFitur = data.titik.map((t) => {
    const a = data.akses.get(t.kode);
    const terjangkau = a?.status_akses === 'Terjangkau';
    return {
      type: 'Feature',
      geometry: lingkaran(t.geojson.coordinates),
      properties: {
        kode: t.kode,
        nama: t.nama,
        kategori: t.kategori,
        status_akses: a?.status_akses || '',
        warna: warna.kategori(t.kategori),
        tinggi: terjangkau ? 45 : 22,
        opasitas: terjangkau ? 0.95 : 0.5,
      },
    };
  });
  const titikLabel = data.titik.map((t) => ({
    type: 'Feature',
    geometry: t.geojson,
    properties: { kode: t.kode, nama: t.nama, kategori: t.kategori, status_akses: data.akses.get(t.kode)?.status_akses || '' },
  }));
  const jalurFitur = data.jalur.map((j) => ({
    type: 'Feature',
    geometry: j.geojson,
    properties: { kode: j.kode, nama: j.nama, kecamatan: j.kecamatan || '', kelayakan: data.kelayakan.get(j.kode)?.kategori || '', warna: warna.kelayakan(j.kode) },
  }));
  const bufferFitur = data.buffer.map((b) => ({
    type: 'Feature',
    geometry: b.geojson,
    properties: { kode: b.kode, nama: b.nama, kelayakan: data.kelayakan.get(b.kode)?.kategori || '', warna: warna.kelayakan(b.kode) },
  }));
  const areaFitur = data.area.map((a) => ({
    type: 'Feature',
    geometry: a.geojson,
    properties: { kode: a.kode, nama: a.nama, warna: warna.area(a.jenis).stroke },
  }));

  map.addSource('area', { type: 'geojson', data: fc(areaFitur) });
  map.addSource('buffer', { type: 'geojson', data: fc(bufferFitur) });
  map.addSource('jalur', { type: 'geojson', data: fc(jalurFitur) });
  map.addSource('titik', { type: 'geojson', data: fc(titikFitur) });
  map.addSource('titik-label', { type: 'geojson', data: fc(titikLabel) });
  map.addSource('sorot', { type: 'geojson', data: fc([]) });

  /* ---------- layer data ---------- */
  map.addLayer({
    id: 'area-3d',
    type: 'fill-extrusion',
    source: 'area',
    paint: { 'fill-extrusion-color': ['get', 'warna'], 'fill-extrusion-height': 1.5, 'fill-extrusion-opacity': 0.55 },
  });
  map.addLayer({
    id: 'buffer-3d',
    type: 'fill-extrusion',
    source: 'buffer',
    paint: { 'fill-extrusion-color': ['get', 'warna'], 'fill-extrusion-height': 6, 'fill-extrusion-opacity': 0.28 },
  });
  map.addLayer({
    id: 'jalur-tepi',
    type: 'line',
    source: 'jalur',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 6, 18, 14] },
  });
  map.addLayer({
    id: 'jalur-3d',
    type: 'line',
    source: 'jalur',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'warna'], 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 3.5, 18, 9] },
  });
  map.addLayer({
    id: 'sorot-garis',
    type: 'line',
    source: 'sorot',
    filter: ['==', ['geometry-type'], 'LineString'],
    paint: { 'line-color': '#F2B705', 'line-width': 5, 'line-opacity': 0.9 },
  });
  map.addLayer({
    id: 'titik-3d',
    type: 'fill-extrusion',
    source: 'titik',
    paint: {
      'fill-extrusion-color': ['get', 'warna'],
      'fill-extrusion-height': ['get', 'tinggi'],
      'fill-extrusion-opacity': ['get', 'opasitas'],
    },
  });
  map.addLayer({
    id: 'sorot-pilar',
    type: 'fill-extrusion',
    source: 'sorot',
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: { 'fill-extrusion-color': '#F2B705', 'fill-extrusion-height': 60, 'fill-extrusion-opacity': 0.9 },
  });
  map.addLayer({
    id: 'titik-nama',
    type: 'symbol',
    source: 'titik-label',
    minzoom: 15.5,
    layout: {
      'text-field': ['get', 'nama'],
      'text-size': 12,
      'text-offset': [0, 1.2],
      'text-anchor': 'top',
      'text-font': ['Noto Sans Regular'],
      'text-optional': true,
    },
    paint: { 'text-color': '#15202B', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
  });

  /* ---------- interaksi ---------- */
  const lapisKlik = ['titik-3d', 'jalur-3d', 'area-3d', 'buffer-3d'];
  const jenisLapis = { 'titik-3d': 'titik', 'jalur-3d': 'jalur', 'area-3d': 'area', 'buffer-3d': 'buffer' };
  map.on('click', (e) => {
    const box = [
      [e.point.x - 6, e.point.y - 6],
      [e.point.x + 6, e.point.y + 6],
    ];
    const hits = map.queryRenderedFeatures(box, { layers: lapisKlik.filter((l) => map.getLayer(l)) });
    // urutan prioritas sama dengan 2D: titik > jalur > area > buffer
    const hit = lapisKlik.map((l) => hits.find((h) => h.layer.id === l)).find(Boolean);
    onKlik(hit ? jenisLapis[hit.layer.id] : null, hit?.properties.kode, [e.lngLat.lng, e.lngLat.lat]);
  });
  for (const l of lapisKlik) {
    map.on('mouseenter', l, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', l, () => (map.getCanvas().style.cursor = ''));
  }

  /* ---------- pengendali ---------- */
  const titikByKode = new Map(data.titik.map((t) => [t.kode, t]));
  const jalurByKode = new Map(data.jalur.map((j) => [j.kode, j]));
  const areaByKode = new Map(data.area.map((a) => [a.kode, a]));

  function batas(geom) {
    const b = new maplibregl.LngLatBounds();
    const tambah = (c) => (typeof c[0] === 'number' ? b.extend(c) : c.forEach(tambah));
    tambah(geom.coordinates);
    return b;
  }

  return {
    map,
    /** Terapkan filter yang sama dengan 2D. */
    filter({ kategori, akses, kelayakan }) {
      const fKat = ['in', ['get', 'kategori'], ['literal', [...kategori]]];
      const fAkses = akses === 'semua' ? true : ['==', ['get', 'status_akses'], akses];
      map.setFilter('titik-3d', ['all', fKat, fAkses]);
      map.setFilter('titik-nama', ['all', fKat, fAkses]);
      const fKel = ['in', ['get', 'kelayakan'], ['literal', [...kelayakan]]];
      for (const l of ['jalur-3d', 'jalur-tepi', 'buffer-3d']) map.setFilter(l, fKel);
    },
    tampilLapis({ titik, jalur, area, buffer }) {
      const v = (on) => (on ? 'visible' : 'none');
      map.setLayoutProperty('titik-3d', 'visibility', v(titik));
      map.setLayoutProperty('titik-nama', 'visibility', v(titik));
      map.setLayoutProperty('jalur-3d', 'visibility', v(jalur));
      map.setLayoutProperty('jalur-tepi', 'visibility', v(jalur));
      map.setLayoutProperty('area-3d', 'visibility', v(area));
      map.setLayoutProperty('buffer-3d', 'visibility', v(buffer));
    },
    /** Sorot satu objek (kuning) atau hapus sorotan (kode kosong). */
    sorot(kode) {
      const t = titikByKode.get(kode);
      const j = jalurByKode.get(kode);
      const f = t
        ? { type: 'Feature', geometry: lingkaran(t.geojson.coordinates, R_PILAR + 2), properties: {} }
        : j
          ? { type: 'Feature', geometry: j.geojson, properties: {} }
          : null;
      map.getSource('sorot').setData(fc(f ? [f] : []));
    },
    /** Terbang ke objek; padding agar tidak tertutup panel detail. */
    terbang(kode, padding) {
      const t = titikByKode.get(kode);
      if (t) {
        map.flyTo({ center: t.geojson.coordinates, zoom: Math.max(map.getZoom(), 17), pitch: 60, padding, duration: 1200 });
        return;
      }
      const g = (jalurByKode.get(kode) || areaByKode.get(kode))?.geojson;
      if (g) map.fitBounds(batas(g), { padding, pitch: 50, maxZoom: 16.5, duration: 1200 });
    },
    semua(padding) {
      const b = new maplibregl.LngLatBounds();
      for (const t of data.titik) b.extend(t.geojson.coordinates);
      for (const x of data.buffer) b.extend(batas(x.geojson));
      map.fitBounds(b, { padding, pitch: 50, duration: 900 });
    },
    kamera() {
      const c = map.getCenter();
      return { center: [c.lng, c.lat], zoom: map.getZoom() };
    },
    pindahKe({ center, zoom }) {
      map.jumpTo({ center, zoom });
    },
    ubahUkuran() {
      map.resize();
    },
  };
}
