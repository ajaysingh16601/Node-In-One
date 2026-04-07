import awsConfig from '../config/awsConfig.js';

class S3PresignedURLManager {
  /**
   * Generate presigned URL for uploading file
   * @param {string} key - S3 object key/path
   * @param {string} contentType - MIME type (e.g., 'image/jpeg')
   * @param {number} expiresIn - Expiration time in seconds (default: 3600 = 1 hour)
   * @returns {Promise<string>} - Presigned URL
   */
  async generateUploadURL(key, contentType, expiresIn = 3600) {
    try {
      const url = await awsConfig.generatePresignedUploadURL(
        key,
        contentType,
        expiresIn
      );
      return url;
    } catch (error) {
      console.error('Error generating upload presigned URL:', error);
      throw error;
    }
  }

  /**
   * Generate presigned URL for downloading/viewing file
   * @param {string} key - S3 object key/path
   * @param {number} expiresIn - Expiration time in seconds (default: 3600 = 1 hour)
   * @returns {Promise<string>} - Presigned URL
   */
  async generateDownloadURL(key, expiresIn = 3600) {
    try {
      const url = await awsConfig.generatePresignedDownloadURL(key, expiresIn);
      return url;
    } catch (error) {
      console.error('Error generating download presigned URL:', error);
      throw error;
    }
  }

  /**
   * Generate both upload and download URLs
   * @param {string} key - S3 object key/path
   * @param {string} contentType - MIME type
   * @param {number} uploadExpiry - Upload URL expiration (seconds)
   * @param {number} downloadExpiry - Download URL expiration (seconds)
   * @returns {Promise<Object>} - { uploadURL, downloadURL }
   */
  async generateBothURLs(
    key,
    contentType,
    uploadExpiry = 3600,
    downloadExpiry = 86400
  ) {
    try {
      const [uploadURL, downloadURL] = await Promise.all([
        this.generateUploadURL(key, contentType, uploadExpiry),
        this.generateDownloadURL(key, downloadExpiry),
      ]);

      return {
        uploadURL,
        downloadURL,
        uploadExpiry,
        downloadExpiry,
      };
    } catch (error) {
      console.error('Error generating presigned URLs:', error);
      throw error;
    }
  }
}

export default new S3PresignedURLManager();
