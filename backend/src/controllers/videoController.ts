import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import Video from '../models/Video';
import Category from '../models/Category';
import { AuthRequest } from '../middleware/auth';
import { addVideoToQueue } from '../services/videoProcessing';
import { getPlaybackInfo } from '../services/vdoCipherService';
import { getVideoWithAds } from '../services/videoAdIntegration';
import { logger } from '../config/logger';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = '/tmp/uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req: any, file: Express.Multer.File, cb: any) => {
  const allowedTypes = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
  const fileExt = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(fileExt)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only video files are allowed.'), false);
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB
  },
});

export const uploadVideo = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({
        success: false,
        message: 'No video file provided'
      });
      return;
    }

    const { title, description, category, tags, visibility, monetization } = req.body;

    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      fs.unlinkSync(file.path);
      res.status(400).json({
        success: false,
        message: 'Invalid category'
      });
      return;
    }

    const video = new Video({
      title,
      description,
      category,
      tags: tags ? JSON.parse(tags) : [],
      visibility: visibility || 'public',
      monetization: monetization ? JSON.parse(monetization) : { type: 'free' },
      createdBy: user._id,
      thumbnail: '',
      videoUrl: '',
      duration: 0,
      fileSize: file.size,
      processingStatus: 'pending',
      status: 'processing',
    });

    await video.save();

    await addVideoToQueue({
      videoId: (video._id as any).toString(),
      filePath: file.path,
      originalName: file.originalname,
      userId: (user._id as any).toString(),
    });

    res.status(201).json({
      success: true,
      message: 'Video upload initiated',
      data: {
        videoId: video._id,
        status: 'processing'
      }
    });

    logger.info(`Video upload initiated by user ${user._id}: ${video._id}`);
  } catch (error) {
    logger.error('Video upload error:', error);
    
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getVideos = async (req: Request, res: Response) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status = 'published'
    } = req.query;

    const query: any = { status };
    
    if (category) {
      query.category = category;
    }
    
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search as string, 'i')] } }
      ];
    }

    const sort: any = {};
    sort[sortBy as string] = sortOrder === 'desc' ? -1 : 1;

    const videos = await Video.find(query)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('category', 'name slug')
      .sort(sort)
      .limit(Number(limit) * 1)
      .skip((Number(page) - 1) * Number(limit))
      .lean();

    const total = await Video.countDocuments(query);

    res.json({
      success: true,
      data: {
        videos,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    logger.error('Get videos error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getVideoById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { sessionId, deviceType } = req.query;
    const user = req.user;

    const video = await Video.findById(id)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('category', 'name slug');

    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    if (video.status !== 'published' && (!user || (video.createdBy as any)._id.toString() !== (user._id as any).toString())) {
      res.status(403).json({
        success: false,
        message: 'Access denied'
      });
      return;
    }

    if (video.monetization.type === 'subscription' && user && user.subscription.plan === 'free') {
      res.status(403).json({
        success: false,
        message: 'Subscription required to access this video'
      });
      return;
    }

    let playbackInfo = null;
    if (video.drm.enabled && video.drm.vdoCipherId) {
      try {
        playbackInfo = await getPlaybackInfo(
          video.drm.vdoCipherId,
          user ? (user._id as any).toString() : undefined
        );
      } catch (error) {
        logger.error('Error getting playback info:', error);
      }
    }

    // Get video with integrated ads
    const userCountry = user?.country || 
                       req.headers['cf-ipcountry'] as string || 
                       req.headers['x-country'] as string ||
                       'US';

    const videoWithAds = await getVideoWithAds(
      id,
      user?._id ? String(user._id) : undefined,
      sessionId as string,
      deviceType as string,
      userCountry
    );

    const responseVideo = {
      ...video.toObject(),
      playbackInfo,
      adBreaks: videoWithAds.adBreaks,
      hasAds: videoWithAds.hasAds,
      userCanSkipAds: videoWithAds.userCanSkipAds
    };

    res.json({
      success: true,
      data: { video: responseVideo }
    });
  } catch (error) {
    logger.error('Get video by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const updateVideo = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user;
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    if (video.createdBy.toString() !== (user._id as any).toString() && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const allowedUpdates = ['title', 'description', 'category', 'tags', 'visibility', 'monetization'];
    const updates = Object.keys(req.body);
    const isValidOperation = updates.every(update => allowedUpdates.includes(update));

    if (!isValidOperation) {
      return res.status(400).json({
        success: false,
        message: 'Invalid updates'
      });
    }

    updates.forEach(update => {
      (video as any)[update] = req.body[update];
    });

    await video.save();

    res.json({
      success: true,
      message: 'Video updated successfully',
      data: { video }
    });

    logger.info(`Video updated by user ${user._id}: ${video._id}`);
  } catch (error) {
    logger.error('Update video error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const deleteVideo = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user;
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    if (video.createdBy.toString() !== (user._id as any).toString() && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    video.status = 'deleted';
    await video.save();

    res.json({
      success: true,
      message: 'Video deleted successfully'
    });

    logger.info(`Video deleted by user ${user._id}: ${video._id}`);
  } catch (error) {
    logger.error('Delete video error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};