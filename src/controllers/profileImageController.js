import User from '../modules/v1/user/user.model.js';
import awsConfig from '../config/awsConfig.js';
import s3PresignedURLManager from '../utils/s3PresignedUrl.js';
import { v4 as uuidv4 } from 'uuid';
import { prepareUserForResponse } from '../utils/profileImageResolver.js';

class ProfileImageController {
  /**
   * Step 1: Get presigned URL for upload
   * Client uses this to upload directly to S3
   */
  async getUploadPresignedURL(req, res) {
    try {
      const userId = req.user?._id || req.user?.id;
      const { contentType } = req.body;

      // Validate content type
      if (!contentType || !contentType.startsWith('image/')) {
        return res.status(400).json({
          success: false,
          message: 'Invalid content type. Only images allowed.',
        });
      }

      // Generate S3 key with unique identifier
      const fileExtension = contentType.split('/')[1];
      const s3Key = `profile-images/${userId}/${uuidv4()}.${fileExtension}`;

      // Generate presigned upload URL (valid for 15 minutes)
      const uploadURL = await s3PresignedURLManager.generateUploadURL(
        s3Key,
        contentType,
        900 // 15 minutes
      );

      return res.status(200).json({
        success: true,
        uploadURL,
        s3Key,
        expiresIn: 900,
        message: 'Upload URL generated successfully',
      });
    } catch (error) {
      console.error('Error generating presigned URL:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to generate upload URL',
        error: error.message,
      });
    }
  }

  /**
   * Step 2: Confirm upload and save S3 key to database
   * Called after client successfully uploads to S3
   * Deletes old image if user had one previously
   */
  async confirmProfileImageUpload(req, res) {
    try {
      const userId = req.user?._id || req.user?.id;
      const { s3Key, contentType } = req.body;

      if (!s3Key) {
        return res.status(400).json({
          success: false,
          message: 'S3 key is required',
        });
      }

      // Get user to check if they have an old image
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      // Delete old S3 image if it exists and is different from new one
      if (user.profileImageS3Key && user.profileImageS3Key !== s3Key) {
        try {
          await awsConfig.deleteFile(user.profileImageS3Key);
          console.log(`Deleted old profile image: ${user.profileImageS3Key}`);
        } catch (deleteError) {
          console.error('Warning: Failed to delete old profile image:', deleteError.message);
          // Don't fail the upload if old deletion fails
        }
      }

      // Update user with new profile image S3 key
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          profileImageS3Key: s3Key,
          updatedAt: new Date(),
        },
        { new: true }
      );

      if (!updatedUser) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Profile image uploaded successfully',
        user: {
          _id: updatedUser._id,
          firstname: updatedUser.firstname,
          lastname: updatedUser.lastname,
          email: updatedUser.email,
          profileImageS3Key: updatedUser.profileImageS3Key,
        },
      });
    } catch (error) {
      console.error('Error confirming upload:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to confirm upload',
        error: error.message,
      });
    }
  }

  /**
   * Step 3: Get profile image presigned download URL
   * Returns a time-limited URL to view the image
   */
  async getProfileImageDownloadURL(req, res) {
    try {
      const { userId } = req.params;

      // Get user and their S3 key
      const user = await User.findById(userId);

      if (!user || !user.profileImageS3Key) {
        return res.status(404).json({
          success: false,
          message: 'User or profile image not found',
        });
      }

      // Generate presigned download URL (valid for 24 hours)
      const downloadURL = await s3PresignedURLManager.generateDownloadURL(
        user.profileImageS3Key,
        86400 // 24 hours
      );

      return res.status(200).json({
        success: true,
        downloadURL,
        s3Key: user.profileImageS3Key,
        expiresIn: 86400,
      });
    } catch (error) {
      console.error('Error generating download URL:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to generate download URL',
        error: error.message,
      });
    }
  }

  /**
   * Alternative: Direct upload (file sent to server and uploaded to S3)
   * Use this if client can't upload directly to S3
   * Deletes old image if user had one previously
   */
  async uploadProfileImageDirect(req, res) {
    try {
      const userId = req.user?._id || req.user?.id;

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file provided',
        });
      }

      const { buffer, mimetype, originalname } = req.file;

      // Validate image type
      if (!mimetype.startsWith('image/')) {
        return res.status(400).json({
          success: false,
          message: 'Only image files allowed',
        });
      }

      // Get user to check if they have an old image
      const user = await User.findById(userId);
      if (!user) {
        return res.status(400).json({
          success: false,
          message: 'User not found',
        });
      }

      // Optional: Compress image using sharp
      let processedBuffer = buffer;
      try {
        const sharp = (await import('sharp')).default;
        processedBuffer = await sharp(buffer)
          .resize(400, 400, {
            fit: 'cover',
            position: 'center',
          })
          .jpeg({ quality: 80 })
          .toBuffer();
      } catch (sharpError) {
        console.warn('Image processing skipped:', sharpError.message);
      }

      // Generate S3 key
      const fileExtension = originalname.split('.').pop();
      const s3Key = `profile-images/${userId}/${uuidv4()}.${fileExtension}`;

      // Upload to S3
      const uploadResult = await awsConfig.uploadFile(
        s3Key,
        processedBuffer,
        mimetype
      );

      // Delete old S3 image if it exists
      if (user.profileImageS3Key) {
        try {
          await awsConfig.deleteFile(user.profileImageS3Key);
          console.log(`Deleted old profile image: ${user.profileImageS3Key}`);
        } catch (deleteError) {
          console.error('Warning: Failed to delete old profile image:', deleteError.message);
          // Don't fail the upload if old deletion fails
        }
      }

      // Update user in database
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          profileImageS3Key: s3Key,
          updatedAt: new Date(),
        },
        { new: true }
      );

      // Prepare user response with resolved profileImageUrl
      const userForResponse = await prepareUserForResponse(updatedUser, s3PresignedURLManager, 3600);

      return res.status(200).json({
        success: true,
        message: 'Profile image uploaded successfully',
        user: {
          _id: userForResponse._id,
          firstname: userForResponse.firstname,
          lastname: userForResponse.lastname,
          email: userForResponse.email,
          profileImageUrl: userForResponse.profileImageUrl,
          // Do not expose profileImageS3Key to frontend
        },
        uploadResult,
      });
    } catch (error) {
      console.error('Direct upload error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to upload image',
        error: error.message,
      });
    }
  }

  /**
   * Delete profile image
   */
  async deleteProfileImage(req, res) {
    try {
      const userId = req.user?._id || req.user?.id;

      // Get user to find S3 key
      const user = await User.findById(userId);

      if (!user || !user.profileImageS3Key) {
        return res.status(404).json({
          success: false,
          message: 'Profile image not found',
        });
      }

      // Delete from S3
      await awsConfig.deleteFile(user.profileImageS3Key);

      // Update user to remove S3 key
      const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
          profileImageS3Key: null,
          updatedAt: new Date(),
        },
        { new: true }
      );

      // Prepare user response (will fall back to Google photo if available)
      const userForResponse = await prepareUserForResponse(updatedUser, s3PresignedURLManager, 3600);

      return res.status(200).json({
        success: true,
        message: 'Profile image deleted successfully',
        user: {
          _id: userForResponse._id,
          firstname: userForResponse.firstname,
          lastname: userForResponse.lastname,
          email: userForResponse.email,
          profileImageUrl: userForResponse.profileImageUrl,
          // Do not expose profileImageS3Key to frontend
        },
      });
    } catch (error) {
      console.error('Delete error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete profile image',
        error: error.message,
      });
    }
  }

  /**
   * Get user profile with image download URL
   */
  async getUserProfile(req, res) {
    try {
      const { userId } = req.params;

      const user = await User.findById(userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      // Prepare user response with resolved profileImageUrl
      const userForResponse = await prepareUserForResponse(user, s3PresignedURLManager, 3600);

      return res.status(200).json({
        success: true,
        user: {
          _id: userForResponse._id,
          firstname: userForResponse.firstname,
          lastname: userForResponse.lastname,
          email: userForResponse.email,
          username: userForResponse.username,
          bio: userForResponse.bio,
          profileImageUrl: userForResponse.profileImageUrl,
          // Do not expose profileImageS3Key to frontend
          role: userForResponse.role,
          createdAt: userForResponse.createdAt,
        },
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch profile',
        error: error.message,
      });
    }
  }

  /**
   * Update profile with image and other details
   */
  async updateProfile(req, res) {
    try {
      const userId = req.user?._id || req.user?.id;
      const { firstname, lastname, bio } = req.body;

      const updateData = {};

      if (firstname) updateData.firstname = firstname;
      if (lastname) updateData.lastname = lastname;
      if (bio) updateData.bio = bio;

      updateData.updatedAt = new Date();

      const updatedUser = await User.findByIdAndUpdate(userId, updateData, {
        new: true,
      });

      // Prepare user response with resolved profileImageUrl
      const userForResponse = await prepareUserForResponse(updatedUser, s3PresignedURLManager, 3600);

      return res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        user: {
          _id: userForResponse._id,
          firstname: userForResponse.firstname,
          lastname: userForResponse.lastname,
          email: userForResponse.email,
          bio: userForResponse.bio,
          profileImageUrl: userForResponse.profileImageUrl,
          // Do not expose profileImageS3Key to frontend
        },
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update profile',
        error: error.message,
      });
    }
  }
}

export default new ProfileImageController();
