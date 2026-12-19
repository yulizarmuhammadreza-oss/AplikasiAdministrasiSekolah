"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { GraduationCap, Loader2 } from "lucide-react";
import { loginSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";

type Values = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(v: Values) {
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword(v);
    if (error) {
      toast.error("Email atau kata sandi salah");
      setLoading(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <form onSubmit={handleSubmit(onSubmit)} className="card w-full max-w-md space-y-5" noValidate>
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <GraduationCap size={30} />
          </div>
          <h1 className="text-2xl font-bold">Administrasi Sekolah</h1>
          <p className="text-sm text-slate-500">Masuk dengan akun guru / kepala sekolah</p>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" className="input" {...register("email")} />
          {errors.email && <p className="err">{errors.email.message}</p>}
        </div>
        <div>
          <label className="label" htmlFor="password">Kata sandi</label>
          <input id="password" type="password" autoComplete="current-password" className="input" {...register("password")} />
          {errors.password && <p className="err">{errors.password.message}</p>}
        </div>
        <button className="btn-primary w-full py-3 text-base" disabled={loading}>
          {loading && <Loader2 className="animate-spin" size={18} />} Masuk
        </button>
      </form>
    </main>
  );
}
