"use client";

import { useState } from "react";
import { redirect, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { identitasSchema } from "@/lib/schemas";
import { uploadFile } from "@/lib/storage";
import { errMsg } from "@/lib/utils";
import KopSekolah from "@/components/KopSekolah";
import { PageHeader } from "@/components/ui";

type Values = z.infer<typeof identitasSchema>;

export default function IdentitasPage() {
  const { profile, identitas } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [logo, setLogo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(identitasSchema),
    defaultValues: {
      nama_instansi: identitas?.nama_instansi ?? "", nama_sekolah: identitas?.nama_sekolah ?? "",
      npsn: identitas?.npsn ?? "", alamat: identitas?.alamat ?? "", telepon: identitas?.telepon ?? "", email: identitas?.email ?? "",
    },
  });
  if (profile.role !== "admin") redirect("/dashboard");

  async function onSubmit(v: Values) {
    setSaving(true);
    try {
      const logo_url = logo ? await uploadFile("media-sekolah", profile.id, logo, logo.name) : identitas?.logo_url ?? null;
      const { error } = await createClient().from("identitas_sekolah").upsert({
        id: 1, ...v, npsn: v.npsn || null, alamat: v.alamat || null, telepon: v.telepon || null, email: v.email || null, logo_url,
      });
      if (error) throw error;
      toast.success("Identitas sekolah tersimpan");
      router.refresh();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  const f = (name: keyof Values, label: string) => (
    <div>
      <label className="label">{label}</label>
      <input className="input" {...register(name)} />
      {errors[name] && <p className="err">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Identitas & Kop Sekolah" desc="Data ini tampil otomatis pada semua dokumen cetak." />
      <form onSubmit={handleSubmit(onSubmit)} className="card grid max-w-3xl gap-4 md:grid-cols-2" noValidate>
        {f("nama_instansi", "Nama instansi (baris 1 kop)")}
        {f("nama_sekolah", "Nama sekolah")}
        {f("npsn", "NPSN")}
        {f("telepon", "Telepon")}
        <div className="md:col-span-2">{f("alamat", "Alamat")}</div>
        {f("email", "Email")}
        <div>
          <label className="label">Logo (PNG/JPG)</label>
          <input type="file" accept="image/*" className="input" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
        </div>
        <div className="md:col-span-2">
          <button className="btn-primary" disabled={saving}>{saving && <Loader2 className="animate-spin" size={16} />} Simpan</button>
        </div>
      </form>
      <div className="card max-w-3xl">
        <p className="mb-2 text-sm font-semibold text-slate-500">Pratinjau kop (sesuai data tersimpan)</p>
        <KopSekolah />
      </div>
    </div>
  );
}
