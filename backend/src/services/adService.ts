import Advertisement from '../models/Advertisement';
import { VideoAnalytics } from '../models/Analytics';
import Video from '../models/Video';
import User from '../models/User';
import { logger } from '../config/logger';
import mongoose from 'mongoose';

export interface AdTargeting {
  countries?: string[];
  ageGroups?: string[];
  interests?: string[];
  categories?: string[];
  subscriptionPlans?: string[];
}

export interface AdRequest {
  userId?: string;
  videoId: string;
  adType: 'pre_roll' | 'mid_roll' | 'post_roll' | 'banner' | 'overlay';
  userCountry?: string;
  userAge?: number;
  userInterests?: string[];
  deviceType?: string;
  sessionId: string;
}

export interface AdResponse {
  ad: any;
  trackingId: string;
  impressionUrl: string;
  clickUrl: string;
}

export const getTargetedAds = async (request: AdRequest): Promise<AdResponse[]> => {
  try {
    const { userId, videoId, adType, userCountry, userAge, userInterests, sessionId } = request;

    // Check if user has ad-free subscription
    if (userId) {
      const user = await User.findById(userId);
      if (user && ['basic', 'premium'].includes(user.subscription.plan)) {
        logger.info(`Ad-free user ${userId} requested ads - skipping`);
        return [];
      }
    }

    // Get video category for targeting
    const video = await Video.findById(videoId).populate('category');
    if (!video) {
      logger.error(`Video not found: ${videoId}`);
      return [];
    }

    // Build targeting query
    const now = new Date();
    const query: any = {
      adType,
      status: 'active',
      isActive: true,
      'scheduling.startDate': { $lte: now },
      'scheduling.endDate': { $gte: now },
      'budget.spent': { $lt: '$budget.totalBudget' }
    };

    // Build targeting filters with fallbacks for missing data
    const targetingConditions = [];

    // Country targeting - always try to match if available
    if (userCountry) {
      targetingConditions.push({
        $or: [
          { 'targeting.countries': { $in: [userCountry] } },
          { 'targeting.countries': { $size: 0 } }, // No country targeting = global
          { 'targeting.countries': { $exists: false } }
        ]
      });
    } else {
      // If no country info, only show ads with no country targeting
      targetingConditions.push({
        $or: [
          { 'targeting.countries': { $size: 0 } },
          { 'targeting.countries': { $exists: false } }
        ]
      });
    }

    // Age targeting - handle missing age gracefully
    if (userAge) {
      const ageGroup = getAgeGroup(userAge);
      targetingConditions.push({
        $or: [
          { 'targeting.ageGroups': { $in: [ageGroup] } },
          { 'targeting.ageGroups': { $size: 0 } }, // No age targeting = all ages
          { 'targeting.ageGroups': { $exists: false } }
        ]
      });
    } else {
      // If no age info, only show ads with no age targeting or broad targeting
      targetingConditions.push({
        $or: [
          { 'targeting.ageGroups': { $size: 0 } },
          { 'targeting.ageGroups': { $exists: false } },
          { 'targeting.ageGroups': { $in: ['18-24', '25-34', '35-44'] } } // Broad adult targeting
        ]
      });
    }

    // Interest targeting - optional matching
    if (userInterests && userInterests.length > 0) {
      targetingConditions.push({
        $or: [
          { 'targeting.interests': { $in: userInterests } },
          { 'targeting.interests': { $size: 0 } },
          { 'targeting.interests': { $exists: false } }
        ]
      });
    } else {
      // If no interests, show ads with no interest targeting
      targetingConditions.push({
        $or: [
          { 'targeting.interests': { $size: 0 } },
          { 'targeting.interests': { $exists: false } }
        ]
      });
    }

    // Category targeting - match video category
    if (video.category) {
      targetingConditions.push({
        $or: [
          { 'targeting.categories': { $in: [(video.category as any)._id] } },
          { 'targeting.categories': { $size: 0 } },
          { 'targeting.categories': { $exists: false } }
        ]
      });
    }

    // Apply all targeting conditions
    if (targetingConditions.length > 0) {
      query.$and = targetingConditions;
    }

    // Get eligible ads with budget and frequency caps
    const ads = await Advertisement.find(query)
      .sort({ 
        'budget.bidAmount': -1, // Higher bid gets priority
        'analytics.ctr': -1     // Better performing ads get priority
      })
      .limit(10); // Get more ads to filter through

    // Apply frequency capping and daily budget checks
    const eligibleAds = [];
    for (const ad of ads) {
      if (await checkFrequencyCap((ad._id as any).toString(), userId, sessionId) &&
          await checkDailyBudget((ad._id as any).toString())) {
        eligibleAds.push(ad);
      }
    }

    // Select ads based on bid and performance
    const selectedAds = selectAds(eligibleAds, adType);

    // Track impressions and return response
    const adResponses = await Promise.all(
      selectedAds.map(async (ad) => {
        const trackingId = await trackImpression((ad._id as any).toString(), userId, videoId, sessionId);
        
        return {
          ad: {
            id: ad._id,
            title: ad.title,
            mediaUrl: ad.mediaUrl,
            duration: ad.duration,
            adType: ad.adType,
            advertiser: ad.advertiser
          },
          trackingId,
          impressionUrl: `${process.env.API_BASE_URL || 'http://localhost:5000'}/api/ads/track/impression/${trackingId}`,
          clickUrl: `${process.env.API_BASE_URL || 'http://localhost:5000'}/api/ads/track/click/${trackingId}`
        };
      })
    );

    logger.info(`Served ${adResponses.length} ads for video ${videoId}, type ${adType}, user age: ${userAge || 'unknown'}`);
    return adResponses;
  } catch (error) {
    logger.error('Error getting targeted ads:', error);
    return [];
  }
};

