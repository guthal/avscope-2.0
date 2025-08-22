import { Request, Response } from 'express';
import User from '../models/User';
import { generateTokens, generateEmailVerificationToken } from '../utils/jwt';
import { logger } from '../config/logger';
import { AuthRequest } from '../middleware/auth';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, firstName, lastName, username } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      res.status(400).json({
        success: false,
        message: 'User with this email or username already exists'
      });
      return;
    }

    const user = new User({
      email,
      password,
      firstName,
      lastName,
      username
    });

    await user.save();

    const { accessToken, refreshToken } = generateTokens((user._id as any).toString());
    const emailVerificationToken = generateEmailVerificationToken((user._id as any).toString());

    const userResponse = {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      subscription: user.subscription,
      preferences: user.preferences
    };

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: userResponse,
        tokens: {
          accessToken,
          refreshToken
        },
        emailVerificationToken
      }
    });

    logger.info(`New user registered: ${user.email}`);
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
      return;
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
      return;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, refreshToken } = generateTokens((user._id as any).toString());

    const userResponse = {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      subscription: user.subscription,
      preferences: user.preferences,
      lastLoginAt: user.lastLoginAt
    };

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userResponse,
        tokens: {
          accessToken,
          refreshToken
        }
      }
    });

    logger.info(`User logged in: ${user.email}`);
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const getProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
      return;
    }

    const userResponse = {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      avatar: user.avatar,
      dateOfBirth: user.dateOfBirth,
      country: user.country,
      subscription: user.subscription,
      preferences: user.preferences,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    };

    res.json({
      success: true,
      data: { user: userResponse }
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
      return;
    }

    const allowedUpdates = [
      'firstName', 'lastName', 'username', 'avatar', 
      'dateOfBirth', 'country', 'preferences'
    ];
    
    const updates = Object.keys(req.body);
    const isValidOperation = updates.every(update => allowedUpdates.includes(update));

    if (!isValidOperation) {
      res.status(400).json({
        success: false,
        message: 'Invalid updates'
      });
      return;
    }

    if (req.body.username && req.body.username !== user.username) {
      const existingUser = await User.findOne({ username: req.body.username });
      if (existingUser) {
        res.status(400).json({
          success: false,
          message: 'Username already taken'
        });
        return;
      }
    }

    updates.forEach(update => {
      (user as any)[update] = req.body[update];
    });

    await user.save();

    const userResponse = {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      avatar: user.avatar,
      dateOfBirth: user.dateOfBirth,
      country: user.country,
      subscription: user.subscription,
      preferences: user.preferences
    };

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: userResponse }
    });

    logger.info(`Profile updated for user: ${user.email}`);
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

export const applyForFilmmaker = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Check if user is already a creator
    if (user.role === 'creator') {
      return res.status(400).json({
        success: false,
        message: 'You are already a filmmaker'
      });
    }

    const {
      companyName,
      portfolioUrl,
      experience,
      genres,
      equipment,
      previousWork,
      motivation,
      agreesToTerms
    } = req.body;

    // Validate required fields
    if (!agreesToTerms) {
      return res.status(400).json({
        success: false,
        message: 'You must agree to the filmmaker terms and conditions'
      });
    }

    // For now, automatically approve the filmmaker application
    // In a real-world scenario, this would create an application record for admin review
    user.role = 'creator';
    
    // Store filmmaker-specific information in user preferences
    user.preferences.filmmakerProfile = {
      companyName: companyName || '',
      portfolioUrl: portfolioUrl || '',
      experience: experience || 'beginner',
      genres: genres || [],
      equipment: equipment || [],
      previousWork: previousWork || '',
      motivation: motivation || '',
      approvedAt: new Date(),
      applicationData: {
        companyName,
        portfolioUrl,
        experience,
        genres,
        equipment,
        previousWork,
        motivation
      }
    };

    await user.save();

    const userResponse = {
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      avatar: user.avatar,
      dateOfBirth: user.dateOfBirth,
      country: user.country,
      subscription: user.subscription,
      preferences: user.preferences,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    };

    res.json({
      success: true,
      message: 'Congratulations! You are now a verified filmmaker on AVScope',
      data: { user: userResponse }
    });

    logger.info(`User ${user.email} converted to filmmaker role`);
  } catch (error) {
    logger.error('Filmmaker application error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};