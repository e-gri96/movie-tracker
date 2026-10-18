import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { getGenresController } from '../domains/genres/genres.controller.js';

const router = express.Router();

router.get('/genres', authenticate, getGenresController);

export default router;
