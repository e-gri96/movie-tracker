import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
    getAllMoviesController,
    getMoviesController,
    addMoviesController,
    addRatingsController,
    updateStatusController,
    addWatchHistoryController,
    setMovieRecommendationController,
    getUserRatingsController,
    getRecommendedMoviesController
} from '../domains/movies/movies.controller.js';

const router = express.Router();

router.use(authenticate);
router.get('/all', getAllMoviesController);
router.get('/', getMoviesController);
router.post('/', addMoviesController);
router.post('/ratings', addRatingsController);
router.put('/watch-history', updateStatusController);
router.post('/watch-history', addWatchHistoryController)
router.patch('/:id/recommend', setMovieRecommendationController);
router.get('/ratings', getUserRatingsController);
router.get('/recommended', getRecommendedMoviesController);

export default router;
