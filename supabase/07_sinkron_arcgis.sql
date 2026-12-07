-- 07_sinkron_arcgis.sql — LangkahKota Pekanbaru (Kelompok 7)
-- Menyamakan seluruh perhitungan web dengan analisis ArcGIS (Buffer PLANAR, Near, Shape_Length/Shape_Area):
-- semua jarak, panjang, luas, dan buffer dihitung di bidang datar UTM zona 47N (EPSG:32647),
-- sama seperti layer *_UTM yang dipakai di ArcGIS. Sebelumnya web menghitung di permukaan bumi (geography),
-- sehingga angkanya selisih beberapa desimeter–meter dari laporan.
--
-- Isi file:
--   1. Membuat ulang view v_jalur, v_area, v_kelayakan_jalur, v_akses_titik, v_buffer_jalur (versi UTM)
--   2. View baru v_titik_dalam_buffer: SEMUA titik di dalam buffer 100 m setiap jalur
--      (satu titik bisa masuk lebih dari satu buffer) + posisinya di sepanjang jalur (untuk profil jalur)
--   3. Mengisi ulang geometri titik, jalur & area dari koordinat UTM asli ArcGIS (tanpa selisih konversi)
--   4. Merapikan teks jalur: deskripsi tanpa angka (angka ditampilkan langsung dari hasil analisis),
--      titik awal/akhir berdasarkan patokan terdekat, dan ejaan kelurahan yang disingkat.
-- Aman dijalankan ulang. Jalankan setelah 01–06.

begin;

drop view if exists v_jalur, v_area, v_kelayakan_jalur, v_akses_titik, v_buffer_jalur, v_titik_dalam_buffer;

-- ---------------------------------------------------------------- jalur
create view v_jalur with (security_invoker = on) as
select j.id, j.kode, j.nama, j.kecamatan, j.deskripsi, j.alamat_lengkap, j.titik_awal, j.titik_akhir,
       round(st_length(st_transform(j.geom, 32647))::numeric, 1) as panjang_m,
       coalesce(array_agg(t.kode order by t.kode) filter (where t.kode is not null), '{}') as fasilitas_terhubung,
       count(t.kode) as jumlah_fasilitas,
       st_asgeojson(j.geom, 7)::json as geojson
from jalur j
left join titik_fasilitas t
  on st_dwithin(st_transform(j.geom, 32647), st_transform(t.geom, 32647), 100)
group by j.id;

-- ---------------------------------------------------------------- area
create view v_area with (security_invoker = on) as
select a.id, a.kode, a.nama, a.jenis, a.deskripsi, a.alamat_lengkap, a.akses_publik, a.jam_akses,
       round(st_area(st_transform(a.geom, 32647))::numeric, 1)      as luas_m2,
       round(st_perimeter(st_transform(a.geom, 32647))::numeric, 1) as keliling_m,
       st_asgeojson(a.geom, 7)::json as geojson
from area a;

-- ---------------------------------------------------------------- semua titik di dalam buffer 100 m tiap jalur
create view v_titik_dalam_buffer with (security_invoker = on) as
select j.kode as jalur, t.kode, t.nama, t.kategori,
       round(st_distance(ju.g, tu.g)::numeric, 1)                         as jarak_m,
       round((st_linelocatepoint(ju.g, tu.g) * st_length(ju.g))::numeric, 1) as posisi_m
from jalur j
cross join lateral (select st_transform(j.geom, 32647) as g) ju
join titik_fasilitas t on true
cross join lateral (select st_transform(t.geom, 32647) as g) tu
where st_dwithin(ju.g, tu.g, 100);