const getAgeGroup = (age: number): string => {
  if (age < 18) return '13-17';
  if (age < 25) return '18-24';
  if (age < 35) return '25-34';
  if (age < 45) return '35-44';
  if (age < 55) return '45-54';
  if (age < 65) return '55-64';
  return '65+';
};

const calculateUserAge = (dateOfBirth: Date): number | null => {
  if (!dateOfBirth) return null;
  
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age > 0 ? age : null;
};

const checkFrequencyCap = async (adId: string, userId?: string, sessionId?: string): Promise<boolean> => {
  try {
    // Check if user/session has seen this ad too many times today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const query: any = {
      'metadata.adId': adId,
      event: 'ad_impression',
      timestamp: { $gte: today }
    };

    if (userId) {
      query.userId = userId;
    } else if (sessionId) {
      query.sessionId = sessionId;
    } else {
      return true; // No user or session info, allow ad
    }

    const impressionCount = await VideoAnalytics.countDocuments(query);

    // Frequency cap: max 5 times per day per user/session (increased for missing data scenarios)
    return impressionCount < 5;
  } catch (error) {
    logger.error('Error checking frequency cap:', error);
    return true; // Allow ad on error
  }
};

const checkDailyBudget = async (adId: string): Promise<boolean> => {
  try {
    const ad = await Advertisement.findById(adId);
    if (!ad) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calculate today's spend based on impressions
    const todayImpressions = await VideoAnalytics.countDocuments({
      'metadata.adId': adId,
      event: 'ad_impression',
      timestamp: { $gte: today }
    });

    let spentToday = 0;
    if (ad.budget.bidType === 'cpm') {
      spentToday = (todayImpressions / 1000) * ad.budget.bidAmount;
    } else if (ad.budget.bidType === 'cpc') {
      const clicks = await VideoAnalytics.countDocuments({
        'metadata.adId': adId,
        event: 'ad_click',
        timestamp: { $gte: today }
      });
      spentToday = clicks * ad.budget.bidAmount;
    }

    return spentToday < ad.budget.dailyBudget;
  } catch (error) {
    logger.error('Error checking daily budget:', error);
    return true; // Allow ad on error
  }
};

const selectAds = (ads: any[], adType: string): any[] => {
  // For video ads (pre/mid/post roll), select 1 ad
  if (['pre_roll', 'mid_roll', 'post_roll'].includes(adType)) {
    return ads.slice(0, 1);
  }
  
  // For banner/overlay ads, can show multiple
  return ads.slice(0, 2);
};

const trackImpression = async (adId: string, userId?: string, videoId?: string, sessionId?: string): Promise<string> => {
  try {
    const trackingId = new mongoose.Types.ObjectId().toString();
    
    // Record impression in analytics
    const analyticsData = new VideoAnalytics({
      videoId: videoId ? new mongoose.Types.ObjectId(videoId) : undefined,
      userId: userId ? new mongoose.Types.ObjectId(userId) : undefined,
      sessionId: sessionId || trackingId,
      event: 'ad_impression',
      metadata: {
        adId,
        trackingId,
        timestamp: new Date()
      } as any
    });

    await analyticsData.save();

    // Update ad analytics
    await Advertisement.findByIdAndUpdate(adId, {
      $inc: { 'analytics.impressions': 1 }
    });

    logger.info(`Ad impression tracked: ${adId}, tracking: ${trackingId}`);
    return trackingId;
  } catch (error) {
    logger.error('Error tracking impression:', error);
    throw error;
  }
};

