"use client";

import { useCallback, useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Plus, Printer, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useAutoSave } from "@/hooks/useAutoSave";
import { useLookups } from "@/hooks/useLookups";
import { ASPEK_SUPERVISI, supervisiSchema } from "@/lib/schemas";
import { errMsg, formatTanggal, todayStr } from "@/lib/utils";
import KopSekolah from "@/components/KopSekolah";
import { Empty, Loading, Modal, PageHeader } from "@/components/ui";

type Values = z.infer<typeof supervisiSchema>;
interface Row {
  id: string; guru_id: string; tanggal: string; nilai_akhir: number | null; catatan: string | null;
  tindak_lanjut: string | null; aspek_penilaian: { nama: string; skor: number }[];
  guru: { nama_lengkap: string; nip: string | null } | null;
}

const defaults = (): Values => ({
  guru_id: "", tanggal: todayStr(), catatan: "", tindak_lanjut: "",
  aspek: ASPEK_SUPERVISI.map((nama) => ({ nama, skor: 0 })),
});

export default function SupervisiPage() {
  const { profile } = useApp();
  const toast = useToast();
  const isAdmin = profile.role === "admin";
  const { guru } = useLookups();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<Row | null>(null);

  const form = useForm<Values>({ resolver: zodResolver(supervisiSchema), defaultValues: defaults() });
  const { register, handleSubmit, reset, control, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "aspek" });
  const { clearDraft } = useAutoSave("draft-supervisi", form, open && isAdmin);

  const aspek = watch("aspek") ?? [];
  const rata = aspek.length ? Math.round((aspek.reduce((a, x) => a + (Number(x.skor) || 0), 0) / aspek.length) * 100) / 100 : 0;

  const load = useCallback(async () => {
    // relasi ganda ke profiles (guru_id & supervisor_id) -> gunakan nama FK eksplisit
    const { data, error } = await createClient().from("supervisi_guru")
      .select("*, guru:profiles!supervisi_guru_guru_id_fkey(nama_lengkap,nip)").order("tanggal", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onSubmit(v: Values) {
    setSaving(true);
    try {
      const { aspek: a, ...rest } = v;
      const { error } = await createClient().from("supervisi_guru").insert({
        ...rest, nilai_akhir: rata, catatan: rest.catatan || null, tindak_lanjut: rest.tindak_lanjut || null,
        aspek_penilaian: a, supervisor_id: profile.id,
      });
      if (error) throw error;
      clearDraft(); toast.success("Supervisi tersimpan"); setOpen(false); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  async function hapus(id: string) {
    if (!confirm("Hapus hasil supervisi ini?")) return;
    const { error } = await createClient().from("supervisi_guru").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Dihapus"); load(); }
  }

  return (
    <div>
      <PageHeader
        title="Supervisi Guru"
        desc={isAdmin ? "Penilaian supervisi oleh Kepala Sekolah." : "Hasil supervisi untuk Anda."}
        action={isAdmin && <button className="btn-primary" onClick={() => { reset(defaults()); setOpen(true); }}><Plus size={18} /> Supervisi Baru</button>}
      />
      {loading ? <Loading /> : rows.length === 0 ? <Empty text="Belum ada hasil supervisi." /> : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full border-collapse">
            <thead><tr>{["Tanggal", "Guru", "Nilai", "Catatan", "Aksi"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="td">{formatTanggal(r.tanggal)}</td><td className="td">{r.guru?.nama_lengkap}</td>
                  <td className="td font-bold">{r.nilai_akhir}</td><td className="td">{r.catatan}</td>
                  <td className="td"><div className="flex gap-2">
                    <button className="font-medium text-brand-600 hover:underline" onClick={() => setView(r)}>Lihat / Cetak</button>
                    {isAdmin && <button aria-label="Hapus" className="text-red-600" onClick={() => hapus(r.id)}><Trash2 size={16} /></button>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="Supervisi Baru" onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label className="label">Guru</label>
            <select className="input" {...register("guru_id")}>
              <option value="">— Pilih guru —</option>
              {guru.filter((g) => g.role === "guru").map((g) => <option key={g.id} value={g.id}>{g.nama_lengkap}</option>)}
            </select>
            {errors.guru_id && <p className="err">{errors.guru_id.message}</p>}
          </div>
          <div><label className="label">Tanggal</label><input type="date" className="input" {...register("tanggal")} /></div>
          <div className="space-y-2">
            <p className="label">Aspek penilaian (skor 0–100)</p>
            {fields.map((f, i) => (
              <div key={f.id} className="flex items-center gap-2">
                <input className="input" {...register(`aspek.${i}.nama`)} />
                <input type="number" className="input w-24" {...register(`aspek.${i}.skor`)} />
                <button type="button" aria-label="Hapus aspek" onClick={() => remove(i)} className="text-red-600"><Trash2 size={16} /></button>
              </div>
            ))}
            <button type="button" className="btn-secondary" onClick={() => append({ nama: "", skor: 0 })}><Plus size={14} /> Tambah aspek</button>
          </div>
          <div><label className="label">Nilai akhir (rata-rata)</label><input readOnly className="input" value={rata} /></div>
          <div><label className="label">Catatan</label><textarea rows={3} className="input" {...register("catatan")} /></div>
          <div><label className="label">Tindak lanjut</label><textarea rows={3} className="input" {...register("tindak_lanjut")} /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Batal</button>
            <button className="btn-primary" disabled={saving}>{saving && <Loader2 className="animate-spin" size={16} />} Simpan</button>
          </div>
        </form>
      </Modal>

      {view && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4" onClick={() => setView(null)}>
          <div className="mx-auto max-w-3xl rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <div className="no-print mb-3 flex justify-end gap-2">
              <button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Cetak / PDF</button>
              <button className="btn-secondary" onClick={() => setView(null)}>Tutup</button>
            </div>
            <div className="print-area text-black">
              <KopSekolah />
              <h2 className="mb-3 text-center font-bold uppercase">Laporan Supervisi Guru</h2>
              <p>Nama Guru: <b>{view.guru?.nama_lengkap}</b> {view.guru?.nip && `(NIP ${view.guru.nip})`}</p>
              <p className="mb-3">Tanggal: {formatTanggal(view.tanggal)}</p>
              <table className="w-full border-collapse">
                <thead><tr><th className="th">No</th><th className="th">Aspek</th><th className="th">Skor</th></tr></thead>
                <tbody>
                  {view.aspek_penilaian.map((a, i) => <tr key={i}><td className="td">{i + 1}</td><td className="td">{a.nama}</td><td className="td">{a.skor}</td></tr>)}
                  <tr><td className="td" colSpan={2}><b>Nilai Akhir</b></td><td className="td"><b>{view.nilai_akhir}</b></td></tr>
                </tbody>
              </table>
              <p className="mt-3"><b>Catatan:</b> {view.catatan ?? "-"}</p>
              <p><b>Tindak lanjut:</b> {view.tindak_lanjut ?? "-"}</p>
              <div className="mt-8 text-right text-sm"><p>Kepala Sekolah,</p><div className="h-16" /><p className="font-semibold underline">{isAdmin ? profile.nama_lengkap : "..............................."}</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
