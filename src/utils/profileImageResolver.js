/**
 * Resolves the final profileImageUrl for a user based on priority:
 * 1. S3 uploaded image (via presigned URL from profileImageS3Key)
 * 2. Google profile photo (if no S3 image and user has googleId)
 * 3. null (no image)
 * 
 * @param {Object} user - User document from database
 * @param {Object} s3PresignedURLManager - S3 manager for generating presigned URLs
 * @param {number} expiresIn - Presigned URL expiration in seconds (default 3600)
 * @returns {Promise<string|null>} - Resolved image URL or null
 */
export async function resolveProfileImageUrl(user, s3PresignedURLManager, expiresIn = 3600) {
  // Priority 1: S3 uploaded image
  if (user.profileImageS3Key) {
    try {
      const profileImageUrl = await s3PresignedURLManager.generateDownloadURL(
        user.profileImageS3Key,
        expiresIn
      );
      return profileImageUrl;
    } catch (error) {
      console.error('Failed to generate presigned URL for S3 image:', error.message);
      // Fall through to next priority
    }
  }

  // Priority 2: Google profile photo (if user has googleId and Google photo exists)
  if (user.googleId && user.profileImageUrl) {
    // Only return stored Google photo as fallback
    return user.profileImageUrl;
  }

  // Priority 3: No image
  return null;
}

/**
 * Prepares a user object for API response by resolving the profileImageUrl
 * and ensuring no exposed S3 secrets.
 * 
 * @param {Object} user - User document
 * @param {Object} s3PresignedURLManager - S3 manager for generating presigned URLs
 * @param {number} expiresIn - Presigned URL expiration in seconds
 * @returns {Promise<Object>} - User object with resolved profileImageUrl
 */
export async function prepareUserForResponse(user, s3PresignedURLManager, expiresIn = 3600) {
  const userObj = user.toObject ? user.toObject() : { ...user };

  // Resolve the final image URL based on priority
  const profileImageUrl = await resolveProfileImageUrl(user, s3PresignedURLManager, expiresIn);
  userObj.profileImageUrl = profileImageUrl;

  // Do NOT expose profileImageS3Key to the frontend
  delete userObj.profileImageS3Key;

  return userObj;
}
