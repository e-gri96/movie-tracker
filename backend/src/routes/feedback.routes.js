import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import { sendFeedbackController } from '../domains/feedback/feedback.controller.js';

const router = express.Router();

const uploadScreenshots = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // до 10 МБ на файл
        files: 5, // максимум 5 скриншотов
    },
}).array('screenshots', 5);

router.post('/feedback', authenticate, uploadScreenshots, sendFeedbackController);

export default router;
