"use client";

import CrudPage from "@/components/CrudPage";
import { useApp } from "@/components/AppProvider";
import { useLookups } from "@/hooks/useLookups";
import { Loading } from "@/components/ui";
import { nilaiSchema } from "@/lib/schemas";

export default function NilaiPage() {
  const { profile } = useApp();
  const { siswa, mapel, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Nilai Siswa" desc="Nilai formatif dan sumatif." singular="Nilai"
      table="nilai_siswa" select="*, siswa(nama_lengkap, kelas(nama_kelas)), mata_pelajaran(nama_mapel)"
      schema={nilaiSchema} ownerColumn="guru_id" realtime={false}
      defaults={{ semester: 1, jenis_nilai: "formatif" }}
      canEdit={(r) => r.guru_id === profile.id}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "select", options: siswa.map((s) => ({ value: s.id, label: s.nama_lengkap })) },
        { name: "mapel_id", label: "Mata pelajaran", type: "select", options: mapel.map((m) => ({ value: m.id, label: m.nama_mapel })) },
        { name: "semester", label: "Semester", type: "select", options: [{ value: 1, label: "1 (Ganjil)" }, { value: 2, label: "2 (Genap)" }] },
        { name: "jenis_nilai", label: "Jenis", type: "select", options: [{ value: "formatif", label: "Formatif" }, { value: "sumatif", label: "Sumatif" }] },
        { name: "judul_penilaian", label: "Judul penilaian", placeholder: "mis. Ulangan Bab 1" },
        { name: "skor", label: "Skor (0–100)", type: "number" },
      ]}
      columns={[
        { label: "Siswa", render: (r) => r.siswa?.nama_lengkap },
        { label: "Kelas", render: (r) => r.siswa?.kelas?.nama_kelas },
        { label: "Mapel", render: (r) => r.mata_pelajaran?.nama_mapel },
        { label: "Smt", render: (r) => r.semester },
        { label: "Jenis", render: (r) => r.jenis_nilai },
        { label: "Penilaian", render: (r) => r.judul_penilaian },
        { label: "Skor", render: (r) => <b>{r.skor}</b> },
      ]}
    />
  );
}
