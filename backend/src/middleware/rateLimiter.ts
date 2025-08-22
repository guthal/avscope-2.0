import { RateLimiterRedis } from 'rate-limiter-flexible';
import { Request, Response, NextFunction } from 'express';
import { redisClient } from '../config/redis';
import { logger } from '../config/logger';

const rateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'middleware_rate_limiter',
  points: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  duration: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000') / 1000,
});

const authRateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'auth_rate_limiter',
  points: 5,
  duration: 900,
  blockDuration: 900,
});

const uploadRateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  keyPrefix: 'upload_rate_limiter',
  points: 10,
  duration: 3600,
  blockDuration: 3600,
});

export const generalRateLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = req.ip || 'unknown';
    await rateLimiter.consume(key);
    next();
  } catch (rejRes: any) {
    const remainingPoints = rejRes?.remainingPoints || 0;
    const msBeforeNext = rejRes?.msBeforeNext || 0;
    
    res.set('Retry-After', String(Math.round(msBeforeNext / 1000) || 1));
    res.status(429).json({
      success: false,
      message: 'Too many requests',
      retryAfter: Math.round(msBeforeNext / 1000)
    });
    
    logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
  }
};

export const authRateLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = req.ip || 'unknown';
    await authRateLimiter.consume(key);
    next();
  } catch (rejRes: any) {
    const msBeforeNext = rejRes?.msBeforeNext || 0;
    
    res.set('Retry-After', String(Math.round(msBeforeNext / 1000) || 1));
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
      retryAfter: Math.round(msBeforeNext / 1000)
    });
    
    logger.warn(`Auth rate limit exceeded for IP: ${req.ip}`);
  }
};

export const uploadRateLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = req.ip || 'unknown';
    await uploadRateLimiter.consume(key);
    next();
  } catch (rejRes: any) {
    const msBeforeNext = rejRes?.msBeforeNext || 0;
    
    res.set('Retry-After', String(Math.round(msBeforeNext / 1000) || 1));
    res.status(429).json({
      success: false,
      message: 'Upload rate limit exceeded. Please try again later.',
      retryAfter: Math.round(msBeforeNext / 1000)
    });
    
    logger.warn(`Upload rate limit exceeded for IP: ${req.ip}`);
  }
};