"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Pin, UserCheck, BookOpen, MessageSquareWarning, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/AppProvider";
import { useRealtime } from "@/hooks/useRealtime";
import { Empty, Loading, PageHeader } from "@/components/ui";
import { formatTanggal, todayStr } from "@/lib/utils";
import type { AbsensiPegawai, Berita, Profile } from "@/types";

const STATUS_LABEL: Record<string, string> = { H: "Hadir", S: "Sakit", I: "Izin", DL: "Dinas Luar" };

export default function DashboardPage() {
  const { profile } = useApp();
  const isAdmin = profile.role === "admin";
  const [pegawai, setPegawai] = useState<Profile[]>([]);
  const [absen, setAbsen] = useState<AbsensiPegawai[]>([]);
  const [jurnal, setJurnal] = useState(0);
  const [menunggu, setMenunggu] = useState(0);
  const [berita, setBerita] = useState<Berita[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPegawai = useCallback(async () => {
    const s = createClient();
    const [p, a] = await Promise.all([
      s.from("profiles").select("id,nama_lengkap,jabatan,role").order("nama_lengkap"),
      s.from("absensi_pegawai").select("*").eq("tanggal", todayStr()),
    ]);
    setPegawai((p.data ?? []) as Profile[]);
    setAbsen((a.data ?? []) as AbsensiPegawai[]);
  }, []);

  const loadJurnal = useCallback(async () => {
    const { count } = await createClient()
      .from("jurnal_mengajar").select("id", { count: "exact", head: true }).eq("tanggal", todayStr());
    setJurnal(count ?? 0);
  }, []);

  const loadPengaduan = useCallback(async () => {
    if (!isAdmin) return;
    const { count } = await createClient()
      .from("pengaduan").select("id", { count: "exact", head: true }).eq("status", "menunggu");
    setMenunggu(count ?? 0);
  }, [isAdmin]);

  const loadBerita = useCallback(async () => {
    const { data } = await createClient()
      .from("berita_sekolah").select("*").eq("status", "publish")
      .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(6);
    setBerita((data ?? []) as Berita[]);
  }, []);

  useEffect(() => {
    Promise.all([loadPegawai(), loadJurnal(), loadPengaduan(), loadBerita()]).finally(() => setLoading(false));
  }, [loadPegawai, loadJurnal, loadPengaduan, loadBerita]);

  useRealtime("absensi_pegawai", loadPegawai);
  useRealtime("jurnal_mengajar", loadJurnal);
  useRealtime("pengaduan", loadPengaduan);
  useRealtime("berita_sekolah", loadBerita);

  if (loading) return <Loading />;

  const hadir = absen.filter((a) => a.status === "H").length;
  const byUser = new Map(absen.map((a) => [a.user_id, a]));

  return (
    <div className="space-y-6">
      <PageHeader title={`Halo, ${profile.nama_lengkap || "Bapak/Ibu"} 👋`} desc={formatTanggal(todayStr())} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat icon={UserCheck} color="bg-emerald-600" label="Guru & KS hadir hari ini" value={`${hadir} / ${pegawai.length}`} />
        <Stat icon={BookOpen} color="bg-brand-600" label={isAdmin ? "Jurnal terisi hari ini" : "Jurnal saya hari ini"} value={String(jurnal)} />
        {isAdmin && (
          <Link href="/pengaduan">
            <Stat icon={MessageSquareWarning} color="bg-amber-500" label="Pengaduan menunggu" value={String(menunggu)} />
          </Link>
        )}
      </div>

      <section className="card">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Clock size={18} /> Kehadiran Guru & KS Hari Ini</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {pegawai.map((p) => {
            const a = byUser.get(p.id);
            return (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{p.nama_lengkap}</p>
                  <p className="text-xs text-slate-500">{p.jabatan ?? (p.role === "admin" ? "Kepala Sekolah" : "Guru")}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  !a ? "bg-slate-100 text-slate-600" : a.status === "H" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}>
                  {a ? `${STATUS_LABEL[a.status]}${a.jam_hadir ? " " + a.jam_hadir.slice(0, 5) : ""}` : "Belum absen"}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Berita & Pengumuman Terbaru</h2>
        {berita.length === 0 ? <Empty text="Belum ada berita." /> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {berita.map((b) => (
              <Link key={b.id} href={`/berita/${b.id}`} className="card block overflow-hidden !p-0 transition hover:shadow-md">
                {b.gambar_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.gambar_url} alt="" className="h-36 w-full object-cover" />
                )}
                <div className="p-4">
                  <div className="mb-1 flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold capitalize text-brand-700">{b.kategori}</span>
                    {b.is_pinned && <span className="flex items-center gap-1 text-amber-600"><Pin size={12} /> Disematkan</span>}
                  </div>
                  <h3 className="font-bold">{b.judul}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{b.isi}</p>
                  <p className="mt-2 text-xs text-slate-400">{formatTanggal(b.created_at)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ icon: Icon, color, label, value }: { icon: typeof Clock; color: string; label: string; value: string }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-white ${color}`}><Icon size={24} /></div>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}
