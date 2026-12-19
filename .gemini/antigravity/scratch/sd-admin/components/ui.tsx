import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

export function PageHeader({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="no-print mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {desc && <p className="text-sm text-slate-500">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Loading({ text = "Memuat data..." }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
      <Loader2 className="animate-spin" size={20} /> {text}
    </div>
  );
}

export function Empty({ text = "Belum ada data." }: { text?: string }) {
  return <p className="py-10 text-center text-slate-500">{text}</p>;
}

const COLORS: Record<string, string> = {
  menunggu: "bg-amber-100 text-amber-800",
  diproses: "bg-blue-100 text-blue-800",
  selesai: "bg-emerald-100 text-emerald-800",
};
export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${COLORS[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status}
    </span>
  );
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded px-2 text-2xl leading-none text-slate-500 hover:bg-slate-100" aria-label="Tutup">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
