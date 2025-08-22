import express from 'express';
import { 
  uploadVideo, 
  getVideos, 
  getVideoById, 
  updateVideo, 
  deleteVideo,
  upload 
} from '../controllers/videoController';
import { authenticate, optionalAuth, authorize } from '../middleware/auth';
import { uploadRateLimit } from '../middleware/rateLimiter';
import { validateVideoUpload } from '../middleware/validation';

const router = express.Router();

router.post(
  '/upload',
  authenticate,
  authorize('creator', 'admin'),
  uploadRateLimit,
  upload.single('video'),
  validateVideoUpload,
  uploadVideo
);

router.get('/', optionalAuth, getVideos);
router.get('/:id', optionalAuth, getVideoById);
router.put('/:id', authenticate, updateVideo);
router.delete('/:id', authenticate, deleteVideo);

export default router;