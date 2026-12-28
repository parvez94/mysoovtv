import Upload from '../models/Upload.js';
import User from '../models/User.js';
import Video from '../models/Video.js';

const DAY = 24 * 60 * 60 * 1000;

const publicIdsOf = (post) =>
  [post.videoUrl, ...(post.images || [])]
    .map((file) => file?.public_id)
    .filter(Boolean);

/**
 * Work out how much storage a user is really using, and save it.
 * Counts their own posts, plus files uploaded in the last day that are not in
 * a post yet. Films and purchased copies do not count.
 * @returns {Promise<number>} - Storage used in MB
 */
export const refreshStorageUsed = async (userId) => {
  const id = String(userId);
  const posts = await Video.find({
    userId: id,
    isFilm: { $ne: true },
    sourceFilmId: null,
  })
    .select('fileSize')
    .lean();

  const recentUploads = await Upload.find({
    userId: id,
    countedSizeMB: { $gt: 0 },
    createdAt: { $gt: new Date(Date.now() - DAY) },
  }).lean();
  const recentIds = recentUploads.map((upload) => upload.publicId);
  const usedIn = await Video.find({
    $or: [
      { 'videoUrl.public_id': { $in: recentIds } },
      { 'images.public_id': { $in: recentIds } },
    ],
  })
    .select('videoUrl images')
    .lean();
  const posted = new Set(usedIn.flatMap(publicIdsOf));

  const storageUsed =
    posts.reduce((sum, post) => sum + Math.max(0, post.fileSize || 0), 0) +
    recentUploads
      .filter((upload) => !posted.has(upload.publicId))
      .reduce((sum, upload) => sum + upload.countedSizeMB, 0);

  await User.updateOne({ _id: id }, { $set: { storageUsed } });
  return storageUsed;
};

/**
 * Size of a new post's files in MB, from what was measured at upload.
 * @returns {Promise<number|null>} - null if the files are not known uploads
 */
export const measuredPostSize = async (userId, post) => {
  const uploads = await Upload.find({
    userId: String(userId),
    publicId: { $in: publicIdsOf(post).filter((id) => typeof id === 'string') },
  }).lean();
  return uploads.length
    ? uploads.reduce((sum, upload) => sum + upload.countedSizeMB, 0)
    : null;
};
