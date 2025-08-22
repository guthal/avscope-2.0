import AWS from 'aws-sdk';
import fs from 'fs';
import path from 'path';
import { IStorageProvider } from '../../interfaces/IStorageProvider';
import { logger } from '../../config/logger';

export class AwsStorageProvider implements IStorageProvider {
  private s3: AWS.S3;
  private bucket: string;

  constructor(config: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    bucket: string;
  }) {
    this.bucket = config.bucket;
    
    AWS.config.update({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      region: config.region,
    });

    this.s3 = new AWS.S3();
    logger.info(`Initialized AWS S3 storage provider for bucket: ${this.bucket}`);
  }

  async uploadFile(filePath: string, key: string): Promise<string> {
    try {
      const fileStream = fs.createReadStream(filePath);
      
      const uploadParams = {
        Bucket: this.bucket,
        Key: key,
        Body: fileStream,
        ContentType: this.getContentType(filePath),
        ACL: 'private',
      };

      const result = await this.s3.upload(uploadParams).promise();
      logger.info(`File uploaded to S3: ${result.Location}`);
      
      return result.Location;
    } catch (error) {
      logger.error('S3 upload error:', error);
      throw error;
    }
  }

  getSignedUrl(key: string, expires: number = 3600): string {
    try {
      return this.s3.getSignedUrl('getObject', {
        Bucket: this.bucket,
        Key: key,
        Expires: expires,
      });
    } catch (error) {
      logger.error('S3 signed URL error:', error);
      throw error;
    }
  }

  async deleteFile(key: string): Promise<void> {
    try {
      await this.s3.deleteObject({
        Bucket: this.bucket,
        Key: key,
      }).promise();
      
      logger.info(`File deleted from S3: ${key}`);
    } catch (error) {
      logger.error('S3 delete error:', error);
      throw error;
    }
  }

  getProviderName(): string {
    return 'aws';
  }

  private getContentType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    const contentTypes: { [key: string]: string } = {
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
      '.avi': 'video/x-msvideo',
      '.mkv': 'video/x-matroska',
      '.webm': 'video/webm',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
    };
    
    return contentTypes[ext] || 'application/octet-stream';
  }
}