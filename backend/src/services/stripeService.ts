import Stripe from 'stripe';
import User from '../models/User';
import Subscription from '../models/Subscription';
import { logger } from '../config/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

export const subscriptionPlans = {
  free: {
    name: 'Free',
    price: 0,
    currency: 'USD',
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
    price: 999, // $9.99 in cents
    currency: 'USD',
    interval: 'month' as const,
    stripePriceId: process.env.STRIPE_BASIC_PRICE_ID,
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
    price: 1499, // $14.99 in cents
    currency: 'USD',
    interval: 'month' as const,
    stripePriceId: process.env.STRIPE_PREMIUM_PRICE_ID,
    features: {
      maxResolution: '2160p',
      downloadAllowed: true,
      adsEnabled: false,
      simultaneousStreams: 4,
      offlineDownloads: 20,
    },
  },
};

export const createCustomer = async (userId: string, email: string, name: string) => {
  try {
    const customer = await stripe.customers.create({
      email,
      name,
      metadata: {
        userId,
      },
    });

    await User.findByIdAndUpdate(userId, {
      'subscription.stripeCustomerId': customer.id,
    });

    logger.info(`Stripe customer created for user ${userId}: ${customer.id}`);
    return customer;
  } catch (error) {
    logger.error('Error creating Stripe customer:', error);
    throw error;
  }
};

export const createSubscription = async (
  userId: string,
  plan: 'basic' | 'premium',
  paymentMethodId: string
) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    let customerId = user.subscription.stripeCustomerId;
    
    if (!customerId) {
      const customer = await createCustomer(
        userId,
        user.email,
        `${user.firstName} ${user.lastName}`
      );
      customerId = customer.id;
    }

    await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customerId,
    });

    await stripe.customers.update(customerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    const planConfig = subscriptionPlans[plan];
    if (!planConfig.stripePriceId) {
      throw new Error(`No Stripe price ID configured for plan: ${plan}`);
    }

    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: planConfig.stripePriceId }],
      expand: ['latest_invoice.payment_intent'],
      trial_period_days: 7,
    });

    const subscriptionData = new Subscription({
      userId,
      plan,
      status: subscription.status,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      stripePriceId: planConfig.stripePriceId,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      trialStart: subscription.trial_start ? new Date(subscription.trial_start * 1000) : undefined,
      trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : undefined,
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
      'subscription.status': subscription.status,
      'subscription.stripeCustomerId': customerId,
      'subscription.stripeSubscriptionId': subscription.id,
    });

    logger.info(`Subscription created for user ${userId}: ${subscription.id}`);
    return subscription;
  } catch (error) {
    logger.error('Error creating subscription:', error);
    throw error;
  }
};

export const cancelSubscription = async (userId: string) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.subscription.stripeSubscriptionId) {
      throw new Error('No active subscription found');
    }

    const subscription = await stripe.subscriptions.update(
      user.subscription.stripeSubscriptionId,
      {
        cancel_at_period_end: true,
      }
    );

    await Subscription.findOneAndUpdate(
      { userId },
      {
        cancelAtPeriodEnd: true,
        canceledAt: new Date(),
      }
    );

    await User.findByIdAndUpdate(userId, {
      'subscription.status': 'cancelled',
    });

    logger.info(`Subscription cancelled for user ${userId}`);
    return subscription;
  } catch (error) {
    logger.error('Error cancelling subscription:', error);
    throw error;
  }
};

export const resumeSubscription = async (userId: string) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.subscription.stripeSubscriptionId) {
      throw new Error('No subscription found');
    }

    const subscription = await stripe.subscriptions.update(
      user.subscription.stripeSubscriptionId,
      {
        cancel_at_period_end: false,
      }
    );

    await Subscription.findOneAndUpdate(
      { userId },
      {
        cancelAtPeriodEnd: false,
        canceledAt: null,
      }
    );

    await User.findByIdAndUpdate(userId, {
      'subscription.status': subscription.status,
    });

    logger.info(`Subscription resumed for user ${userId}`);
    return subscription;
  } catch (error) {
    logger.error('Error resuming subscription:', error);
    throw error;
  }
};

