import express from 'express';
import { 
  getPlans,
  subscribe,
  verifyPayment,
  getSubscription,
  cancelUserSubscription,
  resumeUserSubscription,
  updateUserPaymentMethod,
  getPortalUrl,
  stripeWebhook,
  razorpayWebhook
} from '../controllers/subscriptionController';
import { authenticate, optionalAuth } from '../middleware/auth';

const router = express.Router();

// Public routes
router.get('/plans', getPlans);

// Webhook routes (must be before express.json middleware)
router.post('/webhooks/stripe', express.raw({ type: 'application/json' }), stripeWebhook);
router.post('/webhooks/razorpay', express.raw({ type: 'application/json' }), razorpayWebhook);

// Protected routes
router.post('/subscribe', authenticate, subscribe);
router.post('/verify-payment', authenticate, verifyPayment);
router.get('/current', authenticate, getSubscription);
router.post('/cancel', authenticate, cancelUserSubscription);
router.post('/resume', authenticate, resumeUserSubscription);
router.post('/payment-method', authenticate, updateUserPaymentMethod);
router.post('/portal', authenticate, getPortalUrl);

export default router;