import express from 'express';
import { register, login, getProfile, updateProfile, applyForFilmmaker } from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validateRegistration, validateLogin, validateProfileUpdate } from '../middleware/validation';

const router = express.Router();

router.post('/register', validateRegistration, register);
router.post('/login', validateLogin, login);
router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, validateProfileUpdate, updateProfile);
router.post('/apply-filmmaker', authenticate, applyForFilmmaker);

export default router;