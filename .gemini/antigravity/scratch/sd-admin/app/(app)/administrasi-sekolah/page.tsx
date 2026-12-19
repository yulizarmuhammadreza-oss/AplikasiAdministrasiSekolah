"use client";

import { redirect } from "next/navigation";
import CrudPage, { FileLink } from "@/components/CrudPage";
import { useApp } from "@/components/AppProvider";
import { adminSekolahSchema } from "@/lib/schemas";
import { formatTanggal, todayStr } from "@/lib/utils";

const KAT: Record<string, string> = {
  sk: "SK", surat_masuk: "Surat Masuk", surat_keluar: "Surat Keluar",
  program_sekolah: "Program Sekolah", notula: "Notula", lainnya: "Lainnya",
};

export default function AdministrasiSekolahPage() {
  const { profile } = useApp();
  if (profile.role !== "admin") redirect("/dashboard");
  return (
    <CrudPage
      title="Administrasi Sekolah" desc="SK, surat masuk/keluar, program sekolah, notula." singular="Dokumen"
      table="administrasi_sekolah" orderBy="tanggal" realtime={false}
      schema={adminSekolahSchema} ownerColumn="pengunggah_id" defaults={{ kategori: "sk", tanggal: todayStr() }}
      file={{ bucket: "perangkat-ajar", column: "file_url", label: "Berkas" }}
      fields={[
        { name: "kategori", label: "Kategori", type: "select", options: Object.entries(KAT).map(([value, label]) => ({ value, label })) },
        { name: "judul", label: "Judul" },
        { name: "nomor_dokumen", label: "Nomor dokumen" },
        { name: "tanggal", label: "Tanggal", type: "date" },
      ]}
      columns={[
        { label: "Tanggal", render: (r) => formatTanggal(r.tanggal) },
        { label: "Kategori", render: (r) => KAT[r.kategori] },
        { label: "Nomor", render: (r) => r.nomor_dokumen ?? "-" },
        { label: "Judul", render: (r) => r.judul },
        { label: "Berkas", render: (r) => <FileLink bucket="perangkat-ajar" path={r.file_url} /> },
      ]}
    />
  );
}
