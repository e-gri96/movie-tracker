import { api } from './client';

export const feedbackApi = {
    sendFeedback: (payload: FormData) =>
        api.post<{ ok: boolean }>('/feedback', payload),
};