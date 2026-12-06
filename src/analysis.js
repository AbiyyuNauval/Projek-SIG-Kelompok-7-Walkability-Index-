/**
 * Metadata kategori dan fungsi bantu spasial (tanpa ketergantungan OpenLayers).
 * Analisis utama (buffer 100 m, status aksesibilitas, kelayakan jalur) dihitung di Supabase/PostGIS;
 * file ini hanya menyimpan label/warna dan fungsi jarak untuk query radius di peta.
 * Semua koordinat dalam format [longitude, latitude] (EPSG:4326), jarak dalam meter.
 */

/** Kategori titik fasilitas (kunci sama dengan kolom kategori di database). */
export const KATEGORI = {
  halte: { label: 'Halte', warna: '#0E7C7B' },
  zebra_cross: { label: 'Zebra Cross', warna: '#1D4ED8' },
  jpo: { label: 'Jembatan Penyeberangan (JPO)', warna: '#7C3AED' },
  trotoar: { label: 'Trotoar', warna: '#64748B' },
};

/** Kategori yang dihitung sebagai fasilitas penyeberangan. */
export const KATEGORI_PENYEBERANGAN = ['zebra_cross', 'jpo'];

/** Kategori kelayakan jalur (hasil view v_kelayakan_jalur). */
export const KELAYAKAN = {
  'Layak': { warna: '#16A34A', urutan: 1 },
  'Kurang Layak': { warna: '#F59E0B', urutan: 2 },
  'Tidak Layak': { warna: '#DC2626', urutan: 3 },
};

/** Status aksesibilitas titik terhadap jalur (hasil view v_akses_titik). */
export const AKSES = {
  'Terjangkau': { warna: '#16A34A', keterangan: 'jarak ke jalur pedestrian ≤ 100 m' },
  'Belum Terjangkau': { warna: '#94A3B8', keterangan: 'jarak ke jalur pedestrian > 100 m' },
};

/** Jenis area (kolom jenis di tabel area). */
export const JENIS_AREA = {
  taman: { label: 'Taman', fill: 'rgba(22, 163, 74, 0.32)', stroke: '#15803D' },
  ruang_terbuka_publik: { label: 'Ruang terbuka publik', fill: 'rgba(14, 124, 123, 0.24)', stroke: '#0E7C7B' },
  plaza: { label: 'Plaza', fill: 'rgba(202, 138, 4, 0.25)', stroke: '#A16207' },
  lainnya: { label: 'Area lainnya', fill: 'rgba(100, 116, 139, 0.25)', stroke: '#475569' },
};
export const jenisArea = (j) => JENIS_AREA[j] || JENIS_AREA.lainnya;

const R_BUMI = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

/** Jarak great-circle (haversine) dalam meter. */
export function jarak(a, b) {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R_BUMI * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Spatial query: semua titik dalam radius tertentu dari pusat, terurut dari yang terdekat. */
export function dalamRadius(pusat, titik, radius) {
  return titik
    .map((t) => ({ item: t, jarak: jarak(pusat, t.coord) }))
    .filter((r) => r.jarak <= radius)
    .sort((a, b) => a.jarak - b.jarak);
}

/** Format jarak yang ramah dibaca. */
export function formatJarak(m) {
  if (m == null || !isFinite(m)) return '–';
  if (m >= 1000) return `${(m / 1000).toFixed(2).replace('.', ',')} km`;
  // di bawah 100 m tampilkan 1 desimal supaya kasus tepi (mis. 99,9 m) tidak terbaca 100 m
  if (m < 100) return `${String(Math.round(m * 10) / 10).replace('.', ',')} m`;
  return `${Math.round(m)} m`;
}

/** Format angka dengan pemisah ribuan Indonesia. */
export const formatAngka = (n, desimal = 0) =>
  Number(n).toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
