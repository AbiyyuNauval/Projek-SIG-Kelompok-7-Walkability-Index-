-- 04_kelayakan.sql — LangkahKota Pekanbaru
-- View kategori kelayakan jalur pedestrian (hasil analisis spasial, aturan sama dengan ArcGIS).
-- Jalankan setelah 01–03. Aman dijalankan ulang. Jika 01_skema.sql dijalankan ulang, jalankan file ini lagi.
--
-- Aturan (semua jarak = jarak titik ke garis jalur):
--   Layak        : ada halte <= 20 m (langsung di sisi jalur, tanpa menyeberang)
--                  ATAU ada halte <= 100 m DAN fasilitas penyeberangan (zebra cross/JPO) <= 100 m
--   Kurang Layak : hanya halte 20–100 m tanpa penyeberangan, ATAU hanya penyeberangan tanpa halte
--   Tidak Layak  : tidak ada halte maupun penyeberangan dalam 100 m
-- Titik trotoar tidak dihitung (bukan halte maupun fasilitas penyeberangan).

drop view if exists v_kelayakan_jalur;

create view v_kelayakan_jalur with (security_invoker = on) as
with dekat as (            -- titik dalam buffer 100 m beserta jaraknya
  select j.id as jalur_id, t.kode, t.nama, t.kategori,
         round(st_distance(j.geom::geography, t.geom::geography)::numeric, 1) as jarak_m
  from jalur j
  join titik_fasilitas t
    on st_dwithin(j.geom::geography, t.geom::geography, 100)
   and t.kategori in ('halte', 'zebra_cross', 'jpo')
),
rekap as (
  select j.id, j.kode, j.nama, j.kecamatan, j.geom,
         count(d.kode) filter (where d.kategori = 'halte' and d.jarak_m <= 20)  as halte_20m,
         count(d.kode) filter (where d.kategori = 'halte')                      as halte_100m,
         count(d.kode) filter (where d.kategori in ('zebra_cross', 'jpo'))      as penyeberangan_100m,
         string_agg(d.nama || ' (' || d.jarak_m || ' m)', ', ' order by d.jarak_m)
           filter (where d.kategori = 'halte')                                  as daftar_halte,
         string_agg(d.nama || ' (' || d.jarak_m || ' m)', ', ' order by d.jarak_m)
           filter (where d.kategori in ('zebra_cross', 'jpo'))                  as daftar_penyeberangan
  from jalur j
  left join dekat d on d.jalur_id = j.id
  group by j.id
)
select id, kode, nama, kecamatan,
       halte_20m, halte_100m, penyeberangan_100m, daftar_halte, daftar_penyeberangan,
       case
         when halte_20m > 0 or (halte_100m > 0 and penyeberangan_100m > 0) then 'Layak'
         when halte_100m > 0 or penyeberangan_100m > 0                     then 'Kurang Layak'
         else 'Tidak Layak'
       end as kategori,
       case
         when halte_20m > 0
           then 'Terdapat halte dalam jarak 20 m dari jalur, sehingga dapat dicapai tanpa menyeberang jalan.'
         when halte_100m > 0 and penyeberangan_100m > 0
           then 'Terdapat halte dan fasilitas penyeberangan dalam jarak 100 m dari jalur.'
         when halte_100m > 0
           then 'Halte berada dalam jarak 20–100 m tanpa fasilitas penyeberangan di sekitarnya.'
         when penyeberangan_100m > 0
           then 'Terdapat fasilitas penyeberangan, tetapi tidak ada halte dalam jarak 100 m.'
         else 'Tidak terdapat halte maupun fasilitas penyeberangan dalam jarak 100 m dari jalur.'
       end as alasan,
       st_asgeojson(geom, 7)::json as geojson
from rekap;

-- Pengecekan: harus sama dengan hasil ArcGIS
select kode, kecamatan, halte_20m, halte_100m, penyeberangan_100m, kategori, daftar_halte, daftar_penyeberangan
from v_kelayakan_jalur
order by case kategori when 'Layak' then 1 when 'Kurang Layak' then 2 else 3 end, kode;
