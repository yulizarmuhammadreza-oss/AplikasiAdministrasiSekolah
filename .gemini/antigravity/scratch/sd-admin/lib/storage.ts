import { createClient } from "@/lib/supabase/client";

type Bucket = "perangkat-ajar" | "media-sekolah" | "tanda-tangan" | "lampiran-pengaduan";

const safeName = (n: string) => n.replace(/[^a-zA-Z0-9._-]/g, "_");

/**
 * Upload file. Mengembalikan path (bucket privat) atau URL publik (media-sekolah).
 * Bucket privat: path = <userId>/<timestamp>-<nama>.
 */
export async function uploadFile(bucket: Bucket, userId: string, file: Blob, name: string) {
  const supabase = createClient();
  const folder = bucket === "media-sekolah" ? "umum" : userId;
  const path = `${folder}/${Date.now()}-${safeName(name)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  if (bucket === "media-sekolah") {
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  return path;
}

/** Signed URL untuk bucket privat (berlaku 1 jam). */
export async function signedUrl(bucket: Bucket, path: string | null) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await createClient().storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function signedUrls(bucket: Bucket, paths: string[]) {
  const out: Record<string, string> = {};
  if (!paths.length) return out;
  const { data } = await createClient().storage.from(bucket).createSignedUrls(paths, 3600);
  data?.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}
