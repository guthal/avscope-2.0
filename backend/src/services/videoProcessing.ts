import Queue from 'bull';
import { redisClient } from '../config/redis';
import { logger } from '../config/logger';
import Video from '../models/Video';
import { uploadFile, generateThumbnail, getVideoMetadata } from './storageService';
import { uploadToVdoCipher } from './vdoCipherService';
import fs from 'fs';
import path from 'path';

const videoProcessingQueue = new Queue('video processing', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
});

interface VideoProcessingData {
  videoId: string;
  filePath: string;
  originalName: string;
  userId: string;
}

export const addVideoToQueue = async (data: VideoProcessingData) => {
  try {
    await videoProcessingQueue.add('process-video', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 10000,
      },
      removeOnComplete: 10,
      removeOnFail: 5,
    });
    
    logger.info(`Video ${data.videoId} added to processing queue`);
  } catch (error) {
    logger.error('Error adding video to queue:', error);
    throw error;
  }
};

videoProcessingQueue.process('process-video', async (job) => {
  const { videoId, filePath, originalName, userId } = job.data as VideoProcessingData;
  
  try {
    logger.info(`Processing video ${videoId}`);
    
    await Video.findByIdAndUpdate(videoId, {
      processingStatus: 'processing',
    });

    job.progress(10);

    const metadata = await getVideoMetadata(filePath);
    logger.info(`Video metadata extracted for ${videoId}:`, metadata);

    job.progress(25);

    const thumbnailPath = await generateThumbnail(filePath, videoId);
    logger.info(`Thumbnail generated for ${videoId}`);

    job.progress(40);

    const videoS3Key = `videos/${userId}/${videoId}/original.mp4`;
    const videoUrl = await uploadFile(filePath, videoS3Key);
    logger.info(`Video uploaded to storage for ${videoId}`);

    job.progress(60);

    const thumbnailS3Key = `thumbnails/${userId}/${videoId}/thumbnail.jpg`;
    const thumbnailUrl = await uploadFile(thumbnailPath, thumbnailS3Key);
    logger.info(`Thumbnail uploaded to storage for ${videoId}`);

    job.progress(80);

    const vdoCipherData = await uploadToVdoCipher(filePath, {
      title: originalName,
      tags: [videoId],
    });
    logger.info(`Video uploaded to VdoCipher for ${videoId}`);

    job.progress(90);

    await Video.findByIdAndUpdate(videoId, {
      videoUrl,
      thumbnail: thumbnailUrl,
      duration: metadata.duration,
      fileSize: metadata.size,
      metadata: {
        resolution: metadata.resolution,
        fps: metadata.fps,
        codec: metadata.codec,
        bitrate: metadata.bitrate,
        aspectRatio: metadata.aspectRatio,
      },
      drm: {
        enabled: true,
        vdoCipherId: vdoCipherData.id,
        playbackInfo: vdoCipherData.playbackInfo,
      },
      processingStatus: 'completed',
      status: 'published',
      uploadProgress: 100,
    });

    fs.unlinkSync(filePath);
    fs.unlinkSync(thumbnailPath);

    job.progress(100);
    
    logger.info(`Video processing completed for ${videoId}`);
    
    return { success: true, videoId };
  } catch (error) {
    logger.error(`Video processing failed for ${videoId}:`, error);
    
    await Video.findByIdAndUpdate(videoId, {
      processingStatus: 'failed',
    });
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    throw error;
  }
});

videoProcessingQueue.on('completed', (job, result) => {
  logger.info(`Video processing job ${job.id} completed:`, result);
});

videoProcessingQueue.on('failed', (job, err) => {
  logger.error(`Video processing job ${job?.id} failed:`, err);
});

videoProcessingQueue.on('stalled', (job) => {
  logger.warn(`Video processing job ${job.id} stalled`);
});

export { videoProcessingQueue };