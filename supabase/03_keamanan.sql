-- 03_keamanan.sql — LangkahKota Pekanbaru
-- Row Level Security: pengunjung web (anon key) hanya boleh MEMBACA.
-- Menambah/mengubah/menghapus data tetap bisa lewat dashboard Supabase (Table Editor / SQL Editor).
-- Jalankan setelah 01 dan 02. Aman dijalankan ulang.

alter table titik_fasilitas enable row level security;
alter table jalur           enable row level security;
alter table area            enable row level security;
alter table foto            enable row level security;

drop policy if exists "baca publik" on titik_fasilitas;
drop policy if exists "baca publik" on jalur;
drop policy if exists "baca publik" on area;
drop policy if exists "baca publik" on foto;

create policy "baca publik" on titik_fasilitas for select to anon, authenticated using (true);
create policy "baca publik" on jalur           for select to anon, authenticated using (true);
create policy "baca publik" on area            for select to anon, authenticated using (true);
create policy "baca publik" on foto            for select to anon, authenticated using (true);

-- Bucket Storage untuk foto (publik = gambar bisa dibuka lewat URL tanpa login).
-- Jika bucket "foto" sudah dibuat lewat dashboard, baris ini tidak mengubah apa pun.
insert into storage.buckets (id, name, public)
values ('foto', 'foto', true)
on conflict (id) do nothing;

-- Pengecekan: setiap tabel harus rls_aktif = true dan punya 1 policy
select c.relname as tabel, c.relrowsecurity as rls_aktif,
       (select count(*) from pg_policies p where p.tablename = c.relname and p.schemaname = 'public') as jumlah_policy
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('titik_fasilitas', 'jalur', 'area', 'foto')
order by 1;
