import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppProvider } from "@/components/AppProvider";
import Sidebar from "@/components/Sidebar";
import type { IdentitasSekolah, Profile } from "@/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: identitas }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("identitas_sekolah").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!profile) redirect("/login");

  return (
    <AppProvider value={{ profile: profile as Profile, identitas: identitas as IdentitasSekolah | null }}>
      <Sidebar />
      <main className="min-h-screen p-4 sm:p-6 lg:ml-72">{children}</main>
    </AppProvider>
  );
}
