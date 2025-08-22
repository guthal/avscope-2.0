import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { logger } from '../config/logger';

const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.body);
    
    if (error) {
      const errorMessage = error.details.map(detail => detail.message).join(', ');
      res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errorMessage
      });
      return;
    }
    
    next();
  };
};

const registrationSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  firstName: Joi.string().min(2).max(50).required(),
  lastName: Joi.string().min(2).max(50).required(),
  username: Joi.string().min(3).max(30).alphanum().required()
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const profileUpdateSchema = Joi.object({
  firstName: Joi.string().min(2).max(50),
  lastName: Joi.string().min(2).max(50),
  username: Joi.string().min(3).max(30).alphanum(),
  avatar: Joi.string().uri(),
  dateOfBirth: Joi.date(),
  country: Joi.string().max(100),
  preferences: Joi.object({
    language: Joi.string().max(10),
    notifications: Joi.object({
      email: Joi.boolean(),
      push: Joi.boolean(),
      sms: Joi.boolean()
    }),
    privacy: Joi.object({
      profileVisibility: Joi.string().valid('public', 'private'),
      showWatchHistory: Joi.boolean()
    })
  })
});

const videoUploadSchema = Joi.object({
  title: Joi.string().min(1).max(100).required(),
  description: Joi.string().max(2000),
  category: Joi.string().required(),
  tags: Joi.array().items(Joi.string()),
  visibility: Joi.string().valid('public', 'private', 'unlisted').default('public'),
  monetization: Joi.object({
    type: Joi.string().valid('free', 'subscription', 'pay-per-view', 'ad-supported').default('free'),
    price: Joi.number().min(0),
    currency: Joi.string().length(3).default('USD')
  })
});

const adCreationSchema = Joi.object({
  title: Joi.string().min(1).max(100).required(),
  description: Joi.string().max(500),
  advertiser: Joi.string().min(1).max(100).required(),
  adType: Joi.string().valid('pre_roll', 'mid_roll', 'post_roll', 'banner', 'overlay').required(),
  mediaUrl: Joi.string().uri().required(),
  clickUrl: Joi.string().uri().required(),
  duration: Joi.number().min(0).max(300), // Max 5 minutes
  targeting: Joi.object({
    countries: Joi.array().items(Joi.string()),
    ageGroups: Joi.array().items(Joi.string().valid('13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+')),
    interests: Joi.array().items(Joi.string()),
    categories: Joi.array().items(Joi.string())
  }),
  scheduling: Joi.object({
    startDate: Joi.date().required(),
    endDate: Joi.date().greater(Joi.ref('startDate')).required(),
    timezone: Joi.string().default('UTC')
  }).required(),
  budget: Joi.object({
    totalBudget: Joi.number().min(0).required(),
    dailyBudget: Joi.number().min(0).required(),
    currency: Joi.string().length(3).default('USD'),
    bidType: Joi.string().valid('cpm', 'cpc', 'cpv').required(),
    bidAmount: Joi.number().min(0).required()
  }).required()
});

const adUpdateSchema = Joi.object({
  title: Joi.string().min(1).max(100),
  description: Joi.string().max(500),
  mediaUrl: Joi.string().uri(),
  clickUrl: Joi.string().uri(),
  duration: Joi.number().min(0).max(300),
  targeting: Joi.object({
    countries: Joi.array().items(Joi.string()),
    ageGroups: Joi.array().items(Joi.string().valid('13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+')),
    interests: Joi.array().items(Joi.string()),
    categories: Joi.array().items(Joi.string())
  }),
  scheduling: Joi.object({
    startDate: Joi.date(),
    endDate: Joi.date(),
    timezone: Joi.string()
  }),
  budget: Joi.object({
    totalBudget: Joi.number().min(0),
    dailyBudget: Joi.number().min(0),
    currency: Joi.string().length(3),
    bidType: Joi.string().valid('cpm', 'cpc', 'cpv'),
    bidAmount: Joi.number().min(0)
  })
});

export const validateRegistration = validate(registrationSchema);
export const validateLogin = validate(loginSchema);
export const validateProfileUpdate = validate(profileUpdateSchema);
export const validateVideoUpload = validate(videoUploadSchema);
export const validateAdCreation = validate(adCreationSchema);
export const validateAdUpdate = validate(adUpdateSchema);