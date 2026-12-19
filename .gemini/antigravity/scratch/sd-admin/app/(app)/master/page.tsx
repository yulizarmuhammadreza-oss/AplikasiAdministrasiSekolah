"use client";

import { useState } from "react";
import { redirect } from "next/navigation";
import CrudPage from "@/components/CrudPage";
import { useApp } from "@/components/AppProvider";
import { useLookups } from "@/hooks/useLookups";
import { Loading } from "@/components/ui";
import { guruSchema, kelasSchema, mapelSchema, siswaSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const TABS = [
  { k: "guru", t: "Guru & KS" }, { k: "kelas", t: "Kelas" }, { k: "mapel", t: "Mata Pelajaran" }, { k: "siswa", t: "Siswa" },
] as const;

export default function MasterPage() {
  const { profile } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]["k"]>("guru");
  if (profile.role !== "admin") redirect("/dashboard");
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((x) => (
          <button key={x.k} onClick={() => setTab(x.k)}
            className={cn("rounded-lg px-4 py-2 text-sm font-semibold", tab === x.k ? "bg-brand-600 text-white" : "border border-slate-300 bg-white text-slate-600")}>
            {x.t}
          </button>
        ))}
      </div>
      {tab === "guru" && <Guru />}
      {tab === "kelas" && <Kelas />}
      {tab === "mapel" && <Mapel />}
      {tab === "siswa" && <Siswa />}
    </div>
  );
}

function Guru() {
  const { kelas, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Data Guru & Kepala Sekolah"
      desc="Akun baru dibuat lewat Supabase Auth (Authentication → Users); profil muncul otomatis dan dilengkapi di sini."
      table="profiles" orderBy="nama_lengkap" ascending realtime={false} canCreate={false} allowDelete={false}
      select="*, kelas:kelas!profiles_kelas_wali_id_fkey(nama_kelas)"
      schema={guruSchema}
      fields={[
        { name: "nama_lengkap", label: "Nama lengkap" }, { name: "nip", label: "NIP" }, { name: "jabatan", label: "Jabatan" },
        { name: "role", label: "Peran", type: "select", options: [{ value: "guru", label: "Guru" }, { value: "admin", label: "Admin / Kepala Sekolah" }] },
        { name: "kelas_wali_id", label: "Wali kelas", type: "select", options: kelas.map((k) => ({ value: k.id, label: k.nama_kelas })) },
      ]}
      columns={[
        { label: "Nama", render: (r) => r.nama_lengkap }, { label: "NIP", render: (r) => r.nip ?? "-" },
        { label: "Peran", render: (r) => (r.role === "admin" ? "Admin / KS" : "Guru") },
        { label: "Jabatan", render: (r) => r.jabatan ?? "-" }, { label: "Wali kelas", render: (r) => r.kelas?.nama_kelas ?? "-" },
      ]}
    />
  );
}

function Kelas() {
  return (
    <CrudPage
      title="Data Kelas" singular="Kelas" table="kelas" orderBy="tingkat" ascending realtime={false}
      schema={kelasSchema} defaults={{ tingkat: 1 }}
      fields={[
        { name: "nama_kelas", label: "Nama kelas", placeholder: "mis. Kelas 1A" },
        { name: "tingkat", label: "Tingkat (1–6)", type: "number" },
        { name: "tahun_ajaran", label: "Tahun ajaran", placeholder: "2026/2027" },
      ]}
      columns={[{ label: "Kelas", render: (r) => r.nama_kelas }, { label: "Tingkat", render: (r) => r.tingkat }, { label: "Tahun ajaran", render: (r) => r.tahun_ajaran }]}
    />
  );
}

function Mapel() {
  return (
    <CrudPage
      title="Mata Pelajaran" singular="Mapel" table="mata_pelajaran" orderBy="nama_mapel" ascending realtime={false}
      schema={mapelSchema}
      fields={[{ name: "nama_mapel", label: "Nama mata pelajaran" }, { name: "kode_mapel", label: "Kode" }]}
      columns={[{ label: "Kode", render: (r) => r.kode_mapel }, { label: "Mata pelajaran", render: (r) => r.nama_mapel }]}
    />
  );
}

function Siswa() {
  const { kelas, ready } = useLookups();
  if (!ready) return <Loading />;
  return (
    <CrudPage
      title="Data Siswa" singular="Siswa" table="siswa" select="*, kelas(nama_kelas)" orderBy="nama_lengkap" ascending realtime={false}
      schema={siswaSchema} defaults={{ jenis_kelamin: "L", status: "aktif" }}
      fields={[
        { name: "kelas_id", label: "Kelas", type: "select", options: kelas.map((k) => ({ value: k.id, label: k.nama_kelas })) },
        { name: "nisn", label: "NISN" }, { name: "nama_lengkap", label: "Nama lengkap" },
        { name: "jenis_kelamin", label: "Jenis kelamin", type: "select", options: [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }] },
        { name: "status", label: "Status", type: "select", options: [{ value: "aktif", label: "Aktif" }, { value: "pindah", label: "Pindah" }, { value: "lulus", label: "Lulus" }] },
      ]}
      columns={[
        { label: "Nama", render: (r) => r.nama_lengkap }, { label: "NISN", render: (r) => r.nisn ?? "-" },
        { label: "L/P", render: (r) => r.jenis_kelamin }, { label: "Kelas", render: (r) => r.kelas?.nama_kelas },
        { label: "Status", render: (r) => r.status },
      ]}
    />
  );
}
