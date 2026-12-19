"use client";

import CrudPage from "@/components/CrudPage";
import { useApp } from "@/components/AppProvider";
import { useLookups } from "@/hooks/useLookups";
import { Loading } from "@/components/ui";
import { catatanSchema } from "@/lib/schemas";
import { formatTanggal, todayStr } from "@/lib/utils";

const JENIS: Record<string, string> = { perilaku: "Perilaku", konseling: "Konseling", home_visit: "Home Visit" };

export default function CatatanPage() {
  const { profile } = useApp();
  const { siswa, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Catatan Kejadian & Bimbingan" desc="Perilaku, konseling, dan kunjungan rumah siswa." singular="Catatan"
      table="catatan_kejadian" select="*, siswa(nama_lengkap)" orderBy="tanggal"
      schema={catatanSchema} ownerColumn="guru_id" defaults={{ tanggal: todayStr(), jenis: "perilaku" }}
      canEdit={(r) => r.guru_id === profile.id}
      fields={[
        { name: "siswa_id", label: "Siswa", type: "select", options: siswa.map((s) => ({ value: s.id, label: s.nama_lengkap })) },
        { name: "tanggal", label: "Tanggal", type: "date" },
        { name: "jenis", label: "Jenis", type: "select", options: Object.entries(JENIS).map(([value, label]) => ({ value, label })) },
        { name: "uraian", label: "Uraian kejadian", type: "textarea" },
        { name: "tindak_lanjut", label: "Tindak lanjut", type: "textarea" },
      ]}
      columns={[
        { label: "Tanggal", render: (r) => formatTanggal(r.tanggal) },
        { label: "Siswa", render: (r) => r.siswa?.nama_lengkap },
        { label: "Jenis", render: (r) => JENIS[r.jenis] },
        { label: "Uraian", render: (r) => r.uraian },
        { label: "Tindak lanjut", render: (r) => r.tindak_lanjut ?? "-" },
      ]}
    />
  );
}
