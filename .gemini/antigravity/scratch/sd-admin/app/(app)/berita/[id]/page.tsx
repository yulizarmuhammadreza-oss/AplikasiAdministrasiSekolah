"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatTanggal } from "@/lib/utils";
import { Empty, Loading } from "@/components/ui";
import type { Berita } from "@/types";

export default function BeritaDetail() {
  const { id } = useParams<{ id: string }>();
  const [b, setB] = useState<Berita | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    createClient().from("berita_sekolah").select("*").eq("id", id).maybeSingle()
      .then(({ data }) => { setB(data as Berita | null); setLoading(false); });
  }, [id]);

  if (loading) return <Loading />;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/berita" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600"><ArrowLeft size={16} /> Kembali</Link>
      {!b ? <Empty text="Berita tidak ditemukan." /> : (
        <article className="card !p-0 overflow-hidden">
          {b.gambar_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.gambar_url} alt="" className="max-h-96 w-full object-cover" />
          )}
          <div className="p-5 sm:p-8">
            <div className="mb-2 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold capitalize text-brand-700">{b.kategori}</span>
              {b.is_pinned && <span className="flex items-center gap-1 text-amber-600"><Pin size={12} /> Disematkan</span>}
            </div>
            <h1 className="text-2xl font-bold">{b.judul}</h1>
            <p className="mb-4 text-sm text-slate-400">{formatTanggal(b.created_at, true)}</p>
            <div className="whitespace-pre-line leading-relaxed text-slate-700">{b.isi}</div>
          </div>
        </article>
      )}
    </div>
  );
}
