# LangkahKota Pekanbaru: WebGIS Walkability

Proyek Sistem Informasi Geografis Kelompok 7. WebGIS fasilitas pejalan kaki di Kota Pekanbaru yang dibangun
dengan **OpenLayers + Vite**, dengan data di **Supabase (PostgreSQL + PostGIS)**. Isinya: halaman Home, peta
interaktif dengan filter, dan dashboard yang menjelaskan **kelayakan jalur pedestrian per kecamatan** hasil
analisis spasial.

## Menjalankan

1. Salin `.env.example` menjadi `.env`, lalu isi dari Supabase (*Project Settings → API*):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

   Pakai **anon (public) key** saja. Jangan pernah memasukkan `service_role` key. File `.env` tidak ikut ke Git.

2. Jalankan:

   ```bash
   npm install        # termasuk maplibre-gl untuk tampilan 3D
   npm start          # dev server → http://localhost:5173
   npm run build      # build produksi ke folder dist/
   npm run serve      # pratinjau hasil build
   ```

   Setelah mengubah `.env`, hentikan lalu jalankan ulang `npm start`.

## Database (Supabase)

Jalankan file SQL berikut berurutan di *SQL Editor* Supabase (ekstensi `postgis` harus aktif):

| File | Isi |
|---|---|
| `01_skema.sql` | Tabel `titik_fasilitas`, `jalur`, `area`, `foto` + view `v_titik_fasilitas`, `v_jalur`, `v_area` |
| `02_data.sql` | Data 30 titik, 5 jalur, 5 area |
| `03_keamanan.sql` | RLS baca-saja untuk pengunjung + bucket Storage `foto` |
| `04_kelayakan.sql` | View `v_kelayakan_jalur` (kategori Layak / Kurang Layak / Tidak Layak) |
| `05_analisis_web.sql` | View `v_akses_titik` (Terjangkau / Belum) dan `v_buffer_jalur` (poligon buffer 100 m) |
| `06_sinkron_foto.sql` | Mengisi tabel `foto` otomatis dari file di bucket `foto` (jalankan ulang setiap selesai unggah) |
| `07_sinkron_arcgis.sql` | Menyamakan perhitungan dengan ArcGIS (UTM 47N, planar), view `v_titik_dalam_buffer`, perapian teks jalur |

Foto diunggah ke bucket **`foto`** dengan nama `KODE.jpg` atau `KODE_nomor.jpg` (mis. `HLT-08.png`, `JLR-PKB_02.jpg`,
`AREA-03_01.png`), lalu jalankan `06_sinkron_foto.sql` agar tercatat di tabel `foto`. Nomor terkecil menjadi foto
sampul. Web hanya membaca data; perubahan data dilakukan lewat dashboard Supabase.

> Project Supabase paket gratis otomatis di-*pause* setelah 7 hari tidak aktif. Jika web menampilkan pesan
> "Tidak dapat terhubung ke Supabase", buka dashboard Supabase dan pilih *Restore project*.

## Struktur

```
index.html            Halaman Home (profil web, data, metode, tim)
peta.html             Halaman Peta Interaktif
dashboard.html        Dashboard kelayakan jalur per kecamatan
src/data.js           Akses data Supabase (REST API) + URL foto Storage
src/peta.js           Logika peta 2D: layer, style, filter, panel detail, query radius, heatmap, tombol 2D/3D
src/peta3d.js         Tampilan 3D (MapLibre GL + gedung OSM dari OpenFreeMap), dimuat saat tombol 3D diklik
src/dashboard.js      Kartu aturan, grafik, kartu profil per jalur (foto, peta kecil), tabel aksesibilitas
src/grafik.js         Grafik hasil analisis (batang bertumpuk & dot plot jarak Near)
src/ui.js             Potongan UI bersama: galeri foto, ikon, tombol aksi, badge, waktu tempuh
src/analysis.js       Label/warna kategori dan fungsi jarak
src/icons.js          Ikon SVG per kategori (tanpa file gambar eksternal)
src/home.js           Statistik ringkas di Home (dihitung dari database)
src/style.css         Gaya bersama
```

## Pemenuhan ketentuan proyek

| Ketentuan | Implementasi |
|---|---|
| Basemap OpenLayers/Leaflet | OpenLayers, pilihan basemap OSM / Carto Light / Citra Satelit Esri (list box); mode 3D dengan MapLibre GL |
| Filter checkbox/list box | Checkbox layer, kategori titik, dan kelayakan jalur; list box status aksesibilitas & basemap |
| Halaman Home | `index.html` berisi profil web; peta di `peta.html`, dashboard di `dashboard.html` |
| Visualisasi data | Ikon per kategori, ikon pudar bila belum terjangkau, warna jalur & buffer = kategori kelayakan, warna area per jenis, legenda dinamis |
| Minimal 3 layer | Titik fasilitas, Jalur pedestrian, Area/taman (+ layer hasil: Buffer 100 m, Heatmap, Query) |
| Analisis spasial | **Buffer** 100 m jalur (`ST_Buffer`, planar UTM 47N), **Near** titik → jalur (`ST_Distance`), **kelayakan** jalur, profil jalur (`ST_LineLocatePoint`), query radius, heatmap |
| Database | Supabase (PostgreSQL + PostGIS), RLS baca-saja, foto di Supabase Storage |

## Metode analisis

Analisis yang sama dikerjakan di ArcGIS (untuk laporan) dan di PostGIS (untuk web):

1. **Persebaran**: Average Nearest Neighbor (laporan) dan heatmap kepadatan titik (web).
2. **Kedekatan**: buffer 100 m di sekitar setiap jalur, lalu jarak tiap titik ke jalur terdekat.
3. **Aksesibilitas**: titik **Terjangkau** bila jaraknya ke jalur ≤ 100 m. Kelayakan tiap jalur:
   - **Layak**: ada halte ≤ 20 m dari jalur, atau ada halte dan fasilitas penyeberangan (zebra cross/JPO) ≤ 100 m
   - **Kurang Layak**: hanya halte 20–100 m tanpa penyeberangan, atau hanya penyeberangan tanpa halte
   - **Tidak Layak**: tidak ada halte maupun penyeberangan dalam 100 m

## Catatan data

- Jarak diukur garis lurus dari titik ke jalur, bukan rute jalan kaki sebenarnya.
- Hanya fasilitas yang direkam saat survei yang dihitung. JPO yang dilintasi jalur Payung Sekaki belum direkam.
- Folder `public/data/` (GeoJSON lama) tidak lagi dipakai; seluruh data diambil dari Supabase.
