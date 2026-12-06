import { sendFeedbackToMaxService } from './feedback.service.js';

export const sendFeedbackController = async (req, res) => {
    try {
        const { type = 'bug', message = '', pageUrl = '', userLogin = 'Гость' } = req.body;
        const files = req.files || [];

        if (!String(message).trim()) {
            return res.status(400).json({ error: 'Опишите проблему или предложение' });
        }

        await sendFeedbackToMaxService({
            type,
            message,
            pageUrl,
            userLogin,
            files,
        });

        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Feedback controller error:', err);
        return res.status(500).json({ error: 'Не удалось отправить обратную связь' });
    }
};
