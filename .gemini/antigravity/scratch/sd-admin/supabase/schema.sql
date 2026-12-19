-- =====================================================================
-- Skema Web Administrasi Sekolah SD  (Supabase / PostgreSQL)
-- Jalankan di Supabase SQL Editor. Idempotent sebisa mungkin.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Util: trigger updated_at
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- A. TABEL MASTER
-- ---------------------------------------------------------------------
create table if not exists public.kelas (
  id uuid primary key default gen_random_uuid(),
  nama_kelas text not null,
  tingkat smallint not null check (tingkat between 1 and 6),
  tahun_ajaran text not null,
  created_at timestamptz not null default now(),
  unique (nama_kelas, tahun_ajaran)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama_lengkap text not null default '',
  nip text,
  role text not null default 'guru' check (role in ('admin','guru')),
  jabatan text,
  kelas_wali_id uuid references public.kelas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.identitas_sekolah (
  id smallint primary key default 1 check (id = 1), -- singleton
  nama_instansi text not null default 'PEMERINTAH KABUPATEN/KOTA',
  nama_sekolah text not null default 'SD NEGERI CONTOH',
  npsn text,
  alamat text,
  telepon text,
  email text,
  logo_url text,
  updated_at timestamptz not null default now()
);
insert into public.identitas_sekolah (id) values (1) on conflict do nothing;

create table if not exists public.mata_pelajaran (
  id uuid primary key default gen_random_uuid(),
  nama_mapel text not null,
  kode_mapel text not null unique
);

create table if not exists public.siswa (
  id uuid primary key default gen_random_uuid(),
  kelas_id uuid not null references public.kelas(id) on delete restrict,
  nisn text unique,
  nama_lengkap text not null,
  jenis_kelamin text not null check (jenis_kelamin in ('L','P')),
  status text not null default 'aktif' check (status in ('aktif','pindah','lulus')),
  created_at timestamptz not null default now()
);
create index if not exists siswa_kelas_idx on public.siswa(kelas_id);

-- ---------------------------------------------------------------------
-- B. TABEL HARIAN & INTERAKTIF
-- ---------------------------------------------------------------------
create table if not exists public.absensi_pegawai (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null default current_date,
  jam_hadir time,
  ttd_hadir_url text,
  jam_pulang time,
  ttd_pulang_url text,
  status text not null default 'H' check (status in ('H','S','I','DL')),
  keterangan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tanggal)
);
create index if not exists absensi_pegawai_tgl_idx on public.absensi_pegawai(tanggal);

create table if not exists public.jurnal_mengajar (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.profiles(id) on delete cascade,
  kelas_id uuid not null references public.kelas(id) on delete restrict,
  mapel_id uuid not null references public.mata_pelajaran(id) on delete restrict,
  tanggal date not null default current_date,
  materi text not null,
  kendala text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guru_id, kelas_id, mapel_id, tanggal)
);
create index if not exists jurnal_tgl_idx on public.jurnal_mengajar(tanggal);

create table if not exists public.absensi_siswa (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  kelas_id uuid not null references public.kelas(id) on delete restrict,
  guru_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null default current_date,
  status text not null default 'H' check (status in ('H','S','I','A')),
  keterangan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (siswa_id, tanggal)
);
create index if not exists absensi_siswa_kelas_tgl_idx on public.absensi_siswa(kelas_id, tanggal);

