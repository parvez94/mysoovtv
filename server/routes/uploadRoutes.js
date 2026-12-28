import * as dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { verifyToken } from '../utils/verifyToken.js';
import User from '../models/User.js';
import Settings from '../models/Settings.js';
import { getTotalStorageLimit } from '../config/pricingPlans.js';
import {
  uploadToYouTube,
  isYouTubeConfigured,
} from '../utils/youtubeUploader.js';
import { uploadToLocal } from '../utils/localStorage.js';
import { recordUpload, deleteOwnedUpload } from '../utils/uploads.js';
import { refreshStorageUsed } from '../utils/storageUsage.js';

dotenv.config();

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure multer for large file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const tempDir = path.join(__dirname, '..', 'tmp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'upload-' + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 1000 * 1024 * 1024, // 1000MB max
  },
  fileFilter: (req, file, cb) => {
    // Accept video, image, and audio files
    if (
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('audio/')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only video, image, and audio files are allowed'));
    }
  },
});

// Handle preflight requests for upload endpoint
// Note: CORS is handled globally in index.js, but keep this for backward compatibility
router.options('/upload', (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://mysoov.tv',
    'https://www.mysoov.tv',
    'http://localhost:5173',
    'http://localhost:3000',
  ];

  if (allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Cookie'
  );
  res.header('Access-Control-Allow-Credentials', 'true');
  res.status(200).end();
});

router.post(
  '/upload',
  verifyToken,
  (req, res, next) => {
    // Accept either 'video' or 'image' field
    upload.fields([
      { name: 'video', maxCount: 1 },
      { name: 'image', maxCount: 1 },
    ])(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res
              .status(400)
              .json({ msg: 'File size exceeds 1000MB limit' });
          }
          return res.status(400).json({ msg: `Upload error: ${err.message}` });
        }
        return res.status(500).json({ msg: err.message || 'Upload failed' });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      // Handle both 'video' and 'image' field names
      const file = req.files?.video?.[0] || req.files?.image?.[0];

      if (!file) return res.status(400).json({ msg: 'No file was uploaded.' });

      // Get user's upload limit based on subscription
      const user = await User.findById(req.user.id);
      if (!user) {
        removeTmp(file.path);
        return res.status(404).json({ msg: 'User not found' });
      }

      // Determine if it's a video or image based on mimetype
      const isVideo = file.mimetype.startsWith('video/');

      // Films and site images (logo, frontpage) don't count toward an admin's
      // profile storage
      const isFilmUpload =
        req.user.role === 'admin' &&
        (req.body.isFilm === 'true' || req.body.isSiteAsset === 'true');

      // Get storage settings
      let settings = await Settings.findOne();
      if (!settings) {
        settings = await Settings.create({
          storageProvider: 'local',
          localStorageConfig: { enabled: true },
          youtubeConfig: { enabled: false },
        });
      }

      let provider = settings.storageProvider || 'local';

      const fileSizeMB = file.size / (1024 * 1024);

      // Only check storage limits for non-film uploads
      if (!isFilmUpload) {
        const totalStorageLimit = getTotalStorageLimit(user);
        const storageUsed = await refreshStorageUsed(user._id);
        const availableStorage = totalStorageLimit - storageUsed;

        if (fileSizeMB > availableStorage) {
          removeTmp(file.path);
          return res.status(403).json({
            msg: `Not enough storage. File size: ${fileSizeMB.toFixed(
              2
            )}MB, Available: ${availableStorage.toFixed(2)}MB`,
            exceedsLimit: true,
            fileSize: fileSizeMB.toFixed(2),
            storageUsed: storageUsed.toFixed(2),
            totalStorageLimit: totalStorageLimit,
            availableStorage: availableStorage.toFixed(2),
            currentPlan: user.subscription?.plan || 'free',
          });
        }
      }

      let result;

      // For videos, use the configured provider
      if (isVideo && provider === 'youtube' && isYouTubeConfigured()) {
        try {
          // Upload to YouTube
          const youtubeResult = await uploadToYouTube(file.path, {
            title: req.body.title || `Video by ${user.username}`,
            description: req.body.description || 'Uploaded via Mysoov.TV',
            tags: ['mysoov', user.username],
            privacyStatus: settings.youtubeConfig?.defaultPrivacy || 'unlisted',
          });

          result = {
            public_id: youtubeResult.videoId,
            url: youtubeResult.embedUrl, // Use embed URL for iframe
            provider: 'youtube',
            videoId: youtubeResult.videoId,
            thumbnailUrl: youtubeResult.thumbnailUrl,
          };
        } catch (youtubeError) {
          provider = 'local';
        }
      }

      // Upload to local storage (default or fallback)
      if (!result) {
        const localResult = await uploadToLocal(file.path, {
          folder: isVideo ? 'videos' : 'images',
          originalName: file.originalname,
        });

        result = {
          public_id: localResult.public_id,
          url: localResult.url,
          provider: 'local',
        };

        if (localResult.thumbnailUrl) {
          result.thumbnailUrl = localResult.thumbnailUrl;
        }

        await recordUpload(
          req.user.id,
          result.public_id,
          isFilmUpload ? 0 : fileSizeMB
        );
      }

      // Clean up temporary file
      removeTmp(file.path);

      // Only increment storageUsed for non-film uploads
      if (!isFilmUpload) {
        await User.findByIdAndUpdate(req.user.id, {
          $inc: { storageUsed: fileSizeMB },
        });
      }

      res.json({ ...result, fileSize: fileSizeMB });
    } catch (err) {
      // Clean up file on error
      const file = req.files?.video?.[0] || req.files?.image?.[0];
      if (file?.path) {
        removeTmp(file.path);
      }
      return res
        .status(500)
        .json({ msg: err.message || 'Internal server error' });
    }
  }
);

