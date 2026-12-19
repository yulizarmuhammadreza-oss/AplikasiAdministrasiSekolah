"use client";

import { useApp } from "@/components/AppProvider";

/** Kop surat resmi sekolah, dipakai ulang di semua halaman cetak/PDF. */
export default function KopSekolah() {
  const { identitas: s } = useApp();
  if (!s) return null;
  return (
    <header className="mb-4 border-b-4 border-double border-black pb-3 text-black">
      <div className="flex items-center gap-4">
        {s.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.logo_url} alt="Logo sekolah" className="h-20 w-20 object-contain" />
        )}
        <div className="flex-1 text-center">
          <p className="text-sm font-semibold uppercase">{s.nama_instansi}</p>
          <h1 className="text-xl font-extrabold uppercase">{s.nama_sekolah}</h1>
          {s.npsn && <p className="text-xs">NPSN: {s.npsn}</p>}
          <p className="text-xs">
            {[s.alamat, s.telepon && `Telp. ${s.telepon}`, s.email && `Email: ${s.email}`].filter(Boolean).join(" • ")}
          </p>
        </div>
        {s.logo_url && <div className="h-20 w-20" aria-hidden />}
      </div>
    </header>
  );
}