export const trackClick = async (trackingId: string): Promise<string> => {
  try {
    // Find the impression record
    const impression = await VideoAnalytics.findOne({
      'metadata.trackingId': trackingId,
      event: 'ad_impression'
    });

    if (!impression) {
      throw new Error('Impression not found');
    }

    const adId = (impression.metadata as any).adId;

    // Record click in analytics
    const clickData = new VideoAnalytics({
      videoId: impression.videoId,
      userId: impression.userId,
      sessionId: impression.sessionId,
      event: 'ad_click',
      metadata: {
        adId,
        trackingId,
        originalImpressionId: impression._id,
        timestamp: new Date()
      }
    });

    await clickData.save();

    // Update ad analytics
    const ad = await Advertisement.findByIdAndUpdate(adId, {
      $inc: { 'analytics.clicks': 1 }
    });

    if (ad) {
      // Calculate and update CTR
      const ctr = ad.analytics.impressions > 0 ? (ad.analytics.clicks + 1) / ad.analytics.impressions : 0;
      await Advertisement.findByIdAndUpdate(adId, {
        $set: { 'analytics.ctr': ctr },
        $inc: { 'analytics.spent': ad.budget.bidAmount }
      });
    }

    // Get the actual click URL
    const adDoc = await Advertisement.findById(adId);
    const clickUrl = adDoc?.clickUrl || '#';

    logger.info(`Ad click tracked: ${adId}, tracking: ${trackingId}`);
    return clickUrl;
  } catch (error) {
    logger.error('Error tracking click:', error);
    throw error;
  }
};

export const trackVideoComplete = async (trackingId: string, watchTime: number): Promise<void> => {
  try {
    // Find the impression record
    const impression = await VideoAnalytics.findOne({
      'metadata.trackingId': trackingId,
      event: 'ad_impression'
    });

    if (!impression) {
      throw new Error('Impression not found');
    }

    const adId = (impression.metadata as any).adId;

    // Record completion
    const completionData = new VideoAnalytics({
      videoId: impression.videoId,
      userId: impression.userId,
      sessionId: impression.sessionId,
      event: 'ad_complete',
      metadata: {
        adId,
        trackingId,
        watchTime,
        originalImpressionId: impression._id,
        timestamp: new Date()
      }
    });

    await completionData.save();

    // Update ad analytics
    await Advertisement.findByIdAndUpdate(adId, {
      $inc: { 'analytics.completions': 1 }
    });

    logger.info(`Ad completion tracked: ${adId}, tracking: ${trackingId}, watchTime: ${watchTime}s`);
  } catch (error) {
    logger.error('Error tracking video complete:', error);
    throw error;
  }
};

export const getAdAnalytics = async (adId: string, startDate?: Date, endDate?: Date) => {
  try {
    const ad = await Advertisement.findById(adId);
    if (!ad) {
      throw new Error('Advertisement not found');
    }

    const dateFilter: any = {};
    if (startDate) dateFilter.$gte = startDate;
    if (endDate) dateFilter.$lte = endDate;

    const analyticsQuery: any = { 'metadata.adId': adId };
    if (Object.keys(dateFilter).length > 0) {
      analyticsQuery.timestamp = dateFilter;
    }

    // Get detailed analytics
    const analytics = await VideoAnalytics.aggregate([
      { $match: analyticsQuery },
      {
        $group: {
          _id: '$event',
          count: { $sum: 1 },
          uniqueUsers: { $addToSet: '$userId' }
        }
      }
    ]);

    // Calculate performance metrics
    const impressions = analytics.find(a => a._id === 'ad_impression')?.count || 0;
    const clicks = analytics.find(a => a._id === 'ad_click')?.count || 0;
    const completions = analytics.find(a => a._id === 'ad_complete')?.count || 0;

    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const completionRate = impressions > 0 ? (completions / impressions) * 100 : 0;

    return {
      ad: {
        id: ad._id,
        title: ad.title,
        advertiser: ad.advertiser,
        status: ad.status
      },
      metrics: {
        impressions,
        clicks,
        completions,
        ctr: Math.round(ctr * 100) / 100,
        completionRate: Math.round(completionRate * 100) / 100,
        spent: ad.analytics.spent || 0,
        remainingBudget: ad.budget.totalBudget - (ad.analytics.spent || 0)
      },
      timeline: analytics
    };
  } catch (error) {
    logger.error('Error getting ad analytics:', error);
    throw error;
  }
};

export const pauseAd = async (adId: string): Promise<void> => {
  await Advertisement.findByIdAndUpdate(adId, {
    status: 'paused',
    isActive: false
  });
  logger.info(`Ad paused: ${adId}`);
};

export const resumeAd = async (adId: string): Promise<void> => {
  await Advertisement.findByIdAndUpdate(adId, {
    status: 'active',
    isActive: true
  });
  logger.info(`Ad resumed: ${adId}`);
};

// Helper function to get user demographics for ad targeting
export const getUserDemographics = async (userId: string) => {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    const demographics = {
      country: user.country,
      age: user.dateOfBirth ? calculateUserAge(user.dateOfBirth) : null,
      interests: [], // Could be derived from watch history
      subscriptionPlan: user.subscription.plan
    };

    return demographics;
  } catch (error) {
    logger.error('Error getting user demographics:', error);
    return null;
  }
};