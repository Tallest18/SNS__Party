/**
 * Bulk photo upload for the host (Section 4.7). Each photo is made smaller in the browser first:
 * that saves most of the host's data, and redrawing the picture drops its EXIF/GPS details before
 * it leaves the phone. Then it goes straight to Cloudinary with a signature from our API, and the
 * API checks it with Cloudinary before it joins the album.
 */
import { api } from './api';
import { chunk, fitWithin, PHOTO_TYPES } from './gallery';
import { errorMessage } from './error-message';
import type { AdminPhoto } from '@/types/api';

/** Saved after every batch, so a lost connection never costs more than this many photos. */
const BATCH = 12;
/** Uploads at the same time: quick enough, and kind to a phone connection. */
const PARALLEL = 3;
const JPEG_QUALITY = 0.9;

/** A resized JPG without metadata. Falls back to the file itself when the browser can't draw it. */
export async function shrinkPhoto(file: File, maxSide: number): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) return file;
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY));
      return blob ?? file;
    } finally {
      bitmap.close();
    }
  } catch {
    // Cloudinary resizes it and removes the metadata anyway, before it is stored.
    return file;
  }
}

export interface UploadProgress {
  done: number;
  total: number;
}

export interface UploadResult {
  photos: AdminPhoto[];
  failed: { name: string; reason: string }[];
}

interface Deps {
  signatures: typeof api.admin.gallery.signatures;
  upload: typeof api.admin.gallery.upload;
  addPhotos: typeof api.admin.gallery.addPhotos;
  shrink: typeof shrinkPhoto;
}

const defaultDeps = (): Deps => ({
  signatures: api.admin.gallery.signatures,
  upload: api.admin.gallery.upload,
  addPhotos: api.admin.gallery.addPhotos,
  shrink: shrinkPhoto,
});

/** One photo failing (a bad file, a dropped connection) never stops the others. */
export async function uploadPhotos(
  eventId: string,
  files: File[],
  onProgress: (progress: UploadProgress) => void,
  deps: Deps = defaultDeps(),
): Promise<UploadResult> {
  const result: UploadResult = { photos: [], failed: [] };
  let done = 0;
  const step = () => onProgress({ done: ++done, total: files.length });

  const usable: File[] = [];
  for (const file of files) {
    if (PHOTO_TYPES.includes(file.type)) {
      usable.push(file);
    } else {
      result.failed.push({ name: file.name, reason: 'Only JPG, PNG or WebP photos' });
      step();
    }
  }

  for (const batch of chunk(usable, BATCH)) {
    const signed = await deps.signatures(eventId, batch.length);
    const uploaded: { index: number; publicId: string }[] = [];
    const queue = batch.map((file, index) => ({ file, index }));
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { file, index } = next;
        const slot = signed.uploads[index]!;
        try {
          const photo = await deps.shrink(file, signed.maxSide);
          if (photo.size > signed.maxBytes) throw new TypeError('too big');
          await deps.upload(photo, signed, slot);
          uploaded.push({ index, publicId: slot.publicId });
        } catch (error) {
          result.failed.push({
            name: file.name,
            reason:
              error instanceof TypeError && error.message === 'too big' ? 'Over 10 MB' : errorMessage(error),
          });
        }
        step();
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (uploaded.length > 0) {
      // In the order they were chosen, not the order they finished.
      uploaded.sort((a, b) => a.index - b.index);
      const photos = await deps.addPhotos(
        eventId,
        uploaded.map(({ publicId }) => ({ publicId })),
      );
      result.photos.push(...photos);
    }
  }
  return result;
}
