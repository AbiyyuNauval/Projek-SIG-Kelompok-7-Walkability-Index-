-- 05_analisis_web.sql — LangkahKota Pekanbaru
-- View tambahan yang dibaca halaman web: status aksesibilitas tiap titik & poligon buffer 100 m jalur.
-- Jalankan setelah 01–04. Aman dijalankan ulang. Jika 01_skema.sql dijalankan ulang, jalankan 04 dan file ini lagi.

drop view if exists v_akses_titik, v_buffer_jalur;

-- Status aksesibilitas (analisis D): jarak titik ke jalur terdekat (sama dengan Near di ArcGIS)
--   Terjangkau       : jarak <= 100 m
--   Belum Terjangkau : jarak  > 100 m
create view v_akses_titik with (security_invoker = on) as
select t.id, t.kode, t.nama, t.kategori,
       n.kode                 as jalur_terdekat,
       n.nama                 as nama_jalur_terdekat,
       round(n.d::numeric, 1) as jarak_ke_jalur_m,
       case when n.d <= 100 then 'Terjangkau' else 'Belum Terjangkau' end as status_akses
from titik_fasilitas t
cross join lateral (
  select j.kode, j.nama, st_distance(j.geom::geography, t.geom::geography) as d
  from jalur j
  order by d
  limit 1
) n;

-- Buffer 100 m (analisis B) sebagai poligon untuk ditampilkan di peta
create view v_buffer_jalur with (security_invoker = on) as
select j.id, j.kode, j.nama,
       st_asgeojson(st_buffer(j.geom::geography, 100)::geometry, 7)::json as geojson
from jalur j;

-- Pengecekan: harus 4 halte & 5 fasilitas lain berstatus Terjangkau (sama dengan ArcGIS)
select case when kategori = 'halte' then 'Halte' else 'Fasilitas' end as objek,
       status_akses, count(*) as jumlah,
       string_agg(kode || ' (' || jarak_ke_jalur_m || ' m)', ', ' order by jarak_ke_jalur_m) as daftar
from v_akses_titik
group by 1, 2
order by 1 desc, 2 desc;
