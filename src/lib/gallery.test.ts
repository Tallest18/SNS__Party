import { describe, expect, it, vi } from 'vitest';
import type { AdminPhoto, PhotoUploadSignatures } from '@/types/api';
import { ApiError } from './api';
import { appendPhotos, chunk, fitWithin, photoCountText, stepPhoto } from './gallery';
import { uploadPhotos } from './photo-upload';

describe('gallery helpers', () => {
  it('goes round the album in both directions', () => {
    expect(stepPhoto(0, 1, 3)).toBe(1);
    expect(stepPhoto(2, 1, 3)).toBe(0);
    expect(stepPhoto(0, -1, 3)).toBe(2);
    expect(stepPhoto(0, 1, 0)).toBe(0);
  });

  it('never shows a photo twice when more are loaded', () => {
    expect(appendPhotos([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }])).toEqual([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
  });

  it('fits a photo inside the largest side without stretching or enlarging it', () => {
    expect(fitWithin(6000, 4000, 2400)).toEqual({ width: 2400, height: 1600 });
    expect(fitWithin(3000, 4000, 2400)).toEqual({ width: 1800, height: 2400 });
    expect(fitWithin(800, 600, 2400)).toEqual({ width: 800, height: 600 });
  });

  it('splits a list and counts photos in words', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(photoCountText(1)).toBe('1 photo');
    expect(photoCountText(1200)).toBe('1,200 photos');
  });
});

describe('uploadPhotos', () => {
  const photo = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });

  function fakes() {
    let made = 0;
    return {
      signatures: vi.fn((_event: string, count: number): Promise<PhotoUploadSignatures> =>
        Promise.resolve({
          uploadUrl: 'https://api.cloudinary.com/v1_1/sns/image/upload',
          apiKey: 'key',
          params: { timestamp: 1 },
          maxBytes: 100,
          maxSide: 2400,
          uploads: Array.from({ length: count }, () => ({ publicId: `p${++made}`, signature: 's' })),
        }),
      ),
      upload: vi.fn(() => Promise.resolve()),
      addPhotos: vi.fn((_event: string, photos: { publicId: string }[]) =>
        Promise.resolve(photos.map((p) => ({ id: p.publicId }) as AdminPhoto)),
      ),
      shrink: vi.fn((file: File): Promise<Blob> => Promise.resolve(file)),
    };
  }

  it('saves in batches, in the order the photos were chosen, and reports progress', async () => {
    const deps = fakes();
    const progress = vi.fn();
    const files = Array.from({ length: 14 }, (_, i) => photo(`${i}.jpg`));
    const result = await uploadPhotos('event', files, progress, deps);
    expect(deps.signatures.mock.calls.map(([, count]) => count)).toEqual([12, 2]);
    expect(deps.addPhotos).toHaveBeenCalledTimes(2);
    expect(result.photos.map((p) => p.id)).toEqual(Array.from({ length: 14 }, (_, i) => `p${i + 1}`));
    expect(result.failed).toEqual([]);
    expect(progress).toHaveBeenLastCalledWith({ done: 14, total: 14 });
  });

  it('keeps going when one photo fails, and names the ones that did', async () => {
    const deps = fakes();
    deps.upload
      .mockImplementationOnce(() => Promise.reject(new ApiError(400, 'UPLOAD_FAILED', 'Invalid image file')))
      .mockImplementation(() => Promise.resolve());
    const result = await uploadPhotos('event', [photo('broken.jpg'), photo('ok.jpg')], vi.fn(), deps);
    expect(result.failed).toEqual([{ name: 'broken.jpg', reason: 'Invalid image file' }]);
    expect(deps.addPhotos).toHaveBeenCalledWith('event', [{ publicId: 'p2' }]);
  });

  it('refuses other kinds of files and files that stay too big, without sending them', async () => {
    const deps = fakes();
    deps.shrink.mockImplementation(() => Promise.resolve(new Blob(['x'.repeat(101)])));
    const result = await uploadPhotos(
      'event',
      [photo('clip.mp4', 'video/mp4'), photo('huge.jpg')],
      vi.fn(),
      deps,
    );
    expect(result.failed.map((f) => f.reason)).toEqual(['Only JPG, PNG or WebP photos', 'Over 10 MB']);
    expect(deps.upload).not.toHaveBeenCalled();
    expect(deps.addPhotos).not.toHaveBeenCalled();
  });
});
