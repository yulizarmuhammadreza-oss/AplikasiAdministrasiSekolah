"use client";

import { useEffect, useRef } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Auto-save draft form ke localStorage (debounce 800 ms) + pemulihan saat mount.
 * Panggil clearDraft() setelah berhasil submit.
 */
export function useAutoSave<T extends FieldValues>(key: string, form: UseFormReturn<T>, enabled = true) {
  const restored = useRef(false);

  useEffect(() => {
    if (!enabled) {
      restored.current = false;
      return;
    }
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(key);
      if (raw) form.reset({ ...form.getValues(), ...JSON.parse(raw) });
    } catch {
      localStorage.removeItem(key);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setTimeout>;
    const sub = form.watch((values) => {
      clearTimeout(t);
      t = setTimeout(() => localStorage.setItem(key, JSON.stringify(values)), 800);
    });
    return () => {
      clearTimeout(t);
      sub.unsubscribe();
    };
  }, [key, form, enabled]);

  return { clearDraft: () => localStorage.removeItem(key) };
}
