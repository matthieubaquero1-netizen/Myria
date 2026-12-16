"use server";

import { put, del } from "@vercel/blob";
import { query, queryOne } from "./db";
import { getSession } from "./auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function requireAgency() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

const MAX_PHOTO_BYTES = 8 * 1024 * 1024; // 8 Mo par photo
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export async function uploadPropertyPhoto(formData: FormData) {
  const session = await requireAgency();
  const propertyId = Number(formData.get("property_id"));
  const category = String(formData.get("category") || "autre");
  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) return { error: "Aucun fichier reçu." };
  if (!ALLOWED_TYPES.includes(file.type)) return { error: "Format non supporté (JPEG, PNG, WebP ou AVIF uniquement)." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "Fichier trop lourd (8 Mo max)." };

  const property = await queryOne<any>("SELECT id FROM properties WHERE id = $1 AND agency_id = $2", [propertyId, session.agencyId]);
  if (!property) return { error: "Bien introuvable." };

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      error:
        "Le stockage des photos (Vercel Blob) n'est pas activé sur ce projet. Active-le depuis l'onglet Storage de ton projet Vercel, puis redéploie.",
    };
  }

  let blob;
  try {
    blob = await put(
      `properties/${session.agencyId}/${propertyId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`,
      file,
      { access: "public" }
    );
  } catch {
    return { error: "Échec de l'envoi vers le stockage. Réessaie dans un instant." };
  }

  const maxPos = await queryOne<any>("SELECT COALESCE(MAX(position), -1) as max_pos FROM property_photos WHERE property_id = $1", [propertyId]);
  const hasCover = await queryOne<any>("SELECT id FROM property_photos WHERE property_id = $1 AND is_cover = true", [propertyId]);

  await query(
    `INSERT INTO property_photos (agency_id, property_id, url, blob_pathname, category, is_cover, position)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [session.agencyId, propertyId, blob.url, blob.pathname, category, !hasCover, Number(maxPos.max_pos) + 1]
  );

  await query("UPDATE properties SET updated_at = now() WHERE id = $1", [propertyId]);

  revalidatePath(`/dashboard/biens/${propertyId}`);
  revalidatePath("/dashboard/biens");
  return { ok: true };
}

export async function deletePropertyPhoto(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));

  const photo = await queryOne<any>("SELECT * FROM property_photos WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  if (!photo) return;

  if (photo.blob_pathname && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await del(photo.blob_pathname);
    } catch {
      // Le fichier distant peut déjà avoir disparu : on supprime quand même la référence en base.
    }
  }

  await query("DELETE FROM property_photos WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);

  if (photo.is_cover) {
    const next = await queryOne<any>(
      "SELECT id FROM property_photos WHERE property_id = $1 AND agency_id = $2 ORDER BY position ASC LIMIT 1",
      [photo.property_id, session.agencyId]
    );
    if (next) await query("UPDATE property_photos SET is_cover = true WHERE id = $1", [next.id]);
  }

  await query("UPDATE properties SET updated_at = now() WHERE id = $1", [photo.property_id]);
  revalidatePath(`/dashboard/biens/${photo.property_id}`);
  revalidatePath("/dashboard/biens");
}

export async function setCoverPhoto(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const photo = await queryOne<any>("SELECT * FROM property_photos WHERE id = $1 AND agency_id = $2", [id, session.agencyId]);
  if (!photo) return;

  await query("UPDATE property_photos SET is_cover = false WHERE property_id = $1 AND agency_id = $2", [photo.property_id, session.agencyId]);
  await query("UPDATE property_photos SET is_cover = true WHERE id = $1", [id]);

  revalidatePath(`/dashboard/biens/${photo.property_id}`);
  revalidatePath("/dashboard/biens");
}

export async function reorderPropertyPhotos(formData: FormData) {
  const session = await requireAgency();
  const propertyId = Number(formData.get("property_id"));
  const orderedIds = String(formData.get("ordered_ids") || "")
    .split(",")
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n));

  for (let i = 0; i < orderedIds.length; i++) {
    await query("UPDATE property_photos SET position = $1 WHERE id = $2 AND property_id = $3 AND agency_id = $4", [
      i,
      orderedIds[i],
      propertyId,
      session.agencyId,
    ]);
  }
  revalidatePath(`/dashboard/biens/${propertyId}`);
}

export async function updatePropertyPhotoCategory(formData: FormData) {
  const session = await requireAgency();
  const id = Number(formData.get("id"));
  const category = String(formData.get("category") || "autre");
  await query("UPDATE property_photos SET category = $1 WHERE id = $2 AND agency_id = $3", [category, id, session.agencyId]);
  const photo = await queryOne<any>("SELECT property_id FROM property_photos WHERE id = $1", [id]);
  if (photo) revalidatePath(`/dashboard/biens/${photo.property_id}`);
}

export async function getPropertyPhotos(propertyId: number) {
  const session = await requireAgency();
  return query<any>(
    "SELECT * FROM property_photos WHERE property_id = $1 AND agency_id = $2 ORDER BY position ASC",
    [propertyId, session.agencyId]
  );
}

export async function getCoverPhotosForProperties(propertyIds: number[]) {
  if (propertyIds.length === 0) return {};
  const rows = await query<any>(
    `SELECT DISTINCT ON (property_id) property_id, url
     FROM property_photos
     WHERE property_id = ANY($1::int[])
     ORDER BY property_id, is_cover DESC, position ASC`,
    [propertyIds]
  );
  const map: Record<number, string> = {};
  for (const r of rows) map[r.property_id] = r.url;
  return map;
}
