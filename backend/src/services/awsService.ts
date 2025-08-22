import AWS from 'aws-sdk';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { logger } from '../config/logger';

AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1',
});

const s3 = new AWS.S3();

export const uploadToS3 = async (filePath: string, key: string): Promise<string> => {
  try {
    const fileStream = fs.createReadStream(filePath);
    const bucket = process.env.AWS_S3_BUCKET;
    
    if (!bucket) {
      throw new Error('AWS_S3_BUCKET is not defined');
    }

    const uploadParams = {
      Bucket: bucket,
      Key: key,
      Body: fileStream,
      ContentType: getContentType(filePath),
      ACL: 'private',
    };

    const result = await s3.upload(uploadParams).promise();
    logger.info(`File uploaded to S3: ${result.Location}`);
    
    return result.Location;
  } catch (error) {
    logger.error('S3 upload error:', error);
    throw error;
  }
};

export const getSignedUrl = (key: string, expires: number = 3600): string => {
  const bucket = process.env.AWS_S3_BUCKET;
  
  if (!bucket) {
    throw new Error('AWS_S3_BUCKET is not defined');
  }

  return s3.getSignedUrl('getObject', {
    Bucket: bucket,
    Key: key,
    Expires: expires,
  });
};

export const deleteFromS3 = async (key: string): Promise<void> => {
  try {
    const bucket = process.env.AWS_S3_BUCKET;
    
    if (!bucket) {
      throw new Error('AWS_S3_BUCKET is not defined');
    }

    await s3.deleteObject({
      Bucket: bucket,
      Key: key,
    }).promise();
    
    logger.info(`File deleted from S3: ${key}`);
  } catch (error) {
    logger.error('S3 delete error:', error);
    throw error;
  }
};

export const generateThumbnail = async (videoPath: string, videoId: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const outputPath = path.join('/tmp', `${videoId}-thumbnail.jpg`);
    
    const ffmpeg = spawn('ffmpeg', [
      '-i', videoPath,
      '-ss', '00:00:10',
      '-vf', 'scale=1280:720',
      '-vframes', '1',
      '-f', 'image2',
      '-y',
      outputPath
    ]);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        logger.info(`Thumbnail generated: ${outputPath}`);
        resolve(outputPath);
      } else {
        logger.error(`FFmpeg process exited with code ${code}`);
        reject(new Error(`FFmpeg process failed with code ${code}`));
      }
    });

    ffmpeg.on('error', (error) => {
      logger.error('FFmpeg error:', error);
      reject(error);
    });
  });
};

export const getVideoMetadata = async (videoPath: string): Promise<any> => {
  return new Promise((resolve, reject) => {
    const ffprobe = spawn('ffprobe', [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      videoPath
    ]);

    let stdout = '';
    let stderr = '';

    ffprobe.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ffprobe.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ffprobe.on('close', (code) => {
      if (code === 0) {
        try {
          const metadata = JSON.parse(stdout);
          const videoStream = metadata.streams.find((stream: any) => stream.codec_type === 'video');
          const format = metadata.format;

          const result = {
            duration: parseFloat(format.duration),
            size: parseInt(format.size),
            bitrate: parseInt(format.bit_rate),
            resolution: videoStream ? `${videoStream.width}x${videoStream.height}` : 'unknown',
            fps: videoStream ? eval(videoStream.r_frame_rate) : 0,
            codec: videoStream ? videoStream.codec_name : 'unknown',
            aspectRatio: videoStream ? `${videoStream.display_aspect_ratio || 'unknown'}` : 'unknown',
          };

          logger.info('Video metadata extracted:', result);
          resolve(result);
        } catch (error) {
          logger.error('Error parsing metadata:', error);
          reject(error);
        }
      } else {
        logger.error(`FFprobe process exited with code ${code}:`, stderr);
        reject(new Error(`FFprobe process failed with code ${code}`));
      }
    });

    ffprobe.on('error', (error) => {
      logger.error('FFprobe error:', error);
      reject(error);
    });
  });
};

const getContentType = (filePath: string): string => {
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
};