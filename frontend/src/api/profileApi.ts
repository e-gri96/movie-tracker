import { api } from './client';

export interface UserProfile {
    users_id: number;
    login: string;
    secret_question: string | null;
    display_name: string | null;
    bio: string | null;
    favorite_genre: string | null;
    avatar_url: string | null;
    updated_at?: string;
}

export interface DiscussMessage {
    id?: number;
    role: 'user' | 'assistant';
    content: string;
    created_at?: string;
}

export const profileApi = {
    getProfile: () => api.get<UserProfile>('/profile'),
    updateProfile: (payload: {
        display_name?: string | null;
        bio?: string | null;
        favorite_genre?: string | null;
        avatar_url?: string | null;
    }) => api.put<UserProfile>('/profile', payload),
    updateSecurity: (payload: {
        new_password?: string;
        secret_question?: string;
        secret_answer?: string;
    }) => api.put<{ message: string }>('/profile/security', payload),
    getDiscussionHistory: () => api.get<DiscussMessage[]>('/profile/discuss'),
    discussMovie: (payload: { message: string }) =>
        api.post<{ reply: string; message?: DiscussMessage }>('/profile/discuss', payload),
    clearDiscussionHistory: () => api.delete<{ message: string }>('/profile/discuss'),
};