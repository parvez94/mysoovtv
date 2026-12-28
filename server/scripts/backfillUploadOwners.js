/**
 * Record who owns files that were uploaded before ownership was tracked.
 * Without this, those files stay on disk when their post is deleted.
 *
 * Safe to run more than once: node scripts/backfillUploadOwners.js
 */
import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import Upload from '../models/Upload.js';
import Video from '../models/Video.js';
import HappyTeamContent from '../models/HappyTeamContent.js';
import { publicIdFromUrl } from '../utils/uploads.js';

dotenv.config();

try {
  await mongoose.connect(process.env.MONGO_URL);

  // Oldest first, so the original post wins over any later copy of it
  const content = await HappyTeamContent.find().sort({ createdAt: 1 }).lean();
  const videos = await Video.find({ sourceFilmId: null })
    .sort({ createdAt: 1 })
    .lean();
  let added = 0;

  const claim = async (userId, url) => {
    const publicId = publicIdFromUrl(url);
    if (!userId || !publicId) return;
    const result = await Upload.updateOne(
      { publicId },
      { $setOnInsert: { publicId, userId: String(userId) } },
      { upsert: true }
    );
    added += result.upsertedCount;
  };

  for (const item of content) await claim(item.userId, item.fileUrl);
  for (const video of videos) {
    // Gallery posts point at the gallery's images, which belong to the admin
    if (video.filmDirectoryId && !video.isFilm) continue;
    for (const file of [video.videoUrl, ...(video.images || [])]) {
      if (file?.public_id) await claim(video.userId, file.url);
    }
  }

  console.log(`✅ Recorded the owner of ${added} existing file(s)`);
  await mongoose.disconnect();
} catch (error) {
  console.error('❌ Error:', error.message);
  process.exit(1);
}
