import axios from 'axios';
import fs from 'fs';
import FormData from 'form-data';
import { logger } from '../config/logger';

const VDOCIPHER_API_BASE = 'https://dev.vdocipher.com/api';

interface VdoCipherUploadOptions {
  title: string;
  tags?: string[];
  description?: string;
  folderId?: string;
}

interface VdoCipherResponse {
  id: string;
  title: string;
  status: string;
  length: number;
  playbackInfo: any;
}

export const uploadToVdoCipher = async (
  filePath: string, 
  options: VdoCipherUploadOptions
): Promise<VdoCipherResponse> => {
  try {
    const apiSecret = process.env.VDOCIPHER_API_SECRET;
    
    if (!apiSecret) {
      throw new Error('VDOCIPHER_API_SECRET is not defined');
    }

    const uploadData = await getUploadCredentials(options);
    logger.info('VdoCipher upload credentials obtained');

    const uploadResult = await uploadVideoFile(filePath, uploadData);
    logger.info('Video uploaded to VdoCipher:', uploadResult);

    const videoInfo = await getVideoInfo(uploadResult.videoId);
    logger.info('VdoCipher video info retrieved:', videoInfo);

    return {
      id: uploadResult.videoId,
      title: options.title,
      status: videoInfo.status,
      length: videoInfo.length,
      playbackInfo: videoInfo.playbackInfo,
    };
  } catch (error) {
    logger.error('VdoCipher upload error:', error);
    throw error;
  }
};

const getUploadCredentials = async (options: VdoCipherUploadOptions) => {
  const apiSecret = process.env.VDOCIPHER_API_SECRET;
  
  const response = await axios.post(
    `${VDOCIPHER_API_BASE}/videos`,
    {
      title: options.title,
      tags: options.tags || [],
      description: options.description || '',
      folderId: options.folderId,
    },
    {
      headers: {
        'Authorization': `Apisecret ${apiSecret}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return response.data;
};

const uploadVideoFile = async (filePath: string, uploadData: any) => {
  const formData = new FormData();
  
  Object.keys(uploadData.clientPayload).forEach(key => {
    formData.append(key, uploadData.clientPayload[key]);
  });
  
  formData.append('file', fs.createReadStream(filePath));

  const response = await axios.post(uploadData.uploadLink, formData, {
    headers: {
      ...formData.getHeaders(),
    },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  return {
    videoId: uploadData.videoId,
    response: response.data,
  };
};

export const getVideoInfo = async (videoId: string) => {
  const apiSecret = process.env.VDOCIPHER_API_SECRET;
  
  const response = await axios.get(
    `${VDOCIPHER_API_BASE}/videos/${videoId}`,
    {
      headers: {
        'Authorization': `Apisecret ${apiSecret}`,
      },
    }
  );

  return response.data;
};

export const getPlaybackInfo = async (videoId: string, userId?: string) => {
  try {
    const apiSecret = process.env.VDOCIPHER_API_SECRET;
    
    const response = await axios.post(
      `${VDOCIPHER_API_BASE}/videos/${videoId}/otp`,
      {
        licenseRules: {
          canPersist: true,
          canPreload: false,
          rentalDuration: 86400,
        },
        ...(userId && { annotate: `user:${userId}` }),
      },
      {
        headers: {
          'Authorization': `Apisecret ${apiSecret}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data;
  } catch (error) {
    logger.error('Error getting playback info:', error);
    throw error;
  }
};

export const deleteVideo = async (videoId: string) => {
  try {
    const apiSecret = process.env.VDOCIPHER_API_SECRET;
    
    await axios.delete(
      `${VDOCIPHER_API_BASE}/videos/${videoId}`,
      {
        headers: {
          'Authorization': `Apisecret ${apiSecret}`,
        },
      }
    );

    logger.info(`Video deleted from VdoCipher: ${videoId}`);
  } catch (error) {
    logger.error('Error deleting video from VdoCipher:', error);
    throw error;
  }
};

export const getVideoAnalytics = async (videoId: string, startDate?: string, endDate?: string) => {
  try {
    const apiSecret = process.env.VDOCIPHER_API_SECRET;
    
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    
    const response = await axios.get(
      `${VDOCIPHER_API_BASE}/videos/${videoId}/analytics?${params.toString()}`,
      {
        headers: {
          'Authorization': `Apisecret ${apiSecret}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    logger.error('Error getting video analytics from VdoCipher:', error);
    throw error;
  }
};