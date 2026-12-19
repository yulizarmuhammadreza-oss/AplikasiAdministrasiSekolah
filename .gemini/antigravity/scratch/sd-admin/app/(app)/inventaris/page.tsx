"use client";

import CrudPage from "@/components/CrudPage";
import { useLookups } from "@/hooks/useLookups";
import { Loading } from "@/components/ui";
import { inventarisSchema } from "@/lib/schemas";

const KONDISI: Record<string, string> = { baik: "Baik", rusak_ringan: "Rusak Ringan", rusak_berat: "Rusak Berat" };

export default function InventarisPage() {
  const { kelas, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Inventaris Kelas" desc="Barang di kelas. Dapat diubah oleh wali kelas terkait dan admin." singular="Barang"
      table="inventaris_kelas" select="*, kelas(nama_kelas)" orderBy="updated_at" realtime={false}
      schema={inventarisSchema} defaults={{ jumlah: 1, kondisi: "baik" }}
      fields={[
        { name: "kelas_id", label: "Kelas", type: "select", options: kelas.map((k) => ({ value: k.id, label: k.nama_kelas })) },
        { name: "nama_barang", label: "Nama barang" },
        { name: "jumlah", label: "Jumlah", type: "number" },
        { name: "kondisi", label: "Kondisi", type: "select", options: Object.entries(KONDISI).map(([value, label]) => ({ value, label })) },
      ]}
      columns={[
        { label: "Kelas", render: (r) => r.kelas?.nama_kelas },
        { label: "Barang", render: (r) => r.nama_barang },
        { label: "Jumlah", render: (r) => r.jumlah },
        { label: "Kondisi", render: (r) => KONDISI[r.kondisi] },
      ]}
    />
  );
}
