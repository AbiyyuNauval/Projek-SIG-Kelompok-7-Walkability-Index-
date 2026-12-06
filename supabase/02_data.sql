-- 02_data.sql — LangkahKota Pekanbaru
-- Jalankan SETELAH 01_skema.sql. Aman dijalankan ulang (data lama dihapus dulu; tabel foto tidak disentuh).
-- Sumber: Waypoint/Jalur/Area_LangkahKota.xlsx (atribut) + titikPedestrian.json, Polyline_Pedestrian_UTM, Polygon_Pedestrian_UTM (geometri, UTM 47N -> WGS84).

begin;
truncate titik_fasilitas, jalur, area restart identity;

insert into titik_fasilitas (kode, nama, kategori, deskripsi, alamat, status_operasional, elevasi_m, geom) values
  ('HLT-01', 'Halte Arifin Ahmad depan Aulia Optical', 'halte', 'Halte bus, ±1,08 km dari Zebra Cross Masjid Rahmatullah.', 'Tangkerang Tengah, Marpoyan Damai, Kota Pekanbaru, Riau', 'tidak aktif', 13.56, st_geomfromtext('POINT(101.44229500 0.48039900)', 4326)),
  ('HLT-02', 'Halte BRK Syariah Mustafa Sari II', 'halte', 'Halte bus, ±1,36 km dari Zebra Cross Masjid Rahmatullah.', 'Tangkerang Tengah, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 14.77, st_geomfromtext('POINT(101.45402500 0.48237500)', 4326)),
  ('HLT-03', 'Halte BRK Syariah Mustafa Sari II (2)', 'halte', 'Halte bus, ±1,37 km dari Zebra Cross Masjid Rahmatullah.', 'Tengkerang Sel., Bukit Raya, Kota Pekanbaru, Riau', 'aktif', 15.61, st_geomfromtext('POINT(101.45435100 0.48252400)', 4326)),
  ('HLT-04', 'Halte Bus Kasah', 'halte', 'Halte bus, ±1,12 km dari Zebra Cross depan PKK.', 'Tangkerang Tengah, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 12.76, st_geomfromtext('POINT(101.45438500 0.48810100)', 4326)),
  ('HLT-05', 'Halte Dekat PCR', 'halte', 'Halte bus, ±505 m dari Zebra Cross Simpang 4 PCR.', 'Umban Sari, Rumbai, Kota Pekanbaru, Riau', 'aktif', 19.81, st_geomfromtext('POINT(101.42906045 0.57365834)', 4326)),
  ('HLT-06', 'Halte Depan Gacoan Sudirman', 'halte', 'Halte bus, ±851 m dari Zebra Cross Masjid Rahmatullah2.', 'Wonorejo, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 18.15, st_geomfromtext('POINT(101.45106000 0.50610600)', 4326)),
  ('HLT-07', 'Halte Depan Kantor Pos', 'halte', 'Halte bus di koridor Jl. Jenderal Sudirman, ±816 m dari Jembatan Penyebrangan.', 'Sumahilang, Pekanbaru Kota, Kota Pekanbaru, Riau', 'aktif', 20.92, st_geomfromtext('POINT(101.44766352 0.52152040)', 4326)),
  ('HLT-08', 'Halte Depan MP', 'halte', 'Halte bus di koridor Jl. Jenderal Sudirman, ±340 m dari Jembatan Penyebrangan.', 'Kota Tinggi, Pekanbaru Kota, Kota Pekanbaru, Riau', 'aktif', 15.76, st_geomfromtext('POINT(101.44775667 0.53189167)', 4326)),
  ('HLT-09', 'Halte Depan Vinia', 'halte', 'Halte bus di koridor Jl. Jenderal Sudirman, ±491 m dari Jembatan Penyebrangan.', 'Sumahilang, Pekanbaru Kota, Kota Pekanbaru, Riau', 'aktif', 16.45, st_geomfromtext('POINT(101.44767500 0.52445167)', 4326)),
  ('HLT-10', 'Halte Greencity Walk', 'halte', 'Halte bus di koridor Jl. Jenderal Sudirman, ±140 m dari Zebra Cross Taman Kota.', 'Jadirejo, Sukajadi, Kota Pekanbaru, Riau', 'aktif', 13.53, st_geomfromtext('POINT(101.44732091 0.51419128)', 4326)),
  ('HLT-11', 'Halte im3 samping Jl. Pinang', 'halte', 'Halte bus, ±904 m dari Zebra Cross Masjid Rahmatullah2.', 'Wonorejo, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 17.87, st_geomfromtext('POINT(101.45291600 0.50396300)', 4326)),
  ('HLT-12', 'Halte Nangka', 'halte', 'Halte bus, ±584 m dari Zebra Cross Taman Kota.', 'Wonorejo, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 15.5, st_geomfromtext('POINT(101.44539300 0.50890900)', 4326)),
  ('HLT-13', 'Halte RS Awal Bros', 'halte', 'Halte bus, ±1,21 km dari Zebra Cross RSIA Annisa.', 'Tengkerang Sel., Bukit Raya, Kota Pekanbaru, Riau', 'aktif', 13.39, st_geomfromtext('POINT(101.45550100 0.49624300)', 4326)),
  ('HLT-14', 'Halte RS Syafira', 'halte', 'Halte bus, ±1,18 km dari Zebra Cross RSIA Annisa.', 'Tangkerang Tengah, Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 15.31, st_geomfromtext('POINT(101.45522100 0.49621400)', 4326)),
  ('HLT-15', 'Halte Sempoerna', 'halte', 'Halte bus, ±1,11 km dari Zebra Cross Masjid Rahmatullah.', 'Sidomulyo Tim., Marpoyan Damai, Kota Pekanbaru, Riau', 'aktif', 13.73, st_geomfromtext('POINT(101.44217000 0.48015000)', 4326)),
  ('HLT-16', 'Halte SMK 2', 'halte', 'Halte bus, ±864 m dari Zebra Cross Taman Kota (1).', 'Cinta Raja, Kota Pekanbaru, Riau', 'aktif', 16.1, st_geomfromtext('POINT(101.45579000 0.51046300)', 4326)),
  ('HLT-17', 'Halte Taman Kota', 'halte', 'Halte bus di koridor Jl. Jenderal Sudirman, ±120 m dari Zebra Cross Taman Kota.', 'Simpang Empat, Pekanbaru Kota, Kota Pekanbaru, Riau', 'aktif', 14.65, st_geomfromtext('POINT(101.44761463 0.51420894)', 4326)),
  ('ZC-01', 'Zebra Cross Bundaran PHR', 'zebra_cross', 'Zebra cross, ±1,85 km dari Halte Dekat PCR.', 'Lembah Damai, Kota Pekanbaru, Riau', null, 10.34, st_geomfromtext('POINT(101.44535667 0.57022000)', 4326)),
  ('ZC-02', 'Zebra Cross Dekat Simpang 4 PCR', 'zebra_cross', 'Zebra cross, ±613 m dari Halte Dekat PCR.', 'Lembah Damai, Kota Pekanbaru, Riau', null, 12.75, st_geomfromtext('POINT(101.43245833 0.56932000)', 4326)),
  ('ZC-03', 'Zebra Cross depan PKK', 'zebra_cross', 'Zebra cross, ±1,12 km dari Halte Bus Kasah.', 'Tangkerang Tengah, Kota Pekanbaru, Riau', null, 15.26, st_geomfromtext('POINT(101.44482000 0.49135167)', 4326)),
  ('ZC-04', 'Zebra Cross Masjid Rahmatullah', 'zebra_cross', 'Zebra cross, ±1,08 km dari Halte Arifin Ahmad depan Aulia Optical.', 'Tangkerang Tengah, Kota Pekanbaru, Riau', null, 15.06, st_geomfromtext('POINT(101.44442913 0.48990243)', 4326)),
  ('ZC-05', 'Zebra Cross Masjid Rahmatullah2', 'zebra_cross', 'Zebra cross, ±851 m dari Halte Depan Gacoan Sudirman.', 'Tangkerang Tengah, Kota Pekanbaru, Riau', null, 14.7, st_geomfromtext('POINT(101.44532833 0.50103667)', 4326)),
  ('ZC-06', 'Zebra Cross Puskesmas Garuda', 'zebra_cross', 'Zebra cross, ±1,12 km dari Halte Bus Kasah.', 'Tangkerang Tengah, Kota Pekanbaru, Riau', null, 13.52, st_geomfromtext('POINT(101.44490277 0.49161179)', 4326)),
  ('ZC-07', 'Zebra Cross RSIA Annisa', 'zebra_cross', 'Zebra cross, ±999 m dari Halte Depan Gacoan Sudirman.', 'Tangkerang Tengah, Kota Pekanbaru, Riau', null, 15.01, st_geomfromtext('POINT(101.44511659 0.49936362)', 4326)),
  ('ZC-08', 'Zebra Cross Simpang 4 PCR', 'zebra_cross', 'Zebra cross, ±505 m dari Halte Dekat PCR.', 'Lembah Damai, Kota Pekanbaru, Riau', null, 11.14, st_geomfromtext('POINT(101.43004998 0.56922143)', 4326)),
  ('ZC-09', 'Zebra Cross Taman Kota', 'zebra_cross', 'Zebra cross di koridor Jl. Jenderal Sudirman, ±120 m dari Halte Taman Kota.', 'Simpang Empat, Kota Pekanbaru, Riau', null, 16.96, st_geomfromtext('POINT(101.44823333 0.51332167)', 4326)),
  ('ZC-10', 'Zebra Cross Taman Kota (1)', 'zebra_cross', 'Zebra cross di koridor Jl. Jenderal Sudirman, ±136 m dari Halte Taman Kota.', 'Simpang Empat, Kota Pekanbaru, Riau', null, 18.0, st_geomfromtext('POINT(101.44872445 0.51369850)', 4326)),
  ('JPO-01', 'Jembatan Penyebrangan', 'jpo', 'Jembatan penyeberangan orang (JPO) di koridor Jl. Jenderal Sudirman, ±340 m dari Halte Depan MP.', 'Sukaramai, Kota Pekanbaru, Riau', null, 14.44, st_geomfromtext('POINT(101.44739532 0.52885669)', 4326)),
  ('ZC-11', 'Penyebrangan Sembilang', 'zebra_cross', 'Fasilitas penyeberangan, ±2,74 km dari Halte Dekat PCR.', 'Limbungan, Kota Pekanbaru, Riau', null, 8.93, st_geomfromtext('POINT(101.44966628 0.56018673)', 4326)),
  ('TRT-01', 'Trotoar Sudirman', 'trotoar', 'Titik pengamatan trotoar di koridor Jl. Jenderal Sudirman, ±236 m dari Halte Depan MP.', 'Kota Tinggi, Kota Pekanbaru, Riau', null, 14.84, st_geomfromtext('POINT(101.44774000 0.52977333)', 4326));

insert into jalur (kode, nama, kecamatan, deskripsi, alamat_lengkap, titik_awal, titik_akhir, geom) values
  ('JLR-RMB', 'Jalur Pedestrian Kecamatan Rumbai', 'Rumbai', 'Jalur pedestrian ±2,12 km di Kecamatan Rumbai, terhubung dengan 3 fasilitas dalam radius 100 m.', 'Lembah Damai, Kota Pekanbaru, Riau', 'Lembah Damai, Kota Pekanbaru, Riau', 'Lembah Damai, Kota Pekanbaru, Riau',
   st_geomfromtext('LINESTRING(101.43002060 0.56928112, 101.43752958 0.56924272, 101.43820086 0.56944193, 101.44159624 0.56942099, 101.44350125 0.56946589, 101.44413759 0.56959969, 101.44504740 0.57002833, 101.44576655 0.57048022, 101.44602555 0.57074633, 101.44603914 0.57098274, 101.44611158 0.57123802, 101.44634481 0.57137006, 101.44644955 0.57157994, 101.44654770 0.57156144, 101.44664177 0.57110731, 101.44680109 0.57077585, 101.44734158 0.57034047, 101.44738858 0.57028301, 101.44738858 0.57028301)', 4326)),
  ('JLR-PKB', 'Jalur Pedestrian Kecamatan Pekanbaru Kota', 'Pekanbaru Kota', 'Jalur pedestrian ±1,65 km di Kecamatan Pekanbaru Kota, terhubung dengan 3 fasilitas dalam radius 100 m.', 'Kota Tinggi, Kota Pekanbaru, Riau', 'Kota Tinggi, Kota Pekanbaru, Riau', 'Sumahilang, Kota Pekanbaru, Riau',
   st_geomfromtext('LINESTRING(101.44766914 0.53217002, 101.44761963 0.52536409, 101.44945045 0.52531972, 101.44990211 0.52532827, 101.45097667 0.52530025, 101.45188280 0.52530132, 101.45237202 0.52539175, 101.45255220 0.52555015, 101.45273663 0.52554068, 101.45297721 0.52534640, 101.45330204 0.52526822, 101.45364942 0.52524541, 101.45357338 0.52637558, 101.45359543 0.52701414, 101.45360009 0.52717207)', 4326)),
  ('JLR-BKR', 'Jalur Pedestrian Kecamatan Bukit Raya', 'Bukit Raya', 'Jalur pedestrian ±445 m di Kecamatan Bukit Raya, terhubung dengan 2 fasilitas dalam radius 100 m.', 'Tengkerang Sel., Kota Pekanbaru, Riau', 'Tengkerang Sel., Kota Pekanbaru, Riau', 'Tengkerang Sel., Kota Pekanbaru, Riau',
   st_geomfromtext('LINESTRING(101.45468092 0.49935880, 101.45499435 0.49897278, 101.45525601 0.49858155, 101.45539012 0.49822391, 101.45551117 0.49796187, 101.45563222 0.49760817, 101.45565048 0.49735273, 101.45567763 0.49709846, 101.45557430 0.49659384, 101.45538177 0.49587929, 101.45530123 0.49565764, 101.45530123 0.49565764)', 4326)),
  ('JLR-PYS', 'Jalur Pedestrian Kecamatan Payung Sekaki', 'Payung Sekaki', 'Jalur pedestrian ±187 m di Kecamatan Payung Sekaki yang melintasi jembatan penyeberangan orang (JPO).', 'Labuh Baru Tim., Kota Pekanbaru, Riau', 'Labuh Baru Tim., Kota Pekanbaru, Riau', 'Tengkerang Bar., Kota Pekanbaru, Riau',
   st_geomfromtext('LINESTRING(101.41954820 0.50084253, 101.41977435 0.50088888, 101.42006373 0.50096974, 101.42009838 0.50097487, 101.42008777 0.50102365, 101.42019134 0.50077445, 101.42025187 0.50078685, 101.41954185 0.50061339, 101.41954185 0.50061339)', 4326)),
  ('JLR-SDR', 'Jalur Pedestrian Sudirman', 'Marpoyan Damai', 'Jalur pedestrian ±1,13 km, terhubung dengan 1 fasilitas dalam radius 100 m.', 'Simpang Empat, Kota Pekanbaru, Riau', 'Simpang Empat, Kota Pekanbaru, Riau', 'Simpang Empat, Kota Pekanbaru, Riau',
   st_geomfromtext('LINESTRING(101.44760228 0.52061909, 101.44760132 0.51798928, 101.44765209 0.51785186, 101.44785429 0.51776903, 101.45212280 0.51767965, 101.45224177 0.51774009, 101.45228303 0.51879076, 101.45234415 0.52050133, 101.45234415 0.52050133)', 4326));

insert into area (kode, nama, jenis, deskripsi, alamat_lengkap, akses_publik, jam_akses, geom) values
  ('AREA-01', 'Taman PHR', 'taman', 'Area seluas ±10.136 m², ±32 m dari Zebra Cross Bundaran PHR.', 'Jl. Paus, Limbungan Baru, Kec. Rumbai, Kota Pekanbaru, Riau', 'terbatas', '07:00 - 18:00',
   st_geomfromtext('POLYGON((101.44505457 0.57046418, 101.44591599 0.57060073, 101.44604642 0.57104795, 101.44553794 0.57159666, 101.44494910 0.57112247, 101.44505554 0.57046563, 101.44534695 0.57081637, 101.44505457 0.57046418))', 4326)),
  ('AREA-02', 'RTH Putri Kaca Mayang', 'ruang_terbuka_publik', 'Area seluas ±5.805 m², ±1 m dari Zebra Cross Taman Kota.', 'Jl. Jend. Sudirman No. 474, Jadirejo, Kec. Sukajadi, Kota Pekanbaru, Riau', 'ya', '24 jam',
   st_geomfromtext('POLYGON((101.44822401 0.51333592, 101.44827674 0.51358979, 101.44822559 0.51333314, 101.44858602 0.51351278, 101.44868981 0.51359882, 101.44855885 0.51380216, 101.44849603 0.51413244, 101.44818618 0.51414247, 101.44776672 0.51405679, 101.44800363 0.51353340, 101.44822401 0.51333592))', 4326)),
  ('AREA-03', 'RTH Putri Kaca Mayang 2', 'ruang_terbuka_publik', 'Area seluas ±3.595 m², ±3 m dari Zebra Cross Taman Kota.', 'Jl. Jend. Sudirman No. 474, Jadirejo, Kec. Sukajadi, Kota Pekanbaru, Riau', 'ya', '24 jam',
   st_geomfromtext('POLYGON((101.44824549 0.51329551, 101.44827255 0.51292000, 101.44854874 0.51295099, 101.44886800 0.51314194, 101.44898212 0.51334600, 101.44873191 0.51357852, 101.44860780 0.51347342, 101.44824590 0.51329170, 101.44824590 0.51329170, 101.44824549 0.51329551))', 4326)),
  ('AREA-04', 'Taman Dekat Ardut', 'taman', 'Taman seluas ±3.250 m², ±297 m dari Zebra Cross Taman Kota (1).', 'Simpang Empat, Kota Pekanbaru, Riau', 'ya', '24 jam',
   st_geomfromtext('POLYGON((101.45163964 0.51438989, 101.45162691 0.51438813, 101.45162691 0.51438813, 101.45187991 0.51441175, 101.45199525 0.51447107, 101.45212802 0.51458523, 101.45218277 0.51470118, 101.45215804 0.51486047, 101.45203865 0.51473546, 101.45179620 0.51470057, 101.45161978 0.51468370, 101.45154503 0.51472328, 101.45147198 0.51478479, 101.45132026 0.51481745, 101.45125056 0.51454342, 101.45145282 0.51441004, 101.45163964 0.51438989))', 4326)),
  ('AREA-05', 'Taman Kota', 'taman', 'Taman seluas ±1.098 m², ±624 m dari Halte SMK 2.', 'Jl. Rupat No.10 / sekitar Jl. Diponegoro, Kecamatan Pekanbaru Kota & Sail.', 'ya', '07:00 - 22:00',
   st_geomfromtext('POLYGON((101.45662843 0.51605677, 101.45662222 0.51605528, 101.45662222 0.51605528, 101.45662251 0.51614255, 101.45666612 0.51626168, 101.45628470 0.51630520, 101.45616751 0.51608901, 101.45662843 0.51605677))', 4326));

commit;

-- ===== Pengecekan: hasilnya tampil sebagai tabel di bawah editor =====
select 'jumlah baris' as cek, 'titik_fasilitas' as objek, count(*)::numeric as nilai, '30' as harapan from titik_fasilitas
union all select 'jumlah baris', 'jalur', count(*), '5' from jalur
union all select 'jumlah baris', 'area', count(*), '5' from area
union all select 'geometri tidak valid', 'semua tabel',
  (select count(*) from titik_fasilitas where not st_isvalid(geom)) + (select count(*) from jalur where not st_isvalid(geom)) + (select count(*) from area where not st_isvalid(geom)), '0'
union all (select 'panjang_m', kode, panjang_m, 'xlsx: ' || case kode when 'JLR-RMB' then '2124' when 'JLR-PKB' then '1654' when 'JLR-BKR' then '445' when 'JLR-PYS' then '187' else '1128' end from v_jalur order by kode)
union all (select 'fasilitas 100 m', kode, jumlah_fasilitas, array_to_string(fasilitas_terhubung, ', ') from v_jalur order by kode)
union all (select 'luas_m2', kode, luas_m2, 'keliling ' || keliling_m || ' m' from v_area order by kode);
