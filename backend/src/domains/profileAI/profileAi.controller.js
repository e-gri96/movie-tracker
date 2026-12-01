import {
    discussMovieWithAiService,
    getProfileDiscussionHistoryService,
    clearProfileDiscussionHistoryService,
} from './profileAi.service.js';

export const getDiscussionHistoryController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const history = await getProfileDiscussionHistoryService(users_id);
        return res.status(200).json(history);
    } catch (err) {
        console.error('Ошибка загрузки истории обсуждений:', err);
        return res.status(500).json({ error: 'Не удалось загрузить историю обсуждений' });
    }
};

export const clearDiscussionHistoryController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const result = await clearProfileDiscussionHistoryService(users_id);
        return res.status(200).json(result);
    } catch (err) {
        console.error('Ошибка очистки истории обсуждений:', err);
        return res.status(500).json({ error: 'Не удалось очистить историю обсуждений' });
    }
};

export const discussMovieController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const userName = req.user?.login || 'Киноман';
        const { message } = req.body || {};

        const result = await discussMovieWithAiService({
            users_id,
            message,
            userName,
        });

        return res.status(200).json(result);
    } catch (err) {
        console.error('Ошибка в discussMovieController:', err);
        return res.status(err.statusCode || 500).json({
            error: err.message || 'Ошибка при обсуждении фильма с ИИ',
        });
    }
};