// Handle preflight requests for image upload endpoint
// Note: CORS is handled globally in index.js, but keep this for backward compatibility
router.options('/upload/image', (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://mysoov.tv',
    'https://www.mysoov.tv',
    'http://localhost:5173',
    'http://localhost:3000',
  ];

  if (allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Cookie'
  );
  res.header('Access-Control-Allow-Credentials', 'true');
  res.status(200).end();
});

// Upload profile image
router.post(
  '/upload/image',
  verifyToken,
  (req, res, next) => {
    upload.single('image')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ msg: 'File size exceeds limit' });
          }
          return res.status(400).json({ msg: `Upload error: ${err.message}` });
        }
        return res.status(500).json({ msg: err.message || 'Upload failed' });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file)
        return res.status(400).json({ msg: 'No file was uploaded.' });

      const file = req.file;

      // ~5MB limit for avatars
      if (file.size > 5 * 1024 * 1024) {
        removeTmp(file.path);
        return res.status(400).json({ msg: 'Image too large (max 5MB)' });
      }

      const localResult = await uploadToLocal(file.path, {
        folder: 'avatars',
        originalName: file.originalname,
      });
      const result = { public_id: localResult.public_id, url: localResult.url };
      await recordUpload(req.user.id, result.public_id);

      removeTmp(file.path);

      return res.json(result);
    } catch (err) {
      if (req.file?.path) {
        removeTmp(req.file.path);
      }
      return res
        .status(500)
        .json({ msg: err.message || 'Internal server error' });
    }
  }
);

