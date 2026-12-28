import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { fileURLToPath } from 'url';
import Video from '../models/Video.js';
import { createError } from '../utils/error.js';
import { uploadToLocal } from '../utils/localStorage.js';
import { recordUpload } from '../utils/uploads.js';

// Films are sent in parts, several at a time, and each part is written straight
// to its place in the file. A failed part is retried without starting over.
const TMP_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'tmp'
);
const CHUNK_SIZE = 16 * 1024 * 1024;
const GB = 1024 ** 3;
const VIDEO_EXTENSIONS =
  /\.(mp4|m4v|mov|mkv|webm|avi|wmv|flv|mpe?g|3gp|ts|mts|m2ts|ogv)$/i;

const uploads = new Map();

const findUpload = (req) => {
  const upload = uploads.get(req.params.uploadId);
  if (!upload || upload.userId !== req.user.id) {
    throw createError(404, 'Upload not found. Please start the upload again.');
  }
  return upload;
};

export const startFilmUpload = async (req, res, next) => {
  try {
    const { fileName, size, customerCode } = req.body;

    if (typeof fileName !== 'string' || !VIDEO_EXTENSIONS.test(fileName)) {
      return next(createError(400, 'Please choose a video file'));
    }
    if (!Number.isSafeInteger(size) || size <= 0) {
      return next(createError(400, 'The file is empty'));
    }

    // Find out now, not after a long upload
    const code = String(customerCode || '').trim().toUpperCase();
    if (code && (await Video.exists({ customerCode: code }))) {
      return next(createError(400, 'Customer code already exists'));
    }

    // Room for the film, its watermarked copy, and 1 GB to spare
    const disk = await fs.promises.statfs(TMP_DIR);
    const freeSpace = disk.bavail * disk.bsize;
    if (size * 2 + GB > freeSpace) {
      return next(
        createError(
          400,
          `Not enough space on the server (${(freeSpace / GB).toFixed(1)} GB free)`
        )
      );
    }

    // Forget uploads whose file has been cleaned up
    for (const [id, upload] of uploads) {
      if (!fs.existsSync(upload.path)) uploads.delete(id);
    }

    const uploadId = crypto.randomUUID();
    const filePath = path.join(TMP_DIR, `film-${uploadId}`);
    await fs.promises.writeFile(filePath, '');
    uploads.set(uploadId, {
      userId: req.user.id,
      path: filePath,
      fileName,
      size,
      parts: Math.ceil(size / CHUNK_SIZE),
      received: new Set(),
    });

    res.status(201).json({ uploadId, chunkSize: CHUNK_SIZE });
  } catch (error) {
    next(error);
  }
};

export const uploadFilmPart = async (req, res, next) => {
  try {
    const upload = findUpload(req);
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0 || index >= upload.parts) {
      return next(createError(400, 'Invalid part'));
    }

    const start = index * CHUNK_SIZE;
    const expected = Math.min(CHUNK_SIZE, upload.size - start);
    let received = 0;

    await pipeline(
      req,
      async function* (source) {
        for await (const data of source) {
          received += data.length;
          if (received > expected) throw createError(400, 'Part is too large');
          yield data;
        }
      },
      fs.createWriteStream(upload.path, { flags: 'r+', start })
    );
    if (received !== expected) {
      return next(createError(400, 'Part is incomplete'));
    }

    upload.received.add(index);
    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const finishFilmUpload = async (req, res, next) => {
  try {
    const upload = findUpload(req);
    if (upload.received.size !== upload.parts) {
      return next(createError(400, 'Some parts of the film are missing'));
    }
    uploads.delete(req.params.uploadId);

    const result = await uploadToLocal(upload.path, {
      folder: 'videos',
      originalName: upload.fileName,
    });
    await recordUpload(req.user.id, result.public_id);

    res.status(200).json({
      url: result.url,
      public_id: result.public_id,
      provider: 'local',
      thumbnailUrl: result.thumbnailUrl,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelFilmUpload = async (req, res, next) => {
  try {
    const upload = findUpload(req);
    uploads.delete(req.params.uploadId);
    await fs.promises.rm(upload.path, { force: true });
    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};
