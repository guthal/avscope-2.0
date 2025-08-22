import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
  role: 'user' | 'creator' | 'admin' | 'advertiser';
  isEmailVerified: boolean;
  avatar?: string;
  dateOfBirth?: Date;
  country?: string;
  subscription: {
    plan: 'free' | 'basic' | 'premium';
    status: 'active' | 'inactive' | 'cancelled' | 'past_due';
    startDate?: Date;
    endDate?: Date;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    razorpayCustomerId?: string;
    razorpaySubscriptionId?: string;
    preferredPaymentMethod?: string;
  };
  preferences: {
    language: string;
    notifications: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
    privacy: {
      profileVisibility: 'public' | 'private';
      showWatchHistory: boolean;
    };
    filmmakerProfile?: {
      companyName: string;
      portfolioUrl: string;
      experience: string;
      genres: string[];
      equipment: string[];
      previousWork: string;
      motivation: string;
      approvedAt: Date;
      applicationData: any;
    };
  };
  watchHistory: Array<{
    videoId: mongoose.Types.ObjectId;
    watchedAt: Date;
    progress: number;
    completed: boolean;
  }>;
  favoriteVideos: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
  },
  firstName: {
    type: String,
    required: true,
    trim: true,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30,
  },
  role: {
    type: String,
    enum: ['user', 'creator', 'admin', 'advertiser'],
    default: 'user',
  },
  isEmailVerified: {
    type: Boolean,
    default: false,
  },
  avatar: String,
  dateOfBirth: Date,
  country: String,
  subscription: {
    plan: {
      type: String,
      enum: ['free', 'basic', 'premium'],
      default: 'free',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'cancelled', 'past_due'],
      default: 'active',
    },
    startDate: Date,
    endDate: Date,
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    razorpayCustomerId: String,
    razorpaySubscriptionId: String,
    preferredPaymentMethod: String,
  },
  preferences: {
    language: {
      type: String,
      default: 'en',
    },
    notifications: {
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: true,
      },
      sms: {
        type: Boolean,
        default: false,
      },
    },
    privacy: {
      profileVisibility: {
        type: String,
        enum: ['public', 'private'],
        default: 'public',
      },
      showWatchHistory: {
        type: Boolean,
        default: true,
      },
    },
    filmmakerProfile: {
      companyName: String,
      portfolioUrl: String,
      experience: {
        type: String,
        enum: ['beginner', 'intermediate', 'professional', 'expert'],
      },
      genres: [String],
      equipment: [String],
      previousWork: String,
      motivation: String,
      approvedAt: Date,
      applicationData: Schema.Types.Mixed,
    },
  },
  watchHistory: [{
    videoId: {
      type: Schema.Types.ObjectId,
      ref: 'Video',
      required: true,
    },
    watchedAt: {
      type: Date,
      default: Date.now,
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  }],
  favoriteVideos: [{
    type: Schema.Types.ObjectId,
    ref: 'Video',
  }],
  lastLoginAt: Date,
}, {
  timestamps: true,
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

userSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ 'subscription.stripeCustomerId': 1 });
userSchema.index({ 'subscription.razorpayCustomerId': 1 });

export default mongoose.model<IUser>('User', userSchema);