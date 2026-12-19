# Administrasi Sekolah SD

Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Auth, Postgres, Realtime, Storage).

## Setup
1. `npm install`
2. Salin `.env.example` → `.env.local`, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Jalankan `supabase/schema.sql` di Supabase SQL Editor.
4. Buat akun guru & KS di Supabase → Authentication → Users (profil dibuat otomatis, role `guru`).
   Jadikan KS admin:
   ```sql
   update public.profiles set role='admin', jabatan='Kepala Sekolah' where id='<UUID>';
   ```
5. `npm run dev`, login, lengkapi **Identitas & Kop Sekolah**, kelas, mapel, siswa, dan data guru.
6. Cek tipe: `npm run typecheck`. Deploy: impor repo ke Vercel dan set dua env var di atas.

## Catatan
- Bucket privat (`perangkat-ajar`, `tanda-tangan`, `lampiran-pengaduan`) memakai signed URL; path file dipakai folder `<user_id>/`.
- Gambar tanda tangan seluruh pegawai pada cetak gabungan hanya tampil bagi Admin/KS (RLS storage).
