import { logger } from '../config/logger';
import * as stripeService from './stripeService';
import * as razorpayService from './razorpayService';

export type PaymentGateway = 'stripe' | 'razorpay';
export type SupportedCountry = 'US' | 'IN';

const countryToGateway: Record<SupportedCountry, PaymentGateway> = {
  'US': 'stripe',
  'IN': 'razorpay',
};

export const getPaymentGateway = (country: string): PaymentGateway => {
  const normalizedCountry = country.toUpperCase() as SupportedCountry;
  
  if (countryToGateway[normalizedCountry]) {
    return countryToGateway[normalizedCountry];
  }
  
  // Default to Stripe for unsupported countries
  return 'stripe';
};

export const createCustomer = async (
  gateway: PaymentGateway,
  userId: string,
  email: string,
  name: string,
  country?: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.createCustomer(userId, email, name);
    case 'razorpay':
      return razorpayService.createCustomer(userId, email, name, country);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const createSubscription = async (
  gateway: PaymentGateway,
  userId: string,
  plan: 'basic' | 'premium',
  paymentMethodId: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.createSubscription(userId, plan, paymentMethodId);
    case 'razorpay':
      return razorpayService.createSubscription(userId, plan, paymentMethodId);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const cancelSubscription = async (
  gateway: PaymentGateway,
  userId: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.cancelSubscription(userId);
    case 'razorpay':
      return razorpayService.cancelSubscription(userId);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const resumeSubscription = async (
  gateway: PaymentGateway,
  userId: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.resumeSubscription(userId);
    case 'razorpay':
      return razorpayService.resumeSubscription(userId);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const updatePaymentMethod = async (
  gateway: PaymentGateway,
  userId: string,
  paymentMethodId: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.updatePaymentMethod(userId, paymentMethodId);
    case 'razorpay':
      return razorpayService.updatePaymentMethod(userId, paymentMethodId);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const getCustomerPortalUrl = async (
  gateway: PaymentGateway,
  userId: string,
  returnUrl: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.getCustomerPortalUrl(userId, returnUrl);
    case 'razorpay':
      return razorpayService.getCustomerPortalUrl(userId, returnUrl);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const handleWebhook = async (
  gateway: PaymentGateway,
  body: any,
  signature: string
) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.handleWebhook(body, signature);
    case 'razorpay':
      return razorpayService.handleWebhook(body, signature);
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};

export const getSubscriptionPlans = (gateway: PaymentGateway) => {
  switch (gateway) {
    case 'stripe':
      return stripeService.subscriptionPlans;
    case 'razorpay':
      return razorpayService.subscriptionPlans;
    default:
      throw new Error(`Unsupported payment gateway: ${gateway}`);
  }
};