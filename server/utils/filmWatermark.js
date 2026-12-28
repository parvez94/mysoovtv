import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Video from '../models/Video.js';
import { createWatermarkedVideoCopy } from './videoProcessor.js';
import { deleteFromLocal } from './localStorage.js';
import { publicIdFromUrl, recordUpload } from './uploads.js';

const UPLOADS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'uploads'
);

const pending = new Set();
// Films are done one at a time so the site stays responsive
let queue = Promise.resolve();

const localVideoPath = (film) => {
  const publicId = publicIdFromUrl(film.videoUrl?.url);
  const filePath = publicId && path.join(UPLOADS_DIR, publicId);
  return filePath?.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)
    ? filePath
    : null;
};

// True while a film stored on this server has no watermarked copy yet
export const isAwaitingWatermark = (film) =>
  film.mediaType === 'video' &&
  !film.watermarkedVideoUrl?.url &&
  !!localVideoPath(film);

const watermarkFilm = async (film) => {
  const videoPath = localVideoPath(film);
  if (!videoPath) return;

  const { fileName, url } = await createWatermarkedVideoCopy(
    videoPath,
    path.basename(videoPath)
  );
  const publicId = `videos/${fileName}`;
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:5100';

  const { matchedCount } = await Video.updateOne(
    { _id: film._id },
    {
      $set: {
        watermarkedVideoUrl: { url: `${backendUrl}${url}`, public_id: publicId },
      },
    }
  );
  if (!matchedCount) {
    // The film was deleted while we were working on it
    await deleteFromLocal(publicId);
    return;
  }
  await recordUpload(film.userId, publicId);
};

// Create the watermarked copy in the background
export const queueWatermark = (film) => {
  const id = String(film._id);
  if (pending.has(id) || !isAwaitingWatermark(film)) return;

  pending.add(id);
  queue = queue
    .then(() => watermarkFilm(film))
    .catch((error) =>
      console.error(`❌ Watermark failed for film ${id}:`, error.message)
    )
    .finally(() => pending.delete(id));
};

// Pick up films that were still waiting when the server last stopped
export const resumePendingWatermarks = async () => {
  const films = await Video.find({
    isFilm: true,
    mediaType: 'video',
    customerCode: { $ne: null },
    'videoUrl.public_id': { $exists: true },
    watermarkedVideoUrl: null,
  });
  films.forEach(queueWatermark);
};