// Upload multiple images
router.post(
  '/upload/images',
  verifyToken,
  (req, res, next) => {
    upload.array('images', 10)(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res
              .status(400)
              .json({ msg: 'One or more files exceed size limit' });
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({ msg: 'Too many files (max 10)' });
          }
          return res.status(400).json({ msg: `Upload error: ${err.message}` });
        }
        return res.status(500).json({ msg: err.message || 'Upload failed' });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ msg: 'No files were uploaded.' });
      }

      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }

      const fileArray = req.files;

      const totalStorageLimit = getTotalStorageLimit(user);
      const storageUsed = await refreshStorageUsed(user._id);
      const totalFileSizeMB = fileArray.reduce(
        (sum, file) => sum + file.size / (1024 * 1024),
        0
      );
      const availableStorage = totalStorageLimit - storageUsed;

      if (totalFileSizeMB > availableStorage) {
        fileArray.forEach((f) => removeTmp(f.path));
        return res.status(403).json({
          msg: `Not enough storage. Total size: ${totalFileSizeMB.toFixed(
            2
          )}MB, Available: ${availableStorage.toFixed(2)}MB`,
          exceedsLimit: true,
          fileSize: totalFileSizeMB.toFixed(2),
          storageUsed: storageUsed.toFixed(2),
          totalStorageLimit: totalStorageLimit,
          availableStorage: availableStorage.toFixed(2),
          currentPlan: user.subscription?.plan || 'free',
        });
      }

      const results = await Promise.all(
        fileArray.map((file) =>
          uploadToLocal(file.path, {
            folder: 'images',
            originalName: file.originalname,
          })
        )
      );

      // Format results with file sizes
      const uploadedImages = results.map((result, index) => ({
        public_id: result.public_id,
        url: result.url,
        provider: 'local',
        fileSize: fileArray[index].size / (1024 * 1024),
      }));
      await Promise.all(
        uploadedImages.map((image) =>
          recordUpload(req.user.id, image.public_id, image.fileSize)
        )
      );

      // Clean up temporary files
      fileArray.forEach((file) => removeTmp(file.path));

      await User.findByIdAndUpdate(req.user.id, {
        $inc: { storageUsed: totalFileSizeMB },
      });

      res.json({ images: uploadedImages, totalSize: totalFileSizeMB });
    } catch (err) {
      // Clean up files on error
      if (req.files) {
        req.files.forEach((file) => removeTmp(file.path));
      }
      return res
        .status(500)
        .json({ msg: err.message || 'Internal server error' });
    }
  }
);

const removeTmp = (path) => {
  if (!path) return;
  fs.unlink(path, (err) => {
    // Silent error handling - unlink errors should not break the request lifecycle
  });
};

// Delete uploaded file (when user cancels)
router.delete('/upload', verifyToken, async (req, res) => {
  try {
    const { publicId, provider } = req.body;

    if (typeof publicId !== 'string' || !publicId) {
      return res.status(400).json({ msg: 'Missing publicId' });
    }

    if (provider === 'youtube') {
      // YouTube videos cannot be deleted via API easily
      // Would require separate implementation
      return res.status(200).json({
        msg: 'YouTube videos cannot be automatically deleted',
        deleted: false,
      });
    }

    // Only the user's own uploads can be deleted
    const upload = await deleteOwnedUpload(req.user.id, publicId);
    const deleted = !!upload;

    // Give back the storage that was counted when the file was uploaded
    if (upload?.countedSizeMB) {
      await User.findByIdAndUpdate(req.user.id, {
        $inc: { storageUsed: -upload.countedSizeMB },
      });
    }

    res.json({
      success: true,
      deleted,
      msg: deleted
        ? 'File deleted successfully'
        : 'File not found or already deleted',
    });
  } catch (err) {
    console.error('Error deleting upload:', err);
    return res.status(500).json({
      msg: 'Failed to delete file',
      error: err.message,
    });
  }
});

// Audio upload endpoint for background music
router.post(
  '/upload/audio',
  verifyToken,
  (req, res, next) => {
    upload.single('audio')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res
              .status(400)
              .json({ msg: 'Audio file size exceeds limit' });
          }
        }
        return res.status(400).json({ msg: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ msg: 'No audio file uploaded' });
      }

      // Audio files are kept in temp directory and will be used during video processing
      const audioPath = req.file.path;
      
      res.json({
        success: true,
        path: audioPath,
        filename: req.file.filename,
        msg: 'Audio file uploaded successfully'
      });
    } catch (err) {
      console.error('Error uploading audio:', err);
      return res.status(500).json({
        msg: 'Failed to upload audio file',
        error: err.message,
      });
    }
  }
);

export default router;
