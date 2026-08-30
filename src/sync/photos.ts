import { requireSupabase } from './supabase';

/**
 * Progress photos, in Supabase Storage.
 *
 * They are deliberately outside the log. Everything in `PersistedState` is a few
 * kilobytes of numbers that sync as whole tables under a last-write-wins stamp;
 * a photo is a few hundred kilobytes of pixels that only ever has one author and
 * is read once, when the Progress screen opens. Giving it a row would make every
 * pull carry it.
 *
 * The bucket is private, so a photo is reachable only through a signed URL the
 * client mints for itself, and the policies in migration `0003_photos.sql` only
 * mint one for a path beginning with the caller's own user id.
 */

const BUCKET = 'photos';

/** The two frames the Progress screen shows. */
export type PhotoSlot = 'day-1' | 'latest';

/** The leading segment is what the storage policy checks. */
const pathOf = (userId: string, slot: PhotoSlot) => `${userId}/${slot}.jpg`;

/**
 * Lifetime of a display URL: long enough that a screen left open all day still
 * shows its photo, short enough that a copied link is not a permanent handle.
 */
const SIGNED_TTL_S = 8 * 60 * 60;

/** Longest edge we upload, in pixels, and how hard the JPEG is squeezed. */
const MAX_EDGE = 1600;
const QUALITY = 0.82;

/**
 * An empty slot, as opposed to a broken one.
 *
 * Matched narrowly on purpose: a bucket that does not exist — migration `0003`
 * not applied — answers "Bucket not found", and reading that as "no photo yet"
 * would show an empty frame for a deployment that cannot store photos at all.
 */
const isMissing = (e: { message?: string }): boolean => /object not found/i.test(e.message ?? '');

/**
 * Re-encodes a picked image as a bounded JPEG.
 *
 * A phone camera file is several megabytes of detail that a 180px frame throws
 * away anyway, and the upload happens on gym wifi. Bounding the long edge puts a
 * photo in the low hundreds of kilobytes without changing what it is for.
 */
export async function encodePhoto(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot resize images');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', QUALITY));
  if (!blob) throw new Error('That image could not be read');
  return blob;
}

/** A URL the `<img>` can use, or null when the slot is empty. */
export async function photoUrl(userId: string, slot: PhotoSlot): Promise<string | null> {
  const { data, error } = await requireSupabase()
    .storage.from(BUCKET)
    .createSignedUrl(pathOf(userId, slot), SIGNED_TTL_S);

  if (error) {
    if (isMissing(error)) return null;
    throw new Error(error.message);
  }
  return data?.signedUrl ?? null;
}

/** Writes the slot, replacing whatever was in it. */
export async function putPhoto(userId: string, slot: PhotoSlot, body: Blob): Promise<void> {
  const { error } = await requireSupabase()
    .storage.from(BUCKET)
    .upload(pathOf(userId, slot), body, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(error.message);
}

/** Empties the slot. Removing what is already gone is not a failure. */
export async function deletePhoto(userId: string, slot: PhotoSlot): Promise<void> {
  const { error } = await requireSupabase().storage.from(BUCKET).remove([pathOf(userId, slot)]);
  if (error && !isMissing(error)) throw new Error(error.message);
}
