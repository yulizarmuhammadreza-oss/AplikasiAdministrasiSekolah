"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { LogIn, LogOut, Printer, FileSpreadsheet, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { absensiPegawaiSchema } from "@/lib/schemas";
import { signedUrls, uploadFile } from "@/lib/storage";
import { downloadCsv, errMsg, formatTanggal, monthRange, nowTime, todayStr } from "@/lib/utils";
import SignaturePad from "@/components/SignaturePad";
import KopSekolah from "@/components/KopSekolah";
import { Loading, PageHeader } from "@/components/ui";
import type { AbsensiPegawai, Profile } from "@/types";

type Values = z.infer<typeof absensiPegawaiSchema>;
const LABEL: Record<string, string> = { H: "Hadir", S: "Sakit", I: "Izin", DL: "Dinas Luar" };

export default function AbsensiPegawaiPage() {
  const { profile } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<"absen" | "harian" | "bulanan">("absen");
  const [tanggal, setTanggal] = useState(todayStr());
  const [bulan, setBulan] = useState(todayStr().slice(0, 7));
  const [pegawai, setPegawai] = useState<Profile[]>([]);
  const [rows, setRows] = useState<AbsensiPegawai[]>([]);
  const [mine, setMine] = useState<AbsensiPegawai | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ttd, setTtd] = useState<Blob | null>(null);
  const [padKey, setPadKey] = useState(0);

  const { register, watch, handleSubmit } = useForm<Values>({
    resolver: zodResolver(absensiPegawaiSchema),
    defaultValues: { status: "H", keterangan: "" },
  });
  const status = watch("status");

  const loadMine = useCallback(async () => {
    const { data } = await createClient().from("absensi_pegawai").select("*")
      .eq("user_id", profile.id).eq("tanggal", todayStr()).maybeSingle();
    setMine((data as AbsensiPegawai) ?? null);
  }, [profile.id]);

  const loadRekap = useCallback(async () => {
    const s = createClient();
    const range = tab === "bulanan" ? monthRange(bulan) : { from: tanggal, to: tanggal };
    const [p, a] = await Promise.all([
      s.from("profiles").select("id,nama_lengkap,nip,jabatan,role").order("nama_lengkap"),
      s.from("absensi_pegawai").select("*").gte("tanggal", range.from).lte("tanggal", range.to),
    ]);
    // KS/admin tampil paling atas
    const list = ((p.data ?? []) as Profile[]).sort((x, y) =>
      x.role === y.role ? x.nama_lengkap.localeCompare(y.nama_lengkap) : x.role === "admin" ? -1 : 1);
    const att = (a.data ?? []) as AbsensiPegawai[];
    setPegawai(list);
    setRows(att);
    if (tab === "harian") {
      const paths = att.flatMap((r) => [r.ttd_hadir_url, r.ttd_pulang_url]).filter((x): x is string => !!x);
      setUrls(await signedUrls("tanda-tangan", paths));
    }
  }, [tab, tanggal, bulan]);

  useEffect(() => { loadMine().finally(() => setLoading(false)); }, [loadMine]);
  useEffect(() => { if (tab !== "absen") loadRekap(); }, [tab, loadRekap]);
  useRealtime("absensi_pegawai", () => { loadMine(); if (tab !== "absen") loadRekap(); });

  async function submit(v: Values) {
    const needSign = v.status === "H";
    if (needSign && !ttd) return toast.error("Tanda tangan wajib diisi");
    setSaving(true);
    try {
      const path = needSign && ttd ? await uploadFile("tanda-tangan", profile.id, ttd, "hadir.png") : null;
      const { error } = await createClient().from("absensi_pegawai").upsert({
        user_id: profile.id, tanggal: todayStr(), status: v.status, keterangan: v.keterangan || null,
        jam_hadir: v.status === "H" ? nowTime() : null, ttd_hadir_url: path,
      }, { onConflict: "user_id,tanggal" });
      if (error) throw error;
      toast.success("Absen hadir tersimpan");
      setTtd(null); setPadKey((k) => k + 1);
      await loadMine();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  async function pulang() {
    if (!ttd) return toast.error("Tanda tangan pulang wajib diisi");
    if (!mine) return;
    setSaving(true);
    try {
      const path = await uploadFile("tanda-tangan", profile.id, ttd, "pulang.png");
      const { error } = await createClient().from("absensi_pegawai")
        .update({ jam_pulang: nowTime(), ttd_pulang_url: path }).eq("id", mine.id);
      if (error) throw error;
      toast.success("Absen pulang tersimpan");
      setTtd(null); setPadKey((k) => k + 1);
      await loadMine();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  const byUser = useMemo(() => new Map(rows.map((r) => [r.user_id, r])), [rows]);
  const { days } = monthRange(bulan);

  function exportCsv() {
    if (tab === "harian") {
      downloadCsv(`absensi-gabungan-${tanggal}.csv`, [
        ["No", "Nama", "NIP", "Jabatan", "Status", "Jam Hadir", "Jam Pulang", "Keterangan"],
        ...pegawai.map((p, i) => { const r = byUser.get(p.id); return [i + 1, p.nama_lengkap, p.nip, p.jabatan ?? (p.role === "admin" ? "Kepala Sekolah" : "Guru"),
          r ? LABEL[r.status] : "-", r?.jam_hadir?.slice(0, 5), r?.jam_pulang?.slice(0, 5), r?.keterangan]; }),
      ]);
    } else {
      downloadCsv(`rekap-absensi-${bulan}.csv`, [
        ["No", "Nama", ...Array.from({ length: days }, (_, i) => String(i + 1)), "H", "S", "I", "DL"],
        ...pegawai.map((p, i) => {
          const mine2 = rows.filter((r) => r.user_id === p.id);
          const cell = (d: number) => mine2.find((r) => r.tanggal === `${bulan}-${String(d).padStart(2, "0")}`)?.status ?? "";
          const cnt = (s: string) => mine2.filter((r) => r.status === s).length;
          return [i + 1, p.nama_lengkap, ...Array.from({ length: days }, (_, k) => cell(k + 1)), cnt("H"), cnt("S"), cnt("I"), cnt("DL")];
        }),
      ]);
    }
  }

  if (loading) return <Loading />;

  const tabBtn = (k: typeof tab, t: string) => (
    <button onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? "bg-brand-600 text-white" : "bg-white text-slate-600 border border-slate-300"}`}>{t}</button>
  );

  return (
    <div>
      <PageHeader title="Absensi Guru & Kepala Sekolah" desc="Catat jam hadir, jam pulang, dan tanda tangan digital." />
      <div className="no-print mb-4 flex flex-wrap gap-2">
        {tabBtn("absen", "Absen Saya")}
        {tabBtn("harian", "Rekap Gabungan Harian")}
        {tabBtn("bulanan", "Rekap Bulanan")}
      </div>

      {tab === "absen" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h2 className="mb-3 text-lg font-bold">Hari ini, {formatTanggal(todayStr())}</h2>
            {mine ? (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-slate-500">Status</dt><dd className="font-semibold">{LABEL[mine.status]}</dd></div>
                <div><dt className="text-slate-500">Jam hadir</dt><dd className="font-semibold">{mine.jam_hadir?.slice(0, 5) ?? "-"}</dd></div>
                <div><dt className="text-slate-500">Jam pulang</dt><dd className="font-semibold">{mine.jam_pulang?.slice(0, 5) ?? "Belum"}</dd></div>
                <div><dt className="text-slate-500">Keterangan</dt><dd className="font-semibold">{mine.keterangan || "-"}</dd></div>
              </dl>
            ) : <p className="text-slate-500">Anda belum absen hari ini.</p>}
          </div>

          <div className="card space-y-4">
            {!mine ? (
              <form onSubmit={handleSubmit(submit)} className="space-y-4">
                <h2 className="text-lg font-bold">Absen Hadir</h2>
                <div>
                  <label className="label">Status</label>
                  <select className="input" {...register("status")}>
                    {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Keterangan (opsional)</label>
                  <input className="input" {...register("keterangan")} />
                </div>
                {status === "H" && <SignaturePad key={padKey} onChange={setTtd} label="Tanda tangan hadir" />}
                <button className="btn-primary w-full py-3" disabled={saving}>
                  {saving ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />} Simpan Absen
                </button>
              </form>
            ) : mine.status === "H" && !mine.jam_pulang ? (
              <div className="space-y-4">
                <h2 className="text-lg font-bold">Absen Pulang</h2>
                <SignaturePad key={padKey} onChange={setTtd} label="Tanda tangan pulang" />
                <button onClick={pulang} className="btn-primary w-full py-3" disabled={saving}>
                  {saving ? <Loader2 className="animate-spin" size={18} /> : <LogOut size={18} />} Simpan Absen Pulang
                </button>
              </div>
            ) : <p className="py-6 text-center font-medium text-emerald-700">✔ Absensi hari ini sudah lengkap. Terima kasih!</p>}
          </div>
        </div>
      )}

      {tab !== "absen" && (
        <>
          <div className="no-print mb-4 flex flex-wrap items-end gap-3">
            {tab === "harian"
              ? <div><label className="label">Tanggal</label><input type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
              : <div><label className="label">Bulan</label><input type="month" className="input" value={bulan} onChange={(e) => setBulan(e.target.value)} /></div>}
            <button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Cetak / PDF</button>
            <button className="btn-secondary" onClick={exportCsv}><FileSpreadsheet size={16} /> Ekspor CSV</button>
          </div>

          <div className="print-area card !p-6 text-black">
            <KopSekolah />
            <h2 className="mb-3 text-center text-base font-bold uppercase">
              {tab === "harian" ? `Daftar Hadir Guru & Kepala Sekolah — ${formatTanggal(tanggal)}` : `Rekap Absensi Guru & Kepala Sekolah — ${bulan}`}
            </h2>
            <div className="overflow-x-auto">
              {tab === "harian" ? (
                <table className="w-full border-collapse">
                  <thead><tr>
                    {["No", "Nama / NIP", "Jabatan", "Status", "Jam Hadir", "TTD Hadir", "Jam Pulang", "TTD Pulang", "Ket."].map((h) => <th key={h} className="th">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {pegawai.map((p, i) => {
                      const r = byUser.get(p.id);
                      return (
                        <tr key={p.id}>
                          <td className="td text-center">{i + 1}</td>
                          <td className="td">{p.nama_lengkap}<br /><span className="text-xs text-slate-500">{p.nip ?? ""}</span></td>
                          <td className="td">{p.jabatan ?? (p.role === "admin" ? "Kepala Sekolah" : "Guru")}</td>
                          <td className="td">{r ? LABEL[r.status] : "-"}</td>
                          <td className="td">{r?.jam_hadir?.slice(0, 5) ?? ""}</td>
                          <td className="td h-12 w-24">{r?.ttd_hadir_url && urls[r.ttd_hadir_url] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={urls[r.ttd_hadir_url]} alt="ttd" className="h-10 object-contain" />}</td>
                          <td className="td">{r?.jam_pulang?.slice(0, 5) ?? ""}</td>
                          <td className="td w-24">{r?.ttd_pulang_url && urls[r.ttd_pulang_url] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={urls[r.ttd_pulang_url]} alt="ttd" className="h-10 object-contain" />}</td>
                          <td className="td">{r?.keterangan ?? ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <thead><tr>
                    <th className="th">No</th><th className="th">Nama</th>
                    {Array.from({ length: days }, (_, i) => <th key={i} className="th !px-1 text-center">{i + 1}</th>)}
                    {["H", "S", "I", "DL"].map((h) => <th key={h} className="th text-center">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {pegawai.map((p, i) => {
                      const mine2 = rows.filter((r) => r.user_id === p.id);
                      return (
                        <tr key={p.id}>
                          <td className="td text-center">{i + 1}</td>
                          <td className="td whitespace-nowrap">{p.nama_lengkap}</td>
                          {Array.from({ length: days }, (_, k) => (
                            <td key={k} className="td !px-1 text-center">
                              {mine2.find((r) => r.tanggal === `${bulan}-${String(k + 1).padStart(2, "0")}`)?.status ?? ""}
                            </td>
                          ))}
                          {["H", "S", "I", "DL"].map((s) => <td key={s} className="td text-center font-semibold">{mine2.filter((r) => r.status === s).length}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="mt-8 flex justify-end text-sm">
              <div className="text-center">
                <p>Mengetahui,</p><p>Kepala Sekolah</p>
                <div className="h-16" />
                <p className="font-semibold underline">{pegawai.find((p) => p.role === "admin")?.nama_lengkap ?? "..............................."}</p>
                <p>NIP. {pegawai.find((p) => p.role === "admin")?.nip ?? "..............."}</p>
              </div>
            </div>
          </div>
          <p className="no-print mt-2 text-xs text-slate-500">Catatan: gambar tanda tangan seluruh pegawai hanya tampil untuk Kepala Sekolah/Admin.</p>
        </>
      )}
    </div>
  );
}
