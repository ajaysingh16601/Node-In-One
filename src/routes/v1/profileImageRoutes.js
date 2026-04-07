import express from 'express';
import profileImageController from '../../controllers/profileImageController.js';
import multer from 'multer';
import { authenticate } from '../../middlewares/authenticate.js';

const router = express.Router();

// Multer config for direct file upload
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files allowed'));
    }
  },
});

/**
 * Option 1: Presigned URL flow (recommended for browser/client uploads)
 * 1. GET presigned upload URL from backend
 * 2. Upload directly to S3 from browser
 * 3. Confirm upload to backend
 */
router.post(
  '/profile-image/upload-url',
  authenticate,
  profileImageController.getUploadPresignedURL
);

router.post(
  '/profile-image/confirm-upload',
  authenticate,
  profileImageController.confirmProfileImageUpload
);

/**
 * Option 2: Direct upload (file sent to server, then to S3)
 * Single endpoint that handles upload
 */
router.post(
  '/profile-image/upload',
  authenticate,
  upload.single('profileImage'),
  profileImageController.uploadProfileImageDirect
);

/**
 * Get presigned download URL for viewing image
 */
router.get(
  '/profile-image/download/:userId',
  authenticate,
  profileImageController.getProfileImageDownloadURL
);

/**
 * Delete profile image
 */
router.delete(
  '/profile-image',
  authenticate,
  profileImageController.deleteProfileImage
);

/**
 * Get user profile with image
 */
router.get('/profile/:userId', profileImageController.getUserProfile);

/**
 * Update user profile with optional image
 */
router.put(
  '/profile/update',
  authenticate,
  profileImageController.updateProfile
);

export default router;
