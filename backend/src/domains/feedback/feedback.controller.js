import { sendFeedbackToMaxService } from './feedback.service.js';

export const sendFeedbackController = async (req, res, next) => {
    try {
        const { type = 'bug', message = '', pageUrl = '', userLogin } = req.body;
        const resolvedLogin = req.user?.login || userLogin || 'Гость';
        const files = req.files || [];

        if (!String(message).trim()) {
            return res.status(400).json({ error: 'Опишите проблему или предложение' });
        }

        await sendFeedbackToMaxService({
            type,
            message,
            pageUrl,
            userLogin: resolvedLogin,
            files,
        });

        return res.status(200).json({ ok: true });
    } catch (error) {
        console.error('Feedback controller error:', error);
        next(error);
    }
};
