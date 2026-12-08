import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.js';
import { sendFeedbackController } from '../domains/feedback/feedback.controller.js';

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // до 10 МБ на файл
        files: 5, // максимум 5 скриншотов
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype?.startsWith('image/')) {
            cb(null, true);
        } else {
            const err = new Error('Разрешена загрузка только изображений');
            err.statusCode = 400;
            cb(err);
        }
    },
}).array('screenshots', 5);

const handleUpload = (req, res, next) => {
    upload(req, res, (err) => {
        if (err) {
            err.statusCode = err.statusCode || 400;
            return next(err);
        }
        next();
    });
};

router.post('/feedback', authenticate, handleUpload, sendFeedbackController);

export default router;
