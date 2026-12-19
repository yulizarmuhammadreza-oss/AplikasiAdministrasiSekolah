"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { IdentitasSekolah, Profile } from "@/types";

interface Value { profile: Profile; identitas: IdentitasSekolah | null }
const Ctx = createContext<Value | null>(null);

export function AppProvider({ value, children }: { value: Value; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp harus di dalam AppProvider");
  return v;
}
