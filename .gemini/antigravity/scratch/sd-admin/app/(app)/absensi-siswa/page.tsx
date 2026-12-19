"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Printer, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useToast } from "@/components/Toast";
import { useRealtime } from "@/hooks/useRealtime";
import { useLookups } from "@/hooks/useLookups";
import { errMsg, formatTanggal, todayStr } from "@/lib/utils";
import KopSekolah from "@/components/KopSekolah";
import { Empty, Loading, PageHeader } from "@/components/ui";
import type { Siswa } from "@/types";

type St = "H" | "S" | "I" | "A";
const OPTS: { v: St; label: string; cls: string }[] = [
  { v: "H", label: "Hadir", cls: "bg-emerald-600" },
  { v: "S", label: "Sakit", cls: "bg-amber-500" },
  { v: "I", label: "Izin", cls: "bg-blue-600" },
  { v: "A", label: "Alpa", cls: "bg-red-600" },
];

export default function AbsensiSiswaPage() {
  const { profile } = useApp();
  const toast = useToast();
  const { kelas, ready } = useLookups();
  const [kelasId, setKelasId] = useState("");
  const [tanggal, setTanggal] = useState(todayStr());
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [status, setStatus] = useState<Record<string, St>>({});
  const [ket, setKet] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!kelasId && kelas.length) setKelasId(profile.kelas_wali_id ?? kelas[0].id);
  }, [kelas, kelasId, profile.kelas_wali_id]);

  const load = useCallback(async () => {
    if (!kelasId) return;
    const s = createClient();
    const [si, ab] = await Promise.all([
      s.from("siswa").select("*").eq("kelas_id", kelasId).eq("status", "aktif").order("nama_lengkap"),
      s.from("absensi_siswa").select("siswa_id,status,keterangan").eq("kelas_id", kelasId).eq("tanggal", tanggal),
    ]);
    const list = (si.data ?? []) as Siswa[];
    const st: Record<string, St> = {};
    const kt: Record<string, string> = {};
    list.forEach((x) => { st[x.id] = "H"; });
    (ab.data ?? []).forEach((a: { siswa_id: string; status: St; keterangan: string | null }) => {
      st[a.siswa_id] = a.status; kt[a.siswa_id] = a.keterangan ?? "";
    });
    setSiswa(list); setStatus(st); setKet(kt); setLoading(false);
  }, [kelasId, tanggal]);

  useEffect(() => { setLoading(true); load(); }, [load]);
  useRealtime("absensi_siswa", load);

  async function save() {
    setSaving(true);
    try {
      const payload = siswa.map((x) => ({
        siswa_id: x.id, kelas_id: kelasId, guru_id: profile.id, tanggal,
        status: status[x.id] ?? "H", keterangan: ket[x.id] || null,
      }));
      const { error } = await createClient().from("absensi_siswa").upsert(payload, { onConflict: "siswa_id,tanggal" });
      if (error) throw error;
      toast.success("Absensi siswa tersimpan");
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  }

  const count = (s: St) => Object.values(status).filter((x) => x === s).length;
  const kls = kelas.find((k) => k.id === kelasId);

  if (!ready) return <Loading />;
  return (
    <div>
      <PageHeader title="Absensi Siswa" desc="Ketuk tombol status untuk tiap siswa, lalu simpan." />
      <div className="no-print mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Kelas</label>
          <select className="input" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
            {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama_kelas}</option>)}
          </select>
        </div>
        <div><label className="label">Tanggal</label><input type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
        <button className="btn-secondary" onClick={() => window.print()}><Printer size={16} /> Cetak</button>
      </div>

      {loading ? <Loading /> : siswa.length === 0 ? <Empty text="Belum ada siswa aktif di kelas ini." /> : (
        <>
          <div className="no-print card mb-4 space-y-3">
            {siswa.map((x, i) => (
              <div key={x.id} className="flex flex-col gap-2 border-b border-slate-100 pb-3 last:border-0 sm:flex-row sm:items-center">
                <p className="min-w-0 flex-1 font-medium">{i + 1}. {x.nama_lengkap}</p>
                <div className="flex gap-1">
                  {OPTS.map((o) => (
                    <button key={o.v} type="button" onClick={() => setStatus((s) => ({ ...s, [x.id]: o.v }))}
                      className={`rounded-lg px-3 py-2 text-sm font-semibold ${status[x.id] === o.v ? `${o.cls} text-white` : "bg-slate-100 text-slate-600"}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
                {status[x.id] && status[x.id] !== "H" && (
                  <input className="input sm:w-48" placeholder="Keterangan" value={ket[x.id] ?? ""} onChange={(e) => setKet((k) => ({ ...k, [x.id]: e.target.value }))} />
                )}
              </div>
            ))}
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Simpan Absensi
            </button>
          </div>

          <div className="print-area card hidden text-black print:block">
            <KopSekolah />
            <h2 className="mb-3 text-center font-bold uppercase">Absensi Siswa — {kls?.nama_kelas} — {formatTanggal(tanggal)}</h2>
            <table className="w-full border-collapse">
              <thead><tr>{["No", "Nama", "L/P", "Status", "Keterangan"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {siswa.map((x, i) => (
                  <tr key={x.id}><td className="td">{i + 1}</td><td className="td">{x.nama_lengkap}</td><td className="td">{x.jenis_kelamin}</td>
                    <td className="td">{status[x.id]}</td><td className="td">{ket[x.id]}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-sm">Hadir: {count("H")} • Sakit: {count("S")} • Izin: {count("I")} • Alpa: {count("A")}</p>
            <div className="mt-8 text-right text-sm"><p>Guru Kelas,</p><div className="h-16" /><p className="font-semibold underline">{profile.nama_lengkap}</p></div>
          </div>
        </>
      )}
    </div>
  );
}
