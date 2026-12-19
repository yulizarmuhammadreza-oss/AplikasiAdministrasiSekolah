"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Kelas, Mapel, Profile, Siswa } from "@/types";

export function useLookups() {
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [guru, setGuru] = useState<Profile[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = createClient();
    Promise.all([
      s.from("kelas").select("*").order("tingkat").order("nama_kelas"),
      s.from("mata_pelajaran").select("*").order("nama_mapel"),
      s.from("siswa").select("*").eq("status", "aktif").order("nama_lengkap"),
      s.from("profiles").select("id,nama_lengkap,nip,jabatan,role,kelas_wali_id").order("nama_lengkap"),
    ]).then(([k, m, si, g]) => {
      setKelas((k.data ?? []) as Kelas[]);
      setMapel((m.data ?? []) as Mapel[]);
      setSiswa((si.data ?? []) as Siswa[]);
      setGuru((g.data ?? []) as Profile[]);
      setReady(true);
    });
  }, []);

  return { kelas, mapel, siswa, guru, ready };
}
