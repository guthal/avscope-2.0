import { spawn } from 'child_process';
import path from 'path';
import { StorageFactory } from './storage/StorageFactory';
import { VideoMetadata } from '../interfaces/IStorageProvider';
import { logger } from '../config/logger';

// Re-export storage methods with unified interface
export const uploadFile = async (filePath: string, key: string): Promise<string> => {
  const storageProvider = StorageFactory.getStorageProvider();
  return storageProvider.uploadFile(filePath, key);
};

export const getSignedUrl = (key: string, expires: number = 3600): string => {
  const storageProvider = StorageFactory.getStorageProvider();
  return storageProvider.getSignedUrl(key, expires);
};

export const deleteFile = async (key: string): Promise<void> => {
  const storageProvider = StorageFactory.getStorageProvider();
  return storageProvider.deleteFile(key);
};

export const getStorageProviderName = (): string => {
  const storageProvider = StorageFactory.getStorageProvider();
  return storageProvider.getProviderName();
};

// Keep video processing utilities here as they're provider-agnostic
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

export const getVideoMetadata = async (videoPath: string): Promise<VideoMetadata> => {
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

          const result: VideoMetadata = {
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

// Legacy exports for backward compatibility
export const uploadToS3 = uploadFile;
export const getSignedUrlFromS3 = getSignedUrl;
export const deleteFromS3 = deleteFile;