export const updatePaymentMethod = async (userId: string, paymentMethodId: string) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.subscription.stripeCustomerId) {
      throw new Error('No customer found');
    }

    await stripe.paymentMethods.attach(paymentMethodId, {
      customer: user.subscription.stripeCustomerId,
    });

    await stripe.customers.update(user.subscription.stripeCustomerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    logger.info(`Payment method updated for user ${userId}`);
    return { success: true };
  } catch (error) {
    logger.error('Error updating payment method:', error);
    throw error;
  }
};

export const getCustomerPortalUrl = async (userId: string, returnUrl: string) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.subscription.stripeCustomerId) {
      throw new Error('No customer found');
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.subscription.stripeCustomerId,
      return_url: returnUrl,
    });

    return session.url;
  } catch (error) {
    logger.error('Error creating customer portal session:', error);
    throw error;
  }
};

export const handleWebhook = async (body: any, signature: string) => {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error('Stripe webhook secret not configured');
    }

    const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
        break;
      
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;
      
      default:
        logger.info(`Unhandled webhook event type: ${event.type}`);
    }

    return { received: true };
  } catch (error) {
    logger.error('Webhook error:', error);
    throw error;
  }
};

const handleSubscriptionUpdate = async (subscription: Stripe.Subscription) => {
  try {
    const customerId = subscription.customer as string;
    const user = await User.findOne({ 'subscription.stripeCustomerId': customerId });
    
    if (!user) {
      logger.error(`User not found for customer: ${customerId}`);
      return;
    }

    const subscriptionDoc = await Subscription.findOne({ userId: user._id });
    
    if (subscriptionDoc) {
      subscriptionDoc.status = subscription.status as any;
      subscriptionDoc.currentPeriodStart = new Date(subscription.current_period_start * 1000);
      subscriptionDoc.currentPeriodEnd = new Date(subscription.current_period_end * 1000);
      subscriptionDoc.cancelAtPeriodEnd = subscription.cancel_at_period_end;
      
      if (subscription.canceled_at) {
        subscriptionDoc.canceledAt = new Date(subscription.canceled_at * 1000);
      }
      
      await subscriptionDoc.save();
    }

    user.subscription.status = subscription.status as any;
    await user.save();

    logger.info(`Subscription updated for user ${user._id}: ${subscription.id}`);
  } catch (error) {
    logger.error('Error handling subscription update:', error);
  }
};

const handleSubscriptionDeleted = async (subscription: Stripe.Subscription) => {
  try {
    const customerId = subscription.customer as string;
    const user = await User.findOne({ 'subscription.stripeCustomerId': customerId });
    
    if (!user) {
      logger.error(`User not found for customer: ${customerId}`);
      return;
    }

    await Subscription.findOneAndUpdate(
      { userId: user._id },
      { status: 'cancelled' }
    );

    user.subscription.plan = 'free';
    user.subscription.status = 'cancelled';
    await user.save();

    logger.info(`Subscription deleted for user ${user._id}: ${subscription.id}`);
  } catch (error) {
    logger.error('Error handling subscription deletion:', error);
  }
};

const handlePaymentFailed = async (invoice: Stripe.Invoice) => {
  try {
    const customerId = invoice.customer as string;
    const user = await User.findOne({ 'subscription.stripeCustomerId': customerId });
    
    if (!user) {
      logger.error(`User not found for customer: ${customerId}`);
      return;
    }

    await Subscription.findOneAndUpdate(
      { userId: user._id },
      { status: 'past_due' }
    );

    user.subscription.status = 'past_due';
    await user.save();

    logger.info(`Payment failed for user ${user._id}`);
  } catch (error) {
    logger.error('Error handling payment failure:', error);
  }
};

const handlePaymentSucceeded = async (invoice: Stripe.Invoice) => {
  try {
    const customerId = invoice.customer as string;
    const user = await User.findOne({ 'subscription.stripeCustomerId': customerId });
    
    if (!user) {
      logger.error(`User not found for customer: ${customerId}`);
      return;
    }

    await Subscription.findOneAndUpdate(
      { userId: user._id },
      { status: 'active' }
    );

    user.subscription.status = 'active';
    await user.save();

    logger.info(`Payment succeeded for user ${user._id}`);
  } catch (error) {
    logger.error('Error handling payment success:', error);
  }
};