// profile.router.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
    getProfileController,
    updateProfileController,
    updateSecurityController,
} from '../domains/users/profile.controller.js';
import {
    discussMovieController,
    getDiscussionHistoryController,
    clearDiscussionHistoryController,
} from '../domains/profileAI/profileAi.controller.js';


const router = express.Router();
router.use(authenticate);

router.get('/', getProfileController);
router.put('/', updateProfileController);
router.put('/security', updateSecurityController);
router.post('/discuss', discussMovieController)
router.get('/discuss', getDiscussionHistoryController)
router.delete('/discuss', clearDiscussionHistoryController)

export default router;
