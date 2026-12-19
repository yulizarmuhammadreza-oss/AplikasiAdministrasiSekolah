"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ClipboardCheck, BookOpen, Users, NotebookPen, FolderOpen, BarChart3,
  Package, Newspaper, MessageSquareWarning, FileText, ShieldCheck, Settings, School,
  GraduationCap, LogOut, Menu, X, Eye, Database, type LucideIcon,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { logout } from "@/actions/auth";
import { cn } from "@/lib/utils";

interface Item { href: string; label: string; icon: LucideIcon }
interface Group { title?: string; adminOnly?: boolean; items: Item[] }

const GROUPS: Group[] = [
  { items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "Administrasi Harian",
    items: [
      { href: "/absensi-pegawai", label: "Absensi Guru & KS", icon: ClipboardCheck },
      { href: "/jurnal", label: "Jurnal Mengajar", icon: BookOpen },
      { href: "/absensi-siswa", label: "Absensi Siswa", icon: Users },
      { href: "/catatan", label: "Catatan Kejadian", icon: NotebookPen },
    ],
  },
  { title: "Perangkat Ajar", items: [{ href: "/perangkat-ajar", label: "Prota, Promes, ATP, Modul", icon: FolderOpen }] },
  {
    title: "Penilaian",
    items: [
      { href: "/nilai", label: "Nilai Siswa", icon: BarChart3 },
      { href: "/supervisi", label: "Supervisi Guru", icon: Eye },
    ],
  },
  { title: "Administrasi Kelas", items: [{ href: "/inventaris", label: "Inventaris Kelas", icon: Package }] },
  { title: "Informasi", items: [
    { href: "/berita", label: "Berita & Pengumuman", icon: Newspaper },
    { href: "/pengaduan", label: "Daftar Pengaduan", icon: MessageSquareWarning },
  ] },
  { title: "Laporan & Rekap", items: [{ href: "/laporan", label: "Laporan & Rekap", icon: FileText }] },
  {
    title: "Manajemen Admin", adminOnly: true,
    items: [
      { href: "/administrasi-sekolah", label: "Administrasi Sekolah", icon: ShieldCheck },
      { href: "/master", label: "Data Master", icon: Database },
      { href: "/identitas", label: "Identitas & Kop Sekolah", icon: School },
    ],
  },
];

export default function Sidebar() {
  const { profile, identitas } = useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isAdmin = profile.role === "admin";

  const nav = (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {GROUPS.filter((g) => !g.adminOnly || isAdmin).map((g, i) => (
        <div key={i}>
          {g.title && <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{g.title}</p>}
          {g.items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                  active ? "bg-brand-600 text-white" : "text-slate-200 hover:bg-white/10"
                )}
              >
                <Icon size={18} /> {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <header className="no-print sticky top-0 z-40 flex items-center justify-between bg-slate-900 px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-2 font-semibold"><GraduationCap size={20} /> {identitas?.nama_sekolah ?? "Sekolah"}</div>
        <button aria-label="Menu" onClick={() => setOpen(!open)} className="rounded p-1.5 hover:bg-white/10">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {open && <div className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-slate-900 text-white transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600"><GraduationCap size={22} /></div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{identitas?.nama_sekolah ?? "Administrasi Sekolah"}</p>
            <p className="text-xs text-slate-400">{isAdmin ? "Kepala Sekolah / Admin" : "Guru"}</p>
          </div>
        </div>
        {nav}
        <div className="border-t border-white/10 p-3">
          <p className="truncate px-3 pb-2 text-sm text-slate-300"><Settings className="mr-1 inline" size={14} />{profile.nama_lengkap}</p>
          <form action={logout}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10">
              <LogOut size={18} /> Keluar
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
