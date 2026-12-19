import { z } from "zod";

const req = (m = "Wajib diisi") => z.string({ required_error: m }).trim().min(1, m);
const opt = z.string().trim().optional().or(z.literal(""));
const uuid = (m = "Pilih salah satu") => z.string({ required_error: m }).uuid(m);

export const loginSchema = z.object({
  email: z.string().trim().email("Email tidak valid"),
  password: z.string().min(6, "Minimal 6 karakter"),
});

export const jurnalSchema = z.object({
  tanggal: req("Tanggal wajib diisi"),
  kelas_id: uuid("Pilih kelas"),
  mapel_id: uuid("Pilih mata pelajaran"),
  materi: req("Materi wajib diisi").max(2000, "Maksimal 2000 karakter"),
  kendala: opt,
});

export const beritaSchema = z.object({
  judul: req("Judul wajib diisi").max(200, "Maksimal 200 karakter"),
  isi: req("Isi wajib diisi"),
  kategori: z.enum(["pengumuman", "berita", "agenda"]),
  status: z.enum(["publish", "draft"]),
  is_pinned: z.boolean(),
});

export const pengaduanSchema = z.object({
  judul: req("Judul wajib diisi").max(150),
  kategori: z.enum(["sarana", "akademik", "kesiswaan", "administrasi", "lainnya"]),
  isi: req("Isi pengaduan wajib diisi").min(10, "Minimal 10 karakter"),
});

export const tanggapanSchema = z.object({
  status: z.enum(["menunggu", "diproses", "selesai"]),
  tanggapan_admin: opt,
});

export const supervisiSchema = z.object({
  guru_id: uuid("Pilih guru"),
  tanggal: req("Tanggal wajib diisi"),
  catatan: opt,
  tindak_lanjut: opt,
  aspek: z
    .array(z.object({ nama: z.string(), skor: z.coerce.number().min(0).max(100) }))
    .min(1),
});

export const ASPEK_SUPERVISI = [
  "Perencanaan pembelajaran (Modul Ajar)",
  "Kegiatan pendahuluan",
  "Penguasaan materi",
  "Metode & media pembelajaran",
  "Pengelolaan kelas",
  "Penilaian & refleksi",
];

export const absensiPegawaiSchema = z.object({
  status: z.enum(["H", "S", "I", "DL"]),
  keterangan: opt,
});

export const identitasSchema = z.object({
  nama_instansi: req(),
  nama_sekolah: req(),
  npsn: opt, alamat: opt, telepon: opt,
  email: z.string().trim().email("Email tidak valid").optional().or(z.literal("")),
});

export const kelasSchema = z.object({
  nama_kelas: req(),
  tingkat: z.coerce.number().int().min(1).max(6),
  tahun_ajaran: req("Contoh: 2026/2027"),
});
export const mapelSchema = z.object({ nama_mapel: req(), kode_mapel: req() });
export const siswaSchema = z.object({
  kelas_id: uuid("Pilih kelas"),
  nisn: opt,
  nama_lengkap: req(),
  jenis_kelamin: z.enum(["L", "P"]),
  status: z.enum(["aktif", "pindah", "lulus"]),
});
export const guruSchema = z.object({
  nama_lengkap: req(), nip: opt, jabatan: opt,
  role: z.enum(["admin", "guru"]),
  kelas_wali_id: z.string().optional().or(z.literal("")),
});

export const catatanSchema = z.object({
  siswa_id: uuid("Pilih siswa"),
  tanggal: req(),
  jenis: z.enum(["perilaku", "konseling", "home_visit"]),
  uraian: req("Uraian wajib diisi"),
  tindak_lanjut: opt,
});

export const nilaiSchema = z.object({
  siswa_id: uuid("Pilih siswa"),
  mapel_id: uuid("Pilih mapel"),
  semester: z.coerce.number().int().min(1).max(2),
  jenis_nilai: z.enum(["formatif", "sumatif"]),
  judul_penilaian: req(),
  skor: z.coerce.number({ invalid_type_error: "Isi angka" }).min(0, "0–100").max(100, "0–100"),
});

export const inventarisSchema = z.object({
  kelas_id: uuid("Pilih kelas"),
  nama_barang: req(),
  jumlah: z.coerce.number().int().min(0),
  kondisi: z.enum(["baik", "rusak_ringan", "rusak_berat"]),
});

export const dokumenSchema = z.object({
  kelas_id: uuid("Pilih kelas"),
  mapel_id: z.string().optional().or(z.literal("")),
  kategori: z.enum(["prota", "promes", "atp", "modul_ajar", "kisi_kisi", "lainnya"]),
  judul: req(),
});

export const adminSekolahSchema = z.object({
  kategori: z.enum(["sk", "surat_masuk", "surat_keluar", "program_sekolah", "notula", "lainnya"]),
  judul: req(),
  nomor_dokumen: opt,
  tanggal: req(),
});
