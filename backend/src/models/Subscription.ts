import mongoose, { Document, Schema } from 'mongoose';

export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId;
  plan: 'free' | 'basic' | 'premium';
  status: 'active' | 'inactive' | 'cancelled' | 'past_due' | 'trialing';
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  razorpayCustomerId?: string;
  razorpaySubscriptionId?: string;
  razorpayPlanId?: string;
  paymentGateway: 'stripe' | 'razorpay';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date;
  trialStart?: Date;
  trialEnd?: Date;
  features: {
    maxResolution: string;
    downloadAllowed: boolean;
    adsEnabled: boolean;
    simultaneousStreams: number;
    offlineDownloads: number;
  };
  billing: {
    amount: number;
    currency: string;
    interval: 'month' | 'year';
    intervalCount: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  plan: {
    type: String,
    enum: ['free', 'basic', 'premium'],
    required: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'cancelled', 'past_due', 'trialing'],
    required: true,
  },
  stripeCustomerId: String,
  stripeSubscriptionId: String,
  stripePriceId: String,
  razorpayCustomerId: String,
  razorpaySubscriptionId: String,
  razorpayPlanId: String,
  paymentGateway: {
    type: String,
    enum: ['stripe', 'razorpay'],
    required: true,
  },
  currentPeriodStart: {
    type: Date,
    required: true,
  },
  currentPeriodEnd: {
    type: Date,
    required: true,
  },
  cancelAtPeriodEnd: {
    type: Boolean,
    default: false,
  },
  canceledAt: Date,
  trialStart: Date,
  trialEnd: Date,
  features: {
    maxResolution: {
      type: String,
      enum: ['480p', '720p', '1080p', '1440p', '2160p'],
      default: '720p',
    },
    downloadAllowed: {
      type: Boolean,
      default: false,
    },
    adsEnabled: {
      type: Boolean,
      default: true,
    },
    simultaneousStreams: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    offlineDownloads: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  billing: {
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      default: 'USD',
    },
    interval: {
      type: String,
      enum: ['month', 'year'],
      required: true,
    },
    intervalCount: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
  },
}, {
  timestamps: true,
});

subscriptionSchema.index({ userId: 1 });
subscriptionSchema.index({ stripeCustomerId: 1 });
subscriptionSchema.index({ stripeSubscriptionId: 1 });
subscriptionSchema.index({ razorpayCustomerId: 1 });
subscriptionSchema.index({ razorpaySubscriptionId: 1 });
subscriptionSchema.index({ paymentGateway: 1 });
subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ currentPeriodEnd: 1 });

export default mongoose.model<ISubscription>('Subscription', subscriptionSchema);