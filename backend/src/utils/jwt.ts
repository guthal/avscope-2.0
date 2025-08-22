import jwt from 'jsonwebtoken';
import { logger } from '../config/logger';

interface TokenPayload {
  userId: string;
}

export const generateTokens = (userId: string) => {
  const jwtSecret = process.env.JWT_SECRET;
  const jwtExpire = process.env.JWT_EXPIRE || '7d';
  const jwtRefreshExpire = process.env.JWT_REFRESH_EXPIRE || '30d';

  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not defined');
  }

  const payload: TokenPayload = { userId };

  const accessToken = jwt.sign(payload, jwtSecret, { expiresIn: jwtExpire } as jwt.SignOptions);
  const refreshToken = jwt.sign(payload, jwtSecret, { expiresIn: jwtRefreshExpire } as jwt.SignOptions);

  return { accessToken, refreshToken };
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined');
    }

    const decoded = jwt.verify(token, jwtSecret) as TokenPayload;
    return decoded;
  } catch (error) {
    logger.error('Token verification failed:', error);
    return null;
  }
};

export const generatePasswordResetToken = (userId: string): string => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not defined');
  }

  return jwt.sign({ userId, type: 'password-reset' }, jwtSecret, { expiresIn: '1h' });
};

export const generateEmailVerificationToken = (userId: string): string => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not defined');
  }

  return jwt.sign({ userId, type: 'email-verification' }, jwtSecret, { expiresIn: '24h' });
};