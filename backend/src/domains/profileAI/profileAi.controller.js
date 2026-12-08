import {
    discussMovieWithAiService,
    getProfileDiscussionHistoryService,
    clearProfileDiscussionHistoryService,
} from './profileAi.service.js';

export const getDiscussionHistoryController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const history = await getProfileDiscussionHistoryService(users_id);
        return res.status(200).json(history);
    } catch (error) {
        next(error);
    }
};

export const clearDiscussionHistoryController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const result = await clearProfileDiscussionHistoryService(users_id);
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const discussMovieController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const userName = req.user?.login || 'Киноман';
        const { message } = req.body || {};

        const result = await discussMovieWithAiService({
            users_id,
            message,
            userName,
        });

        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};
