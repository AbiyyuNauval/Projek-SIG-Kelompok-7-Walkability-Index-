-- 06_sinkron_foto.sql — LangkahKota Pekanbaru
-- Mengisi tabel foto secara otomatis dari file yang sudah diunggah ke Storage bucket "foto".
-- Jalankan ulang setiap kali selesai menambah, mengganti nama, atau menghapus foto di bucket.
--
-- Aturan nama file (huruf besar/kecil bebas, ekstensi jpg/jpeg/png/webp):
--   <KODE>.<ekstensi>              contoh: HLT-08.png, AREA-02.jpeg      (satu foto per objek)
--   <KODE>_<nomor>.<ekstensi>      contoh: HLT-08_02.jpg, JLR-PKB_01.jpg (foto tambahan)
--   - KODE  = kode objek di tabel titik_fasilitas / jalur / area
--   - nomor = urutan foto (tanpa nomor dianggap 1); nomor terkecil otomatis menjadi foto sampul
-- File diletakkan langsung di bucket (bukan di dalam folder).
-- Kolom keterangan dan tanggal_foto boleh diisi manual lewat Table Editor; sinkronisasi ulang tidak menimpanya.

begin;

-- 1. Hapus baris foto yang filenya sudah tidak ada di bucket
delete from foto f
where not exists (select 1 from storage.objects o where o.bucket_id = 'foto' and o.name = f.file);

-- 2. Tambahkan file baru yang namanya sesuai aturan
insert into foto (kode_objek, file, urutan, sampul)
select upper((regexp_match(o.name, '^([A-Za-z]+-[A-Za-z0-9]+)(?:_(\d+))?\.(jpe?g|png|webp)$', 'i'))[1]),
       o.name,
       coalesce(((regexp_match(o.name, '^([A-Za-z]+-[A-Za-z0-9]+)(?:_(\d+))?\.(jpe?g|png|webp)$', 'i'))[2])::int, 1),
       false
from storage.objects o
where o.bucket_id = 'foto'
  and o.name ~* '^[A-Za-z]+-[A-Za-z0-9]+(_\d+)?\.(jpe?g|png|webp)$'
on conflict (file) do nothing;

-- 3. Sampul = foto dengan nomor terkecil per objek
with pertama as (select distinct on (kode_objek) id from foto order by kode_objek, urutan, id)
update foto f
set sampul = (f.id in (select id from pertama))
where f.sampul is distinct from (f.id in (select id from pertama));

commit;

-- ===== Pengecekan =====
-- Baris dengan status selain "OK" perlu diperbaiki (ganti nama file di Storage lalu jalankan ulang file ini).
select * from (
  select o.name as file,
         case
           when o.name !~* '^[A-Za-z]+-[A-Za-z0-9]+(_\d+)?\.(jpe?g|png|webp)$'
             then 'Nama tidak sesuai aturan KODE.jpg / KODE_nomor.jpg (atau berada di dalam folder)'
           when f.kode_objek not in (select kode from titik_fasilitas union select kode from jalur union select kode from area)
             then 'Kode ' || f.kode_objek || ' tidak ditemukan di tabel mana pun'
           else 'OK'
         end as status,
         f.kode_objek, f.urutan, f.sampul
  from storage.objects o
  left join foto f on f.file = o.name
  where o.bucket_id = 'foto'
) cek
order by (status = 'OK'), file;
