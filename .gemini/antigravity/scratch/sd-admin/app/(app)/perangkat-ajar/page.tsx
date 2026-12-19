"use client";

import CrudPage, { FileLink } from "@/components/CrudPage";
import { useApp } from "@/components/AppProvider";
import { useLookups } from "@/hooks/useLookups";
import { Loading } from "@/components/ui";
import { dokumenSchema } from "@/lib/schemas";
import { formatTanggal } from "@/lib/utils";

const KAT: Record<string, string> = {
  prota: "Prota", promes: "Promes", atp: "ATP", modul_ajar: "Modul Ajar / RPP", kisi_kisi: "Kisi-kisi", lainnya: "Lainnya",
};

export default function PerangkatAjarPage() {
  const { profile } = useApp();
  const { kelas, mapel, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Perangkat Ajar" desc="Unggah Prota, Promes, ATP, Modul Ajar/RPP, dan Kisi-kisi." singular="Dokumen"
      table="dokumen_administrasi" select="*, kelas(nama_kelas), mata_pelajaran(nama_mapel), profiles(nama_lengkap)"
      schema={dokumenSchema} ownerColumn="guru_id" realtime={false}
      defaults={{ kategori: "modul_ajar" }}
      canEdit={(r) => r.guru_id === profile.id}
      file={{ bucket: "perangkat-ajar", column: "file_url", label: "Berkas (PDF/Word/Excel)", required: true, accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" }}
      fields={[
        { name: "kategori", label: "Kategori", type: "select", options: Object.entries(KAT).map(([value, label]) => ({ value, label })) },
        { name: "judul", label: "Judul dokumen" },
        { name: "kelas_id", label: "Kelas", type: "select", options: kelas.map((k) => ({ value: k.id, label: k.nama_kelas })) },
        { name: "mapel_id", label: "Mata pelajaran (opsional)", type: "select", options: mapel.map((m) => ({ value: m.id, label: m.nama_mapel })) },
      ]}
      columns={[
        { label: "Tanggal", render: (r) => formatTanggal(r.created_at) },
        { label: "Guru", render: (r) => r.profiles?.nama_lengkap },
        { label: "Kategori", render: (r) => KAT[r.kategori] },
        { label: "Judul", render: (r) => r.judul },
        { label: "Kelas", render: (r) => r.kelas?.nama_kelas },
        { label: "Mapel", render: (r) => r.mata_pelajaran?.nama_mapel ?? "-" },
        { label: "Berkas", render: (r) => <FileLink bucket="perangkat-ajar" path={r.file_url} /> },
      ]}
    />
  );
}
