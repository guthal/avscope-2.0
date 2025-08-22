import mongoose, { Document, Schema } from 'mongoose';

export interface IVideoAnalytics extends Document {
  videoId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  sessionId: string;
  event: 'view' | 'play' | 'pause' | 'seek' | 'complete' | 'quality_change' | 'buffer' | 'error';
  timestamp: Date;
  metadata: {
    watchTime?: number;
    totalDuration?: number;
    quality?: string;
    device?: string;
    browser?: string;
    os?: string;
    country?: string;
    city?: string;
    ip?: string;
    userAgent?: string;
    referrer?: string;
    currentTime?: number;
    seekFrom?: number;
    seekTo?: number;
    bufferDuration?: number;
    errorCode?: string;
    errorMessage?: string;
  };
}

export interface IUserAnalytics extends Document {
  userId: mongoose.Types.ObjectId;
  date: Date;
  metrics: {
    totalWatchTime: number;
    videosWatched: number;
    sessionCount: number;
    avgSessionDuration: number;
    deviceTypes: { [key: string]: number };
    topCategories: { [key: string]: number };
    subscriptionEvents: Array<{
      event: 'subscribe' | 'unsubscribe' | 'upgrade' | 'downgrade';
      timestamp: Date;
      plan: string;
    }>;
  };
}

const videoAnalyticsSchema = new Schema<IVideoAnalytics>({
  videoId: {
    type: Schema.Types.ObjectId,
    ref: 'Video',
    required: true,
  },
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  sessionId: {
    type: String,
    required: true,
  },
  event: {
    type: String,
    enum: ['view', 'play', 'pause', 'seek', 'complete', 'quality_change', 'buffer', 'error'],
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  metadata: {
    watchTime: Number,
    totalDuration: Number,
    quality: String,
    device: String,
    browser: String,
    os: String,
    country: String,
    city: String,
    ip: String,
    userAgent: String,
    referrer: String,
    currentTime: Number,
    seekFrom: Number,
    seekTo: Number,
    bufferDuration: Number,
    errorCode: String,
    errorMessage: String,
  },
}, {
  timestamps: true,
});

const userAnalyticsSchema = new Schema<IUserAnalytics>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: Date,
    required: true,
  },
  metrics: {
    totalWatchTime: {
      type: Number,
      default: 0,
    },
    videosWatched: {
      type: Number,
      default: 0,
    },
    sessionCount: {
      type: Number,
      default: 0,
    },
    avgSessionDuration: {
      type: Number,
      default: 0,
    },
    deviceTypes: {
      type: Map,
      of: Number,
      default: {},
    },
    topCategories: {
      type: Map,
      of: Number,
      default: {},
    },
    subscriptionEvents: [{
      event: {
        type: String,
        enum: ['subscribe', 'unsubscribe', 'upgrade', 'downgrade'],
        required: true,
      },
      timestamp: {
        type: Date,
        default: Date.now,
      },
      plan: {
        type: String,
        required: true,
      },
    }],
  },
}, {
  timestamps: true,
});

videoAnalyticsSchema.index({ videoId: 1, timestamp: -1 });
videoAnalyticsSchema.index({ userId: 1, timestamp: -1 });
videoAnalyticsSchema.index({ sessionId: 1 });
videoAnalyticsSchema.index({ event: 1 });
videoAnalyticsSchema.index({ timestamp: -1 });

userAnalyticsSchema.index({ userId: 1, date: -1 });
userAnalyticsSchema.index({ date: -1 });

export const VideoAnalytics = mongoose.model<IVideoAnalytics>('VideoAnalytics', videoAnalyticsSchema);
export const UserAnalytics = mongoose.model<IUserAnalytics>('UserAnalytics', userAnalyticsSchema);