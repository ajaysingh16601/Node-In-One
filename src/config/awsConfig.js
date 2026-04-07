import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListBucketsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import dotenv from 'dotenv';

dotenv.config();

class AWSConfig {
  constructor() {
    this.s3Client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    this.bucketName = process.env.AWS_S3_BUCKET_NAME || process.env.S3_BUCKET_NAME;
  }

  // Upload file to S3
  async uploadFile(key, fileBuffer, contentType = 'application/octet-stream') {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: fileBuffer,
        ContentType: contentType,
      });

      const response = await this.s3Client.send(command);
      return { success: true, key, etag: response.ETag };
    } catch (error) {
      console.error(`Error uploading file ${key} to S3:`, error);
      throw new Error(`Failed to upload file to S3: ${error.message}`);
    }
  }

  // Get file from S3
  async getFile(key) {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const response = await this.s3Client.send(command);
      
      // Convert stream to buffer
      const chunks = [];
      for await (const chunk of response.Body) {
        chunks.push(chunk);
      }
      
      return Buffer.concat(chunks);
    } catch (error) {
      console.error(`Error fetching file ${key} from S3:`, error);
      throw new Error(`Failed to retrieve file from S3: ${error.message}`);
    }
  }

  // Delete file from S3
  async deleteFile(key) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.s3Client.send(command);
      return { success: true, key };
    } catch (error) {
      console.error(`Error deleting file ${key} from S3:`, error);
      throw new Error(`Failed to delete file from S3: ${error.message}`);
    }
  }

  // Generate presigned upload URL
  async generatePresignedUploadURL(key, contentType, expiresIn = 3600) {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        ContentType: contentType,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn });
      return url;
    } catch (error) {
      console.error('Error generating presigned upload URL:', error);
      throw new Error(`Failed to generate presigned URL: ${error.message}`);
    }
  }

  // Generate presigned download URL
  async generatePresignedDownloadURL(key, expiresIn = 3600) {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn });
      return url;
    } catch (error) {
      console.error('Error generating presigned download URL:', error);
      throw new Error(`Failed to generate presigned download URL: ${error.message}`);
    }
  }

  // Health check for AWS S3 connection
  async healthCheck() {
    try {
      const command = new ListBucketsCommand({});
      await this.s3Client.send(command);
      return { status: 'healthy', message: 'AWS S3 connection successful' };
    } catch (error) {
      return { status: 'unhealthy', message: error.message };
    }
  }
}

// Create singleton instance
const awsConfig = new AWSConfig();

export default awsConfig;