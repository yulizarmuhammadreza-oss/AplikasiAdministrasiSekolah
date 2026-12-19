"use client";

import { useEffect, useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Eraser } from "lucide-react";

interface Props {
  /** dipanggil dengan PNG Blob, atau null bila kanvas kosong/dihapus */
  onChange: (blob: Blob | null) => void;
  label?: string;
}

export default function SignaturePad({ onChange, label = "Tanda tangan" }: Props) {
  const ref = useRef<SignatureCanvas>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const update = () => wrap.current && setWidth(wrap.current.clientWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  function emit() {
    const c = ref.current;
    if (!c || c.isEmpty()) return onChange(null);
    c.getCanvas().toBlob((b) => onChange(b), "image/png");
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label !mb-0">{label}</span>
        <button
          type="button"
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-red-600"
          onClick={() => { ref.current?.clear(); onChange(null); }}
        >
          <Eraser size={14} /> Hapus
        </button>
      </div>
      <div ref={wrap} className="overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-white">
        <SignatureCanvas
          ref={ref}
          onEnd={emit}
          canvasProps={{ width, height: 160, className: "touch-none", style: { width: "100%", height: 160 } }}
        />
      </div>
      <p className="mt-1 text-xs text-slate-500">Goreskan tanda tangan di kotak di atas (jari atau mouse).</p>
    </div>
  );
}