create table if not exists public.catatan_kejadian (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  guru_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null default current_date,
  jenis text not null check (jenis in ('perilaku','konseling','home_visit')),
  uraian text not null,
  tindak_lanjut text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.berita_sekolah (
  id uuid primary key default gen_random_uuid(),
  penulis_id uuid not null references public.profiles(id) on delete cascade,
  judul text not null,
  isi text not null,
  gambar_url text,
  kategori text not null default 'berita' check (kategori in ('pengumuman','berita','agenda')),
  is_pinned boolean not null default false,
  status text not null default 'publish' check (status in ('publish','draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pengaduan (
  id uuid primary key default gen_random_uuid(),
  pelapor_id uuid not null references public.profiles(id) on delete cascade,
  judul text not null,
  kategori text not null check (kategori in ('sarana','akademik','kesiswaan','administrasi','lainnya')),
  isi text not null,
  lampiran_url text,
  status text not null default 'menunggu' check (status in ('menunggu','diproses','selesai')),
  tanggapan_admin text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- C. PENILAIAN, KELAS, DOKUMEN & SUPERVISI
-- ---------------------------------------------------------------------
create table if not exists public.nilai_siswa (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa(id) on delete cascade,
  mapel_id uuid not null references public.mata_pelajaran(id) on delete restrict,
  guru_id uuid not null references public.profiles(id) on delete cascade,
  semester smallint not null check (semester in (1,2)),
  jenis_nilai text not null check (jenis_nilai in ('formatif','sumatif')),
  judul_penilaian text not null,
  skor numeric(5,2) not null check (skor between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventaris_kelas (
  id uuid primary key default gen_random_uuid(),
  kelas_id uuid not null references public.kelas(id) on delete cascade,
  nama_barang text not null,
  jumlah integer not null default 1 check (jumlah >= 0),
  kondisi text not null default 'baik' check (kondisi in ('baik','rusak_ringan','rusak_berat')),
  updated_at timestamptz not null default now(),
  unique (kelas_id, nama_barang)
);

create table if not exists public.dokumen_administrasi (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.profiles(id) on delete cascade,
  kelas_id uuid not null references public.kelas(id) on delete restrict,
  mapel_id uuid references public.mata_pelajaran(id) on delete set null,
  kategori text not null check (kategori in ('prota','promes','atp','modul_ajar','kisi_kisi','lainnya')),
  judul text not null,
  file_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supervisi_guru (
  id uuid primary key default gen_random_uuid(),
  guru_id uuid not null references public.profiles(id) on delete cascade,
  supervisor_id uuid not null references public.profiles(id) on delete restrict,
  tanggal date not null default current_date,
  aspek_penilaian jsonb not null default '[]'::jsonb,
  nilai_akhir numeric(5,2) check (nilai_akhir between 0 and 100),
  catatan text,
  tindak_lanjut text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.administrasi_sekolah (
  id uuid primary key default gen_random_uuid(),
  pengunggah_id uuid not null references public.profiles(id) on delete cascade,
  kategori text not null check (kategori in ('sk','surat_masuk','surat_keluar','program_sekolah','notula','lainnya')),
  judul text not null,
  nomor_dokumen text,
  tanggal date not null default current_date,
  file_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Trigger updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','identitas_sekolah','absensi_pegawai','jurnal_mengajar','absensi_siswa',
    'catatan_kejadian','berita_sekolah','pengaduan','nilai_siswa','inventaris_kelas',
    'dokumen_administrasi','supervisi_guru','administrasi_sekolah'
  ] loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$s
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Auto-buat profil saat user baru dibuat di Supabase Auth
-- (role selalu 'guru'; promosi ke admin dilakukan manual oleh admin/SQL)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nama_lengkap, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'nama_lengkap', split_part(new.email,'@',1)), 'guru')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Helper RLS
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Cegah guru mengubah role / jabatan sendiri (privilege escalation)
create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null then
    new.role = old.role;
    new.kelas_wali_id = old.kelas_wali_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_profiles_protect on public.profiles;
create trigger trg_profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','identitas_sekolah','kelas','mata_pelajaran','siswa','absensi_pegawai',
    'jurnal_mengajar','absensi_siswa','catatan_kejadian','berita_sekolah','pengaduan',
    'nilai_siswa','inventaris_kelas','dokumen_administrasi','supervisi_guru','administrasi_sekolah'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Master data: semua user login boleh baca, admin kelola
do $$
declare t text;
begin
  foreach t in array array['identitas_sekolah','kelas','mata_pelajaran','siswa'] loop
    execute format('drop policy if exists "%1$s_read" on public.%1$s', t);
    execute format('drop policy if exists "%1$s_admin_all" on public.%1$s', t);
    execute format('create policy "%1$s_read" on public.%1$s for select to authenticated using (true)', t);
    execute format('create policy "%1$s_admin_all" on public.%1$s for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- profiles
drop policy if exists profiles_read on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Tabel milik guru (kolom pemilik berbeda-beda): baca = pemilik/admin, tulis = pemilik/admin
-- absensi_pegawai: semua login boleh baca (rekap kehadiran dashboard), tulis hanya milik sendiri
drop policy if exists absensi_pegawai_read on public.absensi_pegawai;
drop policy if exists absensi_pegawai_ins on public.absensi_pegawai;
drop policy if exists absensi_pegawai_upd on public.absensi_pegawai;
drop policy if exists absensi_pegawai_del on public.absensi_pegawai;
create policy absensi_pegawai_read on public.absensi_pegawai for select to authenticated using (true);
create policy absensi_pegawai_ins on public.absensi_pegawai for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());
create policy absensi_pegawai_upd on public.absensi_pegawai for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy absensi_pegawai_del on public.absensi_pegawai for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- jurnal_mengajar (dibaca semua login agar dashboard dapat meringkas; ubah/hapus milik sendiri)
drop policy if exists jurnal_read on public.jurnal_mengajar;
drop policy if exists jurnal_ins on public.jurnal_mengajar;
drop policy if exists jurnal_upd on public.jurnal_mengajar;
drop policy if exists jurnal_del on public.jurnal_mengajar;
create policy jurnal_read on public.jurnal_mengajar for select to authenticated
  using (guru_id = auth.uid() or public.is_admin());
create policy jurnal_ins on public.jurnal_mengajar for insert to authenticated
  with check (guru_id = auth.uid());
create policy jurnal_upd on public.jurnal_mengajar for update to authenticated
  using (guru_id = auth.uid()) with check (guru_id = auth.uid());
create policy jurnal_del on public.jurnal_mengajar for delete to authenticated
  using (guru_id = auth.uid());

-- Pola sama untuk tabel guru lainnya
do $$
declare r record;
begin
  for r in select * from (values
    ('absensi_siswa','guru_id'),
    ('catatan_kejadian','guru_id'),
    ('nilai_siswa','guru_id'),
    ('dokumen_administrasi','guru_id')
  ) as v(tbl, col) loop
    execute format('drop policy if exists "%1$s_read" on public.%1$s', r.tbl);
    execute format('drop policy if exists "%1$s_ins" on public.%1$s', r.tbl);
    execute format('drop policy if exists "%1$s_upd" on public.%1$s', r.tbl);
    execute format('drop policy if exists "%1$s_del" on public.%1$s', r.tbl);
    execute format('create policy "%1$s_read" on public.%1$s for select to authenticated
                    using (%2$I = auth.uid() or public.is_admin())', r.tbl, r.col);
    execute format('create policy "%1$s_ins" on public.%1$s for insert to authenticated
                    with check (%2$I = auth.uid())', r.tbl, r.col);
    execute format('create policy "%1$s_upd" on public.%1$s for update to authenticated
                    using (%2$I = auth.uid()) with check (%2$I = auth.uid())', r.tbl, r.col);
    execute format('create policy "%1$s_del" on public.%1$s for delete to authenticated
                    using (%2$I = auth.uid())', r.tbl, r.col);
  end loop;
end $$;

-- Guru boleh membaca dokumen perangkat ajar semua guru? Tidak: hanya milik sendiri + admin (sudah di atas).

-- inventaris_kelas: baca semua login; tulis oleh guru wali kelas tsb atau admin
drop policy if exists inventaris_read on public.inventaris_kelas;
drop policy if exists inventaris_write on public.inventaris_kelas;
create policy inventaris_read on public.inventaris_kelas for select to authenticated using (true);
create policy inventaris_write on public.inventaris_kelas for all to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.kelas_wali_id = kelas_id))
  with check (public.is_admin() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.kelas_wali_id = kelas_id));

-- berita_sekolah
drop policy if exists berita_read on public.berita_sekolah;
drop policy if exists berita_admin_all on public.berita_sekolah;
create policy berita_read on public.berita_sekolah for select to authenticated
  using (status = 'publish' or public.is_admin());
create policy berita_admin_all on public.berita_sekolah for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- pengaduan: pelapor melihat miliknya; admin melihat & menanggapi semua
drop policy if exists pengaduan_read on public.pengaduan;
drop policy if exists pengaduan_ins on public.pengaduan;
drop policy if exists pengaduan_upd_admin on public.pengaduan;
drop policy if exists pengaduan_del_own on public.pengaduan;
create policy pengaduan_read on public.pengaduan for select to authenticated
  using (pelapor_id = auth.uid() or public.is_admin());
create policy pengaduan_ins on public.pengaduan for insert to authenticated
  with check (pelapor_id = auth.uid() and status = 'menunggu' and tanggapan_admin is null);
create policy pengaduan_upd_admin on public.pengaduan for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy pengaduan_del_own on public.pengaduan for delete to authenticated
  using (pelapor_id = auth.uid() and status = 'menunggu');

-- supervisi_guru: guru membaca miliknya; admin kelola
drop policy if exists supervisi_read on public.supervisi_guru;
drop policy if exists supervisi_admin_all on public.supervisi_guru;
create policy supervisi_read on public.supervisi_guru for select to authenticated
  using (guru_id = auth.uid() or public.is_admin());
create policy supervisi_admin_all on public.supervisi_guru for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- administrasi_sekolah: hanya admin
drop policy if exists adm_sekolah_admin_all on public.administrasi_sekolah;
create policy adm_sekolah_admin_all on public.administrasi_sekolah for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'absensi_pegawai','jurnal_mengajar','absensi_siswa','catatan_kejadian','berita_sekolah','pengaduan'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Storage buckets
--   media-sekolah    : publik (gambar berita + logo kop)
--   perangkat-ajar, tanda-tangan, lampiran-pengaduan : privat (signed URL)
-- Konvensi path file privat: <user_id>/<nama-file>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values
  ('media-sekolah', 'media-sekolah', true, 5242880),
  ('perangkat-ajar', 'perangkat-ajar', false, 20971520),
  ('tanda-tangan', 'tanda-tangan', false, 1048576),
  ('lampiran-pengaduan', 'lampiran-pengaduan', false, 5242880)
on conflict (id) do nothing;

-- media-sekolah
drop policy if exists "media_read" on storage.objects;
drop policy if exists "media_admin_write" on storage.objects;
create policy "media_read" on storage.objects for select using (bucket_id = 'media-sekolah');
create policy "media_admin_write" on storage.objects for all to authenticated
  using (bucket_id = 'media-sekolah' and public.is_admin())
  with check (bucket_id = 'media-sekolah' and public.is_admin());

-- bucket privat: pemilik (folder pertama = uid) atau admin
do $$
declare b text;
begin
  foreach b in array array['perangkat-ajar','tanda-tangan','lampiran-pengaduan'] loop
    execute format('drop policy if exists "%s_select" on storage.objects', b);
    execute format('drop policy if exists "%s_insert" on storage.objects', b);
    execute format('drop policy if exists "%s_update" on storage.objects', b);
    execute format('drop policy if exists "%s_delete" on storage.objects', b);
    execute format($p$create policy "%1$s_select" on storage.objects for select to authenticated
      using (bucket_id = %2$L and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))$p$, b, b);
    execute format($p$create policy "%1$s_insert" on storage.objects for insert to authenticated
      with check (bucket_id = %2$L and (storage.foldername(name))[1] = auth.uid()::text)$p$, b, b);
    execute format($p$create policy "%1$s_update" on storage.objects for update to authenticated
      using (bucket_id = %2$L and (storage.foldername(name))[1] = auth.uid()::text)$p$, b, b);
    execute format($p$create policy "%1$s_delete" on storage.objects for delete to authenticated
      using (bucket_id = %2$L and (storage.foldername(name))[1] = auth.uid()::text)$p$, b, b);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Cara menjadikan akun Kepala Sekolah / Admin (jalankan manual sekali):
--   update public.profiles set role = 'admin', jabatan = 'Kepala Sekolah'
--   where id = '<UUID user di Authentication>';
-- ---------------------------------------------------------------------
