-- 01_skema.sql — LangkahKota Pekanbaru (Kelompok 6)
-- Membuat tabel, indeks spasial, dan view.
-- Syarat: ekstensi postgis sudah aktif (Database -> Extensions).
-- Aman dijalankan ulang: tabel titik_fasilitas, jalur, area DIHAPUS lalu dibuat ulang.
-- Tabel foto TIDAK dihapus. Setelah menjalankan ulang file ini, jalankan lagi 02_data.sql dan 03_keamanan.sql.

drop view if exists v_titik_fasilitas, v_jalur, v_area;
drop table if exists titik_fasilitas, jalur, area cascade;

-- ===================== TABEL =====================

create table titik_fasilitas (
  id                 bigint generated always as identity primary key,
  kode               text not null unique,              -- HLT-01, ZC-01, JPO-01, TRT-01
  nama               text not null,
  kategori           text not null check (kategori in ('halte', 'zebra_cross', 'jpo', 'trotoar')),
  deskripsi          text,
  alamat             text,
  status_operasional text check (status_operasional in ('aktif', 'tidak aktif')),
  elevasi_m          numeric(7, 2),
  geom               geometry(Point, 4326) not null,
  constraint status_hanya_untuk_halte check (status_operasional is null or kategori = 'halte')
);

create table jalur (
  id             bigint generated always as identity primary key,
  kode           text not null unique,                  -- JLR-RMB, JLR-PKB, ...
  nama           text not null,
  kecamatan      text,
  deskripsi      text,
  alamat_lengkap text,
  titik_awal     text,
  titik_akhir    text,
  geom           geometry(LineString, 4326) not null
);

create table area (
  id             bigint generated always as identity primary key,
  kode           text not null unique,                  -- AREA-01, ...
  nama           text not null,
  jenis          text check (jenis in ('taman', 'ruang_terbuka_publik', 'plaza', 'lainnya')),
  deskripsi      text,
  alamat_lengkap text,
  akses_publik   text check (akses_publik in ('ya', 'terbatas', 'tidak')),
  jam_akses      text,
  geom           geometry(Polygon, 4326) not null
);

-- foto untuk ketiga jenis objek; kode_objek = kode titik / jalur / area.
-- File gambarnya ada di Storage bucket "foto"; kolom file berisi nama file, mis. HLT-08_01.jpg
create table if not exists foto (
  id           bigint generated always as identity primary key,
  kode_objek   text not null,
  file         text not null unique,
  keterangan   text,
  urutan       int not null default 1,
  sampul       boolean not null default false,
  tanggal_foto date,
  latitude     double precision,
  longitude    double precision
);

create index on titik_fasilitas using gist (geom);
create index on jalur using gist (geom);
create index on area using gist (geom);
create index if not exists foto_kode_objek_idx on foto (kode_objek);

-- ===================== VIEW (dibaca oleh web) =====================
-- Panjang, luas, keliling, dan fasilitas terhubung dihitung langsung dari geometri
-- (geography = dihitung di permukaan bumi, satuan meter), jadi tidak perlu diisi manual.
-- security_invoker: view mengikuti aturan RLS tabel aslinya.

create view v_titik_fasilitas with (security_invoker = on) as
select t.id, t.kode, t.nama, t.kategori, t.deskripsi, t.alamat, t.status_operasional, t.elevasi_m,
       round(st_y(t.geom)::numeric, 6) as latitude,
       round(st_x(t.geom)::numeric, 6) as longitude,
       st_asgeojson(t.geom, 7)::json as geojson
from titik_fasilitas t;

create view v_jalur with (security_invoker = on) as
select j.id, j.kode, j.nama, j.kecamatan, j.deskripsi, j.alamat_lengkap, j.titik_awal, j.titik_akhir,
       round(st_length(j.geom::geography)::numeric, 1) as panjang_m,
       coalesce(array_agg(t.kode order by t.kode) filter (where t.kode is not null), '{}') as fasilitas_terhubung,
       count(t.kode) as jumlah_fasilitas,
       st_asgeojson(j.geom, 7)::json as geojson
from jalur j
left join titik_fasilitas t
  on st_dwithin(j.geom::geography, t.geom::geography, 100)   -- buffer 100 m
group by j.id;

create view v_area with (security_invoker = on) as
select a.id, a.kode, a.nama, a.jenis, a.deskripsi, a.alamat_lengkap, a.akses_publik, a.jam_akses,
       round(st_area(a.geom::geography)::numeric, 1)      as luas_m2,
       round(st_perimeter(a.geom::geography)::numeric, 1) as keliling_m,
       st_asgeojson(a.geom, 7)::json as geojson
from area a;
