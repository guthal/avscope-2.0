import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import {
  getTargetedAds,
  trackClick,
  trackVideoComplete,
  getAdAnalytics,
  pauseAd,
  resumeAd,
  getUserDemographics
} from '../services/adService';
import { getBannerAds, getOverlayAds } from '../services/videoAdIntegration';
import Advertisement from '../models/Advertisement';
import { logger } from '../config/logger';

export const getAds = async (req: AuthRequest, res: Response) => {
  try {
    const { videoId, adType, sessionId, deviceType } = req.query;
    const user = req.user;

    if (!videoId || !adType || !sessionId) {
      res.status(400).json({
        success: false,
        message: 'videoId, adType, and sessionId are required'
      });
      return;
    }

    // Get user demographics if available
    let userDemographics = null;
    if (user) {
      userDemographics = await getUserDemographics((user._id as any).toString());
    }

    // Fallback to request headers/IP for country if no user data
    const userCountry = userDemographics?.country || 
                       req.headers['cf-ipcountry'] as string || 
                       req.headers['x-country'] as string ||
                       'US'; // Default fallback

    const adRequest = {
      userId: user ? (user._id as any).toString() : undefined,
      videoId: videoId as string,
      adType: adType as 'pre_roll' | 'mid_roll' | 'post_roll' | 'banner' | 'overlay',
      userCountry,
      userAge: userDemographics?.age || undefined,
      userInterests: userDemographics?.interests || [],
      deviceType: deviceType as string || 'web',
      sessionId: sessionId as string
    };

    const ads = await getTargetedAds(adRequest);

    res.json({
      success: true,
      data: {
        ads,
        targeting: {
          country: userCountry,
          age: userDemographics?.age || 'unknown',
          hasUserData: !!user
        }
      }
    });

    logger.info(`Served ${ads.length} ads for video ${videoId}, user: ${user?._id || 'anonymous'}`);
  } catch (error) {
    logger.error('Get ads error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const trackImpression = async (req: Request, res: Response) => {
  try {
    const { trackingId } = req.params;

    // The impression is already tracked when the ad is served
    // This endpoint can be used for additional tracking if needed
    
    res.status(200).json({
      success: true,
      message: 'Impression tracked'
    });

    logger.info(`Impression endpoint called for tracking: ${trackingId}`);
  } catch (error) {
    logger.error('Track impression error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const trackAdClick = async (req: Request, res: Response) => {
  try {
    const { trackingId } = req.params;

    const clickUrl = await trackClick(trackingId);

    // Redirect to the actual ad destination
    res.redirect(302, clickUrl);
  } catch (error) {
    logger.error('Track click error:', error);
    res.status(404).json({
      success: false,
      message: 'Tracking ID not found'
    });
  }
};

export const trackCompletion = async (req: Request, res: Response) => {
  try {
    const { trackingId } = req.body;
    const { watchTime } = req.body;

    if (!trackingId) {
      res.status(400).json({
        success: false,
        message: 'trackingId is required'
      });
      return;
    }

    await trackVideoComplete(trackingId, watchTime || 0);

    res.json({
      success: true,
      message: 'Video completion tracked'
    });
  } catch (error) {
    logger.error('Track completion error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Advertiser/Admin endpoints
export const createAd = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const {
      title,
      description,
      advertiser,
      adType,
      mediaUrl,
      clickUrl,
      duration,
      targeting,
      scheduling,
      budget
    } = req.body;

    const ad = new Advertisement({
      title,
      description,
      advertiser,
      adType,
      mediaUrl,
      clickUrl,
      duration,
      targeting: targeting || {},
      scheduling,
      budget,
      createdBy: user._id
    });

    await ad.save();

    res.status(201).json({
      success: true,
      message: 'Advertisement created successfully',
      data: { ad }
    });

    logger.info(`Advertisement created by user ${user._id}: ${ad._id}`);
  } catch (error) {
    logger.error('Create ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getAdvertisements = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const {
      page = 1,
      limit = 10,
      status,
      adType,
      advertiser
    } = req.query;

    const query: any = {};
    
    if (user.role === 'advertiser') {
      query.createdBy = user._id;
    }
    
    if (status) query.status = status;
    if (adType) query.adType = adType;
    if (advertiser) query.advertiser = { $regex: advertiser, $options: 'i' };

    const ads = await Advertisement.find(query)
      .populate('createdBy', 'username email')
      .sort({ createdAt: -1 })
      .limit(Number(limit) * 1)
      .skip((Number(page) - 1) * Number(limit));

    const total = await Advertisement.countDocuments(query);

    res.json({
      success: true,
      data: {
        ads,
        pagination: {
          current: Number(page),
          pages: Math.ceil(total / Number(limit)),
          total,
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    logger.error('Get advertisements error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getAdById = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { id } = req.params;
    
    const query: any = { _id: id };
    if (user.role === 'advertiser') {
      query.createdBy = user._id;
    }

    const ad = await Advertisement.findOne(query)
      .populate('createdBy', 'username email');

    if (!ad) {
      return res.status(404).json({
        success: false,
        message: 'Advertisement not found'
      });
    }

    res.json({
      success: true,
      data: { ad }
    });
  } catch (error) {
    logger.error('Get ad by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const updateAd = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { id } = req.params;
    
    const query: any = { _id: id };
    if (user.role === 'advertiser') {
      query.createdBy = user._id;
    }

    const ad = await Advertisement.findOne(query);
    if (!ad) {
      return res.status(404).json({
        success: false,
        message: 'Advertisement not found'
      });
    }

    const allowedUpdates = [
      'title', 'description', 'mediaUrl', 'clickUrl', 'duration',
      'targeting', 'scheduling', 'budget'
    ];
    
    const updates = Object.keys(req.body);
    const isValidOperation = updates.every(update => allowedUpdates.includes(update));

    if (!isValidOperation) {
      return res.status(400).json({
        success: false,
        message: 'Invalid updates'
      });
    }

    updates.forEach(update => {
      (ad as any)[update] = req.body[update];
    });

    await ad.save();

    res.json({
      success: true,
      message: 'Advertisement updated successfully',
      data: { ad }
    });

    logger.info(`Advertisement updated by user ${user._id}: ${ad._id}`);
  } catch (error) {
    logger.error('Update ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const pauseAdvertisement = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { id } = req.params;
    await pauseAd(id);

    res.json({
      success: true,
      message: 'Advertisement paused successfully'
    });
  } catch (error) {
    logger.error('Pause ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const resumeAdvertisement = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { id } = req.params;
    await resumeAd(id);

    res.json({
      success: true,
      message: 'Advertisement resumed successfully'
    });
  } catch (error) {
    logger.error('Resume ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getAdvertisementAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || !['admin', 'advertiser'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const analytics = await getAdAnalytics(
      id,
      startDate ? new Date(startDate as string) : undefined,
      endDate ? new Date(endDate as string) : undefined
    );

    res.json({
      success: true,
      data: { analytics }
    });
  } catch (error) {
    logger.error('Get ad analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getBannerAdvertisements = async (req: AuthRequest, res: Response) => {
  try {
    const { pageType, categoryId, sessionId } = req.query;
    const user = req.user;

    if (!pageType) {
      return res.status(400).json({
        success: false,
        message: 'pageType is required'
      });
    }

    const userCountry = user?.country || 
                       req.headers['cf-ipcountry'] as string || 
                       req.headers['x-country'] as string ||
                       'US';

    const bannerAds = await getBannerAds(
      pageType as 'home' | 'video' | 'category' | 'search',
      user ? (user._id as any).toString() : undefined,
      categoryId as string,
      sessionId as string,
      userCountry
    );

    res.json({
      success: true,
      data: bannerAds
    });

    logger.info(`Banner ads served for page ${pageType}, user: ${user?._id || 'anonymous'}`);
  } catch (error) {
    logger.error('Get banner ads error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getOverlayAdvertisements = async (req: AuthRequest, res: Response) => {
  try {
    const { videoId, sessionId } = req.query;
    const user = req.user;

    if (!videoId) {
      return res.status(400).json({
        success: false,
        message: 'videoId is required'
      });
    }

    const userCountry = user?.country || 
                       req.headers['cf-ipcountry'] as string || 
                       req.headers['x-country'] as string ||
                       'US';

    const overlayAds = await getOverlayAds(
      videoId as string,
      user ? (user._id as any).toString() : undefined,
      sessionId as string,
      userCountry
    );

    res.json({
      success: true,
      data: overlayAds
    });

    logger.info(`Overlay ads served for video ${videoId}, user: ${user?._id || 'anonymous'}`);
  } catch (error) {
    logger.error('Get overlay ads error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};