import mongoose from 'mongoose';

// Records who uploaded each file in server/uploads, so that only the
// uploader's own files can be deleted on their behalf
const UploadSchema = new mongoose.Schema(
  {
    // Path inside the uploads folder, e.g. 'videos/clip_123.mp4'
    publicId: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    // Size counted towards the user's storage limit (0 for films and avatars)
    countedSizeMB: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Upload', UploadSchema);
