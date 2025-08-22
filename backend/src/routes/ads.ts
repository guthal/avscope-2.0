import express from 'express';
import {
  getAds,
  trackImpression,
  trackAdClick,
  trackCompletion,
  createAd,
  getAdvertisements,
  getAdById,
  updateAd,
  pauseAdvertisement,
  resumeAdvertisement,
  getAdvertisementAnalytics,
  getBannerAdvertisements,
  getOverlayAdvertisements
} from '../controllers/adController';
import { authenticate, optionalAuth, authorize } from '../middleware/auth';
import { validateAdCreation, validateAdUpdate } from '../middleware/validation';

const router = express.Router();

// Public ad serving endpoints
router.get('/serve', optionalAuth, getAds);
router.get('/banner', optionalAuth, getBannerAdvertisements);
router.get('/overlay', optionalAuth, getOverlayAdvertisements);
router.get('/track/impression/:trackingId', trackImpression);
router.get('/track/click/:trackingId', trackAdClick);
router.post('/track/completion', trackCompletion);

// Advertiser/Admin endpoints
router.post(
  '/', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  validateAdCreation, 
  createAd
);

router.get(
  '/', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  getAdvertisements
);

router.get(
  '/:id', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  getAdById
);

router.put(
  '/:id', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  validateAdUpdate, 
  updateAd
);

router.post(
  '/:id/pause', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  pauseAdvertisement
);

router.post(
  '/:id/resume', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  resumeAdvertisement
);

router.get(
  '/:id/analytics', 
  authenticate, 
  authorize('admin', 'advertiser'), 
  getAdvertisementAnalytics
);

export default router;