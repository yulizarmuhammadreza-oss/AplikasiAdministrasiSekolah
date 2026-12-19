"use client";

import { useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, Loader2, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
import { useLookups } from "@/hooks/useLookups";
import { downloadCsv, monthRange, todayStr } from "@/lib/utils";
import KopSekolah from "@/components/KopSekolah";
import { Empty, Loading, PageHeader } from "@/components/ui";

interface RekapSiswa { nama: string; H: number; S: number; I: number; A: number }
interface RekapNilai { nama: string; formatif: number | null; sumatif: number | null; akhir: number | null }

const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 100) / 100 : null);

export default function LaporanPage() {
  const toast = useToast();
  const { kelas, mapel, ready } = useLookups();
  const [kelasId, setKelasId] = useState("");
  const [bulan, setBulan] = useState(todayStr().slice(0, 7));
  const [mapelId, setMapelId] = useState("");
  const [semester, setSemester] = useState(1);
  const [mode, setMode] = useState<"absensi" | "nilai" | null>(null);
  const [absensi, setAbsensi] = useState<RekapSiswa[]>([]);
  const [nilai, setNilai] = useState<RekapNilai[]>([]);
  const [busy, setBusy] = useState(false);

  const kls = kelas.find((k) => k.id === kelasId);
  const mp = mapel.find((m) => m.id === mapelId);

  async function rekapAbsensi() {
    if (!kelasId) return toast.error("Pilih kelas");
    setBusy(true);
    const s = createClient();
    const { from, to } = monthRange(bulan);
    const [si, ab] = await Promise.all([
      s.from("siswa").select("id,nama_lengkap").eq("kelas_id", kelasId).eq("status", "aktif").order("nama_lengkap"),
      s.from("absensi_siswa").select("siswa_id,status").eq("kelas_id", kelasId).gte("tanggal", from).lte("tanggal", to),
    ]);
    const rows = ((si.data ?? []) as { id: string; nama_lengkap: string }[]).map((x) => {
      const mine = ((ab.data ?? []) as { siswa_id: string; status: "H" | "S" | "I" | "A" }[]).filter((a) => a.siswa_id === x.id);
      const c = (k: "H" | "S" | "I" | "A") => mine.filter((a) => a.status === k).length;
      return { nama: x.nama_lengkap, H: c("H"), S: c("S"), I: c("I"), A: c("A") };
    });
    setAbsensi(rows); setMode("absensi"); setBusy(false);
  }

  async function rekapNilai() {
    if (!kelasId || !mapelId) return toast.error("Pilih kelas dan mata pelajaran");
    setBusy(true);
    const s = createClient();
    const [si, nl] = await Promise.all([
      s.from("siswa").select("id,nama_lengkap").eq("kelas_id", kelasId).eq("status", "aktif").order("nama_lengkap"),
      s.from("nilai_siswa").select("siswa_id,jenis_nilai,skor").eq("mapel_id", mapelId).eq("semester", semester),
    ]);
    const all = (nl.data ?? []) as { siswa_id: string; jenis_nilai: string; skor: number }[];
    const rows = ((si.data ?? []) as { id: string; nama_lengkap: string }[]).map((x) => {
      const f = avg(all.filter((n) => n.siswa_id === x.id && n.jenis_nilai === "formatif").map((n) => Number(n.skor)));
      const su = avg(all.filter((n) => n.siswa_id === x.id && n.jenis_nilai === "sumatif").map((n) => Number(n.skor)));
      const parts = [f, su].filter((v): v is number => v !== null);
      return { nama: x.nama_lengkap, formatif: f, sumatif: su, akhir: avg(parts) };
    });
    setNilai(rows); setMode("nilai"); setBusy(false);
  }

  function csv() {
    if (mode === "absensi")
      downloadCsv(`rekap-absensi-siswa-${kls?.nama_kelas}-${bulan}.csv`, [["No", "Nama", "H", "S", "I", "A"], ...absensi.map((r, i) => [i + 1, r.nama, r.H, r.S, r.I, r.A])]);
    if (mode === "nilai")
      downloadCsv(`rekap-nilai-${kls?.nama_kelas}-${mp?.nama_mapel}.csv`, [["No", "Nama", "Formatif", "Sumatif", "Nilai Akhir"], ...nilai.map((r, i) => [i + 1, r.nama, r.formatif, r.sumatif, r.akhir])]);
  }

  if (!ready) return <Loading />;
  return (
    <div>
      <PageHeader title="Laporan & Rekap" desc="Rekap otomatis dengan Kop Sekolah; cetak ke PDF atau ekspor CSV (Excel)." />

      <div className="no-print mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["/absensi-pegawai", "Absensi Gabungan Guru & KS"], ["/jurnal", "Rekap Jurnal Mengajar"], ["/supervisi", "Laporan Supervisi"], ["/absensi-siswa", "Cetak Absensi Harian Siswa"]].map(([h, t]) => (
          <Link key={h} href={h} className="card text-center font-semibold text-brand-700 hover:shadow-md">{t}</Link>
        ))}
      </div>

      <div className="card no-print mb-6 grid gap-3 md:grid-cols-5">
        <div>
          <label className="label">Kelas</label>
          <select className="input" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
            <option value="">— Pilih —</option>{kelas.map((k) => <option key={k.id} value={k.id}>{k.nama_kelas}</option>)}
          </select>
        </div>
        <div><label className="label">Bulan (absensi)</label><input type="month" className="input" value={bulan} onChange={(e) => setBulan(e.target.value)} /></div>
        <div>
          <label className="label">Mapel (nilai)</label>
          <select className="input" value={mapelId} onChange={(e) => setMapelId(e.target.value)}>
            <option value="">— Pilih —</option>{mapel.map((m) => <option key={m.id} value={m.id}>{m.nama_mapel}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Semester</label>
          <select className="input" value={semester} onChange={(e) => setSemester(Number(e.target.value))}><option value={1}>1</option><option value={2}>2</option></select>
        </div>
        <div className="flex items-end gap-2">
          <button className="btn-primary" onClick={rekapAbsensi} disabled={busy}>{busy && <Loader2 className="animate-spin" size={14} />}Absensi</button>
          <button className="btn-primary" onClick={rekapNilai} disabled={busy}>Nilai</button>
        </div>
      </div>

      {!mode ? <Empty text="Pilih filter lalu tekan tombol Absensi atau Nilai." /> : (
        <>
          <div className="no-print mb-3 flex gap-2">
            <button className="btn-secondary" onClick={() => window.print()}><Printer size={16} /> Cetak / PDF</button>
            <button className="btn-secondary" onClick={csv}><FileSpreadsheet size={16} /> Ekspor CSV</button>
          </div>
          <div className="print-area card text-black">
            <KopSekolah />
            <h2 className="mb-3 text-center font-bold uppercase">
              {mode === "absensi" ? `Rekap Absensi Siswa — ${kls?.nama_kelas} — ${bulan}` : `Rekap Nilai — ${kls?.nama_kelas} — ${mp?.nama_mapel} — Semester ${semester}`}
            </h2>
            <table className="w-full border-collapse">
              <thead><tr>
                {(mode === "absensi" ? ["No", "Nama", "Hadir", "Sakit", "Izin", "Alpa"] : ["No", "Nama", "Rata² Formatif", "Rata² Sumatif", "Nilai Akhir"]).map((h) => <th key={h} className="th">{h}</th>)}
              </tr></thead>
              <tbody>
                {mode === "absensi"
                  ? absensi.map((r, i) => <tr key={i}><td className="td">{i + 1}</td><td className="td">{r.nama}</td><td className="td">{r.H}</td><td className="td">{r.S}</td><td className="td">{r.I}</td><td className="td">{r.A}</td></tr>)
                  : nilai.map((r, i) => <tr key={i}><td className="td">{i + 1}</td><td className="td">{r.nama}</td><td className="td">{r.formatif ?? "-"}</td><td className="td">{r.sumatif ?? "-"}</td><td className="td font-bold">{r.akhir ?? "-"}</td></tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
