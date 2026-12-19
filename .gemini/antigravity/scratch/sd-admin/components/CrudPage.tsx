"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useForm, type FieldValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodTypeAny } from "zod";
import { Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { Empty, Loading, Modal, PageHeader } from "@/components/ui";
import { signedUrl, uploadFile } from "@/lib/storage";
import { errMsg } from "@/lib/utils";

export interface Field {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "select" | "email";
  options?: { value: string | number; label: string }[];
  placeholder?: string;
}
export interface Column {
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render: (row: any) => ReactNode;
}
interface Props {
  title: string;
  desc?: string;
  table: string;
  select?: string;
  orderBy?: string;
  ascending?: boolean;
  schema: ZodTypeAny;
  fields: Field[];
  columns: Column[];
  defaults?: Record<string, unknown>;
  /** kolom pemilik yang diisi auth.uid() saat insert (mis. guru_id) */
  ownerColumn?: string;
  /** hanya tampilkan data milik sendiri (untuk guru) di sisi klien (RLS tetap utama) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scope?: (q: any) => any;
  /** kolom penyimpan path berkas */
  file?: { bucket: "perangkat-ajar" | "media-sekolah"; column: string; label: string; required?: boolean; accept?: string };
  canEdit?: (row: Record<string, unknown>) => boolean;
  canCreate?: boolean;
  allowDelete?: boolean;
  realtime?: boolean;
  extra?: ReactNode;
  singular?: string;
}

export function FileLink({ bucket, path }: { bucket: "perangkat-ajar" | "media-sekolah" | "lampiran-pengaduan"; path: string | null }) {
  const [busy, setBusy] = useState(false);
  if (!path) return <span className="text-slate-400">-</span>;
  return (
    <button
      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
      onClick={async () => {
        setBusy(true);
        const u = await signedUrl(bucket, path);
        setBusy(false);
        if (u) window.open(u, "_blank");
      }}
    >
      {busy ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />} Buka
    </button>
  );
}

export default function CrudPage(p: Props) {
  const { profile } = useApp();
  const toast = useToast();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const form = useForm<FieldValues>({ resolver: zodResolver(p.schema), defaultValues: p.defaults });
  const { register, handleSubmit, reset, formState: { errors } } = form;

  const load = useCallback(async () => {
    let q = createClient().from(p.table).select(p.select ?? "*");
    if (p.scope) q = p.scope(q);
    const { data, error } = await q.order(p.orderBy ?? "created_at", { ascending: p.ascending ?? false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as unknown as Record<string, unknown>[]);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.table, p.select, p.orderBy, p.ascending]);

  useEffect(() => { load(); }, [load]);
  useRealtime(p.table, () => { if (p.realtime !== false) load(); });

  function openNew() {
    setEditing(null); setFile(null);
    reset(p.defaults ?? {});
    setOpen(true);
  }
  function openEdit(r: Record<string, unknown>) {
    setEditing(r); setFile(null);
    const v: Record<string, unknown> = {};
    p.fields.forEach((f) => { v[f.name] = r[f.name] ?? ""; });
    reset(v);
    setOpen(true);
  }

  async function onSubmit(values: FieldValues) {
    if (p.file?.required && !editing && !file) return toast.error(`${p.file.label} wajib diunggah`);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      Object.entries(values).forEach(([k, v]) => { payload[k] = v === "" ? null : v; });
      if (p.file && file) payload[p.file.column] = await uploadFile(p.file.bucket, profile.id, file, file.name);
      const s = createClient();
      const res = editing
        ? await s.from(p.table).update(payload).eq("id", editing.id as string)
        : await s.from(p.table).insert(p.ownerColumn ? { ...payload, [p.ownerColumn]: profile.id } : payload);
      if (res.error) throw res.error;
      toast.success("Data tersimpan");
      setOpen(false);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally { setSaving(false); }
  }

  async function remove(r: Record<string, unknown>) {
    if (!confirm("Hapus data ini?")) return;
    const { error } = await createClient().from(p.table).delete().eq("id", r.id as string);
    if (error) return toast.error(error.message);
    toast.success("Data dihapus");
    load();
  }

  return (
    <div>
      <PageHeader
        title={p.title}
        desc={p.desc}
        action={p.canCreate === false ? undefined : (
          <button className="btn-primary" onClick={openNew}><Plus size={18} /> Tambah {p.singular ?? "Data"}</button>
        )}
      />
      {p.extra}
      <div className="card overflow-x-auto !p-0">
        {loading ? <Loading /> : rows.length === 0 ? <Empty /> : (
          <table className="w-full border-collapse text-sm">
            <thead><tr>
              {p.columns.map((c) => <th key={c.label} className="th">{c.label}</th>)}
              <th className="th w-24">Aksi</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => {
                const editable = p.canEdit ? p.canEdit(r) : true;
                return (
                  <tr key={r.id as string} className="hover:bg-slate-50">
                    {p.columns.map((c) => <td key={c.label} className="td">{c.render(r)}</td>)}
                    <td className="td">
                      {editable && (
                        <div className="flex gap-1">
                          <button aria-label="Ubah" className="rounded p-1.5 text-slate-600 hover:bg-slate-100" onClick={() => openEdit(r)}><Pencil size={16} /></button>
                          {p.allowDelete !== false && (
                            <button aria-label="Hapus" className="rounded p-1.5 text-red-600 hover:bg-red-50" onClick={() => remove(r)}><Trash2 size={16} /></button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={open} title={`${editing ? "Ubah" : "Tambah"} ${p.singular ?? "Data"}`} onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {p.fields.map((f) => {
            const err = errors[f.name]?.message as string | undefined;
            return (
              <div key={f.name}>
                <label className="label" htmlFor={f.name}>{f.label}</label>
                {f.type === "textarea" ? (
                  <textarea id={f.name} rows={3} className="input" placeholder={f.placeholder} {...register(f.name)} />
                ) : f.type === "select" ? (
                  <select id={f.name} className="input" {...register(f.name)}>
                    <option value="">— Pilih —</option>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : (
                  <input id={f.name} type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} className="input" placeholder={f.placeholder} {...register(f.name)} />
                )}
                {err && <p className="err">{err}</p>}
              </div>
            );
          })}
          {p.file && (
            <div>
              <label className="label">{p.file.label}{editing && " (kosongkan bila tidak diganti)"}</label>
              <input type="file" accept={p.file.accept} className="input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Batal</button>
            <button className="btn-primary" disabled={saving}>{saving && <Loader2 className="animate-spin" size={16} />} Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
