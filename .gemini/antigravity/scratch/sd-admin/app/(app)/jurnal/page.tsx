"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Printer, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { useAutoSave } from "@/hooks/useAutoSave";
import { useLookups } from "@/hooks/useLookups";
import { jurnalSchema } from "@/lib/schemas";
import { errMsg, formatTanggal, monthRange, todayStr } from "@/lib/utils";
import KopSekolah from "@/components/KopSekolah";
import { Empty, Loading, PageHeader } from "@/components/ui";

type Values = z.infer<typeof jurnalSchema>;
interface Row {
  id: string; guru_id: string; tanggal: string; materi: string; kendala: string | null;
  kelas: { nama_kelas: string } | null; mata_pelajaran: { nama_mapel: string } | null; profiles: { nama_lengkap: string } | null;
}

export default function JurnalPage() {
  const { profile } = useApp();
  const toast = useToast();
  const { kelas, mapel } = useLookups();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulan, setBulan] = useState(todayStr().slice(0, 7));
  const isAdmin = profile.role === "admin";

  const form = useForm<Values>({
    resolver: zodResolver(jurnalSchema),
    defaultValues: { tanggal: todayStr(), kelas_id: "", mapel_id: "", materi: "", kendala: "" },
  });
  const { register, handleSubmit, reset, formState: { errors } } = form;
  const { clearDraft } = useAutoSave(`draft-jurnal-${profile.id}`, form);

  const load = useCallback(async () => {
    const { from, to } = monthRange(bulan);
    const { data, error } = await createClient().from("jurnal_mengajar")
      .select("*, kelas(nama_kelas), mata_pelajaran(nama_mapel), profiles(nama_lengkap)")
      .gte("tanggal", from).lte("tanggal", to).order("tanggal", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulan]);

  useEffect(() => { load(); }, [load]);
  useRealtime("jurnal_mengajar", load);

  async function onSubmit(v: Values) {
    setSaving(true);
    const { error } = await createClient().from("jurnal_mengajar").insert({
      ...v, kendala: v.kendala || null, guru_id: profile.id,
    });
    setSaving(false);
    if (error) {
      return toast.error(error.code === "23505" ? "Jurnal untuk kelas, mapel, dan tanggal ini sudah ada" : errMsg(error));
    }
    clearDraft();
    reset({ tanggal: todayStr(), kelas_id: "", mapel_id: "", materi: "", kendala: "" });
    toast.success("Jurnal tersimpan");
  }

  async function remove(id: string) {
    if (!confirm("Hapus jurnal ini?")) return;
    const { error } = await createClient().from("jurnal_mengajar").delete().eq("id", id);
    if (error) toast.error(error.message); else toast.success("Jurnal dihapus");
  }

  return (
    <div>
      <PageHeader title="Jurnal Mengajar" desc="Draft otomatis tersimpan di perangkat Anda." />

      <form onSubmit={handleSubmit(onSubmit)} className="card no-print mb-6 grid gap-4 md:grid-cols-3" noValidate>
        <div>
          <label className="label">Tanggal</label>
          <input type="date" className="input" {...register("tanggal")} />
          {errors.tanggal && <p className="err">{errors.tanggal.message}</p>}
        </div>
        <div>
          <label className="label">Kelas</label>
          <select className="input" {...register("kelas_id")}>
            <option value="">— Pilih kelas —</option>
            {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama_kelas}</option>)}
          </select>
          {errors.kelas_id && <p className="err">{errors.kelas_id.message}</p>}
        </div>
        <div>
          <label className="label">Mata pelajaran</label>
          <select className="input" {...register("mapel_id")}>
            <option value="">— Pilih mapel —</option>
            {mapel.map((m) => <option key={m.id} value={m.id}>{m.nama_mapel}</option>)}
          </select>
          {errors.mapel_id && <p className="err">{errors.mapel_id.message}</p>}
        </div>
        <div className="md:col-span-3">
          <label className="label">Materi yang diajarkan</label>
          <textarea rows={3} className="input" {...register("materi")} />
          {errors.materi && <p className="err">{errors.materi.message}</p>}
        </div>
        <div className="md:col-span-3">
          <label className="label">Kendala (opsional)</label>
          <textarea rows={2} className="input" {...register("kendala")} />
        </div>
        <div className="md:col-span-3">
          <button className="btn-primary" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Simpan Jurnal
          </button>
        </div>
      </form>

      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div><label className="label">Bulan</label><input type="month" className="input" value={bulan} onChange={(e) => setBulan(e.target.value)} /></div>
        <button className="btn-secondary" onClick={() => window.print()}><Printer size={16} /> Cetak / PDF</button>
      </div>

      <div className="print-area card text-black">
        <div className="hidden print:block"><KopSekolah /></div>
        <h2 className="mb-3 text-lg font-bold">Rekap Jurnal Mengajar — {bulan}{isAdmin ? "" : ` — ${profile.nama_lengkap}`}</h2>
        {loading ? <Loading /> : rows.length === 0 ? <Empty /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr>
                {["Tanggal", "Guru", "Kelas", "Mapel", "Materi", "Kendala", ""].map((h, i) => <th key={i} className={`th ${i === 6 ? "no-print" : ""}`}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="td whitespace-nowrap">{formatTanggal(r.tanggal)}</td>
                    <td className="td">{r.profiles?.nama_lengkap}</td>
                    <td className="td">{r.kelas?.nama_kelas}</td>
                    <td className="td">{r.mata_pelajaran?.nama_mapel}</td>
                    <td className="td">{r.materi}</td>
                    <td className="td">{r.kendala}</td>
                    <td className="td no-print">
                      {r.guru_id === profile.id && (
                        <button aria-label="Hapus" onClick={() => remove(r.id)} className="rounded p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
