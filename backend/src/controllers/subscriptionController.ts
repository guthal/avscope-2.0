import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { 
  getPaymentGateway,
  getSubscriptionPlans,
  createSubscription as createGatewaySubscription,
  cancelSubscription as cancelGatewaySubscription,
  resumeSubscription as resumeGatewaySubscription,
  updatePaymentMethod as updateGatewayPaymentMethod,
  getCustomerPortalUrl as getGatewayPortalUrl,
  handleWebhook as handleGatewayWebhook
} from '../services/paymentGateway';
import { verifyPayment as verifyRazorpayPayment } from '../services/razorpayService';
import Subscription from '../models/Subscription';
import { logger } from '../config/logger';

export const getPlans = async (req: Request, res: Response) => {
  try {
    const { country = 'US' } = req.query;
    const gateway = getPaymentGateway(country as string);
    const plans = getSubscriptionPlans(gateway);

    const formattedPlans = Object.entries(plans).map(([key, plan]) => ({
      id: key,
      name: plan.name,
      price: plan.price,
      currency: plan.currency,
      interval: plan.interval,
      features: plan.features,
    }));

    res.json({
      success: true,
      data: { 
        plans: formattedPlans,
        gateway,
        country: country as string
      }
    });
  } catch (error) {
    logger.error('Get plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const subscribe = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const { plan, paymentMethodId, country } = req.body;
    const userCountry = country || user.country || 'US';
    const gateway = getPaymentGateway(userCountry);

    if (!['basic', 'premium'].includes(plan)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subscription plan'
      });
    }

    const existingSubscription = await Subscription.findOne({ userId: user._id });
    if (existingSubscription && existingSubscription.status === 'active') {
      return res.status(400).json({
        success: false,
        message: 'User already has an active subscription'
      });
    }

    const subscription = await createGatewaySubscription(
      gateway,
      (user._id as any).toString(),
      plan,
      paymentMethodId
    );

    // Update the subscription record with payment gateway info
    await Subscription.findOneAndUpdate(
      { userId: user._id },
      { paymentGateway: gateway }
    );

    res.status(201).json({
      success: true,
      message: 'Subscription created successfully',
      data: { 
        subscription,
        gateway,
        ...(gateway === 'razorpay' && { 
          razorpayKeyId: process.env.RAZORPAY_KEY_ID 
        })
      }
    });

    logger.info(`User ${user._id} subscribed to ${plan} plan using ${gateway}`);
  } catch (error) {
    logger.error('Subscribe error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
};

export const verifyPayment = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const { orderId, paymentId, signature, gateway } = req.body;

    if (gateway === 'razorpay') {
      const verification = await verifyRazorpayPayment(orderId, paymentId, signature);
      
      if (verification.verified) {
        // Update subscription status
        await Subscription.findOneAndUpdate(
          { userId: user._id },
          { status: 'active' }
        );

        await user.updateOne({
          'subscription.status': 'active'
        });

        res.json({
          success: true,
          message: 'Payment verified successfully'
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Payment verification failed'
        });
      }
    } else {
      // Stripe payments are verified via webhooks
      res.json({
        success: true,
        message: 'Payment processed successfully'
      });
    }
  } catch (error) {
    logger.error('Payment verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Payment verification failed'
    });
  }
};

export const getSubscription = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const subscription = await Subscription.findOne({ userId: user._id });
    const gateway = getPaymentGateway(user.country || 'US');

    if (!subscription) {
      const freePlans = getSubscriptionPlans(gateway);
      return res.json({
        success: true,
        data: {
          subscription: {
            plan: 'free',
            status: 'active',
            features: freePlans.free.features,
            gateway
          }
        }
      });
    }

    res.json({
      success: true,
      data: { 
        subscription: {
          ...subscription.toObject(),
          gateway: subscription.paymentGateway || gateway
        }
      }
    });
  } catch (error) {
    logger.error('Get subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const cancelUserSubscription = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const subscription = await Subscription.findOne({ userId: user._id });
    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No subscription found'
      });
    }

    const gateway = subscription.paymentGateway || getPaymentGateway(user.country || 'US');
    const result = await cancelGatewaySubscription(gateway, String(user._id));

    res.json({
      success: true,
      message: 'Subscription cancelled successfully',
      data: { subscription: result }
    });

    logger.info(`User ${user._id} cancelled subscription using ${gateway}`);
  } catch (error) {
    logger.error('Cancel subscription error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
};

export const resumeUserSubscription = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const subscription = await Subscription.findOne({ userId: user._id });
    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No subscription found'
      });
    }

    const gateway = subscription.paymentGateway || getPaymentGateway(user.country || 'US');
    const result = await resumeGatewaySubscription(gateway, String(user._id));

    res.json({
      success: true,
      message: 'Subscription resumed successfully',
      data: { subscription: result }
    });

    logger.info(`User ${user._id} resumed subscription using ${gateway}`);
  } catch (error) {
    logger.error('Resume subscription error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
};

export const updateUserPaymentMethod = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const { paymentMethodId } = req.body;

    if (!paymentMethodId) {
      return res.status(400).json({
        success: false,
        message: 'Payment method ID required'
      });
    }

    const subscription = await Subscription.findOne({ userId: user._id });
    const gateway = subscription?.paymentGateway || getPaymentGateway(user.country || 'US');

    await updateGatewayPaymentMethod(gateway, String(user._id), paymentMethodId);

    res.json({
      success: true,
      message: 'Payment method updated successfully'
    });

    logger.info(`User ${user._id} updated payment method using ${gateway}`);
  } catch (error) {
    logger.error('Update payment method error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
};

export const getPortalUrl = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const { returnUrl } = req.body;
    const defaultReturnUrl = `${process.env.CORS_ORIGIN}/account/subscription`;

    const subscription = await Subscription.findOne({ userId: user._id });
    const gateway = subscription?.paymentGateway || getPaymentGateway(user.country || 'US');

    const portalUrl = await getGatewayPortalUrl(
      gateway,
      (user._id as any).toString(),
      returnUrl || defaultReturnUrl
    );

    res.json({
      success: true,
      data: { 
        url: portalUrl,
        gateway
      }
    });
  } catch (error) {
    logger.error('Get portal URL error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Internal server error'
    });
  }
};

export const stripeWebhook = async (req: Request, res: Response) => {
  try {
    const signature = req.headers['stripe-signature'] as string;
    
    if (!signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing stripe signature'
      });
    }

    await handleGatewayWebhook('stripe', req.body, signature);
    res.json({ received: true });
  } catch (error) {
    logger.error('Stripe webhook error:', error);
    res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'Webhook error'
    });
  }
};

export const razorpayWebhook = async (req: Request, res: Response) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    
    if (!signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing razorpay signature'
      });
    }

    await handleGatewayWebhook('razorpay', req.body, signature);
    res.json({ received: true });
  } catch (error) {
    logger.error('Razorpay webhook error:', error);
    res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'Webhook error'
    });
  }
};