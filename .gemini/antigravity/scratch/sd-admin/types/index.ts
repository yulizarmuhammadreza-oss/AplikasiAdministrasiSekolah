export type Role = "admin" | "guru";

export interface Profile {
  id: string;
  nama_lengkap: string;
  nip: string | null;
  role: Role;
  jabatan: string | null;
  kelas_wali_id: string | null;
}

export interface IdentitasSekolah {
  id: number;
  nama_instansi: string;
  nama_sekolah: string;
  npsn: string | null;
  alamat: string | null;
  telepon: string | null;
  email: string | null;
  logo_url: string | null;
}

export interface Kelas { id: string; nama_kelas: string; tingkat: number; tahun_ajaran: string }
export interface Mapel { id: string; nama_mapel: string; kode_mapel: string }
export interface Siswa {
  id: string; kelas_id: string; nisn: string | null; nama_lengkap: string;
  jenis_kelamin: "L" | "P"; status: "aktif" | "pindah" | "lulus";
}

export type StatusPegawai = "H" | "S" | "I" | "DL";
export interface AbsensiPegawai {
  id: string; user_id: string; tanggal: string;
  jam_hadir: string | null; ttd_hadir_url: string | null;
  jam_pulang: string | null; ttd_pulang_url: string | null;
  status: StatusPegawai; keterangan: string | null;
}

export type KategoriBerita = "pengumuman" | "berita" | "agenda";
export interface Berita {
  id: string; penulis_id: string; judul: string; isi: string; gambar_url: string | null;
  kategori: KategoriBerita; is_pinned: boolean; status: "publish" | "draft"; created_at: string;
}

export type StatusPengaduan = "menunggu" | "diproses" | "selesai";
export interface Pengaduan {
  id: string; pelapor_id: string; judul: string;
  kategori: "sarana" | "akademik" | "kesiswaan" | "administrasi" | "lainnya";
  isi: string; lampiran_url: string | null; status: StatusPengaduan;
  tanggapan_admin: string | null; created_at: string;
  profiles?: { nama_lengkap: string } | null;
}

export interface Jurnal {
  id: string; guru_id: string; kelas_id: string; mapel_id: string; tanggal: string;
  materi: string; kendala: string | null;
}
