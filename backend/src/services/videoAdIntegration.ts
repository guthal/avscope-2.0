import { getTargetedAds, getUserDemographics } from './adService';
import Video from '../models/Video';
import User from '../models/User';
import { logger } from '../config/logger';

export interface VideoAdBreak {
  position: 'pre_roll' | 'mid_roll' | 'post_roll';
  timeOffset?: number; // For mid-roll ads, time in seconds
  ads: any[];
}

export interface VideoPlaybackResponse {
  video: any;
  adBreaks: VideoAdBreak[];
  hasAds: boolean;
  userCanSkipAds: boolean;
}

export const getVideoWithAds = async (
  videoId: string,
  userId?: string,
  sessionId?: string,
  deviceType?: string,
  userCountry?: string
): Promise<VideoPlaybackResponse> => {
  try {
    // Get video details
    const video = await Video.findById(videoId)
      .populate('createdBy', 'username firstName lastName avatar')
      .populate('category', 'name slug');

    if (!video) {
      throw new Error('Video not found');
    }

    // Check if user has ad-free subscription
    let hasAdFreeSubscription = false;
    let userDemographics = null;

    if (userId) {
      const user = await User.findById(userId);
      if (user) {
        hasAdFreeSubscription = ['basic', 'premium'].includes(user.subscription.plan);
        userDemographics = await getUserDemographics(userId);
      }
    }

    // Determine if video should have ads
    const shouldShowAds = !hasAdFreeSubscription && 
                         (video.monetization.type === 'ad-supported' || 
                          video.monetization.type === 'free');

    if (!shouldShowAds) {
      return {
        video,
        adBreaks: [],
        hasAds: false,
        userCanSkipAds: false
      };
    }

    // Generate session ID if not provided
    const adSessionId = sessionId || `session_${Date.now()}_${Math.random()}`;

    // Get ads for different positions
    const adBreaks: VideoAdBreak[] = [];

    // Pre-roll ads
    const preRollAds = await getTargetedAds({
      userId,
      videoId,
      adType: 'pre_roll',
      userCountry: userDemographics?.country || userCountry,
      userAge: userDemographics?.age ?? undefined,
      userInterests: userDemographics?.interests || [],
      deviceType: deviceType || 'web',
      sessionId: adSessionId
    });

    if (preRollAds.length > 0) {
      adBreaks.push({
        position: 'pre_roll',
        ads: preRollAds
      });
    }

    // Mid-roll ads (for videos longer than 5 minutes)
    if (video.duration > 300) {
      const midRollPositions = getMidRollPositions(video.duration);
      
      for (const position of midRollPositions) {
        const midRollAds = await getTargetedAds({
          userId,
          videoId,
          adType: 'mid_roll',
          userCountry: userDemographics?.country || userCountry,
          userAge: userDemographics?.age ?? undefined,
          userInterests: userDemographics?.interests || [],
          deviceType: deviceType || 'web',
          sessionId: adSessionId
        });

        if (midRollAds.length > 0) {
          adBreaks.push({
            position: 'mid_roll',
            timeOffset: position,
            ads: midRollAds
          });
        }
      }
    }

    // Post-roll ads
    const postRollAds = await getTargetedAds({
      userId,
      videoId,
      adType: 'post_roll',
      userCountry: userDemographics?.country || userCountry,
      userAge: userDemographics?.age ?? undefined,
      userInterests: userDemographics?.interests || [],
      deviceType: deviceType || 'web',
      sessionId: adSessionId
    });

    if (postRollAds.length > 0) {
      adBreaks.push({
        position: 'post_roll',
        ads: postRollAds
      });
    }

    // Determine if user can skip ads
    const userCanSkipAds = hasAdFreeSubscription || 
                          (userId && userDemographics?.subscriptionPlan !== 'free') || false;

    logger.info(`Video ${videoId} prepared with ${adBreaks.length} ad breaks for user ${userId || 'anonymous'}`);

    return {
      video,
      adBreaks,
      hasAds: adBreaks.length > 0,
      userCanSkipAds
    };

  } catch (error) {
    logger.error('Error getting video with ads:', error);
    throw error;
  }
};

const getMidRollPositions = (videoDuration: number): number[] => {
  const positions: number[] = [];
  const minInterval = 300; // Minimum 5 minutes between ads
  const maxAds = 3; // Maximum mid-roll ads per video
  
  // Calculate optimal positions
  const segments = Math.min(Math.floor(videoDuration / minInterval), maxAds);
  
  for (let i = 1; i <= segments; i++) {
    const position = Math.floor((videoDuration / (segments + 1)) * i);
    positions.push(position);
  }
  
  return positions;
};

export const getBannerAds = async (
  pageType: 'home' | 'video' | 'category' | 'search',
  userId?: string,
  categoryId?: string,
  sessionId?: string,
  userCountry?: string
) => {
  try {
    let userDemographics = null;
    if (userId) {
      userDemographics = await getUserDemographics(userId);
    }

    const adSessionId = sessionId || `banner_${Date.now()}_${Math.random()}`;

    const bannerAds = await getTargetedAds({
      userId,
      videoId: 'banner_placeholder', // Banner ads don't need specific video
      adType: 'banner',
      userCountry: userDemographics?.country || userCountry,
      userAge: userDemographics?.age ?? undefined,
      userInterests: userDemographics?.interests || [],
      deviceType: 'web',
      sessionId: adSessionId
    });

    return {
      ads: bannerAds,
      pageType,
      placement: 'banner'
    };
  } catch (error) {
    logger.error('Error getting banner ads:', error);
    return { ads: [], pageType, placement: 'banner' };
  }
};

export const getOverlayAds = async (
  videoId: string,
  userId?: string,
  sessionId?: string,
  userCountry?: string
) => {
  try {
    let userDemographics = null;
    if (userId) {
      userDemographics = await getUserDemographics(userId);
    }

    const adSessionId = sessionId || `overlay_${Date.now()}_${Math.random()}`;

    const overlayAds = await getTargetedAds({
      userId,
      videoId,
      adType: 'overlay',
      userCountry: userDemographics?.country || userCountry,
      userAge: userDemographics?.age ?? undefined,
      userInterests: userDemographics?.interests || [],
      deviceType: 'web',
      sessionId: adSessionId
    });

    return {
      ads: overlayAds,
      placement: 'overlay',
      displayDuration: 10000, // 10 seconds
      position: 'bottom-right'
    };
  } catch (error) {
    logger.error('Error getting overlay ads:', error);
    return { ads: [], placement: 'overlay' };
  }
};