import mongoose, { Document, Schema } from 'mongoose';

export interface IAdvertisement extends Document {
  title: string;
  description: string;
  advertiser: string;
  adType: 'pre_roll' | 'mid_roll' | 'post_roll' | 'banner' | 'overlay';
  mediaUrl: string;
  clickUrl: string;
  duration?: number;
  targeting: {
    countries: string[];
    ageGroups: string[];
    interests: string[];
    categories: mongoose.Types.ObjectId[];
  };
  scheduling: {
    startDate: Date;
    endDate: Date;
    timezone: string;
  };
  budget: {
    totalBudget: number;
    dailyBudget: number;
    currency: string;
    bidType: 'cpm' | 'cpc' | 'cpv';
    bidAmount: number;
  };
  analytics: {
    impressions: number;
    clicks: number;
    views: number;
    completions: number;
    ctr: number;
    spent: number;
  };
  status: 'draft' | 'pending' | 'active' | 'paused' | 'completed' | 'rejected';
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const advertisementSchema = new Schema<IAdvertisement>({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
  },
  advertiser: {
    type: String,
    required: true,
    trim: true,
  },
  adType: {
    type: String,
    enum: ['pre_roll', 'mid_roll', 'post_roll', 'banner', 'overlay'],
    required: true,
  },
  mediaUrl: {
    type: String,
    required: true,
  },
  clickUrl: {
    type: String,
    required: true,
  },
  duration: {
    type: Number,
    min: 0,
  },
  targeting: {
    countries: [{
      type: String,
    }],
    ageGroups: [{
      type: String,
      enum: ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'],
    }],
    interests: [{
      type: String,
    }],
    categories: [{
      type: Schema.Types.ObjectId,
      ref: 'Category',
    }],
  },
  scheduling: {
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
  },
  budget: {
    totalBudget: {
      type: Number,
      required: true,
      min: 0,
    },
    dailyBudget: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    bidType: {
      type: String,
      enum: ['cpm', 'cpc', 'cpv'],
      required: true,
    },
    bidAmount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  analytics: {
    impressions: {
      type: Number,
      default: 0,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    views: {
      type: Number,
      default: 0,
    },
    completions: {
      type: Number,
      default: 0,
    },
    ctr: {
      type: Number,
      default: 0,
    },
    spent: {
      type: Number,
      default: 0,
    },
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'active', 'paused', 'completed', 'rejected'],
    default: 'draft',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

advertisementSchema.index({ status: 1 });
advertisementSchema.index({ adType: 1 });
advertisementSchema.index({ 'scheduling.startDate': 1, 'scheduling.endDate': 1 });
advertisementSchema.index({ 'targeting.categories': 1 });
advertisementSchema.index({ createdBy: 1 });

export default mongoose.model<IAdvertisement>('Advertisement', advertisementSchema);