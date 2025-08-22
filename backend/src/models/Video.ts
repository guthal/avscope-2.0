import mongoose, { Document, Schema } from 'mongoose';

export interface IVideo extends Document {
  title: string;
  description: string;
  thumbnail: string;
  videoUrl: string;
  duration: number;
  fileSize: number;
  quality: string[];
  category: string;
  tags: string[];
  createdBy: mongoose.Types.ObjectId;
  status: 'processing' | 'published' | 'private' | 'deleted';
  visibility: 'public' | 'private' | 'unlisted';
  monetization: {
    type: 'free' | 'subscription' | 'pay-per-view' | 'ad-supported';
    price?: number;
    currency?: string;
  };
  drm: {
    enabled: boolean;
    vdoCipherId?: string;
    playbackInfo?: any;
  };
  analytics: {
    views: number;
    likes: number;
    dislikes: number;
    comments: number;
    shares: number;
    avgWatchTime: number;
    engagement: number;
  };
  metadata: {
    resolution: string;
    fps: number;
    codec: string;
    bitrate: number;
    aspectRatio: string;
  };
  uploadProgress: number;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

const videoSchema = new Schema<IVideo>({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 2000,
  },
  thumbnail: {
    type: String,
    required: true,
  },
  videoUrl: {
    type: String,
    required: true,
  },
  duration: {
    type: Number,
    required: true,
    min: 0,
  },
  fileSize: {
    type: Number,
    required: true,
    min: 0,
  },
  quality: [{
    type: String,
    enum: ['240p', '360p', '480p', '720p', '1080p', '1440p', '2160p'],
  }],
  category: {
    type: String,
    required: true,
  },
  tags: [{
    type: String,
    trim: true,
  }],
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['processing', 'published', 'private', 'deleted'],
    default: 'processing',
  },
  visibility: {
    type: String,
    enum: ['public', 'private', 'unlisted'],
    default: 'public',
  },
  monetization: {
    type: {
      type: String,
      enum: ['free', 'subscription', 'pay-per-view', 'ad-supported'],
      default: 'free',
    },
    price: {
      type: Number,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
  },
  drm: {
    enabled: {
      type: Boolean,
      default: false,
    },
    vdoCipherId: String,
    playbackInfo: Schema.Types.Mixed,
  },
  analytics: {
    views: {
      type: Number,
      default: 0,
    },
    likes: {
      type: Number,
      default: 0,
    },
    dislikes: {
      type: Number,
      default: 0,
    },
    comments: {
      type: Number,
      default: 0,
    },
    shares: {
      type: Number,
      default: 0,
    },
    avgWatchTime: {
      type: Number,
      default: 0,
    },
    engagement: {
      type: Number,
      default: 0,
    },
  },
  metadata: {
    resolution: String,
    fps: Number,
    codec: String,
    bitrate: Number,
    aspectRatio: String,
  },
  uploadProgress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  processingStatus: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending',
  },
  publishedAt: Date,
}, {
  timestamps: true,
});

videoSchema.index({ createdBy: 1 });
videoSchema.index({ category: 1 });
videoSchema.index({ status: 1 });
videoSchema.index({ visibility: 1 });
videoSchema.index({ 'analytics.views': -1 });
videoSchema.index({ createdAt: -1 });
videoSchema.index({ tags: 1 });

export default mongoose.model<IVideo>('Video', videoSchema);