import Razorpay from 'razorpay';
import crypto from 'crypto';
import User from '../models/User';
import Subscription from '../models/Subscription';
import { logger } from '../config/logger';

let razorpay: Razorpay | null = null;

const initializeRazorpay = () => {
  if (!razorpay && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return razorpay;
};

export const subscriptionPlans = {
  free: {
    name: 'Free',
    price: 0,
    currency: 'INR',
    interval: 'month' as const,
    features: {
      maxResolution: '720p',
      downloadAllowed: false,
      adsEnabled: true,
      simultaneousStreams: 1,
      offlineDownloads: 0,
    },
  },
  basic: {
    name: 'Basic',
    price: 79900, // ₹799 in paise
    currency: 'INR',
    interval: 'month' as const,
    razorpayPlanId: process.env.RAZORPAY_BASIC_PLAN_ID,
    features: {
      maxResolution: '1080p',
      downloadAllowed: true,
      adsEnabled: false,
      simultaneousStreams: 2,
      offlineDownloads: 5,
    },
  },
  premium: {
    name: 'Premium',
    price: 119900, // ₹1199 in paise
    currency: 'INR',
    interval: 'month' as const,
    razorpayPlanId: process.env.RAZORPAY_PREMIUM_PLAN_ID,
    features: {
      maxResolution: '2160p',
      downloadAllowed: true,
      adsEnabled: false,
      simultaneousStreams: 4,
      offlineDownloads: 20,
    },
  },
};

export const createCustomer = async (
  userId: string,
  email: string,
  name: string,
  country?: string
) => {
  try {
    const razorpayInstance = initializeRazorpay();
    if (!razorpayInstance) {
      throw new Error('Razorpay not configured');
    }
    const customer = await razorpayInstance.customers.create({
      name,
      email,
      contact: '',
      notes: {
        userId,
        country: country || 'IN',
      },
    });

    await User.findByIdAndUpdate(userId, {
      'subscription.razorpayCustomerId': customer.id,
    });

    logger.info(`Razorpay customer created for user ${userId}: ${customer.id}`);
    return customer;
  } catch (error) {
    logger.error('Error creating Razorpay customer:', error);
    throw error;
  }
};

export const createSubscription = async (
  userId: string,
  plan: 'basic' | 'premium',
  paymentMethodId?: string
) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    let customerId = user.subscription.razorpayCustomerId;
    
    if (!customerId) {
      const customer = await createCustomer(
        userId,
        user.email,
        `${user.firstName} ${user.lastName}`,
        user.country
      );
      customerId = customer.id;
    }

    const planConfig = subscriptionPlans[plan];
    if (!planConfig.razorpayPlanId) {
      throw new Error(`No Razorpay plan ID configured for plan: ${plan}`);
    }

    // Create subscription order
    const razorpayInstance = initializeRazorpay();
    if (!razorpayInstance) {
      throw new Error('Razorpay not configured');
    }
    const order = await razorpayInstance.orders.create({
      amount: planConfig.price,
      currency: planConfig.currency,
      receipt: `sub_${userId}_${Date.now()}`,
      notes: {
        userId,
        plan,
        type: 'subscription',
      },
    });

    // Create subscription
    const subscription = await razorpayInstance.subscriptions.create({
      plan_id: planConfig.razorpayPlanId,
      total_count: 12, // 12 months
      notes: {
        userId,
        plan,
      },
    } as any);

    const subscriptionData = new Subscription({
      userId,
      plan,
      status: 'created',
      razorpayCustomerId: customerId,
      razorpaySubscriptionId: (subscription as any).id,
      razorpayPlanId: planConfig.razorpayPlanId,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      features: planConfig.features,
      billing: {
        amount: planConfig.price,
        currency: planConfig.currency,
        interval: planConfig.interval,
        intervalCount: 1,
      },
    });

    await subscriptionData.save();

    await User.findByIdAndUpdate(userId, {
      'subscription.plan': plan,
      'subscription.status': 'created',
      'subscription.razorpayCustomerId': customerId,
      'subscription.razorpaySubscriptionId': (subscription as any).id,
    });

    logger.info(`Razorpay subscription created for user ${userId}: ${(subscription as any).id}`);
    return {
      subscription,
      order,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    };
  } catch (error) {
    logger.error('Error creating Razorpay subscription:', error);
    throw error;
  }
};

export const cancelSubscription = async (userId: string) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.subscription.razorpaySubscriptionId) {
      throw new Error('No active subscription found');
    }

    const razorpayInstance = initializeRazorpay();
    if (!razorpayInstance) {
      throw new Error('Razorpay not configured');
    }
    const subscription = await razorpayInstance.subscriptions.cancel(
      user.subscription.razorpaySubscriptionId,
      true // Cancel immediately
    );

    await Subscription.findOneAndUpdate(
      { userId },
      {
        status: 'cancelled',
        canceledAt: new Date(),
      }
    );

    await User.findByIdAndUpdate(userId, {
      'subscription.status': 'cancelled',
    });

    logger.info(`Razorpay subscription cancelled for user ${userId}`);
    return subscription;
  } catch (error) {
    logger.error('Error cancelling Razorpay subscription:', error);
    throw error;
  }
};

