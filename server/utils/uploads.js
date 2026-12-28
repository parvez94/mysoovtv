import Upload from '../models/Upload.js';
import { deleteFromLocal } from './localStorage.js';

export const recordUpload = (userId, publicId, countedSizeMB = 0) =>
  Upload.create({ userId, publicId, countedSizeMB });

/**
 * Get the public ID ('videos/clip.mp4') from an upload URL or path
 * @returns {string|null} - null if it is not a file in the uploads folder
 */
export const publicIdFromUrl = (url) => {
  if (typeof url !== 'string') return null;
  try {
    const { pathname } = new URL(url, 'http://localhost');
    const match = decodeURIComponent(pathname).match(/^\/uploads\/(.+)$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

export const ownsUpload = async (userId, publicId) =>
  typeof publicId === 'string' &&
  !!(await Upload.exists({ publicId, userId: String(userId) }));

/**
 * Delete an uploaded file, but only if this user uploaded it
 * @returns {Promise<object|null>} - The upload record, or null if not theirs
 */
export const deleteOwnedUpload = async (userId, publicId) => {
  if (!userId || typeof publicId !== 'string') return null;

  const upload = await Upload.findOneAndDelete({
    publicId,
    userId: String(userId),
  });
  if (!upload) return null;

  await deleteFromLocal(publicId);
  if (publicId.startsWith('videos/')) {
    await deleteFromLocal(
      publicId.replace(/^videos\//, 'thumbnails/').replace(/\.[^/.]+$/, '.jpg')
    );
  }
  return upload;
};
