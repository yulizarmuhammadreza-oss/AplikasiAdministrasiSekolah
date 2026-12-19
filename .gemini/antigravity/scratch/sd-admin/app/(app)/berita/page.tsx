"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { useAutoSave } from "@/hooks/useAutoSave";
import { beritaSchema } from "@/lib/schemas";
import { uploadFile } from "@/lib/storage";
import { cn, errMsg, formatTanggal } from "@/lib/utils";
import { Empty, Loading, Modal, PageHeader } from "@/components/ui";
import type { Berita } from "@/types";

type Values = z.infer<typeof beritaSchema>;
const KATS = ["semua", "pengumuman", "berita", "agenda"] as const;
const DEFAULTS: Values = { judul: "", isi: "", kategori: "berita", status: "publish", is_pinned: false };

export default function BeritaPage() {
  const { profile } = useApp();
  const toast = useToast();
  const isAdmin = profile.role === "admin";
  const [items, setItems] = useState<Berita[]>([]);
  const [loading, setLoading] = useState(true);
  const [kat, setKat] = useState<(typeof KATS)[number]>("semua");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Berita | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<Values>({ resolver: zodResolver(beritaSchema), defaultValues: DEFAULTS });
  const { register, handleSubmit, reset, formState: { errors } } = form;
  // auto-save hanya untuk berita baru
  const { clearDraft } = useAutoSave("draft-berita", form, open && !editing);

  const load = useCallback(async () => {
    let q = createClient().from("berita_sekolah").select("*")
      .order("is_pinned", { ascending: false }).order("created_at", { ascending: false });
    if (kat !== "semua") q = q.eq("kategori", kat);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setItems((data ?? []) as Berita[]);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kat]);

  useEffect(() => { load(); }, [load]);
  useRealtime("berita_sekolah", load);

  function openNew() { setEditing(null); setCover(null); reset(DEFAULTS); setOpen(true); }
  function openEdit(b: Berita) {
    setEditing(b); setCover(null);
    reset({ judul: b.judul, isi: b.isi, kategori: b.kategori, status: b.status, is_pinned: b.is_pinned });
    setOpen(true);
  }

  async function onSubmit(v: Values) {
    setSaving(true);
    try {
      const gambar = cover ? await uploadFile("media-sekolah", profile.id, cover, cover.name) : undefined;
      const s = createClient();
      const res = editing
        ? await s.from("berita_sekolah").update({ ...v, ...(gambar ? { gambar_url: gambar } : {}) }).eq("id", editing.id)
        : await s.from("berita_sekolah").insert({ ...v, gambar_url: gambar ?? null, penulis_id: profile.id });
      if (res.error) throw res.error;
      if (!editing) clearDraft();
      toast.success(editing ? "Berita diperbarui" : "Berita disimpan");
      setOpen(false);
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  async function remove(b: Berita) {
    if (!confirm(`Hapus "${b.judul}"?`)) return;
    const { error } = await createClient().from("berita_sekolah").delete().eq("id", b.id);
    if (error) toast.error(error.message); else toast.success("Berita dihapus");
  }

  return (
    <div>
      <PageHeader title="Berita & Pengumuman" action={isAdmin && <button className="btn-primary" onClick={openNew}><Plus size={18} /> Tulis Berita</button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {KATS.map((k) => (
          <button key={k} onClick={() => setKat(k)}
            className={cn("rounded-full px-4 py-1.5 text-sm font-semibold capitalize", kat === k ? "bg-brand-600 text-white" : "border border-slate-300 bg-white text-slate-600")}>
            {k}
          </button>
        ))}
      </div>

      {loading ? <Loading /> : items.length === 0 ? <Empty text="Belum ada berita." /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((b) => (
            <article key={b.id} className="card overflow-hidden !p-0">
              <Link href={`/berita/${b.id}`}>
                {b.gambar_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.gambar_url} alt="" className="h-40 w-full object-cover" />
                )}
                <div className="p-4">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold capitalize text-brand-700">{b.kategori}</span>
                    {b.is_pinned && <span className="flex items-center gap-1 text-amber-600"><Pin size={12} /> Disematkan</span>}
                    {b.status === "draft" && <span className="rounded-full bg-slate-200 px-2 py-0.5 font-semibold">Draft</span>}
                  </div>
                  <h2 className="font-bold">{b.judul}</h2>
                  <p className="mt-1 line-clamp-3 text-sm text-slate-600">{b.isi}</p>
                  <p className="mt-2 text-xs text-slate-400">{formatTanggal(b.created_at)}</p>
                </div>
              </Link>
              {isAdmin && (
                <div className="flex justify-end gap-1 border-t border-slate-100 px-3 py-2">
                  <button className="btn-secondary !px-3 !py-1.5" onClick={() => openEdit(b)}><Pencil size={14} /> Ubah</button>
                  <button className="btn-danger !px-3 !py-1.5" onClick={() => remove(b)}><Trash2 size={14} /> Hapus</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={open} title={editing ? "Ubah Berita" : "Tulis Berita"} onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label className="label">Judul</label>
            <input className="input" {...register("judul")} />
            {errors.judul && <p className="err">{errors.judul.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Kategori</label>
              <select className="input" {...register("kategori")}>
                <option value="pengumuman">Pengumuman</option><option value="berita">Berita</option><option value="agenda">Agenda</option>
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" {...register("status")}>
                <option value="publish">Publish</option><option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Isi</label>
            <textarea rows={6} className="input" {...register("isi")} />
            {errors.isi && <p className="err">{errors.isi.message}</p>}
          </div>
          <div>
            <label className="label">Gambar sampul{editing && " (kosongkan bila tidak diganti)"}</label>
            <input type="file" accept="image/*" className="input" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5" {...register("is_pinned")} /> Sematkan di paling atas
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Batal</button>
            <button className="btn-primary" disabled={saving}>{saving && <Loader2 className="animate-spin" size={16} />} Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