export const resumeSubscription = async (userId: string) => {
  try {
    // Razorpay doesn't support resuming cancelled subscriptions
    // We need to create a new subscription
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const currentSubscription = await Subscription.findOne({ userId });
    if (!currentSubscription) {
      throw new Error('No subscription found');
    }

    // Create a new subscription with the same plan
    return await createSubscription(userId, currentSubscription.plan as 'basic' | 'premium');
  } catch (error) {
    logger.error('Error resuming Razorpay subscription:', error);
    throw error;
  }
};

export const updatePaymentMethod = async (userId: string, paymentMethodId: string) => {
  try {
    // Razorpay handles payment methods differently
    // This would typically involve updating the customer's saved payment methods
    const user = await User.findById(userId);
    if (!user || !user.subscription.razorpayCustomerId) {
      throw new Error('No customer found');
    }

    // In Razorpay, payment methods are handled at payment time
    // We can store the preference for future use
    await User.findByIdAndUpdate(userId, {
      'subscription.preferredPaymentMethod': paymentMethodId,
    });

    logger.info(`Payment method preference updated for user ${userId}`);
    return { success: true };
  } catch (error) {
    logger.error('Error updating Razorpay payment method:', error);
    throw error;
  }
};

export const getCustomerPortalUrl = async (userId: string, returnUrl: string) => {
  try {
    // Razorpay doesn't have a built-in customer portal
    // We would need to implement our own billing page
    // For now, return the return URL with a parameter indicating it's Razorpay
    return `${returnUrl}?gateway=razorpay`;
  } catch (error) {
    logger.error('Error creating Razorpay portal URL:', error);
    throw error;
  }
};

export const verifyPayment = async (
  orderId: string,
  paymentId: string,
  signature: string
) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (expectedSignature === signature) {
      return { verified: true };
    } else {
      throw new Error('Payment verification failed');
    }
  } catch (error) {
    logger.error('Error verifying Razorpay payment:', error);
    throw error;
  }
};

export const handleWebhook = async (body: any, signature: string) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(body))
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new Error('Invalid webhook signature');
    }

    const event = body.event;
    const payload = body.payload;

    switch (event) {
      case 'subscription.activated':
        await handleSubscriptionActivated(payload.subscription.entity);
        break;
      
      case 'subscription.cancelled':
        await handleSubscriptionCancelled(payload.subscription.entity);
        break;
      
      case 'payment.captured':
        await handlePaymentCaptured(payload.payment.entity);
        break;
      
      case 'payment.failed':
        await handlePaymentFailed(payload.payment.entity);
        break;
      
      default:
        logger.info(`Unhandled Razorpay webhook event: ${event}`);
    }

    return { received: true };
  } catch (error) {
    logger.error('Razorpay webhook error:', error);
    throw error;
  }
};

const handleSubscriptionActivated = async (subscription: any) => {
  try {
    const userId = subscription.notes?.userId;
    if (!userId) {
      logger.error('User ID not found in subscription notes');
      return;
    }

    await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: subscription.id },
      {
        status: 'active',
        currentPeriodStart: new Date(subscription.current_start * 1000),
        currentPeriodEnd: new Date(subscription.current_end * 1000),
      }
    );

    await User.findByIdAndUpdate(userId, {
      'subscription.status': 'active',
    });

    logger.info(`Razorpay subscription activated for user ${userId}`);
  } catch (error) {
    logger.error('Error handling Razorpay subscription activation:', error);
  }
};

const handleSubscriptionCancelled = async (subscription: any) => {
  try {
    const userId = subscription.notes?.userId;
    if (!userId) {
      logger.error('User ID not found in subscription notes');
      return;
    }

    await Subscription.findOneAndUpdate(
      { razorpaySubscriptionId: subscription.id },
      {
        status: 'cancelled',
        canceledAt: new Date(),
      }
    );

    await User.findByIdAndUpdate(userId, {
      'subscription.plan': 'free',
      'subscription.status': 'cancelled',
    });

    logger.info(`Razorpay subscription cancelled for user ${userId}`);
  } catch (error) {
    logger.error('Error handling Razorpay subscription cancellation:', error);
  }
};

const handlePaymentCaptured = async (payment: any) => {
  try {
    const orderId = payment.order_id;
    const notes = payment.notes;
    
    if (notes?.type === 'subscription' && notes?.userId) {
      await User.findByIdAndUpdate(notes.userId, {
        'subscription.status': 'active',
      });
      
      logger.info(`Razorpay payment captured for user ${notes.userId}`);
    }
  } catch (error) {
    logger.error('Error handling Razorpay payment capture:', error);
  }
};

const handlePaymentFailed = async (payment: any) => {
  try {
    const notes = payment.notes;
    
    if (notes?.type === 'subscription' && notes?.userId) {
      await User.findByIdAndUpdate(notes.userId, {
        'subscription.status': 'past_due',
      });
      
      logger.info(`Razorpay payment failed for user ${notes.userId}`);
    }
  } catch (error) {
    logger.error('Error handling Razorpay payment failure:', error);
  }
};