-- ---------------------------------------------------------------- kelayakan jalur
create view v_kelayakan_jalur with (security_invoker = on) as
with dekat as (
  select b.jalur, b.kode, b.nama, b.kategori, b.jarak_m
  from v_titik_dalam_buffer b
  where b.kategori in ('halte', 'zebra_cross', 'jpo')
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
  left join dekat d on d.jalur = j.kode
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

-- ---------------------------------------------------------------- status aksesibilitas tiap titik (Near)
create view v_akses_titik with (security_invoker = on) as
select t.id, t.kode, t.nama, t.kategori,
       n.kode                 as jalur_terdekat,
       n.nama                 as nama_jalur_terdekat,
       round(n.d::numeric, 1) as jarak_ke_jalur_m,
       case when n.d <= 100 then 'Terjangkau' else 'Belum Terjangkau' end as status_akses
from titik_fasilitas t
cross join lateral (
  select j.kode, j.nama, st_distance(st_transform(j.geom, 32647), st_transform(t.geom, 32647)) as d
  from jalur j
  order by d
  limit 1
) n;

-- ---------------------------------------------------------------- poligon buffer 100 m (FULL, ROUND, PLANAR)
create view v_buffer_jalur with (security_invoker = on) as
select j.id, j.kode, j.nama,
       st_asgeojson(st_transform(st_buffer(st_transform(j.geom, 32647), 100, 'quad_segs=16'), 4326), 7)::json as geojson
from jalur j;

-- ---------------------------------------------------------------- geometri asli UTM
-- Titik, jalur, dan area diisi ulang langsung dari koordinat UTM 47N hasil ekspor ArcGIS,
-- lalu diubah ke WGS 84 oleh PostGIS sendiri. Dengan begitu, saat dihitung kembali di UTM, geometrinya identik dengan ArcGIS.
-- Titik: koordinat UTM dari layer hasil analisis ArcGIS (Halte_/Fasilitas_Terjangkau & Belum_Terjangkau)
update titik_fasilitas set geom = st_transform(st_setsrid(st_makepoint(v.e, v.n), 32647), 4326)
from (values
  ('HLT-01', 771839.6744, 53147.1358),
  ('HLT-02', 773146.0057, 53366.2134),
  ('HLT-03', 773182.3077, 53382.7107),
  ('HLT-04', 773185.8704, 53999.7084),
  ('HLT-05', 770361.6800, 63463.9089),
  ('HLT-06', 772814.8132, 55991.5026),
  ('HLT-07', 772435.8808, 57696.6818),
  ('HLT-08', 772445.8099, 58844.0769),
  ('HLT-09', 772437.0351, 58020.9731),
  ('HLT-10', 772398.0378, 56885.8339),
  ('HLT-11', 773021.6115, 55754.4961),
  ('HLT-12', 772183.5452, 56301.3645),
  ('HLT-13', 773309.8318, 54900.5226),
  ('HLT-14', 773278.6483, 54897.3027),
  ('HLT-15', 771825.7627, 53119.5836),
  ('HLT-16', 773341.4260, 56473.7274),
  ('HLT-17', 772430.7472, 56887.7998),
  ('ZC-01', 772176.7745, 63084.2939),
  ('ZC-02', 770740.3085, 62984.1176),
  ('ZC-03', 772120.4526, 54358.9462),
  ('ZC-04', 772076.9755, 54198.5994),
  ('ZC-05', 772176.6672, 55430.4334),
  ('ZC-06', 772129.6637, 54387.7277),
  ('ZC-07', 772153.1586, 55245.3330),
  ('ZC-08', 770472.0997, 62973.0992),
  ('ZC-09', 772499.6912, 56789.6657),
  ('ZC-10', 772554.3816, 56831.3759),
  ('JPO-01', 772405.6927, 58508.2967),
  ('ZC-11', 772657.2107, 61974.4987),
  ('TRT-01', 772444.0428, 58609.7212)
) as v(kode, e, n)
where titik_fasilitas.kode = v.kode;

update jalur set geom = st_transform(st_geomfromtext(v.wkt, 32647), 4326)
from (values
  ('JLR-BKR', 'LINESTRING(773218.4070 55245.1965, 773253.3305 55202.5033, 773282.4885 55159.2313, 773297.4403 55119.6704, 773310.9326 55090.6856, 773324.4285 55051.5602, 773326.4736 55023.3004, 773329.5078 54995.1713, 773318.0196 54939.3404, 773296.6061 54860.2801, 773287.6458 54835.7541, 773287.6458 54835.7541)'),
  ('JLR-PYS', 'LINESTRING(769305.5362 55407.8891, 769330.7208 55413.0266, 769362.9457 55421.9844, 769366.8050 55422.5528, 769365.6217 55427.9490, 769377.1662 55400.3840, 769383.9071 55401.7588, 769304.8384 55382.5396, 769304.8384 55382.5396)'),
  ('JLR-PKB', 'LINESTRING(772436.0839 58874.8675, 772430.8676 58121.9142, 772634.7723 58117.0848, 772685.0750 58118.0501, 772804.7526 58114.9974, 772905.6712 58115.1560, 772960.1532 58125.1810, 772980.2138 58142.7134, 773000.7543 58141.6736, 773027.5569 58120.1904, 773063.7375 58111.5556, 773102.4280 58109.0471, 773093.9094 58234.0771, 773096.3376 58304.7232, 773096.8498 58322.1959)'),
  ('JLR-RMB', 'LINESTRING(770468.8594 62979.7012, 771305.1417 62975.8062, 771379.8931 62997.8766, 771758.0423 62995.7211, 771970.2039 63000.7780, 772041.0675 63015.6102, 772142.3742 63063.0748, 772222.4465 63113.1016, 772251.2786 63142.5546, 772252.7814 63168.7093, 772260.8371 63196.9549, 772286.8058 63211.5738, 772298.4612 63234.7984, 772309.3934 63232.7556, 772319.8912 63182.5196, 772337.6510 63145.8566, 772397.8660 63097.7161, 772403.1041 63091.3610, 772403.1041 63091.3610)'),
  ('JLR-SDR', 'LINESTRING(772429.1398 57596.9651, 772429.1449 57306.0246, 772434.8052 57290.8243, 772457.3287 57281.6692, 772932.7298 57271.9645, 772945.9773 57278.6567, 772950.5274 57394.8959, 772957.2609 57584.1423, 772957.2609 57584.1423)')
) as v(kode, wkt)
where jalur.kode = v.kode;

update area set geom = st_forcepolygonccw(st_transform(st_geomfromtext(v.wkt, 32647), 4326))
from (values
  ('AREA-01', 'POLYGON((772143.1528 63111.2938, 772239.0841 63126.4414, 772253.5889 63175.9235, 772196.9322 63236.6043, 772131.3745 63184.1164, 772143.2600 63111.4543, 772175.6984 63150.2708, 772143.1528 63111.2938))'),
  ('AREA-02', 'POLYGON((772498.6943 56791.2419, 772504.5559 56819.3310, 772498.8707 56790.9348, 772539.0049 56810.8236, 772550.5605 56820.3469, 772535.9664 56842.8370, 772528.9560 56879.3740, 772494.4462 56880.4703, 772447.7339 56870.9738, 772474.1412 56813.0808, 772498.6943 56791.2419))'),
  ('AREA-03', 'POLYGON((772501.0884 56786.7728, 772504.1174 56745.2304, 772534.8764 56748.6707, 772570.4260 56769.8089, 772583.1266 56792.3898, 772555.2505 56818.1035, 772541.4321 56806.4701, 772501.1338 56786.3507, 772501.1338 56786.3507, 772501.0884 56786.7728))'),
  ('AREA-04', 'POLYGON((772879.0581 56907.9913, 772877.6405 56907.7956, 772877.6405 56907.7956, 772905.8170 56910.4193, 772918.6605 56916.9872, 772933.4424 56929.6226, 772939.5351 56942.4529, 772936.7750 56960.0739, 772923.4827 56946.2395, 772896.4820 56942.3683, 772876.8339 56940.4947, 772868.5069 56944.8709, 772860.3693 56951.6726, 772843.4705 56955.2792, 772835.7195 56924.9593, 772858.2511 56910.2126, 772879.0581 56907.9913))'),
  ('AREA-05', 'POLYGON((773434.6057 57092.6156, 773433.9147 57092.4505, 773433.9147 57092.4505, 773433.9431 57102.1054, 773438.7945 57115.2866, 773396.3130 57120.0858, 773383.2709 57096.1623, 773434.6057 57092.6156))')
) as v(kode, wkt)
where area.kode = v.kode;

-- ---------------------------------------------------------------- perapian teks jalur
-- Deskripsi tanpa angka: panjang, jumlah fasilitas, dan kategori ditampilkan langsung dari view di atas
-- supaya tidak pernah berbeda dengan hasil analisis.
update jalur set deskripsi = v.deskripsi, titik_awal = v.awal, titik_akhir = v.akhir
from (values
  ('JLR-RMB',
   'Jalur pedestrian di Kecamatan Rumbai yang berawal di Simpang 4 PCR, melewati tiga zebra cross, dan berakhir di sekitar Bundaran PHR dekat Taman PHR.',
   'Simpang 4 PCR (Zebra Cross Simpang 4 PCR), Lembah Damai',
   'Sekitar Bundaran PHR / Taman PHR, Lembah Damai'),
  ('JLR-PKB',
   'Jalur pedestrian di Kecamatan Pekanbaru Kota yang berawal di depan Halte Depan MP di Jl. Jenderal Sudirman, melewati titik pengamatan Trotoar Sudirman dan Jembatan Penyeberangan, lalu berbelok ke arah timur menuju Sumahilang.',
   'Depan Halte Depan MP, Kota Tinggi',
   'Sumahilang, Pekanbaru Kota'),
  ('JLR-BKR',
   'Jalur pedestrian di Kecamatan Bukit Raya yang berakhir di depan Halte RS Awal Bros, berseberangan dengan Halte RS Syafira.',
   'Tangkerang Selatan, Bukit Raya',
   'Depan Halte RS Awal Bros, Tangkerang Selatan'),
  ('JLR-PYS',
   'Jalur pedestrian pendek di Kecamatan Payung Sekaki yang menyeberangi jalan melalui jembatan penyeberangan orang (JPO). Titik JPO ini belum direkam sehingga belum terhitung dalam analisis.',
   'Labuh Baru Timur, Payung Sekaki',
   'Seberang JPO, Tangkerang Barat'),
  ('JLR-SDR',
   'Jalur pedestrian di Kelurahan Simpang Empat yang berawal sekitar 100 m dari Halte Depan Kantor Pos di Jl. Jenderal Sudirman.',
   'Sekitar Halte Depan Kantor Pos, Simpang Empat',
   'Simpang Empat')
) as v(kode, deskripsi, awal, akhir)
where jalur.kode = v.kode;

-- Ejaan kelurahan yang disingkat Google Maps ("Tengkerang Sel." -> "Tangkerang Selatan", dst.)
update jalur set alamat_lengkap = replace(replace(replace(replace(alamat_lengkap,
    'Tengkerang Sel.', 'Tangkerang Selatan'), 'Tengkerang Bar.', 'Tangkerang Barat'),
    'Labuh Baru Tim.', 'Labuh Baru Timur'), 'Sidomulyo Tim.', 'Sidomulyo Timur')
where alamat_lengkap ~ '(Sel|Bar|Tim)\.';
update titik_fasilitas set alamat = replace(replace(replace(replace(alamat,
    'Tengkerang Sel.', 'Tangkerang Selatan'), 'Tengkerang Bar.', 'Tangkerang Barat'),
    'Labuh Baru Tim.', 'Labuh Baru Timur'), 'Sidomulyo Tim.', 'Sidomulyo Timur')
where alamat ~ '(Sel|Bar|Tim)\.';

commit;

-- ===== Pengecekan: bandingkan dengan tabel Near ArcGIS =====
-- Harapan: JLR-RMB 2124,4 m · JLR-PKB 1654,3 m · JLR-SDR 1127,5 m · JLR-BKR 444,6 m · JLR-PYS 186,7 m
--          Halte Depan Kantor Pos 99,9 m · Halte Depan MP 9,9 m · Halte RS Awal Bros 2,2 m
select 'panjang' as cek, kode, panjang_m::text as nilai from v_jalur
union all select 'kategori', kode, kategori || ' (halte ≤20: ' || halte_20m || ', halte ≤100: ' || halte_100m || ', seberang: ' || penyeberangan_100m || ')' from v_kelayakan_jalur
union all select 'dalam buffer', jalur, string_agg(kode || ' ' || jarak_m || ' m', ', ' order by jarak_m) from v_titik_dalam_buffer group by jalur
union all select 'terjangkau', case when kategori = 'halte' then 'halte' else 'fasilitas' end,
                 count(*) filter (where status_akses = 'Terjangkau') || '/' || count(*)
          from v_akses_titik group by 2
order by 1, 2;
