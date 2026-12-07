/**
 * Akses data Supabase lewat REST API (PostgREST) — tanpa library tambahan.
 * Web hanya MEMBACA view; aturan RLS di database membatasi anon key ke baca-saja.
 *
 * Konfigurasi di file .env (lihat .env.example):
 *   VITE_SUPABASE_URL=https://xxxx.supabase.co
 *   VITE_SUPABASE_ANON_KEY=sb_publishable_...   (atau anon key lama: eyJ...)
 */

const env = import.meta.env || {};
// Ambil bagian https://xxxx.supabase.co saja, walaupun yang ditempel berakhiran /rest/v1 atau garis miring.
const BASE = String(env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/(rest|storage|auth)\/v1.*$/i, '');
const KEY = env.VITE_SUPABASE_ANON_KEY || '';
const BUCKET_FOTO = 'foto';

export class GagalMuat extends Error {}

async function ambil(view, query = 'select=*') {
  if (!BASE || !KEY) {
    throw new GagalMuat(
      'Konfigurasi Supabase belum diisi. Buat file .env berisi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY, lalu jalankan ulang npm start.',
    );
  }
  let res;
  try {
    res = await fetch(`${BASE}/rest/v1/${view}?${query}`, {
      // Kunci baru (sb_publishable_...) cukup di header apikey; kunci lama (anon, JWT "eyJ...") juga di Authorization.
      headers: { apikey: KEY, Accept: 'application/json', ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) },
    });
  } catch {
    throw new GagalMuat(
      'Tidak dapat terhubung ke Supabase. Periksa koneksi internet; jika project Supabase sedang di-pause, aktifkan kembali (Restore project) dari dashboard Supabase.',
    );
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json()).message || '';
    } catch {
      /* abaikan */
    }
    let saran = '';
    if (res.status === 404 && /invalid path/i.test(detail)) {
      saran = ' Periksa VITE_SUPABASE_URL di file .env: isinya harus https://xxxx.supabase.co saja.';
    } else if (res.status === 404) {
      saran = ' Pastikan semua file SQL (01–07) sudah dijalankan di SQL Editor Supabase.';
    } else if (res.status === 401) {
      saran = ' Periksa kembali VITE_SUPABASE_ANON_KEY di file .env.';
    }
    throw new GagalMuat(`Gagal memuat ${view} dari Supabase (HTTP ${res.status}). ${detail}${saran}`.trim());
  }
  return res.json();
}

/** Muat semua data yang dibutuhkan halaman. Pilih sebagian lewat parameter `yang`. */
export async function muatData(
  yang = ['titik', 'jalur', 'area', 'kelayakan', 'akses', 'buffer', 'dalamBuffer', 'foto'],
) {
  const sumber = {
    titik: () => ambil('v_titik_fasilitas', 'select=*&order=kode'),
    jalur: () => ambil('v_jalur', 'select=*&order=kode'),
    area: () => ambil('v_area', 'select=*&order=kode'),
    kelayakan: () => ambil('v_kelayakan_jalur', 'select=*&order=kode'),
    akses: () => ambil('v_akses_titik', 'select=*&order=kode'),
    buffer: () => ambil('v_buffer_jalur', 'select=*&order=kode'),
    dalamBuffer: () => ambil('v_titik_dalam_buffer', 'select=*&order=jalur,posisi_m'),
    foto: () => ambil('foto', 'select=*&order=kode_objek,urutan'),
  };
  const hasil = await Promise.all(yang.map((k) => sumber[k]()));
  return Object.fromEntries(yang.map((k, i) => [k, hasil[i]]));
}

/** URL publik sebuah file di bucket foto. */
export function urlFoto(file) {
  return `${BASE}/storage/v1/object/public/${BUCKET_FOTO}/${encodeURIComponent(file)}`;
}

/** Kelompokkan baris tabel foto per kode objek; sampul di depan, lalu menurut urutan. */
export function kelompokFoto(rows = []) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.kode_objek)) m.set(r.kode_objek, []);
    m.get(r.kode_objek).push(r);
  }
  for (const list of m.values()) list.sort((a, b) => Number(b.sampul) - Number(a.sampul) || a.urutan - b.urutan);
  return m;
}

/** Map berdasarkan kode untuk pencarian cepat. */
export const perKode = (rows = []) => new Map(rows.map((r) => [r.kode, r]));
