"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, MessageSquareReply, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { pengaduanSchema, tanggapanSchema } from "@/lib/schemas";
import { uploadFile } from "@/lib/storage";
import { errMsg, formatTanggal } from "@/lib/utils";
import { FileLink } from "@/components/CrudPage";
import { Empty, Loading, Modal, PageHeader, StatusBadge } from "@/components/ui";
import type { Pengaduan } from "@/types";

type Baru = z.infer<typeof pengaduanSchema>;
type Tanggapan = z.infer<typeof tanggapanSchema>;

export default function PengaduanPage() {
  const { profile } = useApp();
  const toast = useToast();
  const isAdmin = profile.role === "admin";
  const [items, setItems] = useState<Pengaduan[]>([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [target, setTarget] = useState<Pengaduan | null>(null);
  const [saving, setSaving] = useState(false);

  const baru = useForm<Baru>({ resolver: zodResolver(pengaduanSchema), defaultValues: { judul: "", kategori: "sarana", isi: "" } });
  const tgp = useForm<Tanggapan>({ resolver: zodResolver(tanggapanSchema) });

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("pengaduan")
      .select("*, profiles(nama_lengkap)").order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setItems((data ?? []) as unknown as Pengaduan[]);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { load(); }, [load]);
  useRealtime("pengaduan", load);

  async function kirim(v: Baru) {
    setSending(true);
    try {
      const lampiran = file ? await uploadFile("lampiran-pengaduan", profile.id, file, file.name) : null;
      const { error } = await createClient().from("pengaduan").insert({ ...v, lampiran_url: lampiran, pelapor_id: profile.id });
      if (error) throw error;
      toast.success("Pengaduan terkirim");
      baru.reset(); setFile(null); setFileKey((k) => k + 1);
    } catch (e) { toast.error(errMsg(e)); } finally { setSending(false); }
  }

  function bukaTanggapan(p: Pengaduan) {
    setTarget(p);
    tgp.reset({ status: p.status, tanggapan_admin: p.tanggapan_admin ?? "" });
  }

  async function simpanTanggapan(v: Tanggapan) {
    if (!target) return;
    setSaving(true);
    const { error } = await createClient().from("pengaduan")
      .update({ status: v.status, tanggapan_admin: v.tanggapan_admin || null }).eq("id", target.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Tanggapan tersimpan");
    setTarget(null);
  }

  const e = baru.formState.errors;
  return (
    <div>
      <PageHeader title="Daftar Pengaduan" desc={isAdmin ? "Tanggapi pengaduan dari guru." : "Kirim dan pantau pengaduan Anda."} />

      <form onSubmit={baru.handleSubmit(kirim)} className="card mb-6 grid gap-4 md:grid-cols-2" noValidate>
        <div>
          <label className="label">Judul</label>
          <input className="input" {...baru.register("judul")} />
          {e.judul && <p className="err">{e.judul.message}</p>}
        </div>
        <div>
          <label className="label">Kategori</label>
          <select className="input" {...baru.register("kategori")}>
            <option value="sarana">Sarana & Prasarana</option><option value="akademik">Akademik</option>
            <option value="kesiswaan">Kesiswaan</option><option value="administrasi">Administrasi</option><option value="lainnya">Lainnya</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label">Isi pengaduan</label>
          <textarea rows={4} className="input" {...baru.register("isi")} />
          {e.isi && <p className="err">{e.isi.message}</p>}
        </div>
        <div className="md:col-span-2">
          <label className="label">Lampiran foto (opsional)</label>
          <input key={fileKey} type="file" accept="image/*" className="input" onChange={(ev) => setFile(ev.target.files?.[0] ?? null)} />
        </div>
        <div className="md:col-span-2">
          <button className="btn-primary" disabled={sending}>{sending ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />} Kirim Pengaduan</button>
        </div>
      </form>

      <h2 className="mb-3 text-lg font-bold">{isAdmin ? "Semua Pengaduan" : "Riwayat Pengaduan Saya"}</h2>
      {loading ? <Loading /> : items.length === 0 ? <Empty text="Belum ada pengaduan." /> : (
        <div className="space-y-3">
          {items.map((p) => (
            <div key={p.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold">{p.judul}</h3>
                  <p className="text-xs text-slate-500">
                    {isAdmin && `${p.profiles?.nama_lengkap} • `}<span className="capitalize">{p.kategori}</span> • {formatTanggal(p.created_at, true)}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{p.isi}</p>
              {p.lampiran_url && <div className="mt-2 text-sm"><FileLink bucket="lampiran-pengaduan" path={p.lampiran_url} /></div>}
              {p.tanggapan_admin && (
                <div className="mt-3 rounded-lg bg-brand-50 p-3 text-sm"><b>Tanggapan:</b> {p.tanggapan_admin}</div>
              )}
              {isAdmin && (
                <button className="btn-secondary mt-3" onClick={() => bukaTanggapan(p)}><MessageSquareReply size={16} /> Tanggapi / Ubah Status</button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!target} title="Tanggapi Pengaduan" onClose={() => setTarget(null)}>
        <form onSubmit={tgp.handleSubmit(simpanTanggapan)} className="space-y-4">
          <div>
            <label className="label">Status</label>
            <select className="input" {...tgp.register("status")}>
              <option value="menunggu">Menunggu</option><option value="diproses">Diproses</option><option value="selesai">Selesai</option>
            </select>
          </div>
          <div>
            <label className="label">Tanggapan</label>
            <textarea rows={4} className="input" {...tgp.register("tanggapan_admin")} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setTarget(null)}>Batal</button>
            <button className="btn-primary" disabled={saving}>{saving && <Loader2 className="animate-spin" size={16} />} Